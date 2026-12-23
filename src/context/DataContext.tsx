import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

interface DataState {
  /** Goes up after every change, which makes each mounted useResource fetch again. */
  revision: number;
  refresh: () => void;
}

const DataContext = createContext<DataState>({ revision: 0, refresh: () => undefined });

export function DataProvider({ children }: { children: ReactNode }) {
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((n) => n + 1), []);

  // Auto Save and cashback can land while the tab is in the background.
  useEffect(() => {
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refresh]);

  const value = useMemo(() => ({ revision, refresh }), [revision, refresh]);
  return <DataContext value={value}>{children}</DataContext>;
}

export const useData = () => use(DataContext);
