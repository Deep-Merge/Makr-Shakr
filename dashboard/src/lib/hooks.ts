import { useCallback, useEffect, useRef, useState } from "react";
import { clock } from "../data/clock";

export interface Query<T> {
  data: T | undefined;
  loading: boolean;
  error: Error | null;
  reload: () => void;
  updatedAt: number | null;
}

/**
 * Minimal data hook: loads on mount / when deps change, optional polling.
 * Keeps the previous data while refreshing so panels never flash empty.
 */
export function useApi<T>(fn: () => Promise<T>, deps: unknown[] = [], opts: { refreshMs?: number } = {}): Query<T> {
  const [data, setData] = useState<T>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const seq = useRef(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const load = useCallback(() => {
    const id = ++seq.current;
    setLoading(true);
    fnRef.current()
      .then((d) => { if (id === seq.current) { setData(d); setError(null); setUpdatedAt(Date.now()); } })
      .catch((e: Error) => { if (id === seq.current) setError(e); })
      .finally(() => { if (id === seq.current) setLoading(false); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!opts.refreshMs) return;
    const t = setInterval(load, opts.refreshMs);
    return () => clearInterval(t);
  }, [load, opts.refreshMs]);

  return { data, loading, error, reload: load, updatedAt };
}

/** Dashboard clock that re-renders every `ms`. */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(clock.now());
  useEffect(() => {
    const t = setInterval(() => setNow(clock.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export function useLocalState<T>(key: string, initial: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => {
    try { const s = localStorage.getItem(key); return s ? (JSON.parse(s) as T) : initial; } catch { return initial; }
  });
  const set = useCallback((next: T) => { setV(next); localStorage.setItem(key, JSON.stringify(next)); }, [key]);
  return [v, set];
}
