import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "./",
  plugins: [react()],
  server: { port: 5280, host: "127.0.0.1", fs: { allow: ["../.."] } },
  build: { target: "es2020", assetsInlineLimit: 0 },
});
