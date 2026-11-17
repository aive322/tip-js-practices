import { ApiError } from "./api-client.js";

const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);
const ALLOWED_FILTERS = new Set(["completed", "priority", "categoryId", "q"]);

function invalidResponse(message) {
  return new ApiError(message, { kind: "invalid-response" });
}

function isPositiveSafeInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

export function isTask(value) {
  return Boolean(
    value
    && typeof value === "object"
    && isPositiveSafeInteger(value.id)
    && typeof value.title === "string"
    && value.title.trim().length >= 1
    && value.title.trim().length <= 100
    && typeof value.completed === "boolean"
    && ALLOWED_PRIORITIES.has(value.priority)
    && isPositiveSafeInteger(value.categoryId),
  );
}

export function isCategory(value) {
  return Boolean(
    value
    && typeof value === "object"
    && isPositiveSafeInteger(value.id)
    && typeof value.name === "string"
    && value.name.trim().length >= 1
    && value.name.trim().length <= 100,
  );
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

// Проверяет коллекцию { data: [...], meta: { total } } от API.
// Элементы проверяются переданной функцией, id должны быть уникальными,
// а meta.total — совпадать с длиной массива.
function readCollection(payload, isItem, label) {
  if (!isPlainObject(payload) || !Array.isArray(payload.data)) {
    throw invalidResponse(`Ответ ${label} должен содержать массив data.`);
  }
  if (!isPlainObject(payload.meta) || !Number.isSafeInteger(payload.meta.total)) {
    throw invalidResponse(`Ответ ${label} должен содержать meta.total.`);
  }

  const ids = new Set();
  for (const item of payload.data) {
    if (!isItem(item)) {
      throw invalidResponse(`Ответ ${label} содержит элемент неверной формы.`);
    }
    if (ids.has(item.id)) {
      throw invalidResponse(`Ответ ${label} содержит повторяющийся id ${item.id}.`);
    }
    ids.add(item.id);
  }

  if (payload.meta.total !== payload.data.length) {
    throw invalidResponse(
      `meta.total (${payload.meta.total}) не совпадает с числом элементов (${payload.data.length}).`,
    );
  }
  return payload;
}

// Приводит фильтры к query: проверяет типы, отбрасывает отсутствующие значения,
// обрезает пробелы в q. Неизвестные ключи — ошибка вызывающего кода (TypeError).
function normalizeFilters(filters) {
  if (!isPlainObject(filters)) {
    throw new TypeError("filters должен быть обычным объектом.");
  }

  for (const key of Object.keys(filters)) {
    if (!ALLOWED_FILTERS.has(key)) {
      throw new TypeError(`Неизвестный фильтр: ${key}.`);
    }
  }

  const query = {};
  const { completed, priority, categoryId, q } = filters;

  // undefined и null означают «фильтр не задан». false и 0 — это значения.
  if (completed !== undefined && completed !== null) {
    if (typeof completed !== "boolean") {
      throw new TypeError("completed должен быть boolean.");
    }
    query.completed = completed;
  }
  if (priority !== undefined && priority !== null) {
    if (!ALLOWED_PRIORITIES.has(priority)) {
      throw new TypeError("priority должен быть low, medium или high.");
    }
    query.priority = priority;
  }
  if (categoryId !== undefined && categoryId !== null) {
    if (!isPositiveSafeInteger(categoryId)) {
      throw new TypeError("categoryId должен быть положительным целым числом.");
    }
    query.categoryId = categoryId;
  }
  if (q !== undefined && q !== null) {
    if (typeof q !== "string") {
      throw new TypeError("q должен быть строкой.");
    }
    const normalized = q.trim();
    if (normalized.length > 100) {
      throw new TypeError("q не должен быть длиннее 100 символов.");
    }
    if (normalized !== "") query.q = normalized;
  }
  return query;
}

const DRAFT_FIELDS = new Set(["title", "priority", "categoryId"]);
const CHANGE_FIELDS = new Set(["title", "completed", "priority", "categoryId"]);

// Берёт из options только signal. Остальные настройки запроса здесь не нужны.
function readSignal(options) {
  if (options === undefined) return undefined;
  if (!isPlainObject(options)) {
    throw new TypeError("options должен быть обычным объектом.");
  }
  return options.signal;
}

function requireTaskId(id) {
  if (!isPositiveSafeInteger(id)) {
    throw new TypeError("id задачи должен быть положительным целым числом.");
  }
}

// Проверяет, что в объекте нет полей, которые клиент не вправе отправлять.
function requireKnownFields(value, allowed, label) {
  if (!isPlainObject(value)) {
    throw new TypeError(`${label} должен быть обычным объектом.`);
  }
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) {
      throw new TypeError(`${label}: недопустимое поле «${key}».`);
    }
  }
}

function readTask(payload, label) {
  if (!isPlainObject(payload) || !isTask(payload.data)) {
    throw invalidResponse(`Ответ ${label} должен содержать задачу верной формы.`);
  }
  return payload.data;
}

// Методы результата:
// getTasks, getTaskById, getCategories, loadInitialData, createTask, updateTask,
// setTaskCompleted, deleteTask и resetDemoData.
// Последний аргумент каждого метода данных — { signal }.
export function createTaskApi(client) {
  if (!client || typeof client.requestJson !== "function") {
    throw new TypeError("client должен иметь метод requestJson.");
  }

  // Запрос списка задач по уже проверенному query.
  async function fetchTasks(query, signal) {
    const payload = await client.requestJson("/tasks", { query, signal });
    const { data, meta } = readCollection(payload, isTask, "/tasks");
    if (!isPlainObject(meta.filters)) {
      throw invalidResponse("Ответ /tasks должен содержать meta.filters.");
    }
    return { tasks: data, meta };
  }

  async function fetchCategories(signal) {
    const payload = await client.requestJson("/categories", { signal });
    return readCollection(payload, isCategory, "/categories").data;
  }

  async function getTasks(filters = {}, options) {
    const signal = readSignal(options);
    return fetchTasks(normalizeFilters(filters), signal);
  }

  async function getTaskById(id, options) {
    requireTaskId(id);
    const signal = readSignal(options);
    const payload = await client.requestJson(`/tasks/${id}`, { signal });
    const task = readTask(payload, "/tasks/:id");
    if (task.id !== id) {
      throw invalidResponse(`Запрошена задача ${id}, а получена ${task.id}.`);
    }
    return task;
  }

  async function getCategories(options) {
    return fetchCategories(readSignal(options));
  }

  // Задачи и категории не зависят друг от друга: оба запроса стартуют сразу.
  async function loadInitialData(filters = {}, options) {
    const signal = readSignal(options);
    const query = normalizeFilters(filters);
    const tasksPromise = fetchTasks(query, signal);
    const categoriesPromise = fetchCategories(signal);
    const [{ tasks, meta }, categories] = await Promise.all([
      tasksPromise,
      categoriesPromise,
    ]);
    return { tasks, categories, meta };
  }

  // Значения полей здесь не проверяются повторно: это делают форма и сервер.
  // Так ошибка VALIDATION_ERROR от сервера доходит до вызывающего кода.
  // id и completed в теле создания недопустимы: их назначает сервер.
  async function createTask(draft, options) {
    requireKnownFields(draft, DRAFT_FIELDS, "draft");
    const signal = readSignal(options);
    const payload = await client.requestJson("/tasks", {
      method: "POST",
      body: {
        title: draft.title,
        priority: draft.priority,
        categoryId: draft.categoryId,
      },
      signal,
    });
    return readTask(payload, "POST /tasks");
  }

  async function updateTask(id, changes, options) {
    requireTaskId(id);
    requireKnownFields(changes, CHANGE_FIELDS, "changes");
    if (Object.keys(changes).length === 0) {
      throw new TypeError("changes должен содержать хотя бы одно поле.");
    }
    const signal = readSignal(options);
    const payload = await client.requestJson(`/tasks/${id}`, {
      method: "PATCH",
      body: { ...changes },
      signal,
    });
    const task = readTask(payload, "PATCH /tasks/:id");
    if (task.id !== id) {
      throw invalidResponse(`Изменена задача ${id}, а получена ${task.id}.`);
    }
    return task;
  }

  async function setTaskCompleted(id, completed, options) {
    if (typeof completed !== "boolean") {
      throw new TypeError("completed должен быть boolean.");
    }
    return updateTask(id, { completed }, options);
  }

  // Успешное удаление — ответ 204, который клиент превращает в null.
  async function deleteTask(id, options) {
    requireTaskId(id);
    const signal = readSignal(options);
    const result = await client.requestJson(`/tasks/${id}`, {
      method: "DELETE",
      signal,
    });
    if (result !== null) {
      throw invalidResponse("Ответ DELETE /tasks/:id должен быть пустым (204).");
    }
    return null;
  }

  async function resetDemoData(options) {
    const signal = readSignal(options);
    const payload = await client.requestJson("/debug/reset", {
      method: "POST",
      signal,
    });
    const data = isPlainObject(payload) ? payload.data : null;
    if (!isPlainObject(data) || data.reset !== true || !Number.isSafeInteger(data.total) || data.total < 0) {
      throw invalidResponse("Ответ /debug/reset должен содержать { reset: true, total }.");
    }
    return { reset: data.reset, total: data.total };
  }

  return {
    getTasks,
    getTaskById,
    getCategories,
    loadInitialData,
    createTask,
    updateTask,
    setTaskCompleted,
    deleteTask,
    resetDemoData,
  };
}
