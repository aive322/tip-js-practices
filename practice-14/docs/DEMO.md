# Сценарий демонстрации

1. Запустить `docker compose up --build --wait` и показать состояние API и PostgreSQL.
2. Выполнить `GET /api/health` и сопоставить идентификатор ответа с записью в журнале.
3. Остановить сервис db, проверить 200 у liveness и 503 у readiness. Запустить db и дождаться 200 у readiness.
4. Запустить `npm run quality` и `npm run test:db` в настроенной среде.
5. Показать тест варианта 5 с порогом 500 мс и событием `slow_request`.
