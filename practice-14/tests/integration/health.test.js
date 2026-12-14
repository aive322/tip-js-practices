import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../src/app.js';
import { createFakeStore } from '../support/fake-store.js';
import { request, startServer } from '../support/http.js';

for (const scenario of [
  { path: '/health/live', failure: true, status: 200, body: { status: 'ok' }, calls: 0 },
  {
    path: '/health/ready',
    failure: false,
    status: 200,
    body: { status: 'ready', version: '1.0.0' },
    calls: 1,
  },
  {
    path: '/health/ready',
    failure: true,
    status: 503,
    body: { status: 'not_ready', version: '1.0.0' },
    calls: 1,
  },
]) {
  test(scenario.path + ' → ' + scenario.status, async () => {
    let calls = 0;
    const store = {
      ...createFakeStore(),
      async ping() {
        calls++;
        if (scenario.failure) {
          throw new Error('Внутренняя ошибка БД');
        }
        return true;
      },
    };
    const server = await startServer(createApp({ store }));
    try {
      const result = await request(server.origin, scenario.path);
      assert.equal(result.response.status, scenario.status);
      assert.deepEqual(result.body, scenario.body);
      assert.equal(calls, scenario.calls);
    } finally {
      await server.close();
    }
  });
}
