import { useId } from "react";

/**
 * InsertCoin brand mark, "Coin Slot", in gold line work on the dark UI:
 * the C opens like a coin slot, the I is the slot itself, and a minted coin
 * (milled edge, inner rim, star) is sliding in. Reads as I·C and as "insert coin".
 */
const ARC = "M69.28 71.21A33 33 0 1 1 69.28 28.79";
const TICKS = "M90.8 50L92.4 50M90.55 52.18L92.11 52.54M89.83 54.25L91.27 54.95M88.66 56.11L89.91 57.11M87.11 57.66L88.11 58.91M85.25 58.83L85.95 60.27M83.18 59.55L83.54 61.11M81 59.8L81 61.4M78.82 59.55L78.46 61.11M76.75 58.83L76.05 60.27M74.89 57.66L73.89 58.91M73.34 56.11L72.09 57.11M72.17 54.25L70.73 54.95M71.45 52.18L69.89 52.54M71.2 50L69.6 50M71.45 47.82L69.89 47.46M72.17 45.75L70.73 45.05M73.34 43.89L72.09 42.89M74.89 42.34L73.89 41.09M76.75 41.17L76.05 39.73M78.82 40.45L78.46 38.89M81 40.2L81 38.6M83.18 40.45L83.54 38.89M85.25 41.17L85.95 39.73M87.11 42.34L88.11 41.09M88.66 43.89L89.91 42.89M89.83 45.75L91.27 45.05M90.55 47.82L92.11 47.46";
const STAR = "M81 45.2l1.45 2.95 3.25.47-2.35 2.3.55 3.24L81 52.63l-2.9 1.53.55-3.24-2.35-2.3 3.25-.47z";
const INK = "#0a0b0e"; // details are cut into the coin in the page's background colour

/**
 * `animate`: a one-time intro on mount (the C draws itself, the I rises, the coin rolls into the
 * slot and the I glints). Inside a `.brand-hover` parent, hovering rolls the coin a little deeper in.
 */
export function BrandMark({ size = 48, className, title, animate = false }: { size?: number; className?: string; title?: string; animate?: boolean }) {
  const g = useId();
  const fill = `url(#${g})`;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} overflow="visible" className={[animate && "bm-anim", className].filter(Boolean).join(" ")} role={title ? "img" : undefined}
      aria-label={title} aria-hidden={title ? undefined : true} style={{ flexShrink: 0, filter: "drop-shadow(0 6px 14px rgba(216,178,106,.22))" }}>
      <defs>
        <linearGradient id={g} gradientUnits="userSpaceOnUse" x1="10" y1="12" x2="92" y2="90">
          <stop offset="0" stopColor="#f3e4c1" /><stop offset=".5" stopColor="#d8b26a" /><stop offset="1" stopColor="#a77d3c" />
        </linearGradient>
      </defs>
      <path className="bm-c" d={ARC} pathLength={1} fill="none" stroke={fill} strokeWidth="7" strokeLinecap="round" />
      <rect className="bm-i" x="39.75" y="33" width="8.5" height="34" rx="4.25" fill={fill} />
      <rect className="bm-glint" x="39.75" y="33" width="8.5" height="34" rx="4.25" fill="#fff6dc" opacity="0" />
      <g className="bm-coin"><g className="bm-nudge"><g transform="translate(81 50) scale(1.17) translate(-81 -50)">
      <circle cx="81" cy="50" r="12" fill={fill} />
      <circle cx="81" cy="50" r="8.6" fill="none" stroke={INK} strokeWidth="1.6" />
      <path d={TICKS} stroke={INK} strokeWidth=".9" />
      <path d={STAR} fill={INK} />
      </g></g></g>
    </svg>
  );
}

/** Milled coin edge (ticks) as a list of radial segments around (c, c). */
function milled(c: number, r1: number, r2: number, n: number) {
  let d = "";
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a);
    d += `M${(c + x * r1).toFixed(2)} ${(c + y * r1).toFixed(2)}L${(c + x * r2).toFixed(2)} ${(c + y * r2).toFixed(2)}`;
  }
  return d;
}
/* Nav medallion timing: the rim draws clockwise from 12 o'clock with an ease-in-out-sine curve,
   and each milled tick lights up the moment the drawing head passes it. */
const DRAW_S = 1.15, DRAW_DELAY = 0.05, N_TICKS = 40;
const RING_TICK_LINES = Array.from({ length: N_TICKS }, (_, i) => {
  const p = i / N_TICKS, a = p * Math.PI * 2 - Math.PI / 2, x = Math.cos(a), y = Math.sin(a);
  const t = Math.acos(1 - 2 * p) / Math.PI; // inverse of ease-in-out-sine: when the head reaches this tick
  return { x1: 16 + x * 12.9, y1: 16 + y * 12.9, x2: 16 + x * 14.6, y2: 16 + y * 14.6, delay: DRAW_DELAY + t * DRAW_S };
});

/**
 * The active nav icon's medallion: a minted-coin rim that draws itself from the top, following the
 * circumference, with a small spark riding the drawing head. Ticks light up as the head passes,
 * then the inner rim closes and the glow settles.
 */
export function CoinRing() {
  const g = useId();
  const stroke = `url(#${g})`;
  return (
    <svg viewBox="0 0 32 32" className="nav-coin-ring" aria-hidden overflow="visible">
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6e9c9" /><stop offset=".5" stopColor="#d8b26a" /><stop offset="1" stopColor="#8f6a32" />
        </linearGradient>
      </defs>
      <circle className="ncr-rim" cx="16" cy="16" r="15.5" pathLength={1} transform="rotate(-90 16 16)" fill="none" stroke={stroke} strokeWidth="1.1" strokeLinecap="round" />
      <g stroke={stroke} strokeWidth=".75" strokeLinecap="round">
        {RING_TICK_LINES.map((l, i) => (
          <line key={i} className="ncr-tick" x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} style={{ animationDelay: `${l.delay.toFixed(3)}s` }} />
        ))}
      </g>
      <circle className="ncr-inner" cx="16" cy="16" r="12.1" pathLength={1} transform="rotate(-90 16 16)" fill="none" stroke={stroke} strokeWidth=".55" />
      <g className="ncr-spark"><circle cx="16" cy=".5" r="1.5" fill="#fff4d6" /><circle cx="16" cy=".5" r="3.4" fill="rgba(243,228,193,.35)" /></g>
    </svg>
  );
}

const WM_TICKS = milled(500, 438, 462, 160);
/** A very faint giant minted-coin edge, used as a page watermark. */
export function CoinWatermark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1000 1000" className={className} aria-hidden fill="none" stroke="rgb(216,178,106)">
      <g className="wm-spin">
        <circle cx="500" cy="500" r="480" strokeWidth="1.2" opacity=".07" />
        <path d={WM_TICKS} strokeWidth="2" opacity=".055" />
        <circle cx="500" cy="500" r="420" strokeWidth="1" opacity=".06" />
        <circle cx="500" cy="500" r="300" strokeWidth=".8" opacity=".035" strokeDasharray="2 10" />
      </g>
    </svg>
  );
}
