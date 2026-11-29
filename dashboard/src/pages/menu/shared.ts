import type { CSSProperties } from "react";
import type { DrinkCategory } from "../../data/types";
import { CATEGORY_COLORS } from "../../data/seed/catalog";

/** Per-drink sales roll-up for the Cocktail Menu (last 30 business days). */
export interface DrinkSales {
  units: number;
  revenue: number;
  avgDeliverySec: number;
  spark: number[]; // last 14 business days, oldest → newest
}

export const EMPTY_SALES: DrinkSales = { units: 0, revenue: 0, avgDeliverySec: 0, spark: [] };

/** Tinted chip style for a drink category. */
export function categoryStyle(c: DrinkCategory): CSSProperties {
  const color = CATEGORY_COLORS[c] ?? "#8a95b2";
  return { color, borderColor: `${color}55`, background: `${color}1f` };
}

/** Distinct colors for ingredient segments in the pour-volume bar. */
export const INGREDIENT_COLORS = ["#d8b26a", "#60a5fa", "#a78bfa", "#34d399", "#f472b6", "#fb923c", "#22d3ee", "#e879f9", "#a3e635"];
