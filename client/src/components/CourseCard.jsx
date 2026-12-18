import { Link } from 'react-router-dom';
import Stars from './Stars';
import { formatPrice, levelLabel } from '../utils/format';

export default function CourseCard({ course }) {
  return (
    <Link
      to={`/courses/${course.slug}`}
      className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="aspect-video overflow-hidden bg-gray-100">
        {course.thumbnailUrl ? (
          <img
            src={course.thumbnailUrl}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-3xl text-gray-300">📘</div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4">
        <span className="text-xs font-medium uppercase tracking-wide text-indigo-600">
          {course.category} · {levelLabel(course.level)}
        </span>
        <h3 className="line-clamp-2 font-semibold text-gray-900">{course.title}</h3>
        <p className="text-sm text-gray-500">{course.instructor?.name}</p>
        <Stars rating={course.avgRating} count={course.ratingCount} />
        <p className="mt-auto pt-2 text-lg font-bold text-gray-900">
          {formatPrice(course.priceInPaise)}
        </p>
      </div>
    </Link>
  );
}

export function CourseCardSkeleton() {
  return (
    <div className="card animate-pulse overflow-hidden">
      <div className="aspect-video bg-gray-200" />
      <div className="space-y-2 p-4">
        <div className="h-3 w-1/3 rounded bg-gray-200" />
        <div className="h-4 w-full rounded bg-gray-200" />
        <div className="h-3 w-1/2 rounded bg-gray-200" />
        <div className="h-5 w-1/4 rounded bg-gray-200" />
      </div>
    </div>
  );
}

export function CourseGrid({ courses, isLoading, skeletons = 8 }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {isLoading
        ? Array.from({ length: skeletons }, (_, i) => <CourseCardSkeleton key={i} />)
        : courses.map((c) => <CourseCard key={c.id} course={c} />)}
    </div>
  );
}
