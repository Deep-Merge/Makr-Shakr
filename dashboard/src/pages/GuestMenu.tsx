import { useMemo, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Ban, Check, Download, Eye, Globe, QrCode, Smartphone, Tag, Percent, Printer } from "lucide-react";
import { api } from "../data/api";
import type { DrinkCategory } from "../data/types";
import { CATEGORY_COLORS } from "../data/seed/catalog";
import { useApi, useLocalState } from "../lib/hooks";
import { downloadFile } from "../lib/analytics";
import { fmtNum } from "../lib/format";
import { Card, CardHeader, ErrorNote, PageHeader, Skeleton, Toggle } from "../components/ui";
import { Pill } from "../components/status";
import { PhonePreview, type GuestSettings } from "./guest/PhonePreview";

/** Planned public address for the guest menu — not hosted yet. */
const PUBLIC_URL = "https://menu.insertcoin.bar/olympia";
const QR_FG = "#090d16";
const QR_BG = "#e6c88e";

const DEFAULT_SETTINGS: GuestSettings = { hidden: [], showPrices: true, showAbv: true };

export default function GuestMenu() {
  const catalog = useApi(() => api.catalog(), []);
  const venue = useApi(() => api.venue(), []);
  const [stored, setSettings] = useLocalState<GuestSettings>("ic.guest.settings", DEFAULT_SETTINGS);
  const settings: GuestSettings = { ...DEFAULT_SETTINGS, ...stored };
  const qrRef = useRef<HTMLDivElement>(null);
  const [downloaded, setDownloaded] = useState(false);

  const drinks = catalog.data ?? [];
  const categories = useMemo(() => {
    const m = new Map<DrinkCategory, { total: number; enabled: number }>();
    for (const d of drinks) {
      const e = m.get(d.category) ?? { total: 0, enabled: 0 };
      e.total++; if (d.enabled) e.enabled++;
      m.set(d.category, e);
    }
    return [...m.entries()];
  }, [drinks]);
  const visibleCount = drinks.filter((d) => d.enabled && !settings.hidden.includes(d.category)).length;
  const eightySixed = drinks.filter((d) => !d.enabled).length;

  const setCategory = (c: DrinkCategory, shown: boolean) =>
    setSettings({ ...settings, hidden: shown ? settings.hidden.filter((h) => h !== c) : [...settings.hidden, c] });

  function downloadQr() {
    const svg = qrRef.current?.querySelector("svg");
    if (!svg) return;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("width", "1024");
    clone.setAttribute("height", "1024");
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(clone)}`;
    downloadFile("insertcoin-guest-menu-qr.svg", xml, "image/svg+xml");
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 2500);
  }

  const venueName = venue.data?.name ?? "InsertCoin";

  return (
    <div className="space-y-6">
      <PageHeader title="Guest QR Menu" sub="A browse-only cocktail menu guests open from a QR code on the table" />

      <div className="flex items-start gap-3 rounded-2xl border border-gold-400/25 bg-gold-400/[0.06] px-5 py-4 animate-rise">
        <Ban size={18} className="mt-0.5 shrink-0 text-gold-300" />
        <div className="text-sm text-ink-200">
          <span className="font-semibold text-ink-100">Browse only — guests can't order from their phone.</span> Orders stay with staff in Toast.
          <span className="mt-0.5 block text-xs text-ink-300">No cart, no checkout and nothing on this menu can send a drink to the robot.</span>
        </div>
      </div>

      {catalog.error && <ErrorNote error={catalog.error} onRetry={catalog.reload} />}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_440px]">
        {/* Settings */}
        <div className="space-y-4">
          <Card>
            <CardHeader title="Public link & QR code" sub="Print it on table tents and coasters" icon={<QrCode size={16} />} domain="catalog" />
            <div className="flex flex-col gap-5 sm:flex-row">
              <div ref={qrRef} className="shrink-0 self-center rounded-2xl p-3 shadow-glow" style={{ background: QR_BG }}>
                <QRCodeSVG value={PUBLIC_URL} size={168} fgColor={QR_FG} bgColor={QR_BG} level="M" marginSize={1} title={`${venueName} guest menu`} />
              </div>
              <div className="min-w-0 flex-1 space-y-4">
                <div>
                  <div className="label mb-1.5">Public URL</div>
                  <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-ink-900/80 px-3 py-2">
                    <Globe size={15} className="shrink-0 text-ink-400" />
                    <span className="truncate font-mono text-sm text-ink-100">{PUBLIC_URL}</span>
                    <Pill tone="info" className="ml-auto shrink-0">Planned</Pill>
                  </div>
                  <p className="mt-1.5 text-xs text-ink-300">This address isn't live yet. The QR code already points to it, so printed material keeps working once the page is hosted.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button className="btn-primary" onClick={downloadQr}>
                    {downloaded ? <Check size={15} /> : <Download size={15} />} {downloaded ? "Downloaded" : "Download QR (SVG)"}
                  </button>
                </div>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="What guests see" sub="Saved on this device" icon={<Eye size={16} />}
              right={catalog.data && <span className="text-xs text-ink-300">{fmtNum(visibleCount)} drinks shown</span>} />
            <div className="space-y-1">
              <div className="label mb-2">Categories</div>
              {!catalog.data && Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="mb-2 h-10" />)}
              {categories.map(([c, n]) => {
                const shown = !settings.hidden.includes(c);
                return (
                  <div key={c} className="flex items-center justify-between gap-3 rounded-xl px-3 py-2 hover:bg-white/[0.02]">
                    <span className="flex items-center gap-2.5 text-sm text-ink-100">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: CATEGORY_COLORS[c] }} />{c}
                      <span className="text-xs text-ink-400">{fmtNum(n.enabled)} on menu{n.total > n.enabled ? ` · ${fmtNum(n.total - n.enabled)} 86'd` : ""}</span>
                    </span>
                    <Toggle checked={shown} onChange={(v) => setCategory(c, v)} label={`Show ${c}`} />
                  </div>
                );
              })}
              <div className="divider !my-3" />
              <div className="flex items-center justify-between gap-3 rounded-xl px-3 py-2">
                <span className="flex items-center gap-2.5 text-sm text-ink-100"><Tag size={15} className="text-ink-300" />Show prices</span>
                <Toggle checked={settings.showPrices} onChange={(v) => setSettings({ ...settings, showPrices: v })} label="Show prices" />
              </div>
              <div className="flex items-center justify-between gap-3 rounded-xl px-3 py-2">
                <span className="flex items-center gap-2.5 text-sm text-ink-100"><Percent size={15} className="text-ink-300" />Show ABV</span>
                <Toggle checked={settings.showAbv} onChange={(v) => setSettings({ ...settings, showAbv: v })} label="Show ABV" />
              </div>
            </div>
            {catalog.data && eightySixed > 0 && (
              <p className="mt-3 text-xs text-ink-300">{fmtNum(eightySixed)} 86'd {eightySixed === 1 ? "drink is" : "drinks are"} hidden automatically — manage them on the Cocktail Menu page.</p>
            )}
          </Card>

          <Card>
            <CardHeader title="Table-tent preview" sub="Print-ready card for tables and the bar top" icon={<Printer size={16} />} />
            <div className="grid place-items-center rounded-2xl bg-[radial-gradient(circle_at_50%_0%,rgba(216, 178, 106,0.10),transparent_70%)] py-6">
              <div className="w-[260px] rounded-[22px] border border-gold-400/30 bg-gradient-to-b from-ink-850 to-ink-950 p-6 text-center shadow-2xl">
                <div className="font-display text-2xl font-bold tracking-[0.18em] text-white">
                  INSERT<span className="gold-text">COIN</span>
                </div>
                <div className="mt-0.5 text-[10px] uppercase tracking-[0.3em] text-ink-300">{venue.data?.tagline ?? "Robotic Cocktail Bar"}</div>
                <div className="mx-auto mt-5 w-fit rounded-xl p-2.5" style={{ background: QR_BG }}>
                  <QRCodeSVG value={PUBLIC_URL} size={132} fgColor={QR_FG} bgColor={QR_BG} level="M" marginSize={0} />
                </div>
                <div className="mt-4 font-display text-[15px] font-semibold leading-snug text-white">Scan to explore our robot cocktails</div>
                <div className="mt-2 text-[10px] leading-relaxed text-ink-300">Order with your server · 21+ only</div>
              </div>
            </div>
          </Card>
        </div>

        {/* Phone */}
        <div className="xl:sticky xl:top-6 xl:self-start">
          <div className="mb-3 flex items-center justify-center gap-2 text-xs text-ink-300">
            <Smartphone size={14} /> Live preview — tap a drink to see details
          </div>
          <PhonePreview drinks={drinks} venue={venue.data} settings={settings} loading={!catalog.data} />
        </div>
      </div>
    </div>
  );
}
