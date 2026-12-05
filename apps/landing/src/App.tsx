import { Fragment, useEffect, useState } from "react";
import Lenis from "lenis";
import { AppWindow } from "./parts/AppWindow";
import { DockDemo, GraceDemo, TryMessage } from "./parts/Demos";
import { ChangelogTeaser, Keys, SelfHost } from "./parts/More";
import { Icon } from "./parts/Icon";
import { enterApp, REPO_URL } from "./lib/site";
import { prefersReducedMotion, useMagnet } from "./lib/hooks";

export const Mark = Icon.mark;

/** Headline whose words rise in one after another. */
function Rise({ text, as: Tag = "h2", delay = 0 }: { text: string; as?: "h1" | "h2"; delay?: number }) {
  const words = text.split(" ");
  return (
    <Tag className="rise" aria-label={text}>
      {words.map((w, i) => (
        <Fragment key={i}>
          <span className="w" aria-hidden>
            <span style={{ ["--d" as string]: `${delay + i * 55}ms` }}>{w}</span>
          </span>
          {i < words.length - 1 ? " " : null}
        </Fragment>
      ))}
    </Tag>
  );
}

function Primary({ children, route = "" }: { children: string; route?: string }) {
  const ref = useMagnet<HTMLButtonElement>(0.18);
  return (
    <button ref={ref} type="button" className="btn btn-primary" onClick={() => enterApp(route)}>
      <span>{children}</span>
      <Icon.arrow />
    </button>
  );
}

function Nav() {
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const on = () => setSolid(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={`nav${solid ? " solid" : ""}`}>
      <a className="brand" href="#top" aria-label="Mercury, back to top">
        <Icon.mark />
        <span>Mercury</span>
      </a>
      <nav className="nav-links" aria-label="Sections">
        <a href="#messages">Messages</a>
        <a href="#docks">Docks</a>
        <a href="#grace">Grace</a>
        <a href="#changelog">Changelog</a>
      </nav>
      <button type="button" className="nav-cta" onClick={() => enterApp()}>
        Open Mercury
      </button>
    </header>
  );
}

/** Reveal blocks as they enter, and a thin ember progress bar along the top. */
function useScrollFx() {
  useEffect(() => {
    const io = new IntersectionObserver(
      (es) => {
        for (const e of es)
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    document.querySelectorAll(".reveal, .rise").forEach((el) => io.observe(el));
    const bar = document.querySelector<HTMLElement>(".progress");
    const onScroll = () => {
      const h = document.documentElement.scrollHeight - innerHeight;
      bar?.style.setProperty("--p", String(h > 0 ? scrollY / h : 0));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    let lenis: Lenis | null = null;
    let raf = 0;
    if (!prefersReducedMotion()) {
      lenis = new Lenis({ lerp: 0.12, wheelMultiplier: 0.95 });
      const loop = (t: number) => {
        lenis!.raf(t);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
      document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) =>
        a.addEventListener("click", (e) => {
          const t = document.querySelector(a.getAttribute("href")!);
          if (t) {
            e.preventDefault();
            lenis!.scrollTo(t as HTMLElement, { offset: -72 });
          }
        }),
      );
    }
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
      lenis?.destroy();
    };
  }, []);
}

function Feature({ id, title, body, points, children, flip }: { id: string; title: string; body: string; points: string[]; children: React.ReactNode; flip?: boolean }) {
  return (
    <section id={id} className={`feature${flip ? " flip" : ""}`}>
      <div className="f-copy">
        <Rise text={title} />
        <p className="reveal">{body}</p>
        <ul className="points reveal" style={{ ["--d" as string]: "120ms" }}>
          {points.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </div>
      <div className="f-demo reveal" style={{ ["--d" as string]: "80ms" }}>
        {children}
      </div>
    </section>
  );
}

export function App() {
  useScrollFx();
  return (
    <>
      <div className="progress" aria-hidden />
      <Nav />
      <main id="top">
        <section className="hero">
          <div className="hero-copy">
            <Rise as="h1" text="Quiet messages for people who build." delay={120} />
            <p className="lede reveal" style={{ ["--d" as string]: "420ms" }}>
              Mercury is one calm place to talk, run a team in Docks and hand work to Grace, an agent that asks before it changes anything.
            </p>
            <div className="actions reveal" style={{ ["--d" as string]: "540ms" }}>
              <Primary>Open Mercury</Primary>
              <button type="button" className="btn btn-quiet" onClick={() => enterApp("hello")}>
                Try the demo
              </button>
            </div>
            <p className="facts reveal" style={{ ["--d" as string]: "660ms" }}>
              <span>
                <Icon.github /> Open source
              </span>
              <span>
                <Icon.key /> Your own AI key
              </span>
              <span>
                <Icon.shield /> Runs on your server
              </span>
            </p>
          </div>
          <AppWindow />
        </section>

        <Feature
          id="messages"
          title="Messages that feel sent."
          body="A message lifts off the composer and settles into the thread. Its tick fills in when they read it. Nothing else asks for your attention."
          points={["Replies keep a side conversation attached to the message it answers", "Pins keep the decision on top of the thread", "Everything is searchable from one box"]}
        >
          <TryMessage />
        </Feature>

        <Feature
          id="docks"
          flip
          title="Docks are where teams live."
          body="A Dock is a shared space with its own channels and people. Give someone a role, send one link, and they are in."
          points={["One channel per topic, so talk stays where it belongs", "Owners, admins and members, nothing more", "Invite links that open straight into the Dock"]}
        >
          <DockDemo />
        </Feature>

        <Feature
          id="grace"
          title="Grace asks before she writes."
          body="Grace reads your chats, notes and tasks to answer in context. Anything that changes something waits for your OK, and you choose how hard she thinks."
          points={["Runs on your OpenRouter or Gemini key, sent per request and never stored", "Shows her reasoning, every tool call and what it returned", "Fast, Think or Deep, depending on the job"]}
          flip
        >
          <GraceDemo />
        </Feature>

        <section className="keys-sec" id="keys">
          <div className="keys-copy">
            <Rise text="Your hands stay on the keys." />
            <p className="reveal">Every screen has a shortcut. Try them here, this page listens too.</p>
          </div>
          <div className="reveal" style={{ ["--d" as string]: "100ms" }}>
            <Keys />
          </div>
        </section>

        <section className="cl-sec" id="changelog">
          <div className="cl-copy">
            <Rise text="Something new every week." />
            <p className="reveal">Mercury ships on a weekly rhythm. The changelog lives inside the app, with a small dot when there is something you have not seen.</p>
            <button type="button" className="link reveal" onClick={() => enterApp("changelog")}>
              Read the full changelog <Icon.arrow />
            </button>
          </div>
          <ChangelogTeaser />
        </section>

        <section className="host" id="self-host">
          <div>
            <Rise text="Run your own Mercury." />
            <p className="reveal">One API, one Postgres, optional Redis. Sign-in with username or email, password resets by mail, and lockouts after repeated failures come built in.</p>
            <p className="reveal links">
              <a href={REPO_URL} target="_blank" rel="noreferrer">
                <Icon.github /> titan717/mercury
              </a>
              <a href="https://github.com/titan717/api.secrets" target="_blank" rel="noreferrer">
                <Icon.github /> titan717/api.secrets
              </a>
            </p>
          </div>
          <div className="reveal" style={{ ["--d" as string]: "100ms" }}>
            <SelfHost />
          </div>
        </section>

        <section className="end">
          <Rise text="Say less. Ship more." />
          <div className="actions reveal">
            <Primary>Open Mercury</Primary>
            <button type="button" className="btn btn-quiet" onClick={() => enterApp("signup")}>
              Create an account
            </button>
          </div>
        </section>
      </main>
      <footer className="foot">
        <span className="brand">
          <Icon.mark size={16} /> Mercury
        </span>
        <span>Made for people who build.</span>
        <a href={REPO_URL} target="_blank" rel="noreferrer">
          GitHub
        </a>
      </footer>
    </>
  );
}
