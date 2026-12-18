const { PrismaClient } = require('@prisma/client');
const env = require('./env');

// One shared client for the whole app. Each PrismaClient opens its own
// connection pool, so creating one per request would exhaust Postgres.
const prisma = new PrismaClient({
  // LOG_QUERIES=true prints every SQL query: handy for spotting N+1 problems
  // (a page that fires one query per row instead of one query in total).
  // 'error' is left out by default: expected errors (e.g. duplicate enrollment -> 409)
  // are already handled, and unexpected ones are logged by the error handler.
  log: env.LOG_QUERIES ? ['query', 'warn', 'error'] : ['warn'],
});

module.exports = prisma;
