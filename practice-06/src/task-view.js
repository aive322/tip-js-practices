const PRIORITY_LABELS = Object.freeze({
  low: "Низкий",
  medium: "Средний",
  high: "Высокий",
});

// Создаёт span с подписью и значением. Значение всегда вставляется как текст.
function metaItem(className, label, value) {
  const item = document.createElement("span");
  item.className = "task-meta-item";

  const labelNode = document.createElement("span");
  labelNode.className = "task-meta-label";
  labelNode.textContent = `${label}: `;

  const valueNode = document.createElement("span");
  valueNode.className = className;
  valueNode.textContent = value;

  item.append(labelNode, valueNode);
  return item;
}

function actionButton(action, label, task) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.action = action;
  // Название задачи добавлено в доступное имя, чтобы кнопки разных карточек различались.
  button.setAttribute("aria-label", `${label}: ${task.title}`);

  const text = document.createElement("span");
  text.className = "action-label";
  text.textContent = label;
  button.append(text);
  return button;
}

export function createTaskElement(task, category) {
  const item = document.createElement("li");
  item.className = task.completed ? "task-card is-completed" : "task-card";
  item.dataset.taskId = String(task.id);

  const title = document.createElement("h3");
  title.className = "task-title";
  title.textContent = task.title;

  const meta = document.createElement("div");
  meta.className = "task-meta";
  meta.append(
    metaItem("task-status", "Статус", task.completed ? "Выполнена" : "В работе"),
    metaItem("task-priority", "Приоритет", PRIORITY_LABELS[task.priority] ?? task.priority),
    metaItem("task-category", "Категория", category?.name ?? "Без категории"),
  );

  const actions = document.createElement("div");
  actions.className = "task-actions";
  actions.append(
    actionButton("toggle", task.completed ? "Вернуть в работу" : "Завершить", task),
    actionButton("edit", "Изменить", task),
    actionButton("delete", "Удалить", task),
  );

  item.append(title, meta, actions);
  return item;
}

// Список заменяется целиком: повторная отрисовка не накапливает старые карточки.
export function renderTaskList(list, tasks, categories) {
  const byId = new Map(categories.map((category) => [category.id, category]));
  list.replaceChildren(
    ...tasks.map((task) => createTaskElement(task, byId.get(task.categoryId))),
  );
}
