const crypto = require('crypto');

// Never call the real Razorpay API from tests: replace the client with a fake.
const mockOrdersCreate = jest.fn();
jest.mock('../src/config/razorpay', () => ({
  getRazorpay: () => ({ orders: { create: mockOrdersCreate } }),
  isDemoPayments: false,
  paymentKeyId: process.env.RAZORPAY_KEY_ID,
  paymentKeySecret: process.env.RAZORPAY_KEY_SECRET,
}));

const { app, prisma, request, resetDb, createUser, createCourse } = require('./helpers');

const KEY_SECRET = process.env.RAZORPAY_KEY_SECRET;
const WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET;
const sign = (secret, payload) => crypto.createHmac('sha256', secret).update(payload).digest('hex');

let orderCounter = 0;
beforeEach(async () => {
  await resetDb();
  mockOrdersCreate.mockReset();
  mockOrdersCreate.mockImplementation(async ({ amount, currency }) => ({
    id: `order_test_${++orderCounter}`,
    amount,
    currency,
  }));
});
afterAll(() => prisma.$disconnect());

async function setup(price = 49900) {
  const instructor = await createUser('INSTRUCTOR');
  const student = await createUser();
  const course = await createCourse(instructor.id, { priceInPaise: price });
  return { instructor, student, course };
}

async function createOrder(student, course) {
  const res = await request(app)
    .post('/api/v1/payments/create-order')
    .set(student.auth)
    .send({ courseId: course.id });
  return res;
}

const isEnrolled = (userId, courseId) =>
  prisma.enrollment.findUnique({ where: { userId_courseId: { userId, courseId } } });

describe('POST /payments/create-order', () => {
  it('uses the price from the database and saves a CREATED payment', async () => {
    const { student, course } = await setup(49900);
    const res = await request(app)
      .post('/api/v1/payments/create-order')
      .set(student.auth)
      .send({ courseId: course.id, amount: 100 }); // client tries to set its own price

    expect(res.status).toBe(201);
    expect(mockOrdersCreate).toHaveBeenCalledWith(expect.objectContaining({ amount: 49900 }));
    const payment = await prisma.payment.findUnique({
      where: { razorpayOrderId: res.body.data.orderId },
    });
    expect(payment).toMatchObject({ status: 'CREATED', amountInPaise: 49900 });
  });

  it('rejects free courses and courses already owned', async () => {
    const { student, course } = await setup(0);
    expect((await createOrder(student, course)).status).toBe(400);

    const paid = await setup(10000);
    await prisma.enrollment.create({ data: { userId: paid.student.id, courseId: paid.course.id } });
    expect((await createOrder(paid.student, paid.course)).status).toBe(409);
  });
});

describe('POST /payments/verify', () => {
  it('enrolls the student when the signature is valid, and is idempotent', async () => {
    const { student, course } = await setup();
    const { orderId } = (await createOrder(student, course)).body.data;
    const body = {
      razorpay_order_id: orderId,
      razorpay_payment_id: 'pay_123',
      razorpay_signature: sign(KEY_SECRET, `${orderId}|pay_123`),
    };

    const res = await request(app).post('/api/v1/payments/verify').set(student.auth).send(body);
    expect(res.status).toBe(200);
    expect(await isEnrolled(student.id, course.id)).toBeTruthy();

    // Calling verify twice must not fail or create a second enrollment.
    const again = await request(app).post('/api/v1/payments/verify').set(student.auth).send(body);
    expect(again.status).toBe(200);
    expect(await prisma.enrollment.count()).toBe(1);

    const payment = await prisma.payment.findUnique({ where: { razorpayOrderId: orderId } });
    expect(payment).toMatchObject({ status: 'PAID', razorpayPaymentId: 'pay_123' });
  });

  it('rejects a forged signature and marks the payment FAILED', async () => {
    const { student, course } = await setup();
    const { orderId } = (await createOrder(student, course)).body.data;

    const res = await request(app)
      .post('/api/v1/payments/verify')
      .set(student.auth)
      .send({
        razorpay_order_id: orderId,
        razorpay_payment_id: 'pay_123',
        razorpay_signature: sign('wrong_secret', `${orderId}|pay_123`),
      });

    expect(res.status).toBe(400);
    expect(await isEnrolled(student.id, course.id)).toBeNull();
    const payment = await prisma.payment.findUnique({ where: { razorpayOrderId: orderId } });
    expect(payment.status).toBe('FAILED');
  });

  it("returns 404 for another user's order", async () => {
    const { student, course } = await setup();
    const attacker = await createUser();
    const { orderId } = (await createOrder(student, course)).body.data;

    const res = await request(app)
      .post('/api/v1/payments/verify')
      .set(attacker.auth)
      .send({
        razorpay_order_id: orderId,
        razorpay_payment_id: 'pay_1',
        razorpay_signature: sign(KEY_SECRET, `${orderId}|pay_1`),
      });
    expect(res.status).toBe(404);
  });
});

describe('POST /payments/webhook', () => {
  const event = (name, orderId, amount = 49900) =>
    JSON.stringify({
      event: name,
      payload: {
        payment: { entity: { id: 'pay_wh_1', order_id: orderId, amount, status: 'captured' } },
      },
    });

  const sendWebhook = (payload, signature = sign(WEBHOOK_SECRET, payload)) =>
    request(app)
      .post('/api/v1/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Razorpay-Signature', signature)
      .send(payload);

  it('enrolls the student on a correctly signed payment.captured event', async () => {
    const { student, course } = await setup();
    const { orderId } = (await createOrder(student, course)).body.data;

    const res = await sendWebhook(event('payment.captured', orderId));
    expect(res.status).toBe(200);
    expect(res.body.handled).toBe(true);
    expect(await isEnrolled(student.id, course.id)).toBeTruthy();
  });

  it('rejects an incorrectly signed webhook', async () => {
    const { student, course } = await setup();
    const { orderId } = (await createOrder(student, course)).body.data;

    const res = await sendWebhook(event('payment.captured', orderId), 'deadbeef');
    expect(res.status).toBe(400);
    expect(await isEnrolled(student.id, course.id)).toBeNull();
  });

  it('is safe when both verify and the webhook fire (in either order)', async () => {
    const { student, course } = await setup();
    const { orderId } = (await createOrder(student, course)).body.data;

    await sendWebhook(event('payment.captured', orderId));
    const verify = await request(app)
      .post('/api/v1/payments/verify')
      .set(student.auth)
      .send({
        razorpay_order_id: orderId,
        razorpay_payment_id: 'pay_wh_1',
        razorpay_signature: sign(KEY_SECRET, `${orderId}|pay_wh_1`),
      });

    expect(verify.status).toBe(200);
    expect(await prisma.enrollment.count()).toBe(1);
  });

  it('ignores a captured event whose amount does not match', async () => {
    const { student, course } = await setup();
    const { orderId } = (await createOrder(student, course)).body.data;

    const res = await sendWebhook(event('payment.captured', orderId, 100));
    expect(res.body.handled).toBe(false);
    expect(await isEnrolled(student.id, course.id)).toBeNull();
  });

  it('payment.failed never downgrades a PAID order', async () => {
    const { student, course } = await setup();
    const { orderId } = (await createOrder(student, course)).body.data;

    await sendWebhook(event('payment.captured', orderId));
    await sendWebhook(event('payment.failed', orderId));

    const payment = await prisma.payment.findUnique({ where: { razorpayOrderId: orderId } });
    expect(payment.status).toBe('PAID');
  });
});
