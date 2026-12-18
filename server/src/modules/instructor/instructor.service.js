const prisma = require('../../config/prisma');
const { serializeCourse } = require('../courses/courses.service');

// The instructor's courses with enrollment counts and revenue.
// Uses 2 queries in total (not 1 per course) to avoid the N+1 problem.
async function listMyCourses(instructorId) {
  const courses = await prisma.course.findMany({
    where: { instructorId },
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { enrollments: true, sections: true } } },
  });

  const revenue = await prisma.payment.groupBy({
    by: ['courseId'],
    where: { status: 'PAID', course: { instructorId } },
    _sum: { amountInPaise: true },
  });
  const revenueByCourse = new Map(revenue.map((r) => [r.courseId, r._sum.amountInPaise ?? 0]));

  return courses.map(({ _count, ...course }) => ({
    ...serializeCourse(course),
    enrollmentCount: _count.enrollments,
    sectionCount: _count.sections,
    revenueInPaise: revenueByCourse.get(course.id) ?? 0,
  }));
}

// Last N calendar months as "YYYY-MM", oldest first.
function lastMonths(n) {
  const now = new Date();
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (n - 1 - i), 1));
    return d.toISOString().slice(0, 7);
  });
}

// Dashboard numbers computed by Postgres with aggregate SQL (COUNT, SUM, GROUP BY),
// instead of loading every row into Node and adding them up there.
async function getStats(instructorId) {
  const [totals] = await prisma.$queryRaw`
    SELECT
      (SELECT COUNT(*) FROM "Course" WHERE "instructorId" = ${instructorId})::int AS "totalCourses",
      (SELECT COUNT(*) FROM "Course" WHERE "instructorId" = ${instructorId} AND "isPublished")::int AS "publishedCourses",
      (SELECT COUNT(DISTINCT e."userId") FROM "Enrollment" e
         JOIN "Course" c ON c.id = e."courseId" WHERE c."instructorId" = ${instructorId})::int AS "totalStudents",
      (SELECT COUNT(*) FROM "Enrollment" e
         JOIN "Course" c ON c.id = e."courseId" WHERE c."instructorId" = ${instructorId})::int AS "totalEnrollments",
      (SELECT COALESCE(SUM(p."amountInPaise"), 0) FROM "Payment" p
         JOIN "Course" c ON c.id = p."courseId"
         WHERE c."instructorId" = ${instructorId} AND p.status = 'PAID')::bigint AS "totalRevenueInPaise",
      (SELECT COALESCE(SUM(c."avgRating" * c."ratingCount") / NULLIF(SUM(c."ratingCount"), 0), 0)
         FROM "Course" c WHERE c."instructorId" = ${instructorId})::float AS "avgRating"
  `;

  const monthlyRows = await prisma.$queryRaw`
    SELECT to_char(date_trunc('month', p."createdAt"), 'YYYY-MM') AS month,
           SUM(p."amountInPaise")::bigint AS revenue,
           COUNT(*)::int AS sales
    FROM "Payment" p
    JOIN "Course" c ON c.id = p."courseId"
    WHERE c."instructorId" = ${instructorId}
      AND p.status = 'PAID'
      AND p."createdAt" >= date_trunc('month', now()) - interval '5 months'
    GROUP BY 1
    ORDER BY 1
  `;

  // Fill months with no sales with 0, so the chart always shows 6 bars.
  const byMonth = new Map(monthlyRows.map((r) => [r.month, r]));
  const monthlyRevenue = lastMonths(6).map((month) => ({
    month,
    revenueInPaise: Number(byMonth.get(month)?.revenue ?? 0),
    sales: byMonth.get(month)?.sales ?? 0,
  }));

  return {
    ...totals,
    // SUM returns BIGINT; JSON can't encode BigInt, so convert (safe up to 9e15 paise).
    totalRevenueInPaise: Number(totals.totalRevenueInPaise),
    avgRating: Math.round(totals.avgRating * 100) / 100,
    monthlyRevenue,
  };
}

module.exports = { listMyCourses, getStats };
