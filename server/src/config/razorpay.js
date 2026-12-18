const crypto = require('crypto');
const Razorpay = require('razorpay');
const env = require('./env');
const ApiError = require('../utils/ApiError');

// DEMO MODE: with no Razorpay keys (and not in production), payments run against a
// local fake gateway instead of Razorpay. Orders are still created, signed with
// HMAC-SHA256 and checked by the same /payments/verify code, so the whole flow is
// exercised - only the money part is simulated. Adding real keys turns it off.
const isDemoPayments =
  env.NODE_ENV !== 'production' && (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET);

// The secret used to sign/verify "order_id|payment_id". In demo mode it is a fixed
// local value - fine, because no real money is involved.
const paymentKeySecret = isDemoPayments ? 'campushub_demo_secret' : env.RAZORPAY_KEY_SECRET;
const paymentKeyId = isDemoPayments ? 'rzp_demo' : env.RAZORPAY_KEY_ID;

// Same shape as the parts of the Razorpay SDK we use.
const demoClient = {
  orders: {
    create: async ({ amount, currency }) => ({
      id: `order_demo_${crypto.randomBytes(7).toString('hex')}`,
      amount,
      currency,
    }),
  },
};

let client = null;

function getRazorpay() {
  if (isDemoPayments) return demoClient;
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    throw new ApiError(503, 'Payments are not configured (set RAZORPAY_* in server/.env)');
  }
  if (!client) {
    client = new Razorpay({ key_id: env.RAZORPAY_KEY_ID, key_secret: env.RAZORPAY_KEY_SECRET });
  }
  return client;
}

module.exports = { getRazorpay, isDemoPayments, paymentKeySecret, paymentKeyId };
