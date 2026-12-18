const Razorpay = require('razorpay');
const env = require('./env');
const ApiError = require('../utils/ApiError');

let client = null;

// Created on first use, so the app still starts without Razorpay keys
// (only the payment endpoints return 503 until keys are added to .env).
function getRazorpay() {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    throw new ApiError(503, 'Payments are not configured (set RAZORPAY_* in server/.env)');
  }
  if (!client) {
    client = new Razorpay({ key_id: env.RAZORPAY_KEY_ID, key_secret: env.RAZORPAY_KEY_SECRET });
  }
  return client;
}

module.exports = { getRazorpay };
