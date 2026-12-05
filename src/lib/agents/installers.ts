/**
 * Coding-agent installers. Every command below is the vendor's own official
 * install path (the same ones AntiGem uses, see github.com/antigem/antigem).
 * We never host binaries: the generated script installs the prerequisite
 * packages with the machine's own package manager, then runs the vendor
 * installer, then checks the binary answers `--version`.
 */

export type AgentId = "cursor" | "codex" | "opencode" | "antigravity" | "claude";
export type Platform = "unix" | "windows" | "termux";
export type BasePkg = "git" | "curl" | "ripgrep" | "node";

export interface AgentSpec {
  id: AgentId;
  name: string;
  maker: string;
  /** Binary that lands on PATH. */
  bin: string;
  blurb: string;
  /** Tone for the voxel tile. */
  tone: "sky" | "mint" | "peach" | "rose" | "lilac";
  /** Shell command per platform; missing = not supported there. */
  install: Partial<Record<Platform, string>>;
  needs: BasePkg[];
  signIn: string;
  docs: string;
}

export const AGENTS: AgentSpec[] = [
  {
    id: "cursor",
    name: "Cursor",
    maker: "Anysphere",
    bin: "agent",
    blurb: "Cursor's agent in your terminal. Plans, edits and runs commands with the models from your Cursor plan.",
    tone: "sky",
    install: {
      unix: "curl https://cursor.com/install -fsS | bash",
      windows: "irm 'https://cursor.com/install?win32=true' | iex",
    },
    needs: ["curl", "git", "ripgrep"],
    signIn: "agent login",
    docs: "https://cursor.com/docs/cli/overview",
  },
  {
    id: "codex",
    name: "Codex",
    maker: "OpenAI",
    bin: "codex",
    blurb: "OpenAI's open-source coding agent. Reads your repo, proposes diffs and asks before it runs anything.",
    tone: "mint",
    install: {
      unix: "npm install -g @openai/codex",
      windows: "npm install -g @openai/codex",
      termux: "npm install -g @openai/codex",
    },
    needs: ["node", "git", "ripgrep"],
    signIn: "codex login",
    docs: "https://github.com/openai/codex",
  },
  {
    id: "opencode",
    name: "OpenCode",
    maker: "SST",
    bin: "opencode",
    blurb: "An open, provider-agnostic agent with a calm TUI. Bring any model key, including local ones.",
    tone: "peach",
    install: {
      unix: "curl -fsSL https://opencode.ai/install | bash",
      windows: "npm install -g opencode-ai",
      termux: "npm install -g opencode-ai",
    },
    needs: ["curl", "git", "ripgrep"],
    signIn: "opencode auth login",
    docs: "https://opencode.ai/docs",
  },
  {
    id: "antigravity",
    name: "Antigravity",
    maker: "Google",
    bin: "agy",
    blurb: "Google's agent-first CLI. Hands long tasks to Gemini and reports back with artifacts you can check.",
    tone: "lilac",
    install: {
      unix: "curl -fsSL https://antigravity.google/cli/install.sh | bash",
    },
    needs: ["curl", "git"],
    signIn: "agy",
    docs: "https://antigravity.google",
  },
  {
    id: "claude",
    name: "Claude Code",
    maker: "Anthropic",
    bin: "claude",
    blurb: "Anthropic's agentic coder. Strong at large refactors and explaining unfamiliar codebases.",
    tone: "rose",
    install: {
      unix: "curl -fsSL https://claude.ai/install.sh | bash",
      windows: "irm https://claude.ai/install.ps1 | iex",
      termux: "npm install -g @anthropic-ai/claude-code",
    },
    needs: ["curl", "git", "ripgrep"],
    signIn: "claude",
    docs: "https://docs.anthropic.com/en/docs/claude-code/overview",
  },
];

export const PKG_LABEL: Record<BasePkg, string> = { git: "Git", curl: "curl", ripgrep: "ripgrep", node: "Node.js" };

export const agentById = (id: AgentId) => AGENTS.find((a) => a.id === id)!;

/** Termux has no curl|bash installers for most vendors; fall back to npm (needs Node). */
export function needsFor(a: AgentSpec, p: Platform): BasePkg[] {
  const cmd = commandFor(a, p) ?? "";
  const set = new Set(a.needs);
  if (cmd.startsWith("npm ")) set.add("node");
  if (p === "windows") set.delete("curl");
  return (["git", "curl", "ripgrep", "node"] as BasePkg[]).filter((k) => set.has(k));
}

export function commandFor(a: AgentSpec, p: Platform): string | undefined {
  return a.install[p];
}

export function supported(a: AgentSpec, p: Platform) {
  return !!commandFor(a, p);
}

export function packagesFor(ids: AgentId[], p: Platform): BasePkg[] {
  const set = new Set<BasePkg>();
  for (const id of ids) for (const k of needsFor(agentById(id), p)) set.add(k);
  return (["git", "curl", "ripgrep", "node"] as BasePkg[]).filter((k) => set.has(k));
}

export function scriptName(ids: AgentId[], p: Platform) {
  const tag = ids.length === 1 ? ids[0] : "agents";
  return p === "windows" ? `mercury-${tag}-setup.ps1` : `mercury-${tag}-setup.sh`;
}

const UNIX_PKG: Record<BasePkg, { cmd: string; brew: string; apt: string; dnf: string; pacman: string; pkg: string }> = {
  git: { cmd: "git", brew: "git", apt: "git", dnf: "git", pacman: "git", pkg: "git" },
  curl: { cmd: "curl", brew: "curl", apt: "curl", dnf: "curl", pacman: "curl", pkg: "curl" },
  ripgrep: { cmd: "rg", brew: "ripgrep", apt: "ripgrep", dnf: "ripgrep", pacman: "ripgrep", pkg: "ripgrep" },
  node: { cmd: "node", brew: "node", apt: "nodejs npm", dnf: "nodejs npm", pacman: "nodejs npm", pkg: "nodejs-lts" },
};

const WIN_PKG: Record<BasePkg, { cmd: string; winget: string }> = {
  git: { cmd: "git", winget: "Git.Git" },
  curl: { cmd: "curl", winget: "cURL.cURL" },
  ripgrep: { cmd: "rg", winget: "BurntSushi.ripgrep.MSVC" },
  node: { cmd: "node", winget: "OpenJS.NodeJS.LTS" },
};

/**
 * Builds an installer script. It never runs anything silently: it lists what
 * it will do, asks once before touching the package manager, and can be
 * re-run safely (every step checks first).
 */
export function buildInstaller(ids: AgentId[], p: Platform, now = new Date()): string {
  const agents = ids.map(agentById).filter((a) => supported(a, p));
  const pkgs = packagesFor(agents.map((a) => a.id), p);
  const stamp = now.toISOString().slice(0, 10);
  return p === "windows" ? winScript(agents, pkgs, stamp) : unixScript(agents, pkgs, p, stamp);
}

function unixScript(agents: AgentSpec[], pkgs: BasePkg[], p: Platform, stamp: string) {
  const names = agents.map((a) => a.name).join(", ");
  const L: string[] = [
    "#!/usr/bin/env bash",
    `# Mercury agent setup · ${names} · generated ${stamp}`,
    "# Installs prerequisites with your package manager, then runs each vendor's official installer.",
    "# Safe to re-run: every step checks before it changes anything.",
    "set -euo pipefail",
    "",
    'say() { printf "\\033[1;35m▸\\033[0m %s\\n" "$*"; }',
    'ok()  { printf "\\033[1;32m✓\\033[0m %s\\n" "$*"; }',
    'warn(){ printf "\\033[1;33m!\\033[0m %s\\n" "$*"; }',
    "have() { command -v \"$1\" >/dev/null 2>&1; }",
    "",
  ];
  if (p === "termux") {
    L.push('PM="pkg"', 'SUDO=""');
  } else {
    L.push(
      'SUDO=""; if [ "$(id -u)" -ne 0 ] && have sudo; then SUDO="sudo"; fi',
      'if [ -n "${PREFIX:-}" ] && [ -d "${PREFIX}/../usr" ] && have pkg; then PM="pkg"; SUDO=""',
      "elif have brew; then PM=brew; SUDO=\"\"",
      "elif have apt-get; then PM=apt",
      "elif have dnf; then PM=dnf",
      "elif have pacman; then PM=pacman",
      'else PM=""; fi',
    );
  }
  L.push("", "missing=()");
  for (const k of pkgs) {
    const m = UNIX_PKG[k];
    L.push(`have ${m.cmd} || missing+=("${k}")`);
  }
  L.push(
    "",
    'if [ ${#missing[@]} -gt 0 ]; then',
    '  say "Missing packages: ${missing[*]}"',
    '  if [ -z "$PM" ]; then warn "No supported package manager found. Install ${missing[*]} yourself, then run this again."; exit 1; fi',
    '  read -r -p "Install them with $PM now? [Y/n] " yn </dev/tty || yn=""',
    '  case "${yn:-y}" in [nN]*) warn "Skipped. Nothing was changed."; exit 0;; esac',
    "  for k in \"${missing[@]}\"; do",
    '    case "$PM:$k" in',
  );
  for (const k of pkgs) {
    const m = UNIX_PKG[k];
    L.push(
      `      brew:${k}) brew install ${m.brew} ;;`,
      `      apt:${k}) $SUDO apt-get update -qq && $SUDO apt-get install -y ${m.apt} ;;`,
      `      dnf:${k}) $SUDO dnf install -y ${m.dnf} ;;`,
      `      pacman:${k}) $SUDO pacman -S --needed --noconfirm ${m.pacman} ;;`,
      `      pkg:${k}) pkg install -y ${m.pkg} ;;`,
    );
  }
  L.push("    esac", "  done", "fi", 'ok "Prerequisites ready"', "", 'export PATH="$HOME/.local/bin:$PATH"', "");
  for (const a of agents) {
    const cmd = commandFor(a, p)!;
    L.push(
      `# ${a.name} (${a.maker}) · ${a.docs}`,
      `if have ${a.bin}; then ok "${a.name} already installed ($(${a.bin} --version 2>/dev/null | head -n1))"`,
      `else say "Installing ${a.name}…"; ${cmd.startsWith("npm ") && p !== "termux" ? `${cmd} || $SUDO ${cmd}` : cmd}; fi`,
      `have ${a.bin} && ok "${a.name} → $(command -v ${a.bin})" || warn "${a.name} installed but not on PATH yet. Open a new terminal."`,
      "",
    );
  }
  L.push('echo', 'say "Next, sign in at your own pace:"');
  for (const a of agents) L.push(`echo "   ${a.signIn.padEnd(22)} # ${a.name}"`);
  L.push('ok "Done. Open a new terminal, cd into a project and start an agent."', "");
  return L.join("\n");
}

function winScript(agents: AgentSpec[], pkgs: BasePkg[], stamp: string) {
  const names = agents.map((a) => a.name).join(", ");
  const L: string[] = [
    `# Mercury agent setup · ${names} · generated ${stamp}`,
    "# Run in PowerShell:  powershell -ExecutionPolicy Bypass -File .\\<this file>",
    "# Installs prerequisites with winget, then runs each vendor's official installer. Safe to re-run.",
    '$ErrorActionPreference = "Stop"',
    "function Have($c) { [bool](Get-Command $c -ErrorAction SilentlyContinue) }",
    "function Refresh-Path { $env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User') }",
    "",
    "$missing = @()",
  ];
  for (const k of pkgs) L.push(`if (-not (Have '${WIN_PKG[k].cmd}')) { $missing += '${WIN_PKG[k].winget}' }`);
  L.push(
    "if ($missing.Count -gt 0) {",
    '  Write-Host "Missing packages: $($missing -join \', \')" -ForegroundColor Magenta',
    "  if (-not (Have 'winget')) { Write-Warning 'winget not found. Install the packages above yourself, then run this again.'; exit 1 }",
    "  $yn = Read-Host 'Install them with winget now? [Y/n]'",
    "  if ($yn -match '^[nN]') { Write-Warning 'Skipped. Nothing was changed.'; exit 0 }",
    "  foreach ($id in $missing) { winget install --id $id -e --accept-source-agreements --accept-package-agreements }",
    "  Refresh-Path",
    "}",
    "Write-Host 'Prerequisites ready' -ForegroundColor Green",
    "",
  );
  for (const a of agents) {
    L.push(
      `# ${a.name} (${a.maker}) · ${a.docs}`,
      `if (Have '${a.bin}') { Write-Host '${a.name} already installed' -ForegroundColor Green }`,
      `else { Write-Host 'Installing ${a.name}...' -ForegroundColor Magenta; ${commandFor(a, "windows")}; Refresh-Path }`,
      "",
    );
  }
  L.push("Write-Host ''", "Write-Host 'Next, sign in at your own pace:' -ForegroundColor Magenta");
  for (const a of agents) L.push(`Write-Host '   ${a.signIn.padEnd(22)} # ${a.name}'`);
  L.push("");
  return L.join("\r\n");
}

/** Hands the browser a file. Returns the file name. */
export function downloadInstaller(ids: AgentId[], p: Platform): string {
  const name = scriptName(ids, p);
  const blob = new Blob([buildInstaller(ids, p)], { type: p === "windows" ? "text/plain" : "text/x-shellscript" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return name;
}

/** One-liner to run the downloaded script. */
export function runHint(ids: AgentId[], p: Platform) {
  const n = scriptName(ids, p);
  return p === "windows" ? `powershell -ExecutionPolicy Bypass -File .\\${n}` : `bash ~/Downloads/${n}`;
}

export function detectPlatform(): Platform {
  const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
  if (/Android/i.test(ua)) return "termux";
  if (/Windows/i.test(ua)) return "windows";
  return "unix";
}
