import "./lib/safeStorage";
import { StrictMode, Suspense, lazy, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, createMemoryRouter, Navigate, RouterProvider, useLocation } from "react-router-dom";
// Fonts ship with the app: no Google request, no late font swap, works offline on the venue PC.
import "@fontsource-variable/inter";
import "@fontsource-variable/manrope";
import "@fontsource/cormorant-garamond/500.css";
import "@fontsource/cormorant-garamond/600.css";
import "@fontsource/cormorant-garamond/500-italic.css";
import "@fontsource/jetbrains-mono/400.css";
import "./loader.css";
import "./index.css";
import { Loader } from "./components/Loader";
import Shell from "./components/Shell";
import Overview from "./pages/Overview";
import Login from "./pages/Login";
import { useSession } from "./data/auth";
import { sourceOf } from "./data/sources";
import { warmSeedCache } from "./data/seed/provider";

const pages = {
  Orders: () => import("./pages/Orders"),
  Menu: () => import("./pages/Menu"),
  Mappings: () => import("./pages/Mappings"),
  Analytics: () => import("./pages/Analytics"),
  Robot: () => import("./pages/Robot"),
  Alerts: () => import("./pages/Alerts"),
  Reports: () => import("./pages/Reports"),
  GuestMenu: () => import("./pages/GuestMenu"),
  Settings: () => import("./pages/Settings"),
};
const Orders = lazy(pages.Orders);
const Menu = lazy(pages.Menu);
const Mappings = lazy(pages.Mappings);
const Analytics = lazy(pages.Analytics);
const Robot = lazy(pages.Robot);
const Alerts = lazy(pages.Alerts);
const Reports = lazy(pages.Reports);
const GuestMenu = lazy(pages.GuestMenu);
const SettingsPage = lazy(pages.Settings);

// Warm every page's code once the first screen is up, so the first click on any
// page renders instantly instead of flashing a loading skeleton.
const idle = (cb: () => void) => ("requestIdleCallback" in window ? (window as Window & { requestIdleCallback: (f: () => void) => void }).requestIdleCallback(cb) : setTimeout(cb, 600));
idle(() => Object.values(pages).forEach((load) => load().catch(() => {})));
if (sourceOf("sales") === "seed" || sourceOf("requests") === "seed") idle(() => warmSeedCache());

const L = (C: React.ComponentType) => <Suspense fallback={<Loader />}><C /></Suspense>;

/** Signed-out visitors go to the login page, then come back to where they were heading. */
function RequireAuth({ children }: { children: ReactNode }) {
  const session = useSession();
  const loc = useLocation();
  if (!session) {
    const next = loc.pathname + loc.search;
    return <Navigate to={next && next !== "/" ? `/login?next=${encodeURIComponent(next)}` : "/login"} replace />;
  }
  return <>{children}</>;
}

const routes = [
    { path: "/login", element: <Login /> },
    {
      path: "/",
      element: <RequireAuth><Shell /></RequireAuth>,
      children: [
        { index: true, element: <Overview /> },
        { path: "orders", element: L(Orders) },
        { path: "menu", element: L(Menu) },
        { path: "mappings", element: L(Mappings) },
        { path: "analytics", element: L(Analytics) },
        { path: "robot", element: L(Robot) },
        { path: "alerts", element: L(Alerts) },
        { path: "reports", element: L(Reports) },
        { path: "guest-menu", element: L(GuestMenu) },
        { path: "settings", element: L(SettingsPage) },
        { path: "*", element: <Overview /> },
      ],
    },
];

// The standalone published preview has no real URL to route on, so it keeps the
// route in memory and starts at the sign-in page.
const router = import.meta.env.VITE_ROUTER === "memory"
  ? createMemoryRouter(routes, { initialEntries: ["/login"] })
  : createBrowserRouter(routes, { basename: import.meta.env.BASE_URL.replace(/\/$/, "") });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);

// Fade the boot splash once the app has painted, after at least one short beat so it never flickers.
const boot = document.getElementById("boot");
if (boot) {
  requestAnimationFrame(() => setTimeout(() => {
    boot.classList.add("done");
    setTimeout(() => boot.remove(), 500);
  }, Math.max(0, 900 - performance.now())));
}
