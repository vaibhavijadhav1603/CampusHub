const express = require('express');
const { z } = require('zod');
const { authenticate } = require('../../middleware/auth');
const requireRole = require('../../middleware/requireRole');
const validate = require('../../middleware/validate');
const service = require('./payments.service');

const router = express.Router();

const createOrderBody = z.object({ courseId: z.uuid() });
const verifyBody = z.object({
  razorpay_order_id: z.string().min(1).max(100),
  razorpay_payment_id: z.string().min(1).max(100),
  razorpay_signature: z.string().min(1).max(200),
});

router.post(
  '/create-order',
  authenticate,
  requireRole('STUDENT'),
  validate({ body: createOrderBody }),
  async (req, res) => {
    const order = await service.createOrder(req.body.courseId, req.user.id);
    res.status(201).json({ success: true, data: order });
  }
);

router.post('/verify', authenticate, validate({ body: verifyBody }), async (req, res) => {
  res.json({ success: true, data: await service.verifyPayment(req.user.id, req.body) });
});

// Demo mode only (no Razorpay keys): simulates a successful checkout.
router.post(
  '/demo/pay',
  authenticate,
  validate({ body: z.object({ orderId: z.string().min(1).max(100) }) }),
  async (req, res) => {
    res.json({ success: true, data: await service.demoPay(req.user.id, req.body.orderId) });
  }
);

// Mounted separately in app.js BEFORE express.json(): the signature is computed
// over the exact raw bytes, so the body must not be parsed and re-serialised first.
const webhookRouter = express.Router();
webhookRouter.post('/', express.raw({ type: 'application/json' }), async (req, res) => {
  const result = await service.handleWebhook(req.body, req.headers['x-razorpay-signature']);
  res.json({ success: true, ...result });
});

module.exports = { paymentRoutes: router, webhookRoutes: webhookRouter };
