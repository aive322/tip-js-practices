import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import TaskFilters from '../components/TaskFilters.jsx';
import TaskList from '../components/TaskList.jsx';
import TaskStats from '../components/TaskStats.jsx';
import { getTaskStats, selectTasks } from '../domain/task-service.js';
import { useTaskData } from './useTaskData.js';
import '../styles.css';

const showLoadTrace = import.meta.env.DEV
  && new URLSearchParams(window.location.search).get('trace') === '1';

function ApiApp() {
  const { tasks, categories, isLoading, error } = useTaskData();
  const [filters, setFilters] = useState({ q: '', completed: '', priority: '', categoryId: '' });

  useEffect(() => {
    if (showLoadTrace) console.log(isLoading, tasks.length);
  }, [isLoading, tasks.length]);

  return (
    <main>
      <h1>Задачи из API</h1>
      {isLoading ? (
        <p role="status">Загрузка задач…</p>
      ) : error ? (
        <section aria-label="Ошибка загрузки">
          <p role="alert">{error.message}</p>
          <button type="button" onClick={() => window.location.reload()}>Повторить</button>
        </section>
      ) : (
        <>
          <TaskStats stats={getTaskStats(tasks)} />
          <TaskFilters filters={filters} categories={categories} onChange={setFilters} />
          <TaskList
            readOnly
            tasks={selectTasks(tasks, filters)}
            categories={categories}
            totalCount={tasks.length}
          />
        </>
      )}
    </main>
  );
}

createRoot(document.getElementById('root')).render(<StrictMode><ApiApp /></StrictMode>);
