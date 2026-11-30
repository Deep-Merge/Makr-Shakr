import { memo, type ReactNode } from "react";
import { Area, AreaChart, ResponsiveContainer } from "recharts";

export const CHART = {
  gold: "#d8b26a",
  goldSoft: "rgba(216, 178, 106,0.18)",
  info: "#60a5fa",
  ok: "#34d399",
  bad: "#f87171",
  violet: "#a78bfa",
  grid: "rgba(255,255,255,0.05)",
  axis: "#8a95b2",
};

/** Dark glass tooltip for Recharts: <Tooltip content={<ChartTooltip format={...} />} /> */
export function ChartTooltip({ active, payload, label, format, labelFormat }: {
  active?: boolean;
  payload?: { name: string; value: number; color: string; dataKey: string }[];
  label?: string | number;
  format?: (v: number, key: string) => ReactNode;
  labelFormat?: (l: string | number) => ReactNode;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-white/10 bg-ink-900/95 px-3 py-2 text-xs shadow-2xl backdrop-blur">
      <div className="mb-1 font-medium text-ink-100">{labelFormat ? labelFormat(label ?? "") : label}</div>
      {payload.map((p) => (
        <div key={p.dataKey} className="flex items-center justify-between gap-4 text-ink-200">
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: p.color }} />{p.name}</span>
          <span className="font-medium tabular-nums text-white">{format ? format(p.value, p.dataKey) : p.value}</span>
        </div>
      ))}
    </div>
  );
}

/** Memoised: only redraws when its data changes, not whenever the parent re-renders. */
export const Sparkline = memo(function Sparkline({ data, color = CHART.gold, height = 32 }: { data: number[]; color?: string; height?: number }) {
  const id = "sp" + color.replace(/[^a-z0-9]/gi, "");
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data.map((v, i) => ({ i, v }))} margin={{ top: 2, bottom: 0, left: 0, right: 0 }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.35} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <Area type="monotone" dataKey="v" stroke={color} strokeWidth={1.6} fill={`url(#${id})`} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
});
