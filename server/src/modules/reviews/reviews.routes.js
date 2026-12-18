const { Router } = require('express');
const { z } = require('zod');
const { authenticate, optionalAuth } = require('../../middleware/auth');
const validate = require('../../middleware/validate');
const service = require('./reviews.service');
const { safeText } = require('../../utils/zod');

const router = Router();

const idParams = z.object({ id: z.uuid() });
const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(5),
});
const reviewBody = z.object({
  rating: z.number().int().min(1, 'Rating must be 1-5').max(5, 'Rating must be 1-5'),
  comment: safeText(0, 2000, 'Comment').optional().nullable(),
});
const updateBody = reviewBody
  .partial()
  .refine((b) => Object.keys(b).length > 0, 'Nothing to update');

router.get(
  '/courses/:id/reviews',
  optionalAuth,
  validate({ params: idParams, query: listQuery }),
  async (req, res) => {
    const result = await service.listReviews(req.params.id, req.query, req.user);
    res.json({
      success: true,
      data: result.reviews,
      meta: result.meta,
      summary: result.summary,
      myReview: result.myReview,
    });
  }
);

router.post(
  '/courses/:id/reviews',
  authenticate,
  validate({ params: idParams, body: reviewBody }),
  async (req, res) => {
    const review = await service.createReview(req.params.id, req.user.id, req.body);
    res.status(201).json({ success: true, data: review });
  }
);

router.patch(
  '/reviews/:id',
  authenticate,
  validate({ params: idParams, body: updateBody }),
  async (req, res) => {
    res.json({
      success: true,
      data: await service.updateReview(req.params.id, req.user.id, req.body),
    });
  }
);

router.delete('/reviews/:id', authenticate, validate({ params: idParams }), async (req, res) => {
  await service.deleteReview(req.params.id, req.user.id);
  res.status(204).end();
});

module.exports = router;
