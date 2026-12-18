const prisma = require('../../config/prisma');
const ApiError = require('../../utils/ApiError');
const { paginate, pageMeta } = require('../../utils/pagination');

const reviewInclude = { user: { select: { id: true, name: true, avatarUrl: true } } };

// Runs `work` and then recomputes the course's avgRating/ratingCount in ONE transaction.
// SELECT ... FOR UPDATE locks the course row first, so two reviews saved at the same
// moment are processed one after the other and the average is never computed from
// stale data.
async function withRatingRecompute(courseId, work) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Course" WHERE id = ${courseId} FOR UPDATE`;

    const result = await work(tx);

    const agg = await tx.review.aggregate({
      where: { courseId },
      _avg: { rating: true },
      _count: { _all: true },
    });
    await tx.course.update({
      where: { id: courseId },
      data: {
        avgRating: (agg._avg.rating ?? 0).toFixed(2),
        ratingCount: agg._count._all,
      },
    });
    return result;
  });
}

async function listReviews(courseId, { page, limit }, viewer) {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true, avgRating: true, ratingCount: true },
  });
  if (!course) throw new ApiError(404, 'Course not found');

  const [reviews, total, breakdown, myReview] = await Promise.all([
    prisma.review.findMany({
      where: { courseId },
      include: reviewInclude,
      orderBy: { createdAt: 'desc' },
      ...paginate(page, limit),
    }),
    prisma.review.count({ where: { courseId } }),
    prisma.review.groupBy({ by: ['rating'], where: { courseId }, _count: { _all: true } }),
    viewer
      ? prisma.review.findUnique({ where: { userId_courseId: { userId: viewer.id, courseId } } })
      : null,
  ]);

  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  breakdown.forEach((b) => (distribution[b.rating] = b._count._all));

  return {
    reviews,
    meta: pageMeta(page, limit, total),
    summary: { avgRating: Number(course.avgRating), ratingCount: course.ratingCount, distribution },
    myReview,
  };
}

async function createReview(courseId, userId, { rating, comment }) {
  const enrolled = await prisma.enrollment.findUnique({
    where: { userId_courseId: { userId, courseId } },
  });
  if (!enrolled) throw new ApiError(403, 'Only enrolled students can review this course');

  try {
    return await withRatingRecompute(courseId, (tx) =>
      tx.review.create({ data: { courseId, userId, rating, comment }, include: reviewInclude })
    );
  } catch (err) {
    if (err.code === 'P2002') throw new ApiError(409, 'You have already reviewed this course');
    throw err;
  }
}

async function getOwnReview(reviewId, userId) {
  const review = await prisma.review.findUnique({ where: { id: reviewId } });
  if (!review) throw new ApiError(404, 'Review not found');
  if (review.userId !== userId) throw new ApiError(403, 'You can only change your own review');
  return review;
}

async function updateReview(reviewId, userId, data) {
  const review = await getOwnReview(reviewId, userId);
  return withRatingRecompute(review.courseId, (tx) =>
    tx.review.update({ where: { id: reviewId }, data, include: reviewInclude })
  );
}

async function deleteReview(reviewId, userId) {
  const review = await getOwnReview(reviewId, userId);
  await withRatingRecompute(review.courseId, (tx) => tx.review.delete({ where: { id: reviewId } }));
}

module.exports = { listReviews, createReview, updateReview, deleteReview };
