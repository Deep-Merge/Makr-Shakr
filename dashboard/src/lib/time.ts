/**
 * Venue-time helpers. Everything the owner sees is in the venue's timezone and
 * grouped by Toast business date (a "day" runs from businessDayStartHour to the
 * same hour next day), never by the browser's local midnight.
 */

export const VENUE_TZ = "America/Los_Angeles";
export const BUSINESS_DAY_START_HOUR = 4;

export interface ZonedParts {
  year: number;
  month: number; // 1..12
  day: number;
  hour: number;
  minute: number;
  weekday: number; // 0 = Sunday
}

const dtfCache = new Map<string, Intl.DateTimeFormat>();
function dtf(tz: string) {
  let f = dtfCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit", weekday: "short",
    });
    dtfCache.set(tz, f);
  }
  return f;
}
const WD: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

export function zoned(date: Date, tz = VENUE_TZ): ZonedParts {
  const p: Record<string, string> = {};
  for (const part of dtf(tz).formatToParts(date)) p[part.type] = part.value;
  return {
    year: +p.year, month: +p.month, day: +p.day,
    hour: +p.hour % 24, minute: +p.minute, weekday: WD[p.weekday] ?? 0,
  };
}

function offsetMs(date: Date, tz: string): number {
  const z = zoned(date, tz);
  const asUtc = Date.UTC(z.year, z.month - 1, z.day, z.hour, z.minute, date.getUTCSeconds());
  return asUtc - (date.getTime() - date.getUTCMilliseconds());
}

/** Convert a venue-local wall-clock time to a UTC Date. */
export function localToUtc(y: number, m: number, d: number, h = 0, min = 0, tz = VENUE_TZ): Date {
  const guess = new Date(Date.UTC(y, m - 1, d, h, min));
  const off1 = offsetMs(guess, tz);
  const first = new Date(guess.getTime() - off1);
  const off2 = offsetMs(first, tz);
  return off1 === off2 ? first : new Date(guess.getTime() - off2);
}

const pad = (n: number) => String(n).padStart(2, "0");
export const bdKey = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

/** Toast business date an instant belongs to. */
export function businessDateOf(date: Date, tz = VENUE_TZ, startHour = BUSINESS_DAY_START_HOUR): string {
  const shifted = new Date(date.getTime() - startHour * 3600_000);
  const z = zoned(shifted, tz);
  return bdKey(z.year, z.month, z.day);
}

export function parseBd(bd: string): { y: number; m: number; d: number } {
  const [y, m, d] = bd.split("-").map(Number);
  return { y, m, d };
}

/** [start, end) UTC instants of a business date. */
export function businessDayRange(bd: string, tz = VENUE_TZ, startHour = BUSINESS_DAY_START_HOUR): [Date, Date] {
  const { y, m, d } = parseBd(bd);
  const start = localToUtc(y, m, d, startHour, 0, tz);
  const next = addDays(bd, 1);
  const n = parseBd(next);
  return [start, localToUtc(n.y, n.m, n.d, startHour, 0, tz)];
}

export function addDays(bd: string, days: number): string {
  const { y, m, d } = parseBd(bd);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return bdKey(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

export function weekdayOfBd(bd: string): number {
  const { y, m, d } = parseBd(bd);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function bdRange(fromBd: string, toBd: string): string[] {
  const out: string[] = [];
  for (let cur = fromBd; cur <= toBd; cur = addDays(cur, 1)) out.push(cur);
  return out;
}

/** Venue-local hour (0..23) of an instant. */
export const venueHour = (iso: string | Date) => zoned(typeof iso === "string" ? new Date(iso) : iso).hour;
