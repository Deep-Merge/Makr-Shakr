/**
 * Motion primitives. Everything respects prefers-reduced-motion.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

export const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const easeOutExpo = (t: number) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t));

/**
 * Animated number text. Accepts an already formatted string ("$2,879", "99.5%",
 * "190") and tweens its single numeric part from the previous value, keeping the
 * prefix, suffix, grouping and decimals. Strings with several numbers ("4m 7s")
 * or no number render as-is.
 */
export function CountUp({ value, duration = 1100 }: { value: ReactNode; duration?: number }) {
  const text = typeof value === "string" || typeof value === "number" ? String(value) : null;
  const parsed = text ? parseNumeric(text) : null;
  const [shown, setShown] = useState<string | null>(() => (parsed ? parsed.format(0) : text));
  const from = useRef(0);
  const raf = useRef(0);

  useEffect(() => {
    if (!parsed) { setShown(text); return; }
    const start = from.current;
    const end = parsed.value;
    if (reducedMotion() || start === end) { setShown(parsed.format(end)); from.current = end; return; }
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      const v = start + (end - start) * easeOutExpo(p);
      setShown(parsed.format(v));
      if (p < 1) raf.current = requestAnimationFrame(tick);
      else from.current = end;
    };
    raf.current = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf.current); from.current = end; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  if (!text) return <>{value}</>;
  return <>{shown}</>;
}

function parseNumeric(s: string) {
  const matches = s.match(/-?\d[\d,]*(\.\d+)?/g);
  if (!matches || matches.length !== 1) return null;
  const m = s.match(/^(.*?)(-?\d[\d,]*)(\.\d+)?(.*)$/);
  if (!m) return null;
  const [, prefix, intPart, decPart = "", suffix] = m;
  // Times, dates and versions are labels, not quantities — never count them up.
  if (/\b(AM|PM)\b|:|\/|\bv\d/i.test(s)) return null;
  const decimals = decPart ? decPart.length - 1 : 0;
  const grouped = intPart.includes(",");
  const value = parseFloat((intPart + decPart).replace(/,/g, ""));
  if (!isFinite(value)) return null;
  const nf = new Intl.NumberFormat("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: grouped });
  return { value, format: (v: number) => `${prefix}${nf.format(v)}${suffix}` };
}

/**
 * Keeps an element mounted while its exit animation plays.
 * Returns [mounted, phase] where phase is "in" | "out".
 */
export function usePresence(open: boolean, exitMs = 300): [boolean, "in" | "out"] {
  const [mounted, setMounted] = useState(open);
  const [phase, setPhase] = useState<"in" | "out">("in");
  useEffect(() => {
    if (open) { setMounted(true); setPhase("in"); return; }
    if (!mounted) return;
    setPhase("out");
    const t = setTimeout(() => setMounted(false), reducedMotion() ? 0 : exitMs);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  return [mounted, phase];
}

/**
 * Staggers every .card inside the container: each new card gets an increasing
 * --stagger delay so a page assembles itself top-to-bottom instead of popping in.
 * Cards that mount later (after data loads) continue the sequence briefly.
 */
export function useStagger(key: string, step = 60, max = 540) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const calm = reducedMotion();
    let i = 0;
    const started = performance.now();

    // Cards below the fold wait, then glide in as they enter the viewport.
    const io = new IntersectionObserver((entries) => {
      let n = 0;
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const el = e.target as HTMLElement;
        el.style.setProperty("--stagger", `${Math.min(n * 80, 320)}ms`); // cards in the same row cascade
        el.dataset.reveal = "shown";
        io.unobserve(el);
        n++;
      }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.06 });

    const assign = () => {
      const fresh = root.querySelectorAll<HTMLElement>(".card:not([data-staggered])");
      const elapsed = performance.now() - started;
      fresh.forEach((el) => {
        el.dataset.staggered = "1";
        const top = el.getBoundingClientRect().top;
        if (!calm && elapsed < 1500 && top > window.innerHeight * 0.92) {
          el.dataset.reveal = "pending";
          io.observe(el);
          return;
        }
        const d = elapsed > 1500 ? 0 : Math.min(max, i * step);
        el.style.setProperty("--stagger", `${d}ms`);
        i++;
      });
    };
    // Cards left waiting by a previous run of this effect (React StrictMode runs it twice)
    // must be observed again, or they would stay invisible.
    root.querySelectorAll<HTMLElement>('.card[data-reveal="pending"]').forEach((el) => io.observe(el));
    assign();
    const mo = new MutationObserver(assign);
    mo.observe(root, { childList: true, subtree: true });
    return () => { mo.disconnect(); io.disconnect(); };
  }, [key, step, max]);
  return ref;
}

/**
 * Re-render on an interval — but only the component that calls it. Use for the
 * small "12s ago" labels so whole pages (and their charts) don't redraw every second.
 */
export function useTick(ms: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}
