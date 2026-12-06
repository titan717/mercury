#!/usr/bin/env node
// Release notes for the weekly build: the current release from src/shared/changelog.json
// (the same notes the app shows), then the commits since the last tag.
// Usage: node scripts/release-notes.mjs <build> [product version] > notes.md
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { renderEntry, entryFor } from "./changelog.mjs";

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

const product =
  process.argv[3] ?? JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;
const entry = entryFor(product);
const out = [`# Mercury v${entry.version}`, "", renderEntry(entry, { heading: false })];
const commits = Object.values(groups).flat();
if (commits.length) {
  out.push("<details><summary>Every change in build " + version + "</summary>", "");
  for (const [k, v] of Object.entries(groups)) {
    if (!v.length) continue;
    out.push(`#### ${k}`, ...v.map((s) => `- ${s}`), "");
  }
  out.push("</details>", "");
}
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
