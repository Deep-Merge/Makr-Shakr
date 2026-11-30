import { useEffect, useRef, useState } from "react";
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

/**
 * Cinematic photo slideshow: slow cross-fade, a gentle Ken Burns drift per slide and
 * thin gold progress marks. The next photo is decoded before it is shown (no pop-in),
 * and it pauses while the tab is hidden.
 */
export function Slideshow({ slides, interval = 7000, indicators = false, indicatorClassName = "bottom-5 right-5", className, imgClassName }: {
  slides: readonly Slide[]; interval?: number; indicators?: boolean; indicatorClassName?: string; className?: string; imgClassName?: string;
}) {
  // Layers keep a stable key for their whole life, so the outgoing photo keeps its
  // drift while it fades out underneath the incoming one.
  const [layers, setLayers] = useState<{ k: number; key: number }[]>([{ k: 0, key: 0 }]);
  const seq = useRef(0);
  const n = slides.length;
  const cur = layers[layers.length - 1];

  useEffect(() => { slides.slice(0, 2).forEach((s) => decodeImage(s.src)); }, [slides]);
  useEffect(() => {
    if (n < 2 || reduced()) return;
    let alive = true;
    let t: ReturnType<typeof setTimeout>;
    const tick = () => {
      if (document.hidden) { t = setTimeout(tick, 1000); return; }
      const next = (cur.k + 1) % n;
      decodeImage(slides[next].src).then(() => {
        if (!alive) return;
        setLayers((ls) => [...ls.slice(-1), { k: next, key: ++seq.current }]);
        decodeImage(slides[(next + 1) % n].src);
      });
    };
    t = setTimeout(tick, interval);
    return () => { alive = false; clearTimeout(t); };
  }, [cur.key, cur.k, n, interval, slides]);

  const drift = `${interval + 2600}ms`;
  return (
    <div className={clsx("absolute inset-0 overflow-hidden", className)}>
      {layers.map((l) => {
        const s = slides[l.k];
        const top = l === cur;
        const fade = l.key > 0;
        return (
          <img key={l.key} src={s.src} alt={top ? s.alt : ""} draggable={false} decoding="async"
            onAnimationEnd={(e) => { if (top && e.animationName === "slideFadeIn") setLayers((ls) => ls.slice(-1)); }}
            className={clsx("absolute inset-0 h-full w-full object-cover", fade ? "slide-in-kb" : "slide-kb", imgClassName)}
            style={{ objectPosition: s.pos ?? "50% 50%", transformOrigin: ORIGINS[l.k % ORIGINS.length], animationDuration: fade ? `1.8s, ${drift}` : drift }} />
        );
      })}
      {indicators && n > 1 && (
        <div className={clsx("absolute z-[2] flex gap-1.5", indicatorClassName)} aria-hidden="true">
          {slides.map((s, k) => (
            <span key={s.src} className="h-[3px] w-6 overflow-hidden rounded-full bg-white/20">
              {k === cur.k && <span key={cur.key} className="slide-progress block h-full rounded-full bg-gold-300" style={{ animationDuration: `${interval}ms` }} />}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
