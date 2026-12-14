function parsePort(raw) {
  if (!/^\d+$/.test(raw)) {
    throw new Error('API_PORT должен быть целым числом от 1024 до 65535.');
  }
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    throw new Error('API_PORT должен быть целым числом от 1024 до 65535.');
  }
  return port;
}

function parseBoolean(raw, name) {
  if (raw === undefined) {
    return false;
  }
  if (raw === 'true') {
    return true;
  }
  if (raw === 'false') {
    return false;
  }
  throw new Error(`${name} должен быть true или false.`);
}

export function readConfig(env = process.env) {
  const connectionString = env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error('Не задан DATABASE_URL. Создайте .env по образцу .env.example.');
  }
  const host = (env.API_HOST ?? '127.0.0.1').trim();
  const nodeEnv = env.NODE_ENV ?? 'development';
  const logLevel = env.LOG_LEVEL ?? 'info';
  const releaseVersion = env.RELEASE_VERSION ?? '1.0.0';
  const slowRequestMs = Number(env.SLOW_REQUEST_MS ?? '500');
  const enableDebugReset = parseBoolean(env.ENABLE_DEBUG_RESET, 'ENABLE_DEBUG_RESET');
  if (!host) {
    throw new Error('API_HOST не может быть пустым.');
  }
  if (!['development', 'test', 'production'].includes(nodeEnv)) {
    throw new Error('Неверный NODE_ENV.');
  }
  if (!['debug', 'info', 'warn', 'error'].includes(logLevel)) {
    throw new Error('Неверный LOG_LEVEL.');
  }
  if (!/^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(releaseVersion)) {
    throw new Error('Неверный RELEASE_VERSION.');
  }
  if (nodeEnv === 'production' && enableDebugReset) {
    throw new Error('ENABLE_DEBUG_RESET запрещён в production.');
  }
  if (!Number.isSafeInteger(slowRequestMs) || slowRequestMs < 1) {
    throw new Error('Неверный SLOW_REQUEST_MS.');
  }
  return {
    host,
    nodeEnv,
    logLevel,
    releaseVersion,
    slowRequestMs,
    port: parsePort(env.API_PORT ?? '5505'),
    connectionString,
    enableDebugReset,
  };
}
