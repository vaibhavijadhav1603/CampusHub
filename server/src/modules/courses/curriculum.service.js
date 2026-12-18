const prisma = require('../../config/prisma');
const ApiError = require('../../utils/ApiError');
const { getOwnedCourse } = require('./courses.service');
const media = require('../media/media.service');

async function getOwnedSection(sectionId, userId) {
  const section = await prisma.section.findUnique({
    where: { id: sectionId },
    include: { course: { select: { instructorId: true } } },
  });
  if (!section) throw new ApiError(404, 'Section not found');
  if (section.course.instructorId !== userId) throw new ApiError(403, 'Not your course');
  return section;
}

async function getOwnedLecture(lectureId, userId) {
  const lecture = await prisma.lecture.findUnique({
    where: { id: lectureId },
    include: { section: { include: { course: { select: { instructorId: true } } } } },
  });
  if (!lecture) throw new ApiError(404, 'Lecture not found');
  if (lecture.section.course.instructorId !== userId) throw new ApiError(403, 'Not your course');
  return lecture;
}

// New items go to the end: position = current max + 1.
async function nextPosition(model, where) {
  const { _max } = await prisma[model].aggregate({ where, _max: { position: true } });
  return (_max.position ?? 0) + 1;
}

async function createSection(courseId, userId, { title }) {
  await getOwnedCourse(courseId, userId);
  const position = await nextPosition('section', { courseId });
  return prisma.section.create({ data: { courseId, title, position } });
}

async function updateSection(sectionId, userId, data) {
  await getOwnedSection(sectionId, userId);
  return prisma.section.update({ where: { id: sectionId }, data });
}

async function deleteSection(sectionId, userId) {
  await getOwnedSection(sectionId, userId);
  const lectures = await prisma.lecture.findMany({ where: { sectionId } });
  await prisma.section.delete({ where: { id: sectionId } }); // cascades to lectures
  await Promise.all(lectures.map((l) => media.deleteFile(l.mediaKey)));
}

async function createLecture(sectionId, userId, data) {
  await getOwnedSection(sectionId, userId);
  media.assertOwnFolder(data.mediaKey, userId);
  const position = await nextPosition('lecture', { sectionId });
  return prisma.lecture.create({ data: { ...data, sectionId, position } });
}

async function updateLecture(lectureId, userId, data) {
  const existing = await getOwnedLecture(lectureId, userId);
  media.assertOwnFolder(data.mediaKey, userId);
  const lecture = await prisma.lecture.update({ where: { id: lectureId }, data });

  // Media replaced -> delete the old file from storage.
  if ('mediaKey' in data && existing.mediaKey !== data.mediaKey) {
    await media.deleteFile(existing.mediaKey);
  }
  return lecture;
}

async function deleteLecture(lectureId, userId) {
  const lecture = await getOwnedLecture(lectureId, userId);
  await prisma.lecture.delete({ where: { id: lectureId } });
  await media.deleteFile(lecture.mediaKey);
}

module.exports = {
  createSection,
  updateSection,
  deleteSection,
  createLecture,
  updateLecture,
  deleteLecture,
};
