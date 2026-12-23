import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { CurrentUser } from '@shared/types';
import { clearCache } from '@/lib/cache';
import { applyTheme } from '@/lib/theme';
import { auth } from '@/services/customer';
import { ApiError, setSignedOutHandler } from '@/services/http';

interface AuthState {
  user: CurrentUser | null;
  /** 'loading' until the first session check answers. */
  status: 'loading' | 'ready' | 'unreachable';
  retry: () => void;
  signedIn: (user: CurrentUser) => void;
  setUser: (user: CurrentUser) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<CurrentUser | null>(null);
  const [status, setStatus] = useState<AuthState['status']>('loading');
  const [attempt, setAttempt] = useState(0);

  const setUser = useCallback((next: CurrentUser | null) => {
    if (next) applyTheme(next.theme);
    setUserState(next);
  }, []);

  const forget = useCallback(() => {
    clearCache();
    setUser(null);
  }, [setUser]);

  useEffect(() => {
    let live = true;
    auth.me().then(
      (me) => {
        if (!live) return;
        setUser(me);
        setStatus('ready');
      },
      (error: ApiError) => live && setStatus(error.status === 401 ? 'ready' : 'unreachable'),
    );
    return () => {
      live = false;
    };
  }, [attempt, setUser]);

  useEffect(() => setSignedOutHandler(forget), [forget]);

  const value = useMemo<AuthState>(
    () => ({
      user,
      status,
      retry: () => {
        setStatus('loading');
        setAttempt((n) => n + 1);
      },
      signedIn: (next) => {
        clearCache();
        setUser(next);
      },
      setUser,
      logout: async () => {
        await auth.logout();
        forget();
      },
    }),
    [user, status, setUser, forget],
  );
  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthState {
  const value = use(AuthContext);
  if (!value) throw new Error('useAuth needs AuthProvider');
  return value;
}

/** For screens that are only shown to signed-in people. */
export function useUser(): CurrentUser {
  const { user } = useAuth();
  if (!user) throw new Error('useUser needs a signed-in person');
  return user;
}
