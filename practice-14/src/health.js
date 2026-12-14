import { Router } from 'express';

export function createHealthRouter({ store, version = '1.0.0' }) {
  const router = Router();
  router.get('/health/live', (req, res) => res.json({ status: 'ok' }));

  async function readiness(req, res) {
    try {
      if (await store.ping()) {
        if (req.path === '/health/ready') {
          return res.json({ status: 'ready', version });
        }
        return res.json({
          status: 'ok',
          data: { status: 'ok', database: 'connected' },
          version,
          uptime: process.uptime(),
          memory: process.memoryUsage(),
        });
      }
    } catch {
      // The response uses the same public status for all connection errors.
    }
    if (req.path === '/health/ready') {
      return res.status(503).json({ status: 'not_ready', version });
    }
    return res.status(503).json({
      status: 'unavailable',
      version,
      error: { code: 'DATABASE_UNAVAILABLE', message: 'База данных временно недоступна.' },
    });
  }
  router.get(['/health/ready', '/api/health'], readiness);
  return router;
}
