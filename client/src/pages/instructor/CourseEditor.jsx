import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { createCourse, fetchCourseForEdit, publishCourse, updateCourse } from '../../api/courses';
import { getErrorMessage, getFieldErrors } from '../../api/axios';
import Spinner from '../../components/Spinner';
import FileUpload from '../../components/FileUpload';
import CurriculumEditor from './CurriculumEditor';
import { CATEGORIES, LEVELS } from '../../utils/format';

const STEPS = ['Details', 'Thumbnail', 'Curriculum', 'Publish'];

// Wizard: details -> thumbnail -> sections & lectures -> publish.
// The course is created (as a draft) after step 1; later steps edit it.
export default function CourseEditor() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const step = id ? Number(params.get('step')) || 1 : 1;
  const goTo = (n) => setParams({ step: String(n) });

  const { data: course, isLoading } = useQuery({
    queryKey: ['course-edit', id],
    queryFn: () => fetchCourseForEdit(id),
    enabled: Boolean(id),
  });

  if (id && isLoading) return <Spinner />;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <Link to="/instructor" className="text-sm text-gray-500 hover:text-gray-800">
        ← Back to dashboard
      </Link>
      <h1 className="mt-2 text-3xl font-bold text-gray-900">
        {course ? course.title : 'Create a new course'}
      </h1>

      <ol className="mt-6 grid grid-cols-4 gap-2">
        {STEPS.map((label, i) => {
          const n = i + 1;
          const active = n === step;
          return (
            <li key={label}>
              <button
                disabled={!course}
                onClick={() => goTo(n)}
                className={`w-full border-t-4 pt-2 text-left text-sm font-medium ${
                  active
                    ? 'border-indigo-600 text-indigo-700'
                    : n < step
                      ? 'border-indigo-300 text-gray-700'
                      : 'border-gray-200 text-gray-400'
                }`}
              >
                {n}. {label}
              </button>
            </li>
          );
        })}
      </ol>

      <div className="card mt-6 p-6">
        {step === 1 && <DetailsStep course={course} onDone={() => goTo(2)} />}
        {step === 2 && course && <ThumbnailStep course={course} onDone={() => goTo(3)} />}
        {step === 3 && course && <CurriculumEditor course={course} onDone={() => goTo(4)} />}
        {step === 4 && course && <PublishStep course={course} />}
      </div>
    </div>
  );
}

function DetailsStep({ course, onDone }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    title: course?.title ?? '',
    description: course?.description ?? '',
    category: course?.category ?? CATEGORIES[0],
    level: course?.level ?? 'BEGINNER',
    priceRupees: course ? String(course.priceInPaise / 100) : '0',
  });
  const [errors, setErrors] = useState({});

  const mutation = useMutation({
    mutationFn: (body) => (course ? updateCourse(course.id, body) : createCourse(body)),
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['course-edit', saved.id] });
      queryClient.invalidateQueries({ queryKey: ['my-courses'] });
      toast.success(course ? 'Details saved' : 'Draft course created');
      if (course) onDone();
      else navigate(`/instructor/courses/${saved.id}/edit?step=2`, { replace: true });
    },
    onError: (err) => {
      setErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err));
    },
  });

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  function handleSubmit(e) {
    e.preventDefault();
    const { priceRupees, ...rest } = form;
    // Convert rupees to integer paise; never send floats for money.
    mutation.mutate({ ...rest, priceInPaise: Math.round(Number(priceRupees || 0) * 100) });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="label" htmlFor="title">
          Title
        </label>
        <input
          id="title"
          name="title"
          className="input"
          value={form.title}
          onChange={update}
          required
        />
        {errors.title && <p className="field-error">{errors.title}</p>}
      </div>
      <div>
        <label className="label" htmlFor="description">
          Description
        </label>
        <textarea
          id="description"
          name="description"
          rows={5}
          className="input"
          value={form.description}
          onChange={update}
          required
        />
        {errors.description && <p className="field-error">{errors.description}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className="label" htmlFor="category">
            Category
          </label>
          <select
            id="category"
            name="category"
            className="input"
            value={form.category}
            onChange={update}
          >
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="level">
            Level
          </label>
          <select id="level" name="level" className="input" value={form.level} onChange={update}>
            {LEVELS.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="priceRupees">
            Price (₹, 0 = free)
          </label>
          <input
            id="priceRupees"
            name="priceRupees"
            type="number"
            min="0"
            step="1"
            className="input"
            value={form.priceRupees}
            onChange={update}
          />
          {errors.priceInPaise && <p className="field-error">{errors.priceInPaise}</p>}
        </div>
      </div>
      <div className="flex justify-end">
        <button className="btn-primary" disabled={mutation.isPending}>
          {mutation.isPending
            ? 'Saving...'
            : course
              ? 'Save & continue'
              : 'Create draft & continue'}
        </button>
      </div>
    </form>
  );
}

function ThumbnailStep({ course, onDone }) {
  const queryClient = useQueryClient();
  const [url, setUrl] = useState('');

  const mutation = useMutation({
    mutationFn: (body) => updateCourse(course.id, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['course-edit', course.id] });
      toast.success('Thumbnail updated');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  return (
    <div className="space-y-5">
      <div className="aspect-video max-w-md overflow-hidden rounded-lg border border-gray-200 bg-gray-100">
        {course.thumbnailUrl ? (
          <img
            src={course.thumbnailUrl}
            alt="Course thumbnail"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-gray-400">
            No thumbnail yet
          </div>
        )}
      </div>

      <FileUpload
        kind="thumbnail"
        label={course.thumbnailUrl ? 'Replace image' : 'Upload image'}
        onUploaded={({ url: secureUrl, publicId }) =>
          mutation.mutateAsync({ thumbnailUrl: secureUrl, thumbnailPublicId: publicId })
        }
      />
      <p className="text-xs text-gray-500">JPG, PNG or WEBP, up to 5 MB. 16:9 looks best.</p>

      <details className="text-sm text-gray-600">
        <summary className="cursor-pointer">
          No Cloudinary account? Paste an image URL instead
        </summary>
        <div className="mt-2 flex gap-2">
          <input
            className="input"
            placeholder="https://..."
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
          <button
            className="btn-secondary"
            disabled={!url}
            onClick={() => mutation.mutate({ thumbnailUrl: url, thumbnailPublicId: null })}
          >
            Use URL
          </button>
        </div>
      </details>

      <div className="flex justify-end">
        <button className="btn-primary" onClick={onDone}>
          Continue
        </button>
      </div>
    </div>
  );
}

function PublishStep({ course }) {
  const queryClient = useQueryClient();
  const lectures = course.sections.flatMap((s) => s.lectures);
  const checks = [
    ['Title and description', Boolean(course.title && course.description)],
    ['Thumbnail', Boolean(course.thumbnailUrl)],
    ['At least one lecture', lectures.length > 0],
    ['Every lecture has a video or PDF', lectures.length > 0 && lectures.every((l) => l.mediaUrl)],
  ];

  const mutation = useMutation({
    mutationFn: (isPublished) => publishCourse(course.id, isPublished),
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['course-edit', course.id] });
      queryClient.invalidateQueries({ queryKey: ['my-courses'] });
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      toast.success(saved.isPublished ? 'Course published 🎉' : 'Course unpublished');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  return (
    <div className="space-y-5">
      <ul className="space-y-2">
        {checks.map(([label, ok]) => (
          <li key={label} className="flex items-center gap-2 text-sm">
            <span className={ok ? 'text-green-600' : 'text-gray-400'}>{ok ? '✔' : '○'}</span>
            <span className={ok ? 'text-gray-800' : 'text-gray-500'}>{label}</span>
          </li>
        ))}
      </ul>

      <p className="text-sm text-gray-600">
        Status:{' '}
        <span
          className={`font-semibold ${course.isPublished ? 'text-green-600' : 'text-amber-600'}`}
        >
          {course.isPublished ? 'Published' : 'Draft'}
        </span>
      </p>

      <div className="flex flex-wrap gap-3">
        <button
          className={course.isPublished ? 'btn-secondary' : 'btn-primary'}
          disabled={mutation.isPending}
          onClick={() => mutation.mutate(!course.isPublished)}
        >
          {course.isPublished ? 'Unpublish' : 'Publish course'}
        </button>
        <Link to={`/courses/${course.slug}`} className="btn-secondary">
          View course page
        </Link>
      </div>
    </div>
  );
}
