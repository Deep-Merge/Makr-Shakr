import { Link } from "react-router-dom";
import clsx from "clsx";
import type { Drink, MakrDrinkStatus, QueueDrink } from "../../data/types";
import { fmtAgo } from "../../lib/format";
import { DrinkThumb, Skeleton } from "../../components/ui";
import { MAKR_META, Pill } from "../../components/status";

const LANES: { status: MakrDrinkStatus; title: string; sub: string; accent: string }[] = [
  { status: "open", title: "Queued", sub: "Accepted, waiting", accent: "bg-info" },
  { status: "producing", title: "Mixing", sub: "Robot arms at work", accent: "bg-gold-400" },
  { status: "delivering", title: "Delivering", sub: "On the way to a bay", accent: "bg-gold-400" },
  { status: "ready", title: "Ready", sub: "Waiting at pickup", accent: "bg-violet" },
];

export function QueueBoard({ queue, catalog, now }: { queue: QueueDrink[] | undefined; catalog: Drink[] | undefined; now: number }) {
  const byId = new Map((catalog ?? []).map((d) => [d.id, d]));
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      {LANES.map((lane) => {
        const items = (queue ?? []).filter((q) => q.status === lane.status);
        return (
          <div key={lane.status} className="flex min-h-[180px] flex-col rounded-xl border border-white/[0.05] bg-white/[0.015]">
            <div className="flex items-center justify-between gap-2 border-b border-white/[0.05] px-3 py-2.5">
              <div className="flex items-center gap-2">
                <span className={clsx("h-2 w-2 rounded-full", lane.accent)} />
                <div>
                  <div className="text-sm font-semibold text-ink-100">{lane.title}</div>
                  <div className="text-[11px] text-ink-400">{lane.sub}</div>
                </div>
              </div>
              <span className="rounded-md bg-white/[0.06] px-2 py-0.5 font-display text-sm font-semibold tabular-nums text-white">{queue ? items.length : "–"}</span>
            </div>
            <div className="max-h-[360px] flex-1 space-y-2 overflow-y-auto p-2">
              {!queue && Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-14" />)}
              {queue && items.length === 0 && <div className="grid h-full min-h-[100px] place-items-center text-xs text-ink-400">Nothing here</div>}
              {items.map((q) => {
                const d = byId.get(q.drinkId);
                return (
                  <Link key={q.makrDrinkId || q.requestId} to={`/orders?focus=${q.requestId}`}
                    className="flex items-center gap-3 rounded-lg border border-white/[0.05] bg-ink-900/60 p-2 transition hover:border-gold-400/30 hover:bg-white/[0.04]">
                    {d ? <DrinkThumb src={d.image} alt={q.name} size={40} /> : <div className="h-10 w-10 shrink-0 rounded-xl bg-white/[0.04] ring-1 ring-white/10" />}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-ink-100">{q.name}</div>
                      <div className="truncate font-mono text-[11px] text-ink-400">{q.orderName.split(" · ").slice(1).join(" · ")}</div>
                    </div>
                    <div className="shrink-0 text-right">
                      {q.status === "ready" && q.deliveryPosition
                        ? <Pill tone={MAKR_META.ready.tone}>Bay {q.deliveryPosition}</Pill>
                        : q.priority && <Pill tone="gold">Priority</Pill>}
                      <div className="mt-0.5 text-[11px] tabular-nums text-ink-400">{fmtAgo(q.updatedAt, now)}</div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
