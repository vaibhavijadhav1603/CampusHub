const { Router } = require('express');
const prisma = require('../../config/prisma');

const router = Router();

router.get('/', async (req, res) => {
  let db = 'up';
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    db = 'down';
  }

  res.status(db === 'up' ? 200 : 503).json({
    success: db === 'up',
    status: db === 'up' ? 'ok' : 'degraded',
    db,
    uptime: Math.round(process.uptime()),
  });
});

module.exports = router;
