// Renders og.html to public/og.png (1200x630). Run with Playwright available: node apps/landing/og/render.cjs
const path = require("node:path");
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await p.goto("file://" + path.join(__dirname, "og.html"));
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: path.join(__dirname, "../../../public/og.png") });
  await b.close();
})();
