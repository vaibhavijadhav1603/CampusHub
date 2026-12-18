// These tests talk to the real MinIO container from docker-compose (bucket: campushub-test).
const { HeadObjectCommand } = require('@aws-sdk/client-s3');
const { s3 } = require('../src/config/storage');
const { app, prisma, request, resetDb, createUser, createCourse } = require('./helpers');

// Asks storage directly whether a file exists (lecture files aren't publicly readable).
const fileExists = (key) =>
  s3
    .send(new HeadObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }))
    .then(() => true)
    .catch(() => false);

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

async function getUploadUrl(user, body) {
  return request(app)
    .post('/api/v1/media/upload-url')
    .set(user.auth)
    .send({
      kind: 'thumbnail',
      fileName: 'cover.png',
      contentType: 'image/png',
      size: 10,
      ...body,
    });
}

// Sends the file to storage exactly like the browser does: the signed fields, then the file.
async function uploadToStorage({ uploadUrl, fields }, bytes, contentType = fields['Content-Type']) {
  const form = new FormData();
  Object.entries({ ...fields, 'Content-Type': contentType }).forEach(([k, v]) => form.append(k, v));
  form.append('file', new Blob([bytes], { type: contentType }));
  return fetch(uploadUrl, { method: 'POST', body: form });
}

describe('POST /api/v1/media/upload-url', () => {
  it("returns a presigned upload for the instructor's own folder, without the secret", async () => {
    const instructor = await createUser('INSTRUCTOR');
    const res = await getUploadUrl(instructor, {
      kind: 'video',
      fileName: 'Intro.MP4',
      contentType: 'video/mp4',
    });

    expect(res.status).toBe(200);
    expect(res.body.data.key).toMatch(new RegExp(`^video/${instructor.id}/[0-9a-f-]{36}\\.mp4$`));
    expect(res.body.data.fileUrl).toBe(`http://localhost:9000/campushub-test/${res.body.data.key}`);
    expect(JSON.stringify(res.body)).not.toContain(process.env.S3_SECRET_KEY);
  });

  it('rejects wrong file types and oversized files before signing anything', async () => {
    const instructor = await createUser('INSTRUCTOR');
    const exe = await getUploadUrl(instructor, {
      fileName: 'virus.exe',
      contentType: 'application/octet-stream',
    });
    expect(exe.status).toBe(400);

    const huge = await getUploadUrl(instructor, { size: 50 * 1024 * 1024 });
    expect(huge.status).toBe(400);
    expect(huge.body.message).toMatch(/too large/);
  });

  it('is for instructors only', async () => {
    const student = await createUser();
    expect((await getUploadUrl(student, {})).status).toBe(403);
  });
});

describe('uploading to MinIO', () => {
  it('stores the file and serves it at the public URL', async () => {
    const instructor = await createUser('INSTRUCTOR');
    const { data } = (await getUploadUrl(instructor, {})).body;

    const upload = await uploadToStorage(data, Buffer.from('fake-png-bytes'));
    expect(upload.status).toBe(204);

    const file = await fetch(data.fileUrl);
    expect(file.status).toBe(200);
    expect(await file.text()).toBe('fake-png-bytes');
  });

  it('MinIO itself rejects a file bigger than the signed size limit', async () => {
    const instructor = await createUser('INSTRUCTOR');
    const { data } = (await getUploadUrl(instructor, {})).body; // thumbnail limit: 5 MB

    const upload = await uploadToStorage(data, Buffer.alloc(5 * 1024 * 1024 + 1));
    expect(upload.status).toBe(400);
    expect(await upload.text()).toMatch(/EntityTooLarge/);
  });

  it('MinIO rejects a Content-Type different from the signed one', async () => {
    const instructor = await createUser('INSTRUCTOR');
    const { data } = (await getUploadUrl(instructor, {})).body;

    const upload = await uploadToStorage(data, Buffer.from('<html>'), 'text/html');
    expect(upload.status).toBe(403);
  });
});

describe('media ownership and cleanup', () => {
  it("rejects attaching another user's file to a lecture", async () => {
    const instructor = await createUser('INSTRUCTOR');
    const course = await createCourse(instructor.id);

    const res = await request(app)
      .post(`/api/v1/sections/${course.sections[0].id}/lectures`)
      .set(instructor.auth)
      .send({
        title: 'Stolen video',
        type: 'VIDEO',
        mediaUrl: 'http://localhost:9000/campushub-test/video/someone-else/a.mp4',
        mediaKey: 'video/someone-else/a.mp4',
      });
    expect(res.status).toBe(400);
  });

  it('deletes the old file from storage when lecture media is replaced', async () => {
    const instructor = await createUser('INSTRUCTOR');
    const course = await createCourse(instructor.id);
    const opts = { kind: 'pdf', fileName: 'notes.pdf', contentType: 'application/pdf' };

    const first = (await getUploadUrl(instructor, opts)).body.data;
    await uploadToStorage(first, Buffer.from('%PDF-1 old'));
    const second = (await getUploadUrl(instructor, opts)).body.data;
    await uploadToStorage(second, Buffer.from('%PDF-1 new'));

    const lecture = await request(app)
      .post(`/api/v1/sections/${course.sections[0].id}/lectures`)
      .set(instructor.auth)
      .send({ title: 'Notes', type: 'PDF', mediaUrl: first.fileUrl, mediaKey: first.key });
    expect(lecture.status).toBe(201);

    await request(app)
      .patch(`/api/v1/lectures/${lecture.body.data.id}`)
      .set(instructor.auth)
      .send({ mediaUrl: second.fileUrl, mediaKey: second.key });

    expect(await fileExists(first.key)).toBe(false);
    expect(await fileExists(second.key)).toBe(true);
  });
});

describe('private lecture media', () => {
  async function courseWithUploadedVideo() {
    const instructor = await createUser('INSTRUCTOR');
    const course = await createCourse(instructor.id, {}, 0);
    const upload = (
      await getUploadUrl(instructor, {
        kind: 'video',
        fileName: 'l1.mp4',
        contentType: 'video/mp4',
      })
    ).body.data;
    await uploadToStorage(upload, Buffer.from('fake-video-bytes'));

    // Lecture 1 is a free preview, lecture 2 is paid content (same file, for simplicity).
    for (const isPreview of [true, false]) {
      await request(app)
        .post(`/api/v1/sections/${course.sections[0].id}/lectures`)
        .set(instructor.auth)
        .send({
          title: isPreview ? 'Preview' : 'Paid',
          type: 'VIDEO',
          mediaUrl: upload.fileUrl,
          mediaKey: upload.key,
          isPreview,
        });
    }
    return { course, upload };
  }

  it('blocks direct access to a lecture file without a signature', async () => {
    const { upload } = await courseWithUploadedVideo();
    const res = await fetch(upload.fileUrl);
    expect(res.status).toBe(403);
  });

  it('gives enrolled students a signed, expiring URL that works', async () => {
    const { course } = await courseWithUploadedVideo();
    const student = await createUser();
    await prisma.enrollment.create({ data: { userId: student.id, courseId: course.id } });

    const res = await request(app).get(`/api/v1/courses/${course.slug}`).set(student.auth);
    const paid = res.body.data.sections[0].lectures.find((l) => l.title === 'Paid');

    expect(paid.mediaUrl).toMatch(/X-Amz-Signature=/);
    expect(paid.mediaUrl).toMatch(/X-Amz-Expires=10800/);
    const file = await fetch(paid.mediaUrl);
    expect(file.status).toBe(200);
    expect(await file.text()).toBe('fake-video-bytes');
  });

  it('visitors get a signed URL for the preview only, and a tampered link fails', async () => {
    const { course } = await courseWithUploadedVideo();
    const res = await request(app).get(`/api/v1/courses/${course.slug}`);
    const [preview, paid] = res.body.data.sections[0].lectures;

    expect(paid.mediaUrl).toBeNull();
    expect((await fetch(preview.mediaUrl)).status).toBe(200);

    const tampered = preview.mediaUrl.replace(
      /X-Amz-Signature=[0-9a-f]+/,
      'X-Amz-Signature=' + '0'.repeat(64)
    );
    expect((await fetch(tampered)).status).toBe(403);
  });
});
