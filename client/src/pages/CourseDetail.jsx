import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchCourse } from '../api/courses';
import Stars from '../components/Stars';
import Curriculum from '../components/Curriculum';
import CourseAction from '../components/CourseAction';
import Modal from '../components/Modal';
import LectureMedia from '../components/LectureMedia';
import Spinner from '../components/Spinner';
import EmptyState from '../components/EmptyState';
import ReviewsSection from '../components/ReviewsSection';
import { formatDuration, formatPrice, levelLabel } from '../utils/format';

export default function CourseDetail() {
  const { slug } = useParams();
  const [preview, setPreview] = useState(null);
  const {
    data: course,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ['course', slug],
    queryFn: () => fetchCourse(slug),
  });

  if (isLoading) return <Spinner />;
  if (isError)
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          icon="🔎"
          title="Course not found"
          message="It may have been removed or unpublished."
        />
      </div>
    );

  return (
    <>
      <section className="bg-gray-900 text-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 lg:grid-cols-3">
          <div className="lg:col-span-2">
            {!course.isPublished && (
              <span className="mb-3 inline-block rounded bg-amber-400 px-2 py-0.5 text-xs font-bold text-gray-900">
                DRAFT - only you can see this
              </span>
            )}
            <p className="text-sm font-medium text-indigo-300">
              {course.category} · {levelLabel(course.level)}
            </p>
            <h1 className="mt-2 text-3xl font-bold md:text-4xl">{course.title}</h1>
            <p className="mt-4 whitespace-pre-line text-gray-300">{course.description}</p>
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-gray-300">
              <Stars rating={course.avgRating} count={course.ratingCount} />
              <span>{course.enrollmentCount} students</span>
              <span>
                {course.lectureCount} lectures · {formatDuration(course.totalDurationSec)}
              </span>
              <span>
                By <span className="font-medium text-white">{course.instructor.name}</span>
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 lg:grid-cols-3">
        <div className="space-y-10 lg:col-span-2">
          <section>
            <h2 className="mb-4 text-2xl font-bold text-gray-900">Course content</h2>
            {course.sections.length ? (
              <Curriculum sections={course.sections} onPreview={setPreview} />
            ) : (
              <EmptyState title="No lectures yet" />
            )}
          </section>
          <ReviewsSection course={course} />
        </div>

        {/* Sticky purchase card (moves above content on mobile) */}
        <aside className="order-first lg:order-none lg:-mt-64">
          <div className="card sticky top-24 overflow-hidden">
            {course.thumbnailUrl && (
              <img src={course.thumbnailUrl} alt="" className="aspect-video w-full object-cover" />
            )}
            <div className="space-y-4 p-5">
              <p className="text-3xl font-bold text-gray-900">{formatPrice(course.priceInPaise)}</p>
              <CourseAction course={course} />
              <ul className="space-y-1 text-sm text-gray-600">
                <li>📚 {course.lectureCount} lectures</li>
                <li>⏱️ {formatDuration(course.totalDurationSec)} of video</li>
                <li>♾️ Lifetime access</li>
              </ul>
            </div>
          </div>
        </aside>
      </div>

      {preview && (
        <Modal title={`Preview: ${preview.title}`} onClose={() => setPreview(null)} wide>
          <LectureMedia lecture={preview} />
        </Modal>
      )}
    </>
  );
}
