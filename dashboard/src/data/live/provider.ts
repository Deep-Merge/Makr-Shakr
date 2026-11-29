/**
 * Live provider — calls the integration service's /api/v1 endpoints.
 *
 * Endpoints marked "ready" in sources.ts exist today (app/api/dashboard.py).
 * The rest follow the contract in docs/DASHBOARD_IMPLEMENTATION_PLAN.md §6 and
 * return HTTP 501 until their phase ships — the UI shows that as "not yet live".
 */
import type { Provider } from "../provider";
import type { AlertRule, MappingRow, RequestQuery } from "../types";

const BASE = "/api/v1";

export class LiveError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function http<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(BASE + path, {
    credentials: "include",
    headers: { Accept: "application/json", ...(init?.body ? { "Content-Type": "application/json" } : {}) },
    ...init,
  });
  if (!res.ok) {
    let detail = res.statusText;
    try { detail = (await res.json()).detail ?? detail; } catch { /* not json */ }
    throw new LiveError(res.status, res.status === 501 ? "This data source is not live yet" : detail);
  }
  return res.json() as Promise<T>;
}

const qs = (o: Record<string, unknown>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) {
    if (v === undefined || v === null || v === "") continue;
    p.set(k, Array.isArray(v) ? v.join(",") : String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : "";
};

export const liveProvider: Provider = {
  venue: () => http("/venue"),
  catalog: () => http("/catalog"),
  recipes: () => http("/recipes"),
  toastMenu: () => http("/toast/menu"),
  mappings: () => http("/mappings"),
  requests: (q: RequestQuery = {}) => http(`/requests${qs({ ...q })}`),
  sales: (fromBd, toBd) => http(`/sales${qs({ from: fromBd, to: toBd })}`),
  robot: () => http("/robot"),
  health: () => http("/health"),
  alerts: () => http("/alerts"),
  alertRules: () => http("/alerts/rules"),
  audit: () => http("/audit"),
  users: () => http("/users"),

  retryRequest: (id) => http(`/requests/${id}/retry`, { method: "POST" }),
  markSent: (id) => http(`/requests/${id}/confirm`, { method: "POST" }),
  cancelRequest: (id) => http(`/requests/${id}/cancel`, { method: "POST" }),
  saveMapping: (guid, patch: Partial<MappingRow>) => http(`/mappings/${guid}`, { method: "PATCH", body: JSON.stringify(patch) }),
  setDrinkEnabled: (id, enabled) => http(`/catalog/${id}`, { method: "PATCH", body: JSON.stringify({ enabled }) }),
  ackAlert: (id) => http(`/alerts/${id}/ack`, { method: "POST" }),
  resolveAlert: (id) => http(`/alerts/${id}/resolve`, { method: "POST" }),
  saveRule: (rule: AlertRule) => http(`/alerts/rules/${rule.id}`, { method: "PUT", body: JSON.stringify(rule) }),
};
