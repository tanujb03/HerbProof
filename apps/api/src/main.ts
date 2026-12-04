// Boot. Importing the app loads the logger, which validates env (config/env.ts) before anything else runs.
import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './core/logger.js';

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, nodeEnv: env.NODE_ENV }, 'api listening');
});

let shuttingDown = false;

function shutdown(signal: NodeJS.Signals): void {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'shutting down');

  // Stop accepting connections and let in-flight requests finish.
  server.close((err) => {
    if (err) {
      logger.error({ err }, 'error while closing the server');
      process.exit(1);
    }
    // P03: disconnect the database here, after the server has closed.
    process.exit(0);
  });

  // Don't hang forever on keep-alive connections.
  setTimeout(() => {
    logger.warn('forced shutdown after 10 s');
    process.exit(1);
  }, 10_000).unref();
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
