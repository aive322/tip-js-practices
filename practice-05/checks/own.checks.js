// Собственные проверки ПР5 (вариант 3). Реальная сеть не используется.
import assert from "node:assert/strict";
import { ApiError, buildUrl, createApiClient } from "../src/api-client.js";
import { createTaskApi } from "../src/task-api.js";
import { variantFilters, variantNumber } from "../src/variant.js";

let passed = 0;
let failed = 0;

async function check(name, action) {
  try {
    await action();
    passed += 1;
    console.log(`OK: ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`FAIL: ${name}`);
    console.error(error.stack ?? error.message);
  }
}

function jsonResponse(payload, status = 200, headers = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
  });
}

function task(overrides = {}) {
  return { id: 4, title: "Задача", completed: false, priority: "high", categoryId: 2, ...overrides };
}

async function expectApiError(action, kind) {
  let caught;
  try {
    await action();
  } catch (error) {
    caught = error;
  }
  assert.ok(caught instanceof ApiError, "Ожидался экземпляр ApiError");
  assert.equal(caught.kind, kind);
  return caught;
}

await check("С1. фильтры варианта 3 превращаются в query только с priority=high", async () => {
  assert.equal(variantNumber, 3);
  assert.deepEqual(variantFilters, { priority: "high" });

  const calls = [];
  const api = createTaskApi({
    async requestJson(path, options) {
      calls.push({ path, options });
      return { data: [task()], meta: { total: 1, filters: { priority: "high" } } };
    },
  });
  await api.getTasks(variantFilters);
  // completed не задан — в query его нет (не "false" и не "undefined").
  assert.deepEqual(calls, [{ path: "/tasks", options: { query: { priority: "high" } } }]);
  assert.equal(
    buildUrl("http://127.0.0.1:5505/api", "/tasks", calls[0].options.query),
    "http://127.0.0.1:5505/api/tasks?priority=high",
  );
});

await check("С2. спецсимволы в q кодируются и не добавляют лишних параметров", () => {
  const url = new URL(buildUrl("http://localhost:5505/api", "/tasks", {
    q: "a&b=c#d?е",
    completed: false,
  }));
  assert.equal(url.hash, "");
  assert.deepEqual([...url.searchParams.keys()], ["q", "completed"]);
  assert.equal(url.searchParams.get("q"), "a&b=c#d?е");
  assert.equal(url.searchParams.get("completed"), "false");
});

await check("С3. HTTP 429 с JSON-ошибкой остаётся http и сохраняет code", async () => {
  const client = createApiClient({
    baseUrl: "https://example.test/api",
    fetchFn: async () => jsonResponse(
      { error: { code: "RATE_LIMITED", message: "Слишком много запросов." } },
      429,
      { "Retry-After": "5" },
    ),
  });
  const error = await expectApiError(() => client.requestJson("/tasks"), "http");
  assert.equal(error.status, 429);
  assert.equal(error.code, "RATE_LIMITED");
  assert.equal(error.details, null);
  assert.equal(error.message, "Слишком много запросов.");
});

await check("С4. HTTP 500 с JSON неверной формы сохраняет статус и не падает", async () => {
  const client = createApiClient({
    baseUrl: "https://example.test/api",
    fetchFn: async () => jsonResponse({ message: "нет поля error" }, 500),
  });
  const error = await expectApiError(() => client.requestJson("/tasks"), "http");
  assert.equal(error.status, 500);
  assert.equal(error.code, null);
  assert.match(error.message, /500/);
});

await check("С5. уже отменённый signal не запускает fetch", async () => {
  let fetchCalls = 0;
  const client = createApiClient({
    baseUrl: "https://example.test/api",
    fetchFn: async () => {
      fetchCalls += 1;
      return jsonResponse({ data: [] });
    },
  });
  const controller = new AbortController();
  controller.abort();
  await expectApiError(() => client.requestJson("/tasks", { signal: controller.signal }), "aborted");
  assert.equal(fetchCalls, 0);
});

await check("С6. граница схемы: название из 100 символов допустимо, из 101 — нет", async () => {
  const make = (title) => createTaskApi({
    async requestJson() {
      return { data: [task({ title })], meta: { total: 1, filters: {} } };
    },
  });
  const ok = await make("а".repeat(100)).getTasks();
  assert.equal(ok.tasks[0].title.length, 100);
  await expectApiError(() => make("а".repeat(101)).getTasks(), "invalid-response");
});

await check("С7. неверные фильтры в loadInitialData отклоняются до любых запросов", async () => {
  let calls = 0;
  const api = createTaskApi({
    async requestJson() {
      calls += 1;
      return {};
    },
  });
  await assert.rejects(() => api.loadInitialData({ priority: "urgent" }), TypeError);
  assert.equal(calls, 0);
});

console.log(`\nИтог собственных проверок: успешно ${passed}, ошибок ${failed}.`);
if (failed > 0) process.exitCode = 1;
