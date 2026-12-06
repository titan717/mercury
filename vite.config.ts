import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { visualizer } from "rollup-plugin-visualizer";
import { publicPaths, welcome } from "./scripts/welcome";

export default defineConfig({
  // Absolute base: deep links like /u/ben or /ai/plugins must load /assets/*, not /u/assets/*.
  base: process.env.VITE_BASE || "/",
  plugins: [
    publicPaths(),
    react(),
    welcome(),
    // `ANALYZE=1 pnpm build` writes dist/stats.html (treemap of every chunk, gzip + brotli sizes).
    !!process.env.ANALYZE && visualizer({ filename: "dist/stats.html", gzipSize: true, brotliSize: true, template: "treemap" }),
  ],
  resolve: {
    alias: {
      "@shared": path.resolve(__dirname, "src/shared"),
      "@": path.resolve(__dirname, "src"),
    },
  },
  server: {
    port: 5173,
    host: true,
  },
  build: {
    outDir: "dist",
    sourcemap: false,
    chunkSizeWarningLimit: 500,
    rollupOptions: {
      output: {
        // Stable vendor chunks: app deploys don't bust the cache for libraries that didn't change.
        manualChunks(id) {
          if (!id.includes("node_modules")) return;
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return "react";
          if (/react-router|@remix-run/.test(id)) return "router";
          if (id.includes("@tanstack")) return "query";
          if (/framer-motion|motion-dom|motion-utils/.test(id)) return "motion";
          if (id.includes("@supabase")) return "realtime";
        },
      },
    },
  },
});
