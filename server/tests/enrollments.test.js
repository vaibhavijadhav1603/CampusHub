const { app, prisma, request, resetDb, createUser, createCourse } = require('./helpers');

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

describe('POST /api/v1/courses/:id/enroll', () => {
  it('enrolls a student in a free course, once', async () => {
    const instructor = await createUser('INSTRUCTOR');
    const student = await createUser();
    const course = await createCourse(instructor.id, { priceInPaise: 0 });

    const first = await request(app).post(`/api/v1/courses/${course.id}/enroll`).set(student.auth);
    expect(first.status).toBe(201);

    const again = await request(app).post(`/api/v1/courses/${course.id}/enroll`).set(student.auth);
    expect(again.status).toBe(409);
  });

  it('refuses paid and unpublished courses', async () => {
    const instructor = await createUser('INSTRUCTOR');
    const student = await createUser();
    const paid = await createCourse(instructor.id, { priceInPaise: 49900 });
    const draft = await createCourse(instructor.id, { isPublished: false });

    expect(
      (await request(app).post(`/api/v1/courses/${paid.id}/enroll`).set(student.auth)).status
    ).toBe(400);
    expect(
      (await request(app).post(`/api/v1/courses/${draft.id}/enroll`).set(student.auth)).status
    ).toBe(404);
  });
});

describe('progress tracking', () => {
  it('marks lectures complete and reports progress in My Learning', async () => {
    const instructor = await createUser('INSTRUCTOR');
    const student = await createUser();
    const course = await createCourse(instructor.id, {}, 4);
    await prisma.enrollment.create({ data: { userId: student.id, courseId: course.id } });
    const [l1] = course.sections[0].lectures;

    const res = await request(app).post(`/api/v1/lectures/${l1.id}/complete`).set(student.auth);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      completedLectures: 1,
      totalLectures: 4,
      progressPercent: 25,
    });

    // Idempotent: completing again doesn't double count.
    const again = await request(app).post(`/api/v1/lectures/${l1.id}/complete`).set(student.auth);
    expect(again.body.data.completedLectures).toBe(1);

    const mine = await request(app).get('/api/v1/me/enrollments').set(student.auth);
    expect(mine.body.data[0]).toMatchObject({ progressPercent: 25, completedLectures: 1 });

    const undo = await request(app).delete(`/api/v1/lectures/${l1.id}/complete`).set(student.auth);
    expect(undo.body.data.progressPercent).toBe(0);
  });

  it('forbids tracking progress when not enrolled', async () => {
    const instructor = await createUser('INSTRUCTOR');
    const student = await createUser();
    const course = await createCourse(instructor.id);
    const lecture = course.sections[0].lectures[0];

    const res = await request(app)
      .post(`/api/v1/lectures/${lecture.id}/complete`)
      .set(student.auth);
    expect(res.status).toBe(403);
  });
});
