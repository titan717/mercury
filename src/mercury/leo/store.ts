import { create } from "zustand";
import { persist } from "zustand/middleware";
import { uuid } from "../../lib/id";
import { planFor, titleFor, type Script } from "./script";
import type { Agent, AssistantMsg, Attachment, Chat, Msg } from "./types";

/** Built-in agents (PDF p21). */
export const BUILTIN_AGENTS: Agent[] = [
  { id: "code-reviewer", name: "Code Reviewer", description: "Reviews PRs, flags issues, and posts summaries to Slack.", hue: 335 },
];

interface LeoState {
  chats: Chat[];
  agents: Agent[];
  /** Start a chat and run the first turn. Returns the chat id. */
  start: (text: string, opts?: { agentId?: string; attachments?: Attachment[] }) => string;
  send: (chatId: string, text: string, attachments?: Attachment[]) => void;
  answer: (chatId: string, msgId: string, answers: (string | null)[] | null) => void;
  stop: (chatId: string) => void;
  rename: (chatId: string, title: string) => void;
  togglePin: (chatId: string) => void;
  remove: (chatId: string) => void;
  feedback: (chatId: string, msgId: string, v: "up" | "down") => void;
  addAgent: (a: Omit<Agent, "id" | "mine">) => string;
  removeAgent: (id: string) => void;
}

/** Live run handles; never persisted. */
const runs = new Map<string, { cancel: () => void; script: Script; resume?: (a: (string | null)[]) => void }>();

const sleep = (ms: number, signal: { off: boolean }) =>
  new Promise<void>((res, rej) => {
    const t = setTimeout(() => (signal.off ? rej(new Error("stopped")) : res()), ms);
    if (signal.off) {
      clearTimeout(t);
      rej(new Error("stopped"));
    }
  });

/** Test hook: scale all timers. */
export const leoTiming = { scale: 1 };

export const useLeo = create<LeoState>()(
  persist(
    (set, get) => {
      const patchMsg = (chatId: string, msgId: string, fn: (m: AssistantMsg) => Partial<AssistantMsg>) =>
        set((s) => ({
          chats: s.chats.map((c) =>
            c.id !== chatId
              ? c
              : {
                  ...c,
                  updatedAt: Date.now(),
                  messages: c.messages.map((m) => (m.id === msgId && m.role === "assistant" ? { ...m, ...fn(m) } : m)),
                },
          ),
        }));

      async function run(chatId: string, msgId: string, prompt: string) {
        const chat = get().chats.find((c) => c.id === chatId);
        const agent = get().agents.find((a) => a.id === chat?.agentId);
        const script = planFor(prompt, agent?.name);
        const signal = { off: false };
        const t = (ms: number) => sleep(ms * leoTiming.scale, signal);
        runs.set(chatId, { cancel: () => (signal.off = true), script });

        const runSteps = async (list: Script["steps"]) => {
          for (const st of list) {
            const id = uuid();
            patchMsg(chatId, msgId, (m) => ({ steps: [...m.steps, { id, kind: st.kind, label: st.label, detail: st.detail, done: false }] }));
            await t(st.ms);
            patchMsg(chatId, msgId, (m) => ({ steps: m.steps.map((x) => (x.id === id ? { ...x, done: true } : x)) }));
          }
        };

        try {
          await t(700);
          await runSteps(script.pre);
          let answers: (string | null)[] = [];
          if (script.questions?.length) {
            patchMsg(chatId, msgId, (m) => ({ status: "asking", questions: { items: script.questions!, state: "asking", at: m.steps.length } }));
            answers = await new Promise<(string | null)[]>((resolve, reject) => {
              runs.set(chatId, {
                script,
                resume: resolve,
                cancel: () => {
                  signal.off = true;
                  reject(new Error("stopped"));
                },
              });
            });
            runs.set(chatId, { cancel: () => (signal.off = true), script });
          }
          patchMsg(chatId, msgId, () => ({ status: "working" }));
          await runSteps(script.steps);
          const text = script.answer(answers);
          patchMsg(chatId, msgId, () => ({ status: "streaming", answer: text, streamed: 0 }));
          // stream in word-sized chunks
          let i = 0;
          while (i < text.length) {
            const next = text.indexOf(" ", i + 3);
            i = next === -1 ? text.length : next + 1;
            const at = i;
            patchMsg(chatId, msgId, () => ({ streamed: at }));
            await t(28);
          }
          patchMsg(chatId, msgId, () => ({ status: "done", endedAt: Date.now() }));
        } catch {
          patchMsg(chatId, msgId, (m) => ({
            status: "stopped",
            endedAt: Date.now(),
            steps: m.steps.map((x) => ({ ...x, done: true })),
            questions: m.questions && m.questions.state === "asking" ? { ...m.questions, state: "skipped" } : m.questions,
          }));
        } finally {
          runs.delete(chatId);
        }
      }

      function turn(chatId: string, text: string, attachments?: Attachment[]) {
        const user: Msg = { id: uuid(), role: "user", text, attachments, createdAt: Date.now() };
        const bot: AssistantMsg = { id: uuid(), role: "assistant", steps: [], answer: "", streamed: 0, status: "thinking", startedAt: Date.now() };
        set((s) => ({
          chats: s.chats.map((c) => (c.id === chatId ? { ...c, updatedAt: Date.now(), messages: [...c.messages, user, bot] } : c)),
        }));
        void run(chatId, bot.id, text);
      }

      return {
        chats: [],
        agents: BUILTIN_AGENTS,
        start(text, opts) {
          const id = uuid();
          const now = Date.now();
          set((s) => ({ chats: [{ id, title: titleFor(text), agentId: opts?.agentId, createdAt: now, updatedAt: now, messages: [] }, ...s.chats] }));
          turn(id, text, opts?.attachments);
          return id;
        },
        send(chatId, text, attachments) {
          if (runs.has(chatId)) return;
          turn(chatId, text, attachments);
        },
        answer(chatId, msgId, answers) {
          patchMsg(chatId, msgId, (m) => ({
            questions: m.questions && {
              ...m.questions,
              answers: answers ?? m.questions.items.map(() => null),
              state: answers ? "answered" : "skipped",
            },
          }));
          runs.get(chatId)?.resume?.(answers ?? []);
        },
        stop(chatId) {
          runs.get(chatId)?.cancel();
        },
        rename(chatId, title) {
          set((s) => ({ chats: s.chats.map((c) => (c.id === chatId ? { ...c, title: title.trim() || c.title } : c)) }));
        },
        togglePin(chatId) {
          set((s) => ({ chats: s.chats.map((c) => (c.id === chatId ? { ...c, pinned: !c.pinned } : c)) }));
        },
        remove(chatId) {
          runs.get(chatId)?.cancel();
          set((s) => ({ chats: s.chats.filter((c) => c.id !== chatId) }));
        },
        feedback(chatId, msgId, v) {
          patchMsg(chatId, msgId, (m) => ({ feedback: m.feedback === v ? undefined : v }));
        },
        addAgent(a) {
          const id = uuid();
          set((s) => ({ agents: [...s.agents, { ...a, id, mine: true }] }));
          return id;
        },
        removeAgent(id) {
          set((s) => ({ agents: s.agents.filter((a) => a.id !== id || !a.mine) }));
        },
      };
    },
    {
      name: "mercury-leo",
      version: 1,
      partialize: (s) => ({ chats: s.chats, agents: s.agents }),
      // A reload cannot resume a scripted run: settle anything in flight.
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        state.chats = state.chats.map((c) => ({
          ...c,
          messages: c.messages.map((m) =>
            m.role === "assistant" && m.status !== "done" && m.status !== "stopped"
              ? { ...m, status: "stopped", streamed: m.answer.length, steps: m.steps.map((x) => ({ ...x, done: true })) }
              : m,
          ),
        }));
      },
    },
  ),
);

export const isRunning = (chatId: string) => runs.has(chatId);

/** Sorted for the drawer: pinned first, then most recent. */
export function sortChats(chats: Chat[]) {
  return [...chats].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.updatedAt - a.updatedAt);
}
