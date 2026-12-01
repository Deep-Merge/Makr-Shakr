import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import { PHOTOS, Slideshow } from "../components/Slideshow";

const HERO_SLIDES = [PHOTOS.insertcoin, PHOTOS.casino, PHOTOS.crowd, PHOTOS.lounge];
import {
  Martini, DollarSign, Receipt, Timer, Flame, ArrowRight, Activity, Bot, ShoppingBag, Server, PlugZap, Trophy, PieChart as PieIcon,
  ListOrdered, AlertTriangle, Sparkles,
} from "lucide-react";
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, PieChart, Pie, Cell } from "recharts";
import { api } from "../data/api";
import { useApi, useNow } from "../lib/hooks";
import { byCategory, byDrink, daily, hourly, isProblem, kpis } from "../lib/analytics";
import { addDays, bdRange, businessDateOf, businessDayRange } from "../lib/time";
import { fmtBdLong, fmtBdShort, fmtDuration, fmtHour, fmtMoney, fmtNum, fmtPct, fmtTime } from "../lib/format";
import { Card, CardHeader, Delta, Dot, DrinkThumb, Empty, ProgressBar, Segmented, SourceBadge, Stat, Skeleton, Ago } from "../components/ui";
import { BAR_META, HEALTH_LABEL, HealthDot, MAKR_META, Pill, REQUEST_META, RequestStatusPill, SEVERITY_META } from "../components/status";
import { CHART, ChartTooltip } from "../components/charts";
import { CountUp } from "../lib/motion";
import { useSession } from "../data/auth";
import { CATEGORY_COLORS } from "../data/seed/catalog";
import type { HealthCheck, RobotRequest, SalesOrder } from "../data/types";

const HEALTH_ICON: Record<HealthCheck["key"], typeof Bot> = { toast: ShoppingBag, integration: Server, makr: PlugZap, robot: Bot };

function greeting(h: number) {
  if (h < 5) return "Good night";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

/** Same weekday last week, cut at the same point in the business day — the only fair live comparison. */
function cutToSameTime(rows: { receivedAt?: string; openedAt?: string }[], bd: string, todayStart: number, now: number) {
  const [start] = businessDayRange(bd);
  const limit = start.getTime() + (now - todayStart);
  return rows.filter((r) => Date.parse((r.receivedAt ?? r.openedAt)!) <= limit);
}

export default function Overview() {
  const firstName = useSession()?.name.split(" ")[0] ?? "there";
  const now = useNow(15000);
  const todayBd = businessDateOf(new Date(now));
  const lastWeekBd = addDays(todayBd, -7);
  const [range, setRange] = useState<"today" | "week" | "month">("today");

  const today = useApi(() => api.sales(todayBd, todayBd), [todayBd], { refreshMs: 15000 });
  const lastWeek = useApi(() => api.sales(lastWeekBd, lastWeekBd), [lastWeekBd]);
  const month = useApi(() => api.sales(addDays(todayBd, -29), todayBd), [todayBd], { refreshMs: 60000 });
  const catalog = useApi(() => api.catalog(), []);
  const robot = useApi(() => api.robot(), [], { refreshMs: 5000 });
  const health = useApi(() => api.health(), [], { refreshMs: 15000 });
  const alerts = useApi(() => api.alerts(), [], { refreshMs: 20000 });

  const todayStart = businessDayRange(todayBd)[0].getTime();
  const k = useMemo(() => today.data && kpis(today.data.requests, today.data.orders), [today.data]);
  const kPrev = useMemo(() => {
    if (!lastWeek.data) return undefined;
    const reqs = cutToSameTime(lastWeek.data.requests, lastWeekBd, todayStart, now) as RobotRequest[];
    const ords = cutToSameTime(lastWeek.data.orders, lastWeekBd, todayStart, now) as SalesOrder[];
    return kpis(reqs, ords);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastWeek.data, lastWeekBd, Math.floor(now / 60000)]);

  const chart = useMemo(() => {
    if (range === "today") {
      if (!today.data) return [];
      const prev = lastWeek.data ? hourly(lastWeek.data.requests) : [];
      // Show 10a onward, or from the first drink of the day if earlier (e.g. a morning demo).
      const pts = hourly(today.data.requests);
      const first = pts.findIndex((h) => h.drinks > 0);
      const ten = pts.findIndex((h) => h.hour === 10);
      const from = first >= 0 ? Math.min(first, ten) : ten;
      return pts.filter((h, i) => i >= from && h.hour !== 3).map((h) => ({
        x: h.label, drinks: h.drinks, revenue: h.revenue, prev: prev.find((p) => p.hour === h.hour)?.drinks ?? 0,
      }));
    }
    if (!month.data) return [];
    const days = bdRange(addDays(todayBd, range === "week" ? -6 : -29), todayBd);
    return daily(month.data.requests, month.data.orders, days).map((d) => ({ x: fmtBdShort(d.bd).replace(",", ""), drinks: d.drinks, revenue: d.robotRevenue, prev: 0 }));
  }, [range, today.data, lastWeek.data, month.data, todayBd]);

  const top = useMemo(() => (today.data && catalog.data ? byDrink(today.data.requests, catalog.data).slice(0, 6) : []), [today.data, catalog.data]);
  const cats = useMemo(() => (today.data && catalog.data ? byCategory(today.data.requests, catalog.data) : []), [today.data, catalog.data]);
  // Loaded but empty (e.g. before the bar opens) must show an empty state, not a skeleton forever.
  const todayLoaded = !!(today.data && catalog.data);
  // Unmapped items are summarised by the mapping alert; list only per-drink dispatch problems here.
  const attention = useMemo(() => (today.data?.requests ?? []).filter((r) => isProblem(r) && r.status !== "UNMAPPED").slice(0, 5), [today.data]);
  const openAlerts = (alerts.data ?? []).filter((a) => !a.resolvedAt && a.severity !== "info");
  const nowMixing = robot.data?.queue.find((q) => q.status === "producing");
  const bar = robot.data ? BAR_META[robot.data.status] : null;
  const venueHourNow = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hour: "numeric", hourCycle: "h23" }).format(new Date(now)));
  const rangeTotal = chart.reduce((s, c) => s + c.revenue, 0);
  const rangeDrinks = chart.reduce((s, c) => s + c.drinks, 0);

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight text-white">
            {greeting(venueHourNow)}, {firstName} <span className="inline-block origin-bottom-right animate-[wave_0.9s_ease-in-out_1]">👋</span>
          </h1>
          <p className="mt-1 text-sm text-ink-300">
            Here's what's happening at InsertCoin · <span className="text-ink-200">{fmtBdLong(todayBd)}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/orders" className="btn-ghost"><ListOrdered size={16} /> Live orders</Link>
          <Link to="/reports" className="btn-primary"><Sparkles size={16} /> Today's report</Link>
        </div>
      </div>

      {/* KPI row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Stat label="Robot drinks" icon={<Martini size={20} />} loading={!k} value={k && fmtNum(k.drinks)}
          delta={k && kPrev && <Delta cur={k.drinks} prev={kPrev.drinks} />} foot={<span>vs last {fmtBdShort(lastWeekBd).split(",")[0]}</span>} />
        <Stat label="Cocktail revenue" accent="ok" icon={<DollarSign size={20} />} loading={!k} value={k && fmtMoney(k.robotRevenue)}
          delta={k && kPrev && <Delta cur={k.robotRevenue} prev={kPrev.robotRevenue} />} foot={<span>robot drinks</span>} />
        <Stat label="Venue sales" accent="info" icon={<Receipt size={20} />} loading={!k} value={k && fmtMoney(k.venueRevenue)}
          delta={k && kPrev && <Delta cur={k.venueRevenue} prev={kPrev.venueRevenue} />} foot={k && <span>{fmtNum(k.checks)} checks · {fmtMoney(k.avgCheck)} avg</span>} />
        <Stat label="Order → delivery" accent="violet" icon={<Timer size={20} />} loading={!k} value={k && fmtDuration(k.avgDeliverySec)}
          delta={k && kPrev && <Delta cur={k.avgDeliverySec} prev={kPrev.avgDeliverySec} invert />} foot={<span>avg, incl. queue</span>} />
        <Stat label="Peak hour" accent="gold" icon={<Flame size={20} />} loading={!k} value={k && (k.peakHour !== null ? fmtHour(k.peakHour) : "—")}
          foot={k && <span>{fmtNum(k.peakHourDrinks)} drinks · {fmtPct(k.successRate, 1)} success</span>} />
      </div>

      {/* Hero + health */}
      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <section className="card relative min-h-[320px] overflow-hidden p-0 animate-rise">
          <Slideshow slides={HERO_SLIDES} interval={7500} indicators controls indicatorClassName="left-1/2 top-6 -translate-x-1/2" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/30 to-ink-950/10" />
          <div className="absolute inset-0 bg-gradient-to-r from-ink-950/70 via-transparent to-transparent" />
          <div className="relative flex h-full min-h-[320px] flex-col justify-between p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-ink-950/60 px-4 py-2.5 backdrop-blur-md">
                {bar ? <Dot tone={bar.tone} pulse /> : <Skeleton className="h-2.5 w-2.5 rounded-full" />}
                <div>
                  <div className="text-sm font-semibold text-white">Robot {bar?.label ?? "…"}</div>
                  <div className="text-xs text-ink-300">{bar?.text ?? "Checking…"}{robot.data && <> · heartbeat <Ago at={robot.data.liveCheck} /></>}</div>
                </div>
              </div>
              <SourceBadge domain="robot" className="backdrop-blur" />
            </div>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-md rounded-2xl border border-white/10 bg-ink-950/65 p-4 backdrop-blur-md">
                <div className="label !text-gold-300">Now mixing</div>
                {nowMixing ? (
                  <div className="mt-2 flex items-center gap-3">
                    <DrinkThumb src={catalog.data?.find((d) => d.id === nowMixing.drinkId)?.image ?? ""} alt={nowMixing.name} size={44} />
                    <div className="min-w-0">
                      <div className="truncate font-display text-base font-semibold text-white">{nowMixing.name}</div>
                      <div className="truncate text-xs text-ink-300">{nowMixing.orderName.split(" · ").slice(1).join(" · ")} · started <Ago at={nowMixing.updatedAt} /></div>
                    </div>
                  </div>
                ) : <div className="mt-2 text-sm text-ink-300">{robot.data ? "Robot is idle — waiting for the next Toast order." : "…"}</div>}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { l: "In queue", v: robot.data ? robot.data.queue.filter((q) => q.status === "open").length : "–" },
                  { l: "Ready", v: robot.data ? robot.data.queue.filter((q) => q.status === "ready").length : "–" },
                  { l: "Last hour", v: robot.data?.deliveredLastHour ?? "–" },
                ].map((s) => (
                  <div key={s.l} className="min-w-[84px] rounded-xl border border-white/10 bg-ink-950/65 px-3 py-2 text-center backdrop-blur-md">
                    <div className="font-display text-xl font-semibold tabular-nums text-white"><CountUp value={String(s.v)} duration={700} /></div>
                    <div className="text-[10px] uppercase tracking-wider text-ink-300">{s.l}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <Card>
          <CardHeader title="System health" sub="Everything between Toast and the robot" icon={<Activity size={16} />} domain="health"
            right={health.data && <Pill tone={health.data.checks.every((c) => c.state === "ok") ? "ok" : "warn"} dot>
              {health.data.checks.every((c) => c.state === "ok") ? "All operational" : "Attention"}</Pill>} />
          <div className="space-y-2">
            {(health.data?.checks ?? Array.from({ length: 4 })).map((c, i) => {
              if (!c) return <Skeleton key={i} className="h-14" />;
              const chk = c as HealthCheck;
              const Icon = HEALTH_ICON[chk.key];
              return (
                <div key={chk.key} className="flex items-center gap-3 rounded-xl border border-white/[0.05] bg-white/[0.02] px-3 py-2.5">
                  <div className="grid h-9 w-9 place-items-center rounded-lg bg-white/[0.04] text-ink-200"><Icon size={17} /></div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-ink-100">{chk.label}</div>
                    <div className="truncate text-xs text-ink-300">{chk.detail}</div>
                  </div>
                  <div className="text-right">
                    <div className="flex items-center justify-end gap-1.5 text-xs font-medium text-ok"><HealthDot state={chk.state} />{HEALTH_LABEL[chk.state]}</div>
                    <div className="text-[10px] text-ink-400">{chk.latencyMs ? `${chk.latencyMs} ms · ` : ""}<Ago at={chk.checkedAt} /></div>
                  </div>
                </div>
              );
            })}
          </div>
          {health.data && (
            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between text-[11px] text-ink-300">
                <span>Last 30 min of Toast polls</span>
                <span>{health.data.heartbeats.filter((h) => h.ok).length}/{health.data.heartbeats.length} ok</span>
              </div>
              <div className="flex h-6 items-end gap-[3px]">
                {health.data.heartbeats.map((h) => (
                  <div key={h.at} title={`${fmtTime(h.at)} · ${h.ok ? `${h.latencyMs} ms` : "failed"}`}
                    className={clsx("flex-1 rounded-sm", h.ok ? "bg-ok/70" : "bg-bad")}
                    style={{ height: h.ok ? `${Math.min(100, 35 + h.latencyMs / 12)}%` : "100%" }} />
                ))}
              </div>
            </div>
          )}
          <Link to="/robot" className="btn-ghost mt-4 w-full">View detailed status <ArrowRight size={15} /></Link>
        </Card>
      </div>

      {/* Sales / top / categories */}
      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr_0.85fr]">
        <Card>
          <CardHeader title="Sales overview" sub={range === "today" ? "Robot drinks by hour · dashed = same day last week" : "Robot drinks by business day"}
            domain="sales" right={<Segmented size="sm" value={range} onChange={setRange} options={[{ value: "today", label: "Today" }, { value: "week", label: "7 days" }, { value: "month", label: "30 days" }]} />} />
          <div className="mb-3 flex items-baseline gap-3">
            <div className="font-display text-3xl font-semibold tabular-nums text-white"><CountUp value={fmtMoney(rangeTotal)} /></div>
            <div className="text-sm text-ink-300">{fmtNum(rangeDrinks)} drinks</div>
            {range === "today" && k && kPrev && <Delta cur={k.robotRevenue} prev={kPrev.robotRevenue} suffix="vs last week" />}
          </div>
          <div className="h-64">
            {chart.length ? (
              <ResponsiveContainer>
                <ComposedChart data={chart} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="barGold" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={CHART.gold} stopOpacity={0.95} />
                      <stop offset="100%" stopColor={CHART.gold} stopOpacity={0.25} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="x" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={14} />
                  <YAxis tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip content={<ChartTooltip format={(v, key) => (key === "revenue" ? fmtMoney(v) : fmtNum(v))} />} />
                  <Bar isAnimationActive={false} dataKey="drinks" name="Drinks" fill="url(#barGold)" radius={[6, 6, 0, 0]} maxBarSize={26} />
                  {range === "today" && <Line isAnimationActive={false} dataKey="prev" name="Last week" stroke={CHART.info} strokeDasharray="4 4" dot={false} strokeWidth={1.6} />}
                </ComposedChart>
              </ResponsiveContainer>
            ) : <Skeleton className="h-full" />}
          </div>
        </Card>

        <Card>
          <CardHeader title="Top cocktails" sub="Today, by drinks made" icon={<Trophy size={16} />} domain="sales"
            right={<Link to="/analytics" className="text-xs text-gold-300 hover:underline">All drinks</Link>} />
          <div className="space-y-2.5">
            {!todayLoaded && Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12" />)}
            {todayLoaded && !top.length && <Empty icon={<Trophy size={20} />} title="No drinks yet today" sub="Today's top cocktails appear here after the first robot drink." />}
            {top.map((d, i) => (
              <div key={d.drinkId} className="flex items-center gap-3">
                <div className={clsx("grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-bold",
                  i === 0 ? "bg-gold-400 text-ink-950" : "bg-white/[0.06] text-ink-200")}>{i + 1}</div>
                <DrinkThumb src={d.image} alt={d.name} size={42} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-ink-100">{d.name}</span>
                    <span className="font-display text-sm font-semibold tabular-nums text-white">{d.units}</span>
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <ProgressBar value={d.units / (top[0]?.units || 1)} color={CATEGORY_COLORS[d.category as keyof typeof CATEGORY_COLORS] ?? CHART.gold} />
                    <span className="w-14 text-right text-[11px] tabular-nums text-ink-300">{fmtMoney(d.revenue)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title="Drink categories" sub="Share of robot drinks today" icon={<PieIcon size={16} />} domain="catalog" />
          {cats.length ? (
            <>
              <div className="relative mx-auto h-44 w-44">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={cats} dataKey="value" nameKey="name" innerRadius="70%" outerRadius="100%" paddingAngle={2} stroke="none" isAnimationActive={false}>
                      {cats.map((c) => <Cell key={c.name} fill={CATEGORY_COLORS[c.name as keyof typeof CATEGORY_COLORS] ?? "#5b6787"} />)}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                  <div><div className="font-display text-2xl font-semibold tabular-nums text-white"><CountUp value={fmtNum(k?.drinks ?? 0)} /></div><div className="text-[11px] text-ink-300">drinks</div></div>
                </div>
              </div>
              <div className="mt-4 space-y-1.5">
                {cats.map((c) => (
                  <div key={c.name} className="flex items-center gap-2 text-sm">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: CATEGORY_COLORS[c.name as keyof typeof CATEGORY_COLORS] }} />
                    <span className="flex-1 text-ink-200">{c.name}</span>
                    <span className="tabular-nums text-ink-300">{fmtPct(c.share)}</span>
                  </div>
                ))}
              </div>
            </>
          ) : todayLoaded
            ? <Empty icon={<PieIcon size={20} />} title="No drinks yet today" sub="The category mix fills in as robot drinks are made." />
            : <Skeleton className="h-60" />}
        </Card>
      </div>

      {/* Live queue + attention */}
      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <Card pad={false}>
          <div className="card-pad pb-0"><CardHeader title="Live robot queue" sub="From Makr Shakr — refreshes every 5 seconds" icon={<Bot size={16} />} domain="robot"
            right={<Link to="/orders" className="text-xs text-gold-300 hover:underline">Open live orders</Link>} /></div>
          <div className="max-h-[340px] overflow-y-auto">
            {robot.data && robot.data.queue.length === 0 && <Empty icon={<Martini size={20} />} title="Queue is empty" sub="New Toast drink orders will appear here within ~30 seconds." />}
            {!robot.data && <div className="space-y-2 p-5">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>}
            {robot.data && robot.data.queue.length > 0 && (
              <table className="table">
                <thead><tr><th>Drink</th><th>Toast order</th><th>Status</th><th className="text-right">Since</th></tr></thead>
                <tbody>
                  {robot.data.queue.slice(0, 12).map((q) => {
                    const d = catalog.data?.find((x) => x.id === q.drinkId);
                    const m = MAKR_META[q.status];
                    return (
                      <tr key={q.makrDrinkId}>
                        <td><div className="flex items-center gap-3">{d && <DrinkThumb src={d.image} alt={q.name} size={34} />}<span className="font-medium text-ink-100">{q.name}</span></div></td>
                        <td className="font-mono text-xs text-ink-300">{q.orderName.split(" · ").slice(1).join(" · ")}</td>
                        <td><Pill tone={m.tone} dot>{m.label}{q.deliveryPosition ? ` · bay ${q.deliveryPosition}` : ""}</Pill></td>
                        <td className="text-right text-xs tabular-nums text-ink-300"><Ago at={q.updatedAt} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Needs attention" sub="Exceptions and open alerts" icon={<AlertTriangle size={16} />} domain="requests"
            right={<Link to="/alerts" className="text-xs text-gold-300 hover:underline">Alerts</Link>} />
          <div className="space-y-2">
            {openAlerts.slice(0, 3).map((a) => (
              <Link key={a.id} to={a.link ?? "/alerts"} className="flex items-start gap-3 rounded-xl border border-white/[0.05] bg-white/[0.02] px-3 py-2.5 hover:bg-white/[0.04]">
                <Pill tone={SEVERITY_META[a.severity].tone}>{SEVERITY_META[a.severity].label}</Pill>
                <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium text-ink-100">{a.title}</div><div className="truncate text-xs text-ink-300">{a.detail}</div></div>
                <span className="shrink-0 text-[11px] text-ink-400"><Ago at={a.at} /></span>
              </Link>
            ))}
            {attention.filter((r) => !openAlerts.some((a) => a.id.endsWith(String(r.id)))).slice(0, 3).map((r) => (
              <Link key={r.id} to={`/orders?focus=${r.id}`} className="flex items-center gap-3 rounded-xl border border-white/[0.05] bg-white/[0.02] px-3 py-2.5 hover:bg-white/[0.04]">
                <RequestStatusPill status={r.status} />
                <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium text-ink-100">{r.toastItemName}</div><div className="truncate text-xs text-ink-300">{REQUEST_META[r.status].hint}</div></div>
                <span className="shrink-0 text-[11px] text-ink-400">{fmtTime(r.receivedAt)}</span>
              </Link>
            ))}
            {today.data && openAlerts.length === 0 && attention.length === 0 && (
              <Empty icon={<Sparkles size={20} />} title="Nothing needs attention" sub="Every drink today reached the robot." />
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
