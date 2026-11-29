import { useMemo } from "react";
import clsx from "clsx";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Bot, Clock, DollarSign, Droplet, Flame, GlassWater, Info, Martini, Percent, Sparkles, Star, Timer } from "lucide-react";
import type { Drink, RobotRequest } from "../../data/types";
import { isLive } from "../../data/api";
import { hourly } from "../../lib/analytics";
import { fmtDuration, fmtHour, fmtMoney, fmtNum, fmtPct } from "../../lib/format";
import { Drawer, KeyValue, SourceBadge, Toggle } from "../../components/ui";
import { CHART, ChartTooltip } from "../../components/charts";
import { categoryStyle, INGREDIENT_COLORS, type DrinkSales } from "./shared";

export function DrinkDrawer({ drink, sales, requests, enabled, busy, onToggle, onClose, salesLoading }: {
  drink: Drink | null;
  sales: DrinkSales;
  requests: RobotRequest[];
  enabled: boolean;
  busy: boolean;
  salesLoading: boolean;
  onToggle: (v: boolean) => void;
  onClose: () => void;
}) {
  const hours = useMemo(() => {
    if (!drink) return [];
    return hourly(requests.filter((r) => r.drinkId === drink.id))
      .filter((h) => h.hour >= 11 || h.hour < 3)
      .map((h) => ({ x: h.label, hour: h.hour, drinks: h.drinks }));
  }, [drink, requests]);

  if (!drink) return null;
  const totalMl = drink.ingredients.reduce((s, i) => s + i.ml, 0);
  const peak = hours.reduce((b, h) => (h.drinks > (b?.drinks ?? 0) ? h : b), null as null | (typeof hours)[number]);
  const sampleContent = !isLive("catalog");

  return (
    <Drawer open onClose={onClose} width="max-w-2xl" title={drink.displayName}
      sub={<span className="flex items-center gap-2">{drink.category} · {drink.glass} <SourceBadge domain="catalog" /></span>}>
      <div className="space-y-6">
        {/* Hero */}
        <div className={clsx("relative aspect-[16/9] overflow-hidden rounded-2xl ring-1 ring-white/10", !enabled && "grayscale-[60%]")}>
          <img src={drink.image} alt={drink.displayName} className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/20 to-transparent" />
          <div className="absolute left-4 top-4 flex flex-wrap gap-2">
            <span className="chip backdrop-blur" style={categoryStyle(drink.category)}>{drink.category}</span>
            {drink.featured && <span className="chip border-gold-400/40 bg-ink-950/60 text-gold-300 backdrop-blur"><Star size={11} className="fill-current" /> Featured</span>}
            {!enabled && <span className="chip border-bad/40 bg-ink-950/70 text-bad backdrop-blur">86'd</span>}
          </div>
          <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3">
            <div className="min-w-0">
              <div className="truncate font-display text-2xl font-semibold text-white">{drink.displayName}</div>
              <div className="mt-0.5 text-xs text-ink-200">{fmtPct(drink.abv, 1)} ABV · {drink.glass}</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-ink-950/70 px-3 py-1.5 font-display text-xl font-semibold tabular-nums text-gold-300 backdrop-blur">
              {fmtMoney(drink.price, true)}
            </div>
          </div>
        </div>

        <p className="text-sm leading-relaxed text-ink-200">{drink.description}</p>

        {/* Robot menu toggle */}
        <div className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-lg bg-white/[0.04] text-gold-300"><Bot size={17} /></div>
            <div>
              <div className="text-sm font-medium text-ink-100">On robot menu</div>
              <div className="text-xs text-ink-300">{enabled ? "Toast orders for this drink are sent to the robot." : "86'd — Toast orders are held, not sent to the robot."}</div>
            </div>
          </div>
          <Toggle checked={enabled} onChange={onToggle} disabled={busy} label="On robot menu" />
        </div>

        {/* Facts */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { l: "Price", v: fmtMoney(drink.price, true), i: <DollarSign size={14} /> },
            { l: "ABV", v: fmtPct(drink.abv, 1), i: <Percent size={14} /> },
            { l: "Glass", v: drink.glass, i: <GlassWater size={14} /> },
            { l: "Garnish", v: drink.garnish, i: <Sparkles size={14} /> },
          ].map((f) => (
            <div key={f.l} className="rounded-xl border border-white/[0.05] bg-white/[0.02] px-3 py-2.5">
              <div className="label flex items-center gap-1.5">{f.i}{f.l}</div>
              <div className="mt-1 text-sm font-medium text-ink-100">{f.v}</div>
            </div>
          ))}
        </div>

        {/* Ingredients */}
        <section>
          <div className="mb-2 flex items-center justify-between">
            <div className="card-title flex items-center gap-2"><Droplet size={15} className="text-gold-300" /> Recipe pour</div>
            <span className="text-xs tabular-nums text-ink-300">{fmtNum(totalMl)} ml total</span>
          </div>
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-white/[0.05]">
            {drink.ingredients.map((ing, i) => (
              <div key={ing.name} title={`${ing.name} · ${ing.ml} ml`} className="h-full first:rounded-l-full last:rounded-r-full"
                style={{ width: `${totalMl ? (ing.ml / totalMl) * 100 : 0}%`, background: INGREDIENT_COLORS[i % INGREDIENT_COLORS.length] }} />
            ))}
          </div>
          <div className="mt-3 overflow-hidden rounded-xl border border-white/[0.05]">
            <table className="table">
              <thead><tr><th>Ingredient</th><th className="text-right">Pour</th><th className="text-right">Share</th><th className="text-right">ABV</th></tr></thead>
              <tbody>
                {drink.ingredients.map((ing, i) => (
                  <tr key={ing.name}>
                    <td><span className="flex items-center gap-2 text-ink-100"><span className="h-2.5 w-2.5 rounded-full" style={{ background: INGREDIENT_COLORS[i % INGREDIENT_COLORS.length] }} />{ing.name}</span></td>
                    <td className="text-right tabular-nums text-ink-200">{fmtNum(ing.ml)} ml</td>
                    <td className="text-right tabular-nums text-ink-300">{fmtPct(totalMl ? ing.ml / totalMl : 0)}</td>
                    <td className="text-right tabular-nums text-ink-300">{ing.abv ? fmtPct(ing.abv) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 30-day stats */}
        <section>
          <div className="mb-2 flex items-center gap-2">
            <div className="card-title">Last 30 business days</div>
            <SourceBadge domain="sales" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[
              { l: "Drinks made", v: fmtNum(sales.units), i: <Martini size={14} /> },
              { l: "Revenue", v: fmtMoney(sales.revenue), i: <DollarSign size={14} /> },
              { l: "Order → delivery", v: sales.units ? fmtDuration(sales.avgDeliverySec) : "—", i: <Timer size={14} /> },
            ].map((s) => (
              <div key={s.l} className="rounded-xl border border-white/[0.05] bg-white/[0.02] px-3 py-3">
                <div className="label flex items-center gap-1.5">{s.i}{s.l}</div>
                {salesLoading ? <div className="skeleton mt-2 h-6 w-16" /> : <div className="mt-1.5 font-display text-xl font-semibold tabular-nums text-white">{s.v}</div>}
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-xl border border-white/[0.05] bg-white/[0.02] p-4">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 text-ink-200"><Clock size={13} /> Popularity by hour</span>
              {peak && <span className="flex items-center gap-1 text-ink-300"><Flame size={12} className="text-gold-300" /> Peak {fmtHour(peak.hour)}</span>}
            </div>
            <div className="h-32">
              {salesLoading ? <div className="skeleton h-full" /> : (
                <ResponsiveContainer>
                  <BarChart data={hours} margin={{ top: 4, right: 0, left: -28, bottom: 0 }}>
                    <defs>
                      <linearGradient id="menuHourBar" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={CHART.gold} stopOpacity={0.95} />
                        <stop offset="100%" stopColor={CHART.gold} stopOpacity={0.25} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="x" tickLine={false} axisLine={false} interval={1} />
                    <YAxis tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip content={<ChartTooltip format={(v) => fmtNum(v)} />} />
                    <Bar isAnimationActive={false} dataKey="drinks" name="Drinks" fill="url(#menuHourBar)" radius={[4, 4, 0, 0]} maxBarSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </section>

        {/* Integration identifiers */}
        <section>
          <div className="card-title mb-1">Integration</div>
          <div className="divide-y divide-white/[0.04] rounded-xl border border-white/[0.05] bg-white/[0.02] px-4">
            <KeyValue k="Toast item name" v={drink.toastName} />
            <KeyValue k="Toast item GUID" v={drink.toastItemGuid} mono />
            <KeyValue k="Makr Shakr recipe" v={drink.makrRecipeName} />
            <KeyValue k="Makr Shakr recipe ID" v={drink.makrRecipeId} mono />
          </div>
        </section>

        {sampleContent && (
          <div className="flex items-start gap-3 rounded-xl border border-info/25 bg-info/[0.07] px-4 py-3 text-xs text-info">
            <Info size={15} className="mt-0.5 shrink-0" />
            <span>Photo, price and description are samples until Daniel supplies them / Toast menu sync is live. Toast GUID and Makr Shakr recipe ID are the real mapping.</span>
          </div>
        )}
      </div>
    </Drawer>
  );
}
