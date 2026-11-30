/**
 * Browser storage can be unavailable (private windows, locked-down embeds such as a
 * published preview). When it is, swap in an in-memory stand-in so the dashboard
 * still runs; settings simply don't survive a reload. Imported first in main.tsx,
 * before any module reads storage.
 */
function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    clear: () => m.clear(),
    getItem: (k) => (m.has(k) ? m.get(k)! : null),
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => { m.delete(k); },
    setItem: (k, v) => { m.set(k, String(v)); },
  };
}

for (const name of ["localStorage", "sessionStorage"] as const) {
  let ok = false;
  try {
    const s = window[name];
    s.setItem("__ic_probe", "1");
    s.removeItem("__ic_probe");
    ok = true;
  } catch { /* blocked */ }
  if (!ok) {
    try { Object.defineProperty(window, name, { value: memoryStorage(), configurable: true }); } catch { /* ignore */ }
  }
}

export {};
