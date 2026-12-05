import { toolLabel } from "./tools";

/** One line of a diff preview. */
export interface DiffLine {
  kind: "add" | "del" | "ctx" | "hunk";
  text: string;
}

/** What an approval card shows: a verb, the exact target, and a preview when there is one. */
export interface PermissionView {
  /** "Edit a file", "Run a command", ... */
  title: string;
  /** Tool id as the agent named it, shown in mono. */
  tool: string;
  /** Label for the target row: "File", "Command", "URL", "To". */
  targetLabel?: string;
  /** The exact path, command, URL or recipient. */
  target?: string;
  /** Working directory for commands, when known. */
  cwd?: string;
  diff?: DiffLine[];
  /** Plain preview (message text, file content) when there is no diff. */
  preview?: string;
  /** Why this needs approval, in one short clause. */
  risk: string;
  /** Raw arguments, for "Show details". */
  raw: unknown;
}

type Args = Record<string, unknown>;
const str = (a: Args, ...keys: string[]) => {
  for (const k of keys) {
    const v = a[k];
    if (typeof v === "string" && v.trim()) return v;
    if (Array.isArray(v) && v.length && v.every((x) => typeof x === "string")) return (v as string[]).join(" ");
  }
  return undefined;
};

const MAX_DIFF_LINES = 80;

const GITHUB_TITLES: Record<string, string> = {
  open_issue: "Open a GitHub issue",
  create_branch: "Create a branch",
  commit_file: "Commit a file",
  open_pr: "Open a pull request",
  create_pull_request: "Open a pull request",
};

/** Parse a unified diff (or a patch body) into display lines. */
export function parseUnifiedDiff(diff: string): DiffLine[] {
  const out: DiffLine[] = [];
  for (const line of diff.replace(/\r\n/g, "\n").split("\n")) {
    if (line.startsWith("+++") || line.startsWith("---") || line.startsWith("diff ") || line.startsWith("index ")) continue;
    if (line.startsWith("@@")) out.push({ kind: "hunk", text: line });
    else if (line.startsWith("+")) out.push({ kind: "add", text: line.slice(1) });
    else if (line.startsWith("-")) out.push({ kind: "del", text: line.slice(1) });
    else out.push({ kind: "ctx", text: line.startsWith(" ") ? line.slice(1) : line });
  }
  while (out.length && out[out.length - 1].kind === "ctx" && !out[out.length - 1].text) out.pop();
  return out;
}

/** Minimal line diff for an old/new string pair (edit tools that send both sides). */
export function diffStrings(before: string, after: string): DiffLine[] {
  const a = before.replace(/\r\n/g, "\n").split("\n");
  const b = after.replace(/\r\n/g, "\n").split("\n");
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length - 1;
  let endB = b.length - 1;
  while (endA >= start && endB >= start && a[endA] === b[endB]) {
    endA--;
    endB--;
  }
  const out: DiffLine[] = [];
  for (let i = Math.max(0, start - 2); i < start; i++) out.push({ kind: "ctx", text: a[i] });
  for (let i = start; i <= endA; i++) out.push({ kind: "del", text: a[i] });
  for (let i = start; i <= endB; i++) out.push({ kind: "add", text: b[i] });
  for (let i = endA + 1; i <= Math.min(a.length - 1, endA + 2); i++) out.push({ kind: "ctx", text: a[i] });
  return out;
}

function clip(lines: DiffLine[]): DiffLine[] {
  if (lines.length <= MAX_DIFF_LINES) return lines;
  return [...lines.slice(0, MAX_DIFF_LINES), { kind: "hunk", text: `… ${lines.length - MAX_DIFF_LINES} more lines` }];
}

/** Counts for the diff header: "+3 −1". */
export function diffStats(lines: DiffLine[]) {
  return { add: lines.filter((l) => l.kind === "add").length, del: lines.filter((l) => l.kind === "del").length };
}

/**
 * Describe a permission request from the tool name and arguments. Works for the demo agent, legacy
 * `confirm_required` events and bridge `permission.request` events (action + patterns + metadata).
 */
export function describePermission(name: string, rawArgs: unknown): PermissionView {
  const args: Args = rawArgs && typeof rawArgs === "object" && !Array.isArray(rawArgs) ? (rawArgs as Args) : {};
  const meta: Args = args.metadata && typeof args.metadata === "object" ? (args.metadata as Args) : {};
  const patterns = Array.isArray(args.patterns) ? (args.patterns as unknown[]).filter((x): x is string => typeof x === "string") : [];
  const n = name.toLowerCase();
  const base = { tool: name, raw: rawArgs };

  if (/(^|_)(edit|write|patch|apply_patch|multiedit|str_replace)/.test(n) || n === "edit_file" || n === "write_file") {
    const path = str(args, "path", "filePath", "file_path", "file", "filename") ?? str(meta, "filepath", "filePath", "path") ?? patterns[0];
    const patch = str(args, "diff", "patch") ?? str(meta, "diff", "patch");
    const oldS = str(args, "oldString", "old_string", "old_str", "search");
    const newS = typeof args.newString === "string" ? args.newString : typeof args.new_string === "string" ? args.new_string : typeof args.new_str === "string" ? args.new_str : undefined;
    const content = typeof args.content === "string" ? args.content : undefined;
    const diff = patch ? parseUnifiedDiff(patch) : oldS !== undefined && newS !== undefined ? diffStrings(oldS, newS) : content !== undefined ? content.split("\n").map((t) => ({ kind: "add" as const, text: t })) : undefined;
    const creates = n.includes("write") && !patch && oldS === undefined;
    return { ...base, title: creates ? "Write a file" : "Edit a file", targetLabel: "File", target: path, diff: diff && clip(diff), risk: "changes a file in your workspace" };
  }
  if (/(^|_)(bash|shell|exec|run_command|command|terminal)/.test(n)) {
    const command = str(args, "command", "cmd", "script") ?? str(meta, "command") ?? patterns.join(" && ");
    return { ...base, title: "Run a command", targetLabel: "Command", target: command || undefined, cwd: str(args, "cwd", "workdir", "directory") ?? str(meta, "cwd"), risk: "runs on the bridge machine with your user's permissions" };
  }
  if (/(web)?fetch|http|browse/.test(n)) {
    return { ...base, title: "Fetch a web page", targetLabel: "URL", target: str(args, "url", "href") ?? patterns[0], risk: "sends a request from the bridge machine" };
  }
  if (n === "draft_message" || n === "send_message" || n.endsWith("_message")) {
    return { ...base, title: n.startsWith("send") ? "Send a message" : "Draft a message", targetLabel: "To", target: str(args, "to", "recipient", "conversation", "conversation_id"), preview: str(args, "text", "body", "content"), risk: "writes in your Mercury account" };
  }
  const gh = GITHUB_TITLES[n.replace(/^github_/, "")];
  if (gh || n.startsWith("github")) {
    const repo = str(args, "repo", "repository");
    const where = [repo, str(args, "branch", "path")].filter(Boolean).join(" · ");
    return { ...base, title: gh ?? `Use GitHub: ${toolLabel(name).replace(/^GitHub · /, "").toLowerCase()}`, targetLabel: "Repository", target: where || undefined, preview: str(args, "title", "message", "body"), risk: "writes to GitHub with your token" };
  }
  return { ...base, title: `Use ${toolLabel(name).toLowerCase()}`, target: patterns[0], risk: "reaches outside this run" };
}
