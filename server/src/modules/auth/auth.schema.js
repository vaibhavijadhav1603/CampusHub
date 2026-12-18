const { z } = require('zod');
const { safeText } = require('../../utils/zod');

const email = z.email('Enter a valid email').trim().toLowerCase();

const registerSchema = z.object({
  name: safeText(2, 60, 'Name'),
  email,
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password is too long') // bcrypt only uses the first 72 bytes
    .regex(/[A-Za-z]/, 'Password must contain a letter')
    .regex(/[0-9]/, 'Password must contain a number'),
  // Users can sign up as a student or instructor. ADMIN can never be self-assigned.
  role: z.enum(['STUDENT', 'INSTRUCTOR']).default('STUDENT'),
});

const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required'),
});

module.exports = { registerSchema, loginSchema };
