import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { ChevronLeft, GlassWater, Sparkles, Wine } from "lucide-react";
import type { Drink, DrinkCategory, Venue } from "../../data/types";
import { CATEGORY_COLORS } from "../../data/seed/catalog";
import { fmtMoney, fmtPct } from "../../lib/format";

export interface GuestSettings {
  hidden: DrinkCategory[];
  showPrices: boolean;
  showAbv: boolean;
}

const ingredientLine = (d: Drink) => d.ingredients.map((i) => i.name).join(", ");

/** Guest-facing menu rendered inside a phone frame. Browse only — no ordering controls by design. */
export function PhonePreview({ drinks, venue, settings, loading }: { drinks: Drink[]; venue: Venue | undefined; settings: GuestSettings; loading: boolean }) {
  const [cat, setCat] = useState<DrinkCategory | "all">("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  const visible = drinks.filter((d) => d.enabled && !settings.hidden.includes(d.category));
  const cats = [...new Set(visible.map((d) => d.category))];
  const active = cat !== "all" && cats.includes(cat) ? cat : "all";
  const list = visible.filter((d) => active === "all" || d.category === active);
  const open = visible.find((d) => d.id === openId) ?? null;

  useEffect(() => { scroller.current?.scrollTo({ top: 0 }); }, [openId]);

  return (
    <div className="relative mx-auto w-full max-w-[410px]">
      <div className="relative rounded-[44px] border-[10px] border-ink-700 bg-black p-0 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9),0_0_0_1px_rgba(255,255,255,0.06)]">
        {/* notch */}
        <div className="absolute left-1/2 top-2 z-30 flex h-[26px] w-[110px] -translate-x-1/2 items-center justify-end rounded-full bg-black pr-4">
          <span className="h-2.5 w-2.5 rounded-full bg-ink-800 ring-1 ring-ink-600" />
        </div>
        <div ref={scroller} className="relative h-[760px] overflow-y-auto overflow-x-hidden rounded-[34px] bg-[#0b0d12] text-[#f3efe6]" style={{ scrollbarWidth: "none" }}>
          {open ? (
            <DrinkDetail drink={open} settings={settings} onBack={() => setOpenId(null)} />
          ) : (
            <>
              {/* Hero */}
              <div className="relative h-[300px]">
                <img src={`${import.meta.env.BASE_URL}images/brand/makr-shakr-robot.jpg`} alt="The Makr Shakr robot bartender" className="kenburns absolute inset-0 h-full w-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/10 to-[#0b0d12]" />
                <div className="absolute inset-x-0 top-10 text-center">
                  <span className="font-display text-sm font-bold uppercase tracking-[0.35em] text-gold-300">{venue?.name ?? "InsertCoin"}</span>
                </div>
                <div className="absolute inset-x-5 bottom-4">
                  <div className="text-[11px] font-medium uppercase tracking-[0.2em] text-gold-300/90">{venue ? `${venue.tagline} · ${venue.city}` : "Robotic Cocktail Bar"}</div>
                  <h2 className="mt-1 font-display text-[34px] font-bold leading-[1.05] text-white">Crafted by robots.</h2>
                  <p className="mt-1.5 text-[13px] text-white/70">Every cocktail is measured and shaken by our Makr Shakr robotic bartender.</p>
                </div>
              </div>

              {/* Category chips */}
              <div className="sticky top-0 z-20 -mt-px border-b border-white/[0.06] bg-[#0b0d12]/95 px-4 pb-3 pt-9 backdrop-blur">
                <div className="flex gap-2 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
                  {(["all", ...cats] as const).map((c) => (
                    <button key={c} onClick={() => setCat(c)}
                      className={clsx("shrink-0 rounded-full border px-3.5 py-1.5 text-[12px] font-semibold transition",
                        active === c ? "border-gold-400 bg-gold-400 text-[#0b0d12]" : "border-white/15 text-white/75")}>
                      {c === "all" ? "All drinks" : c}
                    </button>
                  ))}
                </div>
              </div>

              {/* Drinks */}
              <div className="space-y-3 px-4 py-4">
                {loading && Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-[104px] rounded-2xl" />)}
                {!loading && list.length === 0 && (
                  <div className="rounded-2xl border border-white/10 px-5 py-10 text-center text-[13px] text-white/60">
                    No cocktails to show. Turn on a category in the menu settings.
                  </div>
                )}
                {list.map((d) => (
                  <button key={d.id} onClick={() => setOpenId(d.id)}
                    className="flex w-full items-stretch gap-3 overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.04] text-left transition active:scale-[0.99]">
                    <img src={d.image} alt={d.displayName} loading="lazy" className="h-[104px] w-[104px] shrink-0 object-cover" />
                    <div className="flex min-w-0 flex-1 flex-col justify-center py-2.5 pr-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-display text-[15px] font-semibold leading-snug text-white">{d.displayName}</div>
                        {settings.showPrices && <div className="shrink-0 font-display text-[15px] font-semibold text-gold-300">{fmtMoney(d.price)}</div>}
                      </div>
                      <div className="mt-1 line-clamp-2 text-[12px] leading-snug text-white/60">{ingredientLine(d)}</div>
                      <div className="mt-1.5 flex items-center gap-2 text-[11px] text-white/45">
                        <span className="h-1.5 w-1.5 rounded-full" style={{ background: CATEGORY_COLORS[d.category] }} />{d.category}
                        {settings.showAbv && <><span>·</span><span>{fmtPct(d.abv, 1)} ABV</span></>}
                        {d.featured && <><span>·</span><span className="text-gold-300">House favorite</span></>}
                      </div>
                    </div>
                  </button>
                ))}
              </div>

              <GuestFooter />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function DrinkDetail({ drink: d, settings, onBack }: { drink: Drink; settings: GuestSettings; onBack: () => void }) {
  return (
    <div className="animate-rise">
      <div className="relative h-[340px]">
        <img src={d.image} alt={d.displayName} className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-[#0b0d12]" />
        <button onClick={onBack} className="absolute left-4 top-10 z-10 flex items-center gap-1 rounded-full bg-black/55 py-1.5 pl-2 pr-3 text-[12px] font-semibold text-white backdrop-blur">
          <ChevronLeft size={15} /> Menu
        </button>
        <div className="absolute inset-x-5 bottom-3">
          <div className="text-[11px] font-semibold uppercase tracking-[0.2em]" style={{ color: CATEGORY_COLORS[d.category] }}>{d.category}</div>
          <h3 className="mt-1 font-display text-[28px] font-bold leading-tight text-white">{d.displayName}</h3>
        </div>
      </div>
      <div className="space-y-5 px-5 pb-2 pt-2">
        <div className="flex items-center gap-3 text-[13px]">
          {settings.showPrices && <span className="font-display text-xl font-semibold text-gold-300">{fmtMoney(d.price)}</span>}
          {settings.showAbv && <span className="rounded-full border border-white/15 px-2.5 py-0.5 text-white/75">{fmtPct(d.abv, 1)} ABV</span>}
        </div>
        <p className="text-[14px] leading-relaxed text-white/75">{d.description}</p>

        <div>
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/45">What's inside</div>
          <ul className="divide-y divide-white/[0.06] rounded-2xl border border-white/[0.08] bg-white/[0.03]">
            {d.ingredients.map((i) => (
              <li key={i.name} className="flex items-center justify-between px-4 py-2.5 text-[13px]">
                <span className="text-white/85">{i.name}</span>
                {i.abv > 0 && <span className="text-[11px] text-gold-300/80">spirit</span>}
              </li>
            ))}
          </ul>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3">
            <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.14em] text-white/45"><GlassWater size={12} /> Glass</div>
            <div className="mt-1 text-[14px] font-medium text-white">{d.glass}</div>
          </div>
          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3">
            <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.14em] text-white/45"><Sparkles size={12} /> Garnish</div>
            <div className="mt-1 text-[14px] font-medium text-white">{d.garnish}</div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-gold-400/25 bg-gold-400/[0.08] px-4 py-3 text-[13px] text-white/85">
          <Wine size={18} className="shrink-0 text-gold-300" />
          Like it? Ask your server for a {d.displayName}.
        </div>
      </div>
      <GuestFooter />
    </div>
  );
}

function GuestFooter() {
  return (
    <div className="mt-2 border-t border-white/[0.06] px-6 pb-10 pt-6 text-center text-[11px] leading-relaxed text-white/50">
      Order with your server — drinks are poured by our Makr Shakr robot. 21+ only. Please drink responsibly.
    </div>
  );
}
