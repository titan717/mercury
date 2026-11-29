import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { screen, fireEvent, render, act } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { MODELS, PLUGINS, SKILLS, bestFor, findModel, modelDisplayName } from "../../../lib/ai/catalog";
import { useAgent, isRunning, lastTurn, titleFrom, fmtWorked } from "../../../lib/ai/agent";
import { useAiSettings, currentModel, modelLabel } from "../../../lib/ai/settings";
import { streamChat } from "../../../lib/ai/client";
import { ModelSheet } from "../ModelSheet";
import PluginsPage, { searchItems } from "./Plugins";
import AgentHome from "./AgentHome";
import AgentSession from "./AgentSession";

const initialAgent = useAgent.getState();
const initialSettings = useAiSettings.getState();

function at(path: string, el: React.ReactNode) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/ai/agent" element={el} />
        <Route path="/ai/plugins" element={el} />
        <Route path="/ai/agent/s/:id" element={<AgentSession />} />
        <Route path="/ai/apex" element={<div data-testid="apex" />} />
        <Route path="*" element={<div data-testid="elsewhere" />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("AI blueprint catalog (p6–7, p10–13)", () => {
  it("lists the blueprint models in order with badges", () => {
    expect(MODELS.map(modelDisplayName)).toEqual([
      "GPT-6.2 Sol",
      "GPT-6.2 Astra",
      "Gemini 4 Carbon",
      "Gemini 4 Neon",
      "Claude Sonnet 5.5",
      "Claude Opus 5.5",
      "Claude Fable 5.2",
      "Kimi K3 Thinking",
      "GLM 5.3 Thinking",
      "Grok 4.7",
      "Nemotron 3.5 Super VL Thinking",
    ]);
    expect(MODELS.filter((m) => m.max).map((m) => m.name)).toEqual(["GPT-6.2 Astra", "Gemini 4 Carbon", "Claude Opus 5.5", "Claude Fable 5.2"]);
    expect(MODELS.filter((m) => m.isNew).map((m) => m.name)).toEqual(["GPT-6.2 Sol", "GPT-6.2 Astra", "Gemini 4 Neon"]);
    expect(findModel("nope")).toBeNull();
    expect(bestFor("instant").id).toBe("gpt-6.2-sol");
  });

  it("search finds 'ship a full' like p13", () => {
    const p = searchItems(PLUGINS, "ship a full", {});
    expect(p.map((i) => i.name)).toEqual(["Ship a Full-Stack App", "oss-matt", "Link"]);
    const s = searchItems(SKILLS, "ship a full", { graphify: true, php2shell: true, "reverse-engineer": true, "security-audit": true });
    expect(s.slice(0, 3).map((i) => i.name)).toEqual(["Website audit", "LBO", "Draft contract"]);
  });
});

describe("Models sheet", () => {
  beforeEach(() => useAiSettings.setState({ ...initialSettings, provider: "mock", plan: "free", pick: null }));

  it("locks models on Free and sends you to Apex", () => {
    at("/ai/agent", <ModelSheet open onClose={() => {}} />);
    expect(screen.getByText("Selects the best available model.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("option", { name: /Claude Opus 5\.5, Max, locked/ }));
    expect(screen.getByTestId("apex")).toBeInTheDocument();
    expect(useAiSettings.getState().pick).toBeNull();
  });

  it("picks a model on Apex and uses it for chats", () => {
    useAiSettings.setState({ plan: "apex" });
    at("/ai/agent", <ModelSheet open onClose={() => {}} />);
    fireEvent.click(screen.getByRole("option", { name: /Grok 4\.7/ }));
    const s = useAiSettings.getState();
    expect(s.pick).toBe("grok-4.7");
    expect(currentModel(s)).toBe("grok-4.7");
    expect(modelLabel(s)).toBe("Grok 4.7");
    expect(modelLabel({ ...s, pick: null })).toBe("Grace 3.5");
  });
});

describe("Mock AI stream", () => {
  it("streams in the browser for the demo provider", async () => {
    const ctrl = new AbortController();
    const types: string[] = [];
    let text = "";
    for await (const ev of streamChat(
      { provider: "mock", model: "best", effort: { level: "instant" }, messages: [{ role: "user", content: "hey" }], agent_mode: false, tools_enabled: { github: false, secrets: false }, auto_approve: false, secrets_api_url: "" },
      { providerKey: "", githubToken: "", secretsToken: null },
      ctrl.signal,
    )) {
      types.push(ev.type);
      if (ev.type === "text") text += ev.delta;
    }
    expect(types).toContain("thinking.summary");
    expect(text).toMatch(/^Hey! Good (morning|afternoon|evening)\./);
  });
});

describe("Plugins (p10–13)", () => {
  beforeEach(() => useAgent.setState({ ...initialAgent, installed: { graphify: true } }));

  it("installs from Discover and toggles in Installed", () => {
    at("/ai/plugins", <PluginsPage />);
    expect(screen.getByText("Recommended for you")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Install GitHub"));
    expect(useAgent.getState().installed.github).toBe(true);
    expect(useAgent.getState().setup.tool).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: "Skills" }));
    fireEvent.click(screen.getByRole("radio", { name: "Installed" }));
    fireEvent.click(screen.getByRole("switch", { name: /Graphify on/ }));
    expect(useAgent.getState().installed.graphify).toBe(false);
  });
});

describe("Agent home and sessions (p5, p14–18)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useAgent.setState({ ...initialAgent, sessions: [], incognito: false, setup: { tool: false, plugin: false, session: false } });
  });
  afterEach(() => vi.useRealTimers());

  it("helpers", () => {
    expect(titleFrom("Build ai.secrets AI Bridge Service\nmore")).toBe("Build ai.secrets AI Bridge Service");
    expect(fmtWorked(65_000)).toBe("1m 5s");
  });

  it("shows setup and suggestions, then runs a Do session to the end", () => {
    at("/ai/agent", <AgentHome />);
    expect(screen.getByText("0/3")).toBeInTheDocument();
    expect(screen.getByText("Diagnose churn from usage")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: /Do:/ }));
    expect(screen.queryByText("Model")).toBeNull();
    fireEvent.change(screen.getByLabelText("Do anything"), { target: { value: "Ship a weekly changelog" } });
    fireEvent.click(screen.getByLabelText("Send"));
    const s = useAgent.getState().sessions[0];
    expect(s.kind).toBe("do");
    expect(isRunning(s)).toBe(true);
    expect(screen.getByLabelText("Stop")).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(30_000));
    const done = useAgent.getState().sessions[0];
    expect(isRunning(done)).toBe(false);
    expect(lastTurn(done).answer).toMatch(/Finished/);
    expect(useAgent.getState().artifacts).toHaveLength(1);
    expect(useAgent.getState().setup.session).toBe(true);
  });

  it("incognito shows the blueprint copy and keeps sessions out of storage", () => {
    useAgent.setState({ incognito: true });
    at("/ai/agent", <AgentHome />);
    expect(screen.getByText("Incognito Mode")).toBeInTheDocument();
    expect(screen.getByText(/sessions won't appear in your library/)).toBeInTheDocument();
    act(() => void useAgent.getState().create("hey", "ask"));
    const saved = JSON.parse(localStorage.getItem("secrets.ai.agent") ?? "{}");
    expect(saved.state.sessions).toHaveLength(0);
  });
});
