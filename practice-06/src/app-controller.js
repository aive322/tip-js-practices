import { ApiError } from "./api-client.js";
import { validateTaskDraft } from "./form-validation.js";

export function messageForError(error) {
  if (!(error instanceof ApiError)) return "Не удалось выполнить операцию.";
  if (error.kind === "timeout") return "Сервер не ответил вовремя. Попробуйте ещё раз.";
  if (error.kind === "network") return "Нет соединения с учебным API. Проверьте, запущен ли npm start.";
  if (error.kind === "invalid-response") return "Сервер вернул ответ неожиданного формата.";
  if (error.kind === "http" && error.status === 404) return "Запись уже отсутствует на сервере. Обновите список.";
  if (error.kind === "http") return error.message || `Сервер вернул ошибку ${error.status}.`;
  return "Не удалось выполнить операцию.";
}

const API_METHODS = [
  "loadInitialData",
  "getTasks",
  "createTask",
  "updateTask",
  "setTaskCompleted",
  "deleteTask",
  "resetDemoData",
];
const VIEW_METHODS = [
  "setListState",
  "setTasks",
  "setCategories",
  "setTotal",
  "setFormTask",
  "showFormErrors",
  "setMutationPending",
  "notify",
];
const FORM_FIELDS = ["title", "priority", "categoryId"];

function requireMethods(target, names, label) {
  if (!target || typeof target !== "object") {
    throw new TypeError(`${label} должен быть объектом.`);
  }
  for (const name of names) {
    if (typeof target[name] !== "function") {
      throw new TypeError(`${label}.${name} должен быть функцией.`);
    }
  }
}

function isAborted(error) {
  return error instanceof ApiError && error.kind === "aborted";
}

// view — адаптер из dom-app.js. Контроллер не должен обращаться к document.
// Обязательные методы результата:
// start, applyFilters, refresh, submit, beginEdit, cancelEdit,
// toggleTask, deleteTask, resetData и destroy.
export function createAppController({ api, view, validateDraft = validateTaskDraft } = {}) {
  requireMethods(api, API_METHODS, "api");
  requireMethods(view, VIEW_METHODS, "view");
  if (typeof validateDraft !== "function") {
    throw new TypeError("validateDraft должен быть функцией.");
  }

  // Снимок последнего успешного ответа сервера. Источник данных — API.
  let tasks = [];
  let categories = [];
  let categoriesLoaded = false;
  let filters = {};
  let editingId = null;

  let activeLoad = null; // AbortController текущей загрузки
  let loadSequence = 0;  // номер последней начатой загрузки
  let mutationPending = false;
  let destroyed = false;

  // Загружает задачи по текущим фильтрам. Пока справочник категорий не получен,
  // выполняется начальная загрузка (задачи и категории параллельно), затем — только задачи.
  async function loadCurrentTasks() {
    activeLoad?.abort();
    const controller = new AbortController();
    activeLoad = controller;
    loadSequence += 1;
    const sequence = loadSequence;
    const isCurrent = () => sequence === loadSequence && !destroyed;

    view.setListState("loading");
    try {
      const options = { signal: controller.signal };
      const query = { ...filters };
      const result = categoriesLoaded
        ? await api.getTasks(query, options)
        : await api.loadInitialData(query, options);

      // Устаревший ответ (его запрос уже заменён новым) интерфейс не меняет.
      if (!isCurrent()) return;

      tasks = result.tasks;
      if (!categoriesLoaded) {
        categories = result.categories;
        categoriesLoaded = true;
        view.setCategories(categories);
      }
      view.setTasks(tasks, categories);
      view.setTotal(tasks.length);
      view.setListState(tasks.length === 0 ? "empty" : "ready");
    } catch (error) {
      if (!isCurrent() || isAborted(error)) return;
      view.setListState("error", messageForError(error));
    } finally {
      if (activeLoad === controller) activeLoad = null;
    }
  }

  // Общая схема изменяющей операции: блокировка, запрос, сообщение,
  // повторный GET с текущими фильтрами, разблокировка в finally.
  async function runMutation(operation) {
    if (mutationPending) return false;
    mutationPending = true;
    view.setMutationPending(true);
    try {
      const message = await operation();
      view.notify(message, "success");
      await loadCurrentTasks();
      return true;
    } catch (error) {
      view.notify(messageForError(error), "error");
      showServerFieldErrors(error);
      return false;
    } finally {
      mutationPending = false;
      view.setMutationPending(false);
    }
  }

  // Серверная проверка формы (400 VALIDATION_ERROR) показывается у полей.
  function showServerFieldErrors(error) {
    if (!(error instanceof ApiError) || error.kind !== "http" || error.status !== 400) return;
    if (error.code !== "VALIDATION_ERROR" || !error.details || typeof error.details !== "object") return;
    const fieldErrors = {};
    for (const name of FORM_FIELDS) {
      if (typeof error.details[name] === "string") fieldErrors[name] = error.details[name];
    }
    if (Object.keys(fieldErrors).length > 0) view.showFormErrors(fieldErrors);
  }

  function leaveEditMode() {
    editingId = null;
    view.setFormTask(null);
    view.showFormErrors({});
  }

  function findTask(id) {
    return tasks.find((task) => task.id === id) ?? null;
  }

  function start(initialFilters = {}) {
    filters = { ...initialFilters };
    return loadCurrentTasks();
  }

  function applyFilters(nextFilters = {}) {
    filters = { ...nextFilters };
    return loadCurrentTasks();
  }

  function refresh() {
    return loadCurrentTasks();
  }

  async function submit(draft) {
    if (mutationPending) return;

    const result = validateDraft(draft, categories);
    view.showFormErrors(result.errors);
    if (!result.valid) {
      view.notify("Исправьте ошибки в форме.", "error");
      return;
    }

    const id = editingId;
    await runMutation(async () => {
      if (id === null) {
        await api.createTask(result.value);
      } else {
        await api.updateTask(id, result.value);
      }
      leaveEditMode();
      return id === null ? "Задача добавлена." : "Изменения сохранены.";
    });
  }

  function beginEdit(id) {
    const task = findTask(id);
    if (!task) {
      view.notify("Задачи нет в текущем списке. Обновите список.", "error");
      return;
    }
    editingId = id;
    view.showFormErrors({});
    view.setFormTask(task);
  }

  function cancelEdit() {
    leaveEditMode();
  }

  async function toggleTask(id) {
    const task = findTask(id);
    if (!task) {
      view.notify("Задачи нет в текущем списке. Обновите список.", "error");
      return;
    }
    // Новое значение вычисляется до запроса, по снимку на момент нажатия.
    const nextCompleted = !task.completed;
    await runMutation(async () => {
      await api.setTaskCompleted(id, nextCompleted);
      return nextCompleted ? "Задача отмечена выполненной." : "Задача возвращена в работу.";
    });
  }

  async function deleteTask(id) {
    await runMutation(async () => {
      await api.deleteTask(id);
      if (editingId === id) leaveEditMode();
      return "Задача удалена.";
    });
  }

  async function resetData() {
    await runMutation(async () => {
      await api.resetDemoData();
      leaveEditMode();
      return "Учебные данные восстановлены.";
    });
  }

  function destroy() {
    destroyed = true;
    activeLoad?.abort();
    activeLoad = null;
  }

  return {
    start,
    applyFilters,
    refresh,
    submit,
    beginEdit,
    cancelEdit,
    toggleTask,
    deleteTask,
    resetData,
    destroy,
  };
}
