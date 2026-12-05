import { describe, expect, it } from "vitest";
import { AGENTS, buildInstaller, packagesFor, scriptName, supported } from "./installers";

describe("agent installers", () => {
  it("uses each vendor's official install command", () => {
    const s = buildInstaller(["cursor", "codex", "opencode", "antigravity"], "unix");
    expect(s).toContain("curl https://cursor.com/install -fsS | bash");
    expect(s).toContain("npm install -g @openai/codex");
    expect(s).toContain("curl -fsSL https://opencode.ai/install | bash");
    expect(s).toContain("curl -fsSL https://antigravity.google/cli/install.sh | bash");
    expect(s.startsWith("#!/usr/bin/env bash")).toBe(true);
    expect(s).toContain("set -euo pipefail");
  });

  it("bundles only the packages the chosen agents need", () => {
    expect(packagesFor(["antigravity"], "unix")).toEqual(["git", "curl"]);
    expect(packagesFor(["codex"], "unix")).toContain("node");
    expect(packagesFor(["opencode"], "windows")).toEqual(["git", "ripgrep", "node"]);
  });

  it("asks before installing packages", () => {
    expect(buildInstaller(["codex"], "unix")).toMatch(/read -r -p "Install them/);
    expect(buildInstaller(["codex"], "windows")).toMatch(/Read-Host/);
  });

  it("skips agents a platform can't run", () => {
    const ag = AGENTS.find((a) => a.id === "antigravity")!;
    expect(supported(ag, "windows")).toBe(false);
    expect(buildInstaller(["antigravity", "codex"], "windows")).not.toContain("antigravity.google");
  });

  it("names files by platform", () => {
    expect(scriptName(["cursor"], "unix")).toBe("mercury-cursor-setup.sh");
    expect(scriptName(["cursor", "codex"], "windows")).toBe("mercury-agents-setup.ps1");
  });

  it("produces valid bash", async () => {
    const { execFileSync } = await import("node:child_process");
    const { writeFileSync } = await import("node:fs");
    const f = "/tmp/mercury-installer-test.sh";
    writeFileSync(f, buildInstaller(["cursor", "codex", "opencode", "antigravity", "claude"], "unix"));
    expect(() => execFileSync("bash", ["-n", f])).not.toThrow();
    writeFileSync(f, buildInstaller(["codex", "opencode", "claude"], "termux"));
    expect(() => execFileSync("bash", ["-n", f])).not.toThrow();
  });
});
