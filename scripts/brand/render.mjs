// Render brand SVGs to PNG with transparent backgrounds.
// Usage: NODE_PATH=<dir with playwright-core> CHROME=<chromium path> node scripts/brand/render.mjs out.png size a.svg [b.svg ...]
// Layers are stacked in order on one square canvas. Pass "bg=#hex" to fill, "scale=0.6" to inset.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright-core");
const [out, size, ...rest] = process.argv.slice(2);
let bg = "transparent", scale = 1;
const files = rest.filter((a) => {
  if (a.startsWith("bg=")) return (bg = a.slice(3)), false;
  if (a.startsWith("scale=")) return (scale = Number(a.slice(6))), false;
  return true;
});
const n = Number(size);
const layers = files
  .map((f) => {
    const isImg = /\.(png|webp)$/.test(f);
    const src = isImg ? `data:image/png;base64,${readFileSync(f).toString("base64")}` : `data:image/svg+xml;base64,${Buffer.from(readFileSync(f)).toString("base64")}`;
    return `<img src="${src}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain">`;
  })
  .join("");
const html = `<html><body style="margin:0;background:transparent"><div style="width:${n}px;height:${n}px;background:${bg};display:grid;place-items:center"><div style="position:relative;width:${n * scale}px;height:${n * scale}px">${layers}</div></div></body></html>`;
const b = await chromium.launch({ executablePath: process.env.CHROME });
const p = await b.newPage({ viewport: { width: n, height: n } });
await p.setContent(html);
await p.waitForTimeout(150);
await p.screenshot({ path: out, omitBackground: bg === "transparent", clip: { x: 0, y: 0, width: n, height: n } });
await b.close();
