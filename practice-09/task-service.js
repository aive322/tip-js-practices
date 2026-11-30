import { categories, tasks as initialTasks } from '../practice-06/api/data.js';

export function getCompletedFilter(searchParams) {
  const values = searchParams.getAll('completed');
  if (values.length === 0) return null;
  if (values.length === 1 && ['true', 'false'].includes(values[0])) {
    return values[0] === 'true';
  }
  throw new TypeError('Параметр completed должен быть true или false.');
}

export function createTaskService() {
  const tasks = [...initialTasks];
  const categoryIds = new Set(categories.map(category => category.id));
  let nextId = 1 + Math.max(0, ...tasks.map(task => task.id));

  function listTasks(completed) {
    return completed === null
      ? tasks
      : tasks.filter(task => task.completed === completed);
  }

  function createTask({ title, priority, categoryId }) {
    const task = { id: nextId++, title: title.trim(), priority, categoryId, completed: false };
    tasks.push(task);
    return task;
  }

  return { listTasks, createTask, categories, categoryIds };
}
