const { Router } = require('express');
const { z } = require('zod');
const { authenticate } = require('../../middleware/auth');
const requireRole = require('../../middleware/requireRole');
const validate = require('../../middleware/validate');
const media = require('./media.service');

const router = Router();

const uploadUrlBody = z.object({
  kind: z.enum(Object.keys(media.UPLOAD_RULES)),
  fileName: z.string().trim().min(1).max(200),
  contentType: z.string().min(1).max(100),
  size: z.number().int().positive(),
});

router.post(
  '/upload-url',
  authenticate,
  requireRole('INSTRUCTOR'),
  validate({ body: uploadUrlBody }),
  async (req, res) => {
    res.json({ success: true, data: await media.createUploadUrl(req.user.id, req.body) });
  }
);

module.exports = router;
