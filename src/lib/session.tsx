import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { api, ApiError, loadToken, setSignedOutHandler, setToken } from './api';
import type { User } from './types';

type Entry = { token?: string; recoveryCode?: string };
type Counts = { notifications: number; messages: number };
type Session = {
  /** undefined while the first check runs, null when signed out. */
  user: User | null | undefined; offline: boolean; counts: Counts; recoveryCode: string | null;
  refresh: () => Promise<void>; refreshCounts: () => Promise<void>; setUser: (user: User) => void;
  enter: (path: '/login' | '/register' | '/recover', form: object) => Promise<void>; leave: (alreadyGone?: boolean) => Promise<void>; codeSaved: () => void;
};
const Context = createContext<Session>(null as unknown as Session);
export const useSession = () => useContext(Context);
/** For screens that only exist while someone is signed in. */
export const useUser = () => useContext(Context).user as User;
const NONE = { notifications: 0, messages: 0 };

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [offline, setOffline] = useState(false);
  const [counts, setCounts] = useState<Counts>(NONE);
  const [recoveryCode, setCode] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setOffline(false);
    try { setUser(await api<User>('GET', '/me')); } catch (error) {
      if (error instanceof ApiError && error.status === 401) setUser(null); else setOffline(true);
    }
  }, []);
  const refreshCounts = useCallback(async () => { try { setCounts(await api<Counts>('GET', '/counts')); } catch { /* the next round tries again */ } }, []);
  const enter = useCallback(async (path: string, form: object) => {
    const entry = await api<Entry>('POST', path, form);
    await setToken(entry.token || null);
    setCode(entry.recoveryCode || null);
    await refresh();
  }, [refresh]);
  const leave = useCallback(async (alreadyGone = false) => {
    if (!alreadyGone) await api('POST', '/logout');
    await setToken(null);
    setCounts(NONE);
    setUser(null);
  }, []);

  useEffect(() => { setSignedOutHandler(() => { setToken(null); setUser(null); }); loadToken().then(refresh); }, [refresh]);
  const id = user?.id;
  useEffect(() => {
    if (!id) return;
    const tick = () => { if (AppState.currentState === 'active') refreshCounts(); };
    tick();
    const timer = setInterval(tick, 25_000);
    return () => clearInterval(timer);
  }, [id, refreshCounts]);

  const value = useMemo(() => ({ user, offline, counts, recoveryCode, refresh, refreshCounts, setUser, enter, leave, codeSaved: () => setCode(null) }),
    [user, offline, counts, recoveryCode, refresh, refreshCounts, enter, leave]);
  return <Context value={value}>{children}</Context>;
}
