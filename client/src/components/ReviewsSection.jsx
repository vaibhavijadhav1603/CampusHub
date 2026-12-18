import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { createReview, deleteReview, fetchReviews, updateReview } from '../api/reviews';
import { getErrorMessage } from '../api/axios';
import Stars from './Stars';
import StarInput from './StarInput';
import Pagination from './Pagination';
import { formatDate } from '../utils/format';

export default function ReviewsSection({ course }) {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useQuery({
    queryKey: ['reviews', course.id, page],
    queryFn: () => fetchReviews(course.id, page),
    placeholderData: keepPreviousData,
  });

  return (
    <section>
      <h2 className="mb-4 text-2xl font-bold text-gray-900">Student reviews</h2>

      {data && <RatingSummary summary={data.summary} />}
      {course.isEnrolled && data && <ReviewForm course={course} myReview={data.myReview} />}

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="card h-24 animate-pulse bg-gray-100" />
          ))}
        </div>
      ) : data.data.length === 0 ? (
        <p className="text-sm text-gray-500">
          No reviews yet.{course.isEnrolled && ' Be the first to leave one!'}
        </p>
      ) : (
        <ul className="space-y-3">
          {data.data.map((r) => (
            <li key={r.id} className="card p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 font-semibold text-indigo-700">
                    {r.user.name[0]}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">{r.user.name}</p>
                    <p className="text-xs text-gray-500">{formatDate(r.createdAt)}</p>
                  </div>
                </div>
                <Stars rating={r.rating} />
              </div>
              {r.comment && <p className="mt-3 text-sm text-gray-700">{r.comment}</p>}
            </li>
          ))}
        </ul>
      )}

      {data && <Pagination page={page} totalPages={data.meta.totalPages} onChange={setPage} />}
    </section>
  );
}

function RatingSummary({ summary }) {
  if (!summary.ratingCount) return null;
  return (
    <div className="card mb-6 flex flex-col gap-6 p-5 sm:flex-row sm:items-center">
      <div className="text-center sm:w-40">
        <p className="text-5xl font-bold text-gray-900">{summary.avgRating.toFixed(1)}</p>
        <Stars rating={summary.avgRating} />
        <p className="mt-1 text-xs text-gray-500">{summary.ratingCount} ratings</p>
      </div>
      <div className="flex-1 space-y-1">
        {[5, 4, 3, 2, 1].map((star) => {
          const pct = Math.round((summary.distribution[star] / summary.ratingCount) * 100);
          return (
            <div key={star} className="flex items-center gap-2 text-sm">
              <span className="w-8 text-gray-600">{star}★</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-200">
                <div className="h-full bg-amber-400" style={{ width: `${pct}%` }} />
              </div>
              <span className="w-10 text-right text-gray-500">{pct}%</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ReviewForm({ course, myReview }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(!myReview);
  const [rating, setRating] = useState(myReview?.rating ?? 0);
  const [comment, setComment] = useState(myReview?.comment ?? '');

  // Rating changes the course's average, so refresh the course and the catalog too.
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['reviews', course.id] });
    queryClient.invalidateQueries({ queryKey: ['course', course.slug] });
    queryClient.invalidateQueries({ queryKey: ['courses'] });
  };

  const save = useMutation({
    mutationFn: () =>
      myReview
        ? updateReview(myReview.id, { rating, comment })
        : createReview(course.id, { rating, comment }),
    onSuccess: () => {
      refresh();
      setEditing(false);
      toast.success(myReview ? 'Review updated' : 'Thanks for your review!');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const remove = useMutation({
    mutationFn: () => deleteReview(myReview.id),
    onSuccess: () => {
      refresh();
      setRating(0);
      setComment('');
      setEditing(true);
      toast.success('Review deleted');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (!editing && myReview) {
    return (
      <div className="card mb-6 flex items-center justify-between gap-4 border-indigo-200 bg-indigo-50 p-4">
        <div>
          <p className="text-sm font-medium text-gray-900">Your review</p>
          <Stars rating={myReview.rating} />
          {myReview.comment && <p className="mt-1 text-sm text-gray-700">{myReview.comment}</p>}
        </div>
        <div className="flex shrink-0 gap-2">
          <button className="btn-secondary" onClick={() => setEditing(true)}>
            Edit
          </button>
          <button
            className="btn-secondary text-red-600"
            disabled={remove.isPending}
            onClick={() => window.confirm('Delete your review?') && remove.mutate()}
          >
            Delete
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="card mb-6 space-y-3 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!rating) return toast.error('Please pick a star rating');
        save.mutate();
      }}
    >
      <p className="font-medium text-gray-900">
        {myReview ? 'Edit your review' : 'Rate this course'}
      </p>
      <StarInput value={rating} onChange={setRating} />
      <textarea
        className="input"
        rows={3}
        maxLength={2000}
        placeholder="What did you like? What could be better? (optional)"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
      />
      <div className="flex gap-2">
        <button className="btn-primary" disabled={save.isPending}>
          {save.isPending ? 'Saving...' : 'Submit review'}
        </button>
        {myReview && (
          <button type="button" className="btn-secondary" onClick={() => setEditing(false)}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
