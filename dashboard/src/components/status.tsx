import clsx from "clsx";
import type { BarStatus, HealthState, MakrDrinkStatus, MappingStatus, RequestStatus, Severity } from "../data/types";
import { Dot } from "./ui";

type Tone = "ok" | "warn" | "bad" | "info" | "muted" | "gold" | "violet";

const toneCls: Record<Tone, string> = {
  ok: "border-ok/25 bg-ok/10 text-ok",
  warn: "border-warn/25 bg-warn/10 text-warn",
  bad: "border-bad/30 bg-bad/10 text-bad",
  info: "border-info/25 bg-info/10 text-info",
  muted: "border-white/10 bg-white/[0.04] text-ink-300",
  gold: "border-gold-400/30 bg-gold-400/10 text-gold-300",
  violet: "border-violet/30 bg-violet/10 text-violet",
};

export function Pill({ tone, children, dot, className }: { tone: Tone; children: React.ReactNode; dot?: boolean; className?: string }) {
  return (
    <span className={clsx("chip whitespace-nowrap", toneCls[tone], className)}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

export const REQUEST_META: Record<RequestStatus, { label: string; tone: Tone; hint: string }> = {
  RECEIVED: { label: "Received", tone: "muted", hint: "Seen in Toast, not yet processed" },
  DISPATCHING: { label: "Sending", tone: "info", hint: "Being sent to Makr Shakr" },
  SENT: { label: "Queued", tone: "info", hint: "Accepted by the robot — waiting in queue" },
  PRODUCING: { label: "Mixing", tone: "gold", hint: "The robot is making this drink" },
  DELIVERING: { label: "Delivering", tone: "gold", hint: "On its way to a pickup bay" },
  READY: { label: "Ready", tone: "violet", hint: "Waiting at pickup" },
  DELIVERED: { label: "Delivered", tone: "ok", hint: "Picked up" },
  FAILED: { label: "Failed", tone: "bad", hint: "Rejected by Makr Shakr — safe to retry" },
  UNCERTAIN: { label: "Uncertain", tone: "bad", hint: "Timed out — check the robot queue before retrying" },
  UNMAPPED: { label: "Unmapped", tone: "warn", hint: "No robot recipe for this Toast item" },
  SKIPPED: { label: "Skipped", tone: "muted", hint: "Dispatch disabled at the time" },
  CANCELLED: { label: "Cancelled", tone: "muted", hint: "Voided before production" },
};

export function RequestStatusPill({ status }: { status: RequestStatus }) {
  const m = REQUEST_META[status];
  return <Pill tone={m.tone} dot>{m.label}</Pill>;
}

export const MAKR_META: Record<MakrDrinkStatus, { label: string; tone: Tone }> = {
  open: { label: "Queued", tone: "info" },
  producing: { label: "Mixing", tone: "gold" },
  delivering: { label: "Delivering", tone: "gold" },
  ready: { label: "Ready", tone: "violet" },
  delivered: { label: "Delivered", tone: "ok" },
  error: { label: "Error", tone: "bad" },
};

export const BAR_META: Record<BarStatus, { label: string; tone: "ok" | "warn" | "bad"; text: string }> = {
  ACCEPTING_DRINKS: { label: "Online", tone: "ok", text: "Accepting drinks" },
  PAUSED: { label: "Paused", tone: "warn", text: "Paused by staff" },
  FENCE_ERROR: { label: "Fence error", tone: "bad", text: "Safety fence open — not accepting drinks" },
  MAINTENANCE: { label: "Maintenance", tone: "warn", text: "Maintenance mode" },
  OFFLINE: { label: "Offline", tone: "bad", text: "Robot not reachable" },
};

export function HealthDot({ state }: { state: HealthState }) {
  const tone = state === "ok" ? "ok" : state === "degraded" ? "warn" : state === "down" ? "bad" : "muted";
  return <Dot tone={tone} pulse={state === "ok"} />;
}

export const HEALTH_LABEL: Record<HealthState, string> = { ok: "Operational", degraded: "Degraded", down: "Down", unknown: "Unknown" };

export const MAPPING_META: Record<MappingStatus, { label: string; tone: Tone }> = {
  active: { label: "Active", tone: "ok" },
  disabled: { label: "Disabled", tone: "muted" },
  unmapped: { label: "Unmapped", tone: "warn" },
  pending: { label: "Pending", tone: "info" },
};

export const SEVERITY_META: Record<Severity, { label: string; tone: Tone }> = {
  critical: { label: "Critical", tone: "bad" },
  warning: { label: "Warning", tone: "warn" },
  info: { label: "Info", tone: "info" },
};
