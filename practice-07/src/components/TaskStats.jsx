export default function TaskStats({ stats }) {
  return (
    <section aria-label="Статистика">
      <h2>Статистика</h2>
      <ul className="stats">
        <li>Всего: <strong data-testid="stat-total">{stats.total}</strong></li>
        <li>Выполнено: <strong data-testid="stat-completed">{stats.completed}</strong></li>
        <li>В работе: <strong data-testid="stat-active">{stats.active}</strong></li>
      </ul>
    </section>
  );
}
