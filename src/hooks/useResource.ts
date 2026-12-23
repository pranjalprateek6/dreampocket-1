import { useCallback, useEffect, useState } from 'react';
import { useData } from '@/context/DataContext';
import { readCache, writeCache } from '@/lib/cache';
import { http, type ApiError } from '@/services/http';

interface State<T> {
  path: string;
  data?: T;
  error?: ApiError;
}

/** Loads an address and keeps it fresh: it fetches again after every change made anywhere in the app. */
export function useResource<T>(path: string) {
  const { revision } = useData();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<State<T>>({ path, data: readCache<T>(path) });

  useEffect(() => {
    let live = true;
    http.get<T>(path).then(
      (data) => {
        if (!live) return;
        writeCache(path, data);
        setState({ path, data });
      },
      (error: ApiError) => live && setState({ path, data: readCache<T>(path), error }),
    );
    return () => {
      live = false;
    };
  }, [path, revision, attempt]);

  const current: State<T> = state.path === path ? state : { path, data: readCache<T>(path) };
  const retry = useCallback(() => {
    setState((s) => ({ path: s.path, data: s.data }));
    setAttempt((n) => n + 1);
  }, []);
  return { data: current.data, error: current.error, retry };
}
