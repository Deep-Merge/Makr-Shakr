/**
 * Inertial page scrolling (Lenis). One instance for the whole app.
 * Disabled for prefers-reduced-motion — the browser's native scroll is used instead.
 * Nested scroll areas (drawers, tables, the phone preview) keep native scrolling.
 */
import Lenis from "lenis";
import { reducedMotion } from "./motion";

let lenis: Lenis | null = null;

export function initSmoothScroll(): () => void {
  if (lenis || reducedMotion()) return () => {};
  lenis = new Lenis({
    autoRaf: true,
    lerp: 0.085, // lower = silkier glide
    wheelMultiplier: 0.95,
    smoothWheel: true,
    syncTouch: false, // keep native momentum on touch devices
    allowNestedScroll: true,
  });
  return () => { lenis?.destroy(); lenis = null; };
}

export const scroller = {
  toTop(immediate = true) {
    if (lenis) lenis.scrollTo(0, { immediate, force: true });
    else window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  },
  /** Freeze page scroll while an overlay is open. */
  lock() { lenis?.stop(); document.documentElement.style.overflow = "hidden"; },
  unlock() { lenis?.start(); document.documentElement.style.overflow = ""; },
  onScroll(cb: (y: number) => void): () => void {
    if (lenis) {
      const handler = ({ scroll }: { scroll: number }) => cb(scroll);
      lenis.on("scroll", handler);
      return () => lenis?.off("scroll", handler);
    }
    const h = () => cb(window.scrollY);
    window.addEventListener("scroll", h, { passive: true });
    return () => window.removeEventListener("scroll", h);
  },
};
