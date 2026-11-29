import { useState } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import { AlertTriangle, Ban, CircleCheck, ExternalLink, RotateCcw, Timer } from "lucide-react";
import { api } from "../../data/api";
import type { Drink, RequestStatus, RobotRequest } from "../../data/types";
import { orderToDeliverySec } from "../../lib/analytics";
import { fmtAgo, fmtBdLong, fmtDuration, fmtMoney, fmtTimeSec } from "../../lib/format";
import { Drawer, DrinkThumb, KeyValue, Modal } from "../../components/ui";
import { Pill, REQUEST_META, RequestStatusPill } from "../../components/status";

const DOT_BG: Record<string, string> = {
  ok: "bg-ok", warn: "bg-warn", bad: "bg-bad", info: "bg-info", muted: "bg-ink-400", gold: "bg-gold-400", violet: "bg-violet",
};
export const statusDot = (s: RequestStatus) => DOT_BG[REQUEST_META[s].tone];

type ActionKind = "retry" | "markSent" | "cancel";

const ACTIONS: Record<ActionKind, { title: string; confirm: string; danger?: boolean; body: (r: RobotRequest) => string[] }> = {
  retry: {
    title: "Retry this drink?",
    confirm: "Send to robot again",
    body: (r) => r.status === "UNCERTAIN"
      ? [
          "Makr Shakr never answered for this drink, so we can't tell whether it was accepted.",
          "Only retry after checking the robot's queue and delivered list on the Makr Shakr screen and confirming this drink is NOT there — otherwise the guest gets a double pour.",
        ]
      : [
          "Makr Shakr rejected this drink, so it was never queued on the robot. Retrying sends it again as a new attempt.",
          "Check the error below first — if the robot is paused or the recipe is missing, the retry will fail the same way.",
        ],
  },
  markSent: {
    title: "Mark as delivered?",
    confirm: "Yes, it's in the robot",
    body: () => [
      "Use this when you found this drink in the Makr Shakr queue or delivered list — the robot did receive it even though the reply timed out.",
      "The request will be marked delivered and will NOT be sent again, so there is no double pour.",
    ],
  },
  cancel: {
    title: "Cancel this drink?",
    confirm: "Cancel drink",
    danger: true,
    body: () => [
      "This removes the drink from the Makr Shakr queue (DELETE /drink). It only works while the drink is still queued — once the robot starts mixing it can't be cancelled.",
      "The Toast check is not changed. Void or comp the item in Toast separately if the guest shouldn't be charged.",
    ],
  },
};

export function RequestDrawer({ request: r, drink, now, onClose, onChanged }: {
  request: RobotRequest | null; drink?: Drink; now: number; onClose: () => void; onChanged: () => void;
}) {
  const [action, setAction] = useState<ActionKind | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function run() {
    if (!r || !action) return;
    setBusy(true); setErr(null);
    try {
      const fn = action === "retry" ? api.retryRequest : action === "markSent" ? api.markSent : api.cancelRequest;
      const ok = await fn(r.id);
      if (!ok) throw new Error("The integration service refused the action. Nothing was changed.");
      setAction(null);
      onChanged();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const total = r ? orderToDeliverySec(r) : null;
  const ref = r ? r.orderName.split(" · ").slice(1).join(" · ") : "";

  return (
    <>
      <Drawer open={!!r} onClose={onClose} title={r ? (drink?.displayName ?? r.toastItemName) : ""}
        sub={r && <>Request #{r.id} · Check #{r.toastCheckNumber} · {ref}</>}>
        {r && (
          <div className="space-y-6">
            {/* Hero */}
            <div className="relative overflow-hidden rounded-2xl border border-white/[0.06]">
              {drink ? (
                <img src={drink.image} alt={drink.displayName} className="h-48 w-full object-cover" />
              ) : (
                <div className="grid h-32 place-items-center bg-white/[0.03] text-sm text-ink-300">No robot recipe linked</div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/30 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4">
                <div className="min-w-0">
                  <div className="truncate font-display text-xl font-semibold text-white">{drink?.displayName ?? r.toastItemName}</div>
                  <div className="truncate text-xs text-ink-300">{drink ? `${drink.category} · ${drink.glass}` : r.toastItemName}</div>
                </div>
                <RequestStatusPill status={r.status} />
              </div>
            </div>

            <p className="-mt-3 text-xs text-ink-300">{REQUEST_META[r.status].hint}</p>

            {r.error && (
              <div className="flex items-start gap-3 rounded-xl border border-bad/25 bg-bad/[0.07] px-4 py-3 text-sm text-bad">
                <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                <div className="min-w-0"><div className="font-medium">Error from the integration</div><div className="mt-0.5 break-words text-xs text-bad/90">{r.error}</div></div>
              </div>
            )}

            {/* Actions */}
            {r.status === "FAILED" && (
              <ActionBox tone="bad" text="Makr Shakr rejected this drink — it was never queued. Safe to retry once the cause is fixed.">
                <button className="btn-primary btn-sm" onClick={() => setAction("retry")}><RotateCcw size={14} /> Retry</button>
              </ActionBox>
            )}
            {r.status === "UNCERTAIN" && (
              <ActionBox tone="bad" text="The robot didn't answer in time. Check the Makr Shakr queue first — then pick the matching option so the guest never gets a double pour.">
                <button className="btn-primary btn-sm" onClick={() => setAction("markSent")}><CircleCheck size={14} /> Found in robot queue — mark delivered</button>
                <button className="btn-ghost btn-sm" onClick={() => setAction("retry")}><RotateCcw size={14} /> Not in queue — retry</button>
              </ActionBox>
            )}
            {r.status === "SENT" && (
              <ActionBox tone="info" text="Queued on the robot, not yet mixing. It can still be cancelled — once production starts it can't.">
                <button className="btn-danger btn-sm" onClick={() => setAction("cancel")}><Ban size={14} /> Cancel drink</button>
              </ActionBox>
            )}
            {r.status === "UNMAPPED" && (
              <ActionBox tone="warn" text="This Toast item has no robot recipe, so it was not sent. Map it to a Makr Shakr recipe so future orders reach the robot — this order must be made by hand.">
                <Link to="/mappings" className="btn-primary btn-sm"><ExternalLink size={14} /> Open drink mappings</Link>
              </ActionBox>
            )}

            {/* Timeline */}
            <section>
              <div className="mb-3 flex items-center justify-between">
                <div className="label">Timeline</div>
                {total !== null && <span className="flex items-center gap-1 text-xs text-ink-300"><Timer size={13} /> order → delivery {fmtDuration(total)}</span>}
              </div>
              <ol className="relative">
                {r.events.map((e, i) => {
                  const prev = r.events[i - 1];
                  const last = i === r.events.length - 1;
                  const gap = prev ? (Date.parse(e.at) - Date.parse(prev.at)) / 1000 : null;
                  return (
                    <li key={i} className="relative flex gap-3 pb-4 last:pb-0">
                      {!last && <span className="absolute left-[5px] top-4 h-full w-px bg-white/[0.08]" />}
                      <span className={clsx("relative mt-1 h-[11px] w-[11px] shrink-0 rounded-full ring-4 ring-ink-900", statusDot(e.status))} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
                          <span className="text-sm font-medium text-ink-100">{REQUEST_META[e.status].label}</span>
                          <span className="text-xs tabular-nums text-ink-300">
                            {gap !== null && <span className="mr-2 text-ink-400">+{fmtDuration(gap)}</span>}
                            {fmtTimeSec(e.at)}
                          </span>
                        </div>
                        {e.note && <div className="mt-0.5 break-words text-xs text-ink-300">{e.note}</div>}
                        {last && !["DELIVERED", "CANCELLED", "FAILED", "UNCERTAIN", "UNMAPPED", "SKIPPED"].includes(e.status) && (
                          <div className="mt-0.5 text-[11px] text-ink-400">{fmtAgo(e.at, now)}</div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>

            {/* Facts */}
            <section>
              <div className="label mb-1">Details</div>
              <div className="divide-y divide-white/[0.05]">
                <KeyValue k="Toast order GUID" v={<span className="break-all">{r.toastOrderGuid}</span>} mono />
                <KeyValue k="Selection GUID" v={<span className="break-all">{r.selectionGuid}</span>} mono />
                <KeyValue k="Unit" v={`${r.unitIndex} of this Toast selection`} />
                <KeyValue k="Makr Shakr drink id" v={r.makrDrinkId ?? "—"} mono />
                <KeyValue k="Recipe id" v={r.recipeId ?? "—"} mono />
                <KeyValue k="Order name" v={<span className="break-words">{r.orderName}</span>} mono />
                <KeyValue k="Price" v={fmtMoney(r.price, true)} />
                <KeyValue k="Server" v={r.server} />
                <KeyValue k="Table" v={r.table} />
                <KeyValue k="Attempts" v={r.attempts} />
                <KeyValue k="Business date" v={fmtBdLong(r.businessDate)} />
              </div>
            </section>
          </div>
        )}
      </Drawer>

      <Modal open={!!action && !!r} onClose={() => !busy && setAction(null)} title={action ? ACTIONS[action].title : ""}
        footer={action && (
          <>
            <button className="btn-ghost" onClick={() => setAction(null)} disabled={busy}>Go back</button>
            <button className={ACTIONS[action].danger ? "btn-danger" : "btn-primary"} onClick={run} disabled={busy}>
              {busy ? "Working…" : ACTIONS[action].confirm}
            </button>
          </>
        )}>
        {action && r && (
          <div className="space-y-3 text-sm text-ink-200">
            <div className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
              {drink && <DrinkThumb src={drink.image} alt={drink.displayName} size={40} />}
              <div className="min-w-0">
                <div className="truncate font-medium text-ink-100">{drink?.displayName ?? r.toastItemName}</div>
                <div className="truncate text-xs text-ink-300">Check #{r.toastCheckNumber} · {r.table} · {r.server}</div>
              </div>
            </div>
            {ACTIONS[action].body(r).map((p, i) => <p key={i}>{p}</p>)}
            {err && <div className="rounded-xl border border-bad/25 bg-bad/[0.07] px-3 py-2 text-xs text-bad">{err}</div>}
          </div>
        )}
      </Modal>
    </>
  );
}

function ActionBox({ tone, text, children }: { tone: "bad" | "warn" | "info"; text: string; children: React.ReactNode }) {
  const cls = { bad: "border-bad/20 bg-bad/[0.05]", warn: "border-warn/20 bg-warn/[0.05]", info: "border-info/20 bg-info/[0.05]" }[tone];
  return (
    <div className={clsx("rounded-xl border p-4", cls)}>
      <div className="mb-3 flex items-center gap-2">
        <Pill tone={tone}>Action available</Pill>
      </div>
      <p className="mb-3 text-sm text-ink-200">{text}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
