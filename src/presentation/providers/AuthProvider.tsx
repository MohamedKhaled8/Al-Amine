import { useEffect } from 'react';
import type { ReactNode } from 'react';

import { useAuthStore } from '@application/state/useAuthStore';
import { authProvider, authService } from '@infrastructure/auth/provider';
import { AuthSessionDTO } from '@application/dtos';

export interface AuthProviderProps {
  readonly children: ReactNode;
}

/**
 * Boots authentication once per page load:
 *   1. restores the session from the provider (cookie / Supabase storage),
 *   2. re-validates the profile + role from the backend,
 *   3. keeps the store in sync with provider events (refresh, sign-out, …).
 */
export function AuthProvider({ children }: AuthProviderProps) {
  const setSession = useAuthStore((s) => s.setSession);
  const reset = useAuthStore((s) => s.reset);
  const setInitialized = useAuthStore((s) => s.setInitialized);
  const setAuthError = useAuthStore((s) => s.setAuthError);

  useEffect(() => {
    let alive = true;

    const apply = (session: AuthSessionDTO | null) => {
      if (!alive) return;
      if (session?.profile) {
        setSession(session.userId, session.profile);
      } else {
        reset();
      }
    };

    const bootstrap = async () => {
      setAuthError(null);
      if (authProvider.isDemo) {
        const demo = await authService.getSession();
        if (!alive) return;
        if (demo.ok) apply(demo.value);
        else reset();
        setInitialized(true);
        return;
      }

      const result = await authService.getSession();
      if (!alive) return;
      if (result.ok) {
        apply(result.value);
        setInitialized(true);
      } else {
        setAuthError(result.error.message);
        reset();
        setInitialized(true);
      }
    };

    void bootstrap();

    const unsubscribe = authService.onAuthStateChange((session) => {
      apply(session);
      setInitialized(true);
    });

    return () => {
      alive = false;
      unsubscribe();
    };
  }, [reset, setAuthError, setInitialized, setSession]);

  return <>{children}</>;
}
