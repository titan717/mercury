#!/usr/bin/env node
// Writes CHANGELOG.md from src/shared/changelog.json, the one list of release notes that the
// app, the API and the GitHub release all read. `--check` fails if CHANGELOG.md is stale.
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("..", import.meta.url);
const entries = JSON.parse(readFileSync(new URL("src/shared/changelog.json", root), "utf8"));
const HEAD = { new: "New", improved: "Better", fixed: "Fixed" };

export function renderEntry(e, { heading = true } = {}) {
  const out = heading ? [`## Mercury v${e.version}`, ""] : [];
  out.push(`**${e.title}.** ${e.summary}`, "");
  for (const kind of ["new", "improved", "fixed"]) {
    const items = e.items.filter((i) => i.kind === kind);
    if (!items.length) continue;
    out.push(`### ${HEAD[kind]}`, ...items.map((i) => `- **${i.title}**: ${i.body}`), "");
  }
  return out.join("\n");
}

export function render() {
  return [
    "# Changelog",
    "",
    "<!-- Generated from src/shared/changelog.json by `npm run changelog`. Edit the JSON, not this file. -->",
    "",
    ...entries.map((e) => renderEntry(e)),
  ].join("\n");
}

export function entryFor(version) {
  const [maj, min] = String(version).replace(/^v/, "").split(".");
  return entries.find((e) => e.version === `${maj}.${min}`) ?? entries[0];
}
export { entries };

if (import.meta.url === `file://${process.argv[1]}`) {
  const file = new URL("CHANGELOG.md", root);
  const next = render();
  if (process.argv.includes("--check")) {
    if (readFileSync(file, "utf8") !== next) {
      console.error("CHANGELOG.md is out of date. Run: npm run changelog");
      process.exit(1);
    }
  } else writeFileSync(file, next);
}
