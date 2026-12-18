const env = require('../config/env');

// Express recognises an error handler by its 4 arguments, so `next`
// must stay in the signature even though we don't call it.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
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
