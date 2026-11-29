import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import "./index.css";
import Shell from "./components/Shell";
import Overview from "./pages/Overview";

const Orders = lazy(() => import("./pages/Orders"));
const Menu = lazy(() => import("./pages/Menu"));
const Mappings = lazy(() => import("./pages/Mappings"));
const Analytics = lazy(() => import("./pages/Analytics"));
const Robot = lazy(() => import("./pages/Robot"));
const Alerts = lazy(() => import("./pages/Alerts"));
const Reports = lazy(() => import("./pages/Reports"));
const GuestMenu = lazy(() => import("./pages/GuestMenu"));
const SettingsPage = lazy(() => import("./pages/Settings"));

const Loading = () => (
  <div className="grid gap-4">
    <div className="skeleton h-8 w-64" />
    <div className="grid gap-4 md:grid-cols-3"><div className="skeleton h-28" /><div className="skeleton h-28" /><div className="skeleton h-28" /></div>
    <div className="skeleton h-80" />
  </div>
);
const L = (C: React.ComponentType) => <Suspense fallback={<Loading />}><C /></Suspense>;

const router = createBrowserRouter(
  [
    {
      path: "/",
      element: <Shell />,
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
  ],
  { basename: import.meta.env.BASE_URL.replace(/\/$/, "") },
);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
