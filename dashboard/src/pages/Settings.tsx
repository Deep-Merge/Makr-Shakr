import { useState } from "react";
import clsx from "clsx";
import {
  Store, Plug, Users, Database, FlaskConical, Info, Pencil, Check, Minus, Clock, RotateCcw, Lock, Image,
} from "lucide-react";
import { api } from "../data/api";
import { clock, type ClockMode } from "../data/clock";
import { anyLive } from "../data/sources";
import { resetSeedState } from "../data/seed/provider";
import { useApi, useNow } from "../lib/hooks";
import { businessDateOf, weekdayOfBd } from "../lib/time";
import { fmtAgo, fmtDateTime, fmtDuration, fmtHour } from "../lib/format";
import { Card, CardHeader, ErrorNote, KeyValue, Modal, PageHeader, Segmented, Skeleton, SourceBadge } from "../components/ui";
import { Pill } from "../components/status";
import type { IntegrationConfig, Role } from "../data/types";
import { DataSources } from "./settings/DataSources";

const APP_VERSION = "0.1.0";
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

const SECTIONS = [
  { id: "venue", label: "Venue", icon: Store },
  { id: "integration", label: "Integration", icon: Plug },
  { id: "users", label: "Users & roles", icon: Users },
  { id: "sources", label: "Data sources", icon: Database },
  { id: "demo", label: "Demo controls", icon: FlaskConical },
  { id: "about", label: "About", icon: Info },
] as const;

const ROLE_TONE: Record<Role, "gold" | "info" | "violet"> = { owner: "gold", manager: "info", bar: "violet" };
const ROLE_LABEL: Record<Role, string> = { owner: "Owner", manager: "Manager", bar: "Bar staff" };
const ROLES: Role[] = ["owner", "manager", "bar"];

/** Proposed permission policy — enforced once user accounts ship. */
const PERMISSIONS: { label: string; roles: Role[] }[] = [
  { label: "View dashboard", roles: ["owner", "manager", "bar"] },
  { label: "Retry / cancel drinks", roles: ["owner", "manager", "bar"] },
  { label: "Edit mappings", roles: ["owner", "manager"] },
  { label: "Change alert rules", roles: ["owner", "manager"] },
  { label: "Manage users", roles: ["owner"] },
  { label: "Export reports", roles: ["owner", "manager"] },
];

function fmtClock(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const base = fmtHour(h);
  return m ? base.replace(" ", `:${String(m).padStart(2, "0")} `) : base;
}

const yesNo = (v: boolean, yes = "On", no = "Off") => <Pill tone={v ? "ok" : "muted"} dot>{v ? yes : no}</Pill>;

const CONFIG_ROWS: { key: string; label: string; value: (c: IntegrationConfig) => React.ReactNode; explain: string }[] = [
  { key: "env", label: "Environment", value: (c) => <span className="font-mono text-xs">{c.env} · v{c.version}</span>, explain: "Which deployment of the integration service answered, and its version." },
  { key: "trigger", label: "Dispatch trigger", value: (c) => <Pill tone="gold">{c.trigger === "sent" ? "When sent" : "When paid"}</Pill>,
    explain: "“Sent” starts the drink as soon as the server sends the order in Toast; “paid” waits until the check is closed. Sent is faster; paid avoids pouring for walk-outs." },
  { key: "dispatch", label: "Dispatch enabled", value: (c) => yesNo(c.dispatchEnabled), explain: "Master switch. When off, drink orders are still recorded but marked Skipped and never reach the robot." },
  { key: "armed", label: "Production armed", value: (c) => yesNo(c.productionArmed, "Armed", "Dry run"), explain: "Safety interlock for the real robot. When not armed the service only simulates sending, which is how changes are tested without pouring." },
  { key: "poller", label: "Toast polling", value: (c) => <span className="text-xs">{c.pollerEnabled ? `Every ${c.pollIntervalSec}s` : "Paused"}</span>, explain: "How often the service asks Toast for new and changed orders." },
  { key: "lookback", label: "Lookback window", value: (c) => <span className="text-xs">{c.lookbackMin} min</span>,
    explain: "Each poll re-reads this many minutes of orders, so nothing is missed after a restart or a network blip. Duplicates are blocked per order item, so re-reading never double-pours." },
  { key: "host", label: "Makr Shakr host", value: (c) => <span className="font-mono text-xs">{c.makrHost}</span>, explain: "The Makr Shakr cloud API the service sends drinks to." },
];

export default function Settings() {
  const now = useNow(30_000);
  const venue = useApi(() => api.venue(), []);
  const health = useApi(() => api.health(), [], { refreshMs: 30_000 });
  const users = useApi(() => api.users(), []);
  const [confirmReset, setConfirmReset] = useState(false);
  const live = anyLive();
  const todayWd = weekdayOfBd(businessDateOf(new Date(now)));

  const setClock = (m: ClockMode) => {
    if (live || m === clock.mode()) return;
    clock.setMode(m);
    window.location.reload();
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" sub="Venue profile, integration, people and the sample → live data switch" />

      <div className="grid gap-6 lg:grid-cols-[200px_minmax(0,1fr)]">
        <nav className="no-print hidden lg:block">
          <div className="sticky top-24 space-y-1">
            {SECTIONS.map((s) => (
              <a key={s.id} href={`#${s.id}`} className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-ink-300 transition hover:bg-white/[0.04] hover:text-ink-100">
                <s.icon size={15} /> {s.label}
              </a>
            ))}
          </div>
        </nav>

        <div className="min-w-0 space-y-6">
          {/* ─── Venue ─── */}
          <section id="venue" className="scroll-mt-24">
            <Card>
              <CardHeader title="Venue" sub="From Toast and Makr Shakr — read-only for now" icon={<Store size={16} />} domain="venue"
                right={<button className="btn-ghost btn-sm" disabled title="Editing arrives with owner accounts"><Pencil size={13} /> Edit (owner)</button>} />
              {venue.error && <ErrorNote error={venue.error} onRetry={venue.reload} />}
              {!venue.data && !venue.error && <div className="grid gap-4 md:grid-cols-2"><Skeleton className="h-56" /><Skeleton className="h-56" /></div>}
              {venue.data && (
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="divide-y divide-white/[0.04]">
                    <KeyValue k="Name" v={<span className="font-medium">{venue.data.name} <span className="text-ink-400">· {venue.data.tagline}</span></span>} />
                    <KeyValue k="City" v={venue.data.city} />
                    <KeyValue k="Timezone" v={venue.data.timezone} mono />
                    <KeyValue k="Business day rollover" v={`${fmtHour(venue.data.businessDayStartHour)} (Toast business date)`} />
                    <KeyValue k="Currency" v={venue.data.currency} />
                    <KeyValue k="Toast restaurant GUID" v={venue.data.toastRestaurantGuid} mono />
                    <KeyValue k="Makr Shakr bar" v={venue.data.makrBarName} />
                    <KeyValue k="Makr Shakr bar ID" v={venue.data.makrBarId} mono />
                  </div>
                  <div>
                    <div className="label mb-2 flex items-center gap-1.5"><Clock size={12} /> Opening hours</div>
                    <div className="overflow-hidden rounded-xl border border-white/[0.06]">
                      <table className="table">
                        <tbody>
                          {WEEK_ORDER.map((wd) => {
                            const h = venue.data!.openingHours.find((o) => o.day === wd);
                            const overnight = h && h.close <= h.open;
                            return (
                              <tr key={wd} className={clsx(wd === todayWd && "bg-gold-400/[0.05]")}>
                                <td className="!py-2 text-ink-200">
                                  {DAY_NAMES[wd]}
                                  {wd === todayWd && <Pill tone="gold" className="ml-2 !py-0 text-[10px]">Today</Pill>}
                                </td>
                                <td className="!py-2 text-right tabular-nums text-ink-100">
                                  {h ? <>{fmtClock(h.open)} – {fmtClock(h.close)}{overnight && <span className="ml-1 text-[11px] text-ink-400">(next day)</span>}</> : <span className="text-ink-400">Closed</span>}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    <p className="mt-2 text-[11px] text-ink-400">Late-night sales after midnight count toward the previous business day.</p>
                  </div>
                </div>
              )}
            </Card>
          </section>

          {/* ─── Integration ─── */}
          <section id="integration" className="scroll-mt-24">
            <Card>
              <CardHeader title="Integration" sub="How the mini PC moves Toast orders to the robot — read-only, changed in the service config"
                icon={<Plug size={16} />} domain="health"
                right={health.data && <span className="text-[11px] text-ink-400">up {fmtDuration(health.data.config.uptimeSec)}</span>} />
              {health.error && <ErrorNote error={health.error} onRetry={health.reload} />}
              {!health.data && !health.error && <div className="space-y-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>}
              {health.data && (
                <>
                  <div className="divide-y divide-white/[0.04]">
                    {CONFIG_ROWS.map((r) => (
                      <div key={r.key} className="grid gap-1 py-3 sm:grid-cols-[180px_160px_minmax(0,1fr)] sm:items-start sm:gap-4">
                        <div className="text-sm text-ink-200">{r.label}</div>
                        <div className="text-ink-100">{r.value(health.data!.config)}</div>
                        <p className="text-xs leading-relaxed text-ink-300">{r.explain}</p>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[11px] text-ink-400">
                    <span>Last poll {health.data.config.lastPollAt ? `${fmtDateTime(health.data.config.lastPollAt)} (${fmtAgo(health.data.config.lastPollAt, now)})` : "—"}</span>
                    <span>{health.data.config.lastPollOrders} orders in last poll</span>
                  </div>
                </>
              )}
            </Card>
          </section>

          {/* ─── Users ─── */}
          <section id="users" className="scroll-mt-24">
            <Card pad={false}>
              <div className="card-pad pb-0">
                <CardHeader title="Users & roles" sub="Who can sign in to the dashboard" icon={<Users size={16} />} domain="users"
                  right={<button className="btn-ghost btn-sm" disabled title="Arrives with user accounts"><Lock size={13} /> Invite</button>} />
                {users.error && <div className="mb-4"><ErrorNote error={users.error} onRetry={users.reload} /></div>}
              </div>
              {!users.data && !users.error && <div className="space-y-2 p-5 pt-0">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>}
              {users.data && (
                <div className="overflow-x-auto">
                  <table className="table min-w-[560px]">
                    <thead><tr><th>User</th><th>Email</th><th>Role</th><th className="text-right">Last active</th></tr></thead>
                    <tbody>
                      {users.data.map((u) => (
                        <tr key={u.id}>
                          <td>
                            <div className="flex items-center gap-3">
                              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold text-ink-950" style={{ background: u.avatarColor }}>
                                {u.name.split(/\s+/).map((p) => p[0]).filter((c) => /[A-Za-z]/.test(c)).slice(0, 2).join("").toUpperCase()}
                              </span>
                              <span className="font-medium text-ink-100">{u.name}</span>
                            </div>
                          </td>
                          <td className="text-xs text-ink-300">{u.email}</td>
                          <td><Pill tone={ROLE_TONE[u.role]}>{ROLE_LABEL[u.role]}</Pill></td>
                          <td className="text-right text-xs text-ink-300" title={u.lastActiveAt ? fmtDateTime(u.lastActiveAt) : undefined}>
                            {u.lastActiveAt ? fmtAgo(u.lastActiveAt, now) : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="card-pad">
                <div className="label mb-2">Permissions <span className="normal-case tracking-normal text-ink-400">· proposed, enforced once accounts ship</span></div>
                <div className="overflow-x-auto rounded-xl border border-white/[0.06]">
                  <table className="table min-w-[480px]">
                    <thead><tr><th>Permission</th>{ROLES.map((r) => <th key={r} className="!text-center">{ROLE_LABEL[r]}</th>)}</tr></thead>
                    <tbody>
                      {PERMISSIONS.map((p) => (
                        <tr key={p.label}>
                          <td className="text-ink-200">{p.label}</td>
                          {ROLES.map((r) => (
                            <td key={r} className="text-center">
                              {p.roles.includes(r)
                                ? <Check size={16} className="mx-auto text-ok" aria-label="Allowed" />
                                : <Minus size={16} className="mx-auto text-ink-500" aria-label="Not allowed" />}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </Card>
          </section>

          {/* ─── Data sources ─── */}
          <section id="sources" className="scroll-mt-24">
            <DataSources />
          </section>

          {/* ─── Demo controls ─── */}
          <section id="demo" className="scroll-mt-24">
            <Card>
              <CardHeader title="Demo controls" sub="Only affect sample data on this device" icon={<FlaskConical size={16} />} />
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/[0.05] bg-white/[0.02] p-4">
                  <div className="min-w-0 max-w-xl">
                    <div className="text-sm font-medium text-ink-100">Dashboard clock</div>
                    <p className="mt-0.5 text-xs text-ink-300">
                      “Saturday peak” pins the sample clock to 9:41 PM venue time so a daytime demo still shows a busy bar.
                      {live && <span className="text-warn"> Locked to real time because at least one data area is live — demo time never mixes with live rows.</span>}
                    </p>
                  </div>
                  <div className={clsx(live && "pointer-events-none opacity-40")} aria-disabled={live}>
                    <Segmented value={clock.mode()} onChange={setClock}
                      options={[{ value: "real", label: "Real time" }, { value: "peak", label: "Saturday peak (demo)" }]} />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/[0.05] bg-white/[0.02] p-4">
                  <div className="min-w-0 max-w-xl">
                    <div className="text-sm font-medium text-ink-100">Reset demo data</div>
                    <p className="mt-0.5 text-xs text-ink-300">Clears retries, cancellations, mapping edits, menu toggles, alert acknowledgements, rule changes and the demo activity log.</p>
                  </div>
                  <button className="btn-danger" onClick={() => setConfirmReset(true)}><RotateCcw size={15} /> Reset demo data</button>
                </div>
              </div>
            </Card>
          </section>

          {/* ─── About ─── */}
          <section id="about" className="scroll-mt-24">
            <Card>
              <CardHeader title="About" icon={<Info size={16} />} />
              <div className="grid gap-6 md:grid-cols-2">
                <div className="divide-y divide-white/[0.04]">
                  <KeyValue k="Dashboard version" v={APP_VERSION} mono />
                  <KeyValue k="Integration service" v={health.data ? `v${health.data.config.version} · ${health.data.config.env}` : "—"} mono />
                  <KeyValue k="Clock" v={clock.mode() === "peak" ? "Saturday peak (demo)" : "Real time"} />
                  <KeyValue k="Data" v={<span className="inline-flex items-center gap-2">{live ? "Mixed sample / live" : "Sample data"} <SourceBadge domain="sales" /></span>} />
                </div>
                <div className="flex items-start gap-3 rounded-xl border border-white/[0.05] bg-white/[0.02] p-4 text-xs leading-relaxed text-ink-300">
                  <Image size={16} className="mt-0.5 shrink-0 text-ink-200" />
                  <span>
                    Drink photos: Unsplash (Unsplash License) — samples until owner photos are supplied. Robot image: InsertCoin concept art.
                  </span>
                </div>
              </div>
            </Card>
          </section>
        </div>
      </div>

      <Modal open={confirmReset} onClose={() => setConfirmReset(false)} title="Reset demo data?"
        footer={<>
          <button className="btn-ghost" onClick={() => setConfirmReset(false)}>Cancel</button>
          <button className="btn-danger" onClick={() => { resetSeedState(); window.location.reload(); }}><RotateCcw size={15} /> Reset and reload</button>
        </>}>
        <p className="text-sm text-ink-200">
          All changes made while exploring the sample data are cleared and the dashboard reloads with fresh sample data.
          Live data and your data-source choices are not affected.
        </p>
      </Modal>
    </div>
  );
}
