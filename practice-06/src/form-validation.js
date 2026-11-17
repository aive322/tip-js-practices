const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);
const MAX_TITLE_LENGTH = 100;

// Значение select приходит строкой ("2"), поэтому id приводится к числу явно.
// Пустая строка и "0" не считаются идентификатором.
function parseCategoryId(raw) {
  if (typeof raw === "number") return Number.isSafeInteger(raw) && raw > 0 ? raw : null;
  if (typeof raw === "string" && /^[1-9]\d*$/.test(raw.trim())) {
    const value = Number(raw.trim());
    return Number.isSafeInteger(value) ? value : null;
  }
  return null;
}

// Возвращает { valid, value, errors }.
// value содержит нормализованные title, priority и числовой categoryId.
// Функция не читает DOM и не изменяет переданные объекты.
export function validateTaskDraft(draft, categories) {
  const source = draft !== null && typeof draft === "object" ? draft : {};
  const known = Array.isArray(categories) ? categories : [];
  const errors = {};

  let title = "";
  if (typeof source.title !== "string") {
    errors.title = "Введите название задачи.";
  } else {
    title = source.title.trim();
    if (title.length < 1) {
      errors.title = "Введите название задачи.";
    } else if (title.length > MAX_TITLE_LENGTH) {
      errors.title = `Название не должно быть длиннее ${MAX_TITLE_LENGTH} символов.`;
    }
  }

  if (!ALLOWED_PRIORITIES.has(source.priority)) {
    errors.priority = "Выберите приоритет: низкий, средний или высокий.";
  }

  const categoryId = parseCategoryId(source.categoryId);
  if (categoryId === null) {
    errors.categoryId = "Выберите категорию.";
  } else if (!known.some((category) => category.id === categoryId)) {
    errors.categoryId = "Выбранной категории нет в списке. Обновите страницу.";
  }

  const valid = Object.keys(errors).length === 0;
  return {
    valid,
    value: valid ? { title, priority: source.priority, categoryId } : null,
    errors,
  };
}
