import assert from 'node:assert/strict';
import test from 'node:test';
import { readConfig } from '../../src/config.js';

const env = { DATABASE_URL: 'postgresql://test' };
test('Host читается из окружения и проверяется', () => {
  assert.equal(readConfig({ ...env, API_HOST: '0.0.0.0' }).host, '0.0.0.0');
  assert.throws(() => readConfig({ ...env, API_HOST: ' ' }), /API_HOST/);
});
test('Значения по умолчанию', () => {
  const { nodeEnv, logLevel, releaseVersion } = readConfig(env);
  assert.deepEqual([nodeEnv, logLevel, releaseVersion], ['development', 'info', '1.0.0']);
});
test('Отказ при некорректной конфигурации релиза', () => {
  for (const key of ['NODE_ENV', 'LOG_LEVEL', 'RELEASE_VERSION', 'SLOW_REQUEST_MS']) {
    assert.throws(() => readConfig({ ...env, [key]: 'bad' }), new RegExp(key));
  }
});
test('Production запрещает включение debug reset', () => {
  assert.throws(
    () => readConfig({ ...env, NODE_ENV: 'production', ENABLE_DEBUG_RESET: 'true' }),
    /ENABLE_DEBUG_RESET/,
  );
});
