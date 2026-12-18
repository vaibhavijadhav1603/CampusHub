const prisma = require('../../config/prisma');
const ApiError = require('../../utils/ApiError');
const { uniqueCourseSlug } = require('../../utils/slug');
const { paginate, pageMeta } = require('../../utils/pagination');
const media = require('../media/media.service');

// Prisma returns Decimal columns as Decimal objects; send plain numbers to the client.
function serializeCourse(course) {
  return { ...course, avgRating: Number(course.avgRating) };
}

const cardSelect = {
  id: true,
  title: true,
  slug: true,
  description: true,
  category: true,
  level: true,
  priceInPaise: true,
  thumbnailUrl: true,
  avgRating: true,
  ratingCount: true,
  createdAt: true,
  instructor: { select: { id: true, name: true } },
};

const ORDER_BY = {
  newest: [{ createdAt: 'desc' }],
  rating: [{ avgRating: 'desc' }, { ratingCount: 'desc' }],
  price: [{ priceInPaise: 'asc' }, { createdAt: 'desc' }],
  price_desc: [{ priceInPaise: 'desc' }, { createdAt: 'desc' }],
};

async function listPublishedCourses(q) {
  const where = { isPublished: true };
  if (q.search) {
    where.OR = [
      { title: { contains: q.search, mode: 'insensitive' } },
      { description: { contains: q.search, mode: 'insensitive' } },
    ];
  }
  if (q.category) where.category = q.category;
  if (q.level) where.level = q.level;
  if (q.minPrice !== undefined || q.maxPrice !== undefined) {
    where.priceInPaise = { gte: q.minPrice, lte: q.maxPrice };
  }

  // Run the page query and the count in one round trip.
  const [courses, total] = await prisma.$transaction([
    prisma.course.findMany({
      where,
      select: cardSelect,
      orderBy: ORDER_BY[q.sort],
      ...paginate(q.page, q.limit),
    }),
    prisma.course.count({ where }),
  ]);

  return { courses: courses.map(serializeCourse), meta: pageMeta(q.page, q.limit, total) };
}

const curriculumInclude = {
  instructor: { select: { id: true, name: true, avatarUrl: true } },
  sections: {
    orderBy: { position: 'asc' },
    include: { lectures: { orderBy: { position: 'asc' } } },
  },
};

// Public course page. Everyone sees the curriculum titles, but media URLs are only
// sent for preview lectures, unless the viewer is enrolled, the owner, or an admin.
async function getCourseBySlug(slug, viewer) {
  const course = await prisma.course.findUnique({ where: { slug }, include: curriculumInclude });
  if (!course) throw new ApiError(404, 'Course not found');

  const isOwner = viewer?.id === course.instructorId;
  const isAdmin = viewer?.role === 'ADMIN';
  if (!course.isPublished && !isOwner && !isAdmin) throw new ApiError(404, 'Course not found');

  const [enrollment, enrollmentCount] = await Promise.all([
    viewer
      ? prisma.enrollment.findUnique({
          where: { userId_courseId: { userId: viewer.id, courseId: course.id } },
        })
      : null,
    prisma.enrollment.count({ where: { courseId: course.id } }),
  ]);

  const isEnrolled = Boolean(enrollment);
  const fullAccess = isEnrolled || isOwner || isAdmin;

  let completedLectureIds = [];
  if (isEnrolled) {
    const done = await prisma.lectureProgress.findMany({
      where: { userId: viewer.id, lecture: { section: { courseId: course.id } } },
      select: { lectureId: true },
    });
    completedLectureIds = done.map((d) => d.lectureId);
  }

  let lectureCount = 0;
  let totalDurationSec = 0;
  const sections = await Promise.all(
    course.sections.map(async (section) => ({
      id: section.id,
      title: section.title,
      position: section.position,
      lectures: await Promise.all(
        section.lectures.map(async (lecture) => {
          lectureCount += 1;
          totalDurationSec += lecture.durationSec;
          const canWatch = fullAccess || lecture.isPreview;
          return {
            id: lecture.id,
            title: lecture.title,
            type: lecture.type,
            durationSec: lecture.durationSec,
            position: lecture.position,
            isPreview: lecture.isPreview,
            // A signed, expiring link - only for people allowed to watch this lecture.
            mediaUrl: canWatch ? await media.lectureMediaUrl(lecture) : null,
          };
        })
      ),
    }))
  );

  // eslint-disable-next-line no-unused-vars
  const { thumbnailKey, ...publicFields } = course;
  return serializeCourse({
    ...publicFields,
    sections,
    lectureCount,
    totalDurationSec,
    enrollmentCount,
    isEnrolled,
    isOwner,
    completedLectureIds,
  });
}

// Loads a course and checks the current user owns it (404 if missing, 403 if not theirs).
async function getOwnedCourse(courseId, userId, include) {
  const course = await prisma.course.findUnique({ where: { id: courseId }, include });
  if (!course) throw new ApiError(404, 'Course not found');
  if (course.instructorId !== userId)
    throw new ApiError(403, 'You can only manage your own courses');
  return course;
}

// Full course including media IDs, for the instructor's editor.
async function getCourseForEditing(courseId, userId) {
  return serializeCourse(await getOwnedCourse(courseId, userId, curriculumInclude));
}

async function createCourse(instructorId, data) {
  media.assertOwnFolder(data.thumbnailKey, instructorId);
  const slug = await uniqueCourseSlug(data.title);
  const course = await prisma.course.create({ data: { ...data, slug, instructorId } });
  return serializeCourse(course);
}

async function updateCourse(courseId, userId, data) {
  const existing = await getOwnedCourse(courseId, userId);
  media.assertOwnFolder(data.thumbnailKey, userId);
  const course = await prisma.course.update({ where: { id: courseId }, data });

  // Thumbnail replaced -> delete the old image from storage (best effort).
  if ('thumbnailKey' in data && existing.thumbnailKey !== data.thumbnailKey) {
    await media.deleteFile(existing.thumbnailKey);
  }
  return serializeCourse(course);
}

async function deleteCourse(courseId, userId) {
  const course = await getOwnedCourse(courseId, userId, {
    sections: { include: { lectures: true } },
    _count: { select: { enrollments: true } },
  });
  if (course._count.enrollments > 0) {
    throw new ApiError(409, 'This course has enrolled students. Unpublish it instead of deleting.');
  }

  await prisma.$transaction([
    // Abandoned (CREATED/FAILED) orders would otherwise block the delete.
    prisma.payment.deleteMany({ where: { courseId, status: { not: 'PAID' } } }),
    prisma.course.delete({ where: { id: courseId } }),
  ]);

  const lectures = course.sections.flatMap((s) => s.lectures);
  await Promise.all([
    media.deleteFile(course.thumbnailKey),
    ...lectures.map((l) => media.deleteFile(l.mediaKey)),
  ]);
}

async function setPublished(courseId, userId, isPublished) {
  await getOwnedCourse(courseId, userId);

  if (isPublished) {
    const lectures = await prisma.lecture.findMany({
      where: { section: { courseId } },
      select: { mediaUrl: true },
    });
    if (lectures.length === 0) {
      throw new ApiError(400, 'Add at least one lecture before publishing');
    }
    const missing = lectures.filter((l) => !l.mediaUrl).length;
    if (missing > 0) {
      throw new ApiError(400, `${missing} lecture(s) have no video or PDF uploaded yet`);
    }
  }

  const course = await prisma.course.update({ where: { id: courseId }, data: { isPublished } });
  return serializeCourse(course);
}

module.exports = {
  serializeCourse,
  cardSelect,
  listPublishedCourses,
  getCourseBySlug,
  getOwnedCourse,
  getCourseForEditing,
  createCourse,
  updateCourse,
  deleteCourse,
  setPublished,
};
