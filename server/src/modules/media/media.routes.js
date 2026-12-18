const { Router } = require('express');
const { z } = require('zod');
const { authenticate } = require('../../middleware/auth');
const requireRole = require('../../middleware/requireRole');
const validate = require('../../middleware/validate');
const media = require('./media.service');

const router = Router();

const signatureBody = z.object({ kind: z.enum(Object.keys(media.UPLOAD_RULES)) });

router.post(
  '/signature',
  authenticate,
  requireRole('INSTRUCTOR'),
  validate({ body: signatureBody }),
  (req, res) => {
    res.json({ success: true, data: media.createUploadSignature(req.body.kind, req.user.id) });
  }
);

module.exports = router;
