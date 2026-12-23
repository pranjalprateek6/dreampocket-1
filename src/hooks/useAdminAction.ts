import { useCallback } from 'react';
import { useAction } from './useAction';

/** useAction for administrator changes, which overwrite rather than add, so they need no idempotency key. */
export function useAdminAction<A extends unknown[], R>(action: (...args: A) => Promise<R>, onSuccess?: (result: R, ...args: A) => void) {
  return useAction(useCallback((_key: string, ...args: A) => action(...args), [action]), onSuccess);
}
