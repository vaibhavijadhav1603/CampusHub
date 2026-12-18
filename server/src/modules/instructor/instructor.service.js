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

module.exports = { listMyCourses };
