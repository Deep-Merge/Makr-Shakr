/**
 * Deterministic seed generator.
 *
 * Produces Toast orders + robot requests per business date with realistic
 * arcade-bar dynamics. Same business date ⇒ same data on every reload, so
 * screenshots and demos are stable. In-flight statuses are derived from the
 * clock at read time, so the live queue moves while you watch.
 */
import type { RequestEvent, RequestStatus, RobotRequest, SalesOrder } from "../types";
import { SEED_DRINKS, POPULARITY, SEED_UNMAPPED_TOAST } from "./catalog";
import { addDays, businessDayRange, parseBd, localToUtc, weekdayOfBd } from "../../lib/time";
import { clock } from "../clock";

// ─── PRNG ───────────────────────────────────────────────────────────────────

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function rng(seed: string) {
  let a = hash(seed);
  const next = () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: <T,>(arr: T[]) => arr[Math.floor(next() * arr.length)],
    chance: (p: number) => next() < p,
    normal: (mu: number, sd: number) => {
      const u = 1 - next(), v = next();
      return mu + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    },
    hex: (n: number) => Array.from({ length: n }, () => Math.floor(next() * 16).toString(16)).join(""),
    weighted: <T,>(items: T[], weights: number[]) => {
      const total = weights.reduce((s, w) => s + w, 0);
      let r = next() * total;
      for (let i = 0; i < items.length; i++) { r -= weights[i]; if (r <= 0) return items[i]; }
      return items[items.length - 1];
    },
  };
}
const uuid = (r: ReturnType<typeof rng>) => `${r.hex(8)}-${r.hex(4)}-4${r.hex(3)}-${r.pick(["8", "9", "a", "b"])}${r.hex(3)}-${r.hex(12)}`;

// ─── Venue rhythm ───────────────────────────────────────────────────────────

/** Local opening window per weekday, as hours since local midnight (26 = 2 AM next day). */
export const OPEN_HOURS: Record<number, [number, number]> = {
  0: [11, 24], 1: [15, 24], 2: [15, 24], 3: [15, 24], 4: [15, 25], 5: [12, 26], 6: [11, 26],
};
/** Relative demand by local hour (11..25). */
const HOUR_CURVE: Record<number, number> = {
  11: 0.25, 12: 0.45, 13: 0.5, 14: 0.45, 15: 0.55, 16: 0.7, 17: 0.95, 18: 1.15, 19: 1.35,
  20: 1.55, 21: 1.7, 22: 1.45, 23: 1.05, 24: 0.65, 25: 0.35,
};
const DAY_VOLUME: Record<number, number> = { 0: 135, 1: 62, 2: 70, 3: 78, 4: 104, 5: 182, 6: 214 };

const SERVERS = ["Alyssa R.", "Marcus T.", "Jordan K.", "Priya S.", "Tyler M.", "Sam W.", "Destiny L."];
const TABLES = ["Bar 1", "Bar 2", "Bar 3", "Bar 4", "Bar 5", "Bar 6", "Table 4", "Table 7", "Table 9", "Table 12", "Arcade 1", "Arcade 2", "Patio 2", "Booth 3"];

export const SEED_HISTORY_DAYS = 60;
/** Business date that had a robot FENCE_ERROR outage (relative to today). */
export const OUTAGE_DAYS_AGO = 9;

export interface Timeline {
  received: number;
  dispatched: number;
  producing: number;
  delivering: number;
  ready: number;
  delivered: number;
}

export interface SeedRequest extends Omit<RobotRequest, "status" | "events" | "deliveredAt" | "dispatchedAt"> {
  outcome: "ok" | "retried" | "failed" | "uncertain" | "cancelled" | "unmapped";
  t: Timeline;
  failReason?: string;
}

export interface DayData {
  bd: string;
  orders: SalesOrder[];
  requests: SeedRequest[];
}

const cache = new Map<string, DayData>();
const drinkIds = SEED_DRINKS.map((d) => d.id);
const drinkWeights = drinkIds.map((id) => POPULARITY[id] ?? 1);
const drinkById = new Map(SEED_DRINKS.map((d) => [d.id, d]));

export function generateDay(bd: string, todayBd: string): DayData {
  const key = bd;
  const hit = cache.get(key);
  if (hit) return hit;

  const r = rng("insertcoin:" + bd);
  const wd = weekdayOfBd(bd);
  let [openH, closeH] = OPEN_HOURS[wd];
  // Sample "today" always has activity: if the dashboard is opened before (or just after)
  // the usual opening time, today's sample service starts ~6 hours before now instead,
  // so the Overview, Live orders and charts are never empty during a daytime demo.
  let earlyDemo = false;
  if (bd === todayBd) {
    const { y: ty, m: tm, d: td } = parseBd(bd);
    const nowH = (clock.now() - localToUtc(ty, tm, td, 0, 0).getTime()) / 3600000;
    if (nowH < openH + 3) { openH = Math.max(5, Math.floor(nowH) - 6); earlyDemo = true; }
  }
  const ageDays = Math.round((Date.parse(todayBd) - Date.parse(bd)) / 86400000);
  const trend = 1 + (SEED_HISTORY_DAYS - ageDays) * 0.0018; // gentle growth
  const holiday = bd.endsWith("-11-26") ? 0.55 : bd.endsWith("-10-31") ? 1.35 : 1; // Thanksgiving / Halloween
  const robotTarget = Math.max(20, Math.round(DAY_VOLUME[wd] * trend * holiday * r.normal(1, 0.09) * (earlyDemo ? 1.35 : 1)));
  const orderCount = Math.round(robotTarget / 1.24); // ≈1.24 robot units per order
  const { y, m, d } = parseBd(bd);
  const outageBd = addDays(todayBd, -OUTAGE_DAYS_AGO);
  const outage = bd === outageBd ? { start: 21 * 60 + 12, end: 21 * 60 + 34 } : null; // local minutes

  const hours: number[] = [];
  const weights: number[] = [];
  for (let h = openH; h < closeH; h++) { hours.push(h); weights.push(HOUR_CURVE[h] ?? (earlyDemo ? 0.85 : 0.3)); }

  const orders: SalesOrder[] = [];
  const requests: SeedRequest[] = [];
  let reqSeq = 0;
  const idBase = (Date.parse(bd) / 86400000) * 1000;
  const arms = [0, 0]; // two robotic arms work in parallel; value = ms when free

  // Pre-generate open times, sorted, so the robot queue simulation is causal.
  const opens: number[] = [];
  for (let i = 0; i < orderCount; i++) {
    const h = r.weighted(hours, weights);
    const min = r.int(0, 59);
    const sec = r.int(0, 59);
    const t = localToUtc(y, m, d, 0, 0).getTime() + (h * 60 + min) * 60000 + sec * 1000;
    opens.push(t);
  }
  opens.sort((a, b) => a - b);

  for (let i = 0; i < orderCount; i++) {
    const openedAt = opens[i];
    const guests = r.weighted([1, 2, 3, 4, 5, 6], [30, 34, 14, 12, 6, 4]);
    const robotCount = r.weighted([0, 1, 2, 3, 4], [38, 30, 19, 9, 4]);
    const otherDrinks = r.weighted([0, 1, 2, 3], [45, 30, 17, 8]);
    const foodItems = r.weighted([0, 1, 2, 3, 4], [30, 28, 24, 12, 6]);
    const server = r.pick(SERVERS);
    const table = r.pick(TABLES);
    const orderGuid = uuid(r);
    const checkNumber = 100 + i + (wd * 7) % 50;
    let robotRevenue = 0;
    let robotDrinks = 0;

    for (let k = 0; k < robotCount; k++) {
      // occasionally an unmapped cocktail is rung up (what Mapping Center flags)
      const unmappedHit = r.chance(0.012);
      const selectionGuid = uuid(r);
      const qty = r.chance(0.12) ? 2 : 1;
      for (let unit = 1; unit <= qty; unit++) {
        reqSeq++;
        const received = openedAt + r.int(20, 240) * 1000 + k * 4000;
        const pollLag = r.int(2, 30) * 1000;
        if (unmappedHit) {
          const t = SEED_UNMAPPED_TOAST[0];
          requests.push({
            id: idBase + reqSeq, toastOrderGuid: orderGuid, toastCheckNumber: checkNumber, selectionGuid, unitIndex: unit,
            drinkId: null, toastItemGuid: t.guid, toastItemName: t.name, recipeId: null,
            orderName: `${t.name} · Toast ${orderGuid.slice(0, 8)} · ${unit}`, makrDrinkId: null, attempts: 0,
            error: "No enabled mapping for Toast item GUID", price: t.price, server, table, businessDate: bd,
            receivedAt: new Date(received).toISOString(), outcome: "unmapped",
            t: { received, dispatched: received + pollLag, producing: 0, delivering: 0, ready: 0, delivered: 0 },
          });
          robotRevenue += t.price;
          continue;
        }
        const drinkId = r.weighted(drinkIds, drinkWeights);
        const drink = drinkById.get(drinkId)!;
        const dispatched = received + pollLag;
        const localMin = Math.round((dispatched - localToUtc(y, m, d, 0, 0).getTime()) / 60000);
        const inOutage = outage && localMin >= outage.start && localMin < outage.end;

        let outcome: SeedRequest["outcome"] = "ok";
        let failReason: string | undefined;
        let start = dispatched;
        if (inOutage) {
          outcome = "retried";
          failReason = "Makr Shakr 409: bar status FENCE_ERROR — not accepting drinks";
          start = localToUtc(y, m, d, 0, 0).getTime() + outage!.end * 60000 + r.int(5, 40) * 1000;
        } else if (r.chance(0.006)) {
          outcome = "retried"; failReason = "Makr Shakr 503: upstream unavailable"; start = dispatched + 30_000;
        } else if (r.chance(0.0025)) {
          outcome = "uncertain"; failReason = "ReadTimeout after 45s — drink may have been created";
        } else if (r.chance(0.002)) {
          outcome = "failed"; failReason = "Makr Shakr 400: recipe not available on bar";
        } else if (r.chance(0.004)) {
          outcome = "cancelled";
        }

        const makeSec = 62 + r.int(0, 38) + drink.ingredients.length * 4 + (drink.category === "Fishbowls" ? 25 : 0);
        const arm = arms[0] <= arms[1] ? 0 : 1;
        const queueStart = Math.max(start + r.int(2, 6) * 1000, arms[arm]);
        const producing = queueStart;
        const delivering = producing + makeSec * 1000;
        const ready = delivering + r.int(8, 15) * 1000;
        const delivered = ready + r.int(15, 140) * 1000;
        if (outcome === "ok" || outcome === "retried") arms[arm] = delivering;

        const price = drink.price;
        if (outcome !== "cancelled" && outcome !== "failed") { robotRevenue += price; robotDrinks++; }
        requests.push({
          id: idBase + reqSeq, toastOrderGuid: orderGuid, toastCheckNumber: checkNumber, selectionGuid, unitIndex: unit,
          drinkId, toastItemGuid: drink.toastItemGuid, toastItemName: drink.toastName, recipeId: drink.makrRecipeId,
          orderName: `${drink.toastName.replace(/\s+/g, " ")} · Toast ${orderGuid.slice(0, 8)} · ${unit}`,
          makrDrinkId: outcome === "failed" ? null : r.hex(24),
          attempts: outcome === "retried" ? (inOutage ? r.int(2, 4) : 2) : outcome === "ok" || outcome === "cancelled" ? 1 : outcome === "failed" ? 3 : 1,
          error: failReason ?? null, price, server, table, businessDate: bd,
          receivedAt: new Date(received).toISOString(), outcome, failReason,
          t: { received, dispatched, producing, delivering, ready, delivered },
        });
      }
    }

    const otherRevenue = otherDrinks * r.pick([7, 8, 9, 11, 12]) + foodItems * r.pick([9, 12, 14, 16]);
    const subtotal = robotRevenue + otherRevenue + (r.chance(0.08) ? 20 : 0); // game cards
    const discount = r.chance(0.07) ? Math.round(subtotal * 0.1) : 0;
    const tax = Math.round((subtotal - discount) * 0.091 * 100) / 100;
    const tip = Math.round((subtotal - discount) * r.pick([0, 0.15, 0.18, 0.2, 0.22]) * 100) / 100;
    const duration = r.int(25, 160) * 60000;
    orders.push({
      guid: orderGuid, checkNumber, businessDate: bd,
      openedAt: new Date(openedAt).toISOString(),
      closedAt: new Date(openedAt + duration).toISOString(),
      guests, server, diningOption: table.startsWith("Bar") ? "Bar" : table.startsWith("Arcade") ? "Arcade Floor" : table.startsWith("Patio") ? "Patio" : "Table",
      subtotal, discount, tax, tip, total: Math.round((subtotal - discount + tax) * 100) / 100,
      robotDrinks, robotRevenue, otherDrinks, foodItems,
    });
  }

  const data = { bd, orders, requests };
  if (bd !== todayBd) cache.set(key, data); // today is regenerated identically; caching is fine too
  else cache.set(key, data);
  return data;
}

// ─── Materialize status at a point in time ─────────────────────────────────

export function materialize(s: SeedRequest, now: number): RobotRequest | null {
  if (s.t.received > now) return null; // not ordered yet
  const ev: RequestEvent[] = [{ at: iso(s.t.received), status: "RECEIVED", note: "Seen in Toast ordersBulk" }];
  let status: RequestStatus = "RECEIVED";
  let dispatchedAt: string | null = null;
  let deliveredAt: string | null = null;
  const push = (t: number, st: RequestStatus, note?: string) => { if (t <= now) { ev.push({ at: iso(t), status: st, note }); status = st; return true; } return false; };

  if (s.outcome === "unmapped") {
    push(s.t.dispatched, "UNMAPPED", "No enabled mapping — not sent to robot");
    return finalize();
  }
  if (!push(s.t.dispatched, "DISPATCHING")) return finalize();
  dispatchedAt = iso(s.t.dispatched);

  if (s.outcome === "failed") { push(s.t.dispatched + 1500, "FAILED", s.failReason); return finalize(); }
  if (s.outcome === "uncertain") { push(s.t.dispatched + 45_000, "UNCERTAIN", s.failReason); return finalize(); }
  if (s.outcome === "retried") {
    push(s.t.dispatched + 1200, "FAILED", s.failReason);
    if (!push(s.t.producing - 3000, "SENT", `Retry succeeded (attempt ${s.attempts})`)) return finalize();
  } else {
    push(s.t.dispatched + 800, "SENT", "Makr Shakr accepted · status open");
  }
  if (s.outcome === "cancelled") { push(s.t.dispatched + 40_000, "CANCELLED", "Voided in Toast while still queued — DELETE /drink"); return finalize(); }
  if (!push(s.t.producing, "PRODUCING")) return finalize();
  if (!push(s.t.delivering, "DELIVERING")) return finalize();
  if (!push(s.t.ready, "READY", "Waiting at pickup")) return finalize();
  if (push(s.t.delivered, "DELIVERED")) deliveredAt = iso(s.t.delivered);
  return finalize();

  function finalize(): RobotRequest {
    const { outcome: _o, t: _t, failReason: _f, ...base } = s;
    const errorVisible = status === "FAILED" || status === "UNCERTAIN" || status === "UNMAPPED" || (s.outcome === "retried" && ev.some((e) => e.status === "FAILED"));
    return {
      ...base,
      attempts: status === "RECEIVED" ? 0 : s.outcome === "retried" && status === "FAILED" ? 1 : base.attempts,
      error: errorVisible ? s.error : null,
      status, events: ev, dispatchedAt, deliveredAt,
    };
  }
}

const iso = (t: number) => new Date(t).toISOString();

export function dayBounds(bd: string) {
  const [s, e] = businessDayRange(bd);
  return { start: s.getTime(), end: e.getTime() };
}
