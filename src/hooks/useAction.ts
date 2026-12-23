import { useCallback, useRef, useState } from 'react';
import { useData } from '@/context/DataContext';
import { ApiError } from '@/services/http';

// Not crypto.randomUUID: browsers leave it out on plain http addresses, such as a phone opening this computer's address.
const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');

/**
 * Runs a change on the server: tracks progress, keeps the error, and refreshes every
 * screen on success. The idempotency key survives a lost connection, so trying again
 * after "could not be reached" cannot repeat a payment that actually went through.
 */
export function useAction<A extends unknown[], R>(action: (key: string, ...args: A) => Promise<R>, onSuccess?: (result: R, ...args: A) => void) {
  const { refresh } = useData();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const pending = useRef<{ key: string; args: string } | null>(null);
  const running = useRef(false);

  const run = useCallback(
    async (...args: A): Promise<R | undefined> => {
      if (running.current) return undefined; // a second click while the first is on its way
      running.current = true;
      setBusy(true);
      setError(null);
      const signature = JSON.stringify(args);
      if (pending.current?.args !== signature) pending.current = { key: newKey(), args: signature };
      try {
        const result = await action(pending.current.key, ...args);
        pending.current = null;
        refresh();
        onSuccess?.(result, ...args);
        return result;
      } catch (caught) {
        const failure = caught instanceof ApiError ? caught : new ApiError(0, 'UNKNOWN', 'Something went wrong. Try again.');
        if (failure.status > 0 && failure.status < 500) pending.current = null; // a definite no: the next try is a new request
        setError(failure);
        if (!(caught instanceof ApiError)) throw caught;
        return undefined;
      } finally {
        running.current = false;
        setBusy(false);
      }
    },
    [action, onSuccess, refresh],
  );
  return { run, busy, error, clearError: useCallback(() => setError(null), []) };
}
