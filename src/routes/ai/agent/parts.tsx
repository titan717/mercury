import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

/** Hat-and-glasses incognito glyph (blueprint p5 header). */
export function IncognitoGlyph({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 11h18M5.5 11l1.6-5.2a1.5 1.5 0 0 1 1.9-1l2.1.7a3 3 0 0 0 1.8 0l2.1-.7a1.5 1.5 0 0 1 1.9 1L18.5 11" />
      <circle cx="7.5" cy="16.5" r="2.8" />
      <circle cx="16.5" cy="16.5" r="2.8" />
      <path d="M10.3 16.2c1.1-.6 2.3-.6 3.4 0" />
    </svg>
  );
}

/** Library glyph: a page with lines and a side column (blueprint p5 header, right). */
export function LibraryGlyph({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="4" y="3.5" width="16" height="17" rx="2.5" />
      <path d="M8 8h5M8 12h5M8 16h5M16 7.5v9" />
    </svg>
  );
}

/** The Secrets mark as a muted placeholder (blueprint p5/p18 centre logo). */
export function MarkGhost({ size = 64 }: { size?: number }) {
  return <img src="/logo-mark.webp" width={size} height={size} alt="" className="a-mark-ghost" draggable={false} />;
}

export function RoundBtn({ label, onClick, children, on, className = "" }: { label: string; onClick?: () => void; children: ReactNode; on?: boolean; className?: string }) {
  return (
    <button type="button" className={`a-round ${on ? "is-on" : ""} ${className}`} aria-label={label} title={label} aria-pressed={on} onClick={onClick}>
      {children}
    </button>
  );
}

/** Back-arrow page shell used by Plugins, Library, Artifacts and Teammates (blueprint p10 header). */
export function AgentPage({ title, sub, children, right, back = -1 }: { title: string; sub?: ReactNode; children: ReactNode; right?: ReactNode; back?: string | -1 }) {
  const nav = useNavigate();
  return (
    <div className="a-root">
      <header className="a-head">
        <RoundBtn label="Back" onClick={() => (back === -1 && window.history.length > 1 ? nav(-1) : nav(back === -1 ? "/ai/agent" : back))}>
          <ArrowLeft size={22} />
        </RoundBtn>
        <h1 className="a-title">{title}</h1>
        <span className="grow" />
        {right}
      </header>
      <div className="a-scroll">
        <div className="a-page">
          {sub && <p className="a-sub">{sub}</p>}
          {children}
        </div>
      </div>
    </div>
  );
}

/** 52px rounded icon tile used in plugin/skill lists (p10–13). */
export function Tile({ children, tone }: { children: ReactNode; tone?: "notion" | "link" }) {
  return <span className={`a-tile ${tone ? `is-${tone}` : ""}`}>{children}</span>;
}
