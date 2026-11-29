/**
 * Pure aggregations over the domain contract. Used identically for seed and
 * live data — the live backend may later pre-aggregate, but the numbers must
 * match these definitions (see plan §7 "Metric definitions").
 */
import type { Drink, DrinkCategory, RobotRequest, SalesOrder } from "../data/types";
import { venueHour, weekdayOfBd } from "./time";

/** A robot drink "counts" once Makr Shakr accepted it and it was not cancelled. */
export const COUNTED: RobotRequest["status"][] = ["SENT", "PRODUCING", "DELIVERING", "READY", "DELIVERED"];
export const isCounted = (r: RobotRequest) => COUNTED.includes(r.status);
export const isInFlight = (r: RobotRequest) => ["DISPATCHING", "SENT", "PRODUCING", "DELIVERING", "READY"].includes(r.status);
export const isProblem = (r: RobotRequest) => ["FAILED", "UNCERTAIN", "UNMAPPED"].includes(r.status);

export const orderToDeliverySec = (r: RobotRequest) =>
  r.deliveredAt && r.dispatchedAt ? (Date.parse(r.deliveredAt) - Date.parse(r.dispatchedAt)) / 1000 : null;

export interface Kpis {
  drinks: number;
  robotRevenue: number;
  venueRevenue: number;
  checks: number;
  guests: number;
  avgCheck: number;
  avgDeliverySec: number;
  peakHour: number | null;
  peakHourDrinks: number;
  problems: number;
  successRate: number;
}

export function kpis(requests: RobotRequest[], orders: SalesOrder[]): Kpis {
  const counted = requests.filter(isCounted);
  const byHour = hourly(requests);
  const peak = byHour.reduce((best, h) => (h.drinks > (best?.drinks ?? 0) ? h : best), null as null | HourPoint);
  const times = counted.map(orderToDeliverySec).filter((v): v is number => v !== null);
  const attempted = requests.filter((r) => r.status !== "UNMAPPED" && r.status !== "RECEIVED" && r.status !== "SKIPPED");
  const venueRevenue = orders.reduce((s, o) => s + o.subtotal - o.discount, 0);
  return {
    drinks: counted.length,
    robotRevenue: counted.reduce((s, r) => s + r.price, 0),
    venueRevenue,
    checks: orders.length,
    guests: orders.reduce((s, o) => s + o.guests, 0),
    avgCheck: orders.length ? venueRevenue / orders.length : 0,
    avgDeliverySec: times.length ? times.reduce((s, v) => s + v, 0) / times.length : 0,
    peakHour: peak?.drinks ? peak.hour : null,
    peakHourDrinks: peak?.drinks ?? 0,
    problems: requests.filter(isProblem).length,
    successRate: attempted.length ? attempted.filter((r) => isCounted(r)).length / attempted.length : 1,
  };
}

export interface HourPoint { hour: number; label: string; drinks: number; revenue: number; }

/** Hours in business-day order: 4 AM … 3 AM. */
export const BUSINESS_HOURS = Array.from({ length: 24 }, (_, i) => (i + 4) % 24);

export function hourly(requests: RobotRequest[]): HourPoint[] {
  const m = new Map<number, HourPoint>();
  for (const h of BUSINESS_HOURS) m.set(h, { hour: h, label: hourLabel(h), drinks: 0, revenue: 0 });
  for (const r of requests) {
    if (!isCounted(r)) continue;
    const p = m.get(venueHour(r.receivedAt))!;
    p.drinks++; p.revenue += r.price;
  }
  return BUSINESS_HOURS.map((h) => m.get(h)!);
}

export function hourLabel(h: number) {
  if (h === 0) return "12a";
  if (h === 12) return "12p";
  return h < 12 ? `${h}a` : `${h - 12}p`;
}

export interface DrinkStat { drinkId: string; name: string; image: string; category: DrinkCategory | "Unmapped"; units: number; revenue: number; share: number; avgDeliverySec: number; }

export function byDrink(requests: RobotRequest[], catalog: Drink[]): DrinkStat[] {
  const cat = new Map(catalog.map((d) => [d.id, d]));
  const m = new Map<string, { units: number; revenue: number; times: number[] }>();
  let total = 0;
  for (const r of requests) {
    if (!isCounted(r) || !r.drinkId) continue;
    const e = m.get(r.drinkId) ?? { units: 0, revenue: 0, times: [] };
    e.units++; e.revenue += r.price; total++;
    const t = orderToDeliverySec(r); if (t !== null) e.times.push(t);
    m.set(r.drinkId, e);
  }
  return [...m.entries()]
    .map(([id, e]) => {
      const d = cat.get(id);
      return {
        drinkId: id, name: d?.displayName ?? id, image: d?.image ?? "", category: d?.category ?? "Unmapped",
        units: e.units, revenue: e.revenue, share: total ? e.units / total : 0,
        avgDeliverySec: e.times.length ? e.times.reduce((s, v) => s + v, 0) / e.times.length : 0,
      } as DrinkStat;
    })
    .sort((a, b) => b.units - a.units);
}

export function byCategory(requests: RobotRequest[], catalog: Drink[]) {
  const cat = new Map(catalog.map((d) => [d.id, d.category]));
  const m = new Map<string, number>();
  let total = 0;
  for (const r of requests) {
    if (!isCounted(r) || !r.drinkId) continue;
    const c = cat.get(r.drinkId) ?? "Other";
    m.set(c, (m.get(c) ?? 0) + 1); total++;
  }
  return [...m.entries()].map(([name, value]) => ({ name, value, share: total ? value / total : 0 })).sort((a, b) => b.value - a.value);
}

export interface DayPoint { bd: string; drinks: number; robotRevenue: number; venueRevenue: number; checks: number; avgDeliverySec: number; problems: number; }

export function daily(requests: RobotRequest[], orders: SalesOrder[], days: string[]): DayPoint[] {
  const m = new Map<string, DayPoint & { _t: number[] }>();
  for (const bd of days) m.set(bd, { bd, drinks: 0, robotRevenue: 0, venueRevenue: 0, checks: 0, avgDeliverySec: 0, problems: 0, _t: [] });
  for (const r of requests) {
    const p = m.get(r.businessDate); if (!p) continue;
    if (isCounted(r)) { p.drinks++; p.robotRevenue += r.price; const t = orderToDeliverySec(r); if (t !== null) p._t.push(t); }
    if (isProblem(r)) p.problems++;
  }
  for (const o of orders) { const p = m.get(o.businessDate); if (p) { p.venueRevenue += o.subtotal - o.discount; p.checks++; } }
  return days.map((bd) => { const { _t, ...p } = m.get(bd)!; return { ...p, avgDeliverySec: _t.length ? _t.reduce((s, v) => s + v, 0) / _t.length : 0 }; });
}

/** weekday (0=Sun) × business hour drink counts, averaged per weekday occurrence. */
export function heatmap(requests: RobotRequest[]): { weekday: number; hour: number; value: number }[] {
  const counts = new Map<string, number>();
  const occurrences = new Map<number, Set<string>>();
  for (const r of requests) {
    if (!isCounted(r)) continue;
    const wd = weekdayOfBd(r.businessDate);
    const h = venueHour(r.receivedAt);
    counts.set(`${wd}:${h}`, (counts.get(`${wd}:${h}`) ?? 0) + 1);
    if (!occurrences.has(wd)) occurrences.set(wd, new Set());
    occurrences.get(wd)!.add(r.businessDate);
  }
  const out: { weekday: number; hour: number; value: number }[] = [];
  for (let wd = 0; wd < 7; wd++) for (const h of BUSINESS_HOURS) {
    const n = occurrences.get(wd)?.size || 1;
    out.push({ weekday: wd, hour: h, value: (counts.get(`${wd}:${h}`) ?? 0) / n });
  }
  return out;
}

export function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]);
  const esc = (v: unknown) => { const s = v === null || v === undefined ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
}

export function downloadFile(name: string, content: string, type = "text/csv") {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
