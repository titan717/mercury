import { describe, expect, it } from "vitest";
import type { AiChatRequest, AiStreamEvent } from "@shared";
import { demoAgentStream, demoConfirm } from "./demoAgent";

const req = (agent_mode: boolean) => ({ provider: "mock", model: "demo", agent_mode, auto_approve: true, effort: { preset: "medium", maxSteps: 8 }, messages: [{ role: "user", content: "fix it" }] }) as unknown as AiChatRequest;

async function run(agent: boolean, decide: (name: string) => boolean) {
  const out: AiStreamEvent[] = [];
  let runId = "";
  for await (const ev of demoAgentStream(req(agent), new AbortController().signal)) {
    out.push(ev);
    if (ev.type === "run") runId = ev.run_id;
    if (ev.type === "confirm_required") {
      const { call_id, name } = ev;
      setTimeout(() => demoConfirm(runId, call_id, decide(name)), 0);
    }
  }
  return out;
}

describe("demo agent", () => {
  it("asks before the edit and the command even with auto approve on, then finishes", async () => {
    const ev = await run(true, () => true);
    const asks = ev.filter((e) => e.type === "confirm_required").map((e) => (e as { name: string }).name);
    expect(asks).toEqual(["edit_file", "bash"]);
    expect(ev.at(-1)).toEqual({ type: "done", reason: "complete" });
    const text = ev.filter((e) => e.type === "text").map((e) => (e as { delta: string }).delta).join("");
    expect(text).toMatch(/^Demo run on a sample project/);
  }, 15000);
  it("stops after a denied edit without running the command", async () => {
    const ev = await run(true, () => false);
    expect(ev.filter((e) => e.type === "confirm_required")).toHaveLength(1);
    expect(ev.some((e) => e.type === "tool_result" && (e as { denied?: boolean }).denied)).toBe(true);
  }, 15000);
  it("describes the fix without tools when agent mode is off", async () => {
    const ev = await run(false, () => true);
    expect(ev.some((e) => e.type === "tool_call")).toBe(false);
  }, 15000);
});
