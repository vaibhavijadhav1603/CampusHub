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

module.exports = { authLimiter };
