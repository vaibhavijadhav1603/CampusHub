const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');

const env = require('./config/env');
const healthRoutes = require('./modules/health/health.routes');
const authRoutes = require('./modules/auth/auth.routes');
const courseRoutes = require('./modules/courses/courses.routes');
const enrollmentRoutes = require('./modules/enrollments/enrollments.routes');
const { paymentRoutes, webhookRoutes } = require('./modules/payments/payments.routes');
const reviewRoutes = require('./modules/reviews/reviews.routes');
const adminRoutes = require('./modules/admin/admin.routes');
const mediaRoutes = require('./modules/media/media.routes');
const instructorRoutes = require('./modules/instructor/instructor.routes');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const { apiLimiter } = require('./middleware/rateLimit');

// app.js only *builds* the app; server.js starts listening.
// This lets Supertest import the app in tests without opening a port.
const app = express();

const allowedOrigins = env.CLIENT_URL.split(',').map((o) => o.trim());

// Security headers (X-Content-Type-Options, Strict-Transport-Security, etc.)
// and no "X-Powered-By: Express" header telling attackers what we run.
app.use(helmet());
app.use(
  cors({
    // Only our own frontend may call the API from a browser, with cookies.
    // Requests with no Origin (curl, Razorpay webhooks) aren't browser CORS requests.
    origin: (origin, cb) => cb(null, !origin || allowedOrigins.includes(origin)),
    credentials: true,
  })
);
app.use('/api', apiLimiter);
// Webhook needs the raw body for signature checks, so it goes before express.json().
app.use('/api/v1/payments/webhook', webhookRoutes);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
if (env.NODE_ENV === 'development') app.use(morgan('dev'));

app.use('/api/v1/health', healthRoutes);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/media', mediaRoutes);
app.use('/api/v1/payments', paymentRoutes);
app.use('/api/v1/instructor', instructorRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1', courseRoutes);
app.use('/api/v1', enrollmentRoutes);
app.use('/api/v1', reviewRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
