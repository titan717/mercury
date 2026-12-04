import { useEffect } from "react";
import { Scene } from "./Scene";
import { enterApp, REPO_URL } from "./lib/site";

/** Mercury mark: one ember voxel, seen from above. */
export function Mark({ size = 22 }: { size?: number }) {
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16 3 28 10 16 17 4 10Z" fill="#FE9A55" />
      <path d="M4 10 16 17V30L4 23Z" fill="#FE711D" />
      <path d="M28 10 16 17V30L28 23Z" fill="#D9550F" />
    </svg>
  );
}

function Primary({ children, route = "" }: { children: string; route?: string }) {
  return (
    <button type="button" className="btn btn-primary" onClick={() => enterApp(route)}>
      {children}
    </button>
  );
}

function Quiet({ children, route = "", href }: { children: string; route?: string; href?: string }) {
  if (href)
    return (
      <a className="btn btn-quiet" href={href} target="_blank" rel="noreferrer">
        {children}
      </a>
    );
  return (
    <button type="button" className="btn btn-quiet" onClick={() => enterApp(route)}>
      {children}
    </button>
  );
}

function Nav() {
  return (
    <header className="nav">
      <a className="brand" href="#top" aria-label="Mercury, back to top">
        <Mark />
        <span>Mercury</span>
      </a>
      <nav className="nav-links" aria-label="Sections">
        <a href="#messages">Messages</a>
        <a href="#docks">Docks</a>
        <a href="#agents">Agents</a>
      </nav>
      <button type="button" className="nav-cta" onClick={() => enterApp()}>
        Open Mercury
      </button>
    </header>
  );
}

type SectionProps = { id: string; side?: "left" | "right"; children: React.ReactNode; tall?: boolean };

function Section({ id, side = "left", children, tall }: SectionProps) {
  return (
    <section id={id} data-shot className={`panel panel-${side}${tall ? " panel-tall" : ""}`}>
      <div className="copy">{children}</div>
    </section>
  );
}

function Notes({ items }: { items: [string, string][] }) {
  return (
    <dl className="notes">
      {items.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Fade copy in once as it scrolls into view. */
function useReveal() {
  useEffect(() => {
    const els = [...document.querySelectorAll<HTMLElement>(".copy")];
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
      },
      { rootMargin: "0px 0px -18% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
}

export function App() {
  useReveal();
  return (
    <>
      <Scene />
      <Nav />
      <main id="top">
        <Section id="hero" tall>
          <h1>
            Quiet messages
            <br />
            for people who build.
          </h1>
          <p className="lede">
            Mercury is one calm place to talk, run a team and hand work to an agent. Nothing blinks unless someone actually needs you.
          </p>
          <div className="actions">
            <Primary>Open Mercury</Primary>
            <Quiet route="hello">Try the demo</Quiet>
          </div>
        </Section>

        <Section id="messages">
          <h2>Every conversation is its own island.</h2>
          <p>
            Direct messages and small groups, each kept apart and easy to find. When something lands, a small light comes on. That is the whole
            notification.
          </p>
          <Notes
            items={[
              ["Replies", "Answer one message without losing the thread."],
              ["Pins", "Keep the decision at the top, not buried in scroll."],
              ["Search", "Find any chat or person from one box."],
            ]}
          />
        </Section>

        <Section id="docks">
          <h2>Docks are where teams live.</h2>
          <p>
            A Dock is a shared space with its own channels and people. Give someone a role, send an invite link, and the lights come on in a new
            window.
          </p>
          <Notes
            items={[
              ["Channels", "One per topic, so talk stays where it belongs."],
              ["Roles", "Owners, admins and members, nothing more."],
              ["Invites", "A link that opens straight into the Dock."],
            ]}
          />
        </Section>

        <Section id="agents" side="right">
          <h2>Agents that ask before they write.</h2>
          <p>
            Agents read, reason in steps and call tools. Anything that changes your work waits for a yes. Bring Gemini or OpenRouter; your key
            stays on this device.
          </p>
          <div className="actions">
            <Quiet route="ai">See an agent work</Quiet>
          </div>
        </Section>

        <Section id="calm">
          <h2>Made to stay out of the way.</h2>
          <p>Everything has a key. Open the palette, start a message or jump between spaces without reaching for the mouse.</p>
          <ul className="keys" aria-label="Keyboard shortcuts">
            <li>
              <kbd>Ctrl</kbd>
              <kbd>K</kbd>
              <span>Command palette</span>
            </li>
            <li>
              <kbd>N</kbd>
              <span>New message</span>
            </li>
            <li>
              <kbd>G</kbd>
              <kbd>D</kbd>
              <span>Go to Docks</span>
            </li>
          </ul>
        </Section>

        <Section id="come-in" tall>
          <h2 className="closing">
            Come in.
            <br />
            It is quiet here.
          </h2>
          <div className="actions">
            <Primary>Open Mercury</Primary>
            <Quiet href={REPO_URL}>Read the source</Quiet>
          </div>
        </Section>
      </main>
      <footer className="foot">
        <span className="brand">
          <Mark size={16} />
          <span>Mercury</span>
        </span>
        <span>Open source, made in small steps.</span>
        <a href={REPO_URL} target="_blank" rel="noreferrer">
          GitHub
        </a>
      </footer>
    </>
  );
}
