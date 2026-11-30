import { createTaskService, getCompletedFilter } from './task-service.js';
import { validateTaskDraft } from './validation.js';

const MAX_JSON_BYTES = 16 * 1024;

class RequestError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function sendJson(res, status, value) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(value));
}

function sendError(res, status, code, message, details) {
  sendJson(res, status, { error: { code, message, details } });
}

async function readJson(req) {
  const contentType = req.headers['content-type']?.split(';', 1)[0].trim().toLowerCase();
  if (contentType !== 'application/json') {
    req.resume();
    throw new RequestError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Ожидается application/json.');
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > MAX_JSON_BYTES) {
      req.resume();
      throw new RequestError(413, 'PAYLOAD_TOO_LARGE', 'Тело запроса слишком велико.');
    }
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new RequestError(400, 'INVALID_JSON', 'Тело запроса содержит некорректный JSON.');
  }
}

export function createRoutes() {
  const service = createTaskService();

  function getTasks(res, searchParams) {
    let completed;
    try {
      completed = getCompletedFilter(searchParams);
    } catch (error) {
      return sendError(res, 400, 'INVALID_QUERY', error.message);
    }
    return sendJson(res, 200, service.listTasks(completed));
  }

  async function postTask(req, res) {
    const draft = await readJson(req);
    const errors = validateTaskDraft(draft, service.categoryIds);
    if (Object.keys(errors).length > 0) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Проверьте поля задачи.', errors);
    }
    return sendJson(res, 201, service.createTask(draft));
  }

  return async function route(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
      res.writeHead(204).end();
      return;
    }

    try {
      const url = new URL(req.url, 'http://localhost');
      if (req.method === 'GET' && url.pathname === '/api/tasks') {
        return getTasks(res, url.searchParams);
      }
      if (req.method === 'POST' && url.pathname === '/api/tasks') {
        return await postTask(req, res);
      }
      if (req.method === 'GET' && url.pathname === '/api/categories') {
        return sendJson(res, 200, service.categories);
      }
      return sendError(res, 404, 'NOT_FOUND', 'Маршрут не найден.');
    } catch (error) {
      if (error instanceof RequestError) {
        return sendError(res, error.status, error.code, error.message);
      }
      console.error(error);
      return sendError(res, 500, 'INTERNAL_ERROR', 'Внутренняя ошибка сервера.');
    }
  };
}
