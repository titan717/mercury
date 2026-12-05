import type { AiChatRequest, AiProvider, AiStreamEvent } from "@shared";
import { MODELS, modelDisplayName } from "./catalog";
import { BRIDGE_NEEDED, useBridge } from "./connection";
import { demoAgentStream, demoConfirm, demoStop } from "./demoAgent";

/** The connected bridge (URL + token from this device), or an error the run can show. */
function target(): { url: string; auth: Record<string, string> } {
  const { url, token } = useBridge.getState();
  if (!url || !token) throw new AiHttpError(0, BRIDGE_NEEDED);
  return { url, auth: { Authorization: `Bearer ${token}` } };
}

export class AiHttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function readError(res: Response): Promise<string> {
  try {
    const j = (await res.json()) as { message?: string; error?: string };
    return j.message || j.error || `AI service returned ${res.status}`;
  } catch {
    return `AI service returned ${res.status}`;
  }
}

function networkMessage(e: unknown) {
  return e instanceof TypeError ? `Can't reach your bridge at ${useBridge.getState().url}. Check that it's running, then test the connection in Agents settings.` : (e as Error).message;
}

export interface StreamHeaders {
  providerKey?: string;
  githubToken?: string;
  secretsToken?: string | null;
}

function headersFor(h: StreamHeaders): Record<string, string> {
  const out: Record<string, string> = { "Content-Type": "application/json", Accept: "text/event-stream" };
  if (h.providerKey) out["x-provider-key"] = h.providerKey;
  if (h.githubToken) out["x-github-token"] = h.githubToken;
  if (h.secretsToken) out["x-secrets-token"] = h.secretsToken;
  return out;
}

/** POST /v1/chat and yield parsed SSE events from the ReadableStream. */
export async function* streamChat(body: AiChatRequest, h: StreamHeaders, signal: AbortSignal): AsyncGenerator<AiStreamEvent> {
  // The keyless demo runs in the browser on a sample project.
  if (body.provider === "mock") {
    yield* demoAgentStream(body, signal);
    return;
  }
  const t = target();
  let res: Response;
  try {
    res = await fetch(`${t.url}/v1/chat`, { method: "POST", headers: { ...headersFor(h), ...t.auth }, body: JSON.stringify(body), signal });
  } catch (e) {
    if (signal.aborted) return;
    throw new Error(networkMessage(e));
  }
  if (!res.ok || !res.body) throw new AiHttpError(res.status, await readError(res));
  const runHeader = res.headers.get("x-run-id");
  if (runHeader) yield { type: "run", run_id: runHeader };

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += value;
      let idx: number;
      while ((idx = buf.search(/\r?\n\r?\n/)) >= 0) {
        const block = buf.slice(0, idx);
        buf = buf.slice(idx + (buf[idx] === "\r" ? 4 : 2));
        const data = block
          .split(/\r?\n/)
          .filter((l) => l.startsWith("data:"))
          .map((l) => l.slice(5).replace(/^ /, ""))
          .join("\n");
        if (!data) continue; // comment / heartbeat
        try {
          yield JSON.parse(data) as AiStreamEvent;
        } catch {
          /* ignore malformed frame */
        }
      }
    }
  } catch (e) {
    if (signal.aborted) return;
    throw new Error(networkMessage(e));
  } finally {
    reader.releaseLock();
  }
}

export async function stopRun(runId: string, provider?: AiProvider) {
  if (provider === "mock") return demoStop(runId);
  try {
    const t = target();
    await fetch(`${t.url}/v1/chat/${encodeURIComponent(runId)}/stop`, { method: "POST", headers: t.auth });
  } catch {
    /* closing the stream also stops the run */
  }
}

export async function confirmCall(runId: string, call_id: string, approve: boolean, provider?: AiProvider) {
  if (provider === "mock") return demoConfirm(runId, call_id, approve);
  const t = target();
  const res = await fetch(`${t.url}/v1/chat/${encodeURIComponent(runId)}/confirm`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...t.auth },
    body: JSON.stringify({ call_id, approve }),
  }).catch((e) => {
    throw new Error(networkMessage(e));
  });
  if (!res.ok) throw new AiHttpError(res.status, await readError(res));
}

export interface ModelOption {
  id: string;
  name: string;
}

export async function fetchModels(provider: AiProvider, key: string, signal?: AbortSignal): Promise<ModelOption[]> {
  if (provider === "mock") return MODELS.map((m) => ({ id: m.id, name: modelDisplayName(m) }));
  const t = target();
  const res = await fetch(`${t.url}/v1/models?provider=${provider}`, { headers: { ...t.auth, ...(key ? { "x-provider-key": key } : {}) }, signal }).catch((e) => {
    throw new Error(networkMessage(e));
  });
  if (!res.ok) throw new AiHttpError(res.status, await readError(res));
  const j = (await res.json()) as { models?: ModelOption[] };
  return j.models ?? [];
}

/** Ask the bridge to check the provider key (stored on the bridge, or the one typed here). */
export async function testProvider(provider: AiProvider, key: string): Promise<{ ok: boolean; message: string; models?: number }> {
  const t = target();
  const res = await fetch(`${t.url}/v1/settings/test-connection`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...t.auth, ...(key ? { "x-provider-key": key } : {}) },
    body: JSON.stringify({ provider: provider === "gemini" ? "google" : provider }),
  }).catch((e) => {
    throw new Error(networkMessage(e));
  });
  if (!res.ok) throw new AiHttpError(res.status, await readError(res));
  return (await res.json()) as { ok: boolean; message: string; models?: number };
}
