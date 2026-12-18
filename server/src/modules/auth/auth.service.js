const bcrypt = require('bcrypt');
const prisma = require('../../config/prisma');
const env = require('../../config/env');
const ApiError = require('../../utils/ApiError');
const { signAccessToken, generateRefreshToken, hashToken } = require('../../utils/tokens');

const SALT_ROUNDS = 10;

// Shape of a user we send to the client - never includes passwordHash.
function toPublicUser(user) {
  const { id, name, email, role, avatarUrl, createdAt } = user;
  return { id, name, email, role, avatarUrl, createdAt };
}

// Creates a refresh token row and returns the raw token (only the hash is stored).
async function issueRefreshToken(userId, db = prisma) {
  const token = generateRefreshToken();
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_EXPIRES_DAYS * 24 * 60 * 60 * 1000);
  await db.refreshToken.create({ data: { userId, tokenHash: hashToken(token), expiresAt } });
  return { token, expiresAt };
}

async function buildSession(user, db = prisma) {
  const refresh = await issueRefreshToken(user.id, db);
  return {
    user: toPublicUser(user),
    accessToken: signAccessToken(user),
    refreshToken: refresh.token,
    refreshExpiresAt: refresh.expiresAt,
  };
}

async function register({ name, email, password, role }) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw new ApiError(409, 'An account with this email already exists');

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const user = await prisma.user.create({ data: { name, email, passwordHash, role } });
  return buildSession(user);
}

async function login({ email, password }) {
  const user = await prisma.user.findUnique({ where: { email } });
  // Same message for "no user" and "wrong password" so attackers can't
  // find out which emails are registered.
  const ok = user && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) throw new ApiError(401, 'Invalid email or password');
  return buildSession(user);
}

// Refresh token rotation: every refresh revokes the old token and issues a new one.
// If a token that was already revoked is used again, someone may have stolen it,
// so we revoke ALL of that user's sessions (reuse detection).
async function refresh(rawToken) {
  if (!rawToken) throw new ApiError(401, 'Refresh token missing');

  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashToken(rawToken) },
    include: { user: true },
  });

  if (!stored) throw new ApiError(401, 'Invalid refresh token');

  if (stored.revokedAt) {
    await prisma.refreshToken.updateMany({
      where: { userId: stored.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw new ApiError(401, 'Refresh token reuse detected, please log in again');
  }

  if (stored.expiresAt < new Date()) throw new ApiError(401, 'Refresh token expired');

  return prisma.$transaction(async (tx) => {
    // updateMany with revokedAt: null makes this safe if two refreshes race:
    // only one of them can flip the token from active to revoked.
    const { count } = await tx.refreshToken.updateMany({
      where: { id: stored.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (count === 0) throw new ApiError(401, 'Refresh token already used');
    return buildSession(stored.user, tx);
  });
}

async function logout(rawToken) {
  if (!rawToken) return;
  await prisma.refreshToken.updateMany({
    where: { tokenHash: hashToken(rawToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

async function getMe(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new ApiError(404, 'User not found');
  return toPublicUser(user);
}

module.exports = { register, login, refresh, logout, getMe, toPublicUser };
