import { useMemo, useState } from "react";
import clsx from "clsx";
import {
  Martini, DollarSign, Receipt, Wallet, Timer, ShieldCheck, TrendingUp, Grid3x3, Trophy, Layers, Percent, Users, RefreshCw,
} from "lucide-react";
import {
  Area, AreaChart, Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { api } from "../data/api";
import { useApi, useLocalState, useNow } from "../lib/hooks";
import { byCategory, byDrink, daily, heatmap, kpis, type Kpis } from "../lib/analytics";
import { addDays, bdRange, businessDateOf } from "../lib/time";
import { fmtBdDayMonth, fmtBdShort, fmtDuration, fmtMoney, fmtNum, fmtPct } from "../lib/format";
import { Card, CardHeader, Delta, Empty, ErrorNote, PageHeader, Segmented, Skeleton, SourceBadge, Stat } from "../components/ui";
import { CHART, ChartTooltip } from "../components/charts";
import { CATEGORY_COLORS } from "../data/seed/catalog";
import type { DrinkCategory, RobotRequest, SalesOrder } from "../data/types";
import { Heatmap } from "./analytics/Heatmap";
import { DrinkTable, type DrinkRow } from "./analytics/DrinkTable";

type RangeKey = "7" | "30" | "60";
const RANGES: { value: RangeKey; label: string }[] = [
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "60", label: "60 days" },
];
const CATEGORIES = Object.keys(CATEGORY_COLORS) as DrinkCategory[];
const SPARK_DAYS = 14;

interface Slice { orders: SalesOrder[]; requests: RobotRequest[] }

function groupByBd<T extends { businessDate: string }>(rows: T[]): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const r of rows) { const l = m.get(r.businessDate); if (l) l.push(r); else m.set(r.businessDate, [r]); }
  return m;
}

export default function Analytics() {
  const now = useNow(60_000);
  const todayBd = businessDateOf(new Date(now));
  const [range, setRange] = useLocalState<RangeKey>("ic.analytics.range", "30");
  const [mixMode, setMixMode] = useState<"units" | "share">("units");
  const n = Number(range);

  // One call covers the current period and the previous equal period; the result
  // carries its own bounds so a range switch never mixes old rows with new bounds.
  const sales = useApi(async () => {
    const curFrom = addDays(todayBd, -(n - 1));
    const prevFrom = addDays(curFrom, -n);
    const res = await api.sales(prevFrom, todayBd);
    return { ...res, n, curFrom, prevFrom, toBd: todayBd };
  }, [n, todayBd]);
  const catalog = useApi(() => api.catalog(), []);

  const view = useMemo(() => {
    const d = sales.data;
    if (!d) return null;
    const cur: Slice = { orders: d.orders.filter((o) => o.businessDate >= d.curFrom), requests: d.requests.filter((r) => r.businessDate >= d.curFrom) };
    const prev: Slice = {
      orders: d.orders.filter((o) => o.businessDate < d.curFrom && o.businessDate >= d.prevFrom),
      requests: d.requests.filter((r) => r.businessDate < d.curFrom && r.businessDate >= d.prevFrom),
    };
    // Only compare when the previous period is (almost) fully covered by history.
    const prevCovered = new Set(prev.orders.map((o) => o.businessDate)).size;
    const hasPrev = prevCovered >= Math.ceil(d.n * 0.9);
    const curDays = bdRange(d.curFrom, d.toBd);
    const prevDays = bdRange(d.prevFrom, addDays(d.curFrom, -1));
    return {
      ...d, cur, prev, hasPrev, curDays, prevDays,
      k: kpis(cur.requests, cur.orders),
      kp: hasPrev ? kpis(prev.requests, prev.orders) : null,
      curDaily: daily(cur.requests, cur.orders, curDays),
      prevDaily: hasPrev ? daily(prev.requests, prev.orders, prevDays) : [],
    };
  }, [sales.data]);

  const trend = useMemo(() => {
    if (!view) return [];
    return view.curDaily.map((d, i) => {
      const p = view.prevDaily[i];
      return {
        bd: d.bd, x: fmtBdDayMonth(d.bd), drinks: d.drinks, revenue: d.robotRevenue,
        prevRevenue: p ? p.robotRevenue : undefined,
        prevBd: view.prevDays[i],
        share: d.venueRevenue ? d.robotRevenue / d.venueRevenue : 0,
        prevShare: p && p.venueRevenue ? p.robotRevenue / p.venueRevenue : undefined,
      };
    });
  }, [view]);

  const heat = useMemo(() => (view ? heatmap(view.cur.requests) : []), [view]);

  const drinks = useMemo<DrinkRow[]>(() => {
    if (!view || !catalog.data) return [];
    const cur = byDrink(view.cur.requests, catalog.data);
    const prev = new Map(byDrink(view.prev.requests, catalog.data).map((d) => [d.drinkId, d]));
    const sparkDays = bdRange(addDays(view.toBd, -(SPARK_DAYS - 1)), view.toBd);
    const byDay = groupByBd(view.requests);
    const perDay = sparkDays.map((bd) => new Map(byDrink(byDay.get(bd) ?? [], catalog.data!).map((d) => [d.drinkId, d.units])));
    return cur.map((d) => ({
      ...d,
      prevUnits: prev.get(d.drinkId)?.units ?? 0,
      prevRevenue: prev.get(d.drinkId)?.revenue ?? 0,
      spark: perDay.map((m) => m.get(d.drinkId) ?? 0),
    }));
  }, [view, catalog.data]);

  const mix = useMemo(() => {
    if (!view || !catalog.data) return [];
    const byDay = groupByBd(view.cur.requests);
    return view.curDays.map((bd) => {
      const row: Record<string, number | string> = { bd, x: fmtBdDayMonth(bd) };
      for (const c of CATEGORIES) row[c] = 0;
      for (const c of byCategory(byDay.get(bd) ?? [], catalog.data!)) row[c.name] = c.value;
      return row;
    });
  }, [view, catalog.data]);
  const mixPresent = useMemo(() => CATEGORIES.filter((c) => mix.some((r) => Number(r[c]) > 0)), [mix]);

  const servers = useMemo(() => {
    if (!view) return [];
    const group = <T extends { server: string }>(rows: T[]) => {
      const m = new Map<string, T[]>();
      for (const r of rows) { const l = m.get(r.server); if (l) l.push(r); else m.set(r.server, [r]); }
      return m;
    };
    const curReq = group(view.cur.requests), curOrd = group(view.cur.orders);
    const prevReq = group(view.prev.requests), prevOrd = group(view.prev.orders);
    const names = new Set([...curReq.keys(), ...curOrd.keys()]);
    return [...names]
      .map((name) => ({
        name,
        k: kpis(curReq.get(name) ?? [], curOrd.get(name) ?? []),
        kp: view.hasPrev ? kpis(prevReq.get(name) ?? [], prevOrd.get(name) ?? []) : null,
      }))
      .filter((s) => s.k.drinks > 0 || s.k.checks > 0)
      .sort((a, b) => b.k.drinks - a.k.drinks);
  }, [view]);

  const k = view?.k;
  const kp = view?.kp ?? null;
  const loading = !view;
  const periodLabel = view ? `${fmtBdShort(view.curFrom)} – ${fmtBdShort(view.toBd)}` : "…";
  const vs = view?.hasPrev ? `vs previous ${n} days` : "no earlier data to compare";
  const share = (x: Kpis) => (x.venueRevenue ? x.robotRevenue / x.venueRevenue : 0);
  const dlt = (sel: (x: Kpis) => number, invert = false) => (k && kp ? <Delta cur={sel(k)} prev={sel(kp)} invert={invert} /> : null);
  const maxServer = servers[0]?.k.drinks || 1;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        sub={<>Robot cocktail performance · <span className="text-ink-200">{periodLabel}</span> · includes today so far</>}
        right={<>
          {sales.loading && view && <RefreshCw size={14} className="animate-spin text-ink-400" />}
          <SourceBadge domain="sales" />
          <Segmented value={range} onChange={setRange} options={RANGES} />
        </>}
      />

      {sales.error && <ErrorNote error={sales.error} onRetry={sales.reload} />}

      {/* KPI row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        <Stat label="Robot drinks" icon={<Martini size={20} />} loading={loading} value={k && fmtNum(k.drinks)}
          delta={dlt((x) => x.drinks)} foot={<span>{vs}</span>} />
        <Stat label="Cocktail revenue" accent="ok" icon={<DollarSign size={20} />} loading={loading} value={k && fmtMoney(k.robotRevenue)}
          delta={dlt((x) => x.robotRevenue)} foot={k && <span>{fmtMoney(k.robotRevenue / n)} / day</span>} />
        <Stat label="Venue sales" accent="info" icon={<Receipt size={20} />} loading={loading} value={k && fmtMoney(k.venueRevenue)}
          delta={dlt((x) => x.venueRevenue)} foot={k && <span>{fmtNum(k.checks)} checks</span>} />
        <Stat label="Avg check" accent="info" icon={<Wallet size={20} />} loading={loading} value={k && fmtMoney(k.avgCheck, true)}
          delta={dlt((x) => x.avgCheck)} foot={k && <span>{fmtNum(k.guests)} guests</span>} />
        <Stat label="Order → delivery" accent="violet" icon={<Timer size={20} />} loading={loading} value={k && fmtDuration(k.avgDeliverySec)}
          delta={dlt((x) => x.avgDeliverySec, true)} foot={<span>avg, incl. queue</span>} />
        <Stat label="Dispatch success" accent="gold" icon={<ShieldCheck size={20} />} loading={loading} value={k && fmtPct(k.successRate, 1)}
          delta={dlt((x) => x.successRate)} foot={k && <span>{fmtNum(k.problems)} exceptions</span>} />
      </div>

      {/* Daily trend */}
      <Card>
        <CardHeader title="Daily trend" icon={<TrendingUp size={16} />} domain="sales"
          sub={view?.hasPrev ? "Bars = robot drinks · line = cocktail revenue · dashed = previous period, same day offset" : "Bars = robot drinks · line = cocktail revenue"}
          right={k && kp && <Delta cur={k.robotRevenue} prev={kp.robotRevenue} suffix="revenue vs prev." />} />
        <div className="h-72">
          {trend.length ? (
            <ResponsiveContainer>
              <ComposedChart data={trend} margin={{ top: 6, right: 0, left: -14, bottom: 0 }}>
                <defs>
                  <linearGradient id="anBarGold" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={CHART.gold} stopOpacity={0.9} />
                    <stop offset="100%" stopColor={CHART.gold} stopOpacity={0.2} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="x" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={18} />
                <YAxis yAxisId="d" tickLine={false} axisLine={false} allowDecimals={false} />
                <YAxis yAxisId="r" orientation="right" tickLine={false} axisLine={false} width={52} tickFormatter={(v: number) => fmtMoney(v)} />
                <Tooltip content={<ChartTooltip format={(v, key) => (key === "drinks" ? fmtNum(v) : fmtMoney(v))}
                  labelFormat={(l) => { const p = trend.find((t) => t.x === l); return p ? fmtBdShort(p.bd) : l; }} />} />
                <Bar isAnimationActive={false} yAxisId="d" dataKey="drinks" name="Drinks" fill="url(#anBarGold)" radius={[5, 5, 0, 0]} maxBarSize={22} />
                <Line isAnimationActive={false} yAxisId="r" dataKey="revenue" name="Revenue" stroke={CHART.ok} strokeWidth={2} dot={false} />
                {view?.hasPrev && <Line isAnimationActive={false} yAxisId="r" dataKey="prevRevenue" name="Prev. period" stroke={CHART.info} strokeDasharray="4 4" strokeWidth={1.6} dot={false} />}
              </ComposedChart>
            </ResponsiveContainer>
          ) : <Skeleton className="h-full" />}
        </div>
      </Card>

      {/* Heatmap */}
      <Card>
        <CardHeader title="When the robot is busiest" sub="Average robot drinks per weekday × hour (venue time) — hover a cell for the exact value"
          icon={<Grid3x3 size={16} />} domain="requests" />
        {view ? (view.k.drinks ? <Heatmap cells={heat} /> : <Empty title="No drinks in this period" />) : <Skeleton className="h-64" />}
      </Card>

      {/* Drink performance */}
      <Card pad={false}>
        <div className="card-pad pb-0">
          <CardHeader title="Drink performance" sub={view?.hasPrev ? `Trend compares units with the previous ${n} days` : "Units, revenue and delivery time per cocktail"}
            icon={<Trophy size={16} />} domain="sales" />
        </div>
        {catalog.error && <div className="px-5 pb-4"><ErrorNote error={catalog.error} onRetry={catalog.reload} /></div>}
        {view && catalog.data ? (
          <DrinkTable rows={drinks} hasPrev={view.hasPrev} periodLabel={periodLabel} fileStem={`insertcoin-drinks-${view.curFrom}_${view.toBd}`} />
        ) : <div className="space-y-2 p-5">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>}
      </Card>

      {/* Category mix + robot share */}
      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader title="Category mix over time" sub={mixMode === "units" ? "Robot drinks per day, stacked by category" : "Share of each day's robot drinks"}
            icon={<Layers size={16} />} domain="catalog"
            right={<Segmented size="sm" value={mixMode} onChange={setMixMode} options={[{ value: "units", label: "Units" }, { value: "share", label: "Share" }]} />} />
          <div className="h-64">
            {mix.length ? (
              <ResponsiveContainer>
                <AreaChart data={mix} stackOffset={mixMode === "share" ? "expand" : "none"} margin={{ top: 6, right: 6, left: -14, bottom: 0 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="x" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={18} />
                  <YAxis tickLine={false} axisLine={false} allowDecimals={mixMode === "share"} tickFormatter={(v: number) => (mixMode === "share" ? fmtPct(v) : String(v))} />
                  <Tooltip content={<ChartTooltip format={(v) => fmtNum(v)} />} />
                  {mixPresent.map((c) => (
                    <Area key={c} type="monotone" dataKey={c} name={c} stackId="1" stroke={CATEGORY_COLORS[c]} fill={CATEGORY_COLORS[c]} fillOpacity={0.35} strokeWidth={1.4} isAnimationActive={false} />
                  ))}
                </AreaChart>
              </ResponsiveContainer>
            ) : <Skeleton className="h-full" />}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
            {mixPresent.map((c) => (
              <span key={c} className="flex items-center gap-1.5 text-xs text-ink-300">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: CATEGORY_COLORS[c] }} />{c}
              </span>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title="Robot share of venue sales" sub="Cocktail revenue ÷ all Toast sales (net of discounts)" icon={<Percent size={16} />} domain="sales" />
          <div className="mb-3 flex items-baseline gap-3">
            {k ? <div className="font-display text-3xl font-semibold tabular-nums text-white">{fmtPct(share(k), 1)}</div> : <Skeleton className="h-8 w-20" />}
            {k && <div className="text-sm text-ink-300">{fmtMoney(k.robotRevenue)} of {fmtMoney(k.venueRevenue)}</div>}
            {k && kp && <Delta cur={share(k)} prev={share(kp)} />}
          </div>
          <div className="h-52">
            {trend.length ? (
              <ResponsiveContainer>
                <ComposedChart data={trend} margin={{ top: 6, right: 6, left: -14, bottom: 0 }}>
                  <defs>
                    <linearGradient id="anShare" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={CHART.violet} stopOpacity={0.35} />
                      <stop offset="100%" stopColor={CHART.violet} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="x" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={18} />
                  <YAxis tickLine={false} axisLine={false} tickFormatter={(v: number) => fmtPct(v)} domain={[0, "auto"]} />
                  <Tooltip content={<ChartTooltip format={(v) => fmtPct(v, 1)} />} />
                  <Area type="monotone" dataKey="share" name="Robot share" stroke={CHART.violet} strokeWidth={2} fill="url(#anShare)" isAnimationActive={false} />
                  {view?.hasPrev && <Line isAnimationActive={false} type="monotone" dataKey="prevShare" name="Prev. period" stroke={CHART.info} strokeDasharray="4 4" dot={false} />}
                </ComposedChart>
              </ResponsiveContainer>
            ) : <Skeleton className="h-full" />}
          </div>
        </Card>
      </div>

      {/* Server leaderboard */}
      <Card pad={false}>
        <div className="card-pad pb-0">
          <CardHeader title="Server leaderboard" sub="Robot drinks rung up per Toast server" icon={<Users size={16} />} domain="requests" />
        </div>
        {!view && <div className="space-y-2 p-5">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>}
        {view && !servers.length && <Empty icon={<Users size={20} />} title="No server activity in this period" />}
        {view && servers.length > 0 && (
          <div className="overflow-x-auto">
            <table className="table min-w-[640px]">
              <thead>
                <tr><th className="w-10">#</th><th>Server</th><th className="text-right">Robot drinks</th><th className="text-right">Cocktail revenue</th><th className="text-right">Checks</th><th className="text-right">Drinks / check</th><th className="text-right">Trend</th></tr>
              </thead>
              <tbody>
                {servers.map((s, i) => (
                  <tr key={s.name}>
                    <td>
                      <span className={clsx("grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold", i === 0 ? "bg-gold-400 text-ink-950" : "bg-white/[0.06] text-ink-200")}>{i + 1}</span>
                    </td>
                    <td>
                      <div className="font-medium text-ink-100">{s.name}</div>
                      <div className="mt-1 h-1 w-32 overflow-hidden rounded-full bg-white/[0.06]">
                        <div className="h-full rounded-full bg-gold-400/80" style={{ width: `${(s.k.drinks / maxServer) * 100}%` }} />
                      </div>
                    </td>
                    <td className="text-right font-display font-semibold tabular-nums text-white">{fmtNum(s.k.drinks)}</td>
                    <td className="text-right tabular-nums text-ink-100">{fmtMoney(s.k.robotRevenue)}</td>
                    <td className="text-right tabular-nums text-ink-200">{fmtNum(s.k.checks)}</td>
                    <td className="text-right tabular-nums text-ink-200">{s.k.checks ? (s.k.drinks / s.k.checks).toFixed(2) : "—"}</td>
                    <td className="text-right">{s.kp ? <Delta cur={s.k.drinks} prev={s.kp.drinks} /> : <span className="text-xs text-ink-400">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
