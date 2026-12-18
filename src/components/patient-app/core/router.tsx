'use client';

/**
 * A tiny in-phone stack router.
 *
 * - `live` mode (prototype): push / back / tab change real screens.
 * - `static` mode (screen gallery): navigation is a no-op so every screen
 *   can be rendered on its own, in a fixed state.
 */

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

export type TabKey = 'home' | 'appointments' | 'records' | 'messages' | 'profile';
export const TAB_ROUTES: Record<TabKey, string> = {
  home: 'home',
  appointments: 'appointments',
  records: 'records',
  messages: 'messages',
  profile: 'profile',
};

export interface Route {
  name: string;
  params?: Record<string, string>;
  /** Unique key so re-pushing the same screen remounts it. */
  key: string;
}

export interface Toast {
  id: number;
  message: string;
  tone: 'default' | 'success' | 'warn' | 'danger';
  action?: { label: string; onPress: () => void };
}

export interface RouterValue {
  mode: 'live' | 'static';
  current: Route;
  stack: Route[];
  canGoBack: boolean;
  push: (name: string, params?: Record<string, string>) => void;
  replace: (name: string, params?: Record<string, string>) => void;
  back: () => void;
  /** Clear the stack and open a tab root (or any route as the new root). */
  reset: (name: string, params?: Record<string, string>) => void;
  tab: (tab: TabKey) => void;
  toast: (message: string, tone?: Toast['tone'], action?: Toast['action']) => void;
  toasts: Toast[];
  dismissToast: (id: number) => void;
  /** Light haptic cue (visual pulse in the prototype). */
  haptic: (kind?: 'light' | 'success' | 'warning') => void;
  hapticSignal: { kind: 'light' | 'success' | 'warning'; n: number } | null;
}

const RouterCtx = createContext<RouterValue | null>(null);

let keySeq = 0;
const mk = (name: string, params?: Record<string, string>): Route => ({ name, params, key: `${name}-${++keySeq}` });

export function useRouter(): RouterValue {
  const v = useContext(RouterCtx);
  if (!v) throw new Error('useRouter must be used inside a PaRouter');
  return v;
}

/** Live router for the prototype. */
export function LiveRouter({ initial, initialParams, children, onNavigate }: { initial: string; initialParams?: Record<string, string>; children: React.ReactNode; onNavigate?: (r: Route) => void }) {
  const [stack, setStack] = useState<Route[]>(() => [mk(initial, initialParams)]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [hapticSignal, setHapticSignal] = useState<RouterValue['hapticSignal']>(null);
  const toastSeq = useRef(0);
  const top = stack[stack.length - 1];
  useEffect(() => {
    onNavigate?.(top);
  }, [onNavigate, top]);

  const apply = useCallback((fn: (s: Route[]) => Route[]) => setStack(fn), []);

  const push = useCallback((name: string, params?: Record<string, string>) => apply((s) => [...s, mk(name, params)]), [apply]);
  const replace = useCallback((name: string, params?: Record<string, string>) => apply((s) => [...s.slice(0, -1), mk(name, params)]), [apply]);
  const back = useCallback(() => apply((s) => (s.length > 1 ? s.slice(0, -1) : s)), [apply]);
  const reset = useCallback((name: string, params?: Record<string, string>) => apply(() => [mk(name, params)]), [apply]);
  const tab = useCallback((t: TabKey) => apply(() => [mk(TAB_ROUTES[t])]), [apply]);
  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const toast = useCallback(
    (message: string, tone: Toast['tone'] = 'default', action?: Toast['action']) => {
      const id = ++toastSeq.current;
      setToasts((t) => [...t.slice(-1), { id, message, tone, action }]);
      window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), action ? 5000 : 3200);
    },
    []
  );
  const haptic = useCallback((kind: 'light' | 'success' | 'warning' = 'light') => setHapticSignal((h) => ({ kind, n: (h?.n ?? 0) + 1 })), []);

  const value = useMemo<RouterValue>(
    () => ({ mode: 'live', current: stack[stack.length - 1], stack, canGoBack: stack.length > 1, push, replace, back, reset, tab, toast, toasts, dismissToast, haptic, hapticSignal }),
    [back, dismissToast, haptic, hapticSignal, push, replace, reset, stack, tab, toast, toasts]
  );
  return <RouterCtx.Provider value={value}>{children}</RouterCtx.Provider>;
}

const noop = () => {};

/** Static router for gallery frames: renders one screen, navigation does nothing. */
export function StaticRouter({ name, params, canGoBack = true, children }: { name: string; params?: Record<string, string>; canGoBack?: boolean; children: React.ReactNode }) {
  const value = useMemo<RouterValue>(() => {
    const r: Route = { name, params, key: name };
    return {
      mode: 'static', current: r, stack: canGoBack ? [r, r] : [r], canGoBack,
      push: noop, replace: noop, back: noop, reset: noop, tab: noop, toast: noop, toasts: [], dismissToast: noop, haptic: noop, hapticSignal: null,
    };
  }, [canGoBack, name, params]);
  return <RouterCtx.Provider value={value}>{children}</RouterCtx.Provider>;
}

/** Route params helper. */
export function useParams(): Record<string, string> {
  return useRouter().current.params ?? {};
}
