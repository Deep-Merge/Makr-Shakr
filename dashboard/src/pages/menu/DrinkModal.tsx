import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { Bot, ChevronLeft, ChevronRight, Flame, Info, Star, X } from "lucide-react";
import type { Drink, RobotRequest } from "../../data/types";
import { isLive } from "../../data/api";
import { hourly } from "../../lib/analytics";
import { fmtDuration, fmtHour, fmtMoney, fmtNum, fmtPct } from "../../lib/format";
import { usePresence } from "../../lib/motion";
import { scroller } from "../../lib/scroll";
import { Segmented, SourceBadge, Toggle } from "../../components/ui";
import { CHART, ChartTooltip } from "../../components/charts";
import { categoryStyle, INGREDIENT_COLORS, type DrinkSales } from "./shared";

type Tab = "recipe" | "performance" | "integration";

interface Props {
  drink: Drink | null; // null = closed
  sales: DrinkSales;
  requests: RobotRequest[];
  enabled: boolean;
  busy: boolean;
  salesLoading: boolean;
  position?: { index: number; total: number };
  preload?: string[]; // photos of the previous/next drinks, decoded ahead of time
  onPrev?: () => void;
  onNext?: () => void;
  onToggle: (v: boolean) => void;
  onClose: () => void;
}

/** Premium drink detail: centred two-panel modal with photo, tabs and prev/next. */
export function DrinkModal(props: Props) {
  const open = !!props.drink;
  const [mounted, phase] = usePresence(open, 170);
  // Keep showing the last drink while the exit animation plays.
  const last = useRef<Props>(props);
  if (props.drink) last.current = props;
  const p = props.drink ? props : last.current;

  useEffect(() => {
    if (!open) return;
    scroller.lock();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") props.onClose();
      else if (e.key === "ArrowLeft") props.onPrev?.();
      else if (e.key === "ArrowRight") props.onNext?.();
    };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); scroller.unlock(); };
  }, [open, props.onClose, props.onPrev, props.onNext]);

  if (!mounted || !p.drink) return null;
  // Portal to <body>: an animated ancestor (page entrance) would otherwise become the
  // containing block for `position: fixed` and trap the modal inside the page.
  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center p-0 sm:p-6">
      <div className={clsx("absolute inset-0 bg-[#030406]/80", phase === "in" ? "overlay-in" : "overlay-out")} onClick={props.onClose} />
      <ModalBody {...p} drink={p.drink} phase={phase} />
    </div>,
    document.body,
  );
}

function ModalBody({ drink, sales, requests, enabled, busy, salesLoading, position, preload, onPrev, onNext, onToggle, onClose, phase }: Props & { drink: Drink; phase: "in" | "out" }) {
  const [tab, setTab] = useState<Tab>("recipe");
  const contentRef = useRef<HTMLDivElement>(null);
  useEffect(() => { contentRef.current?.scrollTo({ top: 0 }); }, [drink.id]);
  const photos = usePhotoCrossfade(drink.image);
  useEffect(() => { preload?.forEach(decodeImage); }, [preload?.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps

  const hours = useMemo(() => hourly(requests.filter((r) => r.drinkId === drink.id))
    .filter((h) => h.hour >= 11 || h.hour < 3)
    .map((h) => ({ x: h.label, hour: h.hour, drinks: h.drinks })), [drink.id, requests]);
  const peak = hours.reduce((b, h) => (h.drinks > (b?.drinks ?? 0) ? h : b), null as null | (typeof hours)[number]);
  const totalMl = drink.ingredients.reduce((s, i) => s + i.ml, 0);
  const sample = !isLive("catalog");

  return (
    <div role="dialog" aria-modal="true" aria-label={drink.displayName}
      className={clsx(
        "relative flex h-full w-full flex-col overflow-hidden bg-ink-900 shadow-[0_50px_120px_-30px_rgba(0,0,0,.95)] sm:h-auto sm:max-h-[min(860px,92vh)] lg:h-[min(780px,90vh)] sm:max-w-[1040px] sm:rounded-[28px] sm:border sm:border-white/[0.07] lg:flex-row",
        phase === "in" ? "modal-in" : "modal-out", "will-change-transform",
      )}>
      {/* ── Photo panel ─────────────────────────────── */}
      <div className={clsx("relative h-[260px] shrink-0 overflow-hidden bg-ink-850 sm:h-[320px] lg:h-auto lg:w-[44%]", !enabled && "grayscale-[65%]")}>
        {photos.layers.map((l, i) => (
          <img key={l.key} src={l.src} alt={i === photos.layers.length - 1 ? drink.displayName : ""} decoding="async" draggable={false}
            onAnimationEnd={photos.settle}
            className={clsx("absolute inset-0 h-full w-full object-cover", l.fade && "photo-in")} />
        ))}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-black/30" />
        <div className="absolute inset-0 hidden bg-gradient-to-r from-transparent via-transparent to-ink-900/60 lg:block" />
        <div className="absolute left-5 top-5 flex flex-wrap gap-2">
          <span className="chip backdrop-blur-md" style={categoryStyle(drink.category)}>{drink.category}</span>
          {drink.featured && <span className="chip border-gold-400/40 bg-black/40 text-gold-200 backdrop-blur-md"><Star size={11} className="fill-current" /> Featured</span>}
          {!enabled && <span className="chip border-bad/40 bg-black/50 text-bad backdrop-blur-md">86'd</span>}
        </div>
        <div className="absolute inset-x-5 bottom-5 flex items-end justify-between gap-4">
          <div className="text-xs leading-relaxed text-ink-200">
            <div className="label !text-ink-300">Glass</div>
            <div className="mt-0.5 text-sm text-white">{drink.glass}</div>
          </div>
          {position && (
            <div className="flex items-center gap-1.5">
              <button onClick={onPrev} aria-label="Previous drink" className="grid h-9 w-9 place-items-center rounded-full bg-black/45 text-white ring-1 ring-white/15 backdrop-blur-md hover:bg-black/65"><ChevronLeft size={17} /></button>
              <span className="min-w-[44px] text-center text-[11px] tabular-nums text-ink-200">{position.index + 1} / {position.total}</span>
              <button onClick={onNext} aria-label="Next drink" className="grid h-9 w-9 place-items-center rounded-full bg-black/45 text-white ring-1 ring-white/15 backdrop-blur-md hover:bg-black/65"><ChevronRight size={17} /></button>
            </div>
          )}
        </div>
      </div>

      {/* ── Content panel ───────────────────────────── */}
      <div ref={contentRef} className="relative min-h-0 flex-1 overflow-y-auto">
        <button onClick={onClose} aria-label="Close"
          className="absolute right-5 top-5 z-10 grid h-9 w-9 place-items-center rounded-full bg-white/[0.04] text-ink-200 ring-1 ring-white/10 hover:bg-white/[0.09] hover:text-white">
          <X size={16} />
        </button>

        <div className="px-7 pb-7 pt-7 sm:px-9 sm:pt-9">
          {/* Title block */}
          <div key={drink.id} className="swap-in pr-12">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-ink-400">
              {drink.category} <span className="text-ink-600">·</span> {fmtPct(drink.abv, 1)} ABV <SourceBadge domain="catalog" />
            </div>
            <h2 className="mt-3 font-serif text-[40px] font-semibold leading-[1.02] tracking-[-0.01em] text-white">{drink.displayName}</h2>
            <div className="mt-3 flex items-baseline gap-3">
              <span className="gold-text font-display text-3xl font-semibold tabular-nums">{fmtMoney(drink.price, true)}</span>
              <span className="text-xs text-ink-400">Toast menu price</span>
            </div>
            <p className="mt-5 max-w-prose text-[15px] leading-relaxed text-ink-200">{drink.description}</p>
          </div>

          {/* Robot menu */}
          <div className="mt-6 flex items-center justify-between gap-4 rounded-2xl border border-white/[0.06] bg-gradient-to-r from-white/[0.035] to-transparent px-4 py-3.5">
            <div className="flex items-center gap-3">
              <span className={clsx("grid h-9 w-9 place-items-center rounded-xl ring-1", enabled ? "bg-gold-400/10 text-gold-300 ring-gold-400/20" : "bg-white/[0.04] text-ink-400 ring-white/10")}><Bot size={17} /></span>
              <div>
                <div className="text-sm font-medium text-ink-100">{enabled ? "On the robot menu" : "86'd from the robot"}</div>
                <div className="text-xs text-ink-400">{enabled ? "Toast orders are sent to Makr Shakr." : "Toast orders are held, not sent."}</div>
              </div>
            </div>
            <Toggle checked={enabled} onChange={onToggle} disabled={busy} label="On robot menu" />
          </div>

          {/* Tabs */}
          <div className="mt-7">
            <Segmented size="sm" value={tab} onChange={setTab} options={[
              { value: "recipe", label: "Recipe" },
              { value: "performance", label: "Performance" },
              { value: "integration", label: "Integration" },
            ]} />
          </div>

          <div key={tab} className="swap-in mt-5">
            {tab === "recipe" && (
              <div>
                <div className="flex h-2 w-full gap-[3px] overflow-hidden rounded-full">
                  {drink.ingredients.map((ing, i) => (
                    <div key={ing.name} className="h-full rounded-full" title={`${ing.name} · ${ing.ml} ml`}
                      style={{ width: `${totalMl ? (ing.ml / totalMl) * 100 : 0}%`, background: INGREDIENT_COLORS[i % INGREDIENT_COLORS.length] }} />
                  ))}
                </div>
                <ul className="mt-4 divide-y divide-white/[0.05]">
                  {drink.ingredients.map((ing, i) => (
                    <li key={ing.name} className="flex items-center gap-3 py-3">
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: INGREDIENT_COLORS[i % INGREDIENT_COLORS.length] }} />
                      <span className="flex-1 text-sm text-ink-100">{ing.name}</span>
                      {ing.abv > 0 && <span className="text-[11px] tabular-nums text-ink-400">{fmtPct(ing.abv)} ABV</span>}
                      <span className="w-16 text-right text-sm tabular-nums text-ink-200">{fmtNum(ing.ml)} ml</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-2 flex items-center justify-between border-t border-white/[0.07] pt-3 text-xs text-ink-400">
                  <span>Garnish · <span className="text-ink-200">{drink.garnish}</span></span>
                  <span className="tabular-nums">{fmtNum(totalMl)} ml total</span>
                </div>
              </div>
            )}

            {tab === "performance" && (
              <div>
                <div className="flex items-center gap-2 text-xs text-ink-400">Last 30 business days <SourceBadge domain="sales" /></div>
                <div className="mt-3 grid grid-cols-3 divide-x divide-white/[0.06] rounded-2xl border border-white/[0.06] bg-white/[0.02]">
                  {[
                    { l: "Drinks made", v: fmtNum(sales.units) },
                    { l: "Revenue", v: fmtMoney(sales.revenue) },
                    { l: "Order → delivery", v: sales.units ? fmtDuration(sales.avgDeliverySec) : "—" },
                  ].map((s) => (
                    <div key={s.l} className="px-4 py-4">
                      <div className="label">{s.l}</div>
                      {salesLoading ? <div className="skeleton mt-2 h-6 w-16" /> : <div className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-white">{s.v}</div>}
                    </div>
                  ))}
                </div>
                <div className="mt-5 flex items-center justify-between text-xs">
                  <span className="text-ink-300">Popularity by hour</span>
                  {peak && <span className="flex items-center gap-1 text-ink-300"><Flame size={12} className="text-gold-300" /> Busiest at {fmtHour(peak.hour)}</span>}
                </div>
                <div className="mt-2 h-36">
                  {salesLoading ? <div className="skeleton h-full" /> : (
                    <ResponsiveContainer>
                      <BarChart data={hours} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
                        <defs>
                          <linearGradient id="drinkHourBar" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor={CHART.gold} stopOpacity={0.95} />
                            <stop offset="100%" stopColor={CHART.gold} stopOpacity={0.2} />
                          </linearGradient>
                        </defs>
                        <XAxis dataKey="x" tickLine={false} axisLine={false} interval={1} />
                        <Tooltip cursor={{ fill: "rgba(255,255,255,0.03)" }} content={<ChartTooltip format={(v) => fmtNum(v)} />} />
                        <Bar isAnimationActive={false} dataKey="drinks" name="Drinks" fill="url(#drinkHourBar)" radius={[5, 5, 0, 0]} maxBarSize={20} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            )}

            {tab === "integration" && (
              <div>
                <dl className="divide-y divide-white/[0.05] rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4">
                  {[
                    { k: "Toast item", v: drink.toastName },
                    { k: "Toast item GUID", v: drink.toastItemGuid, mono: true },
                    { k: "Makr Shakr recipe", v: drink.makrRecipeName },
                    { k: "Makr Shakr recipe ID", v: drink.makrRecipeId, mono: true },
                  ].map((r) => (
                    <div key={r.k} className="flex items-center justify-between gap-4 py-3 text-sm">
                      <dt className="text-ink-400">{r.k}</dt>
                      <dd className={clsx("truncate text-right text-ink-100", r.mono && "font-mono text-xs")}>{r.v}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-3 text-xs leading-relaxed text-ink-400">When this item is rung up in Toast, the integration sends this recipe to the robot.</p>
              </div>
            )}
          </div>

          {sample && (
            <div className="mt-7 flex items-start gap-2.5 text-[11px] leading-relaxed text-ink-400">
              <Info size={13} className="mt-0.5 shrink-0" />
              Photo, price and description are samples until Daniel supplies them. The Toast GUID and Makr Shakr recipe ID are the real mapping.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Photo cross-fade ──────────────────────────────────────────────────────

const decoded = new Map<string, Promise<void>>();
/** Load + decode an image once (off the critical path); later shows are instant. */
function decodeImage(src: string): Promise<void> {
  let p = decoded.get(src);
  if (!p) {
    const img = new Image();
    img.decoding = "async";
    img.src = src;
    p = (img.decode ? img.decode() : new Promise<void>((res) => { img.onload = () => res(); img.onerror = () => res(); })).catch(() => {});
    decoded.set(src, p);
  }
  return p;
}

/**
 * Keeps the current photo on screen until the next one is decoded, then fades the
 * new one in on top (no black gap, no decode stall mid-animation). Old layers are
 * dropped once the fade finishes.
 */
function usePhotoCrossfade(src: string) {
  const [layers, setLayers] = useState<{ src: string; key: number; fade: boolean }[]>(() => [{ src, key: 0, fade: false }]);
  const seq = useRef(0);
  useEffect(() => {
    if (layers[layers.length - 1]?.src === src) return;
    let cancelled = false;
    decodeImage(src).then(() => {
      if (cancelled) return;
      setLayers((ls) => [...ls.slice(-1), { src, key: ++seq.current, fade: true }]);
    });
    return () => { cancelled = true; };
  }, [src]); // eslint-disable-line react-hooks/exhaustive-deps
  const settle = () => setLayers((ls) => (ls.length > 1 ? ls.slice(-1) : ls));
  return { layers, settle };
}
