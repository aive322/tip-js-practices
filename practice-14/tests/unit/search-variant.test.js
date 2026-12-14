import assert from 'node:assert/strict';
import test from 'node:test';
import { buildListTasksQuery } from '../../src/query-builders.js';

test('Вариант 3: %, _ и обратная косая черта передаются буквально', () => {
  const q = '100%_\\';
  const query = buildListTasksQuery({ q, completed: null, priority: null, categoryId: null });
  assert.match(query.text, /ILIKE \$1 ESCAPE/);
  assert.ok(!query.text.includes(q));
  assert.deepEqual(query.values, ['%100\\%\\_\\\\%']);
});
