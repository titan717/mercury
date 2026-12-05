import { useEffect, useRef, useState, type ReactNode } from "react";
import { makeRunner, reduced, Stopped, typeInto, useLive } from "./live/useLive";
import type { Scene } from "./live/state";
import { Window } from "./live/Window";

interface Chapter {
  id: string;
  scene: Scene;
  title: string;
  body: string;
  aside: ReactNode;
}

const Keys = ({ rows }: { rows: [string, string][] }) => (
  <dl className="keys">
    {rows.map(([k, v]) => (
      <div key={k}>
        <dt>
          {k.split(" ").map((x, i) => (
            <kbd key={i}>{x}</kbd>
          ))}
        </dt>
        <dd>{v}</dd>
      </div>
    ))}
  </dl>
);

export const chapters: Chapter[] = [
  {
    id: "messages",
    scene: "chats",
    title: "Messages that settle when they land",
    body: "Write to one person, or add a few more and it becomes a group. A message shows sending until the server has it, then settles. Reply, react, and keep going.",
    aside: (
      <Keys
        rows={[
          ["N", "New message"],
          ["Enter", "Send"],
          ["Shift Enter", "New line"],
        ]}
      />
    ),
  },
  {
    id: "docks",
    scene: "dock",
    title: "Docks for the team you have",
    body: "A dock holds channels and members. Invite people with a link or a code, or let them find a public dock in Discover. Every member has one of three roles.",
    aside: (
      <dl className="roles">
        <div>
          <dt>owner</dt>
          <dd>Changes roles, adds channels</dd>
        </div>
        <div>
          <dt>admin</dt>
          <dd>Adds channels</dd>
        </div>
        <div>
          <dt>member</dt>
          <dd>Reads and writes</dd>
        </div>
      </dl>
    ),
  },
  {
    id: "agents",
    scene: "agents",
    title: "Agents ask before they write",
    body: "Run a coding agent on your own machine. The secrets-ai bridge supervises OpenCode, streams every step to Mercury, and stops at each change so you can allow it once, allow it for the session, or deny it.",
    aside: (
      <pre className="term" aria-label="Connect your bridge" tabIndex={0}>
        <code>
          <span className="c"># on your machine</span>
          {"\n"}
          <span className="p">$</span> secrets-ai serve
          {"\n"}
          <span className="c"># listens on 127.0.0.1:8790</span>
          {"\n"}
          <span className="p">$</span> secrets-ai auth token
          {"\n"}
          <span className="c"># paste it in Mercury</span>
          {"\n"}
          <span className="c"># then press Test connection</span>
        </code>
      </pre>
    ),
  },
  {
    id: "calls",
    scene: "calls",
    title: "Calls from the chat you are in",
    body: "Start a voice or video call from any conversation header. Calls run on LiveKit. When your server has no LiveKit keys, Mercury says calls are off instead of failing quietly.",
    aside: (
      <Keys
        rows={[
          ["G L", "Open calls"],
          ["Esc", "Close a menu"],
        ]}
      />
    ),
  },
  {
    id: "keys",
    scene: "palette",
    title: "Your hands stay on the keys",
    body: "⌘K finds any chat, dock, page or action. N starts a message. G and a letter jumps between the places you work.",
    aside: (
      <Keys
        rows={[
          ["⌘ K", "Command menu"],
          ["G C", "Chats"],
          ["G D", "Docks"],
          ["G A", "Agents"],
          ["G S", "Settings"],
        ]}
      />
    ),
  },
];

/** The pinned window: one copy of the app that changes with the chapter you are reading. */
function StageWindow({ scene }: { scene: Scene }) {
  const [s, d] = useLive(scene, true);
  useEffect(() => {
    d({ t: "reset", scene });
    if (reduced()) return;
    const r = makeRunner();
    (async () => {
      try {
        if (scene === "chats") {
          await r.sleep(500);
          await typeInto("Friday works. I'll do a final pass tonight.", (v) => d({ t: "draft", text: v }), r.sleep);
          await r.sleep(250);
          d({ t: "send" });
        } else if (scene === "agents") {
          d({ t: "agent", phase: "reading" });
        } else if (scene === "palette") {
          await r.sleep(500);
          for (let i = 0; i < 3; i++) {
            d({ t: "move", by: 1 });
            await r.sleep(260 + Math.random() * 80);
          }
          await typeInto("ag", (v) => d({ t: "query", q: v }), r.sleep);
        } else if (scene === "dock") {
          await r.sleep(700);
          d({ t: "channel", name: "ships" });
          await r.sleep(900);
          d({ t: "channel", name: "general" });
        }
      } catch (e) {
        if (!(e instanceof Stopped)) throw e;
      }
    })();
    return () => r.stop();
  }, [scene, d]);
  return <Window s={s} d={d} interactive={false} label="Demo · sample data" />;
}

function InlineWindow({ scene }: { scene: Scene }) {
  const [s, d] = useLive(scene, false);
  return <Window s={s} d={d} interactive={false} label="Demo · sample data" />;
}

/** Small screens get one window per chapter, mounted only as it nears the viewport. */
function LazyInline({ scene }: { scene: Scene }) {
  const box = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el || getComputedStyle(el).display === "none") return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setOn(true);
          io.disconnect();
        }
      },
      { rootMargin: "600px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div className="chapter-window" aria-hidden="true" ref={box}>
      {on && <InlineWindow scene={scene} />}
    </div>
  );
}

export function Story() {
  const [active, setActive] = useState(0);
  // The stage is below the fold and decorative for assistive tech: render it after hydration, not into the HTML.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const refs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i));
        }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div className="story">
      <div className="story-text">
        {chapters.map((c, i) => (
          <article
            key={c.id}
            id={c.id}
            className="chapter"
            data-i={i}
            data-on={active === i || undefined}
            ref={(el) => (refs.current[i] = el)}
            aria-labelledby={`${c.id}-t`}
          >
            <h2 id={`${c.id}-t`}>{c.title}</h2>
            <p>{c.body}</p>
            {c.aside}
            <LazyInline scene={c.scene} />
          </article>
        ))}
      </div>
      <div className="story-stage" aria-hidden="true">
        <div className="story-pin">
          <div className="story-window" key={chapters[active].scene}>
            {mounted && <StageWindow scene={chapters[active].scene} />}
          </div>
          <ol className="story-dots">
            {chapters.map((c, i) => (
              <li key={c.id} data-on={active === i || undefined} />
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
