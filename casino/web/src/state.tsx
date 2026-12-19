import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, type Meta, type User } from './api';
import { formatMoney } from '../../shared/games';
import { locale, tr } from './i18n';

interface Toast { id: number; kind: 'info' | 'error' | 'win'; text: string }

interface AppState {
  meta: Meta | null;
  user: User | null;
  loading: boolean;
  refresh: () => Promise<void>;
  setBalance: (b: number) => void;
  money: (minor: number) => string;
  toast: (text: string, kind?: Toast['kind']) => void;
  authOpen: 'login' | 'register' | null;
  openAuth: (mode: 'login' | 'register' | null) => void;
  toasts: Toast[];
}

const Ctx = createContext<AppState>(null as any);
export const useApp = () => useContext(Ctx);

export function AppProvider({ children }: { children: ReactNode }) {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [authOpen, openAuth] = useState<'login' | 'register' | null>(null);
  const seq = useRef(0);

  const refresh = useCallback(async () => {
    const r = await api.get<{ user: User | null }>('/me');
    setUser(r.user);
  }, []);

  useEffect(() => {
    Promise.all([api.get<Meta>('/meta').then(setMeta), refresh()]).finally(() => setLoading(false));
  }, [refresh]);

  const toast = useCallback((text: string, kind: Toast['kind'] = 'info') => {
    const id = ++seq.current;
    setToasts((t) => [...t.slice(-3), { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 5000 : 3200);
  }, []);

  const value = useMemo<AppState>(() => ({
    meta, user, loading, refresh, toast, toasts, authOpen, openAuth,
    setBalance: (b) => setUser((u) => (u ? { ...u, balance: b } : u)),
    money: (minor) => formatMoney(minor, meta?.currency ?? 'FUN', locale()),
  }), [meta, user, loading, refresh, toast, toasts, authOpen]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Yhteinen virheenkäsittely: kirjautumaton käyttäjä ohjataan kirjautumaan. */
export function useErrorHandler() {
  const { toast, openAuth, refresh } = useApp();
  return useCallback((e: any) => {
    if (e?.status === 401) { openAuth('login'); return; }
    toast(e?.message ?? tr('Jokin meni pieleen', 'Something went wrong'), 'error');
    if (e?.code === 'EXCLUDED' || e?.code === 'SESSION_LIMIT') void refresh();
  }, [toast, openAuth, refresh]);
}
