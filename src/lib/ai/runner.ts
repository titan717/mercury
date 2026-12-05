import { create } from "zustand";
import type { AiChatRequest, AiMessage, AiStreamEvent } from "@shared";
import { apiBase } from "../../config";
import { uuid } from "../id";
import { useAiChats, getChat, assistantText, type AssistantItem, type AssistantPart } from "./chats";
import { useAiSettings, currentKey, currentModel, effortOf } from "./settings";
import { useAiUsage, estimateCost, estimateTokens } from "./usage";
import { useAiMemory, memoryPrompt, proposeFact } from "./memory";
import { getProject } from "./projects";
import { toolLabel } from "./tools";
import { confirmCall, stopRun, streamChat } from "./client";
import { getServiceToken } from "./serviceToken";
import { BRIDGE_NEEDED, useBridge } from "./connection";

export type Decision = "allow" | "deny" | "allow_session";

interface Live {
  itemId: string;
  runId?: string;
  ctrl: AbortController;
}

/**
 * In-memory registry of running streams, keyed by AI chat id, plus the tools allowed "for this
 * session" per chat. Session allowances are never persisted: a reload asks again.
 */
export const useAiRuns = create<{ live: Record<string, Live>; sessionAllow: Record<string, string[]> }>(() => ({ live: {}, sessionAllow: {} }));

export function sessionAllowed(chatId: string, tool: string) {
  return (useAiRuns.getState().sessionAllow[chatId] ?? []).includes(tool);
}

export function forgetSessionAllow(chatId: string) {
  const sessionAllow = { ...useAiRuns.getState().sessionAllow };
  delete sessionAllow[chatId];
  useAiRuns.setState({ sessionAllow });
}

const setLive = (chatId: string, l: Live | null) => {
  const live = { ...useAiRuns.getState().live };
  if (l) live[chatId] = l;
  else delete live[chatId];
  useAiRuns.setState({ live });
};

function historyOf(chatId: string): AiMessage[] {
  const chat = getChat(chatId);
  if (!chat) return [];
  const out: AiMessage[] = [];
  for (const it of chat.items) {
    if (it.kind === "user") out.push({ role: "user", content: it.text });
    else {
      const text = it.parts
        .filter((p): p is Extract<AssistantPart, { type: "text" }> => p.type === "text")
        .map((p) => p.text)
        .join("")
        .trim();
      if (text) out.push({ role: "assistant", content: text });
    }
  }
  return out;
}

function apply(it: AssistantItem, ev: AiStreamEvent): AssistantItem {
  const parts = [...it.parts];
  const last = parts[parts.length - 1];
  switch (ev.type) {
    case "run":
      return { ...it, run_id: ev.run_id };
    case "text":
    case "reasoning": {
      if (last && last.type === ev.type) parts[parts.length - 1] = { ...last, text: last.text + ev.delta };
      else parts.push({ type: ev.type, text: ev.delta });
      const t = Date.now();
      if (ev.type === "reasoning") return { ...it, parts, thinkStart: it.thinkStart ?? t, thinkEnd: undefined };
      return { ...it, parts, thinkEnd: it.thinkStart && !it.thinkEnd ? t : it.thinkEnd };
    }
    case "thinking.summary":
      return { ...it, thoughtSeconds: Math.max(0, Math.round(ev.seconds)) };
    case "activity":
      return { ...it, activity: [...(it.activity ?? []), { label: ev.label, at: Date.now() }].slice(-50) };
    case "usage.update": {
      if (typeof ev.percentUsed === "number") useAiUsage.getState().setRemotePercent(ev.percentUsed);
      return { ...it, usage: { input: ev.tokens.input, output: ev.tokens.output, cost: ev.costEstimate, estimated: false } };
    }
    case "tool_call":
      if (parts.some((p) => p.type === "tool" && p.call_id === ev.call_id)) return it;
      parts.push({ type: "tool", call_id: ev.call_id, name: ev.name, args: ev.args, writes: ev.writes });
      return { ...it, parts, activity: [...(it.activity ?? []), { label: `${toolLabel(ev.name)}…`, at: Date.now() }].slice(-50) };
    case "confirm_required": {
      const i = parts.findIndex((p) => p.type === "tool" && p.call_id === ev.call_id);
      if (i < 0) parts.push({ type: "tool", call_id: ev.call_id, name: ev.name, args: ev.args, writes: true, confirm: "pending" });
      else parts[i] = { ...(parts[i] as Extract<AssistantPart, { type: "tool" }>), confirm: "pending" };
      return { ...it, parts };
    }
    case "tool_result": {
      const i = parts.findIndex((p) => p.type === "tool" && p.call_id === ev.call_id);
      const prev = i >= 0 ? (parts[i] as Extract<AssistantPart, { type: "tool" }>) : null;
      const next: AssistantPart = {
        type: "tool",
        call_id: ev.call_id,
        name: ev.name,
        args: prev?.args ?? {},
        writes: prev?.writes ?? false,
        result: ev.result,
        denied: ev.denied,
        confirm: prev?.confirm === "pending" ? (ev.denied ? "denied" : "approved") : prev?.confirm,
      };
      if (i >= 0) parts[i] = next;
      else parts.push(next);
      return { ...it, parts };
    }
    case "step":
      return { ...it, step: { step: ev.step, max_steps: ev.max_steps } };
    case "done":
      return {
        ...it,
        status: ev.reason === "stopped" ? "stopped" : "done",
        finishedAt: Date.now(),
        note: ev.reason === "step_limit" ? "Stopped at the step limit — raise effort or max steps to let the agent go further." : it.note,
      };
    case "error":
      return { ...it, status: "error", error: ev.message, finishedAt: Date.now() };
    default:
      return it;
  }
}

export async function sendMessage(chatId: string, text: string) {
  const store = useAiChats.getState();
  if (useAiRuns.getState().live[chatId]) return;
  const chat = getChat(chatId);
  if (!chat) return;
  const s = useAiSettings.getState();

  store.addItem(chatId, { kind: "user", id: uuid(), text, at: new Date().toISOString() });
  const itemId = uuid();
  store.addItem(chatId, { kind: "assistant", id: itemId, at: new Date().toISOString(), parts: [], status: "streaming" });

  const ctrl = new AbortController();
  setLive(chatId, { itemId, ctrl });
  const patch = (fn: (it: AssistantItem) => AssistantItem) => useAiChats.getState().patchAssistant(chatId, itemId, fn);

  if (s.provider !== "mock") {
    const b = useBridge.getState();
    const stored = b.info?.providers[s.provider === "gemini" ? "google" : "openrouter"];
    const err = !b.url || !b.token ? BRIDGE_NEEDED : !currentKey(s) && !stored ? `Your bridge has no ${s.provider === "gemini" ? "Gemini" : "OpenRouter"} key. Add one in Agents settings, or run secrets-ai auth set ${s.provider === "gemini" ? "google" : "openrouter"} on the bridge machine.` : null;
    if (err) {
      patch((it) => ({ ...it, status: "error", error: err }));
      setLive(chatId, null);
      return;
    }
  }

  const project = getProject(chat.projectId);
  const model = currentModel(s, project?.defaultModel || undefined);
  patch((it) => ({ ...it, model }));
  const system = [
    project?.systemPrompt.trim(),
    project && (project.workspace || project.repo) ? `Project "${project.name}"${project.repo ? `, repo ${project.repo}` : ""}${project.workspace ? `, workspace ${project.workspace}` : ""}.` : "",
    chat.systemPrompt.trim(),
    s.memoryEnabled && !chat.incognito ? memoryPrompt(useAiMemory.getState().facts) : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const body: AiChatRequest = {
    provider: s.provider,
    model,
    effort: effortOf(s),
    system_prompt: system || undefined,
    messages: historyOf(chatId),
    agent_mode: s.agentMode,
    tools_enabled: { github: s.tools.github && !!s.githubToken, secrets: s.tools.secrets },
    auto_approve: s.autoApprove,
    secrets_api_url: apiBase(),
  };

  // Batch text deltas to one store write per animation frame.
  let pending: AiStreamEvent[] = [];
  let raf = 0;
  const flush = () => {
    raf = 0;
    const evs = pending;
    pending = [];
    if (evs.length) patch((it) => evs.reduce(apply, it));
  };

  try {
    const secretsToken = s.provider === "mock" || !s.tools.secrets ? null : await getServiceToken();
    for await (const ev of streamChat(body, { providerKey: currentKey(s), githubToken: s.tools.github ? s.githubToken : "", secretsToken }, ctrl.signal)) {
      if (ev.type === "run") {
        const l = useAiRuns.getState().live[chatId];
        if (l) setLive(chatId, { ...l, runId: ev.run_id });
      }
      pending.push(ev);
      if (ev.type === "confirm_required" && sessionAllowed(chatId, ev.name)) {
        // "Allow for this session" covers this tool: answer without asking, and say so on the row.
        const runId = useAiRuns.getState().live[chatId]?.runId;
        pending.push({ type: "tool_call", call_id: ev.call_id, name: ev.name, args: ev.args, writes: true });
        if (runId) {
          queueMicrotask(() => {
            useAiChats.getState().patchAssistant(chatId, itemId, (it) => ({ ...it, parts: it.parts.map((p) => (p.type === "tool" && p.call_id === ev.call_id ? { ...p, confirm: "approved" as const, allowedBy: "session" as const } : p)) }));
            void confirmCall(runId, ev.call_id, true, s.provider).catch(() => {});
          });
        }
      }
      if (ev.type === "text" || ev.type === "reasoning") {
        if (!raf) raf = requestAnimationFrame(flush);
      } else {
        if (raf) cancelAnimationFrame(raf);
        flush();
      }
    }
    if (raf) cancelAnimationFrame(raf);
    flush();
    patch((it) => (it.status === "streaming" ? { ...it, status: ctrl.signal.aborted ? "stopped" : "done", finishedAt: Date.now() } : it));
  } catch (e) {
    if (raf) cancelAnimationFrame(raf);
    flush();
    patch((it) => ({ ...it, status: "error", error: (e as Error).message, finishedAt: Date.now() }));
  } finally {
    finishTurn(chatId, itemId, text, body.messages, system, model);
    patch((it) => ({
      ...it,
      parts: it.parts.map((p) => (p.type === "tool" && p.confirm === "pending" ? { ...p, confirm: "denied" as const } : p)),
    }));
    setLive(chatId, null);
  }
}

/** Record usage (real if the bridge sent usage.update, else estimated) and propose a memory fact. */
function finishTurn(chatId: string, itemId: string, userText: string, history: AiMessage[], system: string, model: string) {
  const chat = getChat(chatId);
  const it = chat?.items.find((i): i is AssistantItem => i.id === itemId && i.kind === "assistant");
  if (!chat || !it) return;
  const patch = (fn: (x: AssistantItem) => AssistantItem) => useAiChats.getState().patchAssistant(chatId, itemId, fn);
  const out = assistantText(it);
  const reasoning = it.parts.filter((p) => p.type === "reasoning").map((p) => (p as { text: string }).text).join("");
  let usage = it.usage;
  if (!usage && (out || reasoning)) {
    const input = estimateTokens(system + history.map((m) => m.content).join("\n"));
    const output = estimateTokens(out + reasoning);
    usage = { input, output, cost: estimateCost(model, input, output), estimated: true };
    patch((x) => ({ ...x, usage }));
  }
  if (usage && (usage.input || usage.output)) useAiUsage.getState().add({ at: Date.now(), model, input: usage.input, output: usage.output, cost: usage.cost, estimated: usage.estimated });

  const s = useAiSettings.getState();
  if (!chat.incognito && s.memoryEnabled && it.status === "done") {
    const fact = proposeFact(userText);
    const known = useAiMemory.getState().facts.some((f) => f.text.toLowerCase() === fact?.toLowerCase());
    if (fact && !known) patch((x) => ({ ...x, memoryProposal: { text: fact, state: "pending" } }));
  }
}

/** Re-run the user turn that produced this assistant item. */
export async function regenerate(chatId: string, assistantItemId: string) {
  const chat = getChat(chatId);
  if (!chat || useAiRuns.getState().live[chatId]) return;
  const idx = chat.items.findIndex((i) => i.id === assistantItemId);
  const user = [...chat.items.slice(0, idx)].reverse().find((i) => i.kind === "user");
  if (!user || user.kind !== "user") return;
  useAiChats.getState().truncate(chatId, user.id);
  await sendMessage(chatId, user.text);
}

export async function stopChat(chatId: string) {
  const l = useAiRuns.getState().live[chatId];
  if (!l) return;
  if (l.runId) await stopRun(l.runId, useAiSettings.getState().provider);
  l.ctrl.abort();
  useAiChats.getState().patchAssistant(chatId, l.itemId, (it) => (it.status === "streaming" ? { ...it, status: "stopped" } : it));
}

export async function answerConfirm(chatId: string, callId: string, decision: Decision | boolean) {
  const d: Decision = decision === true ? "allow" : decision === false ? "deny" : decision;
  const approve = d !== "deny";
  const l = useAiRuns.getState().live[chatId];
  if (!l?.runId) throw new Error("This run has already ended.");
  if (d === "allow_session") {
    const it = getChat(chatId)?.items.find((i) => i.id === l.itemId);
    const part = it?.kind === "assistant" ? it.parts.find((p) => p.type === "tool" && p.call_id === callId) : undefined;
    if (part?.type === "tool") {
      const st = useAiRuns.getState();
      const cur = st.sessionAllow[chatId] ?? [];
      if (!cur.includes(part.name)) useAiRuns.setState({ sessionAllow: { ...st.sessionAllow, [chatId]: [...cur, part.name] } });
    }
  }
  const set = (confirm: "pending" | "approved" | "denied") =>
    useAiChats.getState().patchAssistant(chatId, l.itemId, (it) => ({
      ...it,
      parts: it.parts.map((p) => (p.type === "tool" && p.call_id === callId ? { ...p, confirm } : p)),
    }));
  set(approve ? "approved" : "denied");
  try {
    await confirmCall(l.runId, callId, approve, useAiSettings.getState().provider);
  } catch (e) {
    set("pending");
    throw e;
  }
}
