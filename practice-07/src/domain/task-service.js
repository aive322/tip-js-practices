// Чистые функции: без React, DOM, сети, случайных значений и изменения аргументов.
// Точные контракты и допустимые входы приведены в методичке.

const PRIORITIES = new Set(['low', 'medium', 'high']);
const MAX_TITLE_LENGTH = 100;

// Значение select приходит строкой. Принимаем только запись целого положительного числа:
// parseInt('2x') дал бы 2, а здесь такая строка отклоняется.
function parseCategoryId(raw) {
  if (typeof raw === 'number') return Number.isSafeInteger(raw) && raw > 0 ? raw : null;
  if (typeof raw === 'string' && /^[1-9]\d*$/.test(raw.trim())) {
    const value = Number(raw.trim());
    return Number.isSafeInteger(value) ? value : null;
  }
  return null;
}

export function validateTaskDraft(draft, categories) {
  const source = draft !== null && typeof draft === 'object' ? draft : {};
  const known = Array.isArray(categories) ? categories : [];
  const errors = {};

  let title = '';
  if (typeof source.title !== 'string') {
    errors.title = 'Введите название задачи.';
  } else {
    title = source.title.trim();
    if (title.length < 1) {
      errors.title = 'Введите название задачи.';
    } else if (title.length > MAX_TITLE_LENGTH) {
      errors.title = `Название не должно быть длиннее ${MAX_TITLE_LENGTH} символов.`;
    }
  }

  if (!PRIORITIES.has(source.priority)) {
    errors.priority = 'Выберите приоритет: низкий, средний или высокий.';
  }

  const categoryId = parseCategoryId(source.categoryId);
  if (categoryId === null) {
    errors.categoryId = 'Выберите категорию.';
  } else if (!known.some(category => category.id === categoryId)) {
    errors.categoryId = 'Такой категории нет в справочнике.';
  }

  const valid = Object.keys(errors).length === 0;
  return {
    valid,
    value: valid ? { title, priority: source.priority, categoryId } : null,
    errors,
  };
}

// Пустая строка отключает фильтр. Все непустые условия объединяются через И.
// Для статуса используется явное сравнение со строками: Boolean('false') === true.
export function selectTasks(tasks, filters) {
  const needle = String(filters.q ?? '').trim().toLocaleLowerCase('ru-RU');
  const { completed = '', priority = '' } = filters;
  const categoryId = String(filters.categoryId ?? '');

  return tasks.filter(task => {
    if (completed === 'true' && !task.completed) return false;
    if (completed === 'false' && task.completed) return false;
    if (priority !== '' && task.priority !== priority) return false;
    if (categoryId !== '' && String(task.categoryId) !== categoryId) return false;
    return needle === '' || task.title.toLocaleLowerCase('ru-RU').includes(needle);
  });
}

// Статистика считается по всему набору, а не по видимой выборке.
export function getTaskStats(tasks) {
  const completed = tasks.filter(task => task.completed).length;
  return { total: tasks.length, completed, active: tasks.length - completed };
}

// Следующий учебный id: максимум по ПОЛНОМУ массиву плюс 1, для пустого — 1.
export function getNextTaskId(tasks) {
  return tasks.reduce((max, task) => Math.max(max, task.id), 0) + 1;
}

// value уже проверен validateTaskDraft. Здесь проверяется только id.
export function addTask(tasks, value, id) {
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new RangeError('id должен быть положительным целым числом.');
  }
  if (tasks.some(task => task.id === id)) {
    throw new RangeError(`Задача с id ${id} уже существует.`);
  }
  const task = {
    id,
    title: value.title,
    completed: false,
    priority: value.priority,
    categoryId: value.categoryId,
  };
  return [...tasks, task];
}

// Меняются только title, priority и categoryId; id и completed сохраняются.
// Для неизвестного id возвращается тот же массив.
export function updateTask(tasks, id, value) {
  if (!tasks.some(task => task.id === id)) return tasks;
  return tasks.map(task => (task.id === id
    ? { ...task, title: value.title, priority: value.priority, categoryId: value.categoryId }
    : task));
}

export function toggleTask(tasks, id) {
  if (!tasks.some(task => task.id === id)) return tasks;
  return tasks.map(task => (task.id === id ? { ...task, completed: !task.completed } : task));
}

export function removeTask(tasks, id) {
  if (!tasks.some(task => task.id === id)) return tasks;
  return tasks.filter(task => task.id !== id);
}
