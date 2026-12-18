const env = require('./config/env');
const app = require('./app');
const prisma = require('./config/prisma');
const { ensureBucket } = require('./config/storage');

const server = app.listen(env.PORT, () => {
  console.log(`API running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
});

// Create the storage bucket and apply its access policy at startup (videos/PDFs private,
// thumbnails public). Not fatal: the API still works if storage is down for a moment.
ensureBucket().catch((err) => console.warn('Storage (MinIO) not reachable yet:', err.message));

// Close the HTTP server and DB pool cleanly on Ctrl+C / container stop.
async function shutdown(signal) {
  console.log(`${signal} received, shutting down...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

// Log anything that slipped past the error handler instead of failing silently.
process.on('unhandledRejection', (reason) => console.error('Unhandled rejection:', reason));

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
