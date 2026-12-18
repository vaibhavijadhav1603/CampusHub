import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  fetchAdminCourses,
  fetchAdminStats,
  fetchAdminUsers,
  unpublishCourseAsAdmin,
} from '../../api/admin';
import { getErrorMessage } from '../../api/axios';
import Pagination from '../../components/Pagination';
import StatTile, { StatTileSkeleton } from '../../components/StatTile';
import { formatDate, formatPrice } from '../../utils/format';

function useDebounced(value, ms = 400) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

export default function AdminPanel() {
  const [tab, setTab] = useState('courses');
  const stats = useQuery({ queryKey: ['admin-stats'], queryFn: fetchAdminStats });
  const s = stats.data;

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10">
      <h1 className="text-3xl font-bold text-gray-900">Admin panel</h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {!s ? (
          [1, 2, 3, 4].map((i) => <StatTileSkeleton key={i} />)
        ) : (
          <>
            <StatTile
              label="Students"
              value={s.users.STUDENT}
              hint={`${s.users.INSTRUCTOR} instructors`}
            />
            <StatTile
              label="Courses"
              value={s.totalCourses}
              hint={`${s.publishedCourses} published`}
            />
            <StatTile label="Enrollments" value={s.totalEnrollments} />
            <StatTile
              label="Platform revenue"
              value={s.totalRevenueInPaise ? formatPrice(s.totalRevenueInPaise) : '₹0'}
            />
          </>
        )}
      </div>

      <div className="flex gap-2 border-b border-gray-200">
        {['courses', 'users'].map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium capitalize ${
              tab === t
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'courses' ? <CoursesTable /> : <UsersTable />}
    </div>
  );
}

function CoursesTable() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(search);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-courses', q, page],
    queryFn: () => fetchAdminCourses({ search: q || undefined, page }),
    placeholderData: keepPreviousData,
  });

  const unpublish = useMutation({
    mutationFn: unpublishCourseAsAdmin,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-courses'] });
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      toast.success('Course unpublished');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  return (
    <div className="space-y-4">
      <input
        className="input max-w-sm"
        placeholder="Search by title..."
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(1);
        }}
      />
      <div className="card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-xs uppercase text-gray-500">
            <tr>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Instructor</th>
              <th className="px-4 py-3 text-right">Price</th>
              <th className="px-4 py-3 text-right">Students</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                  Loading...
                </td>
              </tr>
            ) : data.data.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                  No courses found.
                </td>
              </tr>
            ) : (
              data.data.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-medium text-gray-900">
                    <Link to={`/courses/${c.slug}`} className="hover:underline">
                      {c.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{c.instructor.name}</td>
                  <td className="px-4 py-3 text-right">{formatPrice(c.priceInPaise)}</td>
                  <td className="px-4 py-3 text-right">{c._count.enrollments}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded px-2 py-0.5 text-xs font-medium ${c.isPublished ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}
                    >
                      {c.isPublished ? 'Published' : 'Unpublished'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {c.isPublished && (
                      <button
                        className="font-medium text-red-600 hover:underline disabled:opacity-50"
                        disabled={unpublish.isPending}
                        onClick={() =>
                          window.confirm(`Unpublish "${c.title}"?`) && unpublish.mutate(c.id)
                        }
                      >
                        Unpublish
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {data && <Pagination page={page} totalPages={data.meta.totalPages} onChange={setPage} />}
    </div>
  );
}

function UsersTable() {
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(search);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-users', q, role, page],
    queryFn: () => fetchAdminUsers({ search: q || undefined, role: role || undefined, page }),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <input
          className="input max-w-sm"
          placeholder="Search name or email..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <select
          className="input w-auto"
          value={role}
          onChange={(e) => {
            setRole(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All roles</option>
          <option value="STUDENT">Students</option>
          <option value="INSTRUCTOR">Instructors</option>
          <option value="ADMIN">Admins</option>
        </select>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-xs uppercase text-gray-500">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3 text-right">Enrollments</th>
              <th className="px-4 py-3 text-right">Courses</th>
              <th className="px-4 py-3">Joined</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                  Loading...
                </td>
              </tr>
            ) : data.data.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                  No users found.
                </td>
              </tr>
            ) : (
              data.data.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-medium text-gray-900">{u.name}</td>
                  <td className="px-4 py-3 text-gray-600">{u.email}</td>
                  <td className="px-4 py-3">
                    <span className="rounded bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
                      {u.role}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">{u._count.enrollments}</td>
                  <td className="px-4 py-3 text-right">{u._count.courses}</td>
                  <td className="px-4 py-3 text-gray-600">{formatDate(u.createdAt)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {data && <Pagination page={page} totalPages={data.meta.totalPages} onChange={setPage} />}
    </div>
  );
}
