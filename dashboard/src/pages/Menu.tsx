import { memo, useCallback, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { Ban, DollarSign, LayoutGrid, List, Martini, Search, Star, Trophy, X } from "lucide-react";
import { api } from "../data/api";
import type { Drink, DrinkCategory } from "../data/types";
import { CATEGORY_COLORS } from "../data/seed/catalog";
import { useApi, useLocalState, useNow } from "../lib/hooks";
import { byDrink, isCounted } from "../lib/analytics";
import { addDays, bdRange, businessDateOf } from "../lib/time";
import { fmtMoney, fmtNum, fmtPct } from "../lib/format";
import { CardHeader, DrinkThumb, Empty, ErrorNote, PageHeader, Segmented, Skeleton, Stat, Toggle } from "../components/ui";
import { Pagination, usePagination } from "../components/controls";
import { Sparkline } from "../components/charts";
import { DrinkModal } from "./menu/DrinkModal";
import { categoryStyle, EMPTY_SALES, type DrinkSales } from "./menu/shared";

type SortKey = "popular" | "revenue" | "name" | "price";
type View = "grid" | "list";

export default function Menu() {
  const now = useNow(60_000);
  const todayBd = businessDateOf(new Date(now));
  const fromBd = addDays(todayBd, -29);

  const catalog = useApi(() => api.catalog(), []);
  const sales = useApi(() => api.sales(fromBd, todayBd), [fromBd, todayBd]);

  const [search, setSearch] = useState("");
  const [cat, setCat] = useState<DrinkCategory | "all">("all");
  const [sort, setSort] = useLocalState<SortKey>("ic.menu.sort", "popular");
  const [view, setView] = useLocalState<View>("ic.menu.view", "grid");
  const [openId, setOpenId] = useState<string | null>(null);
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const [toggleError, setToggleError] = useState<Error | null>(null);

  const drinks = catalog.data ?? [];
  const isEnabled = (d: Drink) => overrides[d.id] ?? d.enabled;

  const salesById = useMemo(() => {
    const m = new Map<string, DrinkSales>();
    if (!sales.data || !catalog.data) return m;
    const days = bdRange(addDays(todayBd, -13), todayBd);
    const dayIdx = new Map(days.map((d, i) => [d, i]));
    const sparks = new Map<string, number[]>();
    for (const r of sales.data.requests) {
      if (!r.drinkId || !isCounted(r)) continue;
      const i = dayIdx.get(r.businessDate);
      if (i === undefined) continue;
      const arr = sparks.get(r.drinkId) ?? Array<number>(days.length).fill(0);
      arr[i]++;
      sparks.set(r.drinkId, arr);
    }
    for (const s of byDrink(sales.data.requests, catalog.data)) {
      m.set(s.drinkId, { units: s.units, revenue: s.revenue, avgDeliverySec: s.avgDeliverySec, spark: sparks.get(s.drinkId) ?? [] });
    }
    for (const d of catalog.data) if (!m.has(d.id)) m.set(d.id, { ...EMPTY_SALES, spark: Array<number>(days.length).fill(0) });
    return m;
  }, [sales.data, catalog.data, todayBd]);

  const categories = useMemo(() => [...new Set(drinks.map((d) => d.category))], [drinks]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = drinks.filter((d) =>
      (cat === "all" || d.category === cat) &&
      (!q || [d.displayName, d.toastName, d.category, d.glass, ...d.ingredients.map((i) => i.name), ...d.tags].some((s) => s.toLowerCase().includes(q))));
    const s = (d: Drink) => salesById.get(d.id) ?? EMPTY_SALES;
    return [...list].sort((a, b) => {
      if (sort === "name") return a.displayName.localeCompare(b.displayName);
      if (sort === "price") return a.price - b.price || a.displayName.localeCompare(b.displayName);
      if (sort === "revenue") return s(b).revenue - s(a).revenue;
      return s(b).units - s(a).units;
    });
  }, [drinks, cat, search, sort, salesById]);
  const pager = usePagination(shown, `${cat}|${search}|${sort}`, "menu");

  const totals = useMemo(() => {
    let units = 0, revenue = 0;
    for (const v of salesById.values()) { units += v.units; revenue += v.revenue; }
    const top = [...salesById.entries()].sort((a, b) => b[1].units - a[1].units)[0];
    return { units, revenue, top: top && drinks.find((d) => d.id === top[0]) };
  }, [salesById, drinks]);

  async function toggle(d: Drink, next: boolean) {
    setToggleError(null);
    setOverrides((o) => ({ ...o, [d.id]: next }));
    setBusy((b) => ({ ...b, [d.id]: true }));
    try {
      const ok = await api.setDrinkEnabled(d.id, next);
      if (!ok) throw new Error(`Couldn't update ${d.displayName} — try again.`);
      catalog.reload();
    } catch (e) {
      setOverrides((o) => ({ ...o, [d.id]: !next }));
      setToggleError(e instanceof Error ? e : new Error(String(e)));
    } finally {
      setBusy((b) => ({ ...b, [d.id]: false }));
    }
  }

  // Stable handlers: lets React skip re-rendering all 23 cards (and their charts)
  // when a drink opens, closes or the modal moves to the next drink.
  const toggleRef = useRef(toggle);
  toggleRef.current = toggle;
  const onToggleCard = useCallback((d: Drink, v: boolean) => toggleRef.current(d, v), []);
  const onOpenCard = useCallback((id: string) => setOpenId(id), []);

  const open = drinks.find((d) => d.id === openId) ?? null;
  const openIndex = open ? shown.findIndex((d) => d.id === open.id) : -1;
  const closeDrink = useCallback(() => setOpenId(null), []);
  const loading = catalog.loading && !catalog.data;
  const salesLoading = !sales.data;
  const onMenu = drinks.filter(isEnabled).length;

  return (
    <div className="space-y-6">
      <PageHeader title="Cocktail Menu" sub="Every drink the robot can pour — Toast item, Makr Shakr recipe and 30-day sales in one place"
        right={<Segmented value={view} onChange={setView} options={[
          { value: "grid", label: <span className="flex items-center gap-1.5"><LayoutGrid size={14} /> Grid</span> },
          { value: "list", label: <span className="flex items-center gap-1.5"><List size={14} /> List</span> },
        ]} />} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="On robot menu" icon={<Martini size={20} />} loading={loading} value={`${fmtNum(onMenu)} / ${fmtNum(drinks.length)}`} foot={<span>cocktails available</span>} />
        <Stat label="86'd" accent="bad" icon={<Ban size={20} />} loading={loading} value={fmtNum(drinks.length - onMenu)} foot={<span>held from the robot</span>} />
        <Stat label="Drinks · 30 days" accent="info" icon={<Trophy size={20} />} loading={salesLoading || loading} value={fmtNum(totals.units)}
          foot={totals.top && <span>Top: {totals.top.displayName}</span>} />
        <Stat label="Revenue · 30 days" accent="ok" icon={<DollarSign size={20} />} loading={salesLoading || loading} value={fmtMoney(totals.revenue)} foot={<span>robot cocktails</span>} />
      </div>

      {/* Toolbar */}
      <section className="card card-pad animate-rise">
        <CardHeader title="Robot drink catalog" sub={catalog.data ? `${fmtNum(shown.length)} of ${fmtNum(drinks.length)} drinks` : "Loading catalog…"} domain="catalog"
          right={<Segmented size="sm" value={sort} onChange={setSort} options={[
            { value: "popular", label: "Popular" }, { value: "revenue", label: "Revenue" }, { value: "name", label: "Name" }, { value: "price", label: "Price" },
          ]} />} />
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative lg:w-80">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
            <input className="input pl-9 pr-8" placeholder="Search drinks, ingredients, glass…" value={search} onChange={(e) => setSearch(e.target.value)} />
            {search && <button className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-100" onClick={() => setSearch("")} aria-label="Clear search"><X size={14} /></button>}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button onClick={() => setCat("all")} className={clsx("chip transition", cat === "all" ? "border-gold-400/40 bg-gold-400/15 text-gold-200" : "border-white/10 bg-white/[0.03] text-ink-300 hover:text-ink-100")}>
              All
            </button>
            {categories.map((c) => (
              <button key={c} onClick={() => setCat(cat === c ? "all" : c)} className={clsx("chip transition", cat !== c && "!border-white/10 !bg-white/[0.03] !text-ink-300 hover:!text-ink-100")}
                style={cat === c ? categoryStyle(c) : undefined}>
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: CATEGORY_COLORS[c] }} />{c}
              </button>
            ))}
          </div>
        </div>
      </section>

      {catalog.error && <ErrorNote error={catalog.error} onRetry={catalog.reload} />}
      {sales.error && <ErrorNote error={sales.error} onRetry={sales.reload} />}
      {toggleError && <ErrorNote error={toggleError} />}

      {loading && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="card overflow-hidden"><Skeleton className="aspect-[4/3] rounded-none" /><div className="space-y-2 p-4"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-8" /></div></div>
          ))}
        </div>
      )}

      {catalog.data && shown.length === 0 && (
        <section className="card"><Empty icon={<Search size={20} />} title="No drinks match" sub="Try a different search or category."
          action={<button className="btn-ghost btn-sm" onClick={() => { setSearch(""); setCat("all"); }}>Clear filters</button>} /></section>
      )}

      {catalog.data && shown.length > 0 && view === "grid" && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {shown.map((d) => (
            <DrinkCard key={d.id} drink={d} sales={salesById.get(d.id) ?? EMPTY_SALES} salesLoading={salesLoading} enabled={isEnabled(d)} busy={!!busy[d.id]}
              onOpen={onOpenCard} onToggle={onToggleCard} />
          ))}
        </div>
      )}

      {catalog.data && shown.length > 0 && view === "list" && (
        <section className="card overflow-hidden animate-rise">
          <div className="overflow-x-auto">
            <table className="table min-w-[860px]">
              <thead><tr><th>Drink</th><th>Category</th><th className="text-right">Price</th><th className="text-right">ABV</th><th className="text-right">Units · 30d</th><th className="text-right">Revenue · 30d</th><th className="w-32">Last 14 days</th><th className="text-right">On robot menu</th></tr></thead>
              <tbody>
                {pager.slice.map((d) => {
                  const s = salesById.get(d.id) ?? EMPTY_SALES;
                  const en = isEnabled(d);
                  return (
                    <tr key={d.id} className={clsx("cursor-pointer", !en && "opacity-55")} onClick={() => setOpenId(d.id)}>
                      <td>
                        <div className="flex items-center gap-3">
                          <DrinkThumb src={d.image} alt={d.displayName} size={40} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 font-medium text-ink-100">{d.displayName}{d.featured && <Star size={12} className="fill-gold-300 text-gold-300" />}</div>
                            <div className="text-xs text-ink-400">{d.glass}</div>
                          </div>
                          {!en && <span className="chip border-bad/30 bg-bad/10 text-bad">86'd</span>}
                        </div>
                      </td>
                      <td><span className="chip" style={categoryStyle(d.category)}>{d.category}</span></td>
                      <td className="text-right tabular-nums text-ink-100">{fmtMoney(d.price, true)}</td>
                      <td className="text-right tabular-nums text-ink-300">{fmtPct(d.abv, 1)}</td>
                      <td className="text-right tabular-nums text-ink-100">{salesLoading ? "…" : fmtNum(s.units)}</td>
                      <td className="text-right tabular-nums text-ink-100">{salesLoading ? "…" : fmtMoney(s.revenue)}</td>
                      <td>{s.spark.length > 0 && <div className="w-28"><Sparkline data={s.spark} color={CATEGORY_COLORS[d.category]} height={26} /></div>}</td>
                      <td className="text-right" onClick={(e) => e.stopPropagation()}>
                        <Toggle checked={en} onChange={(v) => toggle(d, v)} disabled={!!busy[d.id]} label={`On robot menu: ${d.displayName}`} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination {...pager} noun="drinks" />
        </section>
      )}

      <DrinkModal
        drink={open}
        sales={open ? salesById.get(open.id) ?? EMPTY_SALES : EMPTY_SALES}
        requests={sales.data?.requests ?? []}
        salesLoading={salesLoading}
        enabled={open ? isEnabled(open) : true}
        busy={open ? !!busy[open.id] : false}
        position={openIndex >= 0 ? { index: openIndex, total: shown.length } : undefined}
        preload={openIndex >= 0 && shown.length > 1 ? [shown[(openIndex + 1) % shown.length].image, shown[(openIndex - 1 + shown.length) % shown.length].image] : undefined}
        onPrev={shown.length > 1 && openIndex >= 0 ? () => setOpenId(shown[(openIndex - 1 + shown.length) % shown.length].id) : undefined}
        onNext={shown.length > 1 && openIndex >= 0 ? () => setOpenId(shown[(openIndex + 1) % shown.length].id) : undefined}
        onToggle={(v) => open && toggle(open, v)}
        onClose={closeDrink}
      />
    </div>
  );
}

const DrinkCard = memo(function DrinkCard({ drink: d, sales: s, salesLoading, enabled, busy, onOpen, onToggle }: {
  drink: Drink; sales: DrinkSales; salesLoading: boolean; enabled: boolean; busy: boolean; onOpen: (id: string) => void; onToggle: (d: Drink, v: boolean) => void;
}) {
  const color = CATEGORY_COLORS[d.category];
  return (
    <article role="button" tabIndex={0} onClick={() => onOpen(d.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(d.id); } }}
      className={clsx("card group cursor-pointer overflow-hidden transition hover:-translate-y-0.5 hover:border-gold-400/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400/50 animate-rise",
        !enabled && "opacity-60 hover:opacity-90")}>
      <div className="relative aspect-[4/3] overflow-hidden">
        <img src={d.image} alt={d.displayName} loading="lazy"
          className={clsx("h-full w-full object-cover transition duration-200 group-hover:scale-[1.04]", !enabled && "grayscale-[70%]")} />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-900 via-ink-900/25 to-transparent" />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span className="chip bg-ink-950/60 backdrop-blur" style={{ ...categoryStyle(d.category), background: "rgba(5,7,12,0.6)" }}>
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />{d.category}
          </span>
          {d.featured && <span className="chip border-gold-400/40 bg-ink-950/60 text-gold-300 backdrop-blur"><Star size={10} className="fill-current" /> Featured</span>}
        </div>
        {!enabled && <span className="chip absolute right-3 top-3 border-bad/40 bg-ink-950/75 font-semibold text-bad backdrop-blur">86'd</span>}
        <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-2">
          <h3 className="truncate font-display text-lg font-semibold text-white drop-shadow">{d.displayName}</h3>
          <span className="shrink-0 font-display text-lg font-semibold tabular-nums text-gold-300 drop-shadow">{fmtMoney(d.price, true)}</span>
        </div>
      </div>
      <div className="space-y-3 p-4">
        <div className="flex items-center justify-between text-xs text-ink-300">
          <span>{fmtPct(d.abv, 1)} ABV</span>
          <span className="truncate pl-2">{d.glass}</span>
        </div>
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="label !text-[10px]">30 days</div>
            {salesLoading ? <Skeleton className="mt-1 h-5 w-24" /> : (
              <div className="mt-0.5 flex items-baseline gap-2">
                <span className="font-display text-lg font-semibold tabular-nums text-white">{fmtNum(s.units)}</span>
                <span className="text-xs text-ink-300">sold · {fmtMoney(s.revenue)}</span>
              </div>
            )}
          </div>
          <div className="h-8 w-24 shrink-0">{s.spark.length > 0 && <Sparkline data={s.spark} color={color} height={32} />}</div>
        </div>
        <div className="divider" />
        <div className="flex items-center justify-between" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
          <span className={clsx("text-xs font-medium", enabled ? "text-ink-200" : "text-bad")}>{enabled ? "On robot menu" : "86'd from robot"}</span>
          <Toggle checked={enabled} onChange={(v) => onToggle(d, v)} disabled={busy} label={`On robot menu: ${d.displayName}`} />
        </div>
      </div>
    </article>
  );
});
