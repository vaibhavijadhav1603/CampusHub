const { app, prisma, request, resetDb, createUser, createCourse } = require('./helpers');

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

async function sell(course, student, amount) {
  await prisma.enrollment.create({ data: { userId: student.id, courseId: course.id } });
  await prisma.payment.create({
    data: {
      userId: student.id,
      courseId: course.id,
      razorpayOrderId: `order_${student.id}_${course.id}`,
      amountInPaise: amount,
      status: 'PAID',
    },
  });
}

describe('GET /instructor/stats', () => {
  it('aggregates students, revenue and monthly sales in SQL', async () => {
    const instructor = await createUser('INSTRUCTOR');
    const otherInstructor = await createUser('INSTRUCTOR');
    const [s1, s2] = [await createUser(), await createUser()];
    const c1 = await createCourse(instructor.id, {
      priceInPaise: 50000,
      avgRating: 4,
      ratingCount: 1,
    });
    const c2 = await createCourse(instructor.id, {
      priceInPaise: 20000,
      isPublished: false,
      avgRating: 5,
      ratingCount: 3,
    });
    const other = await createCourse(otherInstructor.id, { priceInPaise: 99900 });

    await sell(c1, s1, 50000);
    await sell(c1, s2, 50000);
    await sell(c2, s1, 20000);
    await sell(other, s1, 99900); // must not count

    const res = await request(app).get('/api/v1/instructor/stats').set(instructor.auth);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      totalCourses: 2,
      publishedCourses: 1,
      totalStudents: 2, // distinct students
      totalEnrollments: 3,
      totalRevenueInPaise: 120000,
      avgRating: 4.75, // weighted: (4*1 + 5*3) / 4
    });
    expect(res.body.data.monthlyRevenue).toHaveLength(6);
    expect(res.body.data.monthlyRevenue.at(-1)).toMatchObject({ revenueInPaise: 120000, sales: 3 });
  });
});

describe('admin', () => {
  it('is admin-only', async () => {
    const instructor = await createUser('INSTRUCTOR');
    expect((await request(app).get('/api/v1/admin/users').set(instructor.auth)).status).toBe(403);
  });

  it('lists users without password hashes and can unpublish any course', async () => {
    const admin = await createUser('ADMIN');
    const instructor = await createUser('INSTRUCTOR');
    const course = await createCourse(instructor.id);

    const users = await request(app).get('/api/v1/admin/users?role=INSTRUCTOR').set(admin.auth);
    expect(users.body.data).toHaveLength(1);
    expect(users.body.data[0].passwordHash).toBeUndefined();

    const res = await request(app)
      .patch(`/api/v1/admin/courses/${course.id}/unpublish`)
      .set(admin.auth);
    expect(res.status).toBe(200);
    expect(res.body.data.isPublished).toBe(false);

    const catalog = await request(app).get('/api/v1/courses');
    expect(catalog.body.meta.total).toBe(0);

    const stats = await request(app).get('/api/v1/admin/stats').set(admin.auth);
    expect(stats.body.data.users).toMatchObject({ ADMIN: 1, INSTRUCTOR: 1 });
  });
});
