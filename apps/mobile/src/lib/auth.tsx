import type { LoginInput, MeDto, RegisterInput } from '@deadlinehero/shared';
import { useIsRestoring, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, ApiRequestError, refreshSession, setSessionLostHandler } from './api';
import { clearOfflineCache } from './offline';
import { cancelAllReminders } from './reminders';

type AuthState = { status: 'loading' } | { status: 'anonymous' } | { status: 'authenticated'; user: MeDto };

interface AuthContextValue {
  state: AuthState;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  /** După ștergerea contului: sesiunea e deja închisă pe server. */
  forget: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' });
  const queryClient = useQueryClient();

  const forget = useCallback(() => {
    // Amintirile contului închis nu mai trebuie să sune.
    void cancelAllReminders();
    void clearOfflineCache();
    queryClient.clear();
    setState({ status: 'anonymous' });
  }, [queryClient]);

  // La pornire, sesiunea se reia cu refresh token-ul din secure-store, dacă există.
  const restoring = useIsRestoring();
  useEffect(() => {
    if (restoring) return;
    let cancelled = false;
    setSessionLostHandler(forget);
    refreshSession()
      .then(({ user }) => !cancelled && setState({ status: 'authenticated', user }))
      // Fără sesiune salvată: ecranul de autentificare. Fără rețea, dar cu date salvate, aplicația
      // pornește offline cu ultimul profil (tokenul rămâne; refreshSession îl șterge doar la 401).
      .catch((error: unknown) => {
        if (cancelled) return;
        const cached = queryClient.getQueryData<MeDto>(['me']);
        const offline = error instanceof ApiRequestError && error.status === 0;
        setState(offline && cached ? { status: 'authenticated', user: cached } : { status: 'anonymous' });
      });
    return () => {
      cancelled = true;
      setSessionLostHandler(null);
    };
  }, [forget, restoring, queryClient]);

  const onSession = useCallback(
    (user: MeDto) => {
      queryClient.setQueryData(['me'], user);
      setState({ status: 'authenticated', user });
    },
    [queryClient],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      state,
      login: async (input) => onSession((await api.login(input)).user),
      register: async (input) => onSession((await api.register(input)).user),
      logout: async () => {
        await api.logout().catch(() => undefined);
        forget();
      },
      forget,
    }),
    [state, onSession, forget],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth trebuie folosit în AuthProvider');
  return context;
}
