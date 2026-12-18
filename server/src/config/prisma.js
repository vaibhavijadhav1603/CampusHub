const { PrismaClient } = require('@prisma/client');

// One shared client for the whole app. Each PrismaClient opens its own
// connection pool, so creating one per request would exhaust Postgres.
const prisma = new PrismaClient();

module.exports = prisma;
