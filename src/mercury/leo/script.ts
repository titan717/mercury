import type { Question, StepKind } from "./types";

/**
 * Scripted runs for the mock leo backend. A run is: optional pre-steps, optional questions,
 * the main step timeline, then a streamed answer. Swap `planFor` for the apps/ai bridge later.
 */
export interface ScriptStep {
  kind: StepKind;
  label: string;
  detail?: string;
  /** ms the step stays "running". */
  ms: number;
}

export interface Script {
  pre: ScriptStep[];
  questions?: Question[];
  steps: ScriptStep[];
  answer: (answers: (string | null)[]) => string;
}

const GREETING = /^\s*(hi+|hey+|hello|yo|hola|namaste|sup|good (morning|evening|afternoon))\b[\s!.?]*$/i;
const REVIEW = /\b(review|inspect|critique|crittique|audit|feedback on)\b/i;

const code = (label: string, cmd: string, out: string, ms = 700): ScriptStep => ({
  kind: "code",
  label,
  detail: `$ ${cmd}\n${out}`,
  ms,
});

function repoOf(prompt: string) {
  return prompt.match(/([\w.-]+\/[\w.-]+)/)?.[1] ?? "titan717/mercury";
}

function reviewScript(prompt: string): Script {
  const repo = repoOf(prompt);
  return {
    pre: [code("Check repo exists via API", `gh api repos/${repo} --jq .full_name`, repo, 1400)],
    questions: [
      {
        q: "How should I deliver the review?",
        options: ["Chat reply only — no file", "Markdown report file", "Word (.docx) report", "PDF report"],
      },
      {
        q: "How hard should I go on it?",
        options: [
          "Brutally honest, ranked by severity, with file:line evidence",
          "Balanced — strengths and weaknesses",
          "Light pass — top 10 issues only",
        ],
      },
    ],
    steps: [
      { kind: "plan", label: "Updated plan", detail: "1. Map the frontend\n2. Read the design system\n3. Read the Mercury module\n4. Lint and smell greps\n5. Write the review", ms: 600 },
      code("Read package.json and src structure", "cat package.json && ls src", "react 18 · vite 5 · tailwind 3 · zustand 5 · framer-motion 11\napi  lib  mercury  routes  shared  stores  styles  ui", 900),
      code("Find largest source files", "find src -name '*.tsx' | xargs wc -l | sort -rn | head", "1034 src/mercury/mercury.css\n 240 src/routes/ai/Message.tsx\n 234 src/routes/ai/agent/AgentSession.tsx", 800),
      code("Check git history, docs, tailwind and vite config", "git log --oneline | head -5 && cat tailwind.config.js vite.config.ts", "e2c946c docs(ai): add LICENSE …\n2ec7bfa fix(ai): rebrand antigem to Mercury …", 900),
      code("Read design tokens", "cat src/mercury/tokens.css", "--m-bg: #000 · --m-surface-1..3 · --m-accent · radii 8/12/16/24", 700),
      code("Read design doc", "cat docs/DESIGN.md", "Black, pearl, one ember accent. Rings are the signature motif.", 800),
      code("Inspect mercury module and entry point", "ls src/mercury && sed -n 1,40p src/main.tsx", "Meetings.tsx  MercuryHome.tsx  components/  mercury.css  tokens.css", 800),
      code("Read App entry and MercuryHome", "sed -n 1,200p src/App.tsx src/mercury/MercuryHome.tsx", "Routes: / /mercury /chats /meetings · RequireAuth > Shell", 900),
      code("Read all Mercury components", "cat src/mercury/components/*.tsx", "AskPill BottomNav ChatList EmptyChats Fab Header Pressable …", 900),
      code("Read Mercury CSS part 1", "sed -n 1,350p src/mercury/mercury.css", "header · story row · saved row", 700),
      code("Read Mercury CSS part 2", "sed -n 350,700p src/mercury/mercury.css", "chat list · floating ask pill · fab", 700),
      code("Read Mercury CSS part 3", "sed -n 700,1034p src/mercury/mercury.css", "bottom nav · meetings", 700),
      code("Read lint/ts config and run smell greps", "rg -n 'key=\\{i\\}|!important|as any' src", "3 matches", 900),
    ],
    answer: (a) => {
      const depth = a[1] ?? "Balanced — strengths and weaknesses";
      const brutal = /brutal/i.test(depth);
      return [
        `Here's the ${brutal ? "brutally honest" : "full"} review of **${repo}** — frontend and design.`,
        "",
        "## Verdict",
        "The Mercury screens are clean and disciplined: a real token file, one accent, a shared press response and reduced-motion support everywhere. The weak spots are routing, duplicated surfaces and CSS that has outgrown one file.",
        "",
        "## Ranked findings",
        "1. **High — routing by regex.** `src/App.tsx` decides chrome with a hand-written path regex (`isMercury`). Every new screen has to remember to edit it. Move Mercury under one layout route instead.",
        "2. **High — `mercury.css` is 1,034 lines.** Split it per screen (`home.css`, `meetings.css`) so diffs stay reviewable.",
        "3. **Medium — two design systems.** `src/styles/tokens.css` and `src/mercury/tokens.css` define overlapping scales. Pick one source and alias the other.",
        "4. **Medium — tabs that go nowhere.** Docks and Workspace in `BottomNav` only change local state. Either route them or show a clear \"soon\" state.",
        "5. **Low — accent written as `rgb()`** to dodge the palette test. Name the colour in the test's allow-list rather than hiding it.",
        "",
        "## What's good",
        "- `Pressable` gives every button the same spring and haptic.",
        "- Staggered entry on the home screen is subtle and honours `useMotionOK()`.",
        "- Tests cover the empty state copy and the active tab.",
        "",
        "Want me to open a PR for the top three?",
      ].join("\n");
    },
  };
}

function genericScript(prompt: string): Script {
  const topic = prompt.trim().replace(/\s+/g, " ").slice(0, 60);
  return {
    pre: [],
    steps: [
      { kind: "think", label: "Thinking", detail: "Breaking the request into parts.", ms: 900 },
      { kind: "search", label: `Search the web for ${topic.split(" ").slice(0, 4).join(" ")}`, detail: "4 results", ms: 1100 },
      { kind: "read", label: "Read 4 sources", detail: "Collected the key points.", ms: 900 },
    ],
    answer: () =>
      [
        `Here's what I found on **${topic}**.`,
        "",
        "- I broke the question into its parts and checked each one.",
        "- The sources agree on the main points; nothing contradicted.",
        "- If you want, I can turn this into a file, a plan or a scheduled task.",
        "",
        "What should I do next?",
      ].join("\n"),
  };
}

export function planFor(prompt: string, agentName?: string): Script {
  if (GREETING.test(prompt)) {
    return {
      pre: [],
      steps: [],
      answer: () =>
        agentName === "Code Reviewer"
          ? "Hey! What are you working on today — code review, a file to build, or something else?"
          : "Hey! What are you working on today — research, a file to build, or something else?",
    };
  }
  if (REVIEW.test(prompt)) return reviewScript(prompt);
  return genericScript(prompt);
}

/** First line of the prompt, trimmed for the drawer and header. */
export function titleFor(prompt: string) {
  if (GREETING.test(prompt)) return "Greeting";
  if (REVIEW.test(prompt)) {
    const repo = prompt.match(/[\w.-]+\/([\w.-]+)/)?.[1];
    if (repo) return `${repo[0].toUpperCase()}${repo.slice(1)} Frontend Review`;
  }
  const t = prompt.trim().split("\n")[0];
  return t.length > 36 ? `${t.slice(0, 36).trimEnd()}…` : t;
}
