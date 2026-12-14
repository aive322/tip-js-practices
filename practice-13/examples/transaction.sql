\set ON_ERROR_STOP on
SELECT title = 'Подготовить модель задач' AS initial_value FROM public.tasks WHERE id = 4;
BEGIN;
UPDATE public.tasks SET title = 'Временное изменение' WHERE id = 4;
\set ON_ERROR_STOP off
UPDATE public.tasks SET priority = 'invalid' WHERE id = 4;
\echo SQLSTATE :SQLSTATE
\set ON_ERROR_STOP on
ROLLBACK;
SELECT id, title, priority, title = 'Подготовить модель задач' AS unchanged
FROM public.tasks WHERE id = 4;
