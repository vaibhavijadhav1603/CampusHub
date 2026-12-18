import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  createLecture,
  createSection,
  deleteLecture,
  deleteSection,
  updateLecture,
  updateSection,
} from '../../api/courses';
import { getErrorMessage } from '../../api/axios';
import FileUpload from '../../components/FileUpload';
import { formatDuration } from '../../utils/format';

// One hook for every curriculum change: run it, refetch the course, toast on error.
function useCurriculumMutation(courseId, fn, successMsg) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['course-edit', courseId] });
      if (successMsg) toast.success(successMsg);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export default function CurriculumEditor({ course, onDone }) {
  const [title, setTitle] = useState('');
  const addSection = useCurriculumMutation(
    course.id,
    (t) => createSection(course.id, { title: t }),
    'Section added'
  );

  return (
    <div className="space-y-6">
      {course.sections.length === 0 && (
        <p className="text-sm text-gray-500">
          Start by adding a section, e.g. &quot;Introduction&quot;.
        </p>
      )}

      {course.sections.map((section, i) => (
        <SectionEditor key={section.id} index={i + 1} section={section} courseId={course.id} />
      ))}

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          addSection.mutate(title, { onSuccess: () => setTitle('') });
        }}
      >
        <input
          className="input"
          placeholder="New section title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          minLength={2}
        />
        <button className="btn-secondary shrink-0" disabled={addSection.isPending}>
          + Add section
        </button>
      </form>

      <div className="flex justify-end">
        <button className="btn-primary" onClick={onDone}>
          Continue to publish
        </button>
      </div>
    </div>
  );
}

function SectionEditor({ section, index, courseId }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(section.title);
  const [lectureTitle, setLectureTitle] = useState('');
  const [lectureType, setLectureType] = useState('VIDEO');

  const rename = useCurriculumMutation(courseId, (t) => updateSection(section.id, { title: t }));
  const remove = useCurriculumMutation(
    courseId,
    () => deleteSection(section.id),
    'Section deleted'
  );
  const addLecture = useCurriculumMutation(
    courseId,
    (body) => createLecture(section.id, body),
    'Lecture added - now upload its media'
  );

  return (
    <div className="rounded-lg border border-gray-200">
      <div className="flex items-center justify-between gap-2 bg-gray-50 px-4 py-3">
        {editing ? (
          <form
            className="flex flex-1 gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              rename.mutate(title, { onSuccess: () => setEditing(false) });
            }}
          >
            <input
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
            />
            <button className="btn-primary">Save</button>
          </form>
        ) : (
          <h3 className="font-semibold text-gray-900">
            Section {index}: {section.title}
          </h3>
        )}
        <div className="flex shrink-0 gap-3 text-sm">
          <button
            className="text-gray-500 hover:text-gray-900"
            onClick={() => setEditing((v) => !v)}
          >
            {editing ? 'Cancel' : 'Rename'}
          </button>
          <button
            className="text-red-600 hover:text-red-800"
            onClick={() =>
              window.confirm('Delete this section and all its lectures?') && remove.mutate()
            }
          >
            Delete
          </button>
        </div>
      </div>

      <ul className="divide-y divide-gray-100">
        {section.lectures.map((lecture) => (
          <LectureRow key={lecture.id} lecture={lecture} courseId={courseId} />
        ))}
      </ul>

      <form
        className="flex flex-wrap gap-2 border-t border-gray-100 p-3"
        onSubmit={(e) => {
          e.preventDefault();
          addLecture.mutate(
            { title: lectureTitle, type: lectureType },
            { onSuccess: () => setLectureTitle('') }
          );
        }}
      >
        <input
          className="input flex-1"
          placeholder="New lecture title"
          value={lectureTitle}
          onChange={(e) => setLectureTitle(e.target.value)}
          required
          minLength={2}
        />
        <select
          className="input w-auto"
          value={lectureType}
          onChange={(e) => setLectureType(e.target.value)}
        >
          <option value="VIDEO">Video</option>
          <option value="PDF">PDF</option>
        </select>
        <button className="btn-secondary" disabled={addLecture.isPending}>
          + Add lecture
        </button>
      </form>
    </div>
  );
}

function LectureRow({ lecture, courseId }) {
  const [url, setUrl] = useState('');
  const update = useCurriculumMutation(courseId, (body) => updateLecture(lecture.id, body));
  const remove = useCurriculumMutation(
    courseId,
    () => deleteLecture(lecture.id),
    'Lecture deleted'
  );

  return (
    <li className="space-y-2 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm">
          <span>{lecture.type === 'PDF' ? '📄' : '🎬'}</span>
          <span className="font-medium text-gray-800">{lecture.title}</span>
          {lecture.mediaUrl ? (
            <span className="rounded bg-green-100 px-1.5 py-0.5 text-xs text-green-700">
              media ✓ {lecture.durationSec > 0 && `· ${formatDuration(lecture.durationSec)}`}
            </span>
          ) : (
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-700">
              no media
            </span>
          )}
        </div>
        <div className="flex items-center gap-4 text-sm">
          <label className="flex items-center gap-1 text-gray-600">
            <input
              type="checkbox"
              checked={lecture.isPreview}
              onChange={(e) => update.mutate({ isPreview: e.target.checked })}
            />
            Free preview
          </label>
          <button
            className="text-red-600 hover:text-red-800"
            onClick={() => window.confirm('Delete this lecture?') && remove.mutate()}
          >
            Delete
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-start gap-3">
        <div className="w-56">
          <FileUpload
            kind={lecture.type === 'PDF' ? 'pdf' : 'video'}
            label={
              lecture.mediaUrl
                ? 'Replace file'
                : `Upload ${lecture.type === 'PDF' ? 'PDF' : 'video'}`
            }
            onUploaded={({ url: secureUrl, publicId, durationSec }) =>
              update.mutateAsync({ mediaUrl: secureUrl, mediaPublicId: publicId, durationSec })
            }
          />
        </div>
        <form
          className="flex flex-1 gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            update.mutate({ mediaUrl: url, mediaPublicId: null }, { onSuccess: () => setUrl('') });
          }}
        >
          <input
            className="input"
            placeholder="...or paste a media URL"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
          <button className="btn-secondary" disabled={!url}>
            Save URL
          </button>
        </form>
      </div>
    </li>
  );
}
