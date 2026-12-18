import { useMemo } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { fetchCourse } from '../api/courses';
import { setLectureComplete } from '../api/enrollments';
import { getErrorMessage } from '../api/axios';
import LectureMedia from '../components/LectureMedia';
import ProgressBar from '../components/ProgressBar';
import Spinner from '../components/Spinner';
import { formatDuration } from '../utils/format';

export default function CoursePlayer() {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();

  const {
    data: course,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ['course', slug],
    queryFn: () => fetchCourse(slug),
  });

  const lectures = useMemo(() => course?.sections.flatMap((s) => s.lectures) ?? [], [course]);
  const completed = useMemo(() => new Set(course?.completedLectureIds ?? []), [course]);

  const toggle = useMutation({
    mutationFn: ({ lectureId, done }) => setLectureComplete(lectureId, done),
    onSuccess: (result) => {
      // Update the cached course directly instead of refetching the whole thing.
      queryClient.setQueryData(['course', slug], (old) => {
        const ids = new Set(old.completedLectureIds);
        if (result.completed) ids.add(result.lectureId);
        else ids.delete(result.lectureId);
        return { ...old, completedLectureIds: [...ids] };
      });
      queryClient.invalidateQueries({ queryKey: ['my-enrollments'] });
      if (result.progressPercent === 100 && result.completed) toast.success('Course completed! 🎉');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (isLoading) return <Spinner />;
  if (isError) return <Navigate to="/my-learning" replace />;
  if (!course.isEnrolled && !course.isOwner) return <Navigate to={`/courses/${slug}`} replace />;

  // Current lecture: from the URL, else the first one not completed yet.
  const current =
    lectures.find((l) => l.id === params.get('lecture')) ??
    lectures.find((l) => !completed.has(l.id)) ??
    lectures[0];
  const index = lectures.indexOf(current);
  const next = lectures[index + 1];
  const percent = lectures.length ? Math.round((completed.size / lectures.length) * 100) : 0;
  const isDone = current && completed.has(current.id);

  const select = (lecture) => setParams({ lecture: lecture.id });
  const markDone = () =>
    current && !isDone && course.isEnrolled && toggle.mutate({ lectureId: current.id, done: true });

  return (
    <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[1fr_340px]">
      <div className="min-w-0 space-y-4">
        <Link to={`/courses/${slug}`} className="text-sm text-gray-500 hover:text-gray-800">
          ← {course.title}
        </Link>

        {current ? (
          <>
            <LectureMedia lecture={current} onEnded={markDone} />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-xl font-bold text-gray-900">{current.title}</h1>
              <div className="flex gap-2">
                {course.isEnrolled && (
                  <button
                    className={isDone ? 'btn-secondary' : 'btn-primary'}
                    disabled={toggle.isPending}
                    onClick={() => toggle.mutate({ lectureId: current.id, done: !isDone })}
                  >
                    {isDone ? '✓ Completed (undo)' : 'Mark as complete'}
                  </button>
                )}
                {next && (
                  <button className="btn-secondary" onClick={() => select(next)}>
                    Next →
                  </button>
                )}
              </div>
            </div>
          </>
        ) : (
          <p className="text-gray-500">This course has no lectures yet.</p>
        )}
      </div>

      <aside className="card h-fit overflow-hidden lg:sticky lg:top-20">
        <div className="space-y-2 border-b border-gray-200 p-4">
          <p className="text-sm font-semibold text-gray-900">Your progress</p>
          <ProgressBar percent={percent} />
          <p className="text-xs text-gray-500">
            {completed.size} of {lectures.length} lectures · {percent}%
          </p>
        </div>
        <div className="max-h-[65vh] overflow-y-auto">
          {course.sections.map((section) => (
            <div key={section.id}>
              <p className="bg-gray-50 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
                {section.title}
              </p>
              <ul>
                {section.lectures.map((lecture) => (
                  <li key={lecture.id}>
                    <button
                      onClick={() => select(lecture)}
                      className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-gray-50 ${
                        lecture.id === current?.id
                          ? 'bg-indigo-50 font-medium text-indigo-700'
                          : 'text-gray-700'
                      }`}
                    >
                      <span
                        className={completed.has(lecture.id) ? 'text-green-600' : 'text-gray-300'}
                      >
                        {completed.has(lecture.id) ? '✔' : '○'}
                      </span>
                      <span className="flex-1">{lecture.title}</span>
                      <span className="text-xs text-gray-400">
                        {lecture.type === 'PDF' ? 'PDF' : formatDuration(lecture.durationSec)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}
