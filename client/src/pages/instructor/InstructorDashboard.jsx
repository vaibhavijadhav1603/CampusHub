import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchMyCourses } from '../../api/courses';
import Spinner from '../../components/Spinner';
import EmptyState from '../../components/EmptyState';
import { formatPrice } from '../../utils/format';

// Basic list for now; stats and revenue arrive in Phase 10.
export default function InstructorDashboard() {
  const { data: courses, isLoading } = useQuery({
    queryKey: ['my-courses'],
    queryFn: fetchMyCourses,
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-gray-900">My courses</h1>
        <Link to="/instructor/courses/new" className="btn-primary">
          + New course
        </Link>
      </div>
      <div className="mt-6">
        {isLoading ? (
          <Spinner />
        ) : courses.length === 0 ? (
          <EmptyState
            icon="🎓"
            title="No courses yet"
            message="Create your first course to start teaching."
          />
        ) : (
          <ul className="card divide-y divide-gray-200">
            {courses.map((c) => (
              <li key={c.id} className="flex items-center justify-between p-4">
                <div>
                  <p className="font-medium text-gray-900">{c.title}</p>
                  <p className="text-sm text-gray-500">
                    {formatPrice(c.priceInPaise)} · {c.isPublished ? 'Published' : 'Draft'}
                  </p>
                </div>
                <Link to={`/instructor/courses/${c.id}/edit`} className="btn-secondary">
                  Edit
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
