import { createApp } from './app.js';
import { readConfig } from './config.js';
import { createPool } from './db.js';
import { createPostgresStore } from './store.js';
import { createLogger } from './logger.js';
import { createShutdown } from './lifecycle.js';

let logger = createLogger();
let pool;
try {
  const config = readConfig();
  logger = createLogger({ level: config.logLevel });
  pool = createPool(config.connectionString);
  const store = createPostgresStore(pool);
  const app = createApp({
    store,
    logger,
    version: config.releaseVersion,
    slowRequestMs: config.slowRequestMs,
    enableDebugReset: config.enableDebugReset,
  });
  const server = app.listen(config.port, config.host, () => {
    logger.info('startup', {
      host: config.host,
      port: config.port,
      version: config.releaseVersion,
    });
  });
  const shutdown = createShutdown({ server, pool, logger });
  server.once('error', () => {
    logger.error('listen_failed');
    shutdown('listen_failed')
      .catch(() => {})
      .finally(() => {
        process.exitCode = 1;
      });
  });
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () =>
      shutdown(signal).catch(() => {
        logger.error('shutdown_failed');
        process.exit(1);
      }),
    );
  }
} catch {
  logger.error('startup_failed');
  await pool?.end();
  process.exitCode = 1;
}
