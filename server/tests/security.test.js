const { app, prisma, request, resetDb, createUser } = require('./helpers');

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

describe('security hardening', () => {
  it('sends helmet security headers and hides X-Powered-By', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('allows CORS only for the frontend origin', async () => {
    const ok = await request(app).get('/api/v1/health').set('Origin', 'http://localhost:5173');
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:5173');

    const evil = await request(app).get('/api/v1/health').set('Origin', 'https://evil.example');
    expect(evil.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('returns 400 (not 500) for malformed JSON', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ');
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ success: false });
  });

  it('strips control characters and trims text input', async () => {
    const instructor = await createUser('INSTRUCTOR');
    const res = await request(app).post('/api/v1/courses').set(instructor.auth).send({
      title: '  Clean\u0000 Title\u0007  ',
      description: 'A perfectly normal course description here.',
      category: 'Development',
    });
    expect(res.status).toBe(201);
    expect(res.body.data.title).toBe('Clean Title');
  });

  it('returns 422 for a malformed id instead of hitting the database', async () => {
    const instructor = await createUser('INSTRUCTOR');
    const res = await request(app)
      .patch('/api/v1/courses/not-a-uuid')
      .set(instructor.auth)
      .send({ title: 'Hello world' });
    expect(res.status).toBe(422);
  });

  it('never exposes internal error details', async () => {
    const res = await request(app).get('/api/v1/nope');
    expect(res.status).toBe(404);
    expect(res.body.stack).toBeUndefined();
  });
});
