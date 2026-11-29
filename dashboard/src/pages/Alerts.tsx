import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import {
  Bell, BellRing, Bot, ShoppingBag, Server, Link2, Send, TrendingUp, Check, CheckCheck, ExternalLink, Mail, MessageSquare,
  Smartphone, SlidersHorizontal, History, Eye, Sparkles, Settings2, Wrench, Power, RotateCcw, Ban, ShieldCheck,
} from "lucide-react";
import { api } from "../data/api";
import { useApi, useNow } from "../lib/hooks";
import { fmtAgo, fmtDateTime } from "../lib/format";
import { Card, CardHeader, Empty, ErrorNote, PageHeader, Segmented, Skeleton, Stat, Toggle } from "../components/ui";
import { Pill, SEVERITY_META } from "../components/status";
import type { Alert, AlertRule, AuditEvent } from "../data/types";

type Tab = "open" | "ack" | "resolved" | "all";
type Channel = AlertRule["channels"][number];

const KIND_ICON: Record<Alert["kind"], typeof Bot> = {
  robot: Bot, toast: ShoppingBag, integration: Server, mapping: Link2, dispatch: Send, business: TrendingUp,
};
const KIND_LABEL: Record<Alert["kind"], string> = {
  robot: "Robot", toast: "Toast", integration: "Integration", mapping: "Mapping", dispatch: "Dispatch", business: "Business",
};
const CHANNELS: { key: Channel; label: string; icon: typeof Mail }[] = [
  { key: "email", label: "Email", icon: Mail },
  { key: "sms", label: "SMS", icon: MessageSquare },
  { key: "push", label: "Push", icon: Smartphone },
];

const stateOf = (a: Alert): Exclude<Tab, "all"> => (a.resolvedAt ? "resolved" : a.acknowledgedBy ? "ack" : "open");

function auditIcon(action: string): typeof Bot {
  if (action.startsWith("mapping")) return Link2;
  if (action.startsWith("alert")) return Bell;
  if (action === "request.cancel") return Ban;
  if (action.startsWith("request")) return RotateCcw;
  if (action.startsWith("drink")) return Power;
  if (action.startsWith("deploy")) return Wrench;
  if (action.startsWith("service")) return Server;
  return Settings2;
}

export default function Alerts() {
  const now = useNow(30_000);
  const alerts = useApi(() => api.alerts(), [], { refreshMs: 30_000 });
  const rules = useApi(() => api.alertRules(), []);
  const audit = useApi(() => api.audit(), []);
  const [tab, setTab] = useState<Tab>("open");
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<Error | null>(null);
  const [ruleEdits, setRuleEdits] = useState<Record<string, AlertRule>>({});
  const [ruleError, setRuleError] = useState<Error | null>(null);
  const [showAllAudit, setShowAllAudit] = useState(false);

  const counts = useMemo(() => {
    const c = { open: 0, ack: 0, resolved: 0, all: 0, critical: 0 };
    for (const a of alerts.data ?? []) {
      c[stateOf(a)]++; c.all++;
      if (a.severity === "critical" && !a.resolvedAt) c.critical++;
    }
    return c;
  }, [alerts.data]);

  const list = useMemo(() => (alerts.data ?? []).filter((a) => tab === "all" || stateOf(a) === tab), [alerts.data, tab]);
  const ruleList = useMemo(() => (rules.data ?? []).map((r) => ruleEdits[r.id] ?? r), [rules.data, ruleEdits]);

  const act = async (a: Alert, kind: "ack" | "resolve") => {
    setBusy(a.id + kind); setActionError(null);
    try {
      const ok = kind === "ack" ? await api.ackAlert(a.id) : await api.resolveAlert(a.id);
      if (!ok) throw new Error("The alert could not be updated. Try again.");
      alerts.reload(); audit.reload();
    } catch (e) { setActionError(e as Error); } finally { setBusy(null); }
  };

  const saveRule = async (next: AlertRule) => {
    const before = ruleEdits[next.id];
    setRuleEdits((m) => ({ ...m, [next.id]: next })); setRuleError(null);
    try {
      const ok = await api.saveRule(next);
      if (!ok) throw new Error(`Could not save “${next.name}”.`);
      audit.reload();
    } catch (e) {
      setRuleEdits((m) => { const c = { ...m }; if (before) c[next.id] = before; else delete c[next.id]; return c; });
      setRuleError(e as Error);
    }
  };

  const toggleChannel = (r: AlertRule, ch: Channel) =>
    saveRule({ ...r, channels: r.channels.includes(ch) ? r.channels.filter((c) => c !== ch) : [...r.channels, ch] });

  const auditRows = (audit.data ?? []).slice(0, showAllAudit ? undefined : 12);

  return (
    <div className="space-y-6">
      <PageHeader title="Alerts" sub="Problems between Toast and the robot, and who gets told about them"
        right={<button className="btn-ghost" onClick={() => { alerts.reload(); audit.reload(); }}><RotateCcw size={15} /> Refresh</button>} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Open" accent={counts.open ? "bad" : "ok"} icon={<BellRing size={20} />} loading={!alerts.data} value={counts.open}
          foot={<span>{counts.critical} critical unresolved</span>} />
        <Stat label="Acknowledged" accent="gold" icon={<Eye size={20} />} loading={!alerts.data} value={counts.ack} foot={<span>being handled</span>} />
        <Stat label="Resolved" accent="ok" icon={<CheckCheck size={20} />} loading={!alerts.data} value={counts.resolved} foot={<span>in the alert history</span>} />
        <Stat label="Active rules" accent="info" icon={<SlidersHorizontal size={20} />} loading={!rules.data}
          value={ruleList.filter((r) => r.enabled).length} foot={<span>of {ruleList.length} rules</span>} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
        {/* ─── Alert list ─── */}
        <div className="space-y-4">
          <Card>
            <CardHeader title="Alert inbox" sub="Newest first · refreshes every 30 seconds" icon={<Bell size={16} />} domain="alerts" />
            <div className="-mt-1 mb-4 overflow-x-auto">
              <Segmented size="sm" value={tab} onChange={setTab} options={[
                { value: "open", label: <>Open <Count n={counts.open} hot /></> },
                { value: "ack", label: <>Acknowledged <Count n={counts.ack} /></> },
                { value: "resolved", label: <>Resolved <Count n={counts.resolved} /></> },
                { value: "all", label: <>All <Count n={counts.all} /></> },
              ]} />
            </div>
            {alerts.error && <ErrorNote error={alerts.error} onRetry={alerts.reload} />}
            {actionError && <div className="mb-3"><ErrorNote error={actionError} /></div>}
            {!alerts.data && !alerts.error && <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>}
            {alerts.data && list.length === 0 && (
              <Empty icon={<Sparkles size={20} />} title={tab === "open" ? "No open alerts" : "Nothing here"}
                sub={tab === "open" ? "Toast, the integration and the robot are all behaving." : "No alerts match this filter."} />
            )}
            <div className="space-y-2.5">
              {list.map((a) => {
                const Icon = KIND_ICON[a.kind];
                const st = stateOf(a);
                const sev = SEVERITY_META[a.severity];
                return (
                  <div key={a.id} className={clsx(
                    "rounded-xl border px-4 py-3.5 transition",
                    st === "open" && a.severity === "critical" ? "border-bad/25 bg-bad/[0.05]" : "border-white/[0.05] bg-white/[0.02]",
                    st === "resolved" && "opacity-75",
                  )}>
                    <div className="flex items-start gap-3">
                      <div className={clsx("mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg ring-1",
                        a.severity === "critical" ? "bg-bad/10 text-bad ring-bad/20" : a.severity === "warning" ? "bg-warn/10 text-warn ring-warn/20" : "bg-info/10 text-info ring-info/20")}>
                        <Icon size={17} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Pill tone={sev.tone}>{sev.label}</Pill>
                          <span className="text-[11px] uppercase tracking-wider text-ink-400">{KIND_LABEL[a.kind]}</span>
                          {st === "ack" && <Pill tone="gold">Ack · {a.acknowledgedBy}</Pill>}
                          {st === "resolved" && <Pill tone="ok">Resolved {fmtAgo(a.resolvedAt!, now)}</Pill>}
                        </div>
                        <div className="mt-1.5 text-sm font-medium text-ink-100">{a.title}</div>
                        <p className="mt-0.5 text-xs leading-relaxed text-ink-300">{a.detail}</p>
                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] text-ink-400">{fmtDateTime(a.at)} · {fmtAgo(a.at, now)}</span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {a.link && <Link to={a.link} className="btn-ghost btn-sm"><ExternalLink size={13} /> Open</Link>}
                            {st === "open" && (
                              <button className="btn-ghost btn-sm" disabled={!!busy} onClick={() => act(a, "ack")}>
                                <Eye size={13} /> {busy === a.id + "ack" ? "…" : "Acknowledge"}
                              </button>
                            )}
                            {st !== "resolved" && (
                              <button className="btn-ghost btn-sm !text-ok" disabled={!!busy} onClick={() => act(a, "resolve")}>
                                <Check size={13} /> {busy === a.id + "resolve" ? "…" : "Resolve"}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* ─── Activity log ─── */}
          <Card>
            <CardHeader title="Activity log" sub="Who changed what — mappings, retries, alert rules and deployments" icon={<History size={16} />} domain="audit" />
            {audit.error && <ErrorNote error={audit.error} onRetry={audit.reload} />}
            {!audit.data && !audit.error && <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>}
            {audit.data && audit.data.length === 0 && <Empty icon={<History size={20} />} title="No activity yet" />}
            {audit.data && audit.data.length > 0 && (
              <ol className="relative ml-4 border-l border-white/[0.07]">
                {auditRows.map((e) => <AuditItem key={e.id} e={e} now={now} />)}
              </ol>
            )}
            {audit.data && audit.data.length > 12 && (
              <button className="btn-ghost btn-sm mt-2 w-full" onClick={() => setShowAllAudit(!showAllAudit)}>
                {showAllAudit ? "Show less" : `Show all ${audit.data.length} events`}
              </button>
            )}
          </Card>
        </div>

        {/* ─── Right column ─── */}
        <div className="space-y-4">
          <Card>
            <CardHeader title="Alert rules" sub="When to raise an alert and how to reach you" icon={<SlidersHorizontal size={16} />} domain="alerts" />
            {rules.error && <ErrorNote error={rules.error} onRetry={rules.reload} />}
            {ruleError && <div className="mb-3"><ErrorNote error={ruleError} /></div>}
            {!rules.data && !rules.error && <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20" />)}</div>}
            <div className="space-y-2">
              {ruleList.map((r) => (
                <div key={r.id} className={clsx("rounded-xl border border-white/[0.05] bg-white/[0.02] p-3.5 transition", !r.enabled && "opacity-60")}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-ink-100">{r.name}</span>
                        <Pill tone={SEVERITY_META[r.severity].tone}>{SEVERITY_META[r.severity].label}</Pill>
                      </div>
                      <p className="mt-0.5 text-xs text-ink-300">{r.description}</p>
                    </div>
                    <Toggle checked={r.enabled} onChange={(v) => saveRule({ ...r, enabled: v })} label={`Enable ${r.name}`} />
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-ink-300">Threshold <span className="font-mono text-[11px] text-ink-100">{r.threshold}</span></span>
                    <div className="flex gap-1">
                      {CHANNELS.map((c) => {
                        const on = r.channels.includes(c.key);
                        return (
                          <button key={c.key} disabled={!r.enabled} onClick={() => toggleChannel(r, c.key)} aria-pressed={on}
                            title={on ? `Stop sending by ${c.label}` : `Also send by ${c.label}`}
                            className={clsx("chip transition disabled:cursor-not-allowed",
                              on ? "border-gold-400/40 bg-gold-400/10 text-gold-300" : "border-white/10 bg-transparent text-ink-400 hover:text-ink-200")}>
                            <c.icon size={11} />{c.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  {r.enabled && r.channels.length === 0 && <p className="mt-2 text-[11px] text-warn">No channel selected — this alert will only show in the dashboard.</p>}
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader title="Notification channels" sub="Where alerts are delivered" icon={<BellRing size={16} />} domain="alerts" />
            <div className="space-y-2">
              {[
                { icon: Mail, label: "Email", value: "Daniel's email — to be provided by Daniel" },
                { icon: MessageSquare, label: "SMS", value: "Daniel's phone — to be provided by Daniel" },
                { icon: Smartphone, label: "Push", value: "Dashboard on Daniel's phone — to be provided by Daniel" },
              ].map((c) => (
                <div key={c.label} className="flex items-center gap-3 rounded-xl border border-white/[0.05] bg-white/[0.02] px-3 py-2.5">
                  <div className="grid h-9 w-9 place-items-center rounded-lg bg-white/[0.04] text-ink-200"><c.icon size={16} /></div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-ink-100">{c.label}</div>
                    <div className="truncate text-xs text-ink-400">{c.value}</div>
                  </div>
                  <Pill tone="muted">Not set</Pill>
                </div>
              ))}
            </div>
            <div className="mt-3 flex items-start gap-2 text-xs text-ink-300">
              <ShieldCheck size={14} className="mt-0.5 shrink-0 text-info" />
              <span>Rules are saved now; delivery starts once the alert engine is live and Daniel's contact details are added.</span>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Count({ n, hot }: { n: number; hot?: boolean }) {
  return (
    <span className={clsx("ml-1 rounded-full px-1.5 text-[10px] tabular-nums", hot && n ? "bg-bad/20 text-bad" : "bg-white/[0.06] text-ink-300")}>{n}</span>
  );
}

function AuditItem({ e, now }: { e: AuditEvent; now: number }) {
  const Icon = auditIcon(e.action);
  return (
    <li className="relative pb-4 pl-6 last:pb-0">
      <span className="absolute -left-[13px] top-0 grid h-6 w-6 place-items-center rounded-full border border-white/10 bg-ink-850 text-gold-300">
        <Icon size={12} />
      </span>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <div className="text-sm text-ink-100">
          <span className="font-medium">{e.actor}</span>
          <span className="mx-1.5 font-mono text-[11px] text-ink-400">{e.action}</span>
          <span className="text-ink-200">{e.target}</span>
        </div>
        <span className="text-[11px] text-ink-400" title={fmtDateTime(e.at)}>{fmtAgo(e.at, now)}</span>
      </div>
      <p className="mt-0.5 text-xs text-ink-300">{e.detail}</p>
    </li>
  );
}
