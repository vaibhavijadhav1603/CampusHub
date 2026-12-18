const { app, prisma, request, resetDb, createUser, createCourse } = require('./helpers');

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

const validCourse = {
  title: 'Intro to Testing',
  description: 'Learn how to write good automated tests for APIs.',
  category: 'Development',
  level: 'BEGINNER',
  priceInPaise: 49900,
};

describe('POST /api/v1/courses', () => {
  it('lets an instructor create a draft course with a generated slug', async () => {
    const instructor = await createUser('INSTRUCTOR');
    const res = await request(app).post('/api/v1/courses').set(instructor.auth).send(validCourse);

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      slug: 'intro-to-testing',
      isPublished: false,
      instructorId: instructor.id,
    });
  });

  it('makes slugs unique when titles collide', async () => {
    const instructor = await createUser('INSTRUCTOR');
    await request(app).post('/api/v1/courses').set(instructor.auth).send(validCourse);
    const res = await request(app).post('/api/v1/courses').set(instructor.auth).send(validCourse);
    expect(res.body.data.slug).toMatch(/^intro-to-testing-[a-f0-9]{6}$/);
  });

  it('forbids students (403) and validates input (422)', async () => {
    const student = await createUser('STUDENT');
    const forbidden = await request(app)
      .post('/api/v1/courses')
      .set(student.auth)
      .send(validCourse);
    expect(forbidden.status).toBe(403);

    const instructor = await createUser('INSTRUCTOR');
    const invalid = await request(app)
      .post('/api/v1/courses')
      .set(instructor.auth)
      .send({ ...validCourse, priceInPaise: 49.5, category: 'Cooking' });
    expect(invalid.status).toBe(422);
  });
});

describe('ownership checks', () => {
  it("returns 403 when editing someone else's course", async () => {
    const owner = await createUser('INSTRUCTOR');
    const other = await createUser('INSTRUCTOR');
    const course = await createCourse(owner.id);

    const res = await request(app)
      .patch(`/api/v1/courses/${course.id}`)
      .set(other.auth)
      .send({ title: 'Hijacked title' });
    expect(res.status).toBe(403);

    const section = await request(app)
      .post(`/api/v1/courses/${course.id}/sections`)
      .set(other.auth)
      .send({ title: 'Nope' });
    expect(section.status).toBe(403);
  });

  it('refuses to delete a course that has students', async () => {
    const owner = await createUser('INSTRUCTOR');
    const student = await createUser();
    const course = await createCourse(owner.id);
    await prisma.enrollment.create({ data: { userId: student.id, courseId: course.id } });

    const res = await request(app).delete(`/api/v1/courses/${course.id}`).set(owner.auth);
    expect(res.status).toBe(409);
  });
});

describe('publishing', () => {
  it('requires at least one lecture', async () => {
    const owner = await createUser('INSTRUCTOR');
    const course = await createCourse(owner.id, { isPublished: false }, 0);

    const res = await request(app)
      .patch(`/api/v1/courses/${course.id}/publish`)
      .set(owner.auth)
      .send({});
    expect(res.status).toBe(400);

    await request(app)
      .post(`/api/v1/sections/${course.sections[0].id}/lectures`)
      .set(owner.auth)
      .send({ title: 'Welcome', type: 'VIDEO', mediaUrl: 'https://example.com/a.mp4' });

    const ok = await request(app)
      .patch(`/api/v1/courses/${course.id}/publish`)
      .set(owner.auth)
      .send({});
    expect(ok.status).toBe(200);
    expect(ok.body.data.isPublished).toBe(true);
  });
});

describe('GET /api/v1/courses (catalog)', () => {
  it('lists only published courses with filters, sorting and pagination', async () => {
    const owner = await createUser('INSTRUCTOR');
    await createCourse(owner.id, { title: 'Cheap React', priceInPaise: 10000, avgRating: 4.8 });
    await createCourse(owner.id, { title: 'Pricey React', priceInPaise: 90000, avgRating: 3.9 });
    await createCourse(owner.id, { title: 'Free Design', category: 'Design', priceInPaise: 0 });
    await createCourse(owner.id, { title: 'Hidden Draft', isPublished: false });

    const all = await request(app).get('/api/v1/courses');
    expect(all.body.meta.total).toBe(3);

    const search = await request(app).get('/api/v1/courses?search=react&sort=price_desc');
    expect(search.body.data.map((c) => c.title)).toEqual(['Pricey React', 'Cheap React']);

    const byRating = await request(app).get('/api/v1/courses?sort=rating&limit=1&page=1');
    expect(byRating.body.data[0].title).toBe('Cheap React');
    expect(byRating.body.data[0].avgRating).toBe(4.8);
    expect(byRating.body.meta).toMatchObject({ page: 1, limit: 1, total: 3, totalPages: 3 });

    const free = await request(app).get('/api/v1/courses?maxPrice=0');
    expect(free.body.data.map((c) => c.title)).toEqual(['Free Design']);

    const bad = await request(app).get('/api/v1/courses?minPrice=500&maxPrice=100');
    expect(bad.status).toBe(422);
  });
});

describe('GET /api/v1/courses/:slug', () => {
  it('hides non-preview media URLs from visitors who are not enrolled', async () => {
    const owner = await createUser('INSTRUCTOR');
    const course = await createCourse(owner.id, {}, 2);

    const res = await request(app).get(`/api/v1/courses/${course.slug}`);
    const [preview, locked] = res.body.data.sections[0].lectures;

    expect(res.status).toBe(200);
    expect(preview.mediaUrl).toEqual(expect.any(String));
    expect(locked.mediaUrl).toBeNull();
    expect(res.body.data.isEnrolled).toBe(false);
    expect(res.body.data.thumbnailPublicId).toBeUndefined();
  });

  it('shows all media to enrolled students', async () => {
    const owner = await createUser('INSTRUCTOR');
    const student = await createUser();
    const course = await createCourse(owner.id, {}, 2);
    await prisma.enrollment.create({ data: { userId: student.id, courseId: course.id } });

    const res = await request(app).get(`/api/v1/courses/${course.slug}`).set(student.auth);
    expect(res.body.data.isEnrolled).toBe(true);
    expect(res.body.data.sections[0].lectures.every((l) => l.mediaUrl)).toBe(true);
  });

  it('returns 404 for an unpublished course unless you own it', async () => {
    const owner = await createUser('INSTRUCTOR');
    const course = await createCourse(owner.id, { isPublished: false });

    expect((await request(app).get(`/api/v1/courses/${course.slug}`)).status).toBe(404);
    const asOwner = await request(app).get(`/api/v1/courses/${course.slug}`).set(owner.auth);
    expect(asOwner.status).toBe(200);
  });
});

describe('GET /api/v1/instructor/courses', () => {
  it('returns my courses with enrollment counts and revenue', async () => {
    const owner = await createUser('INSTRUCTOR');
    const student = await createUser();
    const course = await createCourse(owner.id, { priceInPaise: 50000 });
    await prisma.enrollment.create({ data: { userId: student.id, courseId: course.id } });
    await prisma.payment.create({
      data: {
        userId: student.id,
        courseId: course.id,
        razorpayOrderId: 'order_1',
        amountInPaise: 50000,
        status: 'PAID',
      },
    });

    const res = await request(app).get('/api/v1/instructor/courses').set(owner.auth);
    expect(res.body.data[0]).toMatchObject({ enrollmentCount: 1, revenueInPaise: 50000 });
  });
});
