// requireRole is tested on a tiny throwaway app so the test doesn't depend on any feature routes.
const express = require('express');
const request = require('supertest');
const { authenticate } = require('../src/middleware/auth');
const requireRole = require('../src/middleware/requireRole');
const errorHandler = require('../src/middleware/errorHandler');
const { signAccessToken } = require('../src/utils/tokens');

const app = express();
app.get('/admin-only', authenticate, requireRole('ADMIN'), (req, res) => res.json({ ok: true }));
app.use(errorHandler);

const bearer = (role) => `Bearer ${signAccessToken({ id: 'u1', role })}`;

describe('requireRole', () => {
  it('allows the right role', async () => {
    const res = await request(app).get('/admin-only').set('Authorization', bearer('ADMIN'));
    expect(res.status).toBe(200);
  });

  it('returns 403 for the wrong role', async () => {
    const res = await request(app).get('/admin-only').set('Authorization', bearer('STUDENT'));
    expect(res.status).toBe(403);
  });

  it('returns 401 with no token', async () => {
    expect((await request(app).get('/admin-only')).status).toBe(401);
  });
});
