const { ZodError } = require('zod');
const { Prisma } = require('@prisma/client');
const env = require('../config/env');

// Express recognises an error handler by its 4 arguments, so `next`
// must stay in the signature even though we don't call it.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // Request validation failed (Zod) -> 422 with per-field messages.
  if (err instanceof ZodError) {
    return res.status(422).json({
      success: false,
      message: 'Validation failed',
      errors: err.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
    });
  }

  // Known Prisma errors -> meaningful HTTP codes instead of 500.
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      return res.status(409).json({ success: false, message: 'Resource already exists' });
    }
    if (err.code === 'P2025') {
      return res.status(404).json({ success: false, message: 'Resource not found' });
    }
  }

  // Malformed JSON body
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, message: 'Invalid JSON body' });
  }

  const statusCode = err.statusCode || 500;

  if (statusCode === 500 && env.NODE_ENV !== 'test') {
    console.error(err);
  }

  res.status(statusCode).json({
    success: false,
    // Never leak internal error details for unexpected (500) errors.
    message: statusCode === 500 ? 'Internal server error' : err.message,
    ...(err.errors && { errors: err.errors }),
  });
}

module.exports = errorHandler;
