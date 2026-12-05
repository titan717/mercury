// Renders the page to static HTML so the headline paints before any script runs,
// then removes the server bundle. Absolute OG URLs come from the deploy, never a guess.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const ssr = path.join(root, ".ssr");
const { render } = await import(pathToFileURL(path.join(ssr, "entry-server.js")).href);

const host = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
const base = host ? `${host.replace(/\/$/, "")}/` : "/";

let html = fs.readFileSync(path.join(dist, "index.html"), "utf8");
const app = render();
if (!html.includes("<!--app-->")) throw new Error("index.html lost its <!--app--> marker");
html = html.replace("<!--app-->", app).replaceAll("__BASE__", base);
// A canonical URL is only meaningful when the host is known.
html = html.replace("<!--canonical-->", host ? `<link rel="canonical" href="${base}welcome/" />` : "");
// Inline the one stylesheet so the first paint does not wait on a second request.
html = html.replace(/<link rel="stylesheet"[^>]*href="\.\/assets\/([^"]+\.css)"[^>]*>/, (_m, file) => {
  const css = fs.readFileSync(path.join(dist, "assets", file), "utf8").replaceAll("url(./", "url(./assets/");
  return `<style>${css}</style>`;
});
fs.writeFileSync(path.join(dist, "index.html"), html);
fs.rmSync(ssr, { recursive: true, force: true });
console.log(`prerendered ${(app.length / 1024).toFixed(1)} kB of HTML; og base ${base}`);
