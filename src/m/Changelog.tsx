import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  useChangelog,
  type ChangeKind,
  type ChangelogEntry,
} from "../lib/changelog";
import { SkeletonRows, useTitle } from "./kit";
import { Px, type PxName } from "./px";

const KIND: Record<ChangeKind, { label: string; icon: PxName; tone: string }> =
  {
    new: { label: "New", icon: "spark", tone: "lilac" },
    improved: { label: "Better", icon: "up", tone: "sky" },
    fixed: { label: "Fixed", icon: "check", tone: "mint" },
  };
type Filter = "all" | ChangeKind;

function weekOf(id: string) {
  const m = /W(\d+)$/.exec(id);
  return m ? Number(m[1]) : null;
}

/** Weekly changelog: one card per week, newest first. Opening it clears the dot. */
export function ChangelogScreen() {
  useTitle("Changelog · Mercury");
  const { entries, loaded, load, markSeen, unseen } = useChangelog();
  const firstUnseen = useRef<Set<string>>(new Set());
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!loaded || !unseen) return;
    for (const e of entries) if (e.unseen) firstUnseen.current.add(e.id);
    const t = setTimeout(() => void markSeen(), 1400);
    return () => clearTimeout(t);
  }, [loaded, unseen, entries, markSeen]);

  const counts = useMemo(() => {
    const c = { all: 0, new: 0, improved: 0, fixed: 0 };
    for (const e of entries)
      for (const it of e.items) {
        c.all++;
        c[it.kind]++;
      }
    return c;
  }, [entries]);

  const shown = entries
    .map((e) => ({
      ...e,
      items:
        filter === "all" ? e.items : e.items.filter((it) => it.kind === filter),
    }))
    .filter((e) => e.items.length);

  return (
    <div className="m-page vx-page">
      <div className="vx-inner clv">
        <header className="vx-hero clv-hero">
          <div>
            <h1>Changelog</h1>
            <p>
              What changed in Mercury, a week at a time. Anything with an arrow
              opens right where it lives, so you can try it.
            </p>
            <div className="clv-stats">
              <span>
                <b>{entries.length}</b>{" "}
                {entries.length === 1 ? "week" : "weeks"}
              </span>
              <span>
                <b>{counts.new}</b> new
              </span>
              <span>
                <b>{counts.improved}</b> better
              </span>
              <span>
                <b>{counts.fixed}</b> fixed
              </span>
            </div>
          </div>
          <div className="clv-art" aria-hidden>
            {Array.from({ length: 5 }, (_, i) => (
              <span
                key={i}
                className="clv-block"
                data-top={i === 4 || undefined}
                style={{ ["--i" as string]: i }}
              >
                {i === 4 ? <Px name="spark" size={14} /> : null}
              </span>
            ))}
          </div>
        </header>

        <div className="clv-filter" role="tablist" aria-label="Show">
          {(["all", "new", "improved", "fixed"] as Filter[]).map((f) => (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={filter === f}
              data-tone={f === "all" ? "lilac" : KIND[f].tone}
              onClick={() => setFilter(f)}
            >
              {f === "all" ? <><span className="clv-long">Everything</span><span className="clv-short">All</span></> : KIND[f].label}
              <em>{counts[f]}</em>
            </button>
          ))}
        </div>

        {!loaded && !entries.length ? (
          <div className="section">
            <SkeletonRows n={5} />
          </div>
        ) : (
          <ol className="clv-weeks" key={filter}>
            {shown.map((e, i) => (
              <Week
                key={e.id}
                e={e}
                i={i}
                fresh={!!e.unseen || firstUnseen.current.has(e.id)}
              />
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

function Week({
  e,
  i,
  fresh,
}: {
  e: ChangelogEntry;
  i: number;
  fresh: boolean;
}) {
  const d = new Date(`${e.date}T12:00:00`);
  const wk = weekOf(e.id);
  return (
    <li
      className="clv-week"
      data-fresh={fresh || undefined}
      style={{ ["--i" as string]: i }}
    >
      <div className="clv-date" aria-hidden>
        <span className="clv-cal">
          <span>{d.toLocaleDateString(undefined, { month: "short" })}</span>
          <b>{d.getDate()}</b>
        </span>
        <span className="clv-line" />
      </div>
      <article className="clv-card">
        <header className="clv-head">
          <time dateTime={e.date}>
            {wk ? `Week ${wk}` : null}
            <span className="sr-only">
              {" "}
              {d.toLocaleDateString(undefined, {
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
            </span>
          </time>
          <span className="clv-ver m-mono">v{e.version}</span>
          {fresh && <span className="clv-fresh">New to you</span>}
        </header>
        <h2>{e.title}</h2>
        <p className="clv-sum">{e.summary}</p>
        <ul className="clv-items">
          {e.items.map((it, j) => {
            const k = KIND[it.kind];
            const go = it.href && it.href !== "/changelog";
            const inner = (
              <>
                <span className="clv-ic" data-tone={k.tone} aria-hidden>
                  <Px name={k.icon} size={14} />
                </span>
                <span className="clv-text">
                  <b>
                    {it.title}
                    <span className="clv-kind" data-tone={k.tone}>
                      {k.label}
                    </span>
                  </b>
                  <span>{it.body}</span>
                </span>
                {go && (
                  <span className="clv-go" aria-hidden>
                    <Px name="arrow" size={12} bevel={false} />
                  </span>
                )}
              </>
            );
            return (
              <li key={j} style={{ ["--j" as string]: j }}>
                {go ? (
                  <Link
                    to={it.href!}
                    className="clv-item"
                    aria-label={`${it.title}: try it`}
                  >
                    {inner}
                  </Link>
                ) : (
                  <div className="clv-item">{inner}</div>
                )}
              </li>
            );
          })}
        </ul>
      </article>
    </li>
  );
}
