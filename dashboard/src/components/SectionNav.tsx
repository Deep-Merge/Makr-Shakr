import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import clsx from "clsx";
import { scroller } from "../lib/scroll";

export interface NavSection { id: string; label: string; icon: LucideIcon }

const OFFSET = 96; // sticky header height + breathing room
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const easeOutQuint = (t: number) => 1 - Math.pow(1 - t, 5);

/**
 * Sticky in-page section menu:
 *  - highlights the section currently in view (scroll-spy), with a gliding gold pill
 *  - clicking eases the page to that section (short, quick-out curve), and the
 *    target card gets a soft gold glow on arrival
 *  - any wheel / touch / key input cancels the glide instantly
 */
export function SectionNav({ sections }: { sections: readonly NavSection[] }) {
  const [active, setActive] = useState(sections[0]?.id);
  const target = useRef<string | null>(null); // while gliding, hold the highlight on the destination
  const raf = useRef(0);
  const list = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ top: number; height: number } | null>(null);

  // Scroll-spy: the active section is the last one whose top has passed the header line.
  useEffect(() => scroller.onScroll((y) => {
    if (target.current) return;
    const atBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 4;
    let cur = sections[0]?.id;
    for (const s of sections) {
      const el = document.getElementById(s.id);
      if (el && el.getBoundingClientRect().top - OFFSET - 8 <= 0) cur = s.id;
    }
    if (atBottom) cur = sections[sections.length - 1].id;
    setActive(cur);
  }), [sections]);

  // Gliding pill follows the active item.
  useLayoutEffect(() => {
    const el = list.current?.querySelector<HTMLElement>(`[data-id="${active}"]`);
    if (el) setPill({ top: el.offsetTop, height: el.offsetHeight });
  }, [active]);

  const cancel = useCallback(() => { cancelAnimationFrame(raf.current); target.current = null; }, []);
  useEffect(() => {
    const stop = () => { if (target.current) cancel(); };
    window.addEventListener("wheel", stop, { passive: true });
    window.addEventListener("touchstart", stop, { passive: true });
    window.addEventListener("keydown", stop);
    return () => {
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchstart", stop);
      window.removeEventListener("keydown", stop);
      cancelAnimationFrame(raf.current);
    };
  }, [cancel]);

  const go = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    cancel();
    setActive(id);
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const from = window.scrollY;
    const to = Math.max(0, Math.min(max, from + el.getBoundingClientRect().top - OFFSET));
    const dist = Math.abs(to - from);
    const arrive = () => {
      target.current = null;
      el.classList.remove("section-flash");
      void el.offsetWidth; // restart the animation if clicked twice
      el.classList.add("section-flash");
    };
    if (dist < 2 || reduced()) { window.scrollTo({ top: to, behavior: "instant" as ScrollBehavior }); arrive(); return; }
    target.current = id;
    const dur = Math.min(720, 380 + dist * 0.18); // short hops feel snappy, long ones still glide
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / dur);
      window.scrollTo({ top: from + (to - from) * easeOutQuint(t), behavior: "instant" as ScrollBehavior });
      if (t < 1) raf.current = requestAnimationFrame(step);
      else arrive();
    };
    raf.current = requestAnimationFrame(step);
  };

  return (
    <nav className="no-print hidden lg:block" aria-label="Settings sections">
      <div ref={list} className="sticky top-24">
        <div className="pointer-events-none absolute inset-x-0 top-0 rounded-xl border border-gold-400/20 bg-gradient-to-r from-gold-400/[0.12] to-gold-400/[0.03] transition-[transform,height,opacity] duration-300 ease-lux"
          style={{ transform: `translateY(${pill?.top ?? 0}px)`, height: pill?.height ?? 0, opacity: pill ? 1 : 0 }}>
          <span className="absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-r-full bg-gold-300 shadow-[0_0_10px_rgba(216,178,106,.7)]" />
        </div>
        <div className="relative space-y-1">
          {sections.map((s) => {
            const on = s.id === active;
            return (
              <button key={s.id} type="button" data-id={s.id} onClick={() => go(s.id)} aria-current={on ? "true" : undefined}
                className={clsx("flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition-colors duration-200",
                  on ? "font-medium text-white" : "text-ink-300 hover:bg-white/[0.03] hover:text-ink-100")}>
                <s.icon size={15} className={clsx("transition-colors duration-200", on ? "text-gold-300" : "text-ink-400")} />
                {s.label}
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
