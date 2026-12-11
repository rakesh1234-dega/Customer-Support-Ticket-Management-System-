const app = require('./app');
const { connectDB, disconnectDB } = require('./config/db');
const { env, validateEnv } = require('./config/env');
const { backfillMissingSlaDates } = require('./services/ticketService');

async function startServer() {
  try {
    validateEnv();
    await connectDB(env.MONGODB_URI);
    console.log('Connected to MongoDB');

    const backfilledCount = await backfillMissingSlaDates();
    if (backfilledCount > 0) {
      console.log(`Backfilled SLA deadlines for ${backfilledCount} existing ticket(s).`);
    }

    const server = app.listen(env.PORT, () => {
      console.log(`Server running in ${env.NODE_ENV} mode on port ${env.PORT}`);
    });

    const shutdown = async (signal) => {
      console.log(`Received ${signal}. Shutting down gracefully...`);
      server.close(async () => {
        await disconnectDB();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

startServer();
