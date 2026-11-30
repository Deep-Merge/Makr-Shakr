/**
 * Page scrolling helpers — native browser scrolling only.
 *
 * Native scroll runs on the browser's compositor thread: it responds on the next
 * frame and never stalls when JavaScript is busy. (A JS smooth-scroll library was
 * tried and removed: it added ~215 ms of glide per wheel notch and froze whenever
 * a page was computing.)
 */

export function initSmoothScroll(): () => void {
  return () => {};
}

export const scroller = {
  toTop() {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  },
  /** Freeze page scroll while an overlay is open. `scrollbar-gutter: stable` keeps the
   *  scrollbar's space reserved, so the page never shifts sideways on open/close. */
  lock() { document.documentElement.style.overflow = "hidden"; },
  unlock() { document.documentElement.style.overflow = ""; },
  onScroll(cb: (y: number) => void): () => void {
    let ticking = false;
    const h = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => { ticking = false; cb(window.scrollY); });
    };
    cb(window.scrollY);
    window.addEventListener("scroll", h, { passive: true });
    return () => window.removeEventListener("scroll", h);
  },
};
