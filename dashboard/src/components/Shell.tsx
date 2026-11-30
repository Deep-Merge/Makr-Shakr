import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import clsx from "clsx";
import { PHOTOS, Slideshow } from "./Slideshow";

const SIDEBAR_SLIDES = [PHOTOS.lounge, PHOTOS.club, PHOTOS.airport, PHOTOS.cheers];
import {
  LayoutDashboard, ListOrdered, Martini, GitCompareArrows, BarChart3, Bot, BellRing, FileText, QrCode, Settings,
  ChevronDown, Bell, Menu, X, MapPin, Clock, Building2, Plus, Check, LogOut,
} from "lucide-react";
import { api } from "../data/api";
import { clock } from "../data/clock";
import { signOut, useSession } from "../data/auth";
import { useApi, useNow } from "../lib/hooks";
import { fmtAgo, fmtBdLong } from "../lib/format";
import { businessDateOf } from "../lib/time";
import { SEVERITY_META, Pill } from "./status";
import { Dot } from "./ui";
import { useStagger } from "../lib/motion";
import { initSmoothScroll, scroller } from "../lib/scroll";

const NAV = [
  { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/orders", label: "Live Orders", icon: ListOrdered, badge: "orders" as const },
  { to: "/menu", label: "Cocktail Menu", icon: Martini },
  { to: "/mappings", label: "Mapping Center", icon: GitCompareArrows, badge: "mappings" as const },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/robot", label: "Robot & Health", icon: Bot },
  { to: "/alerts", label: "Alerts", icon: BellRing, badge: "alerts" as const },
  { to: "/reports", label: "Reports", icon: FileText },
  { to: "/guest-menu", label: "Guest QR Menu", icon: QrCode },
  { to: "/settings", label: "Settings", icon: Settings },
];

function Logo() {
  return (
    <div className="flex items-center gap-3.5 px-2">
      <div className="relative grid h-11 w-11 place-items-center rounded-2xl"
        style={{ background: "linear-gradient(145deg, #f1e1bd 0%, #d8b26a 45%, #8f6b31 100%)", boxShadow: "0 1px 0 rgba(255,255,255,.5) inset, 0 12px 28px -12px rgba(216,178,106,.7)" }}>
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-ink-950" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <circle cx="12" cy="12" r="8" /><path d="M10 8.5v7M14 8.5v7" />
        </svg>
      </div>
      <div className="leading-none">
        <div className="font-serif text-[26px] font-semibold tracking-tight text-white">Insert<span className="gold-text italic">Coin</span></div>
        <div className="mt-1.5 whitespace-nowrap text-[8px] font-semibold uppercase tracking-[0.3em] text-ink-400">Robotic Cocktail Bar</div>
      </div>
    </div>
  );
}

function Sidebar({ onNavigate, counts }: { onNavigate?: () => void; counts: Record<string, number> }) {
  const loc = useLocation();
  const navRef = useRef<HTMLElement>(null);
  const [ind, setInd] = useState<{ top: number; height: number } | null>(null);
  useLayoutEffect(() => {
    const el = navRef.current?.querySelector<HTMLElement>('a[aria-current="page"]');
    setInd(el ? { top: el.offsetTop, height: el.offsetHeight } : null);
  }, [loc.pathname]);
  return (
    <div className="relative z-[1] flex h-full flex-col">
      <div className="px-4 pb-8 pt-7"><Logo /></div>
      <div className="px-6 pb-2 text-[9.5px] font-semibold uppercase tracking-[0.3em] text-ink-500">Console</div>
      <nav ref={navRef} className="relative flex-1 space-y-0.5 overflow-y-auto px-3">
        {ind && (
          <span aria-hidden className="pointer-events-none absolute left-3 right-3 rounded-xl transition-all duration-200 ease-lux"
            style={{ top: ind.top, height: ind.height, background: "linear-gradient(90deg, rgba(216,178,106,.13), rgba(216,178,106,.02) 70%, transparent)", boxShadow: "inset 0 0 0 1px rgba(216,178,106,.14)" }}>
            <span className="absolute left-0 top-1/2 h-5 w-[2px] -translate-y-1/2 rounded-full bg-gold-300 shadow-[0_0_10px_rgba(216,178,106,.9)]" />
          </span>
        )}
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            onClick={onNavigate}
            className={({ isActive }) => clsx(
              "group relative z-10 flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13.5px] font-medium",
              isActive ? "text-white" : "text-ink-300 hover:bg-white/[0.03] hover:text-ink-100",
            )}
          >
            {({ isActive }) => (
              <>
                <n.icon size={17} strokeWidth={1.75} className={clsx("transition-colors duration-200", isActive ? "text-gold-300" : "text-ink-400 group-hover:text-ink-200")} />
                <span className="flex-1 transition-transform duration-200 ease-lux group-hover:translate-x-0.5">{n.label}</span>
                {n.badge && counts[n.badge] > 0 && (
                  <span className={clsx("min-w-[20px] rounded-full px-1.5 py-px text-center text-[10px] font-semibold tabular-nums",
                    n.badge === "alerts" ? "bg-bad/15 text-bad ring-1 ring-bad/25" : n.badge === "mappings" ? "bg-warn/15 text-warn ring-1 ring-warn/25" : "bg-white/[0.07] text-ink-200")}>
                    {counts[n.badge]}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="group m-3 overflow-hidden rounded-[20px] ring-1 ring-white/[0.06]">
        <div className="relative h-40">
          <Slideshow slides={SIDEBAR_SLIDES} interval={6000} />
          <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/55 to-transparent" />
          <div className="absolute bottom-4 left-4 right-4">
            <div className="font-serif text-xl font-semibold leading-tight text-white">Great drinks.<br /><span className="italic text-gold-200">Better times.</span></div>
            <div className="mt-2 text-[9px] font-semibold uppercase tracking-[0.3em] text-ink-300">Powered by Makr Shakr</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function LocationSwitcher() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  return (
    <div className="relative" ref={ref}>
      <button className="btn-ghost !rounded-xl !py-2" onClick={() => setOpen(!open)}>
        <MapPin size={15} className="text-gold-300" />
        <span className="hidden sm:inline">InsertCoin · Olympia</span>
        <ChevronDown size={14} className="text-ink-300" />
      </button>
      {open && (
        <div className="card pop-in absolute left-0 z-40 mt-2 w-72 p-2" style={{ transformOrigin: "top left" }}>
          <div className="label px-2 pb-1.5 pt-1">Locations</div>
          <button className="flex w-full items-center gap-3 rounded-xl bg-white/[0.04] px-3 py-2.5 text-left">
            <Building2 size={16} className="text-gold-300" />
            <div className="flex-1"><div className="text-sm font-medium text-white">InsertCoin Olympia</div><div className="text-xs text-ink-300">Seattle-021 robot · Toast</div></div>
            <Check size={15} className="text-gold-300" />
          </button>
          <button disabled className="mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left opacity-60">
            <Plus size={16} />
            <div className="flex-1"><div className="text-sm font-medium">Add location</div><div className="text-xs text-ink-300">Multi-location phase</div></div>
          </button>
        </div>
      )}
    </div>
  );
}

function Notifications() {
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const q = useApi(() => api.alerts(), [], { refreshMs: 20000 });
  const now = useNow(15000);
  const open_ = (q.data ?? []).filter((a) => !a.resolvedAt);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  return (
    <div className="relative" ref={ref}>
      <button className="btn-ghost no-sheen relative !overflow-visible !rounded-xl !p-2.5" onClick={() => setOpen(!open)} aria-label={`Notifications${open_.length ? ` (${open_.length})` : ""}`}>
        <Bell size={17} />
        {open_.length > 0 && (
          <span className="absolute -right-1.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-bad px-1 text-[10px] font-bold leading-none tabular-nums text-white shadow-[0_2px_8px_-2px_rgba(248,113,113,.7)] ring-2 ring-[#07080b]">
            {open_.length > 9 ? "9+" : open_.length}
          </span>
        )}
      </button>
      {open && (
        <div className="card pop-in absolute right-0 z-40 mt-2 w-[360px] overflow-hidden p-0">
          <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
            <div className="font-display text-sm font-semibold">Needs attention</div>
            <button className="text-xs text-gold-300 hover:underline" onClick={() => { setOpen(false); nav("/alerts"); }}>View all</button>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {open_.length === 0 && <div className="px-4 py-8 text-center text-sm text-ink-300">All clear. Nothing needs attention.</div>}
            {open_.slice(0, 8).map((a) => (
              <button key={a.id} onClick={() => { setOpen(false); nav(a.link ?? "/alerts"); }} className="flex w-full gap-3 border-b border-white/[0.04] px-4 py-3 text-left hover:bg-white/[0.03]">
                <Pill tone={SEVERITY_META[a.severity].tone} className="mt-0.5 h-fit">{SEVERITY_META[a.severity].label}</Pill>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-ink-100">{a.title}</div>
                  <div className="line-clamp-2 text-xs text-ink-300">{a.detail}</div>
                  <div className="mt-1 text-[11px] text-ink-400">{fmtAgo(a.at, now)}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function VenueClock() {
  const now = useNow(1000);
  const d = new Date(now);
  const time = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hour: "numeric", minute: "2-digit" }).format(d);
  return (
    <div className="hidden items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-1.5 md:flex">
      <Clock size={15} className="text-ink-300" />
      <div className="leading-tight">
        <div className="text-sm font-semibold tabular-nums text-white">{time}</div>
        <div className="text-[10px] text-ink-300">{fmtBdLong(businessDateOf(d)).replace(/, \d{4}$/, "")} · PT</div>
      </div>
      {clock.mode() === "peak" && <span className="chip border-gold-400/30 bg-gold-400/10 text-[10px] text-gold-300" title="Demo clock — change in Settings">Demo clock</span>}
    </div>
  );
}

const ROLE_LABEL = { owner: "Owner", manager: "Manager", bar: "Bar staff" } as const;

function UserMenu() {
  const session = useSession();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  if (!session) return null;
  const initials = session.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(!open)} className="flex items-center gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.03] py-1 pl-1 pr-2.5 hover:border-white/[0.14] hover:bg-white/[0.05]">
        <span className="grid h-8 w-8 place-items-center rounded-lg font-display text-sm font-bold text-ink-950" style={{ background: session.avatarColor }}>{initials}</span>
        <span className="hidden text-left leading-tight sm:block">
          <span className="block text-sm font-semibold text-white">{session.name}</span>
          <span className="block text-[10px] text-ink-300">{ROLE_LABEL[session.role]}</span>
        </span>
        <ChevronDown size={14} className={clsx("text-ink-400 transition-transform duration-200", open && "rotate-180")} />
      </button>
      {open && (
        <div className="card pop-in absolute right-0 z-40 mt-2 w-64 overflow-hidden p-0">
          <div className="border-b border-white/[0.06] px-4 py-3">
            <div className="text-sm font-semibold text-white">{session.name}</div>
            <div className="truncate text-xs text-ink-300">{session.email}</div>
          </div>
          <div className="p-1.5">
            <button onClick={() => { setOpen(false); nav("/settings"); }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-ink-200 hover:bg-white/[0.05] hover:text-white">
              <Settings size={15} /> Settings
            </button>
            <button onClick={() => { setOpen(false); signOut(); nav("/login", { replace: true }); }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-ink-200 hover:bg-bad/[0.08] hover:text-bad">
              <LogOut size={15} /> Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Shell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const loc = useLocation();
  const alerts = useApi(() => api.alerts(), [], { refreshMs: 30000 });
  const mappings = useApi(() => api.mappings(), [loc.pathname], {});
  const robot = useApi(() => api.robot(), [], { refreshMs: 10000 });
  const counts = {
    alerts: (alerts.data ?? []).filter((a) => !a.resolvedAt && a.severity !== "info").length,
    mappings: (mappings.data ?? []).filter((m) => m.status === "unmapped" || m.status === "pending").length,
    orders: robot.data?.queue.length ?? 0,
  };
  useEffect(() => initSmoothScroll(), []);
  useLayoutEffect(() => { setMobileOpen(false); scroller.toTop(); }, [loc.pathname]);
  const pageRef = useStagger(loc.pathname);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => scroller.onScroll((y) => setScrolled(y > 8)), []);

  return (
    <div className="flex min-h-full">
      <div key={"progress" + loc.pathname} className="route-progress no-print" />
      {/* Page ambience: a faint robot-bar photograph glowing from the top right, behind everything */}
      <div aria-hidden className="ambient-photo no-print !fixed -z-10 !left-auto h-[640px] w-[min(1100px,70vw)] opacity-[0.085]"
        style={{ backgroundImage: `url(${PHOTOS.crowd.src})`, backgroundPosition: "50% 30%",
          maskImage: "radial-gradient(ellipse 75% 85% at 85% 0%,#000 0%,rgba(0,0,0,.5) 45%,transparent 75%)",
          WebkitMaskImage: "radial-gradient(ellipse 75% 85% at 85% 0%,#000 0%,rgba(0,0,0,.5) 45%,transparent 75%)" }} />
      <aside className="no-print sticky top-0 hidden h-screen w-[264px] shrink-0 overflow-hidden border-r border-white/[0.045] bg-gradient-to-b from-ink-950/80 to-black/80 backdrop-blur-xl lg:block">
        {/* Faint robot photograph behind the logo, fading out down the rail */}
        <div className="ambient-photo opacity-[0.16]" style={{ backgroundImage: `url(${PHOTOS.casino.src})`, backgroundPosition: "62% 30%",
          maskImage: "linear-gradient(180deg,#000 0%,rgba(0,0,0,.55) 18%,transparent 42%)", WebkitMaskImage: "linear-gradient(180deg,#000 0%,rgba(0,0,0,.55) 18%,transparent 42%)" }} />
        <Sidebar counts={counts} />
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="overlay-in absolute inset-0 bg-black/75" onClick={() => setMobileOpen(false)} />
          <aside className="relative h-full w-[280px] border-r border-white/10 bg-ink-950" style={{ animation: "slideInLeft .55s var(--ease-lux) both" }}>
            <button className="btn-ghost btn-sm absolute right-3 top-3 !rounded-full !p-2" onClick={() => setMobileOpen(false)}><X size={15} /></button>
            <Sidebar counts={counts} onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className={clsx("no-print sticky top-0 z-30 flex items-center gap-3 px-4 py-3.5 transition-[background-color,border-color,box-shadow] duration-200 ease-lux sm:px-6 lg:px-10",
          scrolled ? "border-b border-white/[0.06] bg-[#07080b]/[0.97] shadow-[0_12px_30px_-20px_rgba(0,0,0,.9)]" : "border-b border-transparent bg-transparent")}>
          <button className="btn-ghost !p-2 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Menu"><Menu size={18} /></button>
          <LocationSwitcher />
          {robot.data && (
            <div className="hidden items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2 text-xs xl:flex">
              <Dot tone={robot.data.status === "ACCEPTING_DRINKS" ? "ok" : "bad"} pulse />
              <span className="text-ink-200">Robot {robot.data.status === "ACCEPTING_DRINKS" ? "online" : robot.data.status}</span>
              <span className="text-ink-400">·</span>
              <span className="tabular-nums text-ink-200">{robot.data.queue.length} in queue</span>
            </div>
          )}
          <div className="flex-1" />
          <VenueClock />
          <Notifications />
          <UserMenu />
        </header>
        <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 pb-10 pt-4 sm:px-6 lg:px-10 lg:pt-6">
          <div key={loc.pathname} ref={pageRef} className="page-enter">
            <Outlet />
          </div>
        </main>
        <footer className="no-print flex flex-wrap items-center justify-between gap-2 px-10 py-6 text-[11px] text-ink-500">
          <span><span className="font-serif text-sm italic text-ink-300">InsertCoin</span> · Toast × Makr Shakr</span>
          <span>Venue time · America/Los_Angeles · business day rolls over at 4 AM</span>
        </footer>
      </div>
    </div>
  );
}
