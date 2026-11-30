import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { ArrowDownRight, ArrowUpRight, Minus, X } from "lucide-react";
import type { DataDomain } from "../data/types";
import { isLive } from "../data/api";
import { fmtAgo, fmtDelta } from "../lib/format";
import { useNow } from "../lib/hooks";
import { CountUp, usePresence } from "../lib/motion";
import { scroller } from "../lib/scroll";

export function Card({ className, children, pad = true }: { className?: string; children: ReactNode; pad?: boolean }) {
  return <section className={clsx("card", pad && "card-pad", className)}>{children}</section>;
}

export function CardHeader({ title, sub, right, icon, domain }: { title: ReactNode; sub?: ReactNode; right?: ReactNode; icon?: ReactNode; domain?: DataDomain }) {
  return (
    <header className="mb-5 flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3">
        {icon && (
          <div className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-b from-white/[0.06] to-white/[0.015] text-gold-300 ring-1 ring-white/[0.06]">
            {icon}
          </div>
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="card-title">{title}</h3>
            {domain && <SourceBadge domain={domain} />}
          </div>
          {sub && <p className="card-sub mt-0.5">{sub}</p>}
        </div>
      </div>
      {right && <div className="flex shrink-0 items-center gap-2">{right}</div>}
    </header>
  );
}

/** Quiet indicator of whether a panel is sample or live data — never show a guessed number as real. */
export function SourceBadge({ domain, className }: { domain: DataDomain; className?: string }) {
  const live = isLive(domain);
  return (
    <span
      title={live ? "Live data from the integration service" : "Sample data — switches to live data in its phase"}
      className={clsx(
        "inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-px text-[9.5px] font-semibold uppercase tracking-[0.14em]",
        live ? "bg-ok/10 text-ok" : "bg-white/[0.04] text-ink-400",
        className,
      )}
    >
      <span className={clsx("h-1 w-1 rounded-full", live ? "bg-ok animate-breathe" : "bg-ink-400")} />
      {live ? "Live" : "Sample"}
    </span>
  );
}

export function Delta({ cur, prev, invert = false, suffix }: { cur: number; prev: number; invert?: boolean; suffix?: string }) {
  const d = fmtDelta(cur, prev);
  const good = d.dir === "flat" ? null : (d.dir === "up") !== invert;
  return (
    <span className={clsx("inline-flex items-center gap-0.5 rounded-md px-1 py-px text-xs font-semibold tabular-nums",
      good === null ? "text-ink-300" : good ? "bg-ok/[0.08] text-ok" : "bg-bad/[0.08] text-bad")}>
      {d.dir === "up" ? <ArrowUpRight size={12} /> : d.dir === "down" ? <ArrowDownRight size={12} /> : <Minus size={12} />}
      {d.text}
      {suffix && <span className="ml-1 font-normal text-ink-400">{suffix}</span>}
    </span>
  );
}

export function Stat({ label, value, icon, delta, foot, accent = "gold", loading }: {
  label: string; value: ReactNode; icon: ReactNode; delta?: ReactNode; foot?: ReactNode;
  accent?: "gold" | "ok" | "info" | "violet" | "bad" | "warn"; loading?: boolean;
}) {
  const tone = {
    gold: "from-gold-400/20 to-gold-600/[0.03] text-gold-300 ring-gold-400/15",
    warn: "from-warn/20 to-warn/[0.03] text-warn ring-warn/15",
    ok: "from-ok/20 to-ok/[0.03] text-ok ring-ok/15",
    info: "from-info/20 to-info/[0.03] text-info ring-info/15",
    violet: "from-violet/20 to-violet/[0.03] text-violet ring-violet/15",
    bad: "from-bad/20 to-bad/[0.03] text-bad ring-bad/15",
  }[accent];
  return (
    <div className="card card-pad group flex items-start gap-4">
      <div className={clsx("grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br ring-1 transition-transform duration-200 ease-lux group-hover:scale-[1.06]", tone)}>{icon}</div>
      <div className="min-w-0 flex-1">
        <div className="label">{label}</div>
        {loading ? <div className="skeleton mt-2.5 h-7 w-24" /> : <div className="kpi mt-2"><CountUp value={value} /></div>}
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-300">{delta}{foot}</div>
      </div>
    </div>
  );
}

export function Dot({ tone = "ok", pulse = false }: { tone?: "ok" | "warn" | "bad" | "info" | "muted"; pulse?: boolean }) {
  const c = { ok: "bg-ok", warn: "bg-warn", bad: "bg-bad", info: "bg-info", muted: "bg-ink-400" }[tone];
  return (
    <span className="relative inline-flex h-2.5 w-2.5 shrink-0">
      {pulse && <span className={clsx("absolute inset-0 rounded-full animate-breathe", c)} />}
      <span className={clsx("relative inline-flex h-2.5 w-2.5 rounded-full ring-2 ring-black/30", c)} />
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx("skeleton", className)} />;
}

export function Empty({ icon, title, sub, action }: { icon?: ReactNode; title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center animate-rise">
      {icon && <div className="mb-1 grid h-12 w-12 place-items-center rounded-2xl bg-white/[0.035] text-ink-300 ring-1 ring-white/[0.05]">{icon}</div>}
      <div className="font-display text-sm font-semibold text-ink-100">{title}</div>
      {sub && <div className="max-w-sm text-xs leading-relaxed text-ink-300">{sub}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorNote({ error, onRetry }: { error: Error; onRetry?: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-bad/20 bg-bad/[0.06] px-4 py-3 text-sm text-bad animate-rise">
      <span>{error.message}</span>
      {onRetry && <button className="btn-ghost btn-sm" onClick={onRetry}>Retry</button>}
    </div>
  );
}

/** Segmented control with a gliding selection pill. */
export function Segmented<T extends string>({ value, onChange, options, size = "md" }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; size?: "sm" | "md";
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);
  const measure = () => {
    const el = wrap.current?.querySelector<HTMLButtonElement>(`[data-active="true"]`);
    if (el) setPill({ left: el.offsetLeft, width: el.offsetWidth });
  };
  useLayoutEffect(measure, [value, options.length]);
  useEffect(() => {
    const ro = new ResizeObserver(measure);
    if (wrap.current) ro.observe(wrap.current);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={wrap} className="relative inline-flex rounded-xl border border-white/[0.06] bg-black/30 p-0.5">
      {pill && (
        <span
          className="absolute bottom-0.5 top-0.5 rounded-[10px] bg-gradient-to-b from-ink-600 to-ink-700 shadow-[0_6px_16px_-8px_rgba(0,0,0,.8)] ring-1 ring-white/[0.08] transition-all duration-200 ease-lux"
          style={{ left: pill.left, width: pill.width }}
        />
      )}
      {options.map((o) => (
        <button
          key={o.value}
          data-active={value === o.value}
          onClick={() => onChange(o.value)}
          className={clsx(
            "relative z-10 rounded-[10px] font-medium",
            size === "sm" ? "px-3 py-1 text-xs" : "px-4 py-1.5 text-sm",
            value === o.value ? "text-white" : "text-ink-300 hover:text-ink-100",
            !pill && value === o.value && "bg-ink-700",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, disabled, label }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; label?: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={clsx(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-all duration-200 ease-lux disabled:opacity-40",
        checked ? "border-gold-300/40 bg-gradient-to-b from-gold-300 to-gold-500 shadow-[0_0_18px_-4px_rgba(216,178,106,.6)]" : "border-white/10 bg-ink-700",
      )}
    >
      <span className={clsx("inline-block h-[18px] w-[18px] rounded-full bg-white shadow-md transition-transform duration-200 ease-spring",
        checked ? "translate-x-[22px]" : "translate-x-[3px]")} />
    </button>
  );
}

function useEscape(active: boolean, onClose: () => void, capture = false) {
  useEffect(() => {
    if (!active) return;
    const h = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (capture) e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener("keydown", h, capture);
    return () => window.removeEventListener("keydown", h, capture);
  }, [active, onClose, capture]);
}

export function Drawer({ open, onClose, title, sub, children, width = "max-w-xl" }: {
  open: boolean; onClose: () => void; title: ReactNode; sub?: ReactNode; children: ReactNode; width?: string;
}) {
  const [mounted, phase] = usePresence(open, 180);
  useEscape(open, onClose);
  useEffect(() => {
    if (!open) return;
    scroller.lock();
    return () => scroller.unlock();
  }, [open]);
  if (!mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className={clsx("absolute inset-0 bg-[#030406]/70", phase === "in" ? "overlay-in" : "overlay-out")} onClick={onClose} />
      <aside className={clsx("relative flex h-full w-full flex-col border-l border-white/[0.06] bg-gradient-to-b from-ink-850 to-ink-900 shadow-[0_0_80px_-10px_rgba(0,0,0,.9)]",
        phase === "in" ? "drawer-in" : "drawer-out", width)}>
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.05] px-7 py-6">
          <div className="min-w-0">
            <div className="font-display text-lg font-semibold tracking-tight text-white">{title}</div>
            {sub && <div className="mt-1 text-xs text-ink-300">{sub}</div>}
          </div>
          <button className="btn-ghost btn-sm !rounded-full !p-2" onClick={onClose} aria-label="Close"><X size={15} /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-7 py-6">{children}</div>
      </aside>
    </div>,
    document.body,
  );
}

export function Modal({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode }) {
  const [mounted, phase] = usePresence(open, 140);
  // Capture phase: Escape closes only the modal, not a drawer beneath it.
  useEscape(open, onClose, true);
  if (!mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-[60] grid place-items-center p-4">
      <div className={clsx("absolute inset-0 bg-[#030406]/75", phase === "in" ? "overlay-in" : "overlay-out")} onClick={onClose} />
      <div className={clsx("relative w-full max-w-lg overflow-hidden rounded-[22px] border border-white/[0.07] bg-gradient-to-b from-ink-800 to-ink-900 shadow-[0_40px_90px_-20px_rgba(0,0,0,.9)]",
        phase === "in" ? "modal-in" : "modal-out")}>
        <div className="flex items-center justify-between border-b border-white/[0.05] px-6 py-4">
          <div className="font-display text-base font-semibold text-white">{title}</div>
          <button className="btn-ghost btn-sm !rounded-full !p-2" onClick={onClose} aria-label="Close"><X size={15} /></button>
        </div>
        <div className="px-6 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-white/[0.05] bg-black/10 px-6 py-4">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function PageHeader({ title, sub, right }: { title: ReactNode; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-white">{title}</h1>
        {sub && <p className="mt-2 text-sm text-ink-300">{sub}</p>}
      </div>
      {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
    </div>
  );
}

export function DrinkThumb({ src, alt, size = 40, className }: { src: string; alt: string; size?: number; className?: string }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <span className={clsx("relative inline-block shrink-0 overflow-hidden rounded-xl bg-ink-800 ring-1 ring-white/10", className)} style={{ width: size, height: size }}>
      {src && (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          width={size}
          height={size}
          onLoad={() => setLoaded(true)}
          className={clsx("lux-zoom h-full w-full object-cover", loaded ? "opacity-100 blur-0" : "opacity-0 blur-sm")}
        />
      )}
    </span>
  );
}

export function ProgressBar({ value, color = "#d8b26a", className }: { value: number; color?: string; className?: string }) {
  const [w, setW] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setW(Math.max(2, Math.min(100, value * 100))));
    return () => cancelAnimationFrame(id);
  }, [value]);
  return (
    <div className={clsx("h-1.5 w-full overflow-hidden rounded-full bg-white/[0.05]", className)}>
      <div className="h-full rounded-full transition-[width] duration-500 ease-lux"
        style={{ width: `${w}%`, background: `linear-gradient(90deg, ${color}99, ${color})`, boxShadow: `0 0 10px -2px ${color}88` }} />
    </div>
  );
}

export function KeyValue({ k, v, mono }: { k: ReactNode; v: ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-white/[0.03] py-2.5 text-sm last:border-0">
      <span className="text-ink-300">{k}</span>
      <span className={clsx("text-right text-ink-100", mono && "font-mono text-xs")}>{v}</span>
    </div>
  );
}

/** "12s ago" that ticks on its own — the surrounding page does not re-render. */
export function Ago({ at, every = 1000 }: { at: string | Date; every?: number }) {
  const now = useNow(every);
  return <>{fmtAgo(at, now)}</>;
}
