// Validates req.body / req.query / req.params against Zod schemas.
// Usage: validate({ body: registerSchema, query: listSchema })
// On failure the ZodError goes to the error handler, which returns 422.
function validate(schemas) {
  return (req, res, next) => {
    for (const key of ['params', 'query', 'body']) {
      if (!schemas[key]) continue;
      const parsed = schemas[key].parse(req[key] ?? {});
      // In Express 5 req.query is a read-only getter, so shadow it with our parsed value.
      Object.defineProperty(req, key, { value: parsed, writable: true, configurable: true });
    }
    next();
  };
}

module.exports = validate;
