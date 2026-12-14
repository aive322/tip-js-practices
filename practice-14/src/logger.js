import { randomUUID } from 'node:crypto';

const levels = ['debug', 'info', 'warn', 'error'];
const sensitive = new Set([
  'password',
  'authorization',
  'cookie',
  'connectionstring',
  'database_url',
]);

export function createLogger({
  level = 'info',
  output = process.stdout,
  clock = () => new Date(),
} = {}) {
  function log(severity, event, fields = {}) {
    if (levels.indexOf(severity) < levels.indexOf(level)) {
      return;
    }
    const line = JSON.stringify(
      { ...fields, timestamp: clock().toISOString(), level: severity, event },
      (key, value) => (sensitive.has(key.toLowerCase()) ? '[REDACTED]' : value),
    );
    output.write(line + '\n');
  }
  return Object.fromEntries(
    levels.map((severity) => [severity, (event, fields) => log(severity, event, fields)]),
  );
}

export function requestLogger({
  logger,
  createRequestId = randomUUID,
  clock = () => performance.now(),
  slowRequestMs = 500,
}) {
  return (req, res, next) => {
    const requestId = createRequestId();
    const started = clock();
    res.set('X-Request-Id', requestId);
    res.once('finish', () => {
      const fields = {
        requestId,
        method: req.method,
        path: req.originalUrl.split('?', 1)[0],
        status: res.statusCode,
        durationMs: Math.max(0, clock() - started),
      };
      logger.info('http_request', fields);
      if (fields.durationMs >= slowRequestMs) {
        logger.warn('slow_request', fields);
      }
    });
    next();
  };
}
