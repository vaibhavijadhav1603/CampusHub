// Runs once before all test files: applies migrations to the *test* database
// (campushub_test), creating it if it doesn't exist. Dev data is never touched.
const path = require('path');
const { execSync } = require('child_process');
require('dotenv').config({ path: path.resolve(__dirname, '../.env.test'), quiet: true });

module.exports = async () => {
  execSync('npx prisma migrate deploy', {
    cwd: path.resolve(__dirname, '..'),
    env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL },
    stdio: 'ignore',
  });
};
