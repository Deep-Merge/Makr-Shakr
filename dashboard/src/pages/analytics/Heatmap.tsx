import { useMemo } from "react";
import clsx from "clsx";
import { fmtHour } from "../../lib/format";
import { hourLabel } from "../../lib/analytics";

/** Weekday rows, Monday first (owner reads the week the way the bar runs it). */
const WEEK = [1, 2, 3, 4, 5, 6, 0];
const WD_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** Service hours shown: 11 AM … 2 AM (business-day order). */
export const HEAT_HOURS = [11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 0, 1, 2];

export function Heatmap({ cells }: { cells: { weekday: number; hour: number; value: number }[] }) {
  const { grid, max, peak } = useMemo(() => {
    const g = new Map<string, number>();
    let mx = 0;
    let pk: { weekday: number; hour: number; value: number } | null = null;
    for (const c of cells) {
      if (!HEAT_HOURS.includes(c.hour)) continue;
      g.set(`${c.weekday}:${c.hour}`, c.value);
      if (c.value > mx) { mx = c.value; pk = c; }
    }
    return { grid: g, max: mx, peak: pk };
  }, [cells]);

  return (
    <div>
      <div className="overflow-x-auto pb-1">
        <div className="grid min-w-[560px] gap-[3px]" style={{ gridTemplateColumns: `38px repeat(${HEAT_HOURS.length}, minmax(0, 1fr))` }}>
          <div />
          {HEAT_HOURS.map((h) => (
            <div key={h} className="pb-1 text-center text-[10px] tabular-nums text-ink-400">{hourLabel(h)}</div>
          ))}
          {WEEK.map((wd) => (
            <Row key={wd} wd={wd} grid={grid} max={max} peakKey={peak ? `${peak.weekday}:${peak.hour}` : ""} />
          ))}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-[11px] text-ink-300">
        <div className="flex items-center gap-2">
          <span>Fewer</span>
          <div className="flex gap-[3px]">
            {[0.08, 0.25, 0.45, 0.65, 0.85, 1].map((a) => (
              <span key={a} className="h-3 w-5 rounded-[3px]" style={{ background: `rgba(216, 178, 106,${a})` }} />
            ))}
          </div>
          <span>More drinks</span>
        </div>
        {peak && peak.value > 0 && (
          <span>
            Busiest slot: <span className="font-medium text-ink-100">{WD_SHORT[peak.weekday]} {fmtHour(peak.hour)}</span> · {peak.value.toFixed(1)} drinks avg
          </span>
        )}
      </div>
    </div>
  );
}

function Row({ wd, grid, max, peakKey }: { wd: number; grid: Map<string, number>; max: number; peakKey: string }) {
  return (
    <>
      <div className="flex items-center text-[11px] font-medium text-ink-300">{WD_SHORT[wd]}</div>
      {HEAT_HOURS.map((h) => {
        const v = grid.get(`${wd}:${h}`) ?? 0;
        const t = max ? v / max : 0;
        const key = `${wd}:${h}`;
        return (
          <div
            key={h}
            title={`${WD_SHORT[wd]} ${fmtHour(h)} · ${v.toFixed(1)} drinks on average`}
            className={clsx(
              "grid h-8 place-items-center rounded-[5px] text-[10px] font-semibold tabular-nums transition hover:ring-1 hover:ring-white/40",
              key === peakKey && "ring-1 ring-gold-200",
              t > 0.55 ? "text-ink-950" : "text-transparent hover:text-ink-100",
            )}
            style={{ background: v > 0 ? `rgba(216, 178, 106,${(0.06 + 0.94 * t).toFixed(3)})` : "rgba(255,255,255,0.025)" }}
          >
            {v >= 1 ? Math.round(v) : ""}
          </div>
        );
      })}
    </>
  );
}
