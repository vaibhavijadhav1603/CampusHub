const { Router } = require('express');
const { z } = require('zod');
const { authenticate } = require('../../middleware/auth');
const requireRole = require('../../middleware/requireRole');
const validate = require('../../middleware/validate');
const service = require('./admin.service');

const router = Router();
router.use(authenticate, requireRole('ADMIN'));

const pageQuery = {
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

router.get('/stats', async (req, res) => {
  res.json({ success: true, data: await service.getStats() });
});

router.get(
  '/users',
  validate({
    query: z.object({ ...pageQuery, role: z.enum(['STUDENT', 'INSTRUCTOR', 'ADMIN']).optional() }),
  }),
  async (req, res) => {
    const { users, meta } = await service.listUsers(req.query);
    res.json({ success: true, data: users, meta });
  }
);

router.get('/courses', validate({ query: z.object(pageQuery) }), async (req, res) => {
  const { courses, meta } = await service.listCourses(req.query);
  res.json({ success: true, data: courses, meta });
});

router.patch(
  '/courses/:id/unpublish',
  validate({ params: z.object({ id: z.uuid() }) }),
  async (req, res) => {
    res.json({ success: true, data: await service.unpublishCourse(req.params.id) });
  }
);

module.exports = router;
