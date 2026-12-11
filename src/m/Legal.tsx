import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { useSession } from "../stores/session";
import { Mark, useTitle } from "./kit";
import { Px } from "./px";
import { DOCS, LEGAL } from "./legal/docs";
import "./legal/legal.css";

const TONES = ["lilac", "sky", "mint", "peach", "rose", "lilac", "sky", "mint"] as const;

export function LegalScreen() {
  const { doc } = useParams();
  const nav = useNavigate();
  const token = useSession((s) => s.token);
  const cur = DOCS.find((d) => d.id === (doc ?? "terms"));
  useTitle(cur ? `${cur.title} · Mercury` : "Legal · Mercury");
  const body = useRef<HTMLElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    page.current?.scrollTo({ top: 0 });
    body.current?.focus({ preventScroll: true });
  }, [doc]);

  useEffect(() => {
    const el = page.current;
    if (!el) return;
    const on = () => {
      const max = el.scrollHeight - el.clientHeight;
      setProgress(max > 0 ? Math.min(1, el.scrollTop / max) : 1);
    };
    on();
    el.addEventListener("scroll", on, { passive: true });
    return () => el.removeEventListener("scroll", on);
  }, [doc]);

  if (!cur) return <Navigate to="/legal/terms" replace />;
  const idx = DOCS.indexOf(cur);
  const next = DOCS[(idx + 1) % DOCS.length];

  return (
    <div className="mx lg-page" ref={page}>
      <div className="lg-progress" style={{ transform: `scaleX(${progress})` }} aria-hidden />
      <header className="lg-top">
        <Link to={token ? "/home" : "/hello"} className="brand" aria-label="Mercury home">
          <Mark size={20} />
          Mercury
        </Link>
        <button type="button" className="lg-back" onClick={() => (history.length > 1 ? nav(-1) : nav(token ? "/settings" : "/hello"))}>
          <Px name="arrow" size={12} bevel={false} className="lg-back-ic" />
          Back
        </button>
      </header>
      <div className="lg-shell">
        <nav className="lg-nav" aria-label="Legal documents">
          <p className="lg-nav-label">Policies</p>
          {DOCS.map((d, i) => (
            <Link
              key={d.id}
              to={`/legal/${d.id}`}
              className="lg-nav-item"
              aria-current={d.id === cur.id ? "page" : undefined}
              data-tone={TONES[i]}
            >
              <span className="lg-dot" aria-hidden />
              {d.short}
            </Link>
          ))}
        </nav>
        <main className="lg-doc" ref={body} tabIndex={-1} key={cur.id}>
          <p className="lg-eyebrow">Effective {LEGAL.effective}</p>
          <h1>{cur.title}</h1>
          <p className="lg-summary">{cur.summary}</p>
          {cur.blocks.map((b, i) => (
            <section key={i} className="lg-block" style={{ ["--i" as string]: i }}>
              {b.h && <h2>{b.h}</h2>}
              {b.p?.map((t, j) => <p key={j}>{t}</p>)}
              {b.list && (
                <ul>
                  {b.list.map((t, j) => (
                    <li key={j}>{t}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
          <div className="lg-contact">
            <span className="lg-contact-cube" aria-hidden>
              <Px name="chat" size={16} />
            </span>
            <div>
              <strong>Questions about this?</strong>
              <span>
                Write to {LEGAL.operator} at <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>. A real person reads every
                message.
              </span>
            </div>
          </div>
          <Link to={`/legal/${next.id}`} className="lg-next">
            <span>
              <small>Next</small>
              {next.title}
            </span>
            <Px name="arrow" size={14} bevel={false} />
          </Link>
        </main>
      </div>
    </div>
  );
}
