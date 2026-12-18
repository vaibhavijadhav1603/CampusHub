const path = require('path');
const { z } = require('zod');

// Jest sets NODE_ENV=test, so tests use .env.test (a separate test database).
const envFile = process.env.NODE_ENV === 'test' ? '.env.test' : '.env';
require('dotenv').config({ path: path.resolve(__dirname, '../..', envFile), quiet: true });

// Validate env vars once at startup so a missing value fails loudly here,
// instead of as a confusing error deep inside a request later.
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  // Comma-separated list of allowed frontend origins (CORS whitelist).
  CLIENT_URL: z.string().default('http://localhost:5173'),
  LOG_QUERIES: z.stringbool().default(false),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),

  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  REFRESH_TOKEN_EXPIRES_DAYS: z.coerce.number().int().positive().default(7),

  // Optional: payments return 503 until these are set.
  RAZORPAY_KEY_ID: z.string().default(''),
  RAZORPAY_KEY_SECRET: z.string().default(''),
  RAZORPAY_WEBHOOK_SECRET: z.string().default(''),

  // S3-compatible file storage (MinIO in docker-compose). Defaults match docker-compose.yml.
  S3_ENDPOINT: z.url().default('http://localhost:9000'),
  S3_PUBLIC_URL: z.string().default(''), // base URL browsers use to load files; defaults to S3_ENDPOINT
  S3_REGION: z.string().default('us-east-1'),
  S3_ACCESS_KEY: z.string().default('campushub'),
  S3_SECRET_KEY: z.string().default('campushub-secret'),
  S3_BUCKET: z.string().default('campushub'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:');
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

module.exports = parsed.data;
