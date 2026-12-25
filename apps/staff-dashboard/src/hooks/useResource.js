import { useCallback, useEffect, useState } from 'react';
import { loadResourceValue, resourceErrorMessage } from './resource-value.mjs';

export function useResource(request, path, key, refreshMs = 0) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [generation, setGeneration] = useState(0);
  const refresh = useCallback(() => setGeneration((n) => n + 1), []);

  useEffect(() => {
    let active = true;
    let timer;
    const controller = new AbortController();

    async function load() {
      try {
        const value = await loadResourceValue(request, path, key, controller.signal);
        if (active) {
          setData(value);
          setLastUpdated(new Date());
          setError('');
        }
      } catch (error) {
        if (active) setError(resourceErrorMessage(error));
      } finally {
        if (active) {
          setLoading(false);
          if (refreshMs) timer = setTimeout(load, refreshMs);
        }
      }
    }
    load();
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [request, path, key, refreshMs, generation]);

  return { data, error, loading, refresh, lastUpdated };
}
