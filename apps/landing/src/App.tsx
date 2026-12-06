import { Downloads } from "./parts/Downloads";
import { useEffect, useState, type ReactNode } from "react";
import Lenis from "lenis";
import { HeroScene } from "./parts/Hero";
import { AgentDemo, AgentPicker, ChangelogList, DockDemo, PaceDemo, TryMessage } from "./parts/Demos";
import { Px, type PxName } from "./parts/Px";
import { Island, type Tone } from "./parts/Voxel";
import { enterApp, REPO_URL } from "./lib/site";
import { prefersReducedMotion, useInView, useMagnet } from "./lib/hooks";

const NAV: [string, string][] = [
  ["Messages", "#messages"],
  ["Docks", "#docks"],
  ["Agents", "#agents"],
  ["Changelog", "#changelog"],
  ["Download", "#download"],
];

function Mark() {
  return (
    <span className="mark" aria-hidden>
      <Px name="logo" size={16} />
    </span>
  );
}

function Primary({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  const ref = useMagnet<HTMLButtonElement>(0.18);
  return (
    <button ref={ref} type="button" className="btn primary lg" onClick={onClick}>
      {children}
    </button>
  );
}

function Reveal({ children, className = "" }: { children: ReactNode; className?: string }) {
  const [ref, inView] = useInView<HTMLDivElement>();
  return (
    <div ref={ref} className={`reveal ${className}`} data-in={inView || undefined}>
      {children}
    </div>
  );
}

function Feature({
  id,
  icon,
  tone,
  title,
  lede,
  points,
  demo,
  flip,
}: {
  id: string;
  icon: PxName;
  tone: Tone;
  title: string;
  lede: string;
  points: [PxName, string][];
  demo: ReactNode;
  flip?: boolean;
}) {
  return (
    <section id={id} className="feature" data-flip={flip || undefined}>
      <Reveal className="feature-copy">
        <span className="cube-ic xl" data-tone={tone}>
          <Px name={icon} size={20} />
        </span>
        <h2>{title}</h2>
        <p className="lede">{lede}</p>
        <ul className="points">
          {points.map(([ic, t]) => (
            <li key={t}>
              <Px name={ic} size={12} />
              {t}
            </li>
          ))}
        </ul>
      </Reveal>
      <Reveal className="feature-demo">{demo}</Reveal>
    </section>
  );
}

export function App() {
  const [scrolled, setScrolled] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let lenis: Lenis | null = null;
    let raf = 0;
    if (!prefersReducedMotion()) {
      lenis = new Lenis({ lerp: 0.12, wheelMultiplier: 0.95 });
      const loop = (t: number) => {
        lenis!.raf(t);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    }
    const links = [...document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')];
    const go = (e: MouseEvent) => {
      const a = e.currentTarget as HTMLAnchorElement;
      const el = document.querySelector(a.getAttribute("href")!);
      if (!el) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(el as HTMLElement, { offset: -72 });
      else el.scrollIntoView();
    };
    links.forEach((a) => a.addEventListener("click", go));
    const onScroll = () => setScrolled(scrollY > 12);
    addEventListener("scroll", onScroll, { passive: true });
    return () => {
      links.forEach((a) => a.removeEventListener("click", go));
      removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
      lenis?.destroy();
    };
  }, []);

  const cmd = `git clone ${REPO_URL}.git && cd mercury && pnpm install && pnpm dev`;

  return (
    <>
      <div className="sky" aria-hidden />
      <header className="nav" data-scrolled={scrolled || undefined}>
        <a href="#top" className="brand">
          <Mark />
          Mercury
        </a>
        <nav aria-label="Sections">
          {NAV.map(([l, h]) => (
            <a key={h} href={h}>
              {l}
            </a>
          ))}
        </nav>
        <div className="nav-cta">
          <button type="button" className="btn ghost" onClick={() => enterApp("login")}>
            Sign in
          </button>
          <button type="button" className="btn primary" onClick={() => enterApp("signup")}>
            Get started
          </button>
        </div>
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero-copy">
            <a href="#changelog" className="news">
              <span className="news-dot" aria-hidden />
              New this week: Plugins for coding agents
              <Px name="arrow" size={11} />
            </a>
            <h1>
              A calm place to talk, gather and build.
            </h1>
            <p className="lede">
              Mercury keeps your messages, your communities and your coding agents in one quiet window. Nothing pings
              unless you want it to, and nothing runs without asking.
            </p>
            <div className="hero-cta">
              <Primary onClick={() => enterApp("signup")}>
                Create your account
                <Px name="arrow" size={13} />
              </Primary>
              <button type="button" className="btn secondary lg" onClick={() => enterApp("login")}>
                Look around first
              </button>
            </div>
            <ul className="trust">
              <li>
                <Px name="heart" size={11} /> Free and open source
              </li>
              <li>
                <Px name="key" size={11} /> Your own AI key
              </li>
              <li>
                <Px name="shield" size={11} /> Agents ask first
              </li>
            </ul>
          </div>
          <HeroScene />
        </section>

        <Feature
          id="messages"
          icon="chat"
          tone="rose"
          title="Messages that wait for you"
          lede="Direct messages and small groups with read receipts you can turn off, replies, reactions and voice notes. Answer when you are ready. Nobody sees a timer."
          points={[
            ["reply", "Reply to any line, react with a double click"],
            ["eye", "Read receipts are yours to share"],
            ["phone", "Calls and video when typing is not enough"],
          ]}
          demo={<TryMessage />}
        />

        <Feature
          id="docks"
          icon="people"
          tone="lilac"
          title="Docks for your people"
          lede="A dock is a home for a team, a club or a whole community. Channels keep topics apart, roles keep things tidy, and one link brings a friend in."
          points={[
            ["hash", "Channels for every topic"],
            ["shield", "Owners, moderators and members"],
            ["link", "Public docks anyone can find, or private ones by invite"],
          ]}
          demo={<DockDemo />}
          flip
        />

        <Feature
          id="agents"
          icon="spark"
          tone="sky"
          title="Agents that ask before they write"
          lede="Hand a task to an agent running on your own OpenRouter or Gemini key. It reads, works in steps, and stops to ask before it changes anything."
          points={[
            ["bolt", "Every tool call shown, step by step"],
            ["check", "Allow once, or say not now"],
            ["key", "Your key stays on your device"],
          ]}
          demo={<AgentDemo />}
        />

        <section className="workshop">
          <Reveal className="workshop-copy">
            <h2>Set up your coding agents in one go</h2>
            <p className="lede">
              Pick the agents you use. Mercury writes one script that installs Git, Node and ripgrep if they are
              missing, then runs each vendor's own installer. Connect GitHub with your token and an Android phone over
              USB from the same place.
            </p>
          </Reveal>
          <Reveal>
            <AgentPicker />
          </Reveal>
        </section>

        <section className="pace-sec">
          <Reveal className="pace-copy">
            <span className="cube-ic xl" data-tone="mint">
              <Px name="clock" size={20} />
            </span>
            <h2>It goes at your pace</h2>
            <p className="lede">
              Setup takes about a minute and you can stop whenever you like. Choose how loud Mercury is, set quiet
              hours, and change your mind later in Settings.
            </p>
          </Reveal>
          <Reveal>
            <PaceDemo />
          </Reveal>
        </section>

        <Reveal>
          <Downloads />
        </Reveal>

        <section id="changelog" className="log-sec">
          <Reveal className="log-copy">
            <h2>Something new every Monday</h2>
            <p className="lede">
              A short changelog ships each week, in the app and here. A small dot tells you when there is something to
              read.
            </p>
            <button type="button" className="btn secondary" onClick={() => enterApp("changelog")}>
              Read the full changelog
              <Px name="arrow" size={12} />
            </button>
          </Reveal>
          <Reveal>
            <ChangelogList />
          </Reveal>
        </section>

        <section className="end">
          <Reveal className="end-card">
            <Island
              className="end-island"
              unit={44}
              blocks={[
                [0, 0, 0, "lilac"],
                [1, 0, 0, "sky"],
                [0, 1, 0, "mint"],
                [1, 1, 0, "cloud"],
                [0, 0, 1, "peach"],
                [1, 1, 1, "rose"],
              ]}
            />
            <h2>Come in whenever you are ready</h2>
            <p className="lede">Make an account in under a minute, or look around the demo first. It is all yours to explore.</p>
            <div className="hero-cta center">
              <Primary onClick={() => enterApp("signup")}>
                Create your account
                <Px name="arrow" size={13} />
              </Primary>
              <button type="button" className="btn secondary lg" onClick={() => enterApp("login")}>
                Try the demo
              </button>
            </div>
            <div className="selfhost">
              <span className="m-faint">Or run it yourself</span>
              <button
                type="button"
                className="cmd"
                data-done={copied || undefined}
                onClick={() => {
                  void navigator.clipboard?.writeText(cmd);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1600);
                }}
              >
                <code>{cmd}</code>
                <span className="cmd-copy">
                  <Px name={copied ? "check" : "copy"} size={12} />
                  {copied ? "Copied" : "Copy"}
                </span>
              </button>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="foot">
        <span className="brand">
          <Mark />
          Mercury
        </span>
        <nav aria-label="Footer">
          {NAV.map(([l, h]) => (
            <a key={h} href={h}>
              {l}
            </a>
          ))}
          <a href={REPO_URL} target="_blank" rel="noreferrer">
            GitHub
          </a>
        </nav>
        <span className="m-faint">Made slowly, for people who like quiet software.</span>
      </footer>
    </>
  );
}
