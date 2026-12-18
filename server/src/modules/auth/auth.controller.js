const env = require('../../config/env');
const authService = require('./auth.service');

const REFRESH_COOKIE = 'refreshToken';

// httpOnly: JavaScript can't read it (protects against XSS stealing it).
// sameSite strict: the browser won't send it on cross-site requests (CSRF protection).
// path: only sent to /api/v1/auth, not on every API call.
// secure: HTTPS only. Off in development because localhost runs on plain http.
function cookieOptions(expires) {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/api/v1/auth',
    ...(expires && { expires }),
  };
}

function sendSession(res, status, session) {
  res.cookie(REFRESH_COOKIE, session.refreshToken, cookieOptions(session.refreshExpiresAt));
  res.status(status).json({
    success: true,
    data: { user: session.user, accessToken: session.accessToken },
  });
}

async function register(req, res) {
  sendSession(res, 201, await authService.register(req.body));
}

async function login(req, res) {
  sendSession(res, 200, await authService.login(req.body));
}

async function refresh(req, res) {
  try {
    sendSession(res, 200, await authService.refresh(req.cookies[REFRESH_COOKIE]));
  } catch (err) {
    res.clearCookie(REFRESH_COOKIE, cookieOptions());
    throw err;
  }
}

async function logout(req, res) {
  await authService.logout(req.cookies[REFRESH_COOKIE]);
  res.clearCookie(REFRESH_COOKIE, cookieOptions());
  res.json({ success: true, message: 'Logged out' });
}

async function me(req, res) {
  res.json({ success: true, data: await authService.getMe(req.user.id) });
}

module.exports = { register, login, refresh, logout, me };
