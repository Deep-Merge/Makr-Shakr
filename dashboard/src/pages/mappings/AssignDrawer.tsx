import { useMemo, useState } from "react";
import clsx from "clsx";
import { AlertTriangle, ArrowLeft, ArrowRight, Bot, Check, Info, Lightbulb, Search, ShieldCheck, ShoppingBag } from "lucide-react";
import { api } from "../../data/api";
import type { MakrRecipe, MappingRow } from "../../data/types";
import { fmtMoney, fmtNum, fmtPct, shortGuid } from "../../lib/format";
import { Drawer, Empty, ErrorNote, Skeleton } from "../../components/ui";
import { MAPPING_META, Pill } from "../../components/status";
import { legacyReason, similarity, SUGGEST_MIN } from "./match";

type Step = "pick" | "confirm";

export function AssignDrawer({ row, recipes, recipesLoading, recipesError, onRetryRecipes, mappings, initialRecipeId, initialStep = "pick", onClose, onSaved }: {
  row: MappingRow;
  recipes: MakrRecipe[] | undefined;
  recipesLoading: boolean;
  recipesError: Error | null;
  onRetryRecipes: () => void;
  mappings: MappingRow[];
  initialRecipeId?: string | null;
  initialStep?: Step;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [step, setStep] = useState<Step>(initialRecipeId && initialStep === "confirm" ? "confirm" : "pick");
  const [selectedId, setSelectedId] = useState<string | null>(initialRecipeId ?? null);
  const [search, setSearch] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  /** Recipe id → Toast items (other than this one) already actively using it. */
  const usedBy = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const r of mappings) {
      if (!r.recipeId || r.status !== "active" || r.toastItemGuid === row.toastItemGuid) continue;
      m.set(r.recipeId, [...(m.get(r.recipeId) ?? []), r.toastName]);
    }
    return m;
  }, [mappings, row.toastItemGuid]);

  const ranked = useMemo(() => (recipes ?? [])
    .map((r) => ({ r, score: similarity(row.toastName, r.name), legacy: legacyReason(r) }))
    .sort((a, b) => (b.score - (b.legacy ? 0.15 : 0)) - (a.score - (a.legacy ? 0.15 : 0)) || a.r.name.localeCompare(b.r.name)), [recipes, row.toastName]);

  const suggestion = ranked[0] && ranked[0].score >= SUGGEST_MIN && !ranked[0].legacy ? ranked[0] : null;

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return ranked;
    return ranked.filter(({ r }) => r.name.toLowerCase().includes(q) || r.id.toLowerCase().includes(q) || r.ingredients.some((i) => i.name.toLowerCase().includes(q)));
  }, [ranked, search]);

  const selected = ranked.find((x) => x.r.id === selectedId) ?? null;
  const isChange = !!row.recipeId && row.recipeId !== selectedId;

  async function save() {
    if (!selected || !confirmed) return;
    setSaving(true); setError(null);
    try {
      const ok = await api.saveMapping(row.toastItemGuid, { recipeId: selected.r.id, recipeName: selected.r.name, status: "active", toastName: row.toastName });
      if (!ok) throw new Error("The integration did not accept the mapping — nothing was changed.");
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e : new Error(String(e)));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Drawer open onClose={onClose} width="max-w-2xl"
      title={step === "pick" ? (row.recipeId ? "Change robot recipe" : "Assign robot recipe") : "Confirm mapping"}
      sub={<span className="flex items-center gap-2">Step {step === "pick" ? 1 : 2} of 2 · {row.toastName} <Pill tone={MAPPING_META[row.status].tone}>{MAPPING_META[row.status].label}</Pill></span>}>
      <div className="flex min-h-full flex-col">
        {/* Toast item */}
        <div className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/[0.04] text-ink-200"><ShoppingBag size={17} /></div>
          <div className="min-w-0 flex-1">
            <div className="label !text-[10px]">Toast item</div>
            <div className="truncate text-sm font-semibold text-ink-100">{row.toastName}</div>
            <div className="truncate font-mono text-[11px] text-ink-400">{row.toastItemGuid} · {row.menuGroup}</div>
          </div>
          <div className="text-right text-xs text-ink-300"><div className="font-display text-base font-semibold tabular-nums text-white">{fmtNum(row.ordersLast30d)}</div>orders · 30d</div>
        </div>

        {step === "pick" && (
          <div className="mt-5 flex-1 space-y-4">
            {recipesError && <ErrorNote error={recipesError} onRetry={onRetryRecipes} />}

            {suggestion && (
              <div className="rounded-xl border border-gold-400/25 bg-gold-400/[0.06] p-4">
                <div className="flex items-start gap-3">
                  <Lightbulb size={16} className="mt-0.5 shrink-0 text-gold-300" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm text-ink-100">Closest name match: <span className="font-semibold text-gold-200">{suggestion.r.name}</span>
                      <span className="ml-2 text-xs text-ink-300">{fmtPct(suggestion.score)} name similarity</span></div>
                    <div className="mt-0.5 text-xs text-ink-300">A suggestion only — it is not applied. Check the ingredients below before you continue.</div>
                  </div>
                  {selectedId !== suggestion.r.id && <button className="btn-ghost btn-sm shrink-0" onClick={() => setSelectedId(suggestion.r.id)}>Review</button>}
                </div>
              </div>
            )}

            <div className="relative">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
              <input className="input pl-9" autoFocus placeholder="Search Makr Shakr recipes by name, ID or ingredient…" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>

            <div className="overflow-hidden rounded-xl border border-white/[0.06]">
              <div className="max-h-[380px] divide-y divide-white/[0.04] overflow-y-auto">
                {recipesLoading && !recipes && Array.from({ length: 6 }).map((_, i) => <div key={i} className="p-3"><Skeleton className="h-10" /></div>)}
                {recipes && list.length === 0 && <Empty icon={<Search size={18} />} title="No recipes match" sub="Recipes come from the Makr Shakr bar. Create it in the Makr Shakr portal first, then refresh." />}
                {list.map(({ r, legacy }) => {
                  const active = r.id === selectedId;
                  const users = usedBy.get(r.id);
                  return (
                    <button key={r.id} onClick={() => setSelectedId(r.id)}
                      className={clsx("flex w-full items-start gap-3 px-4 py-3 text-left transition", active ? "bg-gold-400/[0.08]" : "hover:bg-white/[0.03]")}>
                      <span className={clsx("mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border", active ? "border-gold-400 bg-gold-400 text-ink-950" : "border-white/20")}>
                        {active && <Check size={10} strokeWidth={3} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className={clsx("text-sm font-medium", active ? "text-gold-200" : "text-ink-100")}>{r.name}</span>
                          <span className="font-mono text-[11px] text-ink-400">{shortGuid(r.id)}</span>
                          {r.id === suggestion?.r.id && <Pill tone="gold">Best name match</Pill>}
                          {r.id === row.recipeId && <Pill tone="info">Current</Pill>}
                          {legacy && <Pill tone="warn"><AlertTriangle size={10} /> Possible legacy duplicate</Pill>}
                          {users && <Pill tone="muted">Also used by {users.join(", ")}</Pill>}
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-ink-300">
                          {r.ingredients.length ? r.ingredients.map((i) => i.name).join(" · ") : "No ingredient data from Makr Shakr"}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {selected && <RecipePreview recipe={selected.r} legacy={selected.legacy} usedBy={usedBy.get(selected.r.id)} />}
          </div>
        )}

        {step === "confirm" && selected && (
          <div className="mt-5 flex-1 space-y-4">
            <div className="rounded-2xl border border-gold-400/25 bg-gradient-to-br from-gold-400/[0.09] to-transparent p-5">
              <div className="label !text-gold-300">You are about to map</div>
              <div className="mt-3 grid items-center gap-3 sm:grid-cols-[1fr_auto_1fr]">
                <div className="rounded-xl border border-white/10 bg-ink-950/50 px-4 py-3">
                  <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-ink-300"><ShoppingBag size={12} /> Toast</div>
                  <div className="mt-1 font-display text-base font-semibold text-white">{row.toastName}</div>
                  <div className="font-mono text-[11px] text-ink-400">{row.toastItemGuid}</div>
                </div>
                <ArrowRight className="mx-auto rotate-90 text-gold-300 sm:rotate-0" size={20} />
                <div className="rounded-xl border border-white/10 bg-ink-950/50 px-4 py-3">
                  <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-ink-300"><Bot size={12} /> Robot recipe</div>
                  <div className="mt-1 font-display text-base font-semibold text-white">{selected.r.name}</div>
                  <div className="font-mono text-[11px] text-ink-400">{selected.r.id}</div>
                </div>
              </div>
              <p className="mt-4 text-sm text-ink-200">
                Toast: <span className="font-semibold text-white">{row.toastName}</span> → Robot recipe: <span className="font-semibold text-white">{selected.r.name}</span>
              </p>
              {isChange && <p className="mt-1 text-xs text-ink-300">Replaces the current recipe <span className="text-ink-100">{row.recipeName}</span> <span className="font-mono">({shortGuid(row.recipeId)})</span>.</p>}
            </div>

            {selected.legacy && (
              <div className="flex items-start gap-3 rounded-xl border border-warn/30 bg-warn/[0.08] px-4 py-3 text-sm text-warn">
                <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                <span>{selected.legacy}. Make sure this is the recipe currently used on the bar, not an old copy.</span>
              </div>
            )}

            <RecipePreview recipe={selected.r} legacy={null} usedBy={usedBy.get(selected.r.id)} compact />

            <label className={clsx("flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3.5 transition",
              confirmed ? "border-ok/30 bg-ok/[0.07]" : "border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.04]")}>
              <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-[#d8b26a]" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
              <span className="text-sm text-ink-100">
                I confirmed this recipe pours the right drink (test pour or Makr Shakr portal)
                <span className="mt-0.5 block text-xs text-ink-300">Required. The next Toast order for {row.toastName} will be poured with this recipe.</span>
              </span>
            </label>

            {error && <ErrorNote error={error} />}
          </div>
        )}

        {/* Footer */}
        <div className="sticky bottom-0 -mx-6 -mb-5 mt-6 flex items-center justify-between gap-3 border-t border-white/[0.06] bg-ink-900/95 px-6 py-4 backdrop-blur">
          {step === "pick" ? (
            <>
              <span className="truncate text-xs text-ink-300">{selected ? <>Selected: <span className="text-ink-100">{selected.r.name}</span></> : "Pick the recipe that pours this drink"}</span>
              <div className="flex shrink-0 gap-2">
                <button className="btn-ghost" onClick={onClose}>Cancel</button>
                <button className="btn-primary" disabled={!selected} onClick={() => { setConfirmed(false); setStep("confirm"); }}>Continue <ArrowRight size={15} /></button>
              </div>
            </>
          ) : (
            <>
              <button className="btn-ghost" onClick={() => setStep("pick")} disabled={saving}><ArrowLeft size={15} /> Back</button>
              <button className="btn-primary" disabled={!confirmed || saving || !selected} onClick={save}>
                <ShieldCheck size={15} /> {saving ? "Saving…" : "Save mapping"}
              </button>
            </>
          )}
        </div>
      </div>
    </Drawer>
  );
}

function RecipePreview({ recipe, legacy, usedBy, compact }: { recipe: MakrRecipe; legacy: string | null; usedBy?: string[]; compact?: boolean }) {
  const total = recipe.ingredients.reduce((s, i) => s + i.ml, 0);
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="label !text-[10px]">{compact ? "Recipe pour" : "Ingredients preview"}</div>
          <div className="mt-0.5 text-sm font-semibold text-ink-100">{recipe.name}</div>
          <div className="font-mono text-[11px] text-ink-400">{recipe.id} · {recipe.categoryId}</div>
        </div>
        <div className="text-right text-xs text-ink-300">Bar price<div className="font-display text-sm font-semibold tabular-nums text-ink-100">{fmtMoney(recipe.price, true)}</div></div>
      </div>
      {legacy && (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-warn/25 bg-warn/[0.07] px-3 py-2 text-xs text-warn">
          <AlertTriangle size={13} className="mt-0.5 shrink-0" />{legacy}
        </div>
      )}
      {usedBy && (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-info/25 bg-info/[0.07] px-3 py-2 text-xs text-info">
          <Info size={13} className="mt-0.5 shrink-0" />Also mapped from {usedBy.join(", ")} — fine for variants, but double-check it is intended.
        </div>
      )}
      {recipe.ingredients.length ? (
        <table className="mt-3 w-full text-xs">
          <tbody>
            {recipe.ingredients.map((i) => (
              <tr key={i.name} className="border-t border-white/[0.04]">
                <td className="py-1.5 text-ink-100">{i.name}</td>
                <td className="py-1.5 text-right tabular-nums text-ink-200">{fmtNum(i.ml)} ml</td>
                <td className="w-16 py-1.5 text-right tabular-nums text-ink-400">{i.abv ? fmtPct(i.abv) : "—"}</td>
              </tr>
            ))}
            <tr className="border-t border-white/[0.08]">
              <td className="py-1.5 font-medium text-ink-300">Total</td>
              <td className="py-1.5 text-right font-medium tabular-nums text-ink-100">{fmtNum(total)} ml</td>
              <td />
            </tr>
          </tbody>
        </table>
      ) : (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-warn/25 bg-warn/[0.07] px-3 py-2 text-xs text-warn">
          <AlertTriangle size={13} className="mt-0.5 shrink-0" />Makr Shakr returned no ingredients for this recipe. Verify it in the Makr Shakr portal or with a test pour.
        </div>
      )}
    </div>
  );
}
