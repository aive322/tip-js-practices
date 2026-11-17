import { demoTasks, variantTasks, variantNumber } from "./data.js";
import {
  addTask,
  findTaskById,
  removeTask,
  setTaskCompleted,
  updateTask,
} from "./task-service.js";
import { getVisibleTasks } from "./task-selectors.js";
import { renderEmptyState, renderSummary, renderTaskList } from "./task-view.js";
import { validateTaskDraft } from "./form-validation.js";
import { loadTasks, removeSavedTasks, saveTasks } from "./task-storage.js";

const elements = {
  list: document.querySelector("#task-list"),
  filters: document.querySelector("#task-filters"),
  summary: document.querySelector("#task-summary"),
  empty: document.querySelector("#empty-message"),
  message: document.querySelector("#operation-message"),
  datasetLabel: document.querySelector("#dataset-label"),
  storageStatus: document.querySelector("#storage-status"),
  form: document.querySelector("#task-form"),
  formHeading: document.querySelector("#form-heading"),
  formMode: document.querySelector("#form-mode"),
  formMessage: document.querySelector("#form-message"),
  idInput: document.querySelector("#task-id"),
  titleInput: document.querySelector("#task-title"),
  priorityInput: document.querySelector("#task-priority"),
  submitButton: document.querySelector("#form-submit"),
  cancelButton: document.querySelector("#cancel-edit"),
  resetButton: document.querySelector("#reset-data"),
};

const params = new URLSearchParams(window.location.search);
const isVariant = params.get("dataset") === "variant";
const isCheckRun = params.get("mode") === "check";
const initialTasks = isVariant ? variantTasks : demoTasks;
const datasetName = isVariant ? "variant" : "demo";
const storageKey = isCheckRun
  ? `tip-js-practice-04:checks:${datasetName}`
  : `tip-js-practice-04:${datasetName}`;

// Готовая граница запуска: даже незавершённый или ошибочный модуль хранилища
// не должен оставлять страницу без диагностического сообщения.
let loaded;
try {
  loaded = loadTasks(window.localStorage, storageKey, initialTasks);
} catch (error) {
  loaded = {
    ok: false,
    source: "fallback",
    tasks: initialTasks.map((task) => ({ ...task })),
    error: `Хранилище не инициализировано: ${error.message}`,
  };
  console.error(error);
}
let currentTasks = loaded.tasks;
let currentFilter = "all";
let editingId = null;

elements.datasetLabel.textContent = isVariant
  ? `Индивидуальный вариант: ${variantNumber ?? "не указан"}`
  : "Общий контрольный набор";

if (loaded.source === "storage") {
  elements.storageStatus.textContent = "Данные восстановлены из localStorage.";
} else if (loaded.ok) {
  elements.storageStatus.textContent = "Используется исходный набор; сохранённых данных пока нет.";
} else {
  elements.storageStatus.textContent = loaded.error;
  elements.storageStatus.classList.add("is-warning");
}

const VALID_FILTERS = ["all", "pending", "completed"];

// Перерисовывает экран: показывает задачи под выбранный фильтр, счётчики, надпись «задач нет»
// и подсвечивает кнопку активного фильтра.
// Отрисовка из ПР3: полный массив + фильтр -> видимая выборка -> DOM.
// localStorage здесь не читается и не записывается: сохранение выполняют
// только обработчики успешных операций.
function renderApp() {
  const visibleTasks = getVisibleTasks(currentTasks, currentFilter);

  renderTaskList(elements.list, visibleTasks);
  renderSummary(elements.summary, currentTasks, visibleTasks.length);
  renderEmptyState(elements.empty, currentTasks.length, visibleTasks.length);

  for (const button of elements.filters.querySelectorAll("button[data-filter]")) {
    const isActive = button.dataset.filter === currentFilter;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  }
}

// Убирает ошибку у одного поля формы: красную отметку и текст ошибки под полем.
function clearFieldError(name) {
  const input = elements.form.elements.namedItem(name);
  const message = elements.form.querySelector(`[data-error-for="${name}"]`);
  if (input instanceof HTMLInputElement || input instanceof HTMLSelectElement) {
    input.setCustomValidity("");
    input.removeAttribute("aria-invalid");
  }
  if (message) message.textContent = "";
}

// Убирает ошибки у всех трёх полей формы (id, title, priority) и общее сообщение формы.
function clearFormErrors() {
  for (const name of ["id", "title", "priority"]) clearFieldError(name);
  elements.formMessage.textContent = "";
}

// Показывает ошибки проверки формы: стирает старые, у каждого неверного поля ставит
// красную отметку и пишет текст ошибки под ним.
function showFormErrors(errors) {
  clearFormErrors();
  for (const [name, text] of Object.entries(errors)) {
    const input = elements.form.elements.namedItem(name);
    const message = elements.form.querySelector(`[data-error-for="${name}"]`);
    if (input instanceof HTMLInputElement || input instanceof HTMLSelectElement) {
      input.setCustomValidity(text);
      input.setAttribute("aria-invalid", "true");
    }
    if (message) message.textContent = text;
  }
  elements.form.reportValidity();
}

// Переключает форму между двумя режимами. Без id — «Добавить»: поля пустые, id можно вводить.
// С id — «Редактировать»: поля заполнены данными задачи, id заблокирован.
// Одна форма, два режима: editingId === null — создание, иначе — редактирование.
// Режим живёт только в памяти страницы и в localStorage не попадает.
function setFormMode(id = null) {
  if (id === null) {
    editingId = null;
    elements.form.reset();
    clearFormErrors();
    elements.idInput.disabled = false;
    elements.formHeading.textContent = "Добавление задачи";
    elements.formMode.textContent = "Режим создания новой задачи.";
    elements.submitButton.textContent = "Добавить задачу";
    elements.cancelButton.hidden = true;
    elements.idInput.focus();
    return;
  }

  // Берём актуальную запись из текущего массива, а не из текста карточки.
  const task = findTaskById(currentTasks, id);
  if (task === undefined) {
    // Режим не меняется: остаётся то, что было до клика.
    elements.message.textContent = `Задача с id ${id} не найдена`;
    return;
  }

  editingId = id;
  clearFormErrors();
  // Значение id записываем до блокировки поля. Заблокированное поле
  // не попадёт в FormData, поэтому при отправке id берётся из editingId.
  elements.idInput.value = String(task.id);
  elements.idInput.disabled = true;
  elements.titleInput.value = task.title;
  elements.priorityInput.value = task.priority;
  elements.formHeading.textContent = "Редактирование задачи";
  elements.formMode.textContent = `Изменяется задача с id ${task.id}. Идентификатор и статус не меняются.`;
  elements.submitButton.textContent = "Сохранить изменения";
  elements.cancelButton.hidden = false;
  elements.titleInput.focus();
}

// Сохраняет текущий список задач в localStorage, показывает статус сохранения (или ошибку)
// и перерисовывает экран. Вызывается после каждого удачного изменения.
function persistCurrentTasks(successMessage) {
  const saved = saveTasks(window.localStorage, storageKey, currentTasks);
  elements.storageStatus.classList.toggle("is-warning", !saved.ok);
  elements.storageStatus.textContent = saved.ok
    ? "Изменения сохранены в localStorage."
    : saved.error;
  elements.message.textContent = saved.ok ? successMessage : `${successMessage} ${saved.error}`;
  renderApp();
  return saved;
}

// Возвращает курсор на кнопку, которую только что нажали: после перерисовки страница «забывает» фокус.
// Готовая вспомогательная функция из логики ПР3. После полной перерисовки
// возвращает фокус на действие той же задачи либо на активный фильтр.
function restoreTaskFocus(id, action) {
  const actionButton = elements.list.querySelector(
    `[data-task-id="${id}"] button[data-action="${action}"]`,
  );
  const filterButton = elements.filters.querySelector(`[data-filter="${currentFilter}"]`);
  (actionButton ?? filterButton)?.focus();
}

// Отправка формы: проверяет введённые данные, добавляет или изменяет задачу
// и сохраняет обновлённый список в localStorage.
function handleFormSubmit(event) {
  // Отменяем стандартную отправку: страница не перезагружается, данные остаются у нас.
  event.preventDefault();

  // FormData отдаёт строки. Заблокированное поле id сюда не попадает (null),
  // но в режиме редактирования validateTaskDraft берёт id из editingId.
  const formData = new FormData(elements.form);
  const draft = {
    id: formData.get("id"),
    title: formData.get("title"),
    priority: formData.get("priority"),
  };

  const checked = validateTaskDraft(draft, currentTasks, editingId);
  if (!checked.ok) {
    // Ошибка: данные и хранилище не затрагиваются. Прежнее сообщение об успехе
    // («Задача … добавлена») снимаем, чтобы оно не выглядело итогом этой попытки.
    elements.message.textContent = "";
    showFormErrors(checked.errors);
    return;
  }

  const { id, title, priority } = checked.value;
  const isEditing = editingId !== null;

  // Валидация формы не заменяет защиту сервиса: операция всё равно проверяется им.
  const result = isEditing
    ? updateTask(currentTasks, id, title, priority)
    : addTask(currentTasks, id, title, priority);

  if (!result.ok) {
    elements.formMessage.textContent = result.error;
    return;
  }

  currentTasks = result.tasks;
  setFormMode(null);
  persistCurrentTasks(isEditing ? `Задача ${id} изменена.` : `Задача ${id} добавлена.`);
}

// Клики по списку задач (один обработчик на весь список): находит нажатую кнопку и id задачи,
// затем открывает задачу на редактирование, переключает статус или удаляет её.
// Делегирование из ПР3: один обработчик на списке, три действия.
function handleTaskListClick(event) {
  if (!(event.target instanceof Element)) return;

  // Клик мог прийти по вложенному span.action-label, поэтому ищем ближайшую кнопку.
  const button = event.target.closest("button[data-action]");
  if (button === null || !elements.list.contains(button)) return;

  const action = button.dataset.action;
  if (action !== "toggle" && action !== "edit" && action !== "delete") return;

  const card = button.closest("li[data-task-id]");
  if (card === null || !elements.list.contains(card)) return;

  // dataset хранит строку. Number("4abc") даёт NaN, parseInt("4abc") дал бы 4.
  const id = Number(card.dataset.taskId);
  if (!Number.isSafeInteger(id) || id <= 0) {
    elements.message.textContent = "Некорректный идентификатор задачи";
    return;
  }

  // edit только переводит форму в режим редактирования: данные и storage не меняются.
  if (action === "edit") {
    setFormMode(id);
    return;
  }

  let result;
  if (action === "toggle") {
    const task = findTaskById(currentTasks, id);
    if (task === undefined) {
      elements.message.textContent = `Задача с id ${id} не найдена`;
      return;
    }
    result = setTaskCompleted(currentTasks, id, !task.completed);
  } else {
    result = removeTask(currentTasks, id);
  }

  if (!result.ok) {
    elements.message.textContent = result.error;
    return;
  }

  currentTasks = result.tasks;

  // Если удалили задачу, которая сейчас редактируется, форма возвращается к созданию.
  if (action === "delete" && editingId === id) {
    setFormMode(null);
  }

  persistCurrentTasks(action === "toggle" ? `Статус задачи ${id} изменён.` : `Задача ${id} удалена.`);
  restoreTaskFocus(id, action);
}

// Клики по кнопкам «Все / В работе / Выполненные»: запоминает выбранный фильтр и перерисовывает экран.
// Фильтр в localStorage не сохраняется — это способ показа, а не данные.
function handleFilterClick(event) {
  if (!(event.target instanceof Element)) return;

  const button = event.target.closest("button[data-filter]");
  if (button === null || !elements.filters.contains(button)) return;

  const filter = button.dataset.filter;
  if (!VALID_FILTERS.includes(filter)) return;

  // Фильтр — режим показа, а не данные: в localStorage он не записывается.
  currentFilter = filter;
  elements.message.textContent = "";
  renderApp();
}

// Кнопка сброса: удаляет из localStorage только ключ этого набора, возвращает исходные задачи
// и фильтр «Все». Исходный набор обратно в хранилище не записывается.
function handleResetClick() {
  // Удаляется только ключ текущего набора; localStorage.clear() не используется.
  const removed = removeSavedTasks(window.localStorage, storageKey);

  currentTasks = initialTasks.map((task) => ({ ...task }));
  currentFilter = "all";
  setFormMode(null);
  elements.message.textContent = "";

  // Исходный набор НЕ записывается обратно: после сброса ключа быть не должно.
  elements.storageStatus.classList.toggle("is-warning", !removed.ok);
  elements.storageStatus.textContent = removed.ok
    ? "Сохранённые данные удалены; используется исходный набор."
    : removed.error;

  renderApp();
}

elements.form.addEventListener("submit", handleFormSubmit);
elements.form.addEventListener("input", (event) => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) {
    clearFieldError(event.target.name);
  }
});
elements.list.addEventListener("click", handleTaskListClick);
elements.filters.addEventListener("click", handleFilterClick);
elements.cancelButton.addEventListener("click", () => setFormMode());
elements.resetButton.addEventListener("click", handleResetClick);

try {
  setFormMode();
  renderApp();
} catch (error) {
  elements.message.textContent = `Ошибка запуска: ${error.message}`;
  console.error(error);
}
