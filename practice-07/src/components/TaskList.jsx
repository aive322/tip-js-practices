import TaskItem from './TaskItem.jsx';

// tasks — уже отфильтрованные записи. totalCount нужен только для текста пустого состояния:
// «задач нет совсем» и «ничего не подошло под фильтры» — разные ситуации.
export default function TaskList({
  tasks,
  categories,
  totalCount = tasks.length,
  onToggle,
  onEdit,
  onDelete,
}) {
  const categoryNames = new Map(categories.map(category => [category.id, category.name]));

  return (
    <section aria-label="Список задач">
      <h2>Задачи</h2>
      <p role="status">Найдено: <strong data-testid="found-count">{tasks.length}</strong></p>
      {tasks.length === 0 ? (
        <p className="empty">
          {totalCount === 0
            ? 'Задач пока нет. Добавьте первую в форме выше.'
            : 'По выбранным условиям задач не найдено. Измените фильтры или сбросьте их.'}
        </p>
      ) : (
        <ul>
          {tasks.map(task => (
            <TaskItem
              key={task.id}
              task={task}
              categoryName={categoryNames.get(task.categoryId) ?? 'Без категории'}
              onToggle={onToggle}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
