/**
 * Data for the AI section, taken from the ai.secrets blueprint (pages 5–19).
 * Names, badges, descriptions and order match the blueprint; text the blueprint cuts off
 * with "…" is completed in the same voice (see docs/BLUEPRINT-NOTES.md).
 */

export type BrandKey =
  | "openai" | "gemini" | "claude" | "kimi" | "glm" | "grok" | "nvidia"
  | "github" | "gmail" | "outlook" | "supabase" | "notion" | "linear" | "stripe" | "plug" | "doc" | "search" | "sliders" | "megaphone"
  | "openrouter" | "copilot" | "ollama" | "anthropic";

export interface CatalogModel {
  id: string;
  name: string;
  vendor: string;
  icon: BrandKey;
  /** Blueprint "New" badge. */
  isNew?: boolean;
  /** Blueprint "Max" badge: needs the Apex plan's top tier. */
  max?: boolean;
  /** Shown as a lighter "Thinking" suffix after the name. */
  thinking?: boolean;
  /** One line used in answers ("Answered with …") and the model's tooltip. */
  blurb: string;
}

/** Models sheet (p6–7), in blueprint order. "Best" is not listed here; it is the default choice. */
export const MODELS: CatalogModel[] = [
  { id: "gpt-6.2-sol", name: "GPT-6.2 Sol", vendor: "OpenAI", icon: "openai", isNew: true, blurb: "Fast, balanced everyday model." },
  { id: "gpt-6.2-astra", name: "GPT-6.2 Astra", vendor: "OpenAI", icon: "openai", max: true, isNew: true, blurb: "OpenAI's most capable model for long, hard tasks." },
  { id: "gemini-4-carbon", name: "Gemini 4 Carbon", vendor: "Google", icon: "gemini", max: true, blurb: "Google's top model with very long context." },
  { id: "gemini-4-neon", name: "Gemini 4 Neon", vendor: "Google", icon: "gemini", isNew: true, blurb: "Quick multimodal model for images and short answers." },
  { id: "claude-sonnet-5.5", name: "Claude Sonnet 5.5", vendor: "Anthropic", icon: "claude", blurb: "Careful writer and coder for most work." },
  { id: "claude-opus-5.5", name: "Claude Opus 5.5", vendor: "Anthropic", icon: "claude", max: true, blurb: "Anthropic's deepest reasoning model." },
  { id: "claude-fable-5.2", name: "Claude Fable 5.2", vendor: "Anthropic", icon: "claude", max: true, blurb: "Long-form, creative and narrative writing." },
  { id: "kimi-k3-thinking", name: "Kimi K3", vendor: "Moonshot AI", icon: "kimi", thinking: true, blurb: "Open model that thinks step by step." },
  { id: "glm-5.3-thinking", name: "GLM 5.3", vendor: "Zhipu AI", icon: "glm", thinking: true, blurb: "Open reasoning model, strong at code." },
  { id: "grok-4.7", name: "Grok 4.7", vendor: "xAI", icon: "grok", blurb: "Up-to-date answers with a direct tone." },
  { id: "nemotron-3.5-super-vl", name: "Nemotron 3.5 Super VL", vendor: "NVIDIA", icon: "nvidia", thinking: true, blurb: "Vision-language model for screenshots and charts." },
];

export const BEST_MODEL = { id: "best", name: "Best", sub: "Selects the best available model." };
export const findModel = (id: string | null | undefined) => MODELS.find((m) => m.id === id) ?? null;
export const modelDisplayName = (m: CatalogModel) => (m.thinking ? `${m.name} Thinking` : m.name);

/** What "Best" resolves to, by effort (used for "Answered with …"). */
export function bestFor(effort: string): CatalogModel {
  if (effort === "instant" || effort === "low") return MODELS[0];
  if (effort === "ultra") return MODELS[5];
  return MODELS[4];
}

export interface CatalogItem {
  id: string;
  kind: "plugin" | "skill";
  name: string;
  desc: string;
  icon: BrandKey;
  /** Skill category (Discover → Skills). */
  category?: "Builders" | "Marketing" | "Finance" | "Legal";
  /** Plugins that are also connectors show up under Sources → Connectors once installed. */
  connector?: boolean;
  recommended?: boolean;
}

/** Plugins tab (p10, p13). */
export const PLUGINS: CatalogItem[] = [
  { id: "github", kind: "plugin", name: "GitHub", desc: "Search and manage your GitHub repositories", icon: "github", connector: true, recommended: true },
  { id: "gmail-calendar", kind: "plugin", name: "Gmail with Calendar", desc: "Search, create, and manage your emails and calendar events", icon: "gmail", connector: true, recommended: true },
  { id: "outlook", kind: "plugin", name: "Outlook", desc: "Search your emails and calendar events", icon: "outlook", connector: true, recommended: true },
  { id: "supabase", kind: "plugin", name: "Supabase", desc: "Build and manage your app's database, auth, and storage", icon: "supabase", connector: true, recommended: true },
  { id: "notion", kind: "plugin", name: "Notion", desc: "Search and create content on your Notion pages", icon: "notion", connector: true, recommended: true },
  { id: "linear", kind: "plugin", name: "Linear", desc: "Find, create, and update issues and projects in Linear", icon: "linear", connector: true, recommended: true },
  { id: "ship-full-stack", kind: "plugin", name: "Ship a Full-Stack App", desc: "Take a repository through database, deployment, and verification", icon: "plug" },
  { id: "oss-matt", kind: "plugin", name: "oss-matt", desc: "Matt Pocock's engineering & productivity skills, vendored from his open-source repos", icon: "plug" },
  { id: "link", kind: "plugin", name: "Link", desc: "Link by Stripe for connected wallets: complete purchases and manage saved payment methods", icon: "stripe" },
];

/** Skills tab (p11–13). */
export const SKILLS: CatalogItem[] = [
  { id: "graphify", kind: "skill", name: "Graphify", desc: "Build and explore source-grounded knowledge graphs from repositories and documents", icon: "doc", category: "Builders" },
  { id: "php2shell", kind: "skill", name: "PHP2Shell Exposure Check", desc: "Check authorised PHP apps for PHP2Shell exposure without running exploits", icon: "doc", category: "Builders" },
  { id: "reverse-engineer", kind: "skill", name: "Reverse Engineer", desc: "Reverse-engineer authorised applications, shipped binaries, Java and Android packages", icon: "doc", category: "Builders" },
  { id: "security-audit", kind: "skill", name: "security-audit", desc: "Security guidance and vulnerability review for codebases, APIs, services and infrastructure", icon: "doc", category: "Builders" },
  { id: "account-outreach", kind: "skill", name: "Account outreach", desc: "Research target accounts, build contact lists and draft first-touch emails", icon: "megaphone", category: "Marketing" },
  { id: "website-audit", kind: "skill", name: "Website audit", desc: "Enter a URL and get a full marketing audit", icon: "search", category: "Marketing" },
  { id: "lbo", kind: "skill", name: "LBO", desc: "Build a fully linked XLSX leveraged buyout model for public-to-private deals", icon: "sliders", category: "Finance" },
  { id: "draft-contract", kind: "skill", name: "Draft contract", desc: "Generate a first draft of a contract from a short brief", icon: "doc", category: "Legal" },
];

export const ALL_ITEMS = [...PLUGINS, ...SKILLS];
export const findItem = (id: string) => ALL_ITEMS.find((i) => i.id === id) ?? null;

/** p12: the blueprint account has these four skills installed and switched on. */
export const DEFAULT_INSTALLED: Record<string, boolean> = { graphify: true, php2shell: true, "reverse-engineer": true, "security-audit": true };

/** "Put Grace to work" (p5). The first three are the blueprint's; refresh rotates through the rest. */
export const SUGGESTIONS = [
  "Diagnose churn from usage",
  "Track MRR movements",
  "Ship a weekly changelog",
  "Summarise this week in Night Owls",
  "Turn my notes into a task list",
  "Audit my repo for leaked keys",
  "Draft release notes from commits",
  "Plan a launch checklist",
  "Compare three pricing pages",
];

/** Custom providers → Connect (p19). `connected` is the blueprint's state. */
export const PROVIDER_CONNECT = [
  { id: "chatgpt", name: "ChatGPT / OpenAI", sub: "ChatGPT Plus / Pro, or an API key", icon: "openai" as BrandKey },
  { id: "copilot", name: "GitHub Copilot", sub: "Your Copilot subscription", icon: "copilot" as BrandKey },
  { id: "claude-sub", name: "Claude subscription", sub: "Uses Claude Code's login", icon: "claude" as BrandKey },
  { id: "supergrok", name: "SuperGrok", sub: "Grok subscription or API key", icon: "grok" as BrandKey },
  { id: "opencode-zen", name: "OpenCode Zen", sub: "OpenCode's pay-as-you-go · key", icon: "plug" as BrandKey, connected: true },
  { id: "opencode-go", name: "OpenCode Go", sub: "OpenCode's plan · key", icon: "plug" as BrandKey },
  { id: "openrouter", name: "OpenRouter", sub: "300+ models · key", icon: "openrouter" as BrandKey, connected: true },
  { id: "anthropic", name: "Anthropic API", sub: "Claude models · key", icon: "anthropic" as BrandKey },
];
export const PROVIDER_TOTAL = 335;
/** A searchable slice of the provider directory behind "All 335 providers". */
export const PROVIDER_DIRECTORY = [
  "Alibaba Cloud", "Amazon Bedrock", "Anthropic", "Azure OpenAI", "Baseten", "Cerebras", "Chutes", "Cloudflare Workers AI",
  "Cohere", "DeepInfra", "DeepSeek", "Fireworks AI", "GitHub Copilot", "GitHub Models", "Google Gemini", "Google Vertex AI",
  "Groq", "Hugging Face", "Hyperbolic", "Inception", "Inference.net", "LM Studio", "LiteLLM", "Llama API", "Mistral",
  "Moonshot AI", "Nebius", "Novita", "NVIDIA NIM", "Ollama", "OpenAI", "OpenCode Go", "OpenCode Zen", "OpenRouter",
  "Perplexity", "Requesty", "SambaNova", "Scaleway", "SiliconFlow", "Together AI", "Upstage", "Venice", "vLLM", "xAI",
  "Z.ai", "Zhipu AI",
];
