const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env');

// Access token: a signed JWT the client sends as "Authorization: Bearer <token>".
// Short-lived (15 min) because it can't be revoked once issued.
function signAccessToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN,
  });
}

function verifyAccessToken(token) {
  return jwt.verify(token, env.JWT_ACCESS_SECRET);
}

// Refresh token: a random opaque string (not a JWT). It lives in an httpOnly
// cookie and the DB stores only its hash, so we can revoke it any time.
function generateRefreshToken() {
  return crypto.randomBytes(64).toString('hex');
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

module.exports = { signAccessToken, verifyAccessToken, generateRefreshToken, hashToken };
