/**
 * Seed provider — implements the same Provider interface as the live provider.
 * Mutations (retry, cancel, mapping edits, toggles, acks) are kept in memory and
 * mirrored to localStorage so the demo behaves like the real thing.
 */
import type {
  Alert, AlertRule, AuditEvent, Drink, HealthSnapshot, MakrRecipe, MappingRow, QueueDrink, RequestQuery,
  RobotRequest, RobotSnapshot, SalesOrder, ToastMenuItem, User, Venue,
} from "../types";
import type { Provider } from "../provider";
import { clock } from "../clock";
import { SEED_DRINKS, SEED_RECIPES, SEED_TOAST_MENU, SEED_UNMAPPED_TOAST } from "./catalog";
import { dayBounds, generateDay, materialize, rng, SEED_HISTORY_DAYS, OUTAGE_DAYS_AGO } from "./generator";
import { addDays, bdRange, businessDateOf, localToUtc, parseBd } from "../../lib/time";

const LS = {
  get<T>(k: string, d: T): T { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } },
  set(k: string, v: unknown) { localStorage.setItem(k, JSON.stringify(v)); },
};
const K_DRINK = "ic.seed.drinkEnabled";
const K_MAP = "ic.seed.mappings";
const K_REQ = "ic.seed.requestOverrides";
const K_ACK = "ic.seed.alertState";
const K_RULES = "ic.seed.rules";
const K_AUDIT = "ic.seed.audit";

/**
 * Seed answers immediately (live data on the venue PC answers in ~5 ms, so faking
 * network latency only made every panel flash a skeleton). Arrays are shallow-copied
 * so callers can sort/filter without touching shared state.
 */
const delay = <T,>(v: T, _ms?: number): Promise<T> => Promise.resolve(Array.isArray(v) ? ([...v] as unknown as T) : v);

const today = () => businessDateOf(clock.date());
const iso = (t: number) => new Date(t).toISOString();

export const SEED_VENUE: Venue = {
  id: "insertcoin-olympia",
  name: "InsertCoin",
  tagline: "Robotic Cocktail Bar",
  city: "Olympia, WA",
  timezone: "America/Los_Angeles",
  businessDayStartHour: 4,
  currency: "USD",
  toastRestaurantGuid: "d972c393-f669-4472-80bd-bd4e73bb4c48",
  makrBarId: "66ffb6121d52e5ae1da74091",
  makrBarName: "Seattle-021 - Insert Coin",
  openingHours: [
    { day: 0, open: "11:00", close: "00:00" }, { day: 1, open: "15:00", close: "00:00" }, { day: 2, open: "15:00", close: "00:00" },
    { day: 3, open: "15:00", close: "00:00" }, { day: 4, open: "15:00", close: "01:00" }, { day: 5, open: "12:00", close: "02:00" },
    { day: 6, open: "11:00", close: "02:00" },
  ],
};

// ─── request materialization with overrides ─────────────────────────────────

type ReqOverride = { status: RobotRequest["status"]; at: number; note: string; attempts?: number };

// Completed business days never change, so their materialized rows are cached.
// Any mutation (retry / confirm / cancel) clears the cache.
const reqCache = new Map<string, RobotRequest[]>();
const orderCache = new Map<string, SalesOrder[]>();
const isSettled = (bd: string, now: number) => dayBounds(bd).end + 3 * 3600_000 < now;
function invalidateDays() { reqCache.clear(); orderCache.clear(); }

function requestsForDay(bd: string, now: number): RobotRequest[] {
  const settled = isSettled(bd, now);
  if (settled && reqCache.has(bd)) return reqCache.get(bd)!;
  const rows = buildRequestsForDay(bd, now);
  if (settled) reqCache.set(bd, rows);
  return rows;
}

function buildRequestsForDay(bd: string, now: number): RobotRequest[] {
  const overrides = LS.get<Record<number, ReqOverride[]>>(K_REQ, {});
  const day = generateDay(bd, today());
  const out: RobotRequest[] = [];
  for (const s of day.requests) {
    const r = materialize(s, now);
    if (!r) continue;
    const ov = overrides[r.id];
    if (ov) for (const o of ov) {
      r.events.push({ at: iso(o.at), status: o.status, note: o.note });
      r.status = o.status;
      if (o.attempts) r.attempts = o.attempts;
      if (o.status === "SENT") { r.error = null; r.dispatchedAt = iso(o.at); }
      if (o.status === "DELIVERED") r.deliveredAt = iso(o.at);
    }
    out.push(r);
  }
  return out;
}

function ordersForDay(bd: string, now: number): SalesOrder[] {
  const settled = isSettled(bd, now);
  if (settled && orderCache.has(bd)) return orderCache.get(bd)!;
  const rows = generateDay(bd, today()).orders
    .filter((o) => Date.parse(o.openedAt) <= now)
    .map((o) => (o.closedAt && Date.parse(o.closedAt) > now ? { ...o, closedAt: null } : o));
  if (settled) orderCache.set(bd, rows);
  return rows;
}

function inRange(fromIso?: string, toIso?: string): string[] {
  const now = clock.now();
  const to = toIso ? Math.min(Date.parse(toIso), now) : now;
  const from = fromIso ? Date.parse(fromIso) : to - 86400000;
  const firstBd = businessDateOf(new Date(from));
  const lastBd = businessDateOf(new Date(to));
  const minBd = addDays(today(), -SEED_HISTORY_DAYS);
  return bdRange(firstBd < minBd ? minBd : firstBd, lastBd);
}

function catalog(): Drink[] {
  const en = LS.get<Record<string, boolean>>(K_DRINK, {});
  return SEED_DRINKS.map((d) => ({ ...d, enabled: en[d.id] ?? d.enabled }));
}

// ─── mappings ───────────────────────────────────────────────────────────────

function baseMappings(): MappingRow[] {
  const now = clock.now();
  const t = today();
  const counts = new Map<string, { n: number; last: number }>();
  for (const bd of bdRange(addDays(t, -29), t)) {
    for (const r of requestsForDay(bd, now)) {
      const c = counts.get(r.toastItemGuid) ?? { n: 0, last: 0 };
      c.n++; c.last = Math.max(c.last, Date.parse(r.receivedAt));
      counts.set(r.toastItemGuid, c);
    }
  }
  const created = Date.parse("2026-09-30T18:00:00Z");
  const added = Date.parse("2026-10-28T19:40:00Z");
  const rows: MappingRow[] = SEED_DRINKS.map((d, i) => ({
    toastItemGuid: d.toastItemGuid, toastName: d.toastName, menuGroup: "Cocktails (21+) (No Refunds)",
    recipeId: d.makrRecipeId, recipeName: d.makrRecipeName, status: "active", drinkId: d.id,
    firstSeenAt: iso(i < 12 ? created : added), lastOrderedAt: counts.get(d.toastItemGuid)?.last ? iso(counts.get(d.toastItemGuid)!.last) : null,
    ordersLast30d: counts.get(d.toastItemGuid)?.n ?? 0, updatedAt: iso(i < 12 ? created : added), updatedBy: i < 12 ? "Greg (setup)" : "Greg (LVLUP batch)",
  }));
  for (const u of SEED_UNMAPPED_TOAST) {
    const c = counts.get(u.guid);
    rows.push({
      toastItemGuid: u.guid, toastName: u.name, menuGroup: u.menuGroup, recipeId: null, recipeName: null,
      status: u.name === "Cherry Moscow Mule" ? "pending" : "unmapped", drinkId: null,
      firstSeenAt: iso(Date.parse("2026-11-02T03:10:00Z")), lastOrderedAt: c?.last ? iso(c.last) : null, ordersLast30d: c?.n ?? 0,
      updatedAt: iso(Date.parse("2026-11-02T03:10:00Z")), updatedBy: "auto-detect",
      note: u.name === "Cherry Moscow Mule" ? "Waiting for Daniel to confirm the Toast button name" : undefined,
    });
  }
  const edits = LS.get<Record<string, Partial<MappingRow>>>(K_MAP, {});
  return rows.map((r) => ({ ...r, ...(edits[r.toastItemGuid] ?? {}) }));
}

// ─── robot snapshot ─────────────────────────────────────────────────────────

function robotSnapshot(): RobotSnapshot {
  const now = clock.now();
  const reqs = [...requestsForDay(addDays(today(), -1), now), ...requestsForDay(today(), now)];
  const active = reqs.filter((r) => ["SENT", "PRODUCING", "DELIVERING", "READY"].includes(r.status));
  const statusMap = { SENT: "open", PRODUCING: "producing", DELIVERING: "delivering", READY: "ready" } as const;
  const queue: QueueDrink[] = active
    .sort((a, b) => Date.parse(a.dispatchedAt ?? a.receivedAt) - Date.parse(b.dispatchedAt ?? b.receivedAt))
    .map((r, i) => {
      const d = SEED_DRINKS.find((x) => x.id === r.drinkId);
      const last = r.events[r.events.length - 1];
      return {
        makrDrinkId: r.makrDrinkId ?? "", requestId: r.id, drinkId: r.drinkId ?? "", name: d?.displayName ?? r.toastItemName,
        status: statusMap[r.status as keyof typeof statusMap], createdAt: r.dispatchedAt ?? r.receivedAt, updatedAt: last.at,
        deliveryPosition: r.status === "READY" ? (i % 6) + 1 : null, priority: false, orderName: r.orderName,
      };
    });
  const hourAgo = now - 3600_000;
  const delivered = reqs.filter((r) => r.deliveredAt);
  const lastHour = delivered.filter((r) => Date.parse(r.deliveredAt!) >= hourAgo);
  const avg = lastHour.length
    ? lastHour.reduce((s, r) => s + (Date.parse(r.deliveredAt!) - Date.parse(r.dispatchedAt!)) / 1000, 0) / lastHour.length
    : delivered.slice(-20).reduce((s, r) => s + (Date.parse(r.deliveredAt!) - Date.parse(r.dispatchedAt!)) / 1000, 0) / Math.max(1, Math.min(20, delivered.length));
  const dayAgo = now - 86400_000;
  const recent = reqs.filter((r) => Date.parse(r.receivedAt) >= dayAgo && r.status !== "UNMAPPED");
  const errs = recent.filter((r) => r.events.some((e) => e.status === "FAILED" || e.status === "UNCERTAIN")).length;
  const r = rng("liveCheck:" + Math.floor(now / 15000));
  return {
    barId: SEED_VENUE.makrBarId, barName: SEED_VENUE.makrBarName, status: "ACCEPTING_DRINKS", version: "4.12.3",
    liveCheck: iso(now - r.int(1, 9) * 1000), queue, deliveredLastHour: lastHour.length,
    avgOrderToDeliverySec: avg, errorRate24h: recent.length ? errs / recent.length : 0,
    subsystemsConfirmed: false,
    subsystems: [
      { key: "arms", label: "Robotic arms", state: "ok", detail: "2 / 2 arms in cycle" },
      { key: "dispensers", label: "Bottle dispensers", state: "ok", detail: "158 / 158 valves responding" },
      { key: "fence", label: "Safety fence", state: "ok", detail: "Closed · last FENCE_ERROR 9 days ago" },
      { key: "ice", label: "Ice & cooling", state: "ok", detail: "Within range" },
      { key: "delivery", label: "Delivery bays", state: r.chance(0.3) ? "warn" : "ok", detail: "6 bays · pickup sensor" },
    ],
  };
}

// ─── health ─────────────────────────────────────────────────────────────────

function healthSnapshot(): HealthSnapshot {
  const now = clock.now();
  const r = rng("hb:" + Math.floor(now / 30000));
  const lastPoll = now - r.int(1, 28) * 1000;
  const heartbeats = Array.from({ length: 60 }, (_, i) => {
    const t = lastPoll - (59 - i) * 30000;
    const rr = rng("hb-i:" + Math.floor(t / 30000));
    return { at: iso(t), ok: !rr.chance(0.015), latencyMs: Math.round(rr.normal(420, 120)) };
  });
  return {
    checks: [
      { key: "toast", label: "Toast POS", state: "ok", detail: `Token valid · ${r.int(30, 60)} orders in lookback`, checkedAt: iso(lastPoll), latencyMs: r.int(280, 640) },
      { key: "integration", label: "Integration service", state: "ok", detail: "Mini PC · polling every 30s", checkedAt: iso(lastPoll), latencyMs: 4 },
      { key: "makr", label: "Makr Shakr API", state: "ok", detail: "ws-door.makrshakr.app reachable", checkedAt: iso(lastPoll), latencyMs: r.int(110, 260) },
      { key: "robot", label: "Robot bar", state: "ok", detail: "ACCEPTING_DRINKS", checkedAt: iso(now - r.int(1, 9) * 1000) },
    ],
    config: {
      env: "production", version: "0.2.0", trigger: "sent", dispatchEnabled: true, productionArmed: true, pollerEnabled: true,
      pollIntervalSec: 30, lookbackMin: 10, makrHost: "https://ws-door.makrshakr.app",
      lastPollAt: iso(lastPoll), lastPollOrders: r.int(30, 60), uptimeSec: 3 * 86400 + 7 * 3600 + 22 * 60,
    },
    heartbeats,
  };
}

// ─── alerts / rules / audit / users ─────────────────────────────────────────

function alerts(): Alert[] {
  const now = clock.now();
  const t = today();
  const { y, m, d } = parseBd(addDays(t, -OUTAGE_DAYS_AGO));
  const outageStart = localToUtc(y, m, d, 21, 12).getTime();
  const todays = requestsForDay(t, now);
  const uncertain = todays.filter((r) => r.status === "UNCERTAIN");
  const failed = todays.filter((r) => r.status === "FAILED");
  const unmapped = todays.filter((r) => r.status === "UNMAPPED");
  const list: Alert[] = [];
  for (const u of uncertain) list.push({
    id: "unc-" + u.id, severity: "critical", kind: "dispatch", title: `Uncertain dispatch · ${u.toastItemName}`,
    detail: "Makr Shakr did not answer within 45s. Check the robot queue before retrying to avoid a double pour.",
    at: u.events[u.events.length - 1].at, acknowledgedBy: null, resolvedAt: null, link: `/orders?focus=${u.id}`,
  });
  for (const f of failed) list.push({
    id: "fail-" + f.id, severity: "warning", kind: "dispatch", title: `Dispatch failed · ${f.toastItemName}`,
    detail: f.error ?? "Rejected by Makr Shakr", at: f.events[f.events.length - 1].at, acknowledgedBy: null, resolvedAt: null, link: `/orders?focus=${f.id}`,
  });
  if (unmapped.length) list.push({
    id: "unmapped-" + t, severity: "warning", kind: "mapping", title: `${unmapped.length}× unmapped drink ordered today`,
    detail: `"${unmapped[0].toastItemName}" was rung up in Toast but has no robot recipe. It was not sent to the robot.`,
    at: unmapped[unmapped.length - 1].receivedAt, acknowledgedBy: null, resolvedAt: null, link: "/mappings",
  });
  list.push(
    { id: "peak-" + t, severity: "info", kind: "business", title: "Saturday peak starting", detail: "Orders up 18% vs last Saturday at this hour. Queue time is holding under 4 minutes.", at: iso(now - 52 * 60000), acknowledgedBy: null, resolvedAt: null },
    { id: "toast-401-" + t, severity: "info", kind: "toast", title: "Toast token refreshed", detail: "Token rejected with 401 and renewed automatically. No orders missed.", at: iso(now - 3.4 * 3600000), acknowledgedBy: "system", resolvedAt: iso(now - 3.4 * 3600000) },
    { id: "fence-" + addDays(t, -OUTAGE_DAYS_AGO), severity: "critical", kind: "robot", title: "Robot FENCE_ERROR — not accepting drinks", detail: "Safety fence opened during service. 22 minutes downtime; queued drinks retried automatically after reset.", at: iso(outageStart), acknowledgedBy: "Daniel", resolvedAt: iso(outageStart + 22 * 60000) },
    { id: "deploy-23", severity: "info", kind: "integration", title: "23 drink mappings deployed", detail: "LVLUP series, Mai Tai, Long Island, Fairy Tonic and variants are live on the robot.", at: "2026-11-20T02:15:00.000Z", acknowledgedBy: "Greg", resolvedAt: "2026-11-20T02:15:00.000Z" },
    { id: "hb-gap", severity: "warning", kind: "integration", title: "Integration heartbeat gap (3m 10s)", detail: "Mini PC restarted after a Windows update. Missed orders were picked up by the lookback window.", at: iso(now - 5 * 86400000 - 7200000), acknowledgedBy: "Greg", resolvedAt: iso(now - 5 * 86400000 - 7010000) },
  );
  const state = LS.get<Record<string, { ack?: string; resolved?: string }>>(K_ACK, {});
  return list
    .map((a) => ({ ...a, acknowledgedBy: state[a.id]?.ack ?? a.acknowledgedBy, resolvedAt: state[a.id]?.resolved ?? a.resolvedAt }))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

const DEFAULT_RULES: AlertRule[] = [
  { id: "r-heartbeat", name: "Integration heartbeat lost", description: "No successful Toast poll from the mini PC", severity: "critical", threshold: "> 3 minutes", channels: ["sms", "push", "email"], enabled: true },
  { id: "r-robot", name: "Robot not accepting drinks", description: "Makr Shakr bar status is not ACCEPTING_DRINKS", severity: "critical", threshold: "> 2 minutes", channels: ["sms", "push"], enabled: true },
  { id: "r-uncertain", name: "Uncertain dispatch", description: "Makr Shakr timed out — drink may or may not exist", severity: "critical", threshold: "any", channels: ["push"], enabled: true },
  { id: "r-failed", name: "Consecutive dispatch failures", description: "Several drinks in a row rejected", severity: "warning", threshold: "≥ 3 in 10 minutes", channels: ["push", "email"], enabled: true },
  { id: "r-unmapped", name: "Unmapped drink ordered", description: "A Toast cocktail with no robot recipe was rung up", severity: "warning", threshold: "first per day", channels: ["email"], enabled: true },
  { id: "r-queue", name: "Long robot queue", description: "Average order-to-delivery time is high", severity: "warning", threshold: "> 6 minutes for 15 min", channels: ["push"], enabled: true },
  { id: "r-toast", name: "Toast login failure", description: "Toast credentials rejected or API unreachable", severity: "critical", threshold: "2 consecutive polls", channels: ["sms", "email"], enabled: true },
  { id: "r-daily", name: "Daily summary", description: "End-of-day recap: drinks, revenue, top cocktails, incidents", severity: "info", threshold: "4:05 AM daily", channels: ["email"], enabled: true },
];

const SEED_USERS: User[] = [
  { id: "u-daniel", name: "Daniel", email: "daniel@example.com", role: "owner", lastActiveAt: "", avatarColor: "#d8b26a" },
  { id: "u-patrick", name: "Patrick", email: "patrick@example.com", role: "manager", lastActiveAt: "", avatarColor: "#60a5fa" },
  { id: "u-greg", name: "Greg (integrator)", email: "greg@example.com", role: "manager", lastActiveAt: "", avatarColor: "#34d399" },
  { id: "u-bar", name: "Bar team", email: "bar@example.com", role: "bar", lastActiveAt: "", avatarColor: "#a78bfa" },
];

function audit(): AuditEvent[] {
  const now = clock.now();
  const base: AuditEvent[] = [
    { id: "a1", at: "2026-09-30T18:00:00.000Z", actor: "Greg", action: "mapping.import", target: "12 drinks", detail: "Initial Toast → Makr Shakr mapping (live recipe IDs)" },
    { id: "a2", at: "2026-10-26T17:26:01.000Z", actor: "system", action: "service.start", target: "mini PC", detail: "Production dispatch armed · trigger=sent" },
    { id: "a3", at: "2026-10-28T19:40:00.000Z", actor: "Greg", action: "mapping.import", target: "11 drinks", detail: "LVLUP series, Long Island, Fairy Tonic, Mai Tai, variants" },
    { id: "a4", at: "2026-11-02T03:10:00.000Z", actor: "auto-detect", action: "mapping.unmapped", target: "Cherry Moscow Mule", detail: "New Toast cocktail seen without a recipe" },
    { id: "a5", at: "2026-11-20T02:15:00.000Z", actor: "Greg", action: "deploy", target: "v0.2.0", detail: "23 mappings live on restaurant PC" },
    { id: "a6", at: iso(now - 5 * 86400000), actor: "Daniel", action: "alert.ack", target: "Heartbeat gap", detail: "Acknowledged from mobile" },
    { id: "a7", at: iso(now - 26 * 3600000), actor: "Patrick", action: "request.retry", target: "Fish Bowl · #142", detail: "Manual retry after robot reset" },
  ];
  return [...LS.get<AuditEvent[]>(K_AUDIT, []), ...base].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

function logAudit(action: string, target: string, detail: string) {
  const list = LS.get<AuditEvent[]>(K_AUDIT, []);
  list.unshift({ id: "x" + Date.now(), at: iso(clock.now()), actor: "Daniel", action, target, detail });
  LS.set(K_AUDIT, list.slice(0, 200));
}

// ─── provider ───────────────────────────────────────────────────────────────

export const seedProvider: Provider = {
  venue: () => delay(SEED_VENUE),
  catalog: () => delay(catalog()),
  recipes: (): Promise<MakrRecipe[]> => delay(SEED_RECIPES),
  toastMenu: (): Promise<ToastMenuItem[]> => delay(SEED_TOAST_MENU),
  mappings: () => delay(baseMappings(), 200),

  requests: (q: RequestQuery = {}) => {
    const now = clock.now();
    let rows = inRange(q.from, q.to).flatMap((bd) => requestsForDay(bd, now));
    if (q.from) rows = rows.filter((r) => r.receivedAt >= q.from!);
    if (q.to) rows = rows.filter((r) => r.receivedAt < q.to!);
    if (q.statuses?.length) rows = rows.filter((r) => q.statuses!.includes(r.status));
    if (q.drinkId) rows = rows.filter((r) => r.drinkId === q.drinkId);
    if (q.search) {
      const s = q.search.toLowerCase();
      rows = rows.filter((r) => [r.toastItemName, r.toastOrderGuid, r.orderName, r.server, r.table, String(r.toastCheckNumber), r.makrDrinkId ?? ""].some((v) => v.toLowerCase().includes(s)));
    }
    rows.sort((a, b) => Date.parse(b.receivedAt) - Date.parse(a.receivedAt));
    return delay(q.limit ? rows.slice(0, q.limit) : rows, 180);
  },

  sales: (fromBd: string, toBd: string) => {
    const now = clock.now();
    const minBd = addDays(today(), -SEED_HISTORY_DAYS);
    const days = bdRange(fromBd < minBd ? minBd : fromBd, toBd > today() ? today() : toBd);
    return delay({
      orders: days.flatMap((bd) => ordersForDay(bd, now)),
      requests: days.flatMap((bd) => requestsForDay(bd, now)),
    }, 220);
  },

  robot: () => delay(robotSnapshot(), 90),
  health: () => delay(healthSnapshot(), 90),
  alerts: () => delay(alerts()),
  alertRules: () => delay(LS.get<AlertRule[]>(K_RULES, DEFAULT_RULES)),
  audit: () => delay(audit()),
  users: () => {
    const now = clock.now();
    return delay(SEED_USERS.map((u, i) => ({ ...u, lastActiveAt: iso(now - [4, 95, 1440, 30][i] * 60000) })));
  },

  // ─── mutations ───
  async retryRequest(id: number) {
    const ov = LS.get<Record<number, ReqOverride[]>>(K_REQ, {});
    const t = clock.now();
    ov[id] = [...(ov[id] ?? []), { status: "SENT", at: t, note: "Manual retry by Daniel — robot queue checked first", attempts: 2 }];
    LS.set(K_REQ, ov);
    invalidateDays();
    logAudit("request.retry", `#${id}`, "Manual retry");
    return delay(true, 500);
  },
  async markSent(id: number) {
    const ov = LS.get<Record<number, ReqOverride[]>>(K_REQ, {});
    ov[id] = [...(ov[id] ?? []), { status: "DELIVERED", at: clock.now(), note: "Confirmed in robot queue — marked delivered, not re-sent" }];
    LS.set(K_REQ, ov);
    invalidateDays();
    logAudit("request.confirm", `#${id}`, "Found in Makr Shakr delivered list");
    return delay(true, 400);
  },
  async cancelRequest(id: number) {
    const ov = LS.get<Record<number, ReqOverride[]>>(K_REQ, {});
    ov[id] = [...(ov[id] ?? []), { status: "CANCELLED", at: clock.now(), note: "Cancelled from dashboard — DELETE /drink" }];
    LS.set(K_REQ, ov);
    invalidateDays();
    logAudit("request.cancel", `#${id}`, "Removed from robot queue");
    return delay(true, 400);
  },
  async saveMapping(guid: string, patch: Partial<MappingRow>) {
    const edits = LS.get<Record<string, Partial<MappingRow>>>(K_MAP, {});
    edits[guid] = { ...(edits[guid] ?? {}), ...patch, updatedAt: iso(clock.now()), updatedBy: "Daniel" };
    LS.set(K_MAP, edits);
    logAudit("mapping.update", patch.toastName ?? guid, patch.recipeName ? `→ ${patch.recipeName} (${patch.status})` : `status → ${patch.status}`);
    return delay(true, 450);
  },
  async setDrinkEnabled(id: string, enabled: boolean) {
    const en = LS.get<Record<string, boolean>>(K_DRINK, {});
    en[id] = enabled;
    LS.set(K_DRINK, en);
    logAudit(enabled ? "drink.enable" : "drink.disable", id, enabled ? "Back on the robot menu" : "86'd from the robot");
    return delay(true, 300);
  },
  async ackAlert(id: string) {
    const st = LS.get<Record<string, { ack?: string; resolved?: string }>>(K_ACK, {});
    st[id] = { ...(st[id] ?? {}), ack: "Daniel" };
    LS.set(K_ACK, st);
    return delay(true, 250);
  },
  async resolveAlert(id: string) {
    const st = LS.get<Record<string, { ack?: string; resolved?: string }>>(K_ACK, {});
    st[id] = { ack: st[id]?.ack ?? "Daniel", resolved: iso(clock.now()) };
    LS.set(K_ACK, st);
    return delay(true, 250);
  },
  async saveRule(rule: AlertRule) {
    const rules = LS.get<AlertRule[]>(K_RULES, DEFAULT_RULES).map((r) => (r.id === rule.id ? rule : r));
    LS.set(K_RULES, rules);
    logAudit("alert.rule", rule.name, rule.enabled ? `enabled · ${rule.channels.join(", ")}` : "disabled");
    return delay(true, 250);
  },
};

export function resetSeedState() {
  invalidateDays();
  [K_DRINK, K_MAP, K_REQ, K_ACK, K_RULES, K_AUDIT].forEach((k) => localStorage.removeItem(k));
}

/**
 * Builds and caches the sample history one business day per idle slot (~1 ms each),
 * so the first visit to Analytics/Mappings costs ~3 ms instead of a 100+ ms freeze.
 */
export function warmSeedCache(days = SEED_HISTORY_DAYS) {
  const ric = (cb: () => void) => ("requestIdleCallback" in window
    ? (window as Window & { requestIdleCallback: (f: () => void, o?: { timeout: number }) => void }).requestIdleCallback(cb, { timeout: 2000 })
    : setTimeout(cb, 30));
  let i = 0;
  const step = () => {
    const now = clock.now();
    const bd = addDays(today(), -(++i));
    requestsForDay(bd, now);
    ordersForDay(bd, now);
    if (i < days) ric(step);
  };
  ric(step);
}
