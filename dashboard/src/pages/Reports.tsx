import { useMemo, useState } from "react";
import clsx from "clsx";
import {
  Printer, Download, Mail, CalendarDays, CalendarRange, Calendar, FileText, Lightbulb, TriangleAlert, Trophy, Clock, BarChart3,
  CircleCheck, Info,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../data/api";
import { useApi, useLocalState, useNow } from "../lib/hooks";
import { byDrink, daily, downloadFile, hourly, kpis, orderToDeliverySec, toCsv, type Kpis } from "../lib/analytics";
import { addDays, bdRange, businessDateOf } from "../lib/time";
import {
  fmtBdDayMonth, fmtBdLong, fmtBdShort, fmtDateTime, fmtDuration, fmtHour, fmtMoney, fmtNum, fmtPct,
} from "../lib/format";
import { Card, CardHeader, Delta, Empty, ErrorNote, PageHeader, Segmented, Skeleton, SourceBadge, Toggle } from "../components/ui";
import { Pill, REQUEST_META } from "../components/status";
import { CHART, ChartTooltip } from "../components/charts";
import { CATEGORY_COLORS } from "../data/seed/catalog";
import type { RequestStatus } from "../data/types";
import { ownerNotes } from "./reports/notes";

type Kind = "daily" | "weekly" | "monthly";

interface Period { kind: Kind; from: string; to: string; prevFrom: string; prevTo: string; days: number; title: string; prevLabel: string }

function periodOf(kind: Kind, dailyBd: string, todayBd: string): Period {
  if (kind === "daily") {
    const p = addDays(dailyBd, -7);
    return { kind, from: dailyBd, to: dailyBd, prevFrom: p, prevTo: p, days: 1, title: "Daily close", prevLabel: "same day last week" };
  }
  const days = kind === "weekly" ? 7 : 30;
  const to = addDays(todayBd, -1); // complete business days only
  const from = addDays(to, -(days - 1));
  return {
    kind, from, to, prevFrom: addDays(from, -days), prevTo: addDays(from, -1), days,
    title: kind === "weekly" ? "Weekly summary" : "Monthly summary", prevLabel: `the previous ${days} days`,
  };
}

const EXCEPTIONS: { status: RequestStatus; note: string }[] = [
  { status: "FAILED", note: "Rejected by Makr Shakr. Safe to retry from Live orders." },
  { status: "UNCERTAIN", note: "Timed out. Check the robot queue before retrying so nothing is poured twice." },
  { status: "UNMAPPED", note: "Rung up in Toast with no robot recipe, so the robot never got it." },
  { status: "CANCELLED", note: "Voided before production. No drink was made." },
];

const OPEN_HOURS_FROM = 10; // chart shows 10 AM … 3 AM (business-day order)

/** Print overrides scoped to the report document: white paper, dark ink. */
const PRINT_CSS = `
@media print {
  @page { margin: 12mm; }
  .report-doc { background: #fff !important; border: none !important; box-shadow: none !important; padding: 0 !important; animation: none !important; }
  .report-doc, .report-doc * { color: #111 !important; border-color: #d9d9d9 !important; box-shadow: none !important; backdrop-filter: none !important; }
  .report-doc .rp-surface { background: #fff !important; }
  .report-doc .rp-muted { color: #555 !important; }
  .report-doc .text-ok { color: #047857 !important; }
  .report-doc .text-bad { color: #b91c1c !important; }
  .report-doc .text-warn { color: #b45309 !important; }
  .report-doc .gold-text { background: none !important; -webkit-text-fill-color: #8a5a00 !important; color: #8a5a00 !important; }
  .report-doc .recharts-cartesian-axis-tick-value { fill: #444 !important; }
  .report-doc .recharts-cartesian-grid line { stroke: #e5e5e5 !important; }
  .report-doc .rp-avoid { break-inside: avoid; }
  .report-doc table th { position: static !important; background: #f4f4f4 !important; }
}`;

export default function Reports() {
  const now = useNow(30_000);
  const todayBd = businessDateOf(new Date(now));
  const [kind, setKind] = useState<Kind>("daily");
  const [dailyBd, setDailyBd] = useState(() => addDays(todayBd, -1));
  const minBd = addDays(todayBd, -59);
  const period = periodOf(kind, dailyBd, todayBd);

  const sales = useApi(async () => {
    const res = await api.sales(period.prevFrom, period.to);
    return { ...res, period };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period.prevFrom, period.to, period.kind]);
  const catalog = useApi(() => api.catalog(), []);
  const venue = useApi(() => api.venue(), []);
  const users = useApi(() => api.users(), []);

  const report = useMemo(() => {
    const d = sales.data;
    if (!d || !catalog.data) return null;
    const p = d.period;
    const inCur = (bd: string) => bd >= p.from && bd <= p.to;
    const inPrev = (bd: string) => bd >= p.prevFrom && bd <= p.prevTo;
    const requests = d.requests.filter((r) => inCur(r.businessDate));
    const orders = d.orders.filter((o) => inCur(o.businessDate));
    const prevReq = d.requests.filter((r) => inPrev(r.businessDate));
    const prevOrd = d.orders.filter((o) => inPrev(o.businessDate));
    const hasPrev = new Set(prevOrd.map((o) => o.businessDate)).size >= Math.ceil(p.days * 0.9);
    const k = kpis(requests, orders);
    const kp = hasPrev ? kpis(prevReq, prevOrd) : null;
    const drinks = byDrink(requests, catalog.data);
    const prevDrinks = hasPrev ? byDrink(prevReq, catalog.data) : [];
    const hours = hourly(requests);
    const dailyPoints = daily(requests, orders, bdRange(p.from, p.to));
    const exceptions = EXCEPTIONS.map((e) => {
      const rows = requests.filter((r) => r.status === e.status);
      const items = new Map<string, number>();
      for (const r of rows) items.set(r.toastItemName, (items.get(r.toastItemName) ?? 0) + 1);
      return { ...e, count: rows.length, value: rows.reduce((s, r) => s + r.price, 0), items: [...items.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3) };
    });
    const notes = ownerNotes({ multiDay: p.days > 1, days: p.days, k, kp, prevLabel: p.prevLabel, hours, dailyPoints, drinks, prevDrinks, requests });
    return { p, requests, orders, k, kp, drinks, prevDrinks, hours, dailyPoints, exceptions, notes };
  }, [sales.data, catalog.data]);

  const owners = (users.data ?? []).filter((u) => u.role === "owner");
  const recipients = owners.length ? owners.map((u) => u.name) : ["Daniel"];
  const [schedules, setSchedules] = useLocalState("ic.reports.schedules", { daily: true, weekly: true });

  const exportCsv = () => {
    if (!report) return;
    const rows = [...report.requests]
      .sort((a, b) => Date.parse(a.receivedAt) - Date.parse(b.receivedAt))
      .map((r) => {
        const t = orderToDeliverySec(r);
        return {
          request_id: r.id, business_date: r.businessDate, received: fmtDateTime(r.receivedAt), check: r.toastCheckNumber,
          toast_item: r.toastItemName, drink_id: r.drinkId ?? "", status: r.status, price: r.price.toFixed(2),
          server: r.server, table: r.table, delivery_sec: t === null ? "" : Math.round(t), attempts: r.attempts, error: r.error ?? "",
        };
      });
    downloadFile(`insertcoin-${report.p.kind}-${report.p.from}${report.p.from !== report.p.to ? "_" + report.p.to : ""}.csv`, toCsv(rows));
  };

  const periodText = (p: Period) => (p.from === p.to ? fmtBdLong(p.from) : `${fmtBdShort(p.from)} – ${fmtBdShort(p.to)}`);
  const chartHours = useMemo(() => (report?.hours ?? []).filter((h) => h.hour >= OPEN_HOURS_FROM || h.hour < 3), [report]);

  return (
    <div className="space-y-6">
      <style>{PRINT_CSS}</style>
      <div className="no-print">
        <PageHeader
          title="Reports"
          sub="Printable close-out reports for the owner — built from the same numbers as Analytics"
          right={<>
            <button className="btn-ghost" onClick={exportCsv} disabled={!report}><Download size={16} /> Export CSV</button>
            <button className="btn-primary" onClick={() => window.print()} disabled={!report}><Printer size={16} /> Print / Save PDF</button>
          </>}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Segmented value={kind} onChange={setKind} options={[
            { value: "daily", label: <span className="inline-flex items-center gap-1.5"><CalendarDays size={14} />Daily close</span> },
            { value: "weekly", label: <span className="inline-flex items-center gap-1.5"><CalendarRange size={14} />Weekly</span> },
            { value: "monthly", label: <span className="inline-flex items-center gap-1.5"><Calendar size={14} />Monthly</span> },
          ]} />
          {kind === "daily" ? (
            <label className="flex items-center gap-2 text-sm text-ink-300">
              Business date
              <input type="date" className="input w-auto py-1.5" value={dailyBd} min={minBd} max={todayBd}
                onChange={(e) => e.target.value && setDailyBd(e.target.value < minBd ? minBd : e.target.value > todayBd ? todayBd : e.target.value)} />
            </label>
          ) : (
            <span className="text-sm text-ink-300">{periodText(period)} · complete business days</span>
          )}
          <SourceBadge domain="sales" />
        </div>
      </div>

      {(sales.error || catalog.error) && <div className="no-print"><ErrorNote error={(sales.error ?? catalog.error)!} onRetry={() => { sales.reload(); catalog.reload(); }} /></div>}

      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* ─── Report document ─── */}
        <article className="report-doc card card-pad animate-rise sm:p-8">
          {!report ? (
            <div className="space-y-4">
              <Skeleton className="h-10 w-64" />
              <div className="grid gap-3 sm:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20" />)}</div>
              <Skeleton className="h-56" />
              <Skeleton className="h-72" />
            </div>
          ) : (
            <>
              <header className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.08] pb-5">
                <div>
                  <div className="font-display text-2xl font-bold tracking-tight"><span className="gold-text">{venue.data?.name ?? "InsertCoin"}</span></div>
                  <div className="rp-muted text-xs text-ink-300">{venue.data ? `${venue.data.tagline} · ${venue.data.city}` : "Olympia, WA"}</div>
                </div>
                <div className="text-right">
                  <div className="font-display text-lg font-semibold text-white">{report.p.title}</div>
                  <div className="text-sm text-ink-200">{periodText(report.p)}{report.p.to === todayBd && <span className="rp-muted text-ink-400"> · in progress</span>}</div>
                  <div className="rp-muted mt-0.5 text-[11px] text-ink-400">Generated {fmtDateTime(new Date(now))} · compared with {report.p.prevLabel}</div>
                </div>
              </header>

              {/* KPI summary */}
              <section className="rp-avoid mt-6">
                <h4 className="label mb-3">Summary</h4>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  <KpiTile label="Robot drinks" v={fmtNum(report.k.drinks)} sel={(x) => x.drinks} k={report.k} kp={report.kp} prevFmt={fmtNum} />
                  <KpiTile label="Cocktail revenue" v={fmtMoney(report.k.robotRevenue)} sel={(x) => x.robotRevenue} k={report.k} kp={report.kp} prevFmt={fmtMoney} />
                  <KpiTile label="Venue sales" v={fmtMoney(report.k.venueRevenue)} sel={(x) => x.venueRevenue} k={report.k} kp={report.kp} prevFmt={fmtMoney} />
                  <KpiTile label="Checks" v={fmtNum(report.k.checks)} sel={(x) => x.checks} k={report.k} kp={report.kp} prevFmt={fmtNum} />
                  <KpiTile label="Avg check" v={fmtMoney(report.k.avgCheck, true)} sel={(x) => x.avgCheck} k={report.k} kp={report.kp} prevFmt={(v) => fmtMoney(v, true)} />
                  <KpiTile label="Order → delivery" v={fmtDuration(report.k.avgDeliverySec)} sel={(x) => x.avgDeliverySec} k={report.k} kp={report.kp} prevFmt={fmtDuration} invert />
                  <KpiTile label="Dispatch success" v={fmtPct(report.k.successRate, 1)} sel={(x) => x.successRate} k={report.k} kp={report.kp} prevFmt={(v) => fmtPct(v, 1)} />
                  <KpiTile label="Robot share of sales" v={fmtPct(report.k.venueRevenue ? report.k.robotRevenue / report.k.venueRevenue : 0, 1)}
                    sel={(x) => (x.venueRevenue ? x.robotRevenue / x.venueRevenue : 0)} k={report.k} kp={report.kp} prevFmt={(v) => fmtPct(v, 1)} />
                </div>
              </section>

              {/* Notes */}
              <section className="rp-avoid mt-7">
                <h4 className="label mb-3 flex items-center gap-1.5"><Lightbulb size={13} className="text-gold-300" /> Notes for the owner</h4>
                <ul className="space-y-2">
                  {report.notes.map((n, i) => (
                    <li key={i} className="rp-surface flex items-start gap-3 rounded-xl border border-white/[0.05] bg-white/[0.02] px-3.5 py-2.5 text-sm text-ink-100">
                      {n.tone === "good" ? <CircleCheck size={16} className="mt-0.5 shrink-0 text-ok" /> : n.tone === "warn" ? <TriangleAlert size={16} className="mt-0.5 shrink-0 text-warn" /> : <Info size={16} className="mt-0.5 shrink-0 text-info" />}
                      <span>{n.text}</span>
                    </li>
                  ))}
                </ul>
              </section>

              {/* Hourly + daily charts */}
              <section className={clsx("rp-avoid mt-7 grid gap-6", report.p.days > 1 && "lg:grid-cols-2")}>
                <div>
                  <h4 className="label mb-3 flex items-center gap-1.5"><Clock size={13} /> Robot drinks by hour{report.p.days > 1 && " (all days)"}</h4>
                  <div className="h-52">
                    <ResponsiveContainer>
                      <BarChart data={chartHours} margin={{ top: 6, right: 4, left: -20, bottom: 0 }}>
                        <CartesianGrid vertical={false} />
                        <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={8} />
                        <YAxis tickLine={false} axisLine={false} allowDecimals={false} />
                        <Tooltip content={<ChartTooltip format={(v, key) => (key === "revenue" ? fmtMoney(v) : fmtNum(v))} />} />
                        <Bar dataKey="drinks" name="Drinks" fill={CHART.gold} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                {report.p.days > 1 && (
                  <div>
                    <h4 className="label mb-3 flex items-center gap-1.5"><BarChart3 size={13} /> Cocktail revenue by day</h4>
                    <div className="h-52">
                      <ResponsiveContainer>
                        <BarChart data={report.dailyPoints.map((d) => ({ x: fmtBdDayMonth(d.bd), revenue: d.robotRevenue }))} margin={{ top: 6, right: 4, left: -8, bottom: 0 }}>
                          <CartesianGrid vertical={false} />
                          <XAxis dataKey="x" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={12} />
                          <YAxis tickLine={false} axisLine={false} tickFormatter={(v: number) => fmtMoney(v)} />
                          <Tooltip content={<ChartTooltip format={(v) => fmtMoney(v)} />} />
                          <Bar dataKey="revenue" name="Revenue" fill={CHART.ok} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}
              </section>

              {/* Top 10 */}
              <section className="rp-avoid mt-7">
                <h4 className="label mb-3 flex items-center gap-1.5"><Trophy size={13} /> Top 10 drinks</h4>
                {report.drinks.length ? (
                  <div className="overflow-x-auto rounded-xl border border-white/[0.06]">
                    <table className="table min-w-[560px]">
                      <thead><tr><th className="w-10">#</th><th>Drink</th><th>Category</th><th className="text-right">Units</th><th className="text-right">Revenue</th><th className="text-right">Share</th><th className="text-right">vs prev.</th></tr></thead>
                      <tbody>
                        {report.drinks.slice(0, 10).map((d, i) => {
                          const prev = report.prevDrinks.find((p) => p.drinkId === d.drinkId)?.units ?? 0;
                          return (
                            <tr key={d.drinkId}>
                              <td className="tabular-nums text-ink-300">{i + 1}</td>
                              <td className="font-medium text-ink-100">{d.name}</td>
                              <td>
                                <span className="inline-flex items-center gap-1.5 text-xs text-ink-200">
                                  <span className="h-2 w-2 rounded-full" style={{ background: CATEGORY_COLORS[d.category as keyof typeof CATEGORY_COLORS] ?? "#5b6787" }} />{d.category}
                                </span>
                              </td>
                              <td className="text-right font-semibold tabular-nums text-white">{fmtNum(d.units)}</td>
                              <td className="text-right tabular-nums text-ink-100">{fmtMoney(d.revenue)}</td>
                              <td className="text-right tabular-nums text-ink-300">{fmtPct(d.share, 1)}</td>
                              <td className="text-right">{report.kp ? <Delta cur={d.units} prev={prev} /> : <span className="text-xs text-ink-400">—</span>}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : <Empty title="No robot drinks in this period" />}
              </section>

              {/* Exceptions */}
              <section className="rp-avoid mt-7">
                <h4 className="label mb-3 flex items-center gap-1.5"><TriangleAlert size={13} /> Exceptions</h4>
                <div className="grid gap-3 sm:grid-cols-2">
                  {report.exceptions.map((e) => {
                    const m = REQUEST_META[e.status];
                    return (
                      <div key={e.status} className="rp-surface rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                        <div className="flex items-center justify-between gap-3">
                          <Pill tone={e.count ? m.tone : "muted"} dot>{m.label}</Pill>
                          <div className="text-right">
                            <span className="font-display text-xl font-semibold tabular-nums text-white">{fmtNum(e.count)}</span>
                            {e.count > 0 && <span className="rp-muted ml-2 text-xs text-ink-400">{fmtMoney(e.value)}</span>}
                          </div>
                        </div>
                        <p className="rp-muted mt-2 text-xs text-ink-300">{e.note}</p>
                        {e.items.length > 0 && (
                          <p className="mt-1.5 text-xs text-ink-200">{e.items.map(([name, c]) => `${name} ×${c}`).join(" · ")}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              <footer className="rp-muted mt-8 border-t border-white/[0.06] pt-4 text-[11px] text-ink-400">
                Robot drinks count once Makr Shakr accepts them and they are not cancelled. Venue sales are Toast subtotals net of discounts, before tax and tip.
                Times are venue time ({venue.data?.timezone ?? "America/Los_Angeles"}); business days roll over at {venue.data ? fmtHour(venue.data.businessDayStartHour) : "4 AM"}.
              </footer>
            </>
          )}
        </article>

        {/* ─── Side: scheduled emails ─── */}
        <div className="no-print space-y-4">
          <Card>
            <CardHeader title="Scheduled emails" sub="Reports sent automatically to the owner" icon={<Mail size={16} />} domain="alerts" />
            <div className="space-y-3">
              {[
                { key: "daily" as const, name: "Daily summary", when: "Every day · 4:05 AM", desc: "Yesterday's close: drinks, revenue, top cocktails, exceptions." },
                { key: "weekly" as const, name: "Weekly summary", when: "Mondays · 9:00 AM", desc: "Last 7 business days vs the week before." },
              ].map((s) => (
                <div key={s.key} className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-ink-100">{s.name}</div>
                      <div className="text-xs text-gold-300">{s.when}</div>
                    </div>
                    <Toggle checked={schedules[s.key]} onChange={(v) => setSchedules({ ...schedules, [s.key]: v })} label={`${s.name} email`} />
                  </div>
                  <p className="mt-2 text-xs text-ink-300">{s.desc}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-ink-400">To</span>
                    {recipients.map((r) => <Pill key={r} tone="gold">{r}</Pill>)}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-white/[0.06] bg-ink-900/60 px-3 py-2.5 text-xs text-ink-300">
              <Info size={14} className="mt-0.5 shrink-0 text-info" />
              <span>Delivery activates when email is configured. Until then these toggles only record the preference on this device.</span>
            </div>
          </Card>
          <Card>
            <CardHeader title="About these reports" icon={<FileText size={16} />} />
            <ul className="space-y-2 text-xs text-ink-300">
              <li>Daily close compares with the same weekday last week; weekly and monthly compare with the previous equal period.</li>
              <li>Weekly and monthly reports use complete business days only (they end yesterday).</li>
              <li>Use <span className="text-ink-100">Print / Save PDF</span> and choose “Save as PDF” to keep a copy. Controls are left off the printout.</li>
              <li>Export CSV gives one row per robot drink request in the period.</li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}

function KpiTile({ label, v, sel, k, kp, prevFmt, invert }: {
  label: string; v: string; sel: (x: Kpis) => number; k: Kpis; kp: Kpis | null; prevFmt: (v: number) => string; invert?: boolean;
}) {
  return (
    <div className="rp-surface rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
      <div className="label !text-[10px]">{label}</div>
      <div className="mt-1.5 font-display text-xl font-semibold tabular-nums text-white">{v}</div>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px]">
        {kp ? <><Delta cur={sel(k)} prev={sel(kp)} invert={invert} /><span className="rp-muted text-ink-400">prev. {prevFmt(sel(kp))}</span></> : <span className="rp-muted text-ink-400">no comparison</span>}
      </div>
    </div>
  );
}
