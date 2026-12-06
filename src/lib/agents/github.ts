import { create } from "zustand";
import { useAiSettings, takeLegacyGithubToken } from "../ai/settings";
import { USE_MOCKS } from "../../config";
import { apiRaw, errorMessage } from "../api";

/**
 * GitHub plugin. In real mode the token is sent once to the server, which verifies it, seals it
 * (AES-256-GCM) and only ever returns the account. The browser never stores it, so a script
 * injected into the page can't read it. Demo mode keeps it in memory for this tab only.
 */

export const GITHUB_TOKEN_URL =
  "https://github.com/settings/personal-access-tokens/new?name=Mercury&description=Mercury%20agents&contents=read&pull_requests=write&issues=write&metadata=read";

export interface GhProfile {
  login: string;
  name: string | null;
  avatar_url: string;
  html_url: string;
  public_repos: number;
}
export interface GhRepo {
  id: number;
  full_name: string;
  private: boolean;
  html_url: string;
  language: string | null;
  pushed_at: string;
  stargazers_count: number;
}

type Phase = "idle" | "checking" | "connected" | "error";

interface GhState {
  phase: Phase;
  profile?: GhProfile;
  repos: GhRepo[];
  error?: string;
  /** Verify a new token, or load the account the server already holds. */
  connect: (token?: string) => Promise<boolean>;
  disconnect: () => Promise<void>;
}

interface GhAccount {
  connected: boolean;
  reason?: "expired";
  profile?: GhProfile;
  repos?: GhRepo[];
}

async function direct<T>(path: string, token: string): Promise<T> {
  const r = await fetch(`https://api.github.com${path}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
  });
  if (r.status === 401) throw new Error("GitHub didn’t accept that token. Check it hasn’t expired and was copied whole.");
  if (r.status === 403) throw new Error("GitHub is rate-limiting this token. Give it a minute.");
  if (!r.ok) throw new Error(`GitHub answered ${r.status}.`);
  return (await r.json()) as T;
}

async function demoAccount(t: string): Promise<GhAccount> {
  const [profile, repos] = await Promise.all([
    direct<GhProfile>("/user", t),
    direct<GhRepo[]>("/user/repos?sort=pushed&per_page=6&affiliation=owner,collaborator", t).catch(() => [] as GhRepo[]),
  ]);
  return { connected: true, profile, repos };
}

export const useGithub = create<GhState>()((set) => ({
  phase: "idle",
  repos: [],
  connect: async (token) => {
    const s = useAiSettings.getState();
    const t = (token ?? (takeLegacyGithubToken() || (USE_MOCKS ? s.githubToken : ""))).trim();
    if (!t && (USE_MOCKS || !s.githubConnected)) {
      set({ phase: "idle" });
      return false;
    }
    set({ phase: "checking", error: undefined });
    try {
      const acc: GhAccount = USE_MOCKS
        ? await demoAccount(t)
        : t
          ? await apiRaw<GhAccount>("PUT /v1/integrations/github", { body: { token: t } })
          : await apiRaw<GhAccount>("GET /v1/integrations/github");
      if (!acc.connected || !acc.profile) {
        s.set({ githubConnected: false, githubToken: "" });
        set({ phase: acc.reason === "expired" ? "error" : "idle", error: acc.reason === "expired" ? "That GitHub token expired. Paste a fresh one." : undefined, profile: undefined, repos: [] });
        return false;
      }
      s.set({
        githubToken: USE_MOCKS ? t : "",
        githubConnected: true,
        tools: { ...s.tools, github: token ? true : s.tools.github },
      });
      set({ phase: "connected", profile: acc.profile, repos: acc.repos ?? [] });
      return true;
    } catch (e) {
      set({ phase: "error", error: errorMessage(e) });
      return false;
    }
  },
  disconnect: async () => {
    const s = useAiSettings.getState();
    if (!USE_MOCKS) await apiRaw("DELETE /v1/integrations/github").catch(() => {});
    s.set({ githubToken: "", githubConnected: false, tools: { ...s.tools, github: false } });
    set({ phase: "idle", profile: undefined, repos: [], error: undefined });
  },
}));
