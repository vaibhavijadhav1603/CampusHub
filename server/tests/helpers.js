const bcrypt = require('bcrypt');
const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/prisma');
const { signAccessToken } = require('../src/utils/tokens');

// Wipes every table between tests so each test starts from a known state.
async function resetDb() {
  await prisma.$executeRawUnsafe(`
    TRUNCATE "Payment", "Review", "LectureProgress", "Enrollment", "Lecture",
             "Section", "Course", "RefreshToken", "User" CASCADE
  `);
}

let counter = 0;
const PASSWORD = 'Password123';
let cachedHash;

// Creates a user directly in the DB and returns it with a ready-to-use access token.
async function createUser(role = 'STUDENT', overrides = {}) {
  counter += 1;
  cachedHash = cachedHash || (await bcrypt.hash(PASSWORD, 4));
  const user = await prisma.user.create({
    data: {
      name: `${role.toLowerCase()} ${counter}`,
      email: `${role.toLowerCase()}${counter}@test.dev`,
      passwordHash: cachedHash,
      role,
      ...overrides,
    },
  });
  return {
    ...user,
    token: signAccessToken(user),
    auth: { Authorization: `Bearer ${signAccessToken(user)}` },
  };
}

// Creates a course with one section and `lectures` lectures.
async function createCourse(instructorId, overrides = {}, lectures = 2) {
  counter += 1;
  return prisma.course.create({
    data: {
      title: `Course ${counter}`,
      slug: `course-${counter}`,
      description: 'A test course description',
      category: 'Development',
      instructorId,
      isPublished: true,
      ...overrides,
      sections: {
        create: [
          {
            title: 'Section 1',
            position: 1,
            lectures: {
              create: Array.from({ length: lectures }, (_, i) => ({
                title: `Lecture ${i + 1}`,
                type: 'VIDEO',
                mediaUrl: `https://example.com/video${i + 1}.mp4`,
                position: i + 1,
                isPreview: i === 0,
                durationSec: 120,
              })),
            },
          },
        ],
      },
    },
    include: { sections: { include: { lectures: { orderBy: { position: 'asc' } } } } },
  });
}

module.exports = { app, prisma, request, resetDb, createUser, createCourse, PASSWORD };
