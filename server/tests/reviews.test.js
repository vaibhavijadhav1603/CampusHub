const { app, prisma, request, resetDb, createUser, createCourse } = require('./helpers');

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

async function enrolledStudent(courseId) {
  const student = await createUser();
  await prisma.enrollment.create({ data: { userId: student.id, courseId } });
  return student;
}

const getCourse = (id) => prisma.course.findUnique({ where: { id } });

describe('reviews', () => {
  it('only enrolled students can review, and only once', async () => {
    const instructor = await createUser('INSTRUCTOR');
    const course = await createCourse(instructor.id);
    const outsider = await createUser();
    const student = await enrolledStudent(course.id);

    const denied = await request(app)
      .post(`/api/v1/courses/${course.id}/reviews`)
      .set(outsider.auth)
      .send({ rating: 5 });
    expect(denied.status).toBe(403);

    const ok = await request(app)
      .post(`/api/v1/courses/${course.id}/reviews`)
      .set(student.auth)
      .send({ rating: 4, comment: 'Nice' });
    expect(ok.status).toBe(201);

    const dup = await request(app)
      .post(`/api/v1/courses/${course.id}/reviews`)
      .set(student.auth)
      .send({ rating: 3 });
    expect(dup.status).toBe(409);
  });

  it('validates the rating range', async () => {
    const instructor = await createUser('INSTRUCTOR');
    const course = await createCourse(instructor.id);
    const student = await enrolledStudent(course.id);
    const res = await request(app)
      .post(`/api/v1/courses/${course.id}/reviews`)
      .set(student.auth)
      .send({ rating: 6 });
    expect(res.status).toBe(422);
  });

  it('keeps avgRating and ratingCount correct on create, update and delete', async () => {
    const instructor = await createUser('INSTRUCTOR');
    const course = await createCourse(instructor.id);
    const a = await enrolledStudent(course.id);
    const b = await enrolledStudent(course.id);

    await request(app).post(`/api/v1/courses/${course.id}/reviews`).set(a.auth).send({ rating: 5 });
    const rb = await request(app)
      .post(`/api/v1/courses/${course.id}/reviews`)
      .set(b.auth)
      .send({ rating: 2 });
    let c = await getCourse(course.id);
    expect(Number(c.avgRating)).toBe(3.5);
    expect(c.ratingCount).toBe(2);

    await request(app).patch(`/api/v1/reviews/${rb.body.data.id}`).set(b.auth).send({ rating: 4 });
    c = await getCourse(course.id);
    expect(Number(c.avgRating)).toBe(4.5);

    await request(app).delete(`/api/v1/reviews/${rb.body.data.id}`).set(b.auth);
    c = await getCourse(course.id);
    expect(Number(c.avgRating)).toBe(5);
    expect(c.ratingCount).toBe(1);
  });

  it('computes the right average when reviews are posted at the same time', async () => {
    const instructor = await createUser('INSTRUCTOR');
    const course = await createCourse(instructor.id);
    const students = await Promise.all([1, 2, 3, 4].map(() => enrolledStudent(course.id)));

    await Promise.all(
      students.map((s, i) =>
        request(app)
          .post(`/api/v1/courses/${course.id}/reviews`)
          .set(s.auth)
          .send({ rating: i + 1 })
      )
    );

    const c = await getCourse(course.id);
    expect(c.ratingCount).toBe(4);
    expect(Number(c.avgRating)).toBe(2.5);
  });

  it("forbids editing someone else's review", async () => {
    const instructor = await createUser('INSTRUCTOR');
    const course = await createCourse(instructor.id);
    const author = await enrolledStudent(course.id);
    const other = await enrolledStudent(course.id);
    const r = await request(app)
      .post(`/api/v1/courses/${course.id}/reviews`)
      .set(author.auth)
      .send({ rating: 5 });

    const res = await request(app)
      .patch(`/api/v1/reviews/${r.body.data.id}`)
      .set(other.auth)
      .send({ rating: 1 });
    expect(res.status).toBe(403);
  });

  it('lists reviews with pagination, a rating breakdown and my own review', async () => {
    const instructor = await createUser('INSTRUCTOR');
    const course = await createCourse(instructor.id);
    const a = await enrolledStudent(course.id);
    const b = await enrolledStudent(course.id);
    await request(app).post(`/api/v1/courses/${course.id}/reviews`).set(a.auth).send({ rating: 5 });
    await request(app).post(`/api/v1/courses/${course.id}/reviews`).set(b.auth).send({ rating: 3 });

    const res = await request(app).get(`/api/v1/courses/${course.id}/reviews?limit=1`).set(a.auth);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].user.name).toEqual(expect.any(String));
    expect(res.body.meta.totalPages).toBe(2);
    expect(res.body.summary.distribution).toMatchObject({ 5: 1, 3: 1 });
    expect(res.body.myReview.rating).toBe(5);
  });
});
