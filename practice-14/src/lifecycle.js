export function createShutdown({ server, pool, logger, timeoutMs = 8000 }) {
  let stopping;
  return function shutdown(signal) {
    if (stopping) {
      return stopping;
    }
    const close = async () => {
      try {
        if (server?.listening) {
          await new Promise((resolve, reject) =>
            server.close((error) => (error ? reject(error) : resolve())),
          );
        }
      } finally {
        await pool.end();
      }
      logger.info('shutdown', { signal });
    };
    let timer;
    const deadline = new Promise((resolve, reject) => {
      timer = setTimeout(() => {
        server?.closeAllConnections();
        reject(new Error('Превышено время остановки.'));
      }, timeoutMs);
    });
    stopping = Promise.race([close(), deadline]).finally(() => clearTimeout(timer));
    return stopping;
  };
}
