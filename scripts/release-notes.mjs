#!/usr/bin/env node
// Release notes for the weekly build: commit subjects since the last release tag, grouped.
// Usage: node scripts/release-notes.mjs <version> > notes.md
import { execSync } from "node:child_process";

const version = process.argv[2] ?? "dev";
const sh = (c) => execSync(c, { encoding: "utf8" }).trim();
let prev = "";
try {
  prev = sh("git describe --tags --abbrev=0 --match 'v*' HEAD^");
} catch {
  /* first release */
}
const range = prev ? `${prev}..HEAD` : "HEAD~50..HEAD";
const subjects = sh(`git log ${range} --no-merges --pretty=%s`)
  .split("\n")
  .map((s) => s.trim())
  .filter(Boolean)
  .filter((s) => !/^(chore\(deps|bump |merge |wip\b)/i.test(s));

const groups = { New: [], Better: [], Fixed: [] };
for (const s of subjects) {
  if (/^(fix|restore|repair|revert)\b/i.test(s) || /\bfix(es|ed)?\b/i.test(s)) groups.Fixed.push(s);
  else if (/^(add|new|introduce|create|support)\b/i.test(s)) groups.New.push(s);
  else groups.Better.push(s);
}

const out = [`Mercury ${version}`, ""];
for (const [k, v] of Object.entries(groups)) {
  if (!v.length) continue;
  out.push(`## ${k}`, ...v.map((s) => `- ${s}`), "");
}
if (out.length === 2) out.push("Fixes and polish across the app.", "");
out.push(
  "## Install",
  "- Windows: download `Mercury_" + version + "_x64-setup.exe` and run it.",
  "- macOS: download `Mercury_" + version + "_universal.dmg`, drag Mercury to Applications, then right-click it and choose Open the first time.",
  "- Linux: `sudo apt install ./Mercury_" + version + "_amd64.deb`, or make the AppImage executable and open it.",
  "- Android: download `Mercury-" + version + ".apk`, open it and allow installs from your browser if asked.",
  "",
  "Installed apps update themselves: you'll see a card in the app when a new version is ready.",
);
process.stdout.write(out.join("\n") + "\n");
