const crypto = require('crypto');
const prisma = require('../../config/prisma');
const env = require('../../config/env');
const {
  getRazorpay,
  isDemoPayments,
  paymentKeySecret,
  paymentKeyId,
} = require('../../config/razorpay');
const ApiError = require('../../utils/ApiError');
const { hmacSha256Hex, safeEqual } = require('../../utils/signature');

async function createOrder(courseId, userId) {
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course || !course.isPublished) throw new ApiError(404, 'Course not found');
  if (course.instructorId === userId) throw new ApiError(400, 'You cannot buy your own course');
  if (course.priceInPaise === 0) throw new ApiError(400, 'This course is free - enroll directly');

  const enrolled = await prisma.enrollment.findUnique({
    where: { userId_courseId: { userId, courseId } },
  });
  if (enrolled) throw new ApiError(409, 'You already own this course');

  // The amount comes from OUR database, never from the client,
  // so nobody can pay ₹1 for a ₹999 course by editing the request.
  const order = await getRazorpay().orders.create({
    amount: course.priceInPaise,
    currency: 'INR',
    receipt: `rcpt_${Date.now()}`,
    notes: { courseId, userId },
  });

  await prisma.payment.create({
    data: {
      userId,
      courseId,
      razorpayOrderId: order.id,
      amountInPaise: order.amount,
      currency: order.currency,
      status: 'CREATED',
    },
  });

  return {
    orderId: order.id,
    amountInPaise: order.amount,
    currency: order.currency,
    keyId: paymentKeyId, // the key id is public; the secret never leaves the server
    mode: isDemoPayments ? 'demo' : 'razorpay',
    courseTitle: course.title,
  };
}

// Marks the payment PAID and enrolls the student, in one transaction.
// Idempotent: /verify and the webhook may both call this for the same order,
// in any order, and the result is the same as calling it once.
async function fulfillPayment(razorpayOrderId, razorpayPaymentId) {
  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({ where: { razorpayOrderId } });
    if (!payment) return null;

    await tx.payment.updateMany({
      where: { id: payment.id, status: { not: 'PAID' } },
      data: { status: 'PAID', razorpayPaymentId },
    });

    // INSERT ... ON CONFLICT DO NOTHING: safe even if both calls run at the same moment.
    await tx.enrollment.createMany({
      data: [{ userId: payment.userId, courseId: payment.courseId }],
      skipDuplicates: true,
    });

    return payment;
  });
}

// Called by the browser after Checkout succeeds. Razorpay signs
// "order_id|payment_id" with our key secret; if the signature matches, the
// payment really happened and wasn't faked by the client.
async function verifyPayment(
  userId,
  { razorpay_order_id, razorpay_payment_id, razorpay_signature }
) {
  const payment = await prisma.payment.findUnique({
    where: { razorpayOrderId: razorpay_order_id },
    include: { course: { select: { slug: true } } },
  });
  if (!payment || payment.userId !== userId) throw new ApiError(404, 'Order not found');

  const expected = hmacSha256Hex(paymentKeySecret, `${razorpay_order_id}|${razorpay_payment_id}`);

  if (!safeEqual(expected, razorpay_signature)) {
    await prisma.payment.updateMany({
      where: { id: payment.id, status: 'CREATED' },
      data: { status: 'FAILED' },
    });
    throw new ApiError(400, 'Payment verification failed');
  }

  await fulfillPayment(razorpay_order_id, razorpay_payment_id);
  return { courseId: payment.courseId, courseSlug: payment.course.slug, status: 'PAID' };
}

// Razorpay -> our server, signed with the webhook secret over the RAW request body.
// This is the backup path if the user closes the tab before /verify is called.
async function handleWebhook(rawBody, signature) {
  if (!env.RAZORPAY_WEBHOOK_SECRET) throw new ApiError(503, 'Webhook secret not configured');

  if (!Buffer.isBuffer(rawBody) || rawBody.length === 0)
    throw new ApiError(400, 'Empty webhook body');

  const expected = hmacSha256Hex(env.RAZORPAY_WEBHOOK_SECRET, rawBody);
  if (!safeEqual(expected, signature)) throw new ApiError(400, 'Invalid webhook signature');

  let event;
  try {
    event = JSON.parse(rawBody.toString('utf8'));
  } catch {
    throw new ApiError(400, 'Invalid webhook JSON');
  }
  const entity = event.payload?.payment?.entity;
  if (!entity?.order_id) return { handled: false };

  if (event.event === 'payment.captured') {
    const payment = await prisma.payment.findUnique({
      where: { razorpayOrderId: entity.order_id },
    });
    // Ignore unknown orders, and amounts that don't match what we charged.
    if (!payment || payment.amountInPaise !== entity.amount) return { handled: false };
    await fulfillPayment(entity.order_id, entity.id);
    return { handled: true };
  }

  if (event.event === 'payment.failed') {
    // Never downgrade an order that was already paid.
    await prisma.payment.updateMany({
      where: { razorpayOrderId: entity.order_id, status: 'CREATED' },
      data: { status: 'FAILED', razorpayPaymentId: entity.id },
    });
    return { handled: true };
  }

  return { handled: false };
}

// DEMO MODE ONLY: plays the part of Razorpay's checkout. It returns exactly what
// Razorpay would hand the browser after a successful payment (order id, payment id
// and an HMAC signature), and the browser then calls /payments/verify as usual.
async function demoPay(userId, orderId) {
  if (!isDemoPayments) throw new ApiError(404, 'Demo payments are disabled');

  const payment = await prisma.payment.findUnique({ where: { razorpayOrderId: orderId } });
  if (!payment || payment.userId !== userId) throw new ApiError(404, 'Order not found');
  if (payment.status !== 'CREATED') throw new ApiError(409, 'This order is already closed');

  const paymentId = `pay_demo_${crypto.randomBytes(7).toString('hex')}`;
  return {
    razorpay_order_id: orderId,
    razorpay_payment_id: paymentId,
    razorpay_signature: hmacSha256Hex(paymentKeySecret, `${orderId}|${paymentId}`),
  };
}

module.exports = { createOrder, verifyPayment, handleWebhook, fulfillPayment, demoPay };
