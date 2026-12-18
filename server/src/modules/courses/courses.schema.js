const { z } = require('zod');
const { CATEGORIES, LEVELS } = require('../../utils/constants');

const uuid = z.uuid('Invalid id');
const idParams = z.object({ id: uuid });

const listCoursesQuery = z
  .object({
    search: z.string().trim().max(100).optional(),
    category: z.enum(CATEGORIES).optional(),
    level: z.enum(LEVELS).optional(),
    minPrice: z.coerce.number().int().min(0).optional(), // in paise
    maxPrice: z.coerce.number().int().min(0).optional(),
    sort: z.enum(['newest', 'rating', 'price', 'price_desc']).default('newest'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(12),
  })
  .refine((q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice, {
    message: 'minPrice cannot be greater than maxPrice',
    path: ['minPrice'],
  });

// Razorpay's minimum charge is ₹1 (100 paise), so a paid course must cost at least that.
const price = z
  .number()
  .int('Price must be a whole number of paise')
  .min(0)
  .max(10_000_000)
  .refine((p) => p === 0 || p >= 100, 'Paid courses must cost at least ₹1');

const courseBody = z.object({
  title: z.string().trim().min(5, 'Title must be at least 5 characters').max(120),
  description: z.string().trim().min(20, 'Description must be at least 20 characters').max(5000),
  category: z.enum(CATEGORIES),
  level: z.enum(LEVELS).default('BEGINNER'),
  priceInPaise: price.default(0),
  thumbnailUrl: z.url().nullable().optional(),
  thumbnailPublicId: z.string().max(255).nullable().optional(),
});

const createCourseBody = courseBody;
const updateCourseBody = courseBody
  .partial()
  .refine((b) => Object.keys(b).length > 0, 'Nothing to update');

const publishBody = z.object({ isPublished: z.boolean().default(true) });

const sectionBody = z.object({
  title: z.string().trim().min(2).max(120),
});
const updateSectionBody = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  position: z.number().int().min(1).optional(),
});

const lectureBody = z.object({
  title: z.string().trim().min(2).max(160),
  type: z.enum(['VIDEO', 'PDF']),
  mediaUrl: z.url().nullable().optional(),
  mediaPublicId: z.string().max(255).nullable().optional(),
  durationSec: z
    .number()
    .int()
    .min(0)
    .max(24 * 60 * 60)
    .default(0),
  isPreview: z.boolean().default(false),
});
const updateLectureBody = lectureBody
  .partial()
  .extend({ position: z.number().int().min(1).optional() })
  .refine((b) => Object.keys(b).length > 0, 'Nothing to update');

module.exports = {
  idParams,
  slugParams: z.object({ slug: z.string().trim().min(1).max(120) }),
  listCoursesQuery,
  createCourseBody,
  updateCourseBody,
  publishBody,
  sectionBody,
  updateSectionBody,
  lectureBody,
  updateLectureBody,
};
