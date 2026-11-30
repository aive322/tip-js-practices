const EMPTY_FILTERS = { q: '', completed: '', priority: '', categoryId: '' };
const STATUS_OPTIONS = [
  { value: '', label: 'Все' },
  { value: 'false', label: 'В работе' },
  { value: 'true', label: 'Завершенные' },
];

// Все четыре поля управляемые: значение берётся из props, изменения уходят наверх через onChange.
export default function TaskFilters({ filters, categories, onChange }) {
  const update = name => event => onChange({ ...filters, [name]: event.target.value });

  return (
    <section aria-label="Фильтры">
      <h2>Фильтры</h2>

      <label htmlFor="filter-q">Поиск по названию</label>
      <input
        id="filter-q"
        type="search"
        value={filters.q}
        onChange={update('q')}
        placeholder="Фрагмент названия"
      />

      <span className="filter-label" id="filter-completed">Статус</span>
      <div className="actions status-filters" role="group" aria-labelledby="filter-completed">
        {STATUS_OPTIONS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            aria-pressed={filters.completed === value}
            onClick={() => onChange({ ...filters, completed: value })}
          >
            {label}
          </button>
        ))}
      </div>

      <label htmlFor="filter-priority">Приоритет</label>
      <select id="filter-priority" value={filters.priority} onChange={update('priority')}>
        <option value="">Любой</option>
        <option value="high">Высокий</option>
        <option value="medium">Средний</option>
        <option value="low">Низкий</option>
      </select>

      <label htmlFor="filter-category">Категория</label>
      <select id="filter-category" value={filters.categoryId} onChange={update('categoryId')}>
        <option value="">Все</option>
        {categories.map(category => (
          <option key={category.id} value={String(category.id)}>{category.name}</option>
        ))}
      </select>

      <div className="actions">
        <button type="button" onClick={() => onChange({ ...EMPTY_FILTERS })}>Сбросить фильтры</button>
      </div>
    </section>
  );
}
