/**
 * Domain contract shared by the seed provider and the live provider.
 *
 * Every type here mirrors a real upstream object (Toast order / menu, Makr Shakr
 * drink / bar / recipe, or the integration's own SQLite rows). Seed data is
 * generated in exactly these shapes, so replacing a domain with live data is a
 * provider switch, not a UI rewrite. See docs/DASHBOARD_IMPLEMENTATION_PLAN.md.
 */

export type ISODate = string; // "2026-11-28T21:42:00.000Z"
export type BusinessDate = string; // "2026-11-28" (Toast businessDate, venue-local)

// ─── Data sources ───────────────────────────────────────────────────────────

export type DataDomain =
  | "venue"
  | "catalog"
  | "mappings"
  | "requests"
  | "sales"
  | "robot"
  | "health"
  | "alerts"
  | "audit"
  | "users";

export type SourceMode = "seed" | "live";

// ─── Venue ──────────────────────────────────────────────────────────────────

export interface Venue {
  id: string;
  name: string;
  tagline: string;
  city: string;
  timezone: string; // IANA, e.g. America/Los_Angeles
  businessDayStartHour: number; // Toast business day rollover, local hour
  currency: string;
  toastRestaurantGuid: string;
  makrBarId: string;
  makrBarName: string;
  openingHours: { day: number; open: string; close: string }[]; // 0 = Sunday
}

// ─── Catalog (Toast menu item ⨯ Makr Shakr recipe ⨯ owner content) ──────────

export type DrinkCategory = "Signature" | "Potions" | "Level Up" | "Fishbowls" | "Variants" | "Classics";

export interface Ingredient {
  name: string;
  ml: number;
  abv: number; // 0..1
}

export interface Drink {
  id: string; // stable slug
  displayName: string;
  toastItemGuid: string;
  toastName: string;
  makrRecipeId: string;
  makrRecipeName: string;
  category: DrinkCategory;
  price: number; // Toast menu price
  image: string; // owner-supplied photo (sample photo until supplied)
  description: string;
  glass: string;
  garnish: string;
  ingredients: Ingredient[]; // from Makr Shakr recipe
  abv: number; // computed from ingredients
  enabled: boolean;
  featured?: boolean;
  tags: string[];
}

// ─── Mappings ───────────────────────────────────────────────────────────────

export type MappingStatus = "active" | "disabled" | "unmapped" | "pending";

export interface MakrRecipe {
  id: string;
  name: string;
  categoryId: string;
  price: number;
  ingredients: Ingredient[];
  barId: string;
}

export interface ToastMenuItem {
  guid: string;
  name: string;
  menuGroup: string;
  price: number;
}

export interface MappingRow {
  toastItemGuid: string;
  toastName: string;
  menuGroup: string;
  recipeId: string | null;
  recipeName: string | null;
  status: MappingStatus;
  drinkId: string | null;
  firstSeenAt: ISODate;
  lastOrderedAt: ISODate | null;
  ordersLast30d: number;
  updatedAt: ISODate;
  updatedBy: string;
  note?: string;
}

// ─── Robot requests (integration's robot_requests table + Makr Shakr drink) ─

export type RequestStatus =
  | "RECEIVED"
  | "DISPATCHING"
  | "SENT" // accepted by Makr Shakr, status "open"
  | "PRODUCING"
  | "DELIVERING"
  | "READY"
  | "DELIVERED"
  | "FAILED"
  | "UNCERTAIN"
  | "UNMAPPED"
  | "SKIPPED"
  | "CANCELLED";

export interface RequestEvent {
  at: ISODate;
  status: RequestStatus;
  note?: string;
}

export interface RobotRequest {
  id: number;
  toastOrderGuid: string;
  toastCheckNumber: number;
  selectionGuid: string;
  unitIndex: number;
  drinkId: string | null;
  toastItemGuid: string;
  toastItemName: string;
  recipeId: string | null;
  orderName: string;
  status: RequestStatus;
  makrDrinkId: string | null;
  attempts: number;
  error: string | null;
  price: number;
  server: string;
  table: string;
  businessDate: BusinessDate;
  receivedAt: ISODate;
  dispatchedAt: ISODate | null;
  deliveredAt: ISODate | null;
  events: RequestEvent[];
}

export interface RequestQuery {
  from?: ISODate;
  to?: ISODate;
  statuses?: RequestStatus[];
  drinkId?: string;
  search?: string;
  limit?: number;
}

// ─── Sales (Toast orders, all items — not only robot drinks) ────────────────

export interface SalesOrder {
  guid: string;
  checkNumber: number;
  businessDate: BusinessDate;
  openedAt: ISODate;
  closedAt: ISODate | null;
  guests: number;
  server: string;
  diningOption: "Bar" | "Table" | "Arcade Floor" | "Patio";
  subtotal: number;
  discount: number;
  tax: number;
  tip: number;
  total: number;
  robotDrinks: number;
  robotRevenue: number;
  otherDrinks: number;
  foodItems: number;
}

// ─── Robot / bar (Makr Shakr GET /bar, /drink, /drink/delivered) ─────────────

export type BarStatus = "ACCEPTING_DRINKS" | "PAUSED" | "FENCE_ERROR" | "MAINTENANCE" | "OFFLINE";
export type MakrDrinkStatus = "open" | "producing" | "delivering" | "ready" | "delivered" | "error";

export interface QueueDrink {
  makrDrinkId: string;
  requestId: number;
  drinkId: string;
  name: string;
  status: MakrDrinkStatus;
  createdAt: ISODate;
  updatedAt: ISODate;
  deliveryPosition: number | null;
  priority: boolean;
  orderName: string;
}

export interface SubsystemStatus {
  key: string;
  label: string;
  state: "ok" | "warn" | "fault" | "unknown";
  detail: string;
}

export interface RobotSnapshot {
  barId: string;
  barName: string;
  status: BarStatus;
  version: string;
  liveCheck: ISODate; // last robot heartbeat reported by Makr Shakr
  queue: QueueDrink[];
  deliveredLastHour: number;
  avgOrderToDeliverySec: number;
  errorRate24h: number; // 0..1
  subsystems: SubsystemStatus[]; // from bar.roboticSystem — shape unconfirmed
  subsystemsConfirmed: boolean;
}

// ─── Health ─────────────────────────────────────────────────────────────────

export type HealthState = "ok" | "degraded" | "down" | "unknown";

export interface HealthCheck {
  key: "toast" | "integration" | "makr" | "robot";
  label: string;
  state: HealthState;
  detail: string;
  checkedAt: ISODate;
  latencyMs?: number;
}

export interface IntegrationConfig {
  env: string;
  version: string;
  trigger: "sent" | "paid";
  dispatchEnabled: boolean;
  productionArmed: boolean;
  pollerEnabled: boolean;
  pollIntervalSec: number;
  lookbackMin: number;
  makrHost: string;
  lastPollAt: ISODate | null;
  lastPollOrders: number;
  uptimeSec: number;
}

export interface HealthSnapshot {
  checks: HealthCheck[];
  config: IntegrationConfig;
  heartbeats: { at: ISODate; ok: boolean; latencyMs: number }[]; // last 60 polls
}

// ─── Alerts, audit, users ───────────────────────────────────────────────────

export type Severity = "critical" | "warning" | "info";

export interface Alert {
  id: string;
  severity: Severity;
  kind: "robot" | "toast" | "integration" | "mapping" | "dispatch" | "business";
  title: string;
  detail: string;
  at: ISODate;
  acknowledgedBy: string | null;
  resolvedAt: ISODate | null;
  link?: string;
}

export interface AlertRule {
  id: string;
  name: string;
  description: string;
  severity: Severity;
  threshold: string;
  channels: ("email" | "sms" | "push")[];
  enabled: boolean;
}

export interface AuditEvent {
  id: string;
  at: ISODate;
  actor: string;
  action: string;
  target: string;
  detail: string;
}

export type Role = "owner" | "manager" | "bar";

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  lastActiveAt: ISODate;
  avatarColor: string;
}
