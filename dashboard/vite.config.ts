import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The dashboard is served by the FastAPI service at /dashboard/ in production.
// In dev, API calls are proxied to the local integration service.
export default defineConfig({
  base: "/dashboard/",
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": { target: process.env.VITE_API_TARGET ?? "http://127.0.0.1:8080", changeOrigin: true },
    },
  },
  build: { outDir: "dist", chunkSizeWarningLimit: 1200 },
});
