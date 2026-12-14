import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../src/app.js';
import { createPool } from '../../src/db.js';
import { createPostgresStore } from '../../src/store.js';
import { request, startServer } from '../support/http.js';

test('PATCH через HTTP меняет строку в PostgreSQL', async () => {
  const pool = createPool(process.env.DATABASE_URL);
  const store = createPostgresStore(pool);
  try {
    await store.reset();
    const server = await startServer(createApp({ store }));
    try {
      const readStatus = async () => {
        const { rows } = await pool.query('SELECT completed FROM public.tasks WHERE id = $1', [4]);
        return rows[0].completed;
      };
      assert.equal(await readStatus(), false);
      const { response, body } = await request(server.origin, '/api/tasks/4', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed: true }),
      });
      assert.equal(response.status, 200);
      assert.equal(body.data.completed, true);
      assert.equal(await readStatus(), true);
    } finally {
      await server.close();
    }
  } finally {
    try {
      await store.reset();
    } finally {
      await pool.end();
    }
  }
});
