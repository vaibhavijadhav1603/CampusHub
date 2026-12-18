const prisma = require('../../config/prisma');
const ApiError = require('../../utils/ApiError');
const { paginate, pageMeta } = require('../../utils/pagination');
const { serializeCourse } = require('../courses/courses.service');

async function listUsers({ search, role, page, limit }) {
  const where = {};
  if (role) where.role = role;
  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
    ];
  }

  const [users, total] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      // Explicit select: passwordHash is never sent, not even to admins.
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        _count: { select: { enrollments: true, courses: true } },
      },
      ...paginate(page, limit),
    }),
    prisma.user.count({ where }),
  ]);
  return { users, meta: pageMeta(page, limit, total) };
}

async function listCourses({ search, page, limit }) {
  const where = search ? { title: { contains: search, mode: 'insensitive' } } : {};
  const [courses, total] = await prisma.$transaction([
    prisma.course.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        title: true,
        slug: true,
        priceInPaise: true,
        isPublished: true,
        avgRating: true,
        ratingCount: true,
        createdAt: true,
        instructor: { select: { id: true, name: true, email: true } },
        _count: { select: { enrollments: true } },
      },
      ...paginate(page, limit),
    }),
    prisma.course.count({ where }),
  ]);
  return { courses: courses.map(serializeCourse), meta: pageMeta(page, limit, total) };
}

async function unpublishCourse(courseId) {
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course) throw new ApiError(404, 'Course not found');
  return serializeCourse(
    await prisma.course.update({ where: { id: courseId }, data: { isPublished: false } })
  );
}

async function getStats() {
  const [usersByRole, courses, published, enrollments, revenue] = await Promise.all([
    prisma.user.groupBy({ by: ['role'], _count: { _all: true } }),
    prisma.course.count(),
    prisma.course.count({ where: { isPublished: true } }),
    prisma.enrollment.count(),
    prisma.payment.aggregate({ where: { status: 'PAID' }, _sum: { amountInPaise: true } }),
  ]);
  const roles = { STUDENT: 0, INSTRUCTOR: 0, ADMIN: 0 };
  usersByRole.forEach((r) => (roles[r.role] = r._count._all));

  return {
    users: roles,
    totalCourses: courses,
    publishedCourses: published,
    totalEnrollments: enrollments,
    totalRevenueInPaise: revenue._sum.amountInPaise ?? 0,
  };
}

module.exports = { listUsers, listCourses, unpublishCourse, getStats };
