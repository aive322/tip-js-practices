# Эксплуатация

Для локального запуска заполните `.env` по образцу. Сервер читает `API_HOST`, `API_PORT`, `DATABASE_URL`, `LOG_LEVEL`, `RELEASE_VERSION` и `SLOW_REQUEST_MS`. Данные PostgreSQL сохраняются в именованном томе.

`GET /health/live` проверяет HTTP-процесс. `GET /health/ready` проверяет доступность БД и возвращает 503 при отказе. При ошибке проверьте `docker compose ps` и `docker compose logs api db`. Служебные сведения драйвера остаются на сервере.

Для остановки выполните `docker compose down`. Для диагностики одного запроса сопоставьте `X-Request-Id` из ответа с полем `requestId` в журнале.
