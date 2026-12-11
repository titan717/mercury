import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AiProvider, Effort, EffortLevel } from "@shared";
import { toEffort } from "./effort";
import type { ToolMode } from "./toolkit";
import { bestFor, findModel, modelDisplayName } from "./catalog";

/** AI settings live on this device only (localStorage "secrets.ai.settings"). Keys never leave the browser except as request headers to the AI service. */
export interface AiSettingsState {
  provider: AiProvider;
  keys: { gemini: string; openrouter: string };
  models: { gemini: string; openrouter: string; mock: string };
  /** "best" lets the service pick; "fast" models are preferred on instant effort. */
  modelChoice: "best" | "pinned";
  /** Model picked in the Models sheet (catalog id), or null for Best. */
  pick: string | null;
  /** Demo plan. Catalog models are locked on Free (blueprint p6–7) and open on Apex. */
  plan: "free" | "apex";
  effort: EffortLevel;
  customSteps: number;
  thinkingBudget: number;
  tools: { github: boolean; secrets: boolean; web: boolean };
  /** Agent toolkit: per-tool On / Ask / Off. Missing tools use their default. */
  toolModes: Record<string, ToolMode>;
  /** Demo mode only: kept in memory, never persisted. Real mode keeps the token on the server. */
  githubToken: string;
  /** The server holds a GitHub token for this account (real mode). */
  githubConnected: boolean;
  agentMode: boolean;
  /** Recall approved memory facts in every chat. */
  memoryEnabled: boolean;
  /** Use the ai.secrets bridge (v2 endpoints) for projects, usage, memory, connections, shares and upcoming. */
  bridgeSync: boolean;
  bridgeToken: string;
  /** Session-only: not persisted. */
  autoApprove: boolean;
  set: (p: Partial<Omit<AiSettingsState, "set">>) => void;
}

/** Gemini 2.5 Flash was retired on 1 Dec 2026 (requests route to 3.5 Flash-Lite), so defaults follow the current line-up. */
export const DEFAULT_MODELS = { gemini: "gemini-3.8-flash", openrouter: "openrouter/auto", mock: "mock-1" };
/** Fast defaults used by instant effort when the user hasn't pinned a model. */
export const FAST_MODELS = { gemini: "gemini-3.5-flash-lite", openrouter: "openrouter/auto", mock: "mock-1" };

export const ASSISTANT_NAME = "Grace";

/** A GitHub token found in pre-v4 storage, waiting to be moved server-side. */
let legacyGithubToken = "";
export const takeLegacyGithubToken = () => {
  const t = legacyGithubToken;
  legacyGithubToken = "";
  return t;
};

export const useAiSettings = create<AiSettingsState>()(
  persist(
    (set) => ({
      provider: "mock",
      keys: { gemini: "", openrouter: "" },
      models: { ...DEFAULT_MODELS },
      modelChoice: "best",
      pick: null,
      plan: "free",
      effort: "medium",
      customSteps: 12,
      thinkingBudget: 4096,
      tools: { github: false, secrets: true, web: true },
      toolModes: {},
      githubToken: "",
      githubConnected: false,
      agentMode: true,
      memoryEnabled: true,
      bridgeSync: false,
      bridgeToken: "",
      autoApprove: false,
      set: (p) => set(p),
    }),
    {
      name: "secrets.ai.settings",
      version: 6,
      migrate: (state, version) => {
        const s = (state ?? {}) as Partial<AiSettingsState>;
        // v4: the GitHub token no longer lives in localStorage. Hand it to the GitHub store once,
        // which moves it to the server vault, and drop it from storage.
        if (s.githubToken) legacyGithubToken = s.githubToken;
        delete s.githubToken;
        // v1 had no instant/ultra and pinned models only; v3 adds the model catalog and plan.
        const base = version < 2 ? { modelChoice: "pinned" as const } : {};
        // v5: drop retired Gemini 2.x picks so nobody is stuck on a model Google no longer serves.
        if (s.models && /^gemini-(1|2)\./.test(s.models.gemini ?? "")) s.models = { ...s.models, gemini: DEFAULT_MODELS.gemini };
        // v6: the agent toolkit adds web tools (on by default) and per-tool modes.
        s.tools = { github: false, secrets: true, ...(s.tools ?? {}), web: s.tools?.web ?? true };
        s.toolModes = s.toolModes ?? {};
        return { memoryEnabled: true, bridgeSync: false, bridgeToken: "", ...base, pick: null, plan: "free", ...s } as AiSettingsState;
      },
      partialize: ({ autoApprove: _a, set: _s, githubToken: _g, ...rest }) => rest as Partial<AiSettingsState>,
    },
  ),
);

export function currentModel(s: AiSettingsState, override?: string): string {
  if (override) return override;
  if (s.provider === "mock") return findModel(s.pick)?.id ?? bestFor(s.effort).id;
  if (s.modelChoice === "best") return s.effort === "instant" ? FAST_MODELS[s.provider] : DEFAULT_MODELS[s.provider];
  const pinned = s.models[s.provider];
  // Gemini 1.x and 2.x are retired; never send them even if an old setting lingers.
  if (s.provider === "gemini" && pinned && /^gemini-(1|2)\./.test(pinned)) return DEFAULT_MODELS.gemini;
  return pinned || DEFAULT_MODELS[s.provider];
}

/** Short display name for the header chip. */
export function modelLabel(s: AiSettingsState): string {
  if (s.provider === "mock") {
    const m = findModel(s.pick);
    // AI blueprint p1: the mascot chip reads "Grace 3.5" while Best is selected.
    return m ? modelDisplayName(m) : `${ASSISTANT_NAME} 3.5`;
  }
  if (s.modelChoice === "best") return `${ASSISTANT_NAME} · Best`;
  const id = s.models[s.provider] || DEFAULT_MODELS[s.provider];
  const short = id.split("/").pop() ?? id;
  return short.length > 22 ? `${short.slice(0, 21)}…` : short;
}

export function currentKey(s: AiSettingsState): string {
  return s.provider === "mock" ? "" : s.keys[s.provider];
}

export function effortOf(s: AiSettingsState): Effort {
  return toEffort(s.effort, { maxSteps: s.customSteps, thinkingBudget: s.thinkingBudget });
}

export const PROVIDER_LABEL: Record<AiProvider, string> = { mock: "Demo agent", gemini: "Gemini", openrouter: "OpenRouter" };
