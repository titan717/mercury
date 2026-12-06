import { useState, type ReactNode } from "react";
import type { User } from "@shared";
import { ProfilePeek } from "../ProfilePeek";
import { isEmojiOnly } from "../../routes/chats/linkify";

export { isEmojiOnly };

/**
 * Discord/Slack-style message text: **bold**, *italic* or _italic_, ~~strike~~, `code`,
 * ```code blocks```, ||spoilers||, > quotes, links and @mentions. No HTML is ever injected.
 */
export function RichMessage({ text, users, me }: { text: string; users: User[]; me?: string }) {
  const blocks: ReactNode[] = [];
  const re = /```(?:[a-z0-9+-]*\n)?([\s\S]*?)```/gi;
  let last = 0;
  let k = 0;
  for (let m: RegExpExecArray | null; (m = re.exec(text)); ) {
    if (m.index > last) blocks.push(<Lines key={k++} text={text.slice(last, m.index)} users={users} me={me} />);
    blocks.push(
      <pre key={k++} className="rt-pre">
        <code>{m[1].replace(/\n$/, "")}</code>
      </pre>,
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) blocks.push(<Lines key={k++} text={text.slice(last)} users={users} me={me} />);
  return <>{blocks}</>;
}

function Lines({ text, users, me }: { text: string; users: User[]; me?: string }) {
  const lines = text.replace(/^\n+|\n+$/g, "").split("\n");
  const out: ReactNode[] = [];
  let quote: string[] = [];
  const flush = (i: number) => {
    if (!quote.length) return;
    out.push(
      <blockquote key={`q${i}`} className="rt-quote">
        {quote.map((q, j) => (
          <span key={j}>
            {inline(q, users, me, `q${i}-${j}`)}
            {j < quote.length - 1 && <br />}
          </span>
        ))}
      </blockquote>,
    );
    quote = [];
  };
  lines.forEach((l, i) => {
    const q = l.match(/^>\s?(.*)$/);
    if (q) return void quote.push(q[1]);
    flush(i);
    out.push(
      <span key={i}>
        {inline(l, users, me, `l${i}`)}
        {i < lines.length - 1 && <br />}
      </span>,
    );
  });
  flush(lines.length);
  return <>{out}</>;
}

const TOKEN =
  /(`[^`\n]+`)|(\|\|[^|\n]+\|\|)|(\*\*[^*\n]+\*\*)|(~~[^~\n]+~~)|(\*[^*\s][^*\n]*\*)|((?<![\w\\])_[^_\s][^_\n]*_(?!\w))|(https?:\/\/[^\s<]+[^\s<.,;:!?'")\]])|((?:^|(?<=\s|\())@[a-z0-9_.]{2,24})/gi;

function inline(s: string, users: User[], me: string | undefined, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let n = 0;
  const re = new RegExp(TOKEN.source, "gi"); // fresh per call: inline() recurses
  for (let m: RegExpExecArray | null; (m = re.exec(s)); ) {
    if (m.index > last) out.push(s.slice(last, m.index));
    const t = m[0];
    const k = `${key}-${n++}`;
    if (m[1]) out.push(<code key={k} className="rt-code">{t.slice(1, -1)}</code>);
    else if (m[2]) out.push(<Spoiler key={k}>{inline(t.slice(2, -2), users, me, k)}</Spoiler>);
    else if (m[3]) out.push(<strong key={k}>{inline(t.slice(2, -2), users, me, k)}</strong>);
    else if (m[4]) out.push(<s key={k}>{inline(t.slice(2, -2), users, me, k)}</s>);
    else if (m[5] || m[6]) out.push(<em key={k}>{inline(t.slice(1, -1), users, me, k)}</em>);
    else if (m[7])
      out.push(
        <a key={k} href={t} target="_blank" rel="noreferrer noopener" className="rt-link" onClick={(e) => e.stopPropagation()}>
          {t.replace(/^https?:\/\//, "").slice(0, 60)}
          {t.replace(/^https?:\/\//, "").length > 60 ? "…" : ""}
        </a>,
      );
    else if (m[8]) {
      const name = t.slice(1).toLowerCase();
      const u = users.find((x) => x.username.toLowerCase() === name);
      const special = name === "everyone" || name === "here";
      if (u)
        out.push(
          <ProfilePeek key={k} user={u} className="rt-mention-wrap" label={`${u.display_name}'s profile`}>
            <span className="rt-mention" data-me={u.id === me}>
              @{u.username}
            </span>
          </ProfilePeek>,
        );
      else out.push(<span key={k} className="rt-mention" data-loose={!special}>{t}</span>);
    }
    last = m.index + t.length;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}

function Spoiler({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState(false);
  return (
    <span
      className="rt-spoiler"
      data-shown={shown}
      role="button"
      tabIndex={0}
      aria-label={shown ? undefined : "Spoiler, press to reveal"}
      onClick={(e) => (e.stopPropagation(), setShown(true))}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setShown(true)}
    >
      <span aria-hidden={!shown}>{children}</span>
    </span>
  );
}

/** Does this text mention me (by @username, @everyone or @here)? */
export function mentionsMe(text: string | undefined, username: string | undefined): boolean {
  if (!text || !username) return false;
  const re = new RegExp(`(^|[\\s(])@(${username.replace(/[.]/g, "\\.")}|everyone|here)\\b`, "i");
  return re.test(text);
}

/** Slash commands, Discord style. Returns the text to send, or null to leave as is. */
export function applySlash(text: string): string | null {
  const m = text.match(/^\/(\w+)(?:\s+([\s\S]*))?$/);
  if (!m) return null;
  const rest = (m[2] ?? "").trim();
  switch (m[1].toLowerCase()) {
    case "shrug":
      return `${rest ? `${rest} ` : ""}¯\\_(ツ)_/¯`;
    case "tableflip":
      return `${rest ? `${rest} ` : ""}(╯°□°)╯︵ ┻━┻`;
    case "unflip":
      return `${rest ? `${rest} ` : ""}┬─┬ノ( º _ ºノ)`;
    case "lenny":
      return `${rest ? `${rest} ` : ""}( ͡° ͜ʖ ͡°)`;
    case "me":
      return rest ? `_${rest}_` : null;
    case "spoiler":
      return rest ? `||${rest}||` : null;
    case "code":
      return rest ? `\`\`\`\n${rest}\n\`\`\`` : null;
    default:
      return null;
  }
}

export const SLASH: { cmd: string; hint: string }[] = [
  { cmd: "gif", hint: "Search for a GIF" },
  { cmd: "shrug", hint: "Appends ¯\\_(ツ)_/¯" },
  { cmd: "tableflip", hint: "Appends (╯°□°)╯︵ ┻━┻" },
  { cmd: "unflip", hint: "Appends ┬─┬ノ( º _ ºノ)" },
  { cmd: "lenny", hint: "Appends ( ͡° ͜ʖ ͡°)" },
  { cmd: "me", hint: "Says it as an action" },
  { cmd: "spoiler", hint: "Hides the text until tapped" },
  { cmd: "code", hint: "Sends a code block" },
];

const SHORT: Record<string, string> = {
  smile: "😄", grin: "😁", joy: "😂", rofl: "🤣", wink: "😉", blush: "😊", heart_eyes: "😍", kiss: "😘",
  thinking: "🤔", neutral: "😐", eyes: "👀", cry: "😢", sob: "😭", angry: "😠", skull: "💀", clown: "🤡",
  fire: "🔥", heart: "❤️", sparkles: "✨", star: "⭐", tada: "🎉", party: "🥳", rocket: "🚀", "100": "💯",
  thumbsup: "👍", "+1": "👍", thumbsdown: "👎", "-1": "👎", clap: "👏", pray: "🙏", wave: "👋", ok: "👌",
  muscle: "💪", raised_hands: "🙌", point_up: "☝️", check: "✅", x: "❌", warning: "⚠️", coffee: "☕",
  pizza: "🍕", cake: "🎂", beer: "🍺", moon: "🌙", sun: "☀️", rainbow: "🌈", cat: "🐱", dog: "🐶",
  sweat_smile: "😅", upside_down: "🙃", sunglasses: "😎", nerd: "🤓", shush: "🤫", melt: "🫠", salute: "🫡",
  zzz: "💤", ghost: "👻", robot: "🤖", brain: "🧠", bulb: "💡", lock: "🔒", bell: "🔔", pin: "📌", memo: "📝",
};
export const EMOJI_CODES = Object.entries(SHORT);

/** Replace :shortcode: with emoji. */
export function expandShortcodes(t: string): string {
  return t.replace(/:([a-z0-9_+-]{1,20}):/gi, (all, c: string) => SHORT[c.toLowerCase()] ?? all);
}
