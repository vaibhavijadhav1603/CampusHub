// An error that carries an HTTP status code, so services can throw
// e.g. new ApiError(404, 'Course not found') and the error handler
// knows what status to send.
class ApiError extends Error {
  constructor(statusCode, message, errors) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
  }
}

module.exports = ApiError;
