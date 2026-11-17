export class ApiError extends Error {
  constructor(message, {
    kind,
    status = null,
    code = null,
    details = null,
    url = null,
    cause,
  } = {}) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
    this.code = code;
    this.details = details;
    this.url = url;
  }
}

const ALLOWED_PROTOCOLS = new Set(["http:", "https:"]);
const ALLOWED_METHODS = new Set(["GET", "POST", "PATCH", "DELETE"]);

function isPlainObject(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function isPositiveSafeInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

// Проверяет baseUrl и возвращает разобранный URL.
// Допускаются только абсолютные http/https-адреса без query и hash.
function parseBaseUrl(baseUrl) {
  if (typeof baseUrl !== "string" || baseUrl.trim() === "") {
    throw new TypeError("baseUrl должен быть непустой строкой.");
  }

  let url;
  try {
    url = new URL(baseUrl.trim());
  } catch (cause) {
    throw new TypeError("baseUrl должен быть абсолютным URL.", { cause });
  }

  if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
    throw new TypeError("baseUrl должен использовать протокол http или https.");
  }
  if (url.search !== "" || url.hash !== "" || baseUrl.includes("?") || baseUrl.includes("#")) {
    throw new TypeError("baseUrl не должен содержать query или hash.");
  }
  return url;
}

// Проверяет относительный путь: без схемы, без "//", без query/hash и без ".." .
function normalizePath(path) {
  if (typeof path !== "string" || path.trim() === "") {
    throw new TypeError("path должен быть непустой строкой.");
  }

  const trimmed = path.trim();
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) || trimmed.startsWith("//")) {
    throw new TypeError("path должен быть относительным путём, а не полным адресом.");
  }
  if (trimmed.includes("?") || trimmed.includes("#")) {
    throw new TypeError("Параметры запроса передаются через query, а не через path.");
  }
  if (trimmed.split("/").some((segment) => segment === ".." || segment === ".")) {
    throw new TypeError("path не должен содержать сегменты . и ..");
  }
  return trimmed.replace(/^\/+/, "");
}

// Создаёт URL относительно baseUrl и добавляет непустые параметры query.
// Значения кодируются средствами URL и URLSearchParams, а не вручную.
export function buildUrl(baseUrl, path, query = {}) {
  const url = parseBaseUrl(baseUrl);
  const relativePath = normalizePath(path);

  if (!isPlainObject(query)) {
    throw new TypeError("query должен быть обычным объектом.");
  }

  const basePath = url.pathname.replace(/\/+$/, "");
  url.pathname = `${basePath}/${relativePath}`;

  for (const [key, value] of Object.entries(query)) {
    // Пропускаем только "нет значения". false и 0 — полноценные значения.
    if (value === undefined || value === null || value === "") continue;

    const valid = typeof value === "string"
      || typeof value === "boolean"
      || (typeof value === "number" && Number.isFinite(value));
    if (!valid) {
      throw new TypeError(`Параметр query «${key}» должен быть строкой, числом или boolean.`);
    }
    url.searchParams.append(key, String(value));
  }

  return url.toString();
}

// Склеивает таймаут и внешний signal в один AbortSignal для fetch.
// Флаги нужны, чтобы после отказа fetch отличить тайм-аут от явной отмены.
function createRequestSignal(externalSignal, timeoutMs) {
  const controller = new AbortController();
  const state = { timedOut: false };

  const timer = setTimeout(() => {
    if (controller.signal.aborted) return;
    state.timedOut = true;
    controller.abort(new DOMException(
      `Превышено время ожидания ${timeoutMs} мс.`,
      "TimeoutError",
    ));
  }, timeoutMs);

  const onExternalAbort = () => controller.abort(externalSignal.reason);
  if (externalSignal) {
    externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }

  return {
    signal: controller.signal,
    state,
    cleanup() {
      clearTimeout(timer);
      externalSignal?.removeEventListener("abort", onExternalAbort);
    },
  };
}

// Определяет вид ошибки, возникшей до получения ответа или при чтении тела.
function toTransportError(cause, { state, externalSignal }, url, timeoutMs) {
  if (state.timedOut) {
    return new ApiError(`Превышено время ожидания ответа (${timeoutMs} мс).`, {
      kind: "timeout",
      url,
      cause,
    });
  }
  if (externalSignal?.aborted) {
    return new ApiError("Запрос отменён вызывающим кодом.", {
      kind: "aborted",
      url,
      cause,
    });
  }
  return new ApiError("Сетевая ошибка: не удалось получить ответ сервера.", {
    kind: "network",
    url,
    cause,
  });
}

function isJsonContentType(contentType) {
  if (typeof contentType !== "string") return false;
  const mediaType = contentType.split(";")[0].trim().toLowerCase();
  return mediaType === "application/json" || mediaType.endsWith("+json");
}

// Формирует ApiError для ответа с неуспешным статусом.
// Если тело содержит JSON-ошибку по контракту { error: {...} }, берём из неё поля;
// статус HTTP сохраняется в любом случае.
async function readHttpError(response, url, readText) {
  let apiError = null;
  if (isJsonContentType(response.headers.get("content-type"))) {
    try {
      const payload = JSON.parse(await readText());
      if (isPlainObject(payload) && isPlainObject(payload.error)) {
        apiError = payload.error;
      }
    } catch {
      // Тело ошибки не удалось прочитать или разобрать: останется сообщение по статусу.
    }
  }

  const statusText = response.statusText ? ` ${response.statusText}` : "";
  const fallback = `Сервер вернул HTTP ${response.status}${statusText}.`;
  const message = typeof apiError?.message === "string" && apiError.message.trim() !== ""
    ? apiError.message
    : fallback;

  return new ApiError(message, {
    kind: "http",
    status: response.status,
    code: typeof apiError?.code === "string" ? apiError.code : null,
    details: apiError?.details ?? null,
    url,
  });
}

// fetchFn передаётся явно, чтобы модуль можно было проверить без реальной сети.
// Возвращаемый объект: { requestJson(path, { method, query, body, signal, timeoutMs } = {}) }.
export function createApiClient({
  baseUrl,
  fetchFn = globalThis.fetch,
  timeoutMs = 3000,
} = {}) {
  parseBaseUrl(baseUrl);
  if (typeof fetchFn !== "function") {
    throw new TypeError("fetchFn должен быть функцией.");
  }
  if (!isPositiveSafeInteger(timeoutMs)) {
    throw new TypeError("timeoutMs должен быть положительным целым числом.");
  }

  async function requestJson(path, {
    method = "GET",
    query = {},
    body,
    signal,
    timeoutMs: requestTimeoutMs = timeoutMs,
  } = {}) {
    const httpMethod = typeof method === "string" ? method.toUpperCase() : "";
    if (!ALLOWED_METHODS.has(httpMethod)) {
      throw new TypeError("Метод должен быть GET, POST, PATCH или DELETE.");
    }
    if (httpMethod === "GET" && body !== undefined) {
      throw new TypeError("У GET-запроса не может быть тела.");
    }
    if (signal !== undefined && !(signal instanceof AbortSignal)) {
      throw new TypeError("signal должен быть экземпляром AbortSignal.");
    }
    if (!isPositiveSafeInteger(requestTimeoutMs)) {
      throw new TypeError("timeoutMs должен быть положительным целым числом.");
    }

    const url = buildUrl(baseUrl, path, query);

    // Заголовки и тело: Content-Type добавляется только вместе с JSON-телом.
    const headers = { Accept: "application/json" };
    let serializedBody;
    if (body !== undefined) {
      try {
        serializedBody = JSON.stringify(body);
      } catch (cause) {
        throw new TypeError("body нельзя преобразовать в JSON.", { cause });
      }
      if (serializedBody === undefined) {
        throw new TypeError("body нельзя преобразовать в JSON.");
      }
      headers["Content-Type"] = "application/json";
    }

    // Уже отменённый signal: запрос даже не начинаем.
    if (signal?.aborted) {
      throw new ApiError("Запрос отменён вызывающим кодом.", {
        kind: "aborted",
        url,
        cause: signal.reason,
      });
    }

    let response;
    const request = createRequestSignal(signal, requestTimeoutMs);
    const toError = (cause) => toTransportError(
      cause,
      { state: request.state, externalSignal: signal },
      url,
      requestTimeoutMs,
    );
    const readText = async () => {
      try {
        return await response.text();
      } catch (cause) {
        throw toError(cause);
      }
    };

    try {
      // Отдельный try только вокруг fetch: ошибки обработки ответа ниже
      // не должны превращаться в «сетевые».
      try {
        const options = { method: httpMethod, headers, signal: request.signal };
        if (serializedBody !== undefined) options.body = serializedBody;
        response = await fetchFn(url, options);
      } catch (cause) {
        throw toError(cause);
      }

      if (!(response instanceof Response)) {
        throw new ApiError("fetchFn вернул не Response.", {
          kind: "invalid-response",
          url,
        });
      }

      if (!response.ok) {
        throw await readHttpError(response, url, readText);
      }

      if (response.status === 204) return null;

      const contentType = response.headers.get("content-type");
      if (!isJsonContentType(contentType)) {
        throw new ApiError(
          `Ожидался JSON, но получен Content-Type: ${contentType ?? "не указан"}.`,
          { kind: "invalid-response", status: response.status, url },
        );
      }

      const text = await readText();
      try {
        return JSON.parse(text);
      } catch (cause) {
        throw new ApiError("Сервер вернул повреждённый JSON.", {
          kind: "invalid-response",
          status: response.status,
          url,
          cause,
        });
      }
    } finally {
      request.cleanup();
    }
  }

  return { requestJson };
}
