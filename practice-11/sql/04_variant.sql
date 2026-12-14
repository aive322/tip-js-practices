SELECT id, title, completed, priority
FROM public.tasks
WHERE priority = 'high'
ORDER BY completed DESC, id;
