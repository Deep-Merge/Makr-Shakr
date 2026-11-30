import { useMemo } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import { PHOTOS, Slideshow } from "../components/Slideshow";

const ROBOT_SLIDES = [PHOTOS.cheers, PHOTOS.prototype, PHOTOS.club, PHOTOS.insertcoin];
import {
  Activity, AlertTriangle, Bot, Cpu, Gauge, Info, Layers, Martini, PlugZap, Server, ShieldCheck, ShoppingBag, Timer, TrendingUp,
} from "lucide-react";
import { Area, ComposedChart, CartesianGrid, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../data/api";
import type { HealthCheck, SubsystemStatus } from "../data/types";
import { useApi, useNow } from "../lib/hooks";
import { isCounted } from "../lib/analytics";
import { fmtDuration, fmtNum, fmtPct, fmtTime } from "../lib/format";
import { Card, CardHeader, Dot, ErrorNote, KeyValue, PageHeader, Skeleton, SourceBadge, Stat, Ago } from "../components/ui";
import { BAR_META, HEALTH_LABEL, HealthDot, Pill } from "../components/status";
import { CHART, ChartTooltip } from "../components/charts";
import { QueueBoard } from "./robot/QueueBoard";

const HEALTH_ICON: Record<HealthCheck["key"], typeof Bot> = { toast: ShoppingBag, integration: Server, makr: PlugZap, robot: Bot };
const SUB_TONE: Record<SubsystemStatus["state"], "ok" | "warn" | "bad" | "muted"> = { ok: "ok", warn: "warn", fault: "bad", unknown: "muted" };
const SUB_LABEL: Record<SubsystemStatus["state"], string> = { ok: "OK", warn: "Check", fault: "Fault", unknown: "Unknown" };
const BUCKET_MS = 15 * 60_000;
const BUCKETS = 24; // 6 hours

export default function Robot() {
  const now = useNow(15000);
  const minute = Math.floor(now / 60_000);
  const robot = useApi(() => api.robot(), [], { refreshMs: 5000 });
  const health = useApi(() => api.health(), [], { refreshMs: 15000 });
  const catalog = useApi(() => api.catalog(), []);
  const recent = useApi(() => api.requests({ from: new Date(minute * 60_000 - BUCKETS * BUCKET_MS).toISOString() }), [minute]);

  const snap = robot.data;
  const bar = snap ? BAR_META[snap.status] : null;
  const hbAge = snap ? (now - Date.parse(snap.liveCheck)) / 1000 : null;
  const cfg = health.data?.config;

  const throughput = useMemo(() => {
    if (!recent.data) return [];
    const end = Math.floor((minute * 60_000) / BUCKET_MS) * BUCKET_MS + BUCKET_MS;
    const first = end - BUCKETS * BUCKET_MS;
    const pts = Array.from({ length: BUCKETS }, (_, i) => ({ t: first + i * BUCKET_MS, x: fmtTime(new Date(first + i * BUCKET_MS)), delivered: 0, ordered: 0 }));
    for (const r of recent.data) {
      if (r.deliveredAt) {
        const i = Math.floor((Date.parse(r.deliveredAt) - first) / BUCKET_MS);
        if (i >= 0 && i < BUCKETS) pts[i].delivered++;
      }
      if (isCounted(r) || r.status === "CANCELLED") {
        const i = Math.floor((Date.parse(r.receivedAt) - first) / BUCKET_MS);
        if (i >= 0 && i < BUCKETS) pts[i].ordered++;
      }
    }
    return pts;
  }, [recent.data, minute]);
  const totalDelivered = throughput.reduce((s, p) => s + p.delivered, 0);
  const peak = throughput.reduce((m, p) => Math.max(m, p.delivered), 0);

  const queue = snap?.queue;
  const waiting = queue?.filter((q) => q.status === "open").length ?? 0;
  const mixing = queue?.filter((q) => q.status === "producing").length ?? 0;
  const hbs = health.data?.heartbeats ?? [];

  return (
    <div className="space-y-6">
      <PageHeader title="Robot & health" sub="Makr Shakr bar status, live queue, and the integration between Toast and the robot" />

      {robot.error && <ErrorNote error={robot.error} onRetry={robot.reload} />}

      {/* Hero */}
      <section className="card relative min-h-[260px] overflow-hidden p-0 animate-rise">
        <Slideshow slides={ROBOT_SLIDES} interval={7000} indicators controls indicatorClassName="left-1/2 top-6 -translate-x-1/2" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/40 to-ink-950/10" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink-950/80 via-ink-950/20 to-transparent" />
        <div className="relative flex h-full min-h-[260px] flex-col justify-between gap-6 p-5">
          <div className="flex items-start justify-end"><SourceBadge domain="robot" className="backdrop-blur" /></div>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-lg rounded-2xl border border-white/10 bg-ink-950/65 p-4 backdrop-blur-md">
              <div className="flex items-center gap-3">
                {bar ? <Dot tone={bar.tone} pulse /> : <Skeleton className="h-2.5 w-2.5 rounded-full" />}
                <div className="font-display text-2xl font-semibold text-white">{bar ? `Robot ${bar.label}` : "Checking robot…"}</div>
              </div>
              <div className="mt-1 text-sm text-ink-200">{bar?.text ?? "Waiting for Makr Shakr GET /bar"}</div>
              {snap && (
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-300">
                  <span><span className="text-ink-400">Bar</span> <span className="text-ink-100">{snap.barName}</span></span>
                  <span><span className="text-ink-400">Version</span> <span className="font-mono text-ink-100">{snap.version}</span></span>
                  <span><span className="text-ink-400">Bar id</span> <span className="font-mono text-ink-100">{snap.barId}</span></span>
                </div>
              )}
            </div>
            <div className="rounded-2xl border border-white/10 bg-ink-950/65 px-4 py-3 text-right backdrop-blur-md">
              <div className="label !text-gold-300">Robot heartbeat</div>
              {snap && hbAge !== null ? (
                <>
                  <div className={clsx("mt-1 font-display text-xl font-semibold tabular-nums", hbAge > 60 ? "text-warn" : "text-white")}><Ago at={snap.liveCheck} /></div>
                  <div className="text-[11px] text-ink-300">liveCheck · {fmtTime(snap.liveCheck)} · refreshes every 5s</div>
                </>
              ) : <Skeleton className="mt-2 h-6 w-28" />}
            </div>
          </div>
        </div>
      </section>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Delivered last hour" icon={<Martini size={20} />} loading={!snap} value={snap && fmtNum(snap.deliveredLastHour)} foot={<span>drinks picked up</span>} />
        <Stat label="Order → delivery" accent="violet" icon={<Timer size={20} />} loading={!snap} value={snap && fmtDuration(snap.avgOrderToDeliverySec)} foot={<span>avg, incl. queue</span>} />
        <Stat label="Error rate · 24h" accent={snap && snap.errorRate24h > 0.05 ? "bad" : "ok"} icon={<AlertTriangle size={20} />} loading={!snap}
          value={snap && fmtPct(snap.errorRate24h, 1)} foot={<span>failed or uncertain sends</span>} />
        <Stat label="Queue depth" accent="info" icon={<Layers size={20} />} loading={!snap} value={queue && fmtNum(queue.length)}
          foot={queue && <span>{waiting} waiting · {mixing} mixing</span>} />
      </div>

      {/* Queue board */}
      <Card>
        <CardHeader title="Live queue" sub="Makr Shakr GET /drink — refreshes every 5 seconds · click a drink for its full timeline" icon={<Bot size={16} />} domain="robot"
          right={<Link to="/orders" className="text-xs text-gold-300 hover:underline">All orders</Link>} />
        <QueueBoard queue={queue} catalog={catalog.data} now={now} />
      </Card>

      {/* Throughput + subsystems */}
      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader title="Throughput" sub="Drinks per 15 minutes · last 6 hours" icon={<TrendingUp size={16} />} domain="requests"
            right={recent.data && <span className="text-xs text-ink-300"><span className="font-display text-base font-semibold tabular-nums text-white">{fmtNum(totalDelivered)}</span> delivered · peak {peak}/15m</span>} />
          {recent.error && <ErrorNote error={recent.error} onRetry={recent.reload} />}
          <div className="h-64">
            {throughput.length ? (
              <ResponsiveContainer>
                <ComposedChart data={throughput} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="tpGold" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={CHART.gold} stopOpacity={0.45} />
                      <stop offset="100%" stopColor={CHART.gold} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="x" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} />
                  <YAxis tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip content={<ChartTooltip format={(v) => fmtNum(v)} labelFormat={(l) => `${l} – 15 min`} />} />
                  <Area isAnimationActive={false} type="monotone" dataKey="delivered" name="Delivered" stroke={CHART.gold} strokeWidth={2} fill="url(#tpGold)" />
                  <Line isAnimationActive={false} type="monotone" dataKey="ordered" name="Ordered" stroke={CHART.info} strokeDasharray="4 4" dot={false} strokeWidth={1.6} />
                </ComposedChart>
              </ResponsiveContainer>
            ) : !recent.error && <Skeleton className="h-full" />}
          </div>
          <div className="mt-2 flex items-center gap-4 text-[11px] text-ink-300">
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: CHART.gold }} />Delivered</span>
            <span className="flex items-center gap-1.5"><span className="h-0.5 w-3" style={{ background: CHART.info }} />Ordered in Toast</span>
          </div>
        </Card>

        <Card>
          <CardHeader title="Subsystems" sub="From the bar's roboticSystem report" icon={<Cpu size={16} />} domain="robot" />
          {snap && !snap.subsystemsConfirmed && (
            <div className="mb-3 flex items-start gap-2.5 rounded-xl border border-warn/25 bg-warn/[0.07] px-3 py-2.5 text-xs text-warn">
              <Info size={15} className="mt-px shrink-0" />
              <span>Subsystem detail depends on Makr Shakr's <code className="font-mono">roboticSystem</code> field — shape not confirmed yet; values shown are samples.</span>
            </div>
          )}
          <div className={clsx("space-y-2", snap && !snap.subsystemsConfirmed && "opacity-60")}>
            {!snap && Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12" />)}
            {snap?.subsystems.map((s) => (
              <div key={s.key} className="flex items-center gap-3 rounded-xl border border-white/[0.05] bg-white/[0.02] px-3 py-2.5">
                <Dot tone={SUB_TONE[s.state]} />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-ink-100">{s.label}</div>
                  <div className="truncate text-xs text-ink-300">{s.detail}</div>
                </div>
                <Pill tone={SUB_TONE[s.state]}>{SUB_LABEL[s.state]}</Pill>
              </div>
            ))}
            {snap && snap.subsystems.length === 0 && <div className="py-6 text-center text-xs text-ink-400">The robot did not report any subsystems.</div>}
          </div>
        </Card>
      </div>

      {/* Integration health + config + safety */}
      <div className="grid gap-4 xl:grid-cols-3">
        <Card>
          <CardHeader title="Integration health" sub="Toast → service → Makr Shakr → robot" icon={<Activity size={16} />} domain="health"
            right={health.data && <Pill tone={health.data.checks.every((c) => c.state === "ok") ? "ok" : "warn"} dot>
              {health.data.checks.every((c) => c.state === "ok") ? "All operational" : "Attention"}</Pill>} />
          {health.error && <ErrorNote error={health.error} onRetry={health.reload} />}
          <div className="space-y-2">
            {!health.data && !health.error && Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14" />)}
            {health.data?.checks.map((c) => {
              const Icon = HEALTH_ICON[c.key];
              return (
                <div key={c.key} className="flex items-center gap-3 rounded-xl border border-white/[0.05] bg-white/[0.02] px-3 py-2.5">
                  <div className="grid h-9 w-9 place-items-center rounded-lg bg-white/[0.04] text-ink-200"><Icon size={17} /></div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-ink-100">{c.label}</div>
                    <div className="truncate text-xs text-ink-300">{c.detail}</div>
                  </div>
                  <div className="text-right">
                    <div className={clsx("flex items-center justify-end gap-1.5 text-xs font-medium",
                      c.state === "ok" ? "text-ok" : c.state === "degraded" ? "text-warn" : c.state === "down" ? "text-bad" : "text-ink-300")}>
                      <HealthDot state={c.state} />{HEALTH_LABEL[c.state]}
                    </div>
                    <div className="text-[10px] text-ink-400">{c.latencyMs ? `${c.latencyMs} ms · ` : ""}<Ago at={c.checkedAt} /></div>
                  </div>
                </div>
              );
            })}
          </div>
          {health.data && hbs.length > 0 && (
            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between text-[11px] text-ink-300">
                <span>Last {hbs.length} Toast polls{cfg ? ` · ${fmtDuration(hbs.length * cfg.pollIntervalSec)}` : ""}</span>
                <span>{hbs.filter((h) => h.ok).length}/{hbs.length} ok</span>
              </div>
              <div className="flex h-6 items-end gap-[2px]">
                {hbs.map((h) => (
                  <div key={h.at} title={`${fmtTime(h.at)} · ${h.ok ? `${h.latencyMs} ms` : "failed"}`}
                    className={clsx("flex-1 rounded-sm", h.ok ? "bg-ok/70" : "bg-bad")}
                    style={{ height: h.ok ? `${Math.min(100, 35 + h.latencyMs / 12)}%` : "100%" }} />
                ))}
              </div>
            </div>
          )}
        </Card>

        <Card>
          <CardHeader title="Integration service" sub="Running config on the venue mini PC" icon={<Server size={16} />} domain="health" />
          {!cfg && !health.error && <div className="space-y-2">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-7" />)}</div>}
          {cfg && (
            <div className="divide-y divide-white/[0.05]">
              <KeyValue k="Environment" v={<Pill tone={cfg.env === "production" ? "gold" : "info"}>{cfg.env}</Pill>} />
              <KeyValue k="Version" v={cfg.version} mono />
              <KeyValue k="Dispatch trigger" v={cfg.trigger === "sent" ? "When sent to kitchen" : "When paid"} />
              <KeyValue k="Dispatch enabled" v={<OnOff on={cfg.dispatchEnabled} />} />
              <KeyValue k="Production armed" v={<OnOff on={cfg.productionArmed} />} />
              <KeyValue k="Toast poller" v={<OnOff on={cfg.pollerEnabled} />} />
              <KeyValue k="Poll interval" v={`${cfg.pollIntervalSec}s`} />
              <KeyValue k="Lookback window" v={`${cfg.lookbackMin} min`} />
              <KeyValue k="Makr Shakr host" v={<span className="break-all">{cfg.makrHost}</span>} mono />
              <KeyValue k="Last poll" v={cfg.lastPollAt ? <><Ago at={cfg.lastPollAt} /> · {cfg.lastPollOrders} orders</> : "Never"} />
              <KeyValue k="Uptime" v={fmtDuration(cfg.uptimeSec)} />
            </div>
          )}
        </Card>

        <Card>
          <CardHeader title="Safety" sub="Production gate · read-only" icon={<ShieldCheck size={16} />} domain="health" />
          <div className="space-y-3 text-sm text-ink-200">
            <p>Two switches on the integration service decide whether a Toast order can make the robot pour. Both must be on for real drinks.</p>
            <Gate name="DISPATCH_ENABLED" on={cfg?.dispatchEnabled} loading={!cfg}
              text="Master switch. When off, Toast orders are still recorded but marked Skipped and nothing is sent to Makr Shakr." />
            <Gate name="ALLOW_PRODUCTION_DISPATCH" on={cfg?.productionArmed} loading={!cfg}
              text="Production arm. When off, the service will not dispatch to the live robot — a safety lock for testing so a test order can never pour." />
            <div className="flex items-start gap-2 rounded-xl border border-white/[0.05] bg-white/[0.02] px-3 py-2.5 text-xs text-ink-300">
              <Gauge size={14} className="mt-px shrink-0 text-ink-400" />
              <span>These are changed only in the service's <code className="font-mono">.env</code> on the venue PC, not from this dashboard.</span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

function OnOff({ on }: { on: boolean }) {
  return <Pill tone={on ? "ok" : "muted"} dot>{on ? "On" : "Off"}</Pill>;
}

function Gate({ name, on, text, loading }: { name: string; on: boolean | undefined; text: string; loading: boolean }) {
  return (
    <div className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-3">
      <div className="mb-1 flex items-center justify-between gap-2">
        <code className="truncate font-mono text-xs text-ink-100">{name}</code>
        {loading ? <Skeleton className="h-5 w-12" /> : <OnOff on={!!on} />}
      </div>
      <p className="text-xs text-ink-300">{text}</p>
    </div>
  );
}
