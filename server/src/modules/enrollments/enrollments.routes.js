const { Router } = require('express');
const { z } = require('zod');
const { authenticate } = require('../../middleware/auth');
const requireRole = require('../../middleware/requireRole');
const validate = require('../../middleware/validate');
const service = require('./enrollments.service');

const router = Router();
const idParams = { params: z.object({ id: z.uuid() }) };

router.post(
  '/courses/:id/enroll',
  authenticate,
  requireRole('STUDENT'),
  validate(idParams),
  async (req, res) => {
    const enrollment = await service.enrollFree(req.params.id, req.user.id);
    res.status(201).json({ success: true, data: enrollment });
  }
);

router.get('/me/enrollments', authenticate, async (req, res) => {
  res.json({ success: true, data: await service.listMyEnrollments(req.user.id) });
});

router.post('/lectures/:id/complete', authenticate, validate(idParams), async (req, res) => {
  res.json({
    success: true,
    data: await service.setLectureComplete(req.params.id, req.user.id, true),
  });
});

router.delete('/lectures/:id/complete', authenticate, validate(idParams), async (req, res) => {
  res.json({
    success: true,
    data: await service.setLectureComplete(req.params.id, req.user.id, false),
  });
});

module.exports = router;
