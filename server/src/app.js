const express = require('express');
const cors = require('cors');
const morgan = require('morgan');

const env = require('./config/env');
const healthRoutes = require('./modules/health/health.routes');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');

// app.js only *builds* the app; server.js starts listening.
// This lets Supertest import the app in tests without opening a port.
const app = express();

app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
app.use(express.json({ limit: '1mb' }));
if (env.NODE_ENV === 'development') app.use(morgan('dev'));

app.use('/api/v1/health', healthRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
