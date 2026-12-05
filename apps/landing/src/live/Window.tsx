import { useEffect, useId, useRef, type Dispatch, type KeyboardEvent as RKE } from "react";
import { AGENT_FILE, AGENT_TASK, chats, docks, ME, people, type Msg } from "./data";
import { Icon, Mark, type IconName } from "./icons";
import { filtered, type Action, type State, type View } from "./state";

function initials(name: string) {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2);
}

function Avatar({ id, size = 24 }: { id: string; size?: number }) {
  const p = people[id];
  return (
    <span className="mw-av" style={{ width: size, height: size, fontSize: size * 0.4 }} aria-hidden="true">
      {initials(p.name)}
      {p.online && <i className="mw-dot" />}
    </span>
  );
}

function ChatAvatar({ ids }: { ids: string[] }) {
  if (ids.length === 1) return <Avatar id={ids[0]} size={28} />;
  return (
    <span className="mw-av mw-av-group" style={{ width: 28, height: 28, fontSize: 11 }} aria-hidden="true">
      WC
    </span>
  );
}

interface Props {
  s: State;
  d: Dispatch<Action>;
  /** Called when the visitor does anything inside the window. */
  onTouch?: () => void;
  label: string;
  /** Visitor controls are live (hero). Story copies are still but readable. */
  interactive?: boolean;
  composerRef?: React.RefObject<HTMLInputElement>;
  paletteRef?: React.RefObject<HTMLInputElement>;
}

const NAV: { view: View; label: string; icon: IconName; badge?: number }[] = [
  { view: "chats", label: "Chats", icon: "chat", badge: 2 },
  { view: "activity", label: "Activity", icon: "bell" },
  { view: "agents", label: "Agents", icon: "bot" },
  { view: "calls", label: "Calls", icon: "phone" },
];

const TABS: { view: View; label: string; icon: IconName }[] = [
  { view: "chats", label: "Chats", icon: "chat" },
  { view: "dock", label: "Docks", icon: "docks" },
  { view: "agents", label: "Agents", icon: "bot" },
  { view: "activity", label: "Activity", icon: "bell" },
  { view: "calls", label: "Calls", icon: "phone" },
];

export function Window({ s, d, onTouch, label, interactive = true, composerRef, paletteRef }: Props) {
  const tab = interactive ? 0 : -1;
  const ownComposer = useRef<HTMLInputElement>(null);
  const cRef = composerRef ?? ownComposer;
  const gPending = useRef(false);

  function onKey(e: RKE<HTMLDivElement>) {
    if (!interactive) return;
    const mod = e.metaKey || e.ctrlKey;
    const inField = (e.target as HTMLElement).tagName === "INPUT";
    if (mod && e.key.toLowerCase() === "k") {
      e.preventDefault();
      d({ t: "palette", open: !s.palette });
      return;
    }
    if (e.key === "Escape" && s.palette) {
      e.preventDefault();
      d({ t: "palette", open: false });
      return;
    }
    if (inField || mod || e.altKey) return;
    if (gPending.current) {
      gPending.current = false;
      const map: Record<string, View> = { c: "chats", d: "dock", a: "agents", l: "calls", n: "activity" };
      const v = map[e.key.toLowerCase()];
      if (v) {
        d({ t: "go", view: v });
        d({ t: "keys", keys: `G ${e.key.toUpperCase()}` });
      }
      return;
    }
    if (e.key === "g") {
      gPending.current = true;
      return;
    }
    if (e.key === "n") {
      e.preventDefault();
      d({ t: "go", view: "chats" });
      d({ t: "keys", keys: "N" });
      requestAnimationFrame(() => cRef.current?.focus());
    }
  }

  useEffect(() => {
    if (!s.keys) return;
    const id = setTimeout(() => d({ t: "keys", keys: null }), 900);
    return () => clearTimeout(id);
  }, [s.keys, d]);

  const listed = s.view === "chats" || s.view === "dock";

  return (
    <div
      className="mw"
      data-view={s.view}
      data-listed={listed || undefined}
      onPointerDownCapture={onTouch}
      onKeyDownCapture={onTouch}
      onKeyDown={onKey}
      {...((interactive ? {} : { inert: "" }) as object)}
    >
      <div className="mw-bar">
        <span className="mw-bar-l">
          <Mark size={14} />
          <span>Mercury</span>
        </span>
        <span className="mw-bar-c">{label}</span>
        <span className="mw-bar-r" aria-hidden="true">
          {s.keys && (
            <span className="mw-keys" key={s.keys + s.seq}>
              {s.keys.split(" ").map((k, i) => (
                <kbd key={i}>{k}</kbd>
              ))}
            </span>
          )}
        </span>
      </div>
      <div className="mw-body">
        <div className="mw-side">
          <button type="button" className="mw-search" tabIndex={tab} onClick={() => d({ t: "palette", open: true })}>
            <Icon name="search" size={14} />
            <span>Search</span>
            <kbd>⌘K</kbd>
          </button>
          <nav className="mw-nav" aria-label="Places">
            {NAV.map((n) => (
              <button
                key={n.view}
                type="button"
                tabIndex={tab}
                className="mw-row"
                aria-current={s.view === n.view ? "page" : undefined}
                onClick={() => d({ t: "go", view: n.view })}
              >
                <Icon name={n.icon} size={15} />
                <span>{n.label}</span>
                {n.badge ? <b className="mw-badge">{n.badge}</b> : null}
              </button>
            ))}
          </nav>
          <div className="mw-sec">Docks</div>
          <nav className="mw-nav" aria-label="Docks">
            {docks.map((k) => (
              <button
                key={k.id}
                type="button"
                tabIndex={tab}
                className="mw-row"
                aria-current={s.view === "dock" && s.dockId === k.id ? "page" : undefined}
                onClick={() => d({ t: "dock", id: k.id })}
              >
                <span className="mw-dockmark" aria-hidden="true">
                  {k.name[0]}
                </span>
                <span>{k.name}</span>
              </button>
            ))}
          </nav>
          <div className="mw-me">
            <Avatar id={ME} />
            <span>
              Ava Chen <i>@ava</i>
            </span>
          </div>
        </div>

        {s.view === "chats" && <ChatList s={s} d={d} tab={tab} />}
        {s.view === "dock" && <ChannelList s={s} d={d} tab={tab} />}

        <div className="mw-main">
          {s.view === "chats" && <Thread s={s} d={d} tab={tab} cRef={cRef} />}
          {s.view === "dock" && <DockView s={s} d={d} tab={tab} cRef={cRef} />}
          {s.view === "agents" && <AgentView s={s} d={d} tab={tab} />}
          {s.view === "calls" && <CallView d={d} tab={tab} />}
          {s.view === "activity" && <ActivityView d={d} tab={tab} />}
        </div>
      </div>

      <nav className="mw-tabs" aria-label="Places on mobile">
        {TABS.map((t) => (
          <button
            key={t.view}
            type="button"
            tabIndex={tab}
            aria-current={s.view === t.view ? "page" : undefined}
            onClick={() => (t.view === "dock" ? d({ t: "dock", id: s.dockId }) : d({ t: "go", view: t.view }))}
          >
            <Icon name={t.icon} size={18} />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>

      {s.palette && <Palette s={s} d={d} tab={tab} inputRef={paletteRef} />}
    </div>
  );
}

type V = { s: State; d: Dispatch<Action>; tab: number };

function ChatList({ s, d, tab }: V) {
  return (
    <div className="mw-list" aria-label="Chats">
      <div className="mw-list-h">
        <span>Chats</span>
      </div>
      {chats.map((c) => {
        const last = c.id === "maya" ? s.msgs[s.msgs.length - 1] : undefined;
        return (
          <button
            key={c.id}
            type="button"
            tabIndex={tab}
            className="mw-item"
            aria-current={s.chatId === c.id ? "true" : undefined}
            onClick={() => d({ t: "chat", id: c.id })}
          >
            <ChatAvatar ids={c.people} />
            <span className="mw-item-t">
              <b>{c.title}</b>
              <span>{last ? (last.from === ME ? `You: ${last.text}` : last.text) : c.preview}</span>
            </span>
            <span className="mw-item-m">
              <time>{last ? last.at : c.at}</time>
              {c.unread ? <b className="mw-badge">{c.unread}</b> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function ChannelList({ s, d, tab }: V) {
  const k = docks.find((x) => x.id === s.dockId) ?? docks[0];
  return (
    <div className="mw-list" aria-label="Channels">
      <div className="mw-list-h">
        <span>{k.name}</span>
        <span className="mw-mono">/{k.slug}</span>
      </div>
      {k.channels.map((c) => (
        <button
          key={c}
          type="button"
          tabIndex={tab}
          className="mw-row mw-chan"
          aria-current={s.channel === c ? "true" : undefined}
          onClick={() => d({ t: "channel", name: c })}
        >
          <Icon name="hash" size={14} />
          <span>{c}</span>
        </button>
      ))}
      <div className="mw-sec">Members</div>
      {k.members.map((m) => (
        <div key={m.id} className="mw-member">
          <Avatar id={m.id} size={22} />
          <span>{m.id === ME ? "You" : people[m.id].name}</span>
          <i data-role={m.role}>{m.role}</i>
        </div>
      ))}
    </div>
  );
}

function MsgRow({ m }: { m: Msg }) {
  const mine = m.from === ME;
  return (
    <div className="mw-msg" data-state={m.state}>
      <Avatar id={m.from} size={26} />
      <div>
        <div className="mw-msg-h">
          <b>{mine ? "You" : people[m.from].name}</b>
          <time>{m.at}</time>
          {mine && m.state === "sending" && (
            <span className="mw-st" role="img" aria-label="Sending">
              <Icon name="clock" size={11} />
            </span>
          )}
          {mine && m.state === "sent" && (
            <span className="mw-st mw-st-ok" role="img" aria-label="Sent">
              <svg width="11" height="11" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M20 6 9 17l-5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </span>
          )}
        </div>
        <p>{m.text}</p>
        {m.react && <span className="mw-react">{m.react === "+1" ? "+1 Maya" : m.react}</span>}
      </div>
    </div>
  );
}

function Composer({
  s,
  d,
  tab,
  cRef,
  placeholder,
}: V & { cRef: React.RefObject<HTMLInputElement>; placeholder: string }) {
  const ready = s.draft.trim().length > 0;
  return (
    <form
      className="mw-composer"
      onSubmit={(e) => {
        e.preventDefault();
        d({ t: "send" });
      }}
    >
      <input
        ref={cRef}
        tabIndex={tab}
        value={s.draft}
        onChange={(e) => d({ t: "draft", text: e.target.value })}
        placeholder={placeholder}
        aria-label={placeholder}
        maxLength={140}
        autoComplete="off"
      />
      <span className="mw-hint">Enter to send</span>
      <button
        type="submit"
        tabIndex={tab}
        className="mw-send"
        data-ready={ready || undefined}
        aria-label={ready ? "Send message" : "Send message (write something first)"}
        aria-disabled={!ready}
      >
        <Icon name="up" size={14} />
      </button>
    </form>
  );
}

function useStick(dep: unknown) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [dep]);
  return ref;
}

function Thread({ s, d, tab, cRef }: V & { cRef: React.RefObject<HTMLInputElement> }) {
  const c = chats.find((x) => x.id === s.chatId) ?? chats[0];
  const isMaya = c.id === "maya";
  const list: Msg[] = isMaya
    ? s.msgs
    : [{ id: "p", from: c.people[0], text: c.preview.replace(/^\w+: /, ""), at: c.at }];
  const scroller = useStick(`${list.length}${s.typing}`);
  return (
    <>
      <header className="mw-head">
        <ChatAvatar ids={c.people} />
        <span className="mw-head-t">
          <b>{c.title}</b>
          <span className="mw-mono">{c.people.length > 1 ? `${c.people.length + 1} people` : people[c.people[0]].online ? "online" : `@${people[c.people[0]].handle}`}</span>
        </span>
        <span className="mw-head-r">
          <button type="button" tabIndex={tab} className="mw-ib" aria-label="Start a voice call" onClick={() => d({ t: "go", view: "calls" })}>
            <Icon name="phone" size={15} />
          </button>
          <button type="button" tabIndex={tab} className="mw-ib" aria-label="Start a video call" onClick={() => d({ t: "go", view: "calls" })}>
            <Icon name="video" size={15} />
          </button>
        </span>
      </header>
      <div className="mw-scroll" ref={scroller}>
        <div className="mw-day">Today</div>
        {list.map((m) => (
          <MsgRow key={m.id} m={m} />
        ))}
        {s.typing && isMaya && (
          <div className="mw-typing" aria-label="Maya is typing">
            <i />
            <i />
            <i />
            <span>Maya is typing</span>
          </div>
        )}
      </div>
      <Composer s={s} d={d} tab={tab} cRef={cRef} placeholder={`Message ${c.title.split(" ")[0]}`} />
    </>
  );
}

function DockView({ s, d, tab, cRef }: V & { cRef: React.RefObject<HTMLInputElement> }) {
  const k = docks.find((x) => x.id === s.dockId) ?? docks[0];
  const feed = s.channel === "general" ? s.dockMsgs[k.id] ?? [] : [];
  const scroller = useStick(feed.length);
  return (
    <>
      <header className="mw-head">
        <Icon name="hash" size={16} />
        <span className="mw-head-t">
          <b>{s.channel}</b>
          <span className="mw-mono">
            {k.name} · {k.members.length} members
          </span>
        </span>
        <span className="mw-head-r">
          <span className="mw-role">you are {k.members.find((m) => m.id === ME)?.role}</span>
        </span>
      </header>
      <div className="mw-scroll" ref={scroller}>
        {feed.length ? (
          feed.map((m) => <MsgRow key={m.id} m={m} />)
        ) : (
          <p className="mw-empty">
            Nothing in #{s.channel} yet. Write the first message, or press <kbd>⌘K</kbd> to jump elsewhere.
          </p>
        )}
      </div>
      <Composer s={s} d={d} tab={tab} cRef={cRef} placeholder={`Message #${s.channel}`} />
    </>
  );
}

function AgentView({ s, d, tab }: V) {
  const { phase, session } = s.agent;
  const toolState =
    phase === "reading" ? null : phase === "ask" ? "Needs approval" : phase === "writing" ? "Running" : phase === "denied" ? "Denied" : "Done";
  return (
    <>
      <header className="mw-head">
        <Icon name="bot" size={16} />
        <span className="mw-head-t">
          <b>{AGENT_TASK}</b>
          <span className="mw-mono">OpenCode · Think</span>
        </span>
        <span className="mw-head-r">
          <span className="mw-bridge">
            <i />
            bridge 127.0.0.1:8790
          </span>
        </span>
      </header>
      <div className="mw-scroll mw-agent">
        <div className="mw-ask-you">{AGENT_TASK}. It fails about one run in five on CI.</div>
        <div className="mw-thought">Thought for 4s</div>
        <div className="mw-tool" data-state="done">
          <Icon name="wrench" size={13} />
          <span>Read file</span>
          <code>{AGENT_FILE}</code>
          <em>{phase === "reading" ? "Running" : "Done"}</em>
        </div>
        {toolState && (
          <div className="mw-tool" data-state={phase}>
            <Icon name="wrench" size={13} />
            <span>Edit file</span>
            <code>{AGENT_FILE}</code>
            <em>{toolState}</em>
            {(phase === "ask" || phase === "writing") && (
              <pre className="mw-diff" aria-label="Proposed change">
                <span className="del">- await sleep(200)</span>
                {"\n"}
                <span className="add">+ await session.ready()</span>
              </pre>
            )}
            {phase === "ask" && (
              <div className="mw-perm" role="group" aria-label="Permission request">
                <span>This step changes a file. Allow it?</span>
                <button type="button" tabIndex={tab} className="mw-btn" onClick={() => d({ t: "agent", phase: "denied" })}>
                  <Icon name="x" size={13} /> Deny
                </button>
                <button type="button" tabIndex={tab} className="mw-btn" onClick={() => d({ t: "agent", phase: "writing", session: true })}>
                  Allow for session
                </button>
                <button type="button" tabIndex={tab} className="mw-btn mw-btn-ember" onClick={() => d({ t: "agent", phase: "writing" })}>
                  <Icon name="check" size={13} /> Allow
                </button>
              </div>
            )}
          </div>
        )}
        {phase === "done" && (
          <p className="mw-answer">
            The test waited on a fixed 200 ms timer. It now waits until the session is ready. One file changed.
            {session && <span className="mw-mono"> Edits are allowed for the rest of this session.</span>}
          </p>
        )}
        {phase === "denied" && (
          <p className="mw-answer">Understood, the file is unchanged. Tell me what to try instead.</p>
        )}
      </div>
      <div className="mw-composer mw-composer-agent">
        <span className="mw-ph">Ask a follow-up</span>
        <span className="mw-effort" role="group" aria-label="Effort">
          <span>Fast</span>
          <span data-on>Think</span>
          <span>Deep</span>
        </span>
        {(phase === "done" || phase === "denied") && (
          <button type="button" tabIndex={tab} className="mw-btn" onClick={() => d({ t: "agent", phase: "ask", session: false })}>
            <Icon name="replay" size={13} /> Run again
          </button>
        )}
      </div>
    </>
  );
}

function CallView({ d, tab }: { d: Dispatch<Action>; tab: number }) {
  return (
    <>
      <header className="mw-head">
        <Icon name="phone" size={16} />
        <span className="mw-head-t">
          <b>Call with Maya Patel</b>
          <span className="mw-mono">voice · 04:12</span>
        </span>
      </header>
      <div className="mw-call">
        <div className="mw-tile" data-speaking>
          <Avatar id="maya" size={64} />
          <span>Maya Patel</span>
        </div>
        <div className="mw-tile">
          <Avatar id={ME} size={64} />
          <span>You</span>
        </div>
      </div>
      <div className="mw-callbar">
        <button type="button" tabIndex={tab} className="mw-ib mw-ib-lg" aria-label="Mute">
          <Icon name="mic" size={17} />
        </button>
        <button type="button" tabIndex={tab} className="mw-ib mw-ib-lg" aria-label="Turn camera on">
          <Icon name="video" size={17} />
        </button>
        <button type="button" tabIndex={tab} className="mw-ib mw-ib-lg mw-leave" aria-label="Leave call" onClick={() => d({ t: "go", view: "chats" })}>
          <Icon name="leave" size={17} />
        </button>
      </div>
    </>
  );
}

function ActivityView({ d, tab }: { d: Dispatch<Action>; tab: number }) {
  const rows: { who: string; text: string; at: string; go: Action }[] = [
    { who: "maya", text: "mentioned you in #ships", at: "10:11", go: { t: "dock", id: "indie" } },
    { who: "iris", text: "invited you to Indie Makers", at: "Mon", go: { t: "dock", id: "indie" } },
    { who: "noah", text: "called you", at: "Sun", go: { t: "go", view: "calls" } },
  ];
  return (
    <>
      <header className="mw-head">
        <Icon name="bell" size={16} />
        <span className="mw-head-t">
          <b>Activity</b>
          <span className="mw-mono">3 new</span>
        </span>
      </header>
      <div className="mw-scroll">
        {rows.map((r) => (
          <button key={r.text} type="button" tabIndex={tab} className="mw-item mw-act" onClick={() => d(r.go)}>
            <Avatar id={r.who} size={26} />
            <span className="mw-item-t">
              <b>{people[r.who].name}</b>
              <span>{r.text}</span>
            </span>
            <span className="mw-item-m">
              <time>{r.at}</time>
            </span>
          </button>
        ))}
      </div>
    </>
  );
}

function Palette({ s, d, tab, inputRef }: V & { inputRef?: React.RefObject<HTMLInputElement> }) {
  const list = filtered(s.palette!.q);
  const uid = useId().replace(/:/g, "");
  let last = "";
  return (
    <div className="mw-pal-wrap" onPointerDown={(e) => e.target === e.currentTarget && d({ t: "palette", open: false })}>
      <div className="mw-pal" role="dialog" aria-label="Command menu">
        <div className="mw-pal-in">
          <Icon name="search" size={15} />
          <input
            ref={inputRef}
            tabIndex={tab}
            value={s.palette!.q}
            onChange={(e) => d({ t: "query", q: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") (e.preventDefault(), d({ t: "move", by: 1 }));
              if (e.key === "ArrowUp") (e.preventDefault(), d({ t: "move", by: -1 }));
              if (e.key === "Enter") (e.preventDefault(), d({ t: "run" }));
            }}
            placeholder="Search chats, docks and commands"
            aria-label="Search chats, docks and commands"
            role="combobox"
            aria-expanded="true"
            aria-controls={`${uid}-list`}
            aria-activedescendant={list[s.palette!.sel] ? `${uid}-${list[s.palette!.sel].id}` : undefined}
            autoComplete="off"
          />
          <kbd>esc</kbd>
        </div>
        <div className="mw-pal-list" id={`${uid}-list`} role="listbox" aria-label="Results">
          {list.length === 0 && <p className="mw-empty">No match. Try a name, a dock or "go".</p>}
          {list.map((c, i) => {
            const head = c.group !== last ? ((last = c.group), <div className="mw-pal-g">{c.group}</div>) : null;
            return (
              <div key={c.id} role="presentation">
                {head}
                <div
                  id={`${uid}-${c.id}`}
                  role="option"
                  aria-selected={i === s.palette!.sel}
                  className="mw-pal-o"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    d({ t: "run", id: c.id });
                  }}
                >
                  <span>{c.label}</span>
                  {c.keys && <kbd>{c.keys}</kbd>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
