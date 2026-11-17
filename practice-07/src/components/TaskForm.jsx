import { useState } from 'react';
import { validateTaskDraft } from '../domain/task-service.js';

// Черновик создания: пустое название, средний приоритет, первая категория справочника.
// Для редактирования черновик заполняется задачей; categoryId — строка, как в поле select.
function createDraft(initialTask, categories) {
  if (initialTask) {
    return {
      title: initialTask.title,
      priority: initialTask.priority,
      categoryId: String(initialTask.categoryId),
    };
  }
  return { title: '', priority: 'medium', categoryId: String(categories[0]?.id ?? '') };
}

// Начальное значение useState применяется только при монтировании. Поэтому родитель
// пересоздаёт форму через key={editingId ?? 'new'} при переходе к другой задаче.
export default function TaskForm({ categories, initialTask = null, onSave, onCancel }) {
  const [draft, setDraft] = useState(() => createDraft(initialTask, categories));
  const [errors, setErrors] = useState({});
  const [saveError, setSaveError] = useState('');
  const editing = initialTask !== null;

  const update = name => event => setDraft(previous => ({ ...previous, [name]: event.target.value }));

  function handleSubmit(event) {
    event.preventDefault();
    const result = validateTaskDraft(draft, categories);
    setErrors(result.errors);
    if (!result.valid) {
      setSaveError('');
      return; // значения полей сохраняются, onSave не вызывается
    }

    if (onSave(result.value)) {
      setSaveError('');
      // После создания форма очищается сама; после редактирования её заменит родитель.
      if (!editing) setDraft(createDraft(null, categories));
    } else {
      setSaveError('Не удалось сохранить: задача уже отсутствует в списке. Отмените редактирование.');
    }
  }

  return (
    <section aria-label="Форма задачи">
      <h2>{editing ? `Редактирование задачи № ${initialTask.id}` : 'Новая задача'}</h2>
      <form onSubmit={handleSubmit} noValidate>
        <label htmlFor="task-title">Название</label>
        <input
          id="task-title"
          type="text"
          value={draft.title}
          onChange={update('title')}
          aria-invalid={errors.title ? 'true' : undefined}
          aria-describedby={errors.title ? 'task-title-error' : undefined}
          autoComplete="off"
        />
        {errors.title && <p id="task-title-error" className="error">{errors.title}</p>}

        <label htmlFor="task-priority">Приоритет</label>
        <select
          id="task-priority"
          value={draft.priority}
          onChange={update('priority')}
          aria-invalid={errors.priority ? 'true' : undefined}
          aria-describedby={errors.priority ? 'task-priority-error' : undefined}
        >
          <option value="low">Низкий</option>
          <option value="medium">Средний</option>
          <option value="high">Высокий</option>
        </select>
        {errors.priority && <p id="task-priority-error" className="error">{errors.priority}</p>}

        <label htmlFor="task-category">Категория</label>
        <select
          id="task-category"
          value={draft.categoryId}
          onChange={update('categoryId')}
          aria-invalid={errors.categoryId ? 'true' : undefined}
          aria-describedby={errors.categoryId ? 'task-category-error' : undefined}
        >
          {categories.map(category => (
            <option key={category.id} value={String(category.id)}>{category.name}</option>
          ))}
        </select>
        {errors.categoryId && <p id="task-category-error" className="error">{errors.categoryId}</p>}

        {saveError && <p role="alert" className="error">{saveError}</p>}

        <div className="actions">
          <button type="submit">{editing ? 'Сохранить изменения' : 'Добавить задачу'}</button>
          {editing && <button type="button" onClick={onCancel}>Отменить редактирование</button>}
        </div>
      </form>
    </section>
  );
}
