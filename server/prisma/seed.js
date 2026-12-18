/* Seed script: wipes the database and fills it with demo data.
 * Run with: npm run db:seed  (all demo users share the password below)
 */
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();
const DEMO_PASSWORD = 'Password@123';

// Public sample media hosted online, so seeded courses play without uploading anything.
const SAMPLE_VIDEO = 'https://res.cloudinary.com/demo/video/upload/dog.mp4';
const SAMPLE_PDF = 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf';
const thumb = (seed) => `https://picsum.photos/seed/${seed}/640/360`;

const courses = [
  {
    title: 'Modern JavaScript from Scratch',
    category: 'Development',
    level: 'BEGINNER',
    priceInPaise: 0,
    instructor: 0,
    description:
      'Learn variables, functions, arrays, objects, async/await and the DOM by building small projects.',
  },
  {
    title: 'React 18 - The Practical Guide',
    category: 'Development',
    level: 'INTERMEDIATE',
    priceInPaise: 49900,
    instructor: 0,
    description:
      'Hooks, routing, server state with TanStack Query and building a real app end to end.',
  },
  {
    title: 'Node.js & Express REST APIs',
    category: 'Development',
    level: 'INTERMEDIATE',
    priceInPaise: 69900,
    instructor: 0,
    description: 'Design and build secure REST APIs with Express, PostgreSQL, Prisma and JWT auth.',
  },
  {
    title: 'UI Design Fundamentals',
    category: 'Design',
    level: 'BEGINNER',
    priceInPaise: 29900,
    instructor: 1,
    description:
      'Colour, typography, spacing and layout - the principles behind interfaces that feel right.',
  },
  {
    title: 'Data Analysis with Python',
    category: 'Data Science',
    level: 'BEGINNER',
    priceInPaise: 0,
    instructor: 1,
    description: 'Use pandas and matplotlib to clean, explore and visualise real datasets.',
  },
  {
    title: 'System Design for Interviews',
    category: 'Development',
    level: 'ADVANCED',
    priceInPaise: 99900,
    instructor: 1,
    description:
      'Caching, queues, sharding, rate limiting and how to talk through a design out loud.',
  },
];

const slugify = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

const comments = [
  'Clear explanations and great pace.',
  'Exactly what I needed, thank you!',
  'Good content, a few parts could be deeper.',
  'Loved the projects.',
  null,
];

async function main() {
  console.log('Clearing old data...');
  // Delete children before parents (Payment restricts Course deletion).
  await prisma.payment.deleteMany();
  await prisma.user.deleteMany(); // cascades to everything else

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  const admin = await prisma.user.create({
    data: { name: 'Admin User', email: 'admin@campushub.dev', passwordHash, role: 'ADMIN' },
  });

  const instructors = await Promise.all(
    [
      ['Ananya Rao', 'ananya@campushub.dev'],
      ['Rahul Mehta', 'rahul@campushub.dev'],
    ].map(([name, email]) =>
      prisma.user.create({ data: { name, email, passwordHash, role: 'INSTRUCTOR' } })
    )
  );

  const students = await Promise.all(
    ['Priya', 'Arjun', 'Sneha', 'Karan', 'Meera'].map((name) =>
      prisma.user.create({
        data: {
          name: `${name} Student`,
          email: `${name.toLowerCase()}@campushub.dev`,
          passwordHash,
        },
      })
    )
  );

  for (const [i, c] of courses.entries()) {
    const slug = slugify(c.title);
    const course = await prisma.course.create({
      data: {
        title: c.title,
        slug,
        description: c.description,
        category: c.category,
        level: c.level,
        priceInPaise: c.priceInPaise,
        thumbnailUrl: thumb(slug),
        isPublished: true,
        instructorId: instructors[c.instructor].id,
        sections: {
          create: [1, 2, 3].map((s) => ({
            title: s === 1 ? 'Getting Started' : s === 2 ? 'Core Concepts' : 'Project & Wrap-up',
            position: s,
            lectures: {
              create: [1, 2, 3].map((l) => {
                const isPdf = l === 3;
                return {
                  title: isPdf ? `Section ${s} notes (PDF)` : `Lesson ${s}.${l}`,
                  type: isPdf ? 'PDF' : 'VIDEO',
                  mediaUrl: isPdf ? SAMPLE_PDF : SAMPLE_VIDEO,
                  durationSec: isPdf ? 0 : 300 + l * 60,
                  position: l,
                  isPreview: s === 1 && l === 1, // first lecture is a free preview
                };
              }),
            },
          })),
        },
      },
      include: { sections: { include: { lectures: true } } },
    });

    // Enroll 3-4 students per course; paid courses get a matching PAID payment.
    const enrolled = students.filter((_, idx) => (idx + i) % 5 !== 0);
    const ratings = [];

    for (const [k, student] of enrolled.entries()) {
      await prisma.enrollment.create({ data: { userId: student.id, courseId: course.id } });

      if (course.priceInPaise > 0) {
        await prisma.payment.create({
          data: {
            userId: student.id,
            courseId: course.id,
            razorpayOrderId: `order_seed_${i}_${k}`,
            razorpayPaymentId: `pay_seed_${i}_${k}`,
            amountInPaise: course.priceInPaise,
            status: 'PAID',
          },
        });
      }

      // Mark the first few lectures complete so progress bars aren't all 0%.
      const lectures = course.sections.flatMap((s) => s.lectures);
      await prisma.lectureProgress.createMany({
        data: lectures.slice(0, k + 2).map((l) => ({ userId: student.id, lectureId: l.id })),
      });

      if (k < 3) {
        const rating = 5 - ((i + k) % 3);
        ratings.push(rating);
        await prisma.review.create({
          data: { userId: student.id, courseId: course.id, rating, comment: comments[(i + k) % 5] },
        });
      }
    }

    const avg = ratings.reduce((a, b) => a + b, 0) / ratings.length;
    await prisma.course.update({
      where: { id: course.id },
      data: { avgRating: avg.toFixed(2), ratingCount: ratings.length },
    });
  }

  console.log('Seed complete.');
  console.log(`  Admin:       ${admin.email}`);
  console.log(`  Instructors: ${instructors.map((u) => u.email).join(', ')}`);
  console.log(`  Students:    ${students.map((u) => u.email).join(', ')}`);
  console.log(`  Password for all: ${DEMO_PASSWORD}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
