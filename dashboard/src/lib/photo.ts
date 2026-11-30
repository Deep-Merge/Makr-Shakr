import { useEffect, useRef, useState } from "react";

const decoded = new Map<string, Promise<void>>();

/** Load + decode an image once (off the critical path); later shows are instant. */
export function decodeImage(src: string): Promise<void> {
  let p = decoded.get(src);
  if (!p) {
    const img = new Image();
    img.decoding = "async";
    img.src = src;
    p = (img.decode ? img.decode() : new Promise<void>((res) => { img.onload = () => res(); img.onerror = () => res(); })).catch(() => {});
    decoded.set(src, p);
  }
  return p;
}

/**
 * Keeps the current photo on screen until the next one is decoded, then fades the
 * new one in on top (no black gap, no decode stall mid-animation). Old layers are
 * dropped once the fade finishes. An empty src means "no photo".
 */
export function usePhotoCrossfade(src: string) {
  const [layers, setLayers] = useState<{ src: string; key: number; fade: boolean }[]>(() => [{ src, key: 0, fade: false }]);
  const seq = useRef(0);
  useEffect(() => {
    if (layers[layers.length - 1]?.src === src) return;
    let cancelled = false;
    (src ? decodeImage(src) : Promise.resolve()).then(() => {
      if (cancelled) return;
      setLayers((ls) => [...ls.slice(-1), { src, key: ++seq.current, fade: true }]);
    });
    return () => { cancelled = true; };
  }, [src]); // eslint-disable-line react-hooks/exhaustive-deps
  const settle = () => setLayers((ls) => (ls.length > 1 ? ls.slice(-1) : ls));
  return { layers, settle };
}
