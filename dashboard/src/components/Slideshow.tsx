import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import clsx from "clsx";
import { decodeImage } from "../lib/photo";

const BASE = import.meta.env.BASE_URL;
export const img = (path: string) => `${BASE}images/${path}`;

/** Curated Makr Shakr photography (makrshakr.com) plus InsertCoin's own concept shot. */
export const PHOTOS = {
  insertcoin: { src: img("brand/makr-shakr-robot.jpg"), alt: "The Makr Shakr robotic bar at InsertCoin" },
  gripper: { src: img("makr/gripper-splash.jpg"), alt: "Robot gripper mixing a red cocktail", pos: "60% 50%" },
  cheers: { src: img("makr/robot-cheers-red.jpg"), alt: "Robot arm toasting with a guest", pos: "35% 50%" },
  casino: { src: img("makr/toni-casino-bar.jpg"), alt: "Makr Shakr Toni in a gold-lit lounge", pos: "45% 50%" },
  crowd: { src: img("makr/bar-crowd-event.jpg"), alt: "Guests at a Makr Shakr robot bar", pos: "50% 35%" },
  lounge: { src: img("makr/toni-luxury-venue.jpg"), alt: "Two-arm robot bar in a luxury lounge" },
  club: { src: img("makr/veloce-dance-club.jpg"), alt: "Robot bar in a dance club" },
  airport: { src: img("makr/compatto-airport.jpg"), alt: "Compact robot bar in an airport" },
  prototype: { src: img("makr/first-prototype-arms.jpg"), alt: "The first Makr Shakr robot arms", pos: "50% 60%" },
} as const;

export interface Slide { src: string; alt: string; pos?: string }

// Each slide drifts toward a different corner so the motion never feels repetitive.
const ORIGINS = ["30% 40%", "70% 35%", "55% 70%", "35% 65%", "65% 55%"];
const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

type Dir = 1 | -1;
interface Layer { k: number; key: number; dir: Dir | 0 }

/**
 * Cinematic photo slideshow.
 *  - Change: the new photo glides in from the side it comes from (a short parallax
 *    slide with a soft fade) while the old one eases back and dims underneath.
 *  - Each photo drifts gently while it is on screen.
 *  - Optional prev/next buttons and clickable gold progress marks.
 *  - The next photo is decoded before it is shown; autoplay pauses while the tab is
 *    hidden or the pointer rests on a control.
 */
export function Slideshow({ slides, interval = 7000, indicators = false, controls = false, indicatorClassName = "bottom-5 right-5", className }: {
  slides: readonly Slide[]; interval?: number; indicators?: boolean; controls?: boolean; indicatorClassName?: string; className?: string;
}) {
  const [layers, setLayers] = useState<Layer[]>([{ k: 0, key: 0, dir: 0 }]);
  const seq = useRef(0);
  const hold = useRef(false);
  const n = slides.length;
  const cur = layers[layers.length - 1];

  const go = useCallback((to: number, dir: Dir) => {
    const k = ((to % n) + n) % n;
    decodeImage(slides[k].src).then(() => {
      setLayers((ls) => {
        const top = ls[ls.length - 1];
        if (top.k === k) return ls;
        return [top, { k, key: ++seq.current, dir }];
      });
      decodeImage(slides[(k + dir + n) % n].src);
    });
  }, [n, slides]);

  useEffect(() => { slides.slice(0, 2).forEach((s) => decodeImage(s.src)); }, [slides]);
  useEffect(() => {
    if (n < 2 || reduced()) return;
    let t: ReturnType<typeof setTimeout>;
    const tick = () => {
      if (document.hidden || hold.current) { t = setTimeout(tick, 800); return; }
      go(cur.k + 1, 1);
    };
    t = setTimeout(tick, interval);
    return () => clearTimeout(t);
  }, [cur.key, cur.k, n, interval, go]);

  const drift = `${interval + 3000}ms`;
  const holdOn = () => { hold.current = true; };
  const holdOff = () => { hold.current = false; };
  const ctl = "pointer-events-auto grid h-10 w-10 place-items-center rounded-full bg-black/35 text-white/85 ring-1 ring-white/15 backdrop-blur-md transition duration-300 hover:bg-black/55 hover:text-white hover:ring-white/30 active:scale-95";
  return (
    <div className={clsx("absolute inset-0 overflow-hidden bg-ink-950", className)}>
      {layers.map((l) => {
        const s = slides[l.k];
        const top = l === cur;
        // The outgoing photo moves the opposite way to the incoming one.
        const motion = top ? (l.dir === 1 ? "slide-enter-next" : l.dir === -1 ? "slide-enter-prev" : "")
          : (cur.dir === 1 ? "slide-exit-next" : cur.dir === -1 ? "slide-exit-prev" : "");
        return (
          <div key={l.key} className={clsx("absolute inset-0", motion)}
            onAnimationEnd={(e) => { if (top && e.target === e.currentTarget) setLayers((ls) => ls.slice(-1)); }}>
            <img src={s.src} alt={top ? s.alt : ""} draggable={false} decoding="async"
              className="slide-drift absolute inset-0 h-full w-full object-cover"
              style={{ objectPosition: s.pos ?? "50% 50%", transformOrigin: ORIGINS[l.k % ORIGINS.length], animationDuration: drift }} />
          </div>
        );
      })}

      {controls && n > 1 && (
        <div className="pointer-events-none absolute inset-y-0 left-4 right-4 z-[3] flex items-center justify-between">
          <button type="button" aria-label="Previous photo" className={ctl} onClick={() => go(cur.k - 1, -1)}
            onPointerEnter={holdOn} onPointerLeave={holdOff}><ChevronLeft size={18} /></button>
          <button type="button" aria-label="Next photo" className={ctl} onClick={() => go(cur.k + 1, 1)}
            onPointerEnter={holdOn} onPointerLeave={holdOff}><ChevronRight size={18} /></button>
        </div>
      )}

      {indicators && n > 1 && (
        <div className={clsx("absolute z-[3] flex items-center gap-1", indicatorClassName)}>
          {slides.map((s, k) => (
            <button key={s.src} type="button" aria-label={`Photo ${k + 1} of ${n}`} aria-current={k === cur.k ? "true" : undefined}
              onClick={() => k !== cur.k && go(k, k > cur.k ? 1 : -1)} className="group/dot grid h-5 place-items-center px-0.5">
              <span className={clsx("block h-[3px] overflow-hidden rounded-full bg-white/25 transition-all duration-500 ease-lux group-hover/dot:bg-white/45", k === cur.k ? "w-8" : "w-4")}>
                {k === cur.k && <span key={cur.key} className="slide-progress block h-full rounded-full bg-gold-300" style={{ animationDuration: `${interval}ms` }} />}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
