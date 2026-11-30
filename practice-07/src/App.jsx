import { useState } from 'react';
import { tasks as initialTasks, categories } from './data.js';
import { createInitialFilters } from './variant.js';
import {
  addTask,
  getNextTaskId,
  getTaskStats,
  removeTask,
  selectTasks,
  toggleTask,
  updateTask,
} from './domain/task-service.js';
import TaskForm from './components/TaskForm.jsx';
import TaskFilters from './components/TaskFilters.jsx';
import TaskList from './components/TaskList.jsx';
import TaskStats from './components/TaskStats.jsx';

export default function App() {
  // Единственные источники правды: массив задач, фильтры и id редактируемой задачи.
  const [tasks, setTasks] = useState(() => initialTasks.map(task => ({ ...task })));
  const [filters, setFilters] = useState(createInitialFilters);
  const [editingId, setEditingId] = useState(null);
  // Сообщение о последнем действии (область role="status"): отличает успех от «пропавшей» карточки.
  const [notice, setNotice] = useState('');

  // Производные данные вычисляются при каждом рендере и в состоянии не хранятся.
  const visibleTasks = selectTasks(tasks, filters);
  const stats = getTaskStats(tasks);
  const editingTask = editingId === null ? null : tasks.find(task => task.id === editingId) ?? null;

  // Побочные действия (confirm, сообщения) находятся вне функций обновления состояния.
  function handleSave(value) {
    if (editingId === null) {
      setTasks(previous => addTask(previous, value, getNextTaskId(previous)));
      setNotice('Задача добавлена.');
      return true;
    }
    if (editingTask === null) return false; // редактируемой задачи уже нет
    setTasks(previous => updateTask(previous, editingId, value));
    setEditingId(null);
    setNotice('Изменения сохранены.');
    return true;
  }

  function handleToggle(id) {
    const task = tasks.find(item => item.id === id);
    if (!task) return;
    setTasks(previous => toggleTask(previous, id));
    setNotice(task.completed ? 'Задача возвращена в работу.' : 'Задача отмечена выполненной.');
  }

  function handleEdit(id) {
    setEditingId(id);
    setNotice('');
  }

  function handleCancelEdit() {
    setEditingId(null);
  }

  function handleDelete(id) {
    const task = tasks.find(item => item.id === id);
    if (!task) return;
    // Подтверждение — до setTasks: при отказе состояние не меняется.
    if (!window.confirm(`Удалить задачу «${task.title}»?`)) return;
    setTasks(previous => removeTask(previous, id));
    if (editingId === id) setEditingId(null);
    setNotice('Задача удалена.');
  }

  return (
    <main>
      <h1>Задачи на React</h1>
      <p>ПР7: данные в памяти. Обновление страницы восстанавливает исходный набор.</p>
      <p role="status" className="notice">{notice}</p>
      <TaskStats stats={stats} />
      <div className="task-controls">
        <TaskFilters filters={filters} categories={categories} onChange={setFilters} />
        <TaskForm
          key={editingId ?? 'new'}
          categories={categories}
          initialTask={editingTask}
          onSave={handleSave}
          onCancel={handleCancelEdit}
        />
      </div>
      <TaskList
        tasks={visibleTasks}
        categories={categories}
        totalCount={tasks.length}
        onToggle={handleToggle}
        onEdit={handleEdit}
        onDelete={handleDelete}
      />
    </main>
  );
}
