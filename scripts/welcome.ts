import fs from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";

/**
 * Serves the landing page (apps/landing) at /welcome/ and sends first-time
 * visitors of "/" there once. Returning visitors, deep links, `?app` and
 * automated browsers go straight to the app.
 *
 * Build the landing first (`pnpm build:landing`); without apps/landing/dist the
 * app builds exactly as before and no redirect is added.
 */
const LANDING = path.resolve(__dirname, "../apps/landing/dist");

const GATE = `(function(){try{
var p=location.pathname.replace(/\\/+$/,"")||"/";
if(p!=="/"||location.hash.length>2||navigator.webdriver||/[?&]app(=|&|$)/.test(location.search))return;
var s=localStorage;if(s.getItem("mercury.welcomed"))return;
for(var i=0;i<s.length;i++){var k=s.key(i);if(k&&k.indexOf("secrets.")===0){s.setItem("mercury.welcomed","1");return;}}
location.replace("welcome/index.html"+location.hash);
}catch(e){}})();`;

export function welcome(): Plugin {
  let outDir = "dist";
  let root = process.cwd();
  return {
    name: "mercury-welcome",
    apply: "build",
    configResolved(c) {
      outDir = c.build.outDir;
      root = c.root;
    },
    transformIndexHtml() {
      if (!fs.existsSync(path.join(LANDING, "index.html"))) return [];
      // External file so the CSP needs no inline-script allowance.
      return [{ tag: "script", attrs: { src: "/gate.js" }, injectTo: "head-prepend" }];
    },
    closeBundle() {
      if (!fs.existsSync(path.join(LANDING, "index.html"))) return;
      fs.writeFileSync(path.resolve(root, outDir, "gate.js"), GATE.replace('location.replace("welcome/index.html"', 'location.replace("/welcome/index.html"'));
      const dest = path.resolve(root, outDir, "welcome");
      fs.rmSync(dest, { recursive: true, force: true });
      fs.cpSync(LANDING, dest, { recursive: true });
    },
  };
}

/**
 * Rewrites root-absolute public asset literals ("/logo-mark.webp",
 * "/mascot/…", "/icons/…") to resolve against the runtime app root, so the
 * build works at `/` and under a sub-path. Pairs with `base: "/"`.
 */
const PUBLIC_LIT = /(=?)(["'])\/((?:brand|mascot|icons)\/[^"'\s]+|logo-mark\.(?:png|webp)|favicon[^"'\s]*|apple-touch-icon\.png)\2/g;

export function publicPaths(): Plugin {
  return {
    name: "mercury-public-paths",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!/\/src\/.*\.[jt]sx?$/.test(id) || id.endsWith("/src/root.ts")) return null;
      if (!PUBLIC_LIT.test(code)) return null;
      PUBLIC_LIT.lastIndex = 0;
      return { code: code.replace(PUBLIC_LIT, (_m, eq, _q, p) => {
        const expr = `(globalThis.__ROOT__+${JSON.stringify(p)})`;
        return eq ? `={${expr}}` : expr;
      }), map: null };
    },
  };
}
