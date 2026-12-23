import { createContext, use, useLayoutEffect } from 'react';
import type { FieldTone } from '@/lib/objects';

export const ShellToneContext = createContext<(tone: FieldTone | null) => void>(() => undefined);

/** Lets a page run its colour up behind the navigation while it is on screen. */
export function useShellTone(tone: FieldTone | null) {
  const set = use(ShellToneContext);
  useLayoutEffect(() => {
    set(tone);
    return () => set(null);
  }, [set, tone]);
}
