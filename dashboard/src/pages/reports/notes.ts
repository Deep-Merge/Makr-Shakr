/**
 * "Notes for the owner" — plain-English observations generated from the same
 * lib/analytics aggregates the report shows. No numbers are invented here.
 */
import type { DayPoint, DrinkStat, HourPoint, Kpis } from "../../lib/analytics";
import { fmtDelta, fmtDuration, fmtHour, fmtMoney, fmtNum, fmtPct, fmtBdShort } from "../../lib/format";
import type { RobotRequest } from "../../data/types";

export interface Note { tone: "good" | "warn" | "info"; text: string }

export interface NoteInput {
  multiDay: boolean;
  days: number;
  k: Kpis;
  kp: Kpis | null;
  prevLabel: string;
  hours: HourPoint[];
  dailyPoints: DayPoint[];
  drinks: DrinkStat[];
  prevDrinks: DrinkStat[];
  requests: RobotRequest[];
}

export function ownerNotes(x: NoteInput): Note[] {
  const out: Note[] = [];
  const { k, kp } = x;

  if (!k.drinks) {
    out.push({ tone: "info", text: "No robot drinks were recorded in this period." });
    return out;
  }

  // Best hour
  const best = x.hours.reduce<HourPoint | null>((b, h) => (h.drinks > (b?.drinks ?? 0) ? h : b), null);
  if (best) {
    out.push({
      tone: "info",
      text: x.multiDay
        ? `${fmtHour(best.hour)} was the busiest hour, averaging ${(best.drinks / x.days).toFixed(1)} robot drinks per day (${fmtPct(best.drinks / k.drinks)} of all drinks).`
        : `Your best hour was ${fmtHour(best.hour)} with ${fmtNum(best.drinks)} robot drinks (${fmtPct(best.drinks / k.drinks)} of the day) and ${fmtMoney(best.revenue)} in cocktail revenue.`,
    });
  }

  // Best day
  if (x.multiDay) {
    const top = x.dailyPoints.reduce<DayPoint | null>((b, d) => (d.robotRevenue > (b?.robotRevenue ?? 0) ? d : b), null);
    if (top) out.push({ tone: "good", text: `${fmtBdShort(top.bd)} was the strongest day: ${fmtMoney(top.robotRevenue)} cocktail revenue from ${fmtNum(top.drinks)} robot drinks.` });
  }

  // Top seller
  const lead = x.drinks[0];
  if (lead) out.push({ tone: "good", text: `${lead.name} was the top seller with ${fmtNum(lead.units)} drinks (${fmtPct(lead.share)} of robot drinks, ${fmtMoney(lead.revenue)}).` });

  // Revenue vs previous
  if (kp && kp.robotRevenue) {
    const d = fmtDelta(k.robotRevenue, kp.robotRevenue);
    out.push({
      tone: d.dir === "down" ? "warn" : "good",
      text: `Cocktail revenue was ${fmtMoney(k.robotRevenue)}, ${d.dir === "flat" ? "level with" : `${d.text} vs`} ${x.prevLabel} (${fmtMoney(kp.robotRevenue)}).`,
    });
  }

  // Biggest mover
  if (kp) {
    const prev = new Map(x.prevDrinks.map((d) => [d.drinkId, d.units]));
    const ids = new Set([...x.drinks.map((d) => d.drinkId), ...prev.keys()]);
    let mover: { name: string; cur: number; prev: number } | null = null;
    for (const id of ids) {
      const cur = x.drinks.find((d) => d.drinkId === id);
      const p = prev.get(id) ?? 0;
      const c = cur?.units ?? 0;
      if (Math.max(c, p) < 3) continue;
      if (!mover || Math.abs(c - p) > Math.abs(mover.cur - mover.prev)) {
        mover = { name: cur?.name ?? x.prevDrinks.find((d) => d.drinkId === id)?.name ?? id, cur: c, prev: p };
      }
    }
    if (mover && mover.cur !== mover.prev) {
      const d = fmtDelta(mover.cur, mover.prev);
      out.push({
        tone: mover.cur > mover.prev ? "good" : "warn",
        text: `Biggest mover: ${mover.name} — ${fmtNum(mover.cur)} drinks vs ${fmtNum(mover.prev)} ${x.prevLabel} (${d.text}).`,
      });
    }
  }

  // Unmapped drinks = revenue the robot could not pour
  const unmapped = x.requests.filter((r) => r.status === "UNMAPPED");
  if (unmapped.length) {
    const names = new Map<string, number>();
    for (const r of unmapped) names.set(r.toastItemName, (names.get(r.toastItemName) ?? 0) + 1);
    const [topName, topCount] = [...names.entries()].sort((a, b) => b[1] - a[1])[0];
    const lost = unmapped.reduce((s, r) => s + r.price, 0);
    out.push({
      tone: "warn",
      text: `${fmtNum(unmapped.length)} unmapped drink${unmapped.length > 1 ? "s were" : " was"} rung up in Toast (mostly "${topName}", ${fmtNum(topCount)}×) — ${fmtMoney(lost)} the robot could not pour. Map it in Drink mappings to capture this.`,
    });
  }

  // Uncertain dispatches
  const uncertain = x.requests.filter((r) => r.status === "UNCERTAIN").length;
  if (uncertain) out.push({ tone: "warn", text: `${fmtNum(uncertain)} dispatch${uncertain > 1 ? "es were" : " was"} uncertain — confirm in the robot queue that each was poured once (no double pours).` });

  // Delivery time
  if (kp && kp.avgDeliverySec && k.avgDeliverySec) {
    const d = fmtDelta(k.avgDeliverySec, kp.avgDeliverySec);
    if (Math.abs(d.ratio) >= 0.08) {
      out.push({
        tone: d.dir === "up" ? "warn" : "good",
        text: `Average order-to-delivery was ${fmtDuration(k.avgDeliverySec)}, ${d.dir === "up" ? "slower" : "faster"} than ${x.prevLabel} (${fmtDuration(kp.avgDeliverySec)}).`,
      });
    }
  }

  // Robot share
  if (k.venueRevenue) {
    const s = k.robotRevenue / k.venueRevenue;
    const ps = kp && kp.venueRevenue ? kp.robotRevenue / kp.venueRevenue : null;
    out.push({ tone: "info", text: `Robot cocktails were ${fmtPct(s, 1)} of venue sales${ps !== null ? ` (${fmtPct(ps, 1)} ${x.prevLabel})` : ""}.` });
  }

  if (k.successRate >= 0.995 && !unmapped.length) out.push({ tone: "good", text: "Every attempted drink reached the robot — a clean period." });
  return out;
}
