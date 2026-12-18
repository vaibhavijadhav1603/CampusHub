const { cloudinary } = require('../src/config/cloudinary');
const { app, prisma, request, resetDb, createUser, createCourse } = require('./helpers');

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

describe('POST /api/v1/media/signature', () => {
  it('returns a valid signature for the instructor folder and never the secret', async () => {
    const instructor = await createUser('INSTRUCTOR');
    const res = await request(app)
      .post('/api/v1/media/signature')
      .set(instructor.auth)
      .send({ kind: 'video' });

    expect(res.status).toBe(200);
    const d = res.body.data;
    expect(d.folder).toBe(`campushub-test/video/${instructor.id}`);
    expect(d.resourceType).toBe('video');
    expect(JSON.stringify(res.body)).not.toContain(process.env.CLOUDINARY_API_SECRET);

    // Re-create the signature ourselves: it must match what the server returned.
    const expected = cloudinary.utils.api_sign_request(
      { timestamp: d.timestamp, folder: d.folder, allowed_formats: d.allowedFormats },
      process.env.CLOUDINARY_API_SECRET
    );
    expect(d.signature).toBe(expected);
  });

  it('is for instructors only and validates the kind', async () => {
    const student = await createUser();
    const forbidden = await request(app)
      .post('/api/v1/media/signature')
      .set(student.auth)
      .send({ kind: 'video' });
    expect(forbidden.status).toBe(403);

    const instructor = await createUser('INSTRUCTOR');
    const invalid = await request(app)
      .post('/api/v1/media/signature')
      .set(instructor.auth)
      .send({ kind: 'exe' });
    expect(invalid.status).toBe(422);
  });
});

describe('media ownership', () => {
  it("rejects attaching another user's Cloudinary file to a lecture", async () => {
    const instructor = await createUser('INSTRUCTOR');
    const course = await createCourse(instructor.id);

    const res = await request(app)
      .post(`/api/v1/sections/${course.sections[0].id}/lectures`)
      .set(instructor.auth)
      .send({
        title: 'Stolen video',
        type: 'VIDEO',
        mediaUrl: 'https://res.cloudinary.com/x/video/upload/a.mp4',
        mediaPublicId: 'campushub-test/video/some-other-user/a',
      });
    expect(res.status).toBe(400);

    const ok = await request(app)
      .post(`/api/v1/sections/${course.sections[0].id}/lectures`)
      .set(instructor.auth)
      .send({
        title: 'My video',
        type: 'VIDEO',
        mediaUrl: 'https://res.cloudinary.com/x/video/upload/b.mp4',
        mediaPublicId: `campushub-test/video/${instructor.id}/b`,
      });
    expect(ok.status).toBe(201);
  });
});
