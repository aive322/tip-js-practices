import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import test from 'node:test';
import { createLogger, requestLogger } from '../../src/logger.js';

function capture(level = 'info') {
  const events = [];
  return {
    events,
    logger: createLogger({
      level,
      output: { write: (line) => events.push(JSON.parse(line)) },
      clock: () => new Date(0),
    }),
  };
}
test('Запись содержит метку времени, уровень и имя события', () => {
  const { logger, events } = capture();
  logger.info('startup');
  assert.deepEqual(events, [
    { event: 'startup', level: 'info', timestamp: new Date(0).toISOString() },
  ]);
});
test('Минимальный уровень журнала', () => {
  const { logger, events } = capture('warn');
  logger.debug('debug');
  logger.info('info');
  logger.error('error');
  assert.equal(events.length, 1);
});
test('Секреты скрываются на всех уровнях вложенности', () => {
  const { logger, events } = capture();
  logger.info('test', {
    password: 'a',
    nested: { Authorization: 'b', cookie: 'c', connectionString: 'd' },
  });
  assert.equal(events[0].password, '[REDACTED]');
  assert.ok(Object.values(events[0].nested).every((value) => value === '[REDACTED]'));
});
for (const [duration, slow] of [
  [10, false],
  [500, true],
]) {
  test(
    slow ? 'Вариант 5: медленный запрос создаёт warn' : 'Запрос получает id и итоговый журнал',
    () => {
      const { logger, events } = capture();
      const res = new EventEmitter();
      res.statusCode = 200;
      res.set = (key, value) => assert.deepEqual([key, value], ['X-Request-Id', 'test-id']);
      const times = [1000, 1000 + duration];
      requestLogger({
        logger,
        createRequestId: () => 'test-id',
        clock: () => times.shift(),
        slowRequestMs: 500,
      })({ method: 'GET', originalUrl: '/api/tasks?q=private' }, res, () => {});
      res.emit('finish');
      assert.equal(events[0].path, '/api/tasks');
      assert.equal(events[0].durationMs, duration);
      assert.equal(events[0].requestId, 'test-id');
      assert.equal(events[0].status, 200);
      assert.equal(events.length, slow ? 2 : 1);
      if (slow) {
        assert.equal(events[1].level, 'warn');
      }
    },
  );
}
