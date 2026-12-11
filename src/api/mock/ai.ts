/**
 * Keyless AI demo: streams a short answer, runs a fake read tool, then asks for
 * approval before a write action. It mirrors the ai.secrets SSE contract, so
 * switching to the real service only changes the transport.
 */
import type { AiChatRequest, AiStreamEvent } from "@shared";
import { uuid } from "../../lib/id";
import { bestFor, findModel, modelDisplayName } from "../../lib/ai/catalog";

interface Pending {
  callId: string;
  resolve: (approve: boolean) => void;
}

const pending = new Map<string, Pending>();

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve();
    const t = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(t);
        resolve();
      },
      { once: true },
    );
  });
}

function waitForApproval(runId: string, callId: string, signal: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      pending.delete(runId);
      resolve(false);
    }, 90_000);
    const done = (approve: boolean) => {
      clearTimeout(timer);
      pending.delete(runId);
      resolve(approve);
    };
    pending.set(runId, { callId, resolve: done });
    signal.addEventListener(
      "abort",
      () => {
        const p = pending.get(runId);
        if (p) p.resolve(false);
        pending.delete(runId);
        resolve(false);
      },
      { once: true },
    );
  });
}

export function mockConfirm(runId: string, callId: string, approve: boolean): void {
  const p = pending.get(runId);
  if (p && p.callId === callId) p.resolve(approve);
}

export function mockStop(runId: string): void {
  const p = pending.get(runId);
  if (p) p.resolve(false);
  pending.delete(runId);
}

const OPENERS = [
  "Here’s how I’d think about it.",
  "Good one. Let me sketch an answer.",
  "I can help with that.",
  "Let’s make this simple.",
];

const GREETING = /^(hi|hey|hello|yo|sup|hiya|good (morning|afternoon|evening))\b/i;

/** p22: "Hey! Good morning. How's your Saturday starting out?" */
function greetingReply(now = new Date()): string {
  const h = now.getHours();
  const part = h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
  const day = now.toLocaleDateString("en-US", { weekday: "long" });
  return `Hey! Good ${part}. How's your ${day} ${part === "morning" ? "starting out" : "going"}?`;
}

const CLOSERS = [
  "Want me to turn this into a message or a checklist?",
  "I can draft something you can send, if you like.",
  "Tell me which part to go deeper on.",
  "Say the word and I’ll take the next step.",
];

export async function* mockChatStream(body: AiChatRequest, signal: AbortSignal): AsyncGenerator<AiStreamEvent> {
  const runId = uuid();
  const lastUser = [...body.messages].reverse().find((m) => m.role === "user")?.content.trim() ?? "";
  const topic = lastUser.length > 90 ? `${lastUser.slice(0, 87)}…` : lastUser || "your question";
  const opener = OPENERS[Math.floor(Math.random() * OPENERS.length)];
  const closer = CLOSERS[Math.floor(Math.random() * CLOSERS.length)];

  const model = findModel(body.model) ?? bestFor(body.effort.level);
  const started = Date.now();
  yield { type: "run", run_id: runId };
  yield { type: "reasoning", delta: `Reading “${topic}” and checking what context is available. Answering with ${modelDisplayName(model)}.` };
  await sleep(380, signal);
  if (signal.aborted) {
    yield { type: "done", reason: "stopped" };
    return;
  }
  yield { type: "thinking.summary", seconds: Math.max(1, Math.round((Date.now() - started) / 1000)) };

  // Demo: "message @maya saying hi" really sends through the app tools, after approval.
  const dm = lastUser.match(/\b(?:message|text|tell|send)\s+@([a-z0-9_.]{3,24})\s+(?:saying\s+|that\s+|:\s*)?(.{1,400})$/i);
  if (dm && body.agent_mode) {
    const { runAppTool } = await import("../../lib/ai/appTools");
    const callId = uuid();
    const args = { to: `@${dm[1]}`, text: dm[2].trim() };
    yield { type: "step", step: 1, max_steps: body.effort.maxSteps ?? 8 };
    yield { type: "tool_call", call_id: callId, name: "send_message", args, writes: true };
    const ok = body.auto_approve ? true : (yield { type: "confirm_required", call_id: callId, name: "send_message", args }, await waitForApproval(runId, callId, signal));
    if (signal.aborted) {
      yield { type: "done", reason: "stopped" };
      return;
    }
    let result: unknown = { denied: true };
    if (ok) result = await runAppTool("send_message", args).catch((e: Error) => ({ error: e.message }));
    yield { type: "tool_result", call_id: callId, name: "send_message", result, denied: !ok };
    const line = !ok ? "Okay, I didn't send it." : (result as { error?: string }).error ? `I couldn't send it: ${(result as { error: string }).error}` : `Sent to @${dm[1]}.`;
    for (const w of line.split(/(\s+)/)) if (w) yield { type: "text", delta: w };
    yield { type: "done", reason: "complete" };
    return;
  }

  // Demo toolkit: "list my docks" runs the real app tool; "research …" runs a cited report.
  if (body.agent_mode && /\b(list|show)\s+(all\s+)?my\s+docks?\b/i.test(lastUser)) {
    yield* demoListDocks(signal);
    return;
  }
  const research = lastUser.match(/^(?:please\s+)?(?:do\s+)?(?:deep\s+)?research\s+(?:the\s+latest\s+on\s+|on\s+|about\s+)?(.{3,200}?)(?:\s+and\s+write.*|\s+with\s+sources.*)?[.?!]*$/i);
  if (body.agent_mode && research && body.tools_enabled.web !== false && !(body.disabled_tools ?? []).includes("deep_research")) {
    yield* demoResearch(research[1].trim(), signal);
    return;
  }

  const greeting = GREETING.test(lastUser);
  if (!greeting && lastUser.length > 12) {
    // p21: a short "Searching the web…" activity before the answer.
    yield { type: "activity", label: "Searching the web…" };
    await sleep(500, signal);
    yield { type: "activity", label: `Reading 4 sources about “${topic.slice(0, 40)}”` };
    await sleep(300, signal);
  }

  const answer = greeting
    ? greetingReply()
    : `${opener}\n\n${topic.endsWith("?") ? "Short answer: yes, and the details matter more than the headline." : "The short version: start with the smallest version that feels good, then let it grow."} I’d keep one clear goal, remove anything that doesn’t serve it, and give yourself a deadline you can actually keep.\n\n${closer}`;

  for (const word of answer.split(/(\s+)/)) {
    if (signal.aborted) {
      yield { type: "done", reason: "stopped" };
      return;
    }
    if (!word) continue;
    yield { type: "text", delta: word };
    await sleep(word.trim() ? 18 + Math.random() * 22 : 4, signal);
  }

  if (body.agent_mode && !greeting) {
    const maxSteps = body.effort.maxSteps ?? 8;
    await sleep(320, signal);
    if (signal.aborted) {
      yield { type: "done", reason: "stopped" };
      return;
    }
    yield { type: "step", step: 1, max_steps: maxSteps };

    const searchId = uuid();
    const searchArgs = { query: topic.slice(0, 64) };
    yield { type: "tool_call", call_id: searchId, name: "search_secrets", args: searchArgs, writes: false };
    await sleep(650, signal);
    if (signal.aborted) {
      yield { type: "done", reason: "stopped" };
      return;
    }
    yield {
      type: "tool_result",
      call_id: searchId,
      name: "search_secrets",
      result: { matches: 3, summary: "Found related messages in Night Owls and Weekend crew." },
    };

    if (body.tools_enabled.secrets) {
      await sleep(280, signal);
      if (signal.aborted) {
        yield { type: "done", reason: "stopped" };
        return;
      }
      yield { type: "step", step: 2, max_steps: maxSteps };
      const writeId = uuid();
      const writeArgs = {
        to: "Maya",
        text: "Quick thought from our chat: keep the soft glow, sharpen the type, and ship the smaller version on Friday.",
      };
      yield { type: "tool_call", call_id: writeId, name: "draft_message", args: writeArgs, writes: true };
      yield { type: "confirm_required", call_id: writeId, name: "draft_message", args: writeArgs };

      const approved = body.auto_approve ? true : await waitForApproval(runId, writeId, signal);
      if (signal.aborted) {
        yield { type: "done", reason: "stopped" };
        return;
      }
      yield {
        type: "tool_result",
        call_id: writeId,
        name: "draft_message",
        result: approved ? { drafted: true, to: "Maya", chars: 118 } : { drafted: false, reason: "You didn’t approve the draft." },
        denied: !approved,
      };
      await sleep(220, signal);
      const tail = approved
        ? "I put that draft in your notes. You can edit it before sending."
        : "I didn’t send anything. The draft is ready whenever you want it.";
      for (const word of tail.split(/(\s+)/)) {
        if (signal.aborted) {
          yield { type: "done", reason: "stopped" };
          return;
        }
        if (word) yield { type: "text", delta: word };
        await sleep(16, signal);
      }
    }
  }

  yield { type: "done", reason: signal.aborted ? "stopped" : "complete" };
}

async function* say(text: string, signal: AbortSignal): AsyncGenerator<AiStreamEvent> {
  for (const w of text.split(/(\s+)/)) {
    if (signal.aborted) return;
    if (w) yield { type: "text", delta: w };
    if (w.trim()) await sleep(10, signal);
  }
}

async function* demoListDocks(signal: AbortSignal): AsyncGenerator<AiStreamEvent> {
  const { runAppTool } = await import("../../lib/ai/appTools");
  const callId = uuid();
  yield { type: "step", step: 1, max_steps: 4 };
  yield { type: "tool_call", call_id: callId, name: "list_docks", args: {}, writes: false };
  yield { type: "activity", label: "Checking your Docks…" };
  const result = (await runAppTool("list_docks", {}).catch((e: Error) => ({ error: e.message }))) as
    | { name: string; handle?: string; channels: { name: string }[] }[]
    | { error: string };
  yield { type: "tool_result", call_id: callId, name: "list_docks", result };
  const text = Array.isArray(result)
    ? result.length
      ? `You're in ${result.length} Dock${result.length === 1 ? "" : "s"}:\n\n${result
          .map((d) => `- **${d.name}**${d.handle ? ` (@${d.handle})` : ""}: ${d.channels.map((c) => c.name).join(", ") || "no channels yet"}`)
          .join("\n")}\n\nWant me to rename one, add a channel or make an invite link?`
      : "You aren't in any Docks yet. Want me to create a private one?"
    : `I couldn't load your Docks: ${result.error}`;
  yield* say(text, signal);
  yield { type: "done", reason: signal.aborted ? "stopped" : "complete" };
}

interface DemoSource { n: number; title: string; url: string; excerpt: string }

/** Demo research uses Wikipedia's public search (CORS-enabled), so sources are real links. */
async function wikiSources(q: string): Promise<DemoSource[]> {
  try {
    const r = await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&origin=*&srlimit=5&srsearch=${encodeURIComponent(q)}`,
    );
    const j = (await r.json()) as { query?: { search?: { title: string; snippet: string }[] } };
    return (j.query?.search ?? []).map((x, i) => ({
      n: i + 1,
      title: x.title,
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(x.title.replace(/ /g, "_")).replace(/\(/g, "%28").replace(/\)/g, "%29")}`,
      excerpt: x.snippet.replace(/<[^>]+>/g, "").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&#0?39;/g, "'"),
    }));
  } catch {
    return [];
  }
}

async function* demoResearch(question: string, signal: AbortSignal): AsyncGenerator<AiStreamEvent> {
  const callId = uuid();
  const queries = [question, `${question} overview`];
  yield { type: "step", step: 1, max_steps: 6 };
  yield { type: "tool_call", call_id: callId, name: "deep_research", args: { question, queries }, writes: false };
  yield { type: "activity", label: "Researching across sources…" };
  const sources = await wikiSources(question);
  if (signal.aborted) return yield { type: "done", reason: "stopped" };
  yield { type: "tool_result", call_id: callId, name: "deep_research", result: { question, sources } };
  if (!sources.length) {
    yield* say("I couldn't reach any sources just now. Try again in a moment, or narrow the question.", signal);
    return yield { type: "done", reason: "complete" };
  }
  const cite = (s: DemoSource) => `[${s.n}](${s.url})`;
  const body = [
    `## ${question.charAt(0).toUpperCase()}${question.slice(1)}`,
    "",
    `This is a demo report built from ${sources.length} public sources. With a real model, Grace plans several searches, reads each page and writes the analysis.`,
    "",
    "### What the sources say",
    ...sources.slice(0, 4).map((s) => `- **${s.title}**: ${s.excerpt.slice(0, 180)}${s.excerpt.length > 180 ? "…" : ""} ${cite(s)}`),
    "",
    "### Sources",
    ...sources.map((s) => `${s.n}. [${s.title}](${s.url})`),
  ].join("\n");
  yield* say(body, signal);
  yield { type: "done", reason: signal.aborted ? "stopped" : "complete" };
}
