import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { api, ApiError } from './api';

/** Loads a path each time the screen comes into view, and again every `every` milliseconds while it stays there. */
export function useLoad<T>(path: string | null, every = 0) {
  const [state, setState] = useState<{ path: string | null; data?: T; error?: ApiError }>({ path: null });
  const latest = useRef(0);
  const reload = useCallback(async () => {
    if (!path) return;
    const run = ++latest.current;
    try {
      const data = await api<T>('GET', path);
      if (run === latest.current) setState({ path, data });
    } catch (error) {
      // Keep what is on screen when a repeat fails.
      if (run === latest.current) setState((old) => ({ path, data: old.path === path ? old.data : undefined, error: error as ApiError }));
    }
  }, [path]);
  useFocusEffect(useCallback(() => {
    reload();
    const timer = every ? setInterval(() => { if (AppState.currentState === 'active') reload(); }, every) : undefined;
    return () => { clearInterval(timer); latest.current++; };
  }, [reload, every]));
  const current = state.path === path;
  return { data: current ? state.data : undefined, error: current ? state.error : undefined, reload };
}
