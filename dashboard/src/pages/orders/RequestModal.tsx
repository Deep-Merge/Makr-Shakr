import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import clsx from "clsx";
import { AlertTriangle, Ban, Check, ChevronLeft, ChevronRight, CircleCheck, ExternalLink, GlassWater, RotateCcw, Timer, X } from "lucide-react";
import { api } from "../../data/api";
import type { Drink, RequestStatus, RobotRequest } from "../../data/types";
import { orderToDeliverySec } from "../../lib/analytics";
import { fmtAgo, fmtBdLong, fmtDuration, fmtMoney, fmtTime, fmtTimeSec } from "../../lib/format";
import { usePresence } from "../../lib/motion";
import { decodeImage, usePhotoCrossfade } from "../../lib/photo";
import { scroller } from "../../lib/scroll";
import { DrinkThumb, Modal, Segmented } from "../../components/ui";
import { Pill, REQUEST_META, RequestStatusPill } from "../../components/status";

const DOT_BG: Record<string, string> = {
  ok: "bg-ok", warn: "bg-warn", bad: "bg-bad", info: "bg-info", muted: "bg-ink-400", gold: "bg-gold-400", violet: "bg-violet",
};
export const statusDot = (s: RequestStatus) => DOT_BG[REQUEST_META[s].tone];

type ActionKind = "retry" | "markSent" | "cancel";
type Tab = "timeline" | "details";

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

// Journey: Toast → robot queue → mixing → pickup → delivered.
const STAGES = ["Ordered", "Queued", "Mixing", "Ready", "Delivered"] as const;
const STAGE_OF: Partial<Record<RequestStatus, number>> = {
  RECEIVED: 0, DISPATCHING: 0, SENT: 1, PRODUCING: 2, DELIVERING: 2, READY: 3, DELIVERED: 4,
};
const STOPPED: RequestStatus[] = ["FAILED", "UNCERTAIN", "UNMAPPED", "CANCELLED", "SKIPPED"];

interface Props {
  request: RobotRequest | null; // null = closed
  drink?: Drink;
  now: number;
  position?: { index: number; total: number };
  preload?: string[];
  onPrev?: () => void;
  onNext?: () => void;
  onClose: () => void;
  onChanged: () => void;
}

/** Premium order detail: centred two-panel modal with photo, journey, actions and prev/next. */
export function RequestModal(props: Props) {
  const open = !!props.request;
  const [mounted, phase] = usePresence(open, 170);
  const last = useRef<Props>(props);
  if (props.request) last.current = props;
  const p = props.request ? props : last.current;
  if (!mounted || !p.request) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center p-0 sm:p-6">
      <div className={clsx("absolute inset-0 bg-[#030406]/80", phase === "in" ? "overlay-in" : "overlay-out")} onClick={props.onClose} />
      <ModalBody {...p} request={p.request} phase={phase} open={open} />
    </div>,
    document.body,
  );
}

function ModalBody({ request: r, drink, now, position, preload, onPrev, onNext, onClose, onChanged, phase, open }:
  Props & { request: RobotRequest; phase: "in" | "out"; open: boolean }) {
  const [tab, setTab] = useState<Tab>("timeline");
  const [action, setAction] = useState<ActionKind | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const photos = usePhotoCrossfade(drink?.image ?? "");

  useEffect(() => { contentRef.current?.scrollTo({ top: 0 }); setAction(null); setErr(null); }, [r.id]);
  useEffect(() => { preload?.forEach((s) => s && decodeImage(s)); }, [preload?.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keys: Esc closes, ←/→ step through the list. Paused while a confirm dialog is up
  // (that dialog handles its own Escape in the capture phase).
  useEffect(() => {
    if (!open) return;
    scroller.lock();
    const onKey = (e: KeyboardEvent) => {
      if (action) return;
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") onPrev?.();
      else if (e.key === "ArrowRight") onNext?.();
    };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); scroller.unlock(); };
  }, [open, action, onClose, onPrev, onNext]);

  async function run() {
    if (!action) return;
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

  const name = drink?.displayName ?? r.toastItemName;
  const total = orderToDeliverySec(r);
  const ref = r.orderName.split(" · ").slice(1).join(" · ");
  const reached = r.events.reduce((m, e) => Math.max(m, STAGE_OF[e.status] ?? -1), STAGE_OF[r.status] ?? 0);
  const stopped = STOPPED.includes(r.status);
  const done = r.status === "DELIVERED";
  const lastEvent = r.events[r.events.length - 1];

  return (
    <>
      <div role="dialog" aria-modal="true" aria-label={`${name} — request ${r.id}`}
        className={clsx(
          "relative flex h-full w-full flex-col overflow-hidden bg-ink-900 shadow-[0_50px_120px_-30px_rgba(0,0,0,.95)] sm:h-auto sm:max-h-[min(860px,92vh)] lg:h-[min(740px,90vh)] sm:max-w-[1040px] sm:rounded-[28px] sm:border sm:border-white/[0.07] lg:flex-row",
          phase === "in" ? "modal-in" : "modal-out", "will-change-transform",
        )}>
        {/* ── Photo panel ─────────────────────────────── */}
        <div className="relative h-[230px] shrink-0 overflow-hidden bg-ink-850 sm:h-[280px] lg:h-auto lg:w-[40%]">
          {photos.layers.map((l, i) => l.src ? (
            <img key={l.key} src={l.src} alt={i === photos.layers.length - 1 ? name : ""} decoding="async" draggable={false}
              onAnimationEnd={photos.settle}
              className={clsx("absolute inset-0 h-full w-full object-cover", l.fade && "photo-in")} />
          ) : (
            <div key={l.key} onAnimationEnd={photos.settle}
              className={clsx("absolute inset-0 grid place-items-center bg-[radial-gradient(ellipse_at_30%_20%,rgba(216,178,106,0.14),transparent_60%),linear-gradient(160deg,#14161c,#0a0b0f)]", l.fade && "photo-in")}>
              <div className="flex flex-col items-center gap-3 text-ink-400">
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white/[0.04] ring-1 ring-white/10"><GlassWater size={24} /></span>
                <span className="text-xs">No robot recipe linked</span>
              </div>
            </div>
          ))}
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-black/30" />
          <div className="absolute inset-0 hidden bg-gradient-to-r from-transparent via-transparent to-ink-900/60 lg:block" />
          <div key={r.id} className="swap-in absolute left-5 top-5 flex flex-wrap gap-2">
            <RequestStatusPill status={r.status} />
            {r.unitIndex > 1 && <span className="chip bg-black/45 text-ink-100 backdrop-blur-md">Unit {r.unitIndex}</span>}
          </div>
          <div className="absolute inset-x-5 bottom-5 flex items-end justify-between gap-4">
            <div key={r.id} className="swap-in text-xs leading-relaxed text-ink-200">
              <div className="label !text-ink-300">Table · Server</div>
              <div className="mt-0.5 text-sm text-white">{r.table} · {r.server}</div>
            </div>
            {position && position.total > 1 && (
              <div className="flex items-center gap-1.5">
                <button onClick={onPrev} aria-label="Previous order" className="grid h-9 w-9 place-items-center rounded-full bg-black/45 text-white ring-1 ring-white/15 backdrop-blur-md hover:bg-black/65"><ChevronLeft size={17} /></button>
                <span className="min-w-[52px] text-center text-[11px] tabular-nums text-ink-200">{position.index + 1} / {position.total}</span>
                <button onClick={onNext} aria-label="Next order" className="grid h-9 w-9 place-items-center rounded-full bg-black/45 text-white ring-1 ring-white/15 backdrop-blur-md hover:bg-black/65"><ChevronRight size={17} /></button>
              </div>
            )}
          </div>
        </div>

        {/* ── Content panel ───────────────────────────── */}
        <div ref={contentRef} className="relative min-h-0 flex-1 overflow-y-auto">
          <button onClick={onClose} aria-label="Close"
            className="absolute right-5 top-5 z-10 grid h-9 w-9 place-items-center rounded-full bg-white/[0.04] text-ink-200 ring-1 ring-white/10 hover:bg-white/[0.09] hover:text-white">
            <X size={16} />
          </button>

          <div className="px-7 pb-7 pt-7 sm:px-9 sm:pt-9">
            <div key={r.id} className="swap-in">
              {/* Title */}
              <div className="pr-12">
                <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-ink-400">
                  Check #{r.toastCheckNumber} <span className="text-ink-600">·</span> {fmtTime(r.receivedAt)}
                  {ref && <><span className="text-ink-600">·</span> <span className="normal-case tracking-normal">{ref}</span></>}
                </div>
                <h2 className="mt-3 font-serif text-[38px] font-semibold leading-[1.04] tracking-[-0.01em] text-white">{name}</h2>
                <p className="mt-2 text-sm text-ink-300">{REQUEST_META[r.status].hint}
                  {!stopped && !done && lastEvent && <span className="text-ink-400"> · {fmtAgo(lastEvent.at, now)}</span>}
                </p>
              </div>

              {/* Journey */}
              <div className="mt-7">
                <div className="relative flex items-start justify-between">
                  <div className="absolute left-[14px] right-[14px] top-[13px] h-[2px] rounded-full bg-white/[0.07]" />
                  <div className="absolute left-[14px] top-[13px] h-[2px] rounded-full bg-gradient-to-r from-gold-500 to-gold-300 transition-[width] duration-500 ease-lux"
                    style={{ width: `calc((100% - 28px) * ${Math.max(0, reached) / (STAGES.length - 1)})` }} />
                  {STAGES.map((s, i) => {
                    const isDone = i <= reached && (i < reached || done || stopped);
                    const isCur = i === reached && !done && !stopped;
                    const isBreak = stopped && i === reached + 1;
                    return (
                      <div key={s} className="relative z-[1] flex w-14 flex-col items-center gap-2 first:items-start last:items-end">
                        <span className={clsx(
                          "grid h-7 w-7 place-items-center rounded-full ring-4 ring-ink-900 transition-colors duration-300",
                          isDone && (done ? "bg-ok text-ink-950" : "bg-gold-400 text-ink-950"),
                          isCur && "bg-gold-400/20 text-gold-200 ring-gold-400/25",
                          isBreak && "bg-bad/20 text-bad",
                          !isDone && !isCur && !isBreak && "bg-ink-800 text-ink-500",
                        )}>
                          {isDone ? <Check size={14} strokeWidth={3} /> : isBreak ? <X size={13} strokeWidth={3} /> :
                            <span className={clsx("h-2 w-2 rounded-full", isCur ? "animate-pulse bg-gold-300" : "bg-ink-600")} />}
                        </span>
                        <span className={clsx("text-[11px] font-medium", isDone || isCur ? "text-ink-100" : isBreak ? "text-bad" : "text-ink-500")}>{s}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Key figures */}
              <div className="mt-7 grid grid-cols-3 divide-x divide-white/[0.06] rounded-2xl border border-white/[0.06] bg-white/[0.02]">
                {[
                  { l: "Order → delivery", v: total !== null ? fmtDuration(total) : "—", icon: <Timer size={12} /> },
                  { l: "Price", v: fmtMoney(r.price, true) },
                  { l: "Attempts", v: String(r.attempts), warn: r.attempts > 1 },
                ].map((s) => (
                  <div key={s.l} className="px-4 py-4">
                    <div className="label flex items-center gap-1">{s.icon}{s.l}</div>
                    <div className={clsx("mt-1.5 font-display text-2xl font-semibold tabular-nums", s.warn ? "text-warn" : "text-white")}>{s.v}</div>
                  </div>
                ))}
              </div>

              {r.error && (
                <div className="mt-5 flex items-start gap-3 rounded-2xl border border-bad/25 bg-bad/[0.07] px-4 py-3 text-sm text-bad">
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
            </div>

            {/* Tabs */}
            <div className="mt-7">
              <Segmented size="sm" value={tab} onChange={setTab} options={[
                { value: "timeline", label: "Timeline" },
                { value: "details", label: "Details" },
              ]} />
            </div>

            <div key={`${tab}-${r.id}`} className="swap-in mt-5">
              {tab === "timeline" && (
                <ol className="relative">
                  {r.events.map((e, i) => {
                    const prev = r.events[i - 1];
                    const isLast = i === r.events.length - 1;
                    const gap = prev ? (Date.parse(e.at) - Date.parse(prev.at)) / 1000 : null;
                    return (
                      <li key={i} className="relative flex gap-3.5 pb-5 last:pb-0">
                        {!isLast && <span className="absolute left-[5px] top-4 h-full w-px bg-white/[0.08]" />}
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
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}

              {tab === "details" && (
                <dl className="divide-y divide-white/[0.05] rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4">
                  {[
                    { k: "Request", v: `#${r.id}` },
                    { k: "Toast item", v: r.toastItemName },
                    { k: "Toast order GUID", v: r.toastOrderGuid, mono: true },
                    { k: "Selection GUID", v: r.selectionGuid, mono: true },
                    { k: "Unit", v: `${r.unitIndex} of this Toast selection` },
                    { k: "Makr Shakr drink id", v: r.makrDrinkId ?? "—", mono: true },
                    { k: "Recipe id", v: r.recipeId ?? "—", mono: true },
                    { k: "Order name", v: r.orderName, mono: true },
                    { k: "Business date", v: fmtBdLong(r.businessDate) },
                  ].map((x) => (
                    <div key={x.k} className="flex items-center justify-between gap-4 py-3 text-sm">
                      <dt className="shrink-0 text-ink-400">{x.k}</dt>
                      <dd className={clsx("min-w-0 truncate text-right text-ink-100", x.mono && "font-mono text-xs")} title={x.v}>{x.v}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          </div>
        </div>
      </div>

      <Modal open={!!action && open} onClose={() => !busy && setAction(null)} title={action ? ACTIONS[action].title : ""}
        footer={action && (
          <>
            <button className="btn-ghost" onClick={() => setAction(null)} disabled={busy}>Go back</button>
            <button className={ACTIONS[action].danger ? "btn-danger" : "btn-primary"} onClick={run} disabled={busy}>
              {busy ? "Working…" : ACTIONS[action].confirm}
            </button>
          </>
        )}>
        {action && (
          <div className="space-y-3 text-sm text-ink-200">
            <div className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
              {drink && <DrinkThumb src={drink.image} alt={drink.displayName} size={40} />}
              <div className="min-w-0">
                <div className="truncate font-medium text-ink-100">{name}</div>
                <div className="truncate text-xs text-ink-300">Check #{r.toastCheckNumber} · {r.table} · {r.server}</div>
              </div>
            </div>
            {ACTIONS[action].body(r).map((t, i) => <p key={i}>{t}</p>)}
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
    <div className={clsx("mt-5 rounded-2xl border p-4", cls)}>
      <div className="mb-3 flex items-center gap-2"><Pill tone={tone}>Action available</Pill></div>
      <p className="mb-3 text-sm text-ink-200">{text}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
