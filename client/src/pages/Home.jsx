import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchCourses } from '../api/courses';
import { CourseGrid } from '../components/CourseCard';
import { CATEGORIES } from '../utils/format';

function CourseRow({ title, params }) {
  const { data, isLoading } = useQuery({
    queryKey: ['courses', params],
    queryFn: () => fetchCourses(params),
  });
  if (!isLoading && !data?.data.length) return null;

  return (
    <section className="mx-auto max-w-7xl px-4 py-10">
      <div className="mb-5 flex items-end justify-between">
        <h2 className="text-2xl font-bold text-gray-900">{title}</h2>
        <Link
          to={`/courses?sort=${params.sort}`}
          className="text-sm font-medium text-indigo-600 hover:underline"
        >
          See all →
        </Link>
      </div>
      <CourseGrid courses={data?.data ?? []} isLoading={isLoading} skeletons={4} />
    </section>
  );
}

export default function Home() {
  return (
    <>
      <section className="bg-gradient-to-br from-indigo-600 to-violet-600 text-white">
        <div className="mx-auto max-w-7xl px-4 py-20">
          <h1 className="max-w-2xl text-4xl font-extrabold leading-tight md:text-5xl">
            Learn the skills that get you hired.
          </h1>
          <p className="mt-4 max-w-xl text-lg text-indigo-100">
            Courses taught by real practitioners. Learn at your own pace, track your progress, and
            build real projects.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/courses" className="btn bg-white text-indigo-700 hover:bg-indigo-50">
              Browse courses
            </Link>
            <Link
              to="/register"
              className="btn border border-white/40 text-white hover:bg-white/10"
            >
              Start teaching
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-10">
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <Link
              key={c}
              to={`/courses?category=${encodeURIComponent(c)}`}
              className="rounded-full border border-gray-200 bg-white px-4 py-1.5 text-sm text-gray-700 hover:border-indigo-300 hover:text-indigo-700"
            >
              {c}
            </Link>
          ))}
        </div>
      </section>

      <CourseRow title="Top rated" params={{ sort: 'rating', limit: 4 }} />
      <CourseRow title="New & noteworthy" params={{ sort: 'newest', limit: 4 }} />
    </>
  );
}
