// Собственные проверки ПР7 (дополняют checks/domain.test.js, не заменяют его).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addTask,
  getNextTaskId,
  getTaskStats,
  removeTask,
  selectTasks,
  toggleTask,
  updateTask,
  validateTaskDraft,
} from '../src/domain/task-service.js';
import { categories, tasks } from '../src/data.js';

const emptyFilters = { q: '', completed: '', priority: '', categoryId: '' };

test('getNextTaskId: максимум полного массива плюс 1, для пустого — 1', () => {
  assert.equal(getNextTaskId(tasks), 35);
  assert.equal(getNextTaskId([]), 1);
  // Длина массива (12) и максимум видимой выборки (28) дали бы неверный результат.
  assert.notEqual(getNextTaskId(tasks), tasks.length + 1);
});

test('validateTaskDraft: null и пустой объект дают ошибки всех трёх полей', () => {
  for (const draft of [null, undefined, {}]) {
    const result = validateTaskDraft(draft, categories);
    assert.equal(result.valid, false);
    assert.equal(result.value, null);
    assert.deepEqual(Object.keys(result.errors).sort(), ['categoryId', 'priority', 'title']);
  }
});

test('validateTaskDraft: категория "2x", "0", "-1", "1.5" и "" отклоняются', () => {
  for (const categoryId of ['2x', '0', '-1', '1.5', '', ' ', '99']) {
    const result = validateTaskDraft({ title: 'Задача', priority: 'low', categoryId }, categories);
    assert.equal(result.valid, false, `категория ${JSON.stringify(categoryId)} должна быть отклонена`);
    assert.ok(result.errors.categoryId);
  }
});

test('validateTaskDraft: строка "3" превращается в число 3', () => {
  const result = validateTaskDraft({ title: ' Задача ', priority: 'high', categoryId: '3' }, categories);
  assert.deepEqual(result.value, { title: 'Задача', priority: 'high', categoryId: 3 });
  assert.deepEqual(result.errors, {});
});

test('selectTasks: четыре фильтра вместе работают как «И», порядок сохраняется', () => {
  const three = { q: '', completed: 'false', priority: 'high', categoryId: '2' };
  assert.deepEqual(selectTasks(tasks, three).map(task => task.id), [4, 34]);
  assert.deepEqual(selectTasks(tasks, { ...three, q: 'модел' }).map(task => task.id), [4]);
  // «Проверить…» есть в наборе (id 7 и 16), но ни одна из этих задач не проходит остальные три условия.
  assert.deepEqual(selectTasks(tasks, { ...three, q: 'провер' }), []);
});

test('selectTasks: поиск без учёта регистра и крайних пробелов', () => {
  assert.deepEqual(
    selectTasks(tasks, { ...emptyFilters, q: '  ПРОВЕР  ' }).map(task => task.id),
    [7, 16],
  );
});

test('selectTasks: completed="false" не превращается в true (Boolean("false") === true)', () => {
  const active = selectTasks(tasks, { ...emptyFilters, completed: 'false' });
  assert.equal(active.length, 7);
  assert.ok(active.every(task => task.completed === false));
});

test('selectTasks не изменяет аргументы и без фильтров возвращает всё', () => {
  const copy = JSON.stringify(tasks);
  const result = selectTasks(tasks, emptyFilters);
  assert.equal(result.length, 12);
  assert.equal(JSON.stringify(tasks), copy);
});

test('цепочка «создание → редактирование → переключение → удаление» не мутирует исходный массив', () => {
  const snapshot = JSON.stringify(tasks);
  const value = { title: 'Новая', priority: 'low', categoryId: 3 };

  const created = addTask(tasks, value, getNextTaskId(tasks));
  assert.equal(created.length, 13);
  assert.equal(created.at(-1).completed, false);

  const edited = updateTask(created, 35, { title: 'Правка', priority: 'high', categoryId: 1 });
  assert.deepEqual(edited.at(-1), { id: 35, title: 'Правка', completed: false, priority: 'high', categoryId: 1 });

  const toggled = toggleTask(edited, 35);
  assert.equal(toggled.at(-1).completed, true);
  assert.equal(edited.at(-1).completed, false);

  const removed = removeTask(toggled, 35);
  assert.deepEqual(removed.map(task => task.id), tasks.map(task => task.id));
  assert.equal(JSON.stringify(tasks), snapshot);
});

test('редактирование выполненной задачи сохраняет completed и id', () => {
  const result = updateTask(tasks, 25, { title: 'Иначе', priority: 'low', categoryId: 1 });
  const edited = result.find(task => task.id === 25);
  assert.equal(edited.completed, true);
  assert.equal(edited.id, 25);
  assert.equal(edited.title, 'Иначе');
});

test('addTask отклоняет дубликат id, 0, отрицательный и дробный id', () => {
  const value = { title: 'Задача', priority: 'low', categoryId: 1 };
  for (const id of [4, 0, -3, 1.5, NaN]) {
    assert.throws(() => addTask(tasks, value, id), RangeError, `id ${id} должен быть отклонён`);
  }
});

test('операции с неизвестным id возвращают тот же массив', () => {
  const value = { title: 'Задача', priority: 'low', categoryId: 1 };
  assert.equal(updateTask(tasks, 999, value), tasks);
  assert.equal(toggleTask(tasks, 999), tasks);
  assert.equal(removeTask(tasks, 999), tasks);
});

test('getTaskStats: пустой набор и полный набор данных курса', () => {
  assert.deepEqual(getTaskStats([]), { total: 0, completed: 0, active: 0 });
  assert.deepEqual(getTaskStats(tasks), { total: 12, completed: 5, active: 7 });
});

test('вариант 3: после смены приоритета задачи 4 на средний выборка «Высокий» теряет её, статистика та же', () => {
  const filters = { ...emptyFilters, priority: 'high' };
  assert.deepEqual(selectTasks(tasks, filters).map(task => task.id), [4, 13, 16, 25, 34]);

  const after = updateTask(tasks, 4, { title: 'Подготовить модель задач', priority: 'medium', categoryId: 2 });
  assert.deepEqual(selectTasks(after, filters).map(task => task.id), [13, 16, 25, 34]);
  assert.deepEqual(getTaskStats(after), getTaskStats(tasks));
});
