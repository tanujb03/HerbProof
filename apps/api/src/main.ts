// Boot. Importing the app loads the logger, which validates env (config/env.ts) before anything else runs.
import { createApp } from './app.js';
import { env } from './config/env.js';
import { sweepExpired } from './core/idempotency/idempotency.js';
import { logger } from './core/logger.js';
import { disconnectPrisma } from './db/prisma.js';
import { ensureSandbox } from './modules/sandbox/service.js';

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, nodeEnv: env.NODE_ENV }, 'api listening');
  // Idempotency keys live 7 days (SDD §9.2): sweep on boot; http.ts re-sweeps daily on traffic.
  sweepExpired().then(
    (count) => {
      logger.info({ count }, 'idempotency sweep on boot');
    },
    (err: unknown) => {
      logger.warn({ err }, 'idempotency sweep on boot failed');
    },
  );
  // Seed the shared sandbox once if it has never been seeded (SANDBOX_ENABLED; P48).
  ensureSandbox().catch((err: unknown) => {
    logger.error({ err }, 'sandbox seed on boot failed');
  });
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
    // Then release the DB pool.
    disconnectPrisma()
      .then(() => process.exit(0))
      .catch((dbErr: unknown) => {
        logger.error({ err: dbErr }, 'error while disconnecting the database');
        process.exit(1);
      });
  });

  // Don't hang forever on keep-alive connections.
  setTimeout(() => {
    logger.warn('forced shutdown after 10 s');
    process.exit(1);
  }, 10_000).unref();
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
