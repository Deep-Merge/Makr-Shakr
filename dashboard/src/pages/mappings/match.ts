import type { MakrRecipe } from "../../data/types";

const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/\(.*?\)/g, " ").replace(/\b(cocktail|drink|the)\b/g, " ").replace(/[^a-z0-9]+/g, " ").trim();

function bigrams(s: string): Map<string, number> {
  const m = new Map<string, number>();
  const t = ` ${s} `;
  for (let i = 0; i < t.length - 1; i++) { const g = t.slice(i, i + 2); m.set(g, (m.get(g) ?? 0) + 1); }
  return m;
}

/** Dice coefficient on character bigrams of the normalized names (0..1). Suggestion only — never auto-applied. */
export function similarity(a: string, b: string): number {
  const x = norm(a), y = norm(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  const A = bigrams(x), B = bigrams(y);
  let inter = 0, total = 0;
  for (const [g, n] of A) { inter += Math.min(n, B.get(g) ?? 0); total += n; }
  for (const n of B.values()) total += n;
  return total ? (2 * inter) / total : 0;
}

/** Recipes that look like an older duplicate on the bar (e.g. "Fish Bowl (2024)"). */
export function legacyReason(r: MakrRecipe): string | null {
  if (/\((19|20)\d{2}\)/.test(r.name)) return `Name contains a year — likely an older duplicate of "${r.name.replace(/\s*\(.*?\)\s*/g, " ").trim()}"`;
  if (/\b(legacy|old|copy|test|backup|v\d+)\b/i.test(r.name)) return "Name suggests a legacy, test or copied recipe";
  if (r.categoryId.includes("legacy")) return "Recipe sits in a legacy category on the bar";
  return null;
}

export const SUGGEST_MIN = 0.45;
