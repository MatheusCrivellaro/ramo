import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import * as api from '../api/adminClient';
import { setAccessToken, setSessionExpiredHandler } from '../api/adminClient';
import type { MeResponse } from '../types/admin';

type AuthStatus = 'checking' | 'signed-out' | 'signed-in';

interface AuthContextValue {
  status: AuthStatus;
  user: MeResponse | null;
  login: (email: string, password: string) => Promise<void>;
  /** A conta acabou de ser excluída ou a senha trocada: esquece a sessão sem chamar a API. */
  forget: () => void;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Falha passageira ao abrir o painel não vira "entre de novo": tenta mais duas vezes. */
async function comPaciencia<T>(fazer: () => Promise<T>): Promise<T> {
  for (const espera of [800, 2500]) {
    try {
      return await fazer();
    } catch {
      await new Promise((r) => setTimeout(r, espera));
    }
  }
  return fazer();
}

/** Contexto de autenticação: token em memória + silent refresh no boot.
 * Nunca guarda o access token em localStorage — só o cookie httpOnly
 * (ramo_refresh) sobrevive a um reload, e o refresh no boot reconquista
 * o access token a partir dele. */
export function AuthProvider({ children }: { children: ReactNode }) {
  // Quem nunca entrou neste navegador já começa como visitante: nenhuma chamada à API.
  const [status, setStatus] = useState<AuthStatus>(() => (api.hasSessionHint() ? 'checking' : 'signed-out'));
  const [user, setUser] = useState<MeResponse | null>(null);

  const signOutLocally = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    setStatus('signed-out');
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(signOutLocally);
    return () => setSessionExpiredHandler(null);
  }, [signOutLocally]);

  // Silent refresh no boot: se o cookie ramo_refresh ainda for válido, o
  // usuário volta logado sem precisar digitar a senha de novo.
  useEffect(() => {
    if (!api.hasSessionHint()) return;
    let cancelled = false;
    (async () => {
      try {
        // Compartilhada: o StrictMode monta duas vezes e só uma renovação pode sair.
        const token = await comPaciencia(api.refreshToken);
        if (cancelled) return;
        if (!token) throw new Error('sem sessão');
        const me = await api.getMe();
        if (cancelled) return;
        setUser(me);
        setStatus('signed-in');
      } catch {
        if (cancelled) return;
        setAccessToken(null);
        setStatus('signed-out');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const { accessToken } = await api.login({ email, password });
    setAccessToken(accessToken);
    const me = await api.getMe();
    setUser(me);
    setStatus('signed-in');
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      signOutLocally();
    }
  }, [signOutLocally]);

  const refreshUser = useCallback(async () => {
    const me = await api.getMe();
    setUser(me);
  }, []);

  const value = useMemo(
    () => ({ status, user, login, logout, refreshUser, forget: signOutLocally }),
    [status, user, login, logout, refreshUser, signOutLocally],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>');
  return ctx;
}
