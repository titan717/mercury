/**
 * The /ai demo sandbox: a scripted coding run on a sample project, entirely in this browser.
 * It exercises the same event stream as a real bridge run (reasoning, steps, a read, an edit with a
 * diff and a command, both behind approval cards) so the flow can be tried without keys.
 * Nothing here touches a real file or runs a real command.
 */
import type { AiChatRequest, AiStreamEvent } from "@shared";
import { uuid } from "../id";

export const DEMO_WORKSPACE = "~/demo-app";

const pending = new Map<string, { callId: string; resolve: (approve: boolean) => void }>();

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve();
    const t = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => (clearTimeout(t), resolve()), { once: true });
  });
}

function waitForApproval(runId: string, callId: string, signal: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    const done = (v: boolean) => {
      pending.delete(runId);
      resolve(v);
    };
    pending.set(runId, { callId, resolve: done });
    signal.addEventListener("abort", () => done(false), { once: true });
  });
}

export function demoConfirm(runId: string, callId: string, approve: boolean) {
  const p = pending.get(runId);
  if (p && p.callId === callId) p.resolve(approve);
}

export function demoStop(runId: string) {
  pending.get(runId)?.resolve(false);
}

const FILE = "src/lib/time.ts";
const DIFF = [
  `--- a/${FILE}`,
  `+++ b/${FILE}`,
  "@@ -14,7 +14,8 @@ export function relativeTime(then: number, now = Date.now()) {",
  "   const minutes = Math.floor((now - then) / 60_000);",
  '   if (minutes < 1) return "just now";',
  "-  return `${minutes} minutes ago`;",
  "+  const unit = minutes === 1 ? \"minute\" : \"minutes\";",
  "+  return `${minutes} ${unit} ago`;",
  " }",
].join("\n");
const COMMAND = "pnpm vitest run src/lib/time.test.ts";

async function* words(text: string, signal: AbortSignal): AsyncGenerator<AiStreamEvent> {
  for (const w of text.split(/(\s+)/)) {
    if (signal.aborted) return;
    if (w) yield { type: "text", delta: w };
    await sleep(w.trim() ? 14 + Math.random() * 16 : 3, signal);
  }
}

export async function* demoAgentStream(body: AiChatRequest, signal: AbortSignal): AsyncGenerator<AiStreamEvent> {
  const runId = uuid();
  const max = body.effort.maxSteps ?? 10;
  const stopped = (): AiStreamEvent => ({ type: "done", reason: "stopped" });
  yield { type: "run", run_id: runId };
  const started = Date.now();
  yield { type: "reasoning", delta: "This is the demo workspace, so I'll work on its sample bug: the relative time label. Read the formatter first, then change as little as possible and run its test." };
  await sleep(520, signal);
  if (signal.aborted) return yield stopped();
  yield { type: "thinking.summary", seconds: Math.max(1, Math.round((Date.now() - started) / 1000)) };

  if (!body.agent_mode) {
    yield* words(`Demo run on a sample project in this browser. Tools are off, so I can only describe the change: in \`${FILE}\`, pick "minute" or "minutes" from the count before building the label. Turn tools on to watch the agent ask before it edits and runs the test.`, signal);
    return yield { type: "done", reason: signal.aborted ? "stopped" : "complete" };
  }

  yield* words(`Demo run on a sample project in this browser. Nothing on your machine changes.\n\n`, signal);
  yield { type: "step", step: 1, max_steps: max };
  const readId = uuid();
  yield { type: "tool_call", call_id: readId, name: "read_file", args: { path: FILE }, writes: false };
  await sleep(600, signal);
  if (signal.aborted) return yield stopped();
  yield { type: "tool_result", call_id: readId, name: "read_file", result: { path: FILE, lines: 31 } };
  yield* words(`The label reads "1 minutes ago" because the unit is always plural. One line fixes it.\n\n`, signal);

  yield { type: "step", step: 2, max_steps: Math.max(2, max) };
  const editId = uuid();
  const editArgs = { path: FILE, diff: DIFF };
  yield { type: "tool_call", call_id: editId, name: "edit_file", args: editArgs, writes: true };
  yield { type: "confirm_required", call_id: editId, name: "edit_file", args: editArgs };
  const edited = body.auto_approve ? true : await waitForApproval(runId, editId, signal);
  if (signal.aborted) return yield stopped();
  yield { type: "tool_result", call_id: editId, name: "edit_file", result: edited ? { path: FILE, added: 2, removed: 1 } : { skipped: true }, denied: !edited };
  if (!edited) {
    yield* words(`Left \`${FILE}\` as it was. Say what you'd rather change and I'll propose another edit.`, signal);
    return yield { type: "done", reason: "complete" };
  }

  yield { type: "step", step: 3, max_steps: Math.max(3, max) };
  const runIdTool = uuid();
  const cmdArgs = { command: COMMAND, cwd: DEMO_WORKSPACE };
  yield { type: "tool_call", call_id: runIdTool, name: "bash", args: cmdArgs, writes: true };
  yield { type: "confirm_required", call_id: runIdTool, name: "bash", args: cmdArgs };
  const ran = body.auto_approve ? true : await waitForApproval(runId, runIdTool, signal);
  if (signal.aborted) return yield stopped();
  if (!ran) {
    yield { type: "tool_result", call_id: runIdTool, name: "bash", result: { skipped: true }, denied: true };
    yield* words(`The edit is in place but untested. Run \`${COMMAND}\` when you're ready.`, signal);
    return yield { type: "done", reason: "complete" };
  }
  yield { type: "activity", label: "Running the test" };
  await sleep(900, signal);
  if (signal.aborted) return yield stopped();
  yield { type: "tool_result", call_id: runIdTool, name: "bash", result: { exit_code: 0, output: "✓ src/lib/time.test.ts (6 tests) 4ms\nTest Files  1 passed (1)" } };
  yield* words(`Fixed. \`relativeTime\` now says "1 minute ago", and all 6 tests in \`src/lib/time.test.ts\` pass.`, signal);
  yield { type: "done", reason: "complete" };
}
