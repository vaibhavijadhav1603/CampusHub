// Demo payment mode: what runs locally when no Razorpay keys are set.
// Jest gives each test file its own process.env, so blanking the keys here
// (before the app loads) doesn't affect other test files.
process.env.RAZORPAY_KEY_ID = '';
process.env.RAZORPAY_KEY_SECRET = '';

const { app, prisma, request, resetDb, createUser, createCourse } = require('./helpers');

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

async function setup() {
  const instructor = await createUser('INSTRUCTOR');
  const student = await createUser();
  const course = await createCourse(instructor.id, { priceInPaise: 49900 });
  return { student, course };
}

describe('demo payment mode', () => {
  it('runs the full purchase flow: order -> demo checkout -> verify -> enrolled', async () => {
    const { student, course } = await setup();

    const order = await request(app)
      .post('/api/v1/payments/create-order')
      .set(student.auth)
      .send({ courseId: course.id });
    expect(order.status).toBe(201);
    expect(order.body.data).toMatchObject({ mode: 'demo', amountInPaise: 49900 });

    const checkout = await request(app)
      .post('/api/v1/payments/demo/pay')
      .set(student.auth)
      .send({ orderId: order.body.data.orderId });
    expect(checkout.status).toBe(200);

    // The browser sends the demo gateway's response to the normal verify endpoint.
    const verify = await request(app)
      .post('/api/v1/payments/verify')
      .set(student.auth)
      .send(checkout.body.data);
    expect(verify.status).toBe(200);

    const enrolled = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId: student.id, courseId: course.id } },
    });
    expect(enrolled).toBeTruthy();
  });

  it('still rejects a tampered signature', async () => {
    const { student, course } = await setup();
    const order = await request(app)
      .post('/api/v1/payments/create-order')
      .set(student.auth)
      .send({ courseId: course.id });
    const checkout = await request(app)
      .post('/api/v1/payments/demo/pay')
      .set(student.auth)
      .send({ orderId: order.body.data.orderId });

    const verify = await request(app)
      .post('/api/v1/payments/verify')
      .set(student.auth)
      .send({ ...checkout.body.data, razorpay_payment_id: 'pay_someone_else' });
    expect(verify.status).toBe(400);
  });

  it("won't pay another user's order or a closed order", async () => {
    const { student, course } = await setup();
    const other = await createUser();
    const order = await request(app)
      .post('/api/v1/payments/create-order')
      .set(student.auth)
      .send({ courseId: course.id });
    const orderId = order.body.data.orderId;

    const stolen = await request(app)
      .post('/api/v1/payments/demo/pay')
      .set(other.auth)
      .send({ orderId });
    expect(stolen.status).toBe(404);

    const checkout = await request(app)
      .post('/api/v1/payments/demo/pay')
      .set(student.auth)
      .send({ orderId });
    await request(app).post('/api/v1/payments/verify').set(student.auth).send(checkout.body.data);
    const again = await request(app)
      .post('/api/v1/payments/demo/pay')
      .set(student.auth)
      .send({ orderId });
    expect(again.status).toBe(409);
  });
});
