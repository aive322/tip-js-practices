# ПР10. Запись через Express API

Матушкин Тимофей Федорович, ЭФБО-05-25. Вариант 3.

```powershell
npm.cmd ci
npm.cmd test
npm.cmd start
```

Маршруты чтения находятся в `src/routes.js`, запись — в `src/write-routes.js`. Парсер JSON подключён к POST и PATCH. PATCH сохраняет остальные поля задачи, DELETE возвращает 204, POST выдаёт id и Location. В сценарии варианта задача с приоритетом high после PATCH на low исчезает из выборки high.

Результат автоматических проверок на Node.js 24 — 174 прошли, ошибок 0.
