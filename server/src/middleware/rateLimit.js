const { rateLimit } = require('express-rate-limit');
const env = require('../config/env');

// Limits brute-force attempts on login/register/refresh: 20 requests per 15 min per IP.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.NODE_ENV === 'test',
  message: { success: false, message: 'Too many attempts, please try again in a few minutes' },
});

// A generous limit for the whole API, to stop one client from flooding the server.
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 1000,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.NODE_ENV === 'test',
  message: { success: false, message: 'Too many requests, please slow down' },
});

module.exports = { authLimiter, apiLimiter };
