import { useMemo, useState } from "react";
import clsx from "clsx";
import {
  AlertTriangle, ArrowRight, Ban, Bot, CircleCheck, CircleSlash, Clock, History, Info, Link2, Pencil, Power, Rocket, Search, ShieldCheck,
  ShoppingBag, Upload, X,
} from "lucide-react";
import { api } from "../data/api";
import type { AuditEvent, MappingRow, MappingStatus } from "../data/types";
import { useApi, useNow } from "../lib/hooks";
import { fmtAgo, fmtDateTime, fmtNum, shortGuid } from "../lib/format";
import { Card, CardHeader, Empty, ErrorNote, Modal, PageHeader, Segmented, Skeleton, Stat } from "../components/ui";
import { Pagination, usePagination } from "../components/controls";
import { MAPPING_META, Pill } from "../components/status";
import { AssignDrawer } from "./mappings/AssignDrawer";

type Filter = "all" | MappingStatus;
type Editing = { guid: string; recipeId: string | null; step: "pick" | "confirm" };

const needsMapping = (r: MappingRow) => r.status === "unmapped" || r.status === "pending";

const AUDIT_ICON: Record<string, typeof Bot> = {
  "mapping.import": Upload, "mapping.update": Pencil, "mapping.unmapped": AlertTriangle, deploy: Rocket,
};

export default function Mappings() {
  const now = useNow(30_000);
  const mappings = useApi(() => api.mappings(), [], { refreshMs: 60_000 });
  const recipes = useApi(() => api.recipes(), []);
  const audit = useApi(() => api.audit(), []);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [editing, setEditing] = useState<Editing | null>(null);
  const [disabling, setDisabling] = useState<MappingRow | null>(null);
  const [disableBusy, setDisableBusy] = useState(false);
  const [actionError, setActionError] = useState<Error | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const rows = mappings.data ?? [];
  const stats = useMemo(() => {
    const pending = rows.filter(needsMapping);
    return {
      active: rows.filter((r) => r.status === "active").length,
      needs: pending.length,
      disabled: rows.filter((r) => r.status === "disabled").length,
      lost: pending.reduce((s, r) => s + r.ordersLast30d, 0),
      unmapped: rows.filter((r) => r.status === "unmapped").length,
      pending: rows.filter((r) => r.status === "pending").length,
    };
  }, [rows]);

  const queue = useMemo(() => rows.filter(needsMapping).sort((a, b) => b.ordersLast30d - a.ordersLast30d), [rows]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    const order: Record<MappingStatus, number> = { unmapped: 0, pending: 1, active: 2, disabled: 3 };
    return rows
      .filter((r) => filter === "all" || r.status === filter)
      .filter((r) => !q || [r.toastName, r.toastItemGuid, r.recipeName ?? "", r.recipeId ?? "", r.menuGroup].some((s) => s.toLowerCase().includes(q)))
      .sort((a, b) => order[a.status] - order[b.status] || b.ordersLast30d - a.ordersLast30d);
  }, [rows, filter, search]);
  const pager = usePagination(shown, `${filter}|${search}`, "mappings");

  const trail = useMemo(() => (audit.data ?? []).filter((a) => a.action.startsWith("mapping.") || a.action === "deploy"), [audit.data]);

  const editRow = editing ? rows.find((r) => r.toastItemGuid === editing.guid) : undefined;
  const loading = mappings.loading && !mappings.data;

  function afterChange(msg: string) {
    setFlash(msg);
    mappings.reload();
    audit.reload();
    setTimeout(() => setFlash((f) => (f === msg ? null : f)), 5000);
  }

  async function disable(row: MappingRow) {
    setDisableBusy(true); setActionError(null);
    try {
      const ok = await api.saveMapping(row.toastItemGuid, { status: "disabled", toastName: row.toastName });
      if (!ok) throw new Error(`Couldn't disable ${row.toastName} — nothing was changed.`);
      setDisabling(null);
      afterChange(`${row.toastName} disabled — new Toast orders will be held, not sent to the robot.`);
    } catch (e) {
      setActionError(e instanceof Error ? e : new Error(String(e)));
    } finally {
      setDisableBusy(false);
    }
  }

  const enable = (r: MappingRow) => setEditing({ guid: r.toastItemGuid, recipeId: r.recipeId, step: r.recipeId ? "confirm" : "pick" });

  return (
    <div className="space-y-6">
      <PageHeader title="Mapping Center" sub="Which Makr Shakr recipe the robot pours for each Toast menu item" />

      {/* Safety callout */}
      <div className="flex items-start gap-3 rounded-2xl border border-info/25 bg-info/[0.06] px-5 py-4 animate-rise">
        <ShieldCheck size={18} className="mt-0.5 shrink-0 text-info" />
        <div className="text-sm text-ink-200">
          <span className="font-semibold text-ink-100">Changes apply to the next Toast order.</span>{" "}
          The integration never guesses — unknown items are held as <span className="font-mono text-xs font-semibold text-warn">UNMAPPED</span> and never sent to the robot.
        </div>
      </div>

      {flash && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-ok/25 bg-ok/[0.07] px-4 py-3 text-sm text-ok animate-rise">
          <span className="flex items-center gap-2"><CircleCheck size={16} /> {flash}</span>
          <button className="text-ok/70 hover:text-ok" onClick={() => setFlash(null)} aria-label="Dismiss"><X size={15} /></button>
        </div>
      )}
      {mappings.error && <ErrorNote error={mappings.error} onRetry={mappings.reload} />}

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Active mappings" accent="ok" icon={<Link2 size={20} />} loading={loading} value={fmtNum(stats.active)} foot={<span>Toast items the robot pours</span>} />
        <Stat label="Needs mapping" accent={stats.needs ? "gold" : "ok"} icon={<AlertTriangle size={20} />} loading={loading} value={fmtNum(stats.needs)}
          foot={<span>{fmtNum(stats.unmapped)} unmapped · {fmtNum(stats.pending)} pending</span>} />
        <Stat label="Disabled" accent="info" icon={<CircleSlash size={20} />} loading={loading} value={fmtNum(stats.disabled)} foot={<span>held on purpose</span>} />
        <Stat label="Orders lost · 30 days" accent={stats.lost ? "bad" : "ok"} icon={<Ban size={20} />} loading={loading} value={fmtNum(stats.lost)}
          foot={<span>to unmapped / pending items</span>} />
      </div>

      {/* Needs mapping */}
      <section className={clsx("card card-pad animate-rise", queue.length > 0 && "border-warn/25 bg-gradient-to-b from-warn/[0.06] to-ink-900/95")}>
        <CardHeader title="Needs mapping" sub="Toast items the robot can't pour yet — orders for these are held for staff" icon={<AlertTriangle size={16} />} domain="mappings"
          right={queue.length > 0 && <Pill tone="warn" dot>{fmtNum(queue.length)} waiting</Pill>} />
        {loading && <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-36" />)}</div>}
        {mappings.data && queue.length === 0 && (
          <Empty icon={<CircleCheck size={20} />} title="Every Toast cocktail has a recipe" sub="New Toast items without a recipe will show up here automatically." />
        )}
        {queue.length > 0 && (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {queue.map((r) => (
              <div key={r.toastItemGuid} className="flex flex-col rounded-xl border border-white/[0.07] bg-ink-950/40 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-display text-base font-semibold text-white">{r.toastName}</div>
                    <div className="truncate text-xs text-ink-300">{r.menuGroup} · <span className="font-mono">{shortGuid(r.toastItemGuid)}</span></div>
                  </div>
                  <Pill tone={MAPPING_META[r.status].tone} dot>{MAPPING_META[r.status].label}</Pill>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className="rounded-lg bg-white/[0.03] px-3 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-ink-400">Ordered · 30d</div>
                    <div className={clsx("font-display text-lg font-semibold tabular-nums", r.ordersLast30d ? "text-warn" : "text-ink-100")}>{fmtNum(r.ordersLast30d)}</div>
                  </div>
                  <div className="rounded-lg bg-white/[0.03] px-3 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-ink-400">Last ordered</div>
                    <div className="mt-1 text-sm font-medium text-ink-100">{r.lastOrderedAt ? fmtAgo(r.lastOrderedAt, now) : "Never"}</div>
                  </div>
                </div>
                {r.note && <div className="mt-3 flex items-start gap-2 text-xs text-ink-300"><Info size={13} className="mt-0.5 shrink-0 text-info" />{r.note}</div>}
                <div className="mt-auto pt-4">
                  <button className="btn-primary w-full" onClick={() => setEditing({ guid: r.toastItemGuid, recipeId: null, step: "pick" })}>
                    <Link2 size={15} /> Assign recipe
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_360px] [&>*]:min-w-0">
        {/* All mappings */}
        <Card pad={false}>
          <div className="card-pad pb-4">
            <CardHeader title="All mappings" sub={mappings.data ? `${fmtNum(shown.length)} of ${fmtNum(rows.length)} Toast items` : "Loading…"} icon={<Link2 size={16} />} domain="mappings" />
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="relative md:w-80">
                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
                <input className="input pl-9" placeholder="Search Toast item, recipe or GUID…" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
              <div className="overflow-x-auto">
                <Segmented size="sm" value={filter} onChange={setFilter} options={[
                  { value: "all", label: "All" },
                  { value: "active", label: "Active" },
                  { value: "unmapped", label: "Unmapped" },
                  { value: "pending", label: "Pending" },
                  { value: "disabled", label: "Disabled" },
                ]} />
              </div>
            </div>
          </div>
          <div className="overflow-x-auto">
            {loading && <div className="space-y-2 px-5 pb-5">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>}
            {mappings.data && shown.length === 0 && <Empty icon={<Search size={20} />} title="No mappings match" sub="Try another search or status filter." />}
            {shown.length > 0 && (
              <table className="table min-w-[980px]">
                <thead>
                  <tr><th>Toast item</th><th className="w-8" /><th>Makr Shakr recipe</th><th>Status</th><th className="text-right">Orders · 30d</th><th>Last ordered</th><th>Updated</th><th className="text-right">Actions</th></tr>
                </thead>
                <tbody>
                  {pager.slice.map((r) => (
                    <tr key={r.toastItemGuid} className={clsx(r.status === "disabled" && "opacity-60")}>
                      <td>
                        <div className="font-medium text-ink-100">{r.toastName}</div>
                        <div className="font-mono text-[11px] text-ink-400" title={r.toastItemGuid}>{shortGuid(r.toastItemGuid)}</div>
                      </td>
                      <td><ArrowRight size={15} className={r.recipeId ? "text-gold-300" : "text-ink-500"} /></td>
                      <td>
                        {r.recipeId ? (
                          <>
                            <div className="font-medium text-ink-100">{r.recipeName}</div>
                            <div className="font-mono text-[11px] text-ink-400" title={r.recipeId}>{shortGuid(r.recipeId)}</div>
                          </>
                        ) : <span className="text-xs italic text-warn">No recipe — held, never sent</span>}
                      </td>
                      <td><Pill tone={MAPPING_META[r.status].tone} dot>{MAPPING_META[r.status].label}</Pill></td>
                      <td className={clsx("text-right tabular-nums", needsMapping(r) && r.ordersLast30d ? "font-semibold text-warn" : "text-ink-100")}>{fmtNum(r.ordersLast30d)}</td>
                      <td className="whitespace-nowrap text-xs text-ink-300">{r.lastOrderedAt ? fmtAgo(r.lastOrderedAt, now) : "Never"}</td>
                      <td className="whitespace-nowrap text-xs">
                        <div className="text-ink-200">{r.updatedBy}</div>
                        <div className="text-ink-400">{fmtDateTime(r.updatedAt)}</div>
                      </td>
                      <td>
                        <div className="flex justify-end gap-1.5">
                          {needsMapping(r) ? (
                            <button className="btn-primary btn-sm" onClick={() => setEditing({ guid: r.toastItemGuid, recipeId: null, step: "pick" })}><Link2 size={13} /> Assign</button>
                          ) : (
                            <button className="btn-ghost btn-sm" onClick={() => setEditing({ guid: r.toastItemGuid, recipeId: r.recipeId, step: "pick" })}><Pencil size={13} /> Edit</button>
                          )}
                          {r.status === "disabled" ? (
                            <button className="btn-ghost btn-sm" onClick={() => enable(r)}><Power size={13} /> Enable</button>
                          ) : r.status === "active" ? (
                            <button className="btn-danger btn-sm" onClick={() => { setActionError(null); setDisabling(r); }}><CircleSlash size={13} /> Disable</button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <Pagination {...pager} noun="items" />
        </Card>

        {/* Audit trail */}
        <Card>
          <CardHeader title="Audit trail" sub="Mapping changes and deploys" icon={<History size={16} />} domain="audit" />
          {audit.error && <ErrorNote error={audit.error} onRetry={audit.reload} />}
          {!audit.data && !audit.error && <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14" />)}</div>}
          {audit.data && trail.length === 0 && <Empty icon={<History size={20} />} title="No mapping changes yet" />}
          {trail.length > 0 && (
            <ol className="relative max-h-[640px] space-y-4 overflow-y-auto pl-1">
              {trail.map((a, i) => <TrailItem key={a.id} a={a} now={now} last={i === trail.length - 1} />)}
            </ol>
          )}
        </Card>
      </div>

      {editing && editRow && (
        <AssignDrawer key={`${editing.guid}:${editing.step}`} row={editRow} recipes={recipes.data} recipesLoading={recipes.loading} recipesError={recipes.error}
          onRetryRecipes={recipes.reload} mappings={rows} initialRecipeId={editing.recipeId} initialStep={editing.step}
          onClose={() => setEditing(null)}
          onSaved={() => { const name = editRow.toastName; setEditing(null); afterChange(`${name} mapping saved — applies to the next Toast order.`); }} />
      )}

      <Modal open={!!disabling} onClose={() => !disableBusy && setDisabling(null)} title="Disable this mapping?"
        footer={<>
          <button className="btn-ghost" onClick={() => setDisabling(null)} disabled={disableBusy}>Cancel</button>
          <button className="btn-danger" onClick={() => disabling && disable(disabling)} disabled={disableBusy}><CircleSlash size={15} /> {disableBusy ? "Disabling…" : "Disable mapping"}</button>
        </>}>
        {disabling && (
          <div className="space-y-3 text-sm text-ink-200">
            <div className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
              <ShoppingBag size={16} className="text-ink-300" />
              <span className="font-medium text-ink-100">{disabling.toastName}</span>
              <ArrowRight size={14} className="text-ink-400" />
              <Bot size={16} className="text-ink-300" />
              <span className="truncate text-ink-100">{disabling.recipeName}</span>
            </div>
            <p>New Toast orders for <span className="font-semibold text-white">{disabling.toastName}</span> will be held and <span className="font-semibold text-white">not sent to the robot</span>. Staff will need to make it by hand. You can re-enable it any time.</p>
            {actionError && <ErrorNote error={actionError} />}
          </div>
        )}
      </Modal>
    </div>
  );
}

function TrailItem({ a, now, last }: { a: AuditEvent; now: number; last: boolean }) {
  const Icon = AUDIT_ICON[a.action] ?? Clock;
  const tone = a.action === "deploy" ? "text-violet bg-violet/10 ring-violet/25"
    : a.action === "mapping.unmapped" ? "text-warn bg-warn/10 ring-warn/25"
    : "text-gold-300 bg-gold-400/10 ring-gold-400/25";
  return (
    <li className="relative flex gap-3">
      {!last && <span className="absolute left-[15px] top-8 h-[calc(100%-8px)] w-px bg-white/[0.07]" />}
      <span className={clsx("relative grid h-8 w-8 shrink-0 place-items-center rounded-full ring-1", tone)}><Icon size={14} /></span>
      <div className="min-w-0 flex-1 pb-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate text-sm font-medium text-ink-100">{a.target}</span>
          <span className="shrink-0 text-[11px] text-ink-400" title={fmtDateTime(a.at)}>{fmtAgo(a.at, now)}</span>
        </div>
        <div className="text-xs text-ink-300">{a.detail}</div>
        <div className="mt-1 flex items-center gap-2 text-[11px] text-ink-400">
          <span className="font-mono">{a.action}</span>·<span>{a.actor}</span>·<span>{fmtDateTime(a.at)}</span>
        </div>
      </div>
    </li>
  );
}
