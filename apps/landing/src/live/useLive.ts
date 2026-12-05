import { useEffect, useReducer, useRef, type Dispatch } from "react";
import { ME } from "./data";
import { initial, reducer, type Action, type Scene, type State } from "./state";

export const reduced = () =>
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A window's state plus the effects that make it behave like the app: sends settle, Maya answers, edits finish. */
export function useLive(scene: Scene, live = true): [State, Dispatch<Action>, React.MutableRefObject<State>] {
  const [s, d] = useReducer(reducer, scene, initial);
  const ref = useRef(s);
  ref.current = s;

  // Optimistic sends settle when "acknowledged" (the demo acknowledges after a short beat).
  const pending = [...s.msgs, ...Object.values(s.dockMsgs).flat()].filter((m) => m.state === "sending");
  const pendingKey = pending.map((m) => m.id).join(",");
  useEffect(() => {
    if (!live || !pendingKey) return;
    const ids = pendingKey.split(",");
    const t = setTimeout(() => ids.forEach((id) => d({ t: "settle", id })), 520 + Math.random() * 220);
    return () => clearTimeout(t);
  }, [pendingKey, live]);

  // Maya answers your latest message in her chat, once per message.
  const last = s.msgs[s.msgs.length - 1];
  const answerKey = last && last.from === ME && last.state === "sent" && last.id.startsWith("u") ? last.id : "";
  useEffect(() => {
    if (!live || !answerKey) return;
    const a = setTimeout(() => d({ t: "typing", on: true }), 600);
    const b = setTimeout(() => d({ t: "reply" }), 2000);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [answerKey, live]);

  // An allowed edit runs, then finishes.
  useEffect(() => {
    if (!live) return;
    if (s.agent.phase === "writing") {
      const t = setTimeout(() => d({ t: "agent", phase: "done" }), 900);
      return () => clearTimeout(t);
    }
    if (s.agent.phase === "reading") {
      const t = setTimeout(() => d({ t: "agent", phase: "ask" }), 1100);
      return () => clearTimeout(t);
    }
  }, [s.agent.phase, live]);

  return [s, d, ref];
}

export class Stopped extends Error {}

/** Runs a scripted sequence that can be cut at any await. */
export function makeRunner() {
  let alive = true;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const sleep = (ms: number) =>
    new Promise<void>((res, rej) => {
      if (!alive) return rej(new Stopped());
      const t = setTimeout(() => {
        timers.delete(t);
        alive ? res() : rej(new Stopped());
      }, ms);
      timers.add(t);
    });
  return {
    sleep,
    get alive() {
      return alive;
    },
    stop() {
      alive = false;
      timers.forEach(clearTimeout);
      timers.clear();
    },
  };
}

/** Human-ish typing: 30 to 70 ms per key, a longer beat after spaces. */
export async function typeInto(text: string, set: (v: string) => void, sleep: (ms: number) => Promise<void>) {
  for (let i = 1; i <= text.length; i++) {
    set(text.slice(0, i));
    const ch = text[i - 1];
    await sleep(ch === " " ? 70 + Math.random() * 60 : 30 + Math.random() * 40);
  }
}
