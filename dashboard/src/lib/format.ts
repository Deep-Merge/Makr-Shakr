import { VENUE_TZ, parseBd } from "./time";

const money0 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const money2 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 });
const num = new Intl.NumberFormat("en-US");
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

export const fmtMoney = (v: number, cents = false) => (cents ? money2 : money0).format(v);
export const fmtNum = (v: number) => num.format(Math.round(v));
export const fmtCompact = (v: number) => compact.format(v);
export const fmtPct = (v: number, digits = 0) => `${(v * 100).toFixed(digits)}%`;

export function fmtDelta(cur: number, prev: number): { text: string; dir: "up" | "down" | "flat"; ratio: number } {
  if (!prev) return { text: cur ? "new" : "—", dir: cur ? "up" : "flat", ratio: 0 };
  const r = (cur - prev) / prev;
  if (Math.abs(r) < 0.005) return { text: "0%", dir: "flat", ratio: 0 };
  return { text: `${r > 0 ? "+" : ""}${(r * 100).toFixed(Math.abs(r) < 0.1 ? 1 : 0)}%`, dir: r > 0 ? "up" : "down", ratio: r };
}

const timeF = new Intl.DateTimeFormat("en-US", { timeZone: VENUE_TZ, hour: "numeric", minute: "2-digit" });
const timeSecF = new Intl.DateTimeFormat("en-US", { timeZone: VENUE_TZ, hour: "numeric", minute: "2-digit", second: "2-digit" });
const dateTimeF = new Intl.DateTimeFormat("en-US", { timeZone: VENUE_TZ, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const longDateF = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric", year: "numeric" });
const shortDateF = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" });
const dayMonthF = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric" });

const toDate = (v: string | Date) => (typeof v === "string" ? new Date(v) : v);
export const fmtTime = (v: string | Date) => timeF.format(toDate(v));
export const fmtTimeSec = (v: string | Date) => timeSecF.format(toDate(v));
export const fmtDateTime = (v: string | Date) => dateTimeF.format(toDate(v));

const bdDate = (bd: string) => { const { y, m, d } = parseBd(bd); return new Date(Date.UTC(y, m - 1, d, 12)); };
export const fmtBdLong = (bd: string) => longDateF.format(bdDate(bd));
export const fmtBdShort = (bd: string) => shortDateF.format(bdDate(bd));
export const fmtBdDayMonth = (bd: string) => dayMonthF.format(bdDate(bd));

export function fmtHour(h: number): string {
  const hh = ((h % 24) + 24) % 24;
  if (hh === 0) return "12 AM";
  if (hh === 12) return "12 PM";
  return hh < 12 ? `${hh} AM` : `${hh - 12} PM`;
}

export function fmtDuration(sec: number): string {
  if (!isFinite(sec) || sec < 0) return "—";
  if (sec < 60) return `${Math.round(sec)}s`;
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  if (m < 60) return s ? `${m}m ${s}s` : `${m}m`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

export function fmtAgo(v: string | Date, now = Date.now()): string {
  const s = Math.max(0, (now - toDate(v).getTime()) / 1000);
  if (s < 10) return "just now";
  if (s < 60) return `${Math.floor(s)}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export const shortGuid = (g: string | null | undefined) => (g ? g.slice(0, 8) : "—");
