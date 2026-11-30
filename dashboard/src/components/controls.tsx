/**
 * Premium form controls: Select (searchable listbox), DatePicker (calendar) and
 * Pagination. Popovers render in a portal, anchored to their trigger, flip above it
 * when there is no room below, and close on outside click / Escape / route change.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Search } from "lucide-react";
import { usePresence } from "../lib/motion";
import { useLocalState } from "../lib/hooks";

// ─── Popover ───────────────────────────────────────────────────────────────

function Popover({ anchor, open, onClose, children, align = "start", minWidth, className }: {
  anchor: RefObject<HTMLElement>; open: boolean; onClose: () => void; children: ReactNode;
  align?: "start" | "end"; minWidth?: number; className?: string;
}) {
  const [mounted, phase] = usePresence(open, 120);
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; width: number; up: boolean } | null>(null);

  const place = useCallback(() => {
    const a = anchor.current, b = box.current;
    if (!a) return;
    const r = a.getBoundingClientRect();
    const h = b?.offsetHeight ?? 0, w = Math.max(minWidth ?? 0, r.width);
    const room = window.innerHeight - r.bottom;
    const up = room < h + 12 && r.top > room;
    let left = align === "end" ? r.right - (b?.offsetWidth ?? w) : r.left;
    left = Math.max(8, Math.min(left, window.innerWidth - (b?.offsetWidth ?? w) - 8));
    setPos({ top: up ? r.top - h - 6 : r.bottom + 6, left, width: w, up });
  }, [anchor, align, minWidth]);

  useLayoutEffect(() => { if (mounted) place(); }, [mounted, place]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (box.current?.contains(t) || anchor.current?.contains(t)) return;
      onClose();
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopImmediatePropagation(); onClose(); anchor.current?.focus(); } };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, onClose, place, anchor]);

  if (!mounted) return null;
  return createPortal(
    <div ref={box}
      className={clsx(
        "fixed z-[70] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111319] shadow-[0_24px_60px_-12px_rgba(0,0,0,.85),0_0_0_1px_rgba(0,0,0,.4)]",
        phase === "in" ? "pop-in" : "pop-out", className,
      )}
      style={{
        top: pos?.top ?? -9999, left: pos?.left ?? -9999, minWidth: pos?.width,
        transformOrigin: `${pos?.up ? "bottom" : "top"} ${align === "end" ? "right" : "left"}`,
        visibility: pos ? "visible" : "hidden",
      }}>
      {children}
    </div>,
    document.body,
  );
}

const triggerCls =
  "group inline-flex w-full items-center gap-2.5 rounded-xl border border-white/[0.07] bg-ink-900/70 px-3.5 py-2.5 text-left text-sm text-ink-100 transition-[border-color,box-shadow,background-color] duration-150 hover:border-white/[0.14] hover:bg-ink-900 focus:outline-none focus-visible:border-gold-400/45 focus-visible:shadow-[0_0_0_4px_rgba(216,178,106,0.10)]";

// ─── Select ────────────────────────────────────────────────────────────────

export interface SelectOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode; // thumbnail / dot shown before the label
  hint?: string; // muted text on the right
}

export function Select<T extends string>({ value, onChange, options, ariaLabel, placeholder = "Select…", searchable, className, menuWidth, align }: {
  value: T; onChange: (v: T) => void; options: SelectOption<T>[]; ariaLabel: string;
  placeholder?: string; searchable?: boolean; className?: string; menuWidth?: number; align?: "start" | "end";
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hi, setHi] = useState(0);
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const search = searchable ?? options.length > 8;
  const current = options.find((o) => o.value === value);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? options.filter((o) => o.label.toLowerCase().includes(s)) : options;
  }, [options, q]);

  const close = useCallback(() => setOpen(false), []);
  useEffect(() => {
    if (!open) return;
    setQ("");
    setHi(Math.max(0, options.findIndex((o) => o.value === value)));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (q) setHi(0); }, [q]);
  useEffect(() => {
    if (!open) return;
    const el = list.current?.querySelector<HTMLElement>(`[data-i="${hi}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [hi, open]);

  const pick = (o: SelectOption<T>) => { onChange(o.value); setOpen(false); btn.current?.focus(); };
  const onKey = (e: React.KeyboardEvent) => {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); setOpen(true); }
      return;
    }
    if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(shown.length - 1, h + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); }
    else if (e.key === "Home") { e.preventDefault(); setHi(0); }
    else if (e.key === "End") { e.preventDefault(); setHi(shown.length - 1); }
    else if (e.key === "Enter") { e.preventDefault(); if (shown[hi]) pick(shown[hi]); }
    else if (e.key === "Tab") setOpen(false);
  };

  return (
    <>
      <button ref={btn} type="button" aria-label={ariaLabel} aria-haspopup="listbox" aria-expanded={open}
        onClick={() => setOpen((o) => !o)} onKeyDown={onKey}
        className={clsx(triggerCls, open && "!border-gold-400/45 shadow-[0_0_0_4px_rgba(216,178,106,0.10)]", className)}>
        {current?.icon && <span className="shrink-0">{current.icon}</span>}
        <span className={clsx("min-w-0 flex-1 truncate", !current && "text-ink-400")}>{current?.label ?? placeholder}</span>
        <ChevronDown size={15} className={clsx("shrink-0 text-ink-400 transition-transform duration-200 ease-lux group-hover:text-ink-200", open && "rotate-180 text-gold-300")} />
      </button>
      <Popover anchor={btn} open={open} onClose={close} minWidth={menuWidth} align={align}>
        <div onKeyDown={onKey}>
          {search && (
            <div className="relative border-b border-white/[0.06]">
              <Search size={14} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
              <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…"
                className="w-full bg-transparent py-3 pl-9 pr-3 text-sm text-ink-100 placeholder:text-ink-500 focus:outline-none" />
            </div>
          )}
          <div ref={list} role="listbox" aria-label={ariaLabel} className="max-h-[min(340px,50vh)] overflow-y-auto overscroll-contain p-1.5">
            {shown.length === 0 && <div className="px-3 py-6 text-center text-xs text-ink-400">No matches</div>}
            {shown.map((o, i) => {
              const sel = o.value === value;
              return (
                <div key={o.value} data-i={i} role="option" aria-selected={sel}
                  onPointerMove={() => setHi(i)} onClick={() => pick(o)}
                  className={clsx(
                    "flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition-colors duration-100",
                    i === hi ? "bg-white/[0.06] text-white" : "text-ink-200",
                    sel && "text-gold-100",
                  )}>
                  {o.icon && <span className="shrink-0">{o.icon}</span>}
                  <span className="min-w-0 flex-1 truncate">{o.label}</span>
                  {o.hint && <span className="shrink-0 text-[11px] tabular-nums text-ink-400">{o.hint}</span>}
                  <Check size={14} className={clsx("shrink-0 text-gold-300", !sel && "invisible")} />
                </div>
              );
            })}
          </div>
        </div>
      </Popover>
    </>
  );
}

// ─── DatePicker (business dates "YYYY-MM-DD") ──────────────────────────────

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const ymd = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const parse = (s: string) => { const [y, m, d] = s.split("-").map(Number); return { y, m: m - 1, d }; };
const shiftDay = (s: string, n: number) => {
  const { y, m, d } = parse(s);
  const t = new Date(Date.UTC(y, m, d + n));
  return ymd(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate());
};
const fmtLong = (s: string) => {
  const { y, m, d } = parse(s);
  return new Date(Date.UTC(y, m, d)).toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric", year: "numeric" });
};

export function DatePicker({ value, onChange, min, max, today, ariaLabel = "Date", className, bare }: {
  value: string; onChange: (v: string) => void; min?: string; max?: string; today?: string;
  ariaLabel?: string; className?: string; bare?: boolean; // bare = no border (sits inside a toolbar)
}) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const [view, setView] = useState(() => { const { y, m } = parse(value); return { y, m }; });
  const [focus, setFocus] = useState(value);
  const grid = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  const ok = (s: string) => (!min || s >= min) && (!max || s <= max);
  const clamp = (s: string) => (min && s < min ? min : max && s > max ? max : s);

  useEffect(() => { if (open) { const { y, m } = parse(value); setView({ y, m }); setFocus(value); } }, [open, value]);
  useEffect(() => { if (open) grid.current?.querySelector<HTMLElement>(`[data-d="${focus}"]`)?.focus({ preventScroll: true }); }, [focus, open, view]);

  const first = new Date(Date.UTC(view.y, view.m, 1)).getUTCDay();
  const days = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
  const cells = Array.from({ length: 42 }, (_, i) => {
    const t = new Date(Date.UTC(view.y, view.m, i - first + 1));
    return { s: ymd(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()), d: t.getUTCDate(), inMonth: i >= first && i < first + days };
  });
  const rows = cells[35].inMonth ? 6 : 5;
  const monthKey = (y: number, m: number) => y * 12 + m;
  const canPrev = !min || monthKey(view.y, view.m) > monthKey(parse(min).y, parse(min).m);
  const canNext = !max || monthKey(view.y, view.m) < monthKey(parse(max).y, parse(max).m);
  const stepMonth = (n: number) => setView((v) => { const k = v.y * 12 + v.m + n; return { y: Math.floor(k / 12), m: k % 12 }; });

  const pick = (s: string) => { if (!ok(s)) return; onChange(s); setOpen(false); btn.current?.focus(); };
  const moveFocus = (n: number) => {
    const s = clamp(shiftDay(focus, n));
    setFocus(s);
    const { y, m } = parse(s);
    setView({ y, m });
  };
  const onGridKey = (e: React.KeyboardEvent) => {
    const map: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (e.key in map) { e.preventDefault(); moveFocus(map[e.key]); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(focus); }
  };

  const yesterday = today ? shiftDay(today, -1) : undefined;
  return (
    <>
      <button ref={btn} type="button" aria-label={ariaLabel} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className={clsx(triggerCls, bare && "!w-auto !border-transparent !bg-transparent !px-3 !py-1.5 hover:!bg-white/[0.04]", open && !bare && "!border-gold-400/45", open && bare && "!bg-white/[0.05]", className)}>
        <CalendarDays size={15} className={clsx("shrink-0 transition-colors", open ? "text-gold-300" : "text-ink-400 group-hover:text-ink-200")} />
        <span className="whitespace-nowrap tabular-nums">{fmtLong(value)}</span>
        {value === today && <span className="rounded-md bg-gold-400/15 px-1.5 py-px text-[10px] font-semibold uppercase tracking-wider text-gold-200">Today</span>}
      </button>
      <Popover anchor={btn} open={open} onClose={close} align="end">
        <div role="dialog" aria-label={ariaLabel} className="w-[300px] p-4">
          <div className="mb-3 flex items-center justify-between">
            <button type="button" onClick={() => stepMonth(-1)} disabled={!canPrev} aria-label="Previous month"
              className="grid h-8 w-8 place-items-center rounded-lg text-ink-300 transition hover:bg-white/[0.06] hover:text-white disabled:pointer-events-none disabled:opacity-25"><ChevronLeft size={16} /></button>
            <div key={`${view.y}-${view.m}`} className="swap-in font-display text-sm font-semibold text-white">{MONTHS[view.m]} <span className="text-ink-400">{view.y}</span></div>
            <button type="button" onClick={() => stepMonth(1)} disabled={!canNext} aria-label="Next month"
              className="grid h-8 w-8 place-items-center rounded-lg text-ink-300 transition hover:bg-white/[0.06] hover:text-white disabled:pointer-events-none disabled:opacity-25"><ChevronRight size={16} /></button>
          </div>
          <div className="grid grid-cols-7 pb-1">
            {WEEKDAYS.map((w) => <div key={w} className="py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-ink-500">{w}</div>)}
          </div>
          <div ref={grid} key={`${view.y}-${view.m}`} onKeyDown={onGridKey} className="swap-in grid grid-cols-7 gap-0.5">
            {cells.slice(0, rows * 7).map((c) => {
              const sel = c.s === value, isToday = c.s === today, enabled = ok(c.s);
              return (
                <button key={c.s} type="button" data-d={c.s} tabIndex={c.s === focus ? 0 : -1} disabled={!enabled}
                  onClick={() => pick(c.s)} aria-label={fmtLong(c.s)} aria-pressed={sel}
                  className={clsx(
                    "relative grid h-9 place-items-center rounded-xl text-[13px] tabular-nums transition-colors duration-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400/50",
                    sel ? "bg-gradient-to-b from-gold-300 to-gold-500 font-semibold text-ink-950 shadow-[0_6px_16px_-6px_rgba(216,178,106,.7)]"
                      : enabled ? clsx("hover:bg-white/[0.07] hover:text-white", c.inMonth ? "text-ink-100" : "text-ink-500")
                        : "cursor-default text-ink-700",
                  )}>
                  {c.d}
                  {isToday && !sel && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-gold-400" />}
                </button>
              );
            })}
          </div>
          {today && (
            <div className="mt-3 flex gap-1.5 border-t border-white/[0.06] pt-3">
              {[{ l: "Today", s: today }, { l: "Yesterday", s: yesterday! }, { l: "Last week", s: shiftDay(today, -7) }].map((x) => (
                <button key={x.l} type="button" onClick={() => pick(x.s)} disabled={!ok(x.s)}
                  className={clsx("flex-1 rounded-lg px-2 py-1.5 text-xs font-medium transition disabled:opacity-30",
                    value === x.s ? "bg-gold-400/15 text-gold-200" : "text-ink-300 hover:bg-white/[0.06] hover:text-white")}>{x.l}</button>
              ))}
            </div>
          )}
        </div>
      </Popover>
    </>
  );
}

// ─── Pagination ────────────────────────────────────────────────────────────

/**
 * Page state that resets to page 1 when `resetKey` changes and stays in range.
 * The rows-per-page choice is remembered per table (localStorage `ic.rows.<table>`).
 */
export function usePagination<T>(items: T[], resetKey: unknown, table: string, defaultSize = 25) {
  const [page, setPage] = useState(1);
  const [size, setSize] = useLocalState<number>(`ic.rows.${table}`, defaultSize);
  useEffect(() => { setPage(1); }, [resetKey, size]); // eslint-disable-line react-hooks/exhaustive-deps
  const pages = Math.max(1, Math.ceil(items.length / size));
  const cur = Math.min(page, pages);
  const slice = useMemo(() => items.slice((cur - 1) * size, cur * size), [items, cur, size]);
  return { page: cur, pages, size, setPage, setSize, slice, total: items.length, defaultSize };
}

function pageList(page: number, pages: number): (number | "…")[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const set = new Set([1, pages, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((n) => set.add(n));
  if (page >= pages - 2) [pages - 3, pages - 2, pages - 1].forEach((n) => set.add(n));
  const nums = [...set].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  nums.forEach((n, i) => { if (i && n - nums[i - 1] > 1) out.push("…"); out.push(n); });
  return out;
}

/**
 * Page bar under a table. Hidden while everything fits on one page at the default
 * size, so short tables stay clean; appears by itself once a table grows.
 */
export function Pagination({ page, pages, size, total, setPage, setSize, defaultSize = 25, sizes = [10, 25, 50, 100], noun = "rows", onPageChange }: {
  page: number; pages: number; size: number; total: number; setPage: (p: number) => void; setSize: (s: number) => void;
  defaultSize?: number; sizes?: number[]; noun?: string; onPageChange?: () => void;
}) {
  if (total <= Math.min(size, defaultSize)) return null;
  const go = (p: number) => { setPage(Math.max(1, Math.min(pages, p))); onPageChange?.(); };
  const from = (page - 1) * size + 1, to = Math.min(total, page * size);
  const navBtn = "grid h-8 w-8 place-items-center rounded-lg text-ink-300 transition hover:bg-white/[0.06] hover:text-white disabled:pointer-events-none disabled:opacity-25";
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.05] px-5 py-3.5">
      <div className="flex items-center gap-3 text-xs text-ink-400">
        <span className="tabular-nums"><span className="text-ink-100">{from}–{to}</span> of {total.toLocaleString()} {noun}</span>
        <span className="hidden h-4 w-px bg-white/[0.08] sm:block" />
        <span className="hidden items-center gap-2 sm:flex">
          Rows per page
          <Select ariaLabel="Rows per page" value={String(size)} onChange={(v) => setSize(Number(v))} searchable={false} menuWidth={88}
            className="!w-[76px] !rounded-lg !px-2.5 !py-1.5 !text-xs" options={sizes.map((s) => ({ value: String(s), label: String(s) }))} />
        </span>
      </div>
      {pages > 1 && (
        <nav className="flex items-center gap-0.5" aria-label="Pagination">
          <button className={clsx(navBtn, "hidden sm:grid")} onClick={() => go(1)} disabled={page === 1} aria-label="First page"><ChevronsLeft size={15} /></button>
          <button className={navBtn} onClick={() => go(page - 1)} disabled={page === 1} aria-label="Previous page"><ChevronLeft size={15} /></button>
          {pageList(page, pages).map((p, i) => p === "…" ? (
            <span key={`e${i}`} className="w-6 text-center text-xs text-ink-500">…</span>
          ) : (
            <button key={p} onClick={() => go(p)} aria-current={p === page ? "page" : undefined}
              className={clsx("h-8 min-w-[32px] rounded-lg px-2 text-xs font-medium tabular-nums transition-colors duration-150",
                p === page ? "bg-gold-400/15 text-gold-100 ring-1 ring-gold-400/30" : "text-ink-300 hover:bg-white/[0.06] hover:text-white")}>
              {p}
            </button>
          ))}
          <button className={navBtn} onClick={() => go(page + 1)} disabled={page === pages} aria-label="Next page"><ChevronRight size={15} /></button>
          <button className={clsx(navBtn, "hidden sm:grid")} onClick={() => go(pages)} disabled={page === pages} aria-label="Last page"><ChevronsRight size={15} /></button>
        </nav>
      )}
    </div>
  );
}
