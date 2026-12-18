const { Router } = require('express');
const { authenticate } = require('../../middleware/auth');
const requireRole = require('../../middleware/requireRole');
const service = require('./instructor.service');

const router = Router();
router.use(authenticate, requireRole('INSTRUCTOR'));

router.get('/courses', async (req, res) => {
  res.json({ success: true, data: await service.listMyCourses(req.user.id) });
});

router.get('/stats', async (req, res) => {
  res.json({ success: true, data: await service.getStats(req.user.id) });
});

module.exports = router;
