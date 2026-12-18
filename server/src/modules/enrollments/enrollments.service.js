const { Prisma } = require('@prisma/client');
const prisma = require('../../config/prisma');
const ApiError = require('../../utils/ApiError');
const { serializeCourse, cardSelect } = require('../courses/courses.service');

async function enrollFree(courseId, userId) {
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course || !course.isPublished) throw new ApiError(404, 'Course not found');
  if (course.instructorId === userId)
    throw new ApiError(400, 'You cannot enroll in your own course');
  if (course.priceInPaise > 0)
    throw new ApiError(400, 'This is a paid course - please purchase it');

  try {
    return await prisma.enrollment.create({ data: { userId, courseId } });
  } catch (err) {
    // The unique(userId, courseId) constraint is the real guard against double enrollment,
    // even if two requests arrive at the same moment.
    if (err.code === 'P2002') throw new ApiError(409, 'You are already enrolled in this course');
    throw err;
  }
}

// Lecture totals and completed counts for many courses in 2 grouped SQL queries,
// instead of 2 queries per course (the N+1 problem).
async function progressByCourse(userId, courseIds) {
  if (courseIds.length === 0) return new Map();
  const ids = Prisma.join(courseIds);

  const [totals, completed] = await Promise.all([
    prisma.$queryRaw`
      SELECT s."courseId", COUNT(l.id)::int AS total
      FROM "Lecture" l JOIN "Section" s ON s.id = l."sectionId"
      WHERE s."courseId" IN (${ids})
      GROUP BY s."courseId"`,
    prisma.$queryRaw`
      SELECT s."courseId", COUNT(*)::int AS done
      FROM "LectureProgress" p
      JOIN "Lecture" l ON l.id = p."lectureId"
      JOIN "Section" s ON s.id = l."sectionId"
      WHERE p."userId" = ${userId} AND s."courseId" IN (${ids})
      GROUP BY s."courseId"`,
  ]);

  const result = new Map(courseIds.map((id) => [id, { total: 0, done: 0 }]));
  totals.forEach((r) => (result.get(r.courseId).total = r.total));
  completed.forEach((r) => (result.get(r.courseId).done = r.done));
  return result;
}

const percent = ({ total, done }) => (total === 0 ? 0 : Math.round((done / total) * 100));

async function listMyEnrollments(userId) {
  const enrollments = await prisma.enrollment.findMany({
    where: { userId },
    orderBy: { enrolledAt: 'desc' },
    include: { course: { select: cardSelect } },
  });

  const progress = await progressByCourse(
    userId,
    enrollments.map((e) => e.course.id)
  );

  return enrollments.map((e) => {
    const p = progress.get(e.course.id);
    return {
      enrolledAt: e.enrolledAt,
      course: serializeCourse(e.course),
      totalLectures: p.total,
      completedLectures: p.done,
      progressPercent: percent(p),
    };
  });
}

async function getEnrolledLecture(lectureId, userId) {
  const lecture = await prisma.lecture.findUnique({
    where: { id: lectureId },
    select: { id: true, section: { select: { courseId: true } } },
  });
  if (!lecture) throw new ApiError(404, 'Lecture not found');

  const courseId = lecture.section.courseId;
  const enrolled = await prisma.enrollment.findUnique({
    where: { userId_courseId: { userId, courseId } },
  });
  if (!enrolled) throw new ApiError(403, 'Enroll in this course to track progress');
  return { courseId };
}

async function setLectureComplete(lectureId, userId, completed) {
  const { courseId } = await getEnrolledLecture(lectureId, userId);

  if (completed) {
    // upsert = idempotent: marking an already-completed lecture is not an error.
    await prisma.lectureProgress.upsert({
      where: { userId_lectureId: { userId, lectureId } },
      create: { userId, lectureId },
      update: {},
    });
  } else {
    await prisma.lectureProgress.deleteMany({ where: { userId, lectureId } });
  }

  const p = (await progressByCourse(userId, [courseId])).get(courseId);
  return {
    lectureId,
    completed,
    completedLectures: p.done,
    totalLectures: p.total,
    progressPercent: percent(p),
  };
}

module.exports = { enrollFree, listMyEnrollments, setLectureComplete };
