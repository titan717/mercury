// Live check: two fresh accounts sign up in the browser, become friends, DM, and the
// stored message is an end-to-end encrypted envelope the recipient can read.
// BASE=https://secretsgg.vercel.app node tests-e2e/prod-e2ee.mjs
import { chromium } from "playwright";
const BASE = process.env.BASE ?? "https://secretsgg.vercel.app";
const OUT = process.env.OUT ?? "/tmp/e2ee";
const R = Math.floor(Math.random() * 1e6);
const PW = "Probe-pass-1234!";
const browser = await chromium.launch({ executablePath: process.env.CHROME });
async function signup(tag) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 } });
  const page = await ctx.newPage();
  const username = `e2e_${tag}${R}`;
  await page.goto(`${BASE}/signup`);
  await page.locator("input[autocomplete=name]").fill(`Probe ${tag.toUpperCase()}`);
  await page.locator("input[autocomplete=username]").fill(username);
  await page.locator("input[type=password]").first().fill(PW);
  await page.locator('input[type="checkbox"]').first().check();
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(/\/start|\/chats|\/home/, { timeout: 20000 });
  const me = await page.evaluate(async () => (await (await fetch("/api/v1/me", { credentials: "include", headers: { "x-mx-session": "cookie" } })).json()));
  // Key is made in the background after sign up.
  for (let i = 0; i < 40; i++) {
    const r = await page.evaluate(async () => (await fetch("/api/v1/me/e2e", { credentials: "include", headers: { "x-mx-session": "cookie" } })).status);
    if (r === 200) break;
    await page.waitForTimeout(250);
  }
  return { ctx, page, me, username };
}
const call = (page, method, path, body) =>
  page.evaluate(
    async ([m, p, b]) => {
      const r = await fetch(`/api${p}`, { method: m, credentials: "include", headers: { "content-type": "application/json", "x-mx-session": "cookie", "x-mx-csrf": "1" }, body: b ? JSON.stringify(b) : undefined });
      return { status: r.status, json: await r.json().catch(() => null) };
    },
    [method, path, body],
  );
const A = await signup("a");
const B = await signup("b");
console.log("users", A.me.username, B.me.username);
console.log("keyA", (await call(A.page, "GET", `/v1/keys?user_ids=${A.me.id},${B.me.id}`)).json.keys.length, "keys");
console.log("req", (await call(A.page, "POST", "/v1/friends", { user_id: B.me.id })).json);
console.log("acc", (await call(B.page, "POST", "/v1/friends", { user_id: A.me.id })).json);
const dm = (await call(A.page, "POST", "/v1/conversations/dm", { user_id: B.me.id })).json;
console.log("dm", dm.id);
await A.page.goto(`${BASE}/chats/${dm.id}`);
await B.page.goto(`${BASE}/chats/${dm.id}`);
const box = A.page.locator("textarea").first();
await box.waitFor({ timeout: 20000 });
await A.page.waitForTimeout(1200);
const text = `secret hello ${R}`;
const t0 = Date.now();
await box.fill(text);
await box.press("Enter");
await B.page.getByText(text).first().waitFor({ timeout: 15000 });
console.log("received in", Date.now() - t0, "ms");
const stored = (await call(B.page, "GET", `/v1/conversations/${dm.id}/messages?limit=5`)).json;
const last = stored[stored.length - 1] ?? stored[0];
console.log("stored kind:", JSON.parse(last.ciphertext).kind, "plaintext leaked:", last.ciphertext.includes(text));
await A.page.screenshot({ path: `${OUT}-a.png` });
await B.page.screenshot({ path: `${OUT}-b.png` });
await browser.close();
