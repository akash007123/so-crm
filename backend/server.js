import { createApp } from './src/app.js';
import { connectDatabase, disconnectDatabase } from './src/config/db.js';
import { env } from './src/config/env.js';

async function startServer() {
  try {
    await connectDatabase();
    const app = createApp();

    const server = app.listen(env.port, () => {
      console.log(
        `[Vantage CRM Backend] API listening on http://localhost:${env.port}/api/v1 (${env.nodeEnv})`
      );
    });

    const gracefulShutdown = async (signal) => {
      console.log(`[Vantage CRM Backend] Received ${signal}. Closing HTTP server and MongoDB...`);
      server.close(async () => {
        await disconnectDatabase();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => gracefulShutdown('SIGINT'));
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  } catch (err) {
    console.error('[Vantage CRM Backend] Failed to start server:', err.message);
    process.exit(1);
  }
}

startServer();
