const PRIORITY_LABELS = { low: 'Низкий', medium: 'Средний', high: 'Высокий' };

// Карточка не хранит копию задачи: она показывает то, что передал родитель.
export default function TaskItem({ task, categoryName, readOnly, onToggle, onEdit, onDelete }) {
  return (
    <li className={task.completed ? 'task is-completed' : 'task'} data-task-id={task.id}>
      <strong className="task-title">{task.title}</strong>
      <p className="task-meta">
        <span>Статус: {task.completed ? 'Выполнена' : 'В работе'}</span>
        {' · '}
        <span>Приоритет: {PRIORITY_LABELS[task.priority] ?? task.priority}</span>
        {' · '}
        <span>Категория: {categoryName}</span>
      </p>
      {!readOnly && (
        <div className="actions">
          <button
            type="button"
            onClick={() => onToggle(task.id)}
            aria-label={`${task.completed ? 'Вернуть в работу' : 'Завершить'}: ${task.title}`}
          >
            {task.completed ? 'Вернуть в работу' : 'Завершить'}
          </button>
          <button type="button" onClick={() => onEdit(task.id)} aria-label={`Редактировать: ${task.title}`}>
            Редактировать
          </button>
          <button type="button" onClick={() => onDelete(task.id)} aria-label={`Удалить: ${task.title}`}>
            Удалить
          </button>
        </div>
      )}
    </li>
  );
}
