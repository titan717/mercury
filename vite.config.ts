import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { publicPaths, welcome } from "./scripts/welcome";

export default defineConfig({
  base: "./",
  plugins: [publicPaths(), react(), welcome()],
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
  build: { outDir: "dist", sourcemap: false, chunkSizeWarningLimit: 1100 },
});
