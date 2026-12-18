const { app, prisma, request, resetDb, createUser, PASSWORD } = require('./helpers');

const getCookie = (res) => res.headers['set-cookie']?.find((c) => c.startsWith('refreshToken='));
const cookieValue = (cookie) => cookie.split(';')[0]; // "refreshToken=abc"

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

describe('POST /api/v1/auth/register', () => {
  it('creates a user, returns an access token and sets an httpOnly refresh cookie', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Asha', email: 'ASHA@test.dev', password: 'secret123' });

    expect(res.status).toBe(201);
    expect(res.body.data.user).toMatchObject({ email: 'asha@test.dev', role: 'STUDENT' });
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.accessToken).toEqual(expect.any(String));

    const cookie = getCookie(res);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);

    const stored = await prisma.user.findUnique({ where: { email: 'asha@test.dev' } });
    expect(stored.passwordHash).not.toBe('secret123');
  });

  it('rejects an invalid body with 422 and field errors', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'A', email: 'not-an-email', password: 'short' });

    expect(res.status).toBe(422);
    expect(res.body.success).toBe(false);
    const fields = res.body.errors.map((e) => e.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'email', 'password']));
  });

  it('does not allow self-registering as ADMIN', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Eve', email: 'eve@test.dev', password: 'secret123', role: 'ADMIN' });
    expect(res.status).toBe(422);
  });

  it('returns 409 for a duplicate email', async () => {
    const user = await createUser();
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Dup', email: user.email, password: 'secret123' });
    expect(res.status).toBe(409);
  });
});

describe('POST /api/v1/auth/login', () => {
  it('logs in with correct credentials', async () => {
    const user = await createUser('INSTRUCTOR');
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: user.email, password: PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.data.user.role).toBe('INSTRUCTOR');
    expect(getCookie(res)).toBeDefined();
  });

  it('returns the same 401 message for wrong password and unknown email', async () => {
    const user = await createUser();
    const wrongPass = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: user.email, password: 'wrongpass1' });
    const noUser = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@test.dev', password: 'wrongpass1' });

    expect(wrongPass.status).toBe(401);
    expect(noUser.status).toBe(401);
    expect(wrongPass.body.message).toBe(noUser.body.message);
  });
});

describe('GET /api/v1/auth/me', () => {
  it('returns the current user with a valid token', async () => {
    const user = await createUser();
    const res = await request(app).get('/api/v1/auth/me').set(user.auth);
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(user.id);
  });

  it('returns 401 without a token or with a tampered token', async () => {
    expect((await request(app).get('/api/v1/auth/me')).status).toBe(401);
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer abc.def.ghi');
    expect(res.status).toBe(401);
  });
});

describe('refresh token rotation', () => {
  async function loginAndGetCookie() {
    const user = await createUser();
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: user.email, password: PASSWORD });
    return cookieValue(getCookie(res));
  }

  it('issues a new access token and a NEW refresh token', async () => {
    const cookie = await loginAndGetCookie();
    const res = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toEqual(expect.any(String));
    expect(cookieValue(getCookie(res))).not.toBe(cookie);
  });

  it('detects reuse of an old refresh token and revokes all sessions', async () => {
    const first = await loginAndGetCookie();
    const rotated = await request(app).post('/api/v1/auth/refresh').set('Cookie', first);
    const second = cookieValue(getCookie(rotated));

    // An attacker replays the first (already rotated) token.
    const replay = await request(app).post('/api/v1/auth/refresh').set('Cookie', first);
    expect(replay.status).toBe(401);
    expect(replay.body.message).toMatch(/reuse/i);

    // The legitimate user's newer token is now revoked too.
    const afterReuse = await request(app).post('/api/v1/auth/refresh').set('Cookie', second);
    expect(afterReuse.status).toBe(401);
  });

  it('returns 401 without a cookie', async () => {
    expect((await request(app).post('/api/v1/auth/refresh')).status).toBe(401);
  });

  it('logout revokes the refresh token', async () => {
    const cookie = await loginAndGetCookie();
    const out = await request(app).post('/api/v1/auth/logout').set('Cookie', cookie);
    expect(out.status).toBe(200);

    const res = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie);
    expect(res.status).toBe(401);
  });
});
