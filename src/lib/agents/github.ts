import { create } from "zustand";
import { useAiSettings } from "../ai/settings";

/** GitHub plugin. The token is the same one agents use for GitHub tools; it stays on this device. */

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
  /** Verify a token (or the saved one) and load the account. */
  connect: (token?: string) => Promise<boolean>;
  disconnect: () => void;
}

async function gh<T>(path: string, token: string): Promise<T> {
  const r = await fetch(`https://api.github.com${path}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
  });
  if (r.status === 401) throw new Error("GitHub didn’t accept that token. Check it hasn’t expired and was copied whole.");
  if (r.status === 403) throw new Error("GitHub is rate-limiting this token. Give it a minute.");
  if (!r.ok) throw new Error(`GitHub answered ${r.status}.`);
  return (await r.json()) as T;
}

export const useGithub = create<GhState>()((set) => ({
  phase: "idle",
  repos: [],
  connect: async (token) => {
    const t = (token ?? useAiSettings.getState().githubToken).trim();
    if (!t) {
      set({ phase: "idle" });
      return false;
    }
    set({ phase: "checking", error: undefined });
    try {
      const [profile, repos] = await Promise.all([
        gh<GhProfile>("/user", t),
        gh<GhRepo[]>("/user/repos?sort=pushed&per_page=6&affiliation=owner,collaborator", t).catch(() => [] as GhRepo[]),
      ]);
      const s = useAiSettings.getState();
      s.set({ githubToken: t, tools: { ...s.tools, github: token ? true : s.tools.github } });
      set({ phase: "connected", profile, repos });
      return true;
    } catch (e) {
      set({ phase: "error", error: (e as Error).message });
      return false;
    }
  },
  disconnect: () => {
    const s = useAiSettings.getState();
    s.set({ githubToken: "", tools: { ...s.tools, github: false } });
    set({ phase: "idle", profile: undefined, repos: [], error: undefined });
  },
}));
