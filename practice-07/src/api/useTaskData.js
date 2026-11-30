import { useEffect, useState } from 'react';
import { createApiClient } from '../../../practice-06/src/api-client.js';

const api = createApiClient({ baseUrl: 'http://localhost:5505/api' });
const loading = { tasks: [], categories: [], isLoading: true, error: null };

export function useTaskData() {
  const [state, setState] = useState(loading);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function load() {
      try {
        const [tasks, categories] = await Promise.all([
          api.requestJson('/tasks', { signal }),
          api.requestJson('/categories', { signal }),
        ]);
        if (!signal.aborted) {
          setState({ tasks, categories, isLoading: false, error: null });
        }
      } catch (error) {
        if (!signal.aborted) {
          setState({ ...loading, isLoading: false, error });
          controller.abort();
        }
      }
    }

    load();
    return () => controller.abort();
  }, []);

  return state;
}
