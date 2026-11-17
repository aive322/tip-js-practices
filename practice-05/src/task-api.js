import { ApiError } from "./api-client.js";

const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);
const ALLOWED_FILTERS = new Set(["completed", "priority", "categoryId", "q"]);

function invalidResponse(message) {
  return new ApiError(message, { kind: "invalid-response" });
}

function isPositiveSafeInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

function isTask(value) {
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

function isCategory(value) {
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

// client — объект, созданный createApiClient.
// Контракт результата:
// getTasks(filters) -> Promise<{ tasks, meta }>
// getTaskById(id) -> Promise<task>
// getCategories() -> Promise<category[]>
// loadInitialData(filters) -> Promise<{ tasks, categories, meta }>
export function createTaskApi(client) {
  if (!client || typeof client.requestJson !== "function") {
    throw new TypeError("client должен иметь метод requestJson.");
  }

  // Запрос списка задач по уже проверенному query.
  async function fetchTasks(query) {
    const payload = await client.requestJson("/tasks", { query });
    const { data, meta } = readCollection(payload, isTask, "/tasks");
    if (!isPlainObject(meta.filters)) {
      throw invalidResponse("Ответ /tasks должен содержать meta.filters.");
    }
    return { tasks: data, meta };
  }

  async function getTasks(filters = {}) {
    return fetchTasks(normalizeFilters(filters));
  }

  async function getTaskById(id) {
    if (!isPositiveSafeInteger(id)) {
      throw new TypeError("id задачи должен быть положительным целым числом.");
    }

    const payload = await client.requestJson(`/tasks/${id}`);
    if (!isPlainObject(payload) || !isTask(payload.data)) {
      throw invalidResponse("Ответ /tasks/:id должен содержать задачу верной формы.");
    }
    if (payload.data.id !== id) {
      throw invalidResponse(`Запрошена задача ${id}, а получена ${payload.data.id}.`);
    }
    return payload.data;
  }

  async function getCategories() {
    const payload = await client.requestJson("/categories");
    return readCollection(payload, isCategory, "/categories").data;
  }

  // Задачи и категории не зависят друг от друга, поэтому оба запроса
  // стартуют сразу, а ожидание общее — через Promise.all.
  async function loadInitialData(filters = {}) {
    const query = normalizeFilters(filters);
    const tasksPromise = fetchTasks(query);
    const categoriesPromise = getCategories();
    const [{ tasks, meta }, categories] = await Promise.all([
      tasksPromise,
      categoriesPromise,
    ]);
    return { tasks, categories, meta };
  }

  return { getTasks, getTaskById, getCategories, loadInitialData };
}
