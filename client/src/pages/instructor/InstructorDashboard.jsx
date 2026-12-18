import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { deleteCourse, fetchInstructorStats, fetchMyCourses } from '../../api/courses';
import { getErrorMessage } from '../../api/axios';
import EmptyState from '../../components/EmptyState';
import RevenueChart from '../../components/RevenueChart';
import Stars from '../../components/Stars';
import StatTile, { StatTileSkeleton } from '../../components/StatTile';
import { formatPrice } from '../../utils/format';

const rupees = (paise) => (paise ? formatPrice(paise) : '₹0');

export default function InstructorDashboard() {
  const queryClient = useQueryClient();
  const stats = useQuery({ queryKey: ['instructor-stats'], queryFn: fetchInstructorStats });
  const courses = useQuery({ queryKey: ['my-courses'], queryFn: fetchMyCourses });

  const remove = useMutation({
    mutationFn: deleteCourse,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-courses'] });
      queryClient.invalidateQueries({ queryKey: ['instructor-stats'] });
      toast.success('Course deleted');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const s = stats.data;

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold text-gray-900">Instructor dashboard</h1>
        <Link to="/instructor/courses/new" className="btn-primary">
          + New course
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.isLoading ? (
          [1, 2, 3, 4].map((i) => <StatTileSkeleton key={i} />)
        ) : (
          <>
            <StatTile label="Total revenue" value={rupees(s.totalRevenueInPaise)} />
            <StatTile
              label="Students"
              value={s.totalStudents}
              hint={`${s.totalEnrollments} enrollments`}
            />
            <StatTile
              label="Courses"
              value={s.totalCourses}
              hint={`${s.publishedCourses} published`}
            />
            <StatTile label="Average rating" value={s.avgRating ? s.avgRating.toFixed(2) : '-'} />
          </>
        )}
      </div>

      {s && (
        <section className="card p-5">
          <h2 className="font-semibold text-gray-900">Revenue, last 6 months</h2>
          <div className="mt-4">
            <RevenueChart data={s.monthlyRevenue} />
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-xl font-semibold text-gray-900">Your courses</h2>
        {courses.isLoading ? (
          <div className="card h-40 animate-pulse bg-gray-100" />
        ) : courses.data.length === 0 ? (
          <EmptyState
            icon="🎓"
            title="No courses yet"
            message="Create your first course to start teaching."
            action={
              <Link to="/instructor/courses/new" className="btn-primary">
                Create a course
              </Link>
            }
          />
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3">Course</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Price</th>
                  <th className="px-4 py-3 text-right">Students</th>
                  <th className="px-4 py-3 text-right">Revenue</th>
                  <th className="px-4 py-3">Rating</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {courses.data.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-medium text-gray-900">
                      <Link to={`/courses/${c.slug}`} className="hover:underline">
                        {c.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded px-2 py-0.5 text-xs font-medium ${c.isPublished ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}
                      >
                        {c.isPublished ? 'Published' : 'Draft'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">{formatPrice(c.priceInPaise)}</td>
                    <td className="px-4 py-3 text-right">{c.enrollmentCount}</td>
                    <td className="px-4 py-3 text-right">{rupees(c.revenueInPaise)}</td>
                    <td className="px-4 py-3">
                      <Stars rating={c.avgRating} count={c.ratingCount} />
                    </td>
                    <td className="space-x-3 whitespace-nowrap px-4 py-3 text-right">
                      <Link
                        to={`/instructor/courses/${c.id}/edit`}
                        className="font-medium text-indigo-600 hover:underline"
                      >
                        Edit
                      </Link>
                      {c.enrollmentCount === 0 && (
                        <button
                          className="font-medium text-red-600 hover:underline"
                          onClick={() =>
                            window.confirm(`Delete "${c.title}"? This cannot be undone.`) &&
                            remove.mutate(c.id)
                          }
                        >
                          Delete
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
