/**
 * Dashboard clock.
 *
 * "real"  — wall-clock time (always used once any domain is live).
 * "peak"  — demo clock pinned to today 9:41 PM venue time, then ticking, so a
 *           daytime demo still shows a busy Saturday-night bar. Seed-only.
 */
import { businessDateOf, localToUtc, parseBd } from "../lib/time";

export type ClockMode = "real" | "peak";
const KEY = "ic.clock";

function computeOffset(mode: ClockMode): number {
  if (mode === "real") return 0;
  const realNow = Date.now();
  const { y, m, d } = parseBd(businessDateOf(new Date(realNow)));
  const target = localToUtc(y, m, d, 21, 41).getTime();
  return target - realNow;
}

let mode: ClockMode = (typeof localStorage !== "undefined" && (localStorage.getItem(KEY) as ClockMode)) || "peak";
let offset = computeOffset(mode);

export const clock = {
  now: () => Date.now() + offset,
  date: () => new Date(Date.now() + offset),
  mode: () => mode,
  setMode(next: ClockMode) {
    mode = next;
    offset = computeOffset(next);
    localStorage.setItem(KEY, next);
  },
  /** Forced to real when live data is in play — demo time must never mix with live rows. */
  forceReal() { if (mode !== "real") { mode = "real"; offset = 0; } },
};
