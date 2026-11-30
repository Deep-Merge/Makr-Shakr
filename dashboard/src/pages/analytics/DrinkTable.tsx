import { useMemo, useState } from "react";
import clsx from "clsx";
import { ArrowDown, ArrowUp, ArrowUpDown, Download, Martini } from "lucide-react";
import type { DrinkStat } from "../../lib/analytics";
import { downloadFile, toCsv } from "../../lib/analytics";
import { fmtDelta, fmtDuration, fmtMoney, fmtNum, fmtPct } from "../../lib/format";
import { Delta, DrinkThumb, Empty } from "../../components/ui";
import { Pagination, usePagination } from "../../components/controls";
import { CHART, Sparkline } from "../../components/charts";
import { CATEGORY_COLORS } from "../../data/seed/catalog";

export interface DrinkRow extends DrinkStat {
  prevUnits: number;
  prevRevenue: number;
  spark: number[];
}

type SortKey = "name" | "category" | "units" | "revenue" | "share" | "avgDeliverySec" | "trend";

const catColor = (c: string) => CATEGORY_COLORS[c as keyof typeof CATEGORY_COLORS] ?? "#5b6787";

export function DrinkTable({ rows, hasPrev, periodLabel, fileStem }: { rows: DrinkRow[]; hasPrev: boolean; periodLabel: string; fileStem: string }) {
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "units", dir: -1 });

  const sorted = useMemo(() => {
    const val = (r: DrinkRow): number | string => {
      switch (sort.key) {
        case "name": return r.name.toLowerCase();
        case "category": return r.category;
        case "trend": return hasPrev ? fmtDelta(r.units, r.prevUnits).ratio : 0;
        default: return r[sort.key];
      }
    };
    return [...rows].sort((a, b) => {
      const va = val(a), vb = val(b);
      return (va < vb ? -1 : va > vb ? 1 : 0) * sort.dir;
    });
  }, [rows, sort, hasPrev]);

  const pager = usePagination(sorted, `${sort.key}|${sort.dir}|${periodLabel}`, "drinks");

  const onSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: (s.dir * -1) as 1 | -1 } : { key, dir: key === "name" || key === "category" ? 1 : -1 }));

  const exportCsv = () => {
    downloadFile(`${fileStem}.csv`, toCsv(sorted.map((r) => ({
      drink: r.name, category: r.category, units: r.units, revenue: r.revenue.toFixed(2), share: (r.share * 100).toFixed(1) + "%",
      avg_delivery_sec: Math.round(r.avgDeliverySec), prev_units: hasPrev ? r.prevUnits : "", prev_revenue: hasPrev ? r.prevRevenue.toFixed(2) : "",
      units_change: hasPrev ? fmtDelta(r.units, r.prevUnits).text : "",
    }))));
  };

  const Th = ({ k, children, right }: { k: SortKey; children: React.ReactNode; right?: boolean }) => (
    <th className={clsx(right && "text-right")} aria-sort={sort.key === k ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
      <button onClick={() => onSort(k)} className="th-sort" aria-sort={sort.key === k ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
        {children}
        {sort.key === k ? (sort.dir === 1 ? <ArrowUp size={11} /> : <ArrowDown size={11} />) : <ArrowUpDown size={11} className="opacity-40" />}
      </button>
    </th>
  );

  if (!rows.length) return <Empty icon={<Martini size={20} />} title="No robot drinks in this period" sub="Drinks appear here once Makr Shakr accepts them." />;

  return (
    <>
      <div className="flex items-center justify-between gap-3 px-5 pb-3">
        <span className="text-xs text-ink-300">{fmtNum(rows.length)} drinks · {periodLabel}</span>
        <button className="btn-ghost btn-sm" onClick={exportCsv}><Download size={14} /> Export CSV</button>
      </div>
      <div className="overflow-x-auto">
        <table className="table min-w-[880px]">
          <thead>
            <tr>
              <Th k="name">Drink</Th>
              <Th k="category">Category</Th>
              <Th k="units" right>Units</Th>
              <Th k="revenue" right>Revenue</Th>
              <Th k="share" right>Share</Th>
              <Th k="avgDeliverySec" right>Avg delivery</Th>
              <Th k="trend" right>Trend</Th>
              <th className="w-32">Last 14 days</th>
            </tr>
          </thead>
          <tbody>
            {pager.slice.map((r) => (
              <tr key={r.drinkId}>
                <td>
                  <div className="flex items-center gap-3">
                    {r.image ? <DrinkThumb src={r.image} alt={r.name} size={36} /> : <div className="h-9 w-9 rounded-xl bg-white/[0.05]" />}
                    <span className="font-medium text-ink-100">{r.name}</span>
                  </div>
                </td>
                <td>
                  <span className="chip border-white/10 bg-white/[0.03] text-ink-200">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: catColor(r.category) }} />{r.category}
                  </span>
                </td>
                <td className="text-right font-display font-semibold tabular-nums text-white">{fmtNum(r.units)}</td>
                <td className="text-right tabular-nums text-ink-100">{fmtMoney(r.revenue)}</td>
                <td className="text-right">
                  <div className="ml-auto flex w-24 items-center justify-end gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                      <div className="h-full rounded-full" style={{ width: `${Math.min(100, r.share * 100 * 3)}%`, background: catColor(r.category) }} />
                    </div>
                    <span className="w-10 text-right text-xs tabular-nums text-ink-300">{fmtPct(r.share, 1)}</span>
                  </div>
                </td>
                <td className="text-right text-xs tabular-nums text-ink-200">{fmtDuration(r.avgDeliverySec)}</td>
                <td className="text-right">{hasPrev ? <Delta cur={r.units} prev={r.prevUnits} /> : <span className="text-xs text-ink-400">—</span>}</td>
                <td><div className="h-8 w-28"><Sparkline data={r.spark} color={CATEGORY_COLORS[r.category as keyof typeof CATEGORY_COLORS] ?? CHART.gold} /></div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination {...pager} noun="drinks" />
    </>
  );
}
