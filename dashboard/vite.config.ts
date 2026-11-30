import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";

// Dev only: "/" and "/dashboard" (no trailing slash) redirect to the app at "/dashboard/".
const baseRedirect = (): Plugin => ({
  name: "dashboard-base-redirect",
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const [path, query] = (req.url ?? "").split("?");
      if (path === "/" || path === "/dashboard") {
        res.statusCode = 302;
        res.setHeader("Location", "/dashboard/" + (query ? `?${query}` : ""));
        res.end();
        return;
      }
      next();
    });
  },
});

// The dashboard is served by the FastAPI service at /dashboard/ in production.
// In dev, API calls are proxied to the local integration service.
// `vite build --mode artifact` makes a standalone preview: relative paths, one JS
// bundle and fonts inlined, so it can be packed into a single self-contained page.
export default defineConfig(({ mode }) => mode === "artifact" ? {
  base: "./",
  plugins: [react()],
  define: { "import.meta.env.VITE_ROUTER": JSON.stringify("memory") },
  build: {
    outDir: "dist-artifact", chunkSizeWarningLimit: 4000, assetsInlineLimit: 50_000_000, cssCodeSplit: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
} : {
  base: "/dashboard/",
  plugins: [react(), baseRedirect()],
  server: {
    port: 5173,
    proxy: {
      "/api": { target: process.env.VITE_API_TARGET ?? "http://127.0.0.1:8080", changeOrigin: true },
    },
  },
  build: { outDir: "dist", chunkSizeWarningLimit: 1200 },
});
