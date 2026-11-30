const priorities = new Set(['low', 'medium', 'high']);

export function validateTaskDraft(draft, categoryIds) {
  if (draft === null || typeof draft !== 'object' || Array.isArray(draft)) {
    return { body: 'Тело запроса должно быть JSON-объектом.' };
  }

  const errors = {};
  const { title, priority, categoryId } = draft;

  if (typeof title !== 'string' || title.trim().length === 0) {
    errors.title = 'Название должно быть непустой строкой.';
  } else if (title.trim().length > 100) {
    errors.title = 'Название должно содержать не более 100 символов.';
  }

  if (!priorities.has(priority)) errors.priority = 'Допустимые приоритеты: low, medium, high.';
  if (!categoryIds.has(categoryId)) errors.categoryId = 'Указана неизвестная категория.';

  return errors;
}
