import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchMyEnrollments } from '../api/enrollments';
import { CourseCardSkeleton } from '../components/CourseCard';
import EmptyState from '../components/EmptyState';
import ProgressBar from '../components/ProgressBar';

export default function MyLearning() {
  const { data, isLoading } = useQuery({
    queryKey: ['my-enrollments'],
    queryFn: fetchMyEnrollments,
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <h1 className="text-3xl font-bold text-gray-900">My learning</h1>

      <div className="mt-6">
        {!isLoading && data.length === 0 ? (
          <EmptyState
            icon="🎒"
            title="You haven't enrolled in any courses yet"
            message="Browse the catalog and start learning something new today."
            action={
              <Link to="/courses" className="btn-primary">
                Browse courses
              </Link>
            }
          />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {isLoading
              ? Array.from({ length: 3 }, (_, i) => <CourseCardSkeleton key={i} />)
              : data.map(({ course, progressPercent, completedLectures, totalLectures }) => (
                  <Link
                    key={course.id}
                    to={`/learn/${course.slug}`}
                    className="card overflow-hidden transition hover:shadow-md"
                  >
                    {course.thumbnailUrl && (
                      <img
                        src={course.thumbnailUrl}
                        alt=""
                        className="aspect-video w-full object-cover"
                      />
                    )}
                    <div className="space-y-2 p-4">
                      <h3 className="line-clamp-2 font-semibold text-gray-900">{course.title}</h3>
                      <p className="text-sm text-gray-500">{course.instructor.name}</p>
                      <ProgressBar percent={progressPercent} />
                      <p className="text-xs text-gray-500">
                        {progressPercent === 100
                          ? 'Completed 🎉'
                          : `${progressPercent}% complete · ${completedLectures}/${totalLectures} lectures`}
                      </p>
                    </div>
                  </Link>
                ))}
          </div>
        )}
      </div>
    </div>
  );
}
