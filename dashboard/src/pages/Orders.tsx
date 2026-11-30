import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import clsx from "clsx";
import { ChevronLeft, ChevronRight, Download, ListOrdered, RefreshCw, Search, X } from "lucide-react";
import { api } from "../data/api";
import type { Drink, RequestStatus, RobotRequest } from "../data/types";
import { useApi, useNow } from "../lib/hooks";
import { addDays, businessDateOf, businessDayRange } from "../lib/time";
import { downloadFile, orderToDeliverySec, toCsv } from "../lib/analytics";
import { fmtAgo, fmtBdLong, fmtDuration, fmtTime, shortGuid } from "../lib/format";
import { Card, CardHeader, DrinkThumb, Empty, ErrorNote, PageHeader, Skeleton } from "../components/ui";
import { RequestStatusPill } from "../components/status";
import { RequestModal } from "./orders/RequestModal";
import { DatePicker, Pagination, Select, usePagination } from "../components/controls";

type Bucket = "all" | "progress" | "delivered" | "attention" | "cancelled";

const BUCKETS: { key: Bucket; label: string; statuses: RequestStatus[] | null; tone: string }[] = [
  { key: "all", label: "All", statuses: null, tone: "bg-ink-300" },
  { key: "progress", label: "In progress", statuses: ["DISPATCHING", "SENT", "PRODUCING", "DELIVERING", "READY"], tone: "bg-gold-400" },
  { key: "delivered", label: "Delivered", statuses: ["DELIVERED"], tone: "bg-ok" },
  { key: "attention", label: "Needs attention", statuses: ["FAILED", "UNCERTAIN", "UNMAPPED"], tone: "bg-bad" },
  { key: "cancelled", label: "Cancelled", statuses: ["CANCELLED"], tone: "bg-ink-400" },
];

const ref = (r: RobotRequest) => r.orderName.split(" · ").slice(1).join(" · ");

export default function Orders() {
  const now = useNow(5000);
  const todayBd = businessDateOf(new Date(now));
  const [bd, setBd] = useState(todayBd);
  const isToday = bd === todayBd;
  const [bucket, setBucket] = useState<Bucket>("all");
  const [q, setQ] = useState("");
  const [drinkId, setDrinkId] = useState("");
  const [params, setParams] = useSearchParams();
  const focusId = params.get("focus") ? Number(params.get("focus")) : null;

  const [start, end] = useMemo(() => businessDayRange(bd), [bd]);
  const reqs = useApi(() => api.requests({ from: start.toISOString(), to: end.toISOString() }), [bd], { refreshMs: isToday ? 5000 : undefined });
  const catalog = useApi(() => api.catalog(), []);
  const drinks = useMemo(() => new Map((catalog.data ?? []).map((d) => [d.id, d] as [string, Drink])), [catalog.data]);

  // Deep link: ?focus=<id> from another business day → jump to that day once.
  const looked = useRef<number | null>(null);
  useEffect(() => {
    if (focusId === null || !reqs.data || looked.current === focusId) return;
    if (reqs.data.some((r) => r.id === focusId)) { looked.current = focusId; return; }
    looked.current = focusId;
    api.requests({ from: new Date(now - 30 * 86400_000).toISOString() })
      .then((rows) => { const hit = rows.find((r) => r.id === focusId); if (hit) setBd(hit.businessDate); })
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusId, reqs.data]);


  const rows = reqs.data ?? [];
  const counts = useMemo(() => {
    const c = {} as Record<Bucket, number>;
    for (const b of BUCKETS) c[b.key] = b.statuses ? rows.filter((r) => b.statuses!.includes(r.status)).length : rows.length;
    return c;
  }, [rows]);

  const filtered = useMemo(() => {
    const st = BUCKETS.find((b) => b.key === bucket)!.statuses;
    const s = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (st && !st.includes(r.status)) return false;
      if (drinkId && r.drinkId !== drinkId) return false;
      if (!s) return true;
      const name = (r.drinkId && drinks.get(r.drinkId)?.displayName) || "";
      return [name, r.toastItemName, String(r.toastCheckNumber), r.server, r.table, r.toastOrderGuid, r.makrDrinkId ?? "", r.orderName]
        .some((v) => v.toLowerCase().includes(s));
    });
  }, [rows, bucket, q, drinkId, drinks]);

  const pager = usePagination(filtered, `${bd}|${bucket}|${q}|${drinkId}`, "orders");
  const tableTop = useRef<HTMLDivElement>(null);
  const toTableTop = useCallback(() => {
    const el = tableTop.current;
    if (el && el.getBoundingClientRect().top < 72) window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - 88, behavior: "smooth" });
  }, []);
  const perDrink = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of rows) if (r.drinkId) m.set(r.drinkId, (m.get(r.drinkId) ?? 0) + 1);
    return m;
  }, [rows]);
  const drinkOptions = useMemo(() => [
    { value: "", label: "All drinks", hint: rows.length ? String(rows.length) : undefined },
    ...(catalog.data ?? []).slice().sort((a, b) => a.displayName.localeCompare(b.displayName)).map((d) => ({
      value: d.id, label: d.displayName, hint: perDrink.get(d.id) ? String(perDrink.get(d.id)) : undefined,
      icon: <DrinkThumb src={d.image} alt="" size={22} className="!rounded-md" />,
    })),
  ], [catalog.data, perDrink, rows.length]);

  const selected = focusId !== null ? rows.find((r) => r.id === focusId) ?? null : null;
  // Stable handlers (via a ref to the latest params) so memoised rows never redraw
  // when the modal opens, closes or steps.
  const paramsRef = useRef(params);
  paramsRef.current = params;
  const open = useCallback((id: number) => { const p = new URLSearchParams(paramsRef.current); p.set("focus", String(id)); setParams(p, { replace: true }); }, [setParams]);
  const close = useCallback(() => { const p = new URLSearchParams(paramsRef.current); p.delete("focus"); setParams(p, { replace: true }); }, [setParams]);

  // Prev/next walk the filtered list (wrapping); the focused row may sit outside it.
  const nav = useMemo(() => filtered.length ? filtered : rows, [filtered, rows]);
  const navIdx = selected ? nav.findIndex((r) => r.id === selected.id) : -1;
  const step = useCallback((d: number) => {
    if (navIdx < 0 || nav.length < 2) return;
    open(nav[(navIdx + d + nav.length) % nav.length].id);
  }, [navIdx, nav, open]);
  const onPrev = useCallback(() => step(-1), [step]);
  const onNext = useCallback(() => step(1), [step]);
  const preload = useMemo(() => {
    if (navIdx < 0) return undefined;
    return [-1, 1, 2].map((d) => nav[(navIdx + d + nav.length) % nav.length])
      .map((r) => (r.drinkId && drinks.get(r.drinkId)?.image) || "").filter(Boolean);
  }, [navIdx, nav, drinks]);

  function exportCsv() {
    const data = filtered.map((r) => ({
      id: r.id, received_at: r.receivedAt, time: fmtTime(r.receivedAt), business_date: r.businessDate,
      drink: (r.drinkId && drinks.get(r.drinkId)?.displayName) || r.toastItemName, toast_item: r.toastItemName,
      status: r.status, attempts: r.attempts, check_number: r.toastCheckNumber, table: r.table, server: r.server, price: r.price,
      toast_order_guid: r.toastOrderGuid, selection_guid: r.selectionGuid, unit_index: r.unitIndex,
      recipe_id: r.recipeId ?? "", makr_drink_id: r.makrDrinkId ?? "",
      dispatched_at: r.dispatchedAt ?? "", delivered_at: r.deliveredAt ?? "", order_to_delivery_sec: orderToDeliverySec(r) ?? "",
      error: r.error ?? "",
    }));
    downloadFile(`insertcoin-robot-orders-${bd}.csv`, toCsv(data));
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Live orders"
        sub={<>Every robot drink from Toast → Makr Shakr, one row per drink · <span className="text-ink-200">{fmtBdLong(bd)}</span></>}
        right={
          <>
            <div className="flex items-center gap-1 rounded-xl border border-white/[0.07] bg-ink-900/70 p-0.5">
              <button className="btn btn-sm text-ink-200 hover:text-white" onClick={() => setBd(addDays(bd, -1))} aria-label="Previous day"><ChevronLeft size={16} /></button>
              <DatePicker bare value={bd} max={todayBd} today={todayBd} onChange={setBd} ariaLabel="Business date" />
              <button className="btn btn-sm text-ink-200 hover:text-white" onClick={() => setBd(addDays(bd, 1))} disabled={isToday} aria-label="Next day"><ChevronRight size={16} /></button>
            </div>
            {!isToday && <button className="btn-ghost" onClick={() => setBd(todayBd)}>Today</button>}
            <button className="btn-ghost" onClick={exportCsv} disabled={!filtered.length}><Download size={16} /> Export CSV</button>
          </>
        }
      />

      {/* Status chips */}
      <div className="flex flex-wrap items-center gap-2">
        {BUCKETS.map((b) => (
          <button key={b.key} onClick={() => setBucket(b.key)}
            className={clsx("inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-sm font-medium transition",
              bucket === b.key ? "border-gold-400/40 bg-gold-400/10 text-white" : "border-white/[0.07] bg-white/[0.02] text-ink-200 hover:bg-white/[0.05]")}>
            <span className={clsx("h-2 w-2 rounded-full", b.tone)} />
            {b.label}
            <span className={clsx("rounded-md px-1.5 text-xs tabular-nums", bucket === b.key ? "bg-gold-400/20 text-gold-200" : "bg-white/[0.06] text-ink-300")}>
              {reqs.data ? counts[b.key] : "–"}
            </span>
          </button>
        ))}
        <div className="ml-auto flex items-center gap-1.5 text-xs text-ink-400">
          {isToday ? <><RefreshCw size={12} className={clsx(reqs.loading && "animate-spin")} /> auto-refresh 5s</> : "Past business day"}
          {reqs.updatedAt && <span>· updated {fmtAgo(new Date(reqs.updatedAt), Date.now())}</span>}
        </div>
      </div>

      <div ref={tableTop} />
      <Card pad={false}>
        <div className="card-pad pb-4">
          <CardHeader title="Robot requests" sub={reqs.data ? `${filtered.length} of ${rows.length} drinks` : "Loading…"} icon={<ListOrdered size={16} />} domain="requests" />
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
              <input className="input !pl-9 !pr-9" placeholder="Search drink, check #, server, table, Toast GUID, Makr drink id…" value={q} onChange={(e) => setQ(e.target.value)} />
              {q && <button className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-400 hover:text-ink-100" onClick={() => setQ("")} aria-label="Clear search"><X size={14} /></button>}
            </div>
            <div className="sm:w-64"><Select ariaLabel="Filter by drink" value={drinkId} onChange={setDrinkId} options={drinkOptions} menuWidth={300} align="end" /></div>
          </div>
        </div>

        {reqs.error && <div className="px-5 pb-5"><ErrorNote error={reqs.error} onRetry={reqs.reload} /></div>}
        {!reqs.data && !reqs.error && <div className="space-y-2 px-5 pb-5">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>}
        {reqs.data && filtered.length === 0 && (
          <Empty icon={<ListOrdered size={20} />}
            title={rows.length ? "No drinks match these filters" : "No robot drinks on this business day"}
            sub={rows.length ? "Try another status, drink, or search term." : isToday ? "New Toast drink orders appear here within ~30 seconds." : "Nothing was sent to the robot that day."}
            action={rows.length ? <button className="btn-ghost btn-sm" onClick={() => { setBucket("all"); setQ(""); setDrinkId(""); }}>Clear filters</button> : undefined} />
        )}
        {reqs.data && filtered.length > 0 && (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Time</th><th>Drink</th><th>Toast</th><th className="hidden lg:table-cell">Recipe</th><th>Status</th>
                  <th className="hidden text-right md:table-cell">Attempts</th><th className="text-right">Order → delivery</th>
                </tr>
              </thead>
              <tbody>
                {pager.slice.map((r) => (
                  <OrderRow key={r.id} r={r} d={r.drinkId ? drinks.get(r.drinkId) : undefined} onOpen={open} />
                ))}
              </tbody>
            </table>
            <Pagination {...pager} noun="drinks" onPageChange={toTableTop} />
          </div>
        )}
      </Card>

      <RequestModal request={selected} drink={selected?.drinkId ? drinks.get(selected.drinkId) : undefined} now={now}
        position={navIdx >= 0 ? { index: navIdx, total: nav.length } : undefined} preload={preload}
        onPrev={onPrev} onNext={onNext} onClose={close} onChanged={reqs.reload} />
    </div>
  );
}

/** Memoised: a row only redraws when its own request or drink changes. */
const OrderRow = memo(function OrderRow({ r, d, onOpen }: { r: RobotRequest; d?: Drink; onOpen: (id: number) => void }) {
  const dur = orderToDeliverySec(r);
  return (
    <tr className="cursor-pointer" onClick={() => onOpen(r.id)}>
      <td className="whitespace-nowrap text-xs tabular-nums text-ink-300">{fmtTime(r.receivedAt)}</td>
      <td>
        <div className="flex min-w-[180px] items-center gap-3">
          {d ? <DrinkThumb src={d.image} alt={d.displayName} size={36} /> : <div className="h-9 w-9 shrink-0 rounded-xl bg-white/[0.04] ring-1 ring-white/10" />}
          <div className="min-w-0">
            <div className="truncate font-medium text-ink-100">{d?.displayName ?? r.toastItemName}</div>
            {r.unitIndex > 1 && <div className="text-[11px] text-ink-400">unit {r.unitIndex}</div>}
          </div>
        </div>
      </td>
      <td className="whitespace-nowrap">
        <div className="text-ink-100">#{r.toastCheckNumber} <span className="text-ink-400">· {r.table}</span></div>
        <div className="text-[11px] text-ink-400">{r.server} · <span className="font-mono">{ref(r) || shortGuid(r.toastOrderGuid)}</span></div>
      </td>
      <td className="hidden font-mono text-xs text-ink-300 lg:table-cell" title={r.recipeId ?? ""}>{r.recipeId ? `…${r.recipeId.slice(-8)}` : "—"}</td>
      <td><RequestStatusPill status={r.status} /></td>
      <td className={clsx("hidden text-right tabular-nums md:table-cell", r.attempts > 1 ? "text-warn" : "text-ink-300")}>{r.attempts}</td>
      <td className="whitespace-nowrap text-right tabular-nums text-ink-200">{dur !== null ? fmtDuration(dur) : <span className="text-ink-400">—</span>}</td>
    </tr>
  );
});
