import assert from 'node:assert/strict';
import test from 'node:test';
import { createShutdown } from '../../src/lifecycle.js';

test('Остановка закрывает HTTP и пул в указанном порядке', async () => {
  const actions = [];
  const server = {
    listening: true,
    close(done) {
      actions.push('HTTP');
      done();
    },
  };
  const pool = {
    async end() {
      actions.push('pool');
    },
  };
  const logger = {
    info(event) {
      actions.push(event);
    },
  };
  await createShutdown({ server, pool, logger })('SIGTERM');
  assert.deepEqual(actions, ['HTTP', 'pool', 'shutdown']);
});
test('Два сигнала используют одну операцию', async () => {
  let calls = 0;
  const pool = {
    async end() {
      calls++;
    },
  };
  const shutdown = createShutdown({ pool, logger: { info() {} } });
  assert.equal(shutdown('SIGINT'), shutdown('SIGTERM'));
  await shutdown();
  assert.equal(calls, 1);
});
test('Таймаут прерывает оставшиеся соединения', async () => {
  let called = false;
  const server = {
    listening: true,
    close() {},
    closeAllConnections() {
      called = true;
    },
  };
  const shutdown = createShutdown({
    server,
    pool: { async end() {} },
    logger: { info() {} },
    timeoutMs: 10,
  });
  await assert.rejects(shutdown('SIGINT'), /время остановки/);
  assert.equal(called, true);
});
