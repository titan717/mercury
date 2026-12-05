import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { useChangelog, type ChangeKind, type ChangelogEntry } from "../lib/changelog";
import { SkeletonRows, useTitle } from "./kit";

const KIND: Record<ChangeKind, string> = { new: "New", improved: "Better", fixed: "Fixed" };

function when(date: string) {
  const d = new Date(`${date}T12:00:00`);
  return d.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
}

/** Weekly changelog: one card per week, newest first. Opening it clears the dot. */
export function ChangelogScreen() {
  useTitle("Changelog · Mercury");
  const { entries, loaded, load, markSeen, unseen } = useChangelog();
  const firstUnseen = useRef<Set<string>>(new Set());

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!loaded || !unseen) return;
    for (const e of entries) if (e.unseen) firstUnseen.current.add(e.id);
    const t = setTimeout(() => void markSeen(), 1400);
    return () => clearTimeout(t);
  }, [loaded, unseen, entries, markSeen]);

  return (
    <div className="m-page">
      <div className="page-inner cl">
        <h1 className="m-page-title">Changelog</h1>
        <p className="page-lede">What changed in Mercury, a week at a time. Tap anything with an arrow to try it.</p>
        {!loaded && !entries.length ? (
          <div className="section">
            <SkeletonRows n={5} />
          </div>
        ) : (
          <ol className="cl-weeks">
            {entries.map((e, i) => (
              <Week key={e.id} e={e} i={i} fresh={!!e.unseen || firstUnseen.current.has(e.id)} />
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

function Week({ e, i, fresh }: { e: ChangelogEntry; i: number; fresh: boolean }) {
  return (
    <li className="cl-week" data-fresh={fresh || undefined} style={{ ["--i" as string]: i }}>
      <div className="cl-rail" aria-hidden>
        <span className="cl-node" />
      </div>
      <article>
        <header className="cl-head">
          <time dateTime={e.date}>{when(e.date)}</time>
          <span className="cl-ver">v{e.version}</span>
          {fresh && <span className="cl-fresh">New to you</span>}
        </header>
        <h2>{e.title}</h2>
        <p className="cl-sum">{e.summary}</p>
        <ul className="cl-items">
          {e.items.map((it, j) => {
            const inner = (
              <>
                <span className="cl-kind" data-kind={it.kind}>
                  {KIND[it.kind]}
                </span>
                <span className="cl-text">
                  <b>{it.title}</b>
                  <span>{it.body}</span>
                </span>
                {it.href && it.href !== "/changelog" && <ArrowUpRight className="cl-go" aria-hidden />}
              </>
            );
            return (
              <li key={j} style={{ ["--j" as string]: j }}>
                {it.href && it.href !== "/changelog" ? (
                  <Link to={it.href} className="cl-item" aria-label={`${it.title}: try it`}>
                    {inner}
                  </Link>
                ) : (
                  <div className="cl-item">{inner}</div>
                )}
              </li>
            );
          })}
        </ul>
      </article>
    </li>
  );
}
