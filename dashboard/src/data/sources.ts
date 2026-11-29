/**
 * Per-domain data source switch — the seed → live migration control.
 *
 * Precedence: localStorage override (Settings › Data sources) > VITE_LIVE_DOMAINS
 * build-time list > default "seed". Flip one domain at a time as each live
 * endpoint is delivered (see docs/DASHBOARD_IMPLEMENTATION_PLAN.md §5).
 */
import type { DataDomain, SourceMode } from "./types";

export const DOMAINS: { key: DataDomain; label: string; liveEndpoint: string; liveReady: boolean; needs: string }[] = [
  { key: "health", label: "System health", liveEndpoint: "GET /api/v1/health", liveReady: true, needs: "Available now — integration service" },
  { key: "mappings", label: "Drink mappings", liveEndpoint: "GET /api/v1/mappings", liveReady: true, needs: "Available now — integration DB" },
  { key: "requests", label: "Robot requests", liveEndpoint: "GET /api/v1/requests", liveReady: true, needs: "Available now — integration DB (status tracking adds Producing/Delivered)" },
  { key: "catalog", label: "Drink catalog", liveEndpoint: "GET /api/v1/catalog", liveReady: false, needs: "Toast menu prices + Makr Shakr recipes + Daniel's photos" },
  { key: "sales", label: "Sales & revenue", liveEndpoint: "GET /api/v1/sales", liveReady: false, needs: "Store Toast order totals (orders:read — already granted)" },
  { key: "robot", label: "Robot & queue", liveEndpoint: "GET /api/v1/robot", liveReady: false, needs: "Poll Makr Shakr GET /bar + GET /drink" },
  { key: "alerts", label: "Alerts", liveEndpoint: "GET /api/v1/alerts", liveReady: false, needs: "Alert engine + Daniel's contact preferences" },
  { key: "audit", label: "Audit log", liveEndpoint: "GET /api/v1/audit", liveReady: false, needs: "Audit table + user accounts" },
  { key: "users", label: "Users & roles", liveEndpoint: "GET /api/v1/users", liveReady: false, needs: "Auth + Daniel's staff list" },
  { key: "venue", label: "Venue profile", liveEndpoint: "GET /api/v1/venue", liveReady: false, needs: "Opening hours + business-day cutoff from Daniel" },
];

const KEY = "ic.sources";
const envLive = new Set(
  String(import.meta.env.VITE_LIVE_DOMAINS ?? "").split(",").map((s) => s.trim()).filter(Boolean),
);

function readOverrides(): Partial<Record<DataDomain, SourceMode>> {
  try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; }
}

export function sourceOf(domain: DataDomain): SourceMode {
  const o = readOverrides()[domain];
  if (o) return o;
  return envLive.has(domain) ? "live" : "seed";
}

export function setSource(domain: DataDomain, mode: SourceMode) {
  const o = readOverrides();
  o[domain] = mode;
  localStorage.setItem(KEY, JSON.stringify(o));
}

export function resetSources() { localStorage.removeItem(KEY); }

export const anyLive = () => DOMAINS.some((d) => sourceOf(d.key) === "live");
