import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as RKE } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { Attachment, Gif, User } from "@shared";
import { useChat } from "../../stores/chat";
import { toast } from "../../stores/toast";
import { Avatar, Ib } from "../kit";
import { Px, type PxName } from "../px";
import { EmojiPicker, GifPicker, gifAttachment, upload } from "./Media";
import { EMOJI_CODES, SLASH, applySlash, expandShortcodes } from "./rich";

const MAX_FILES = 10;
const MAX_BYTES = 8 * 1024 * 1024;

interface Up {
  key: string;
  file?: File;
  preview: string;
  progress: number;
  att?: Attachment;
  error?: string;
  ctrl?: AbortController;
}

type Suggest =
  | { kind: "mention"; start: number; items: User[] }
  | { kind: "slash"; items: { cmd: string; hint: string }[] }
  | { kind: "emoji"; start: number; items: [string, string][] };

export const draftKey = (id: string) => `mercury.draft.${id}`;

export function Composer({
  conversationId,
  placeholder,
  replyTo,
  editing,
  members,
  onCancel,
  onSubmit,
  onEditLast,
  inject,
}: {
  conversationId: string;
  placeholder: string;
  replyTo: { name: string; text: string } | null;
  editing: string | null;
  members: User[];
  onCancel: () => void;
  onSubmit: (t: string, attachments: Attachment[]) => boolean;
  onEditLast: () => void;
  /** Text to insert at the caret (e.g. a mention from the message menu). */
  inject?: { text: string; n: number } | null;
}) {
  const key = draftKey(conversationId);
  const [text, setText] = useState(() => localStorage.getItem(key) ?? sessionStorage.getItem(key) ?? "");
  const [ups, setUps] = useState<Up[]>([]);
  const [panel, setPanel] = useState<null | "menu" | "gif" | "emoji">(null);
  const [gifQ, setGifQ] = useState("");
  const [sel, setSel] = useState(0);
  const [caret, setCaret] = useState(0);
  const [drag, setDrag] = useState(false);
  const ta = useRef<HTMLTextAreaElement>(null);
  const fileIn = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const sendTyping = useChat.getState().sendTyping;

  useEffect(() => {
    if (editing !== null) setText(editing);
  }, [editing]);
  useEffect(() => {
    if (replyTo || editing !== null) ta.current?.focus();
  }, [replyTo, editing]);
  useEffect(() => {
    if (editing !== null) return;
    if (text) localStorage.setItem(key, text);
    else localStorage.removeItem(key);
    window.dispatchEvent(new CustomEvent("mercury:draft", { detail: conversationId }));
  }, [text, key, editing, conversationId]);
  useLayoutEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(220, el.scrollHeight)}px`;
  }, [text]);
  useEffect(() => {
    if (!inject?.text) return;
    insert(inject.text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inject?.n]);

  // Typing anywhere focuses the composer; dropping files anywhere attaches them.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1) return;
      if (t.closest("input,textarea,[contenteditable],.mx-layer,[role=dialog]")) return;
      ta.current?.focus();
    };
    let depth = 0;
    const has = (e: DragEvent) => [...(e.dataTransfer?.types ?? [])].includes("Files");
    const enter = (e: DragEvent) => has(e) && (depth++, setDrag(true));
    const leave = (e: DragEvent) => has(e) && --depth <= 0 && ((depth = 0), setDrag(false));
    const over = (e: DragEvent) => has(e) && e.preventDefault();
    const drop = (e: DragEvent) => {
      if (!has(e)) return;
      e.preventDefault();
      depth = 0;
      setDrag(false);
      addFiles([...(e.dataTransfer?.files ?? [])]);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragleave", leave);
    window.addEventListener("dragover", over);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("dragover", over);
      window.removeEventListener("drop", drop);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!panel) return;
    const off = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setPanel(null);
    window.addEventListener("pointerdown", off);
    return () => window.removeEventListener("pointerdown", off);
  }, [panel]);
  useEffect(() => () => ups.forEach((u) => u.preview.startsWith("blob:") && URL.revokeObjectURL(u.preview)), []); // eslint-disable-line react-hooks/exhaustive-deps

  function addFiles(files: File[]) {
    const imgs = files.filter((f) => f.type.startsWith("image/"));
    if (files.length && !imgs.length) return toast.error("Only images and GIFs for now");
    setUps((cur) => {
      const room = MAX_FILES - cur.length;
      if (imgs.length > room) toast.error(`Up to ${MAX_FILES} per message`);
      const next = imgs.slice(0, Math.max(0, room)).map((file) => {
        const u: Up = { key: `${file.name}-${file.size}-${Math.random()}`, file, preview: URL.createObjectURL(file), progress: 0, ctrl: new AbortController() };
        if (file.size > MAX_BYTES) u.error = "Over 8 MB";
        else
          upload(file, (p) => setUps((all) => all.map((x) => (x.key === u.key ? { ...x, progress: p } : x))), u.ctrl!.signal)
            .then((att) => setUps((all) => all.map((x) => (x.key === u.key ? { ...x, att, progress: 1 } : x))))
            .catch((e) => setUps((all) => all.map((x) => (x.key === u.key ? { ...x, error: (e as Error).message } : x))));
        return u;
      });
      return [...cur, ...next];
    });
    ta.current?.focus();
  }

  const addGif = (g: Gif) => {
    setPanel(null);
    const att = gifAttachment(g);
    // A GIF on its own sends right away, like Discord. With text or other files it waits.
    if (!text.trim() && !ups.length) {
      if (onSubmit("", [att])) navigator.vibrate?.(8);
      return;
    }
    setUps((cur) => [...cur, { key: g.id, preview: g.preview, progress: 1, att }]);
  };

  function insert(s: string, replaceFrom?: number) {
    const el = ta.current;
    const start = replaceFrom ?? el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? text.length;
    const next = text.slice(0, start) + s + text.slice(end);
    setText(next);
    requestAnimationFrame(() => {
      el?.focus();
      const pos = start + s.length;
      el?.setSelectionRange(pos, pos);
      setCaret(pos);
    });
  }

  const wrap = (l: string, r = l) => {
    const el = ta.current;
    if (!el) return;
    const a = el.selectionStart;
    const b = el.selectionEnd;
    const inner = text.slice(a, b) || "text";
    setText(text.slice(0, a) + l + inner + r + text.slice(b));
    requestAnimationFrame(() => (el.focus(), el.setSelectionRange(a + l.length, a + l.length + inner.length)));
  };

  // Autocomplete for @mentions, /commands and :emoji:.
  const suggest = useMemo<Suggest | null>(() => {
    const before = text.slice(0, caret);
    const mm = before.match(/(^|\s)@([a-z0-9_.]{0,24})$/i);
    if (mm) {
      const q = mm[2].toLowerCase();
      const items = members.filter((u) => u.username.toLowerCase().startsWith(q) || u.display_name.toLowerCase().includes(q)).slice(0, 6);
      return items.length ? { kind: "mention", start: before.length - mm[2].length - 1, items } : null;
    }
    const sm = text.match(/^\/(\w*)$/);
    if (sm) {
      const items = SLASH.filter((s) => s.cmd.startsWith(sm[1].toLowerCase()));
      return items.length ? { kind: "slash", items } : null;
    }
    const em = before.match(/(^|\s):([a-z0-9_+-]{2,20})$/i);
    if (em) {
      const q = em[2].toLowerCase();
      const items = EMOJI_CODES.filter(([c]) => c.startsWith(q)).slice(0, 6);
      return items.length ? { kind: "emoji", start: before.length - em[2].length - 1, items } : null;
    }
    return null;
  }, [text, caret, members]);
  useEffect(() => setSel(0), [suggest?.kind, suggest?.items.length]);

  const choose = (i: number) => {
    if (!suggest) return;
    if (suggest.kind === "mention") {
      const u = suggest.items[i];
      const end = caret;
      const next = `${text.slice(0, suggest.start)}@${u.username} ${text.slice(end)}`;
      setText(next);
      const pos = suggest.start + u.username.length + 2;
      requestAnimationFrame(() => (ta.current?.focus(), ta.current?.setSelectionRange(pos, pos), setCaret(pos)));
    } else if (suggest.kind === "slash") {
      const c = suggest.items[i].cmd;
      if (c === "gif") {
        setText("");
        setGifQ("");
        setPanel("gif");
      } else {
        setText(`/${c} `);
        setCaret(c.length + 2);
      }
    } else {
      const [, e] = suggest.items[i];
      const next = `${text.slice(0, suggest.start)}${e} ${text.slice(caret)}`;
      setText(next);
      const pos = suggest.start + e.length + 1;
      requestAnimationFrame(() => (ta.current?.focus(), ta.current?.setSelectionRange(pos, pos), setCaret(pos)));
    }
  };

  const busy = ups.some((u) => !u.att && !u.error);
  const ready = (text.trim().length > 0 || ups.some((u) => u.att)) && !busy;

  const go = () => {
    const gif = text.match(/^\/gif(?:\s+(.*))?$/i);
    if (gif) {
      setGifQ(gif[1] ?? "");
      setText("");
      setPanel("gif");
      return;
    }
    if (!ready) return;
    const t = expandShortcodes(applySlash(text.trim()) ?? text.trim());
    const atts = ups.filter((u) => u.att).map((u) => u.att!);
    if (onSubmit(t, atts)) {
      setText("");
      ups.forEach((u) => u.preview.startsWith("blob:") && URL.revokeObjectURL(u.preview));
      setUps([]);
      localStorage.removeItem(key);
      navigator.vibrate?.(8);
    }
  };

  const onKey = (e: RKE<HTMLTextAreaElement>) => {
    if (suggest) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const n = suggest.items.length;
        setSel((s) => (s + (e.key === "ArrowDown" ? 1 : n - 1)) % n);
        return;
      }
      if ((e.key === "Enter" && !e.shiftKey) || e.key === "Tab") {
        e.preventDefault();
        choose(sel);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setCaret(-1);
        return;
      }
    }
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === "b") return void (e.preventDefault(), wrap("**"));
    if (mod && e.key.toLowerCase() === "i") return void (e.preventDefault(), wrap("*"));
    if (mod && e.key.toLowerCase() === "e") return void (e.preventDefault(), wrap("`"));
    if (mod && e.shiftKey && e.key.toLowerCase() === "x") return void (e.preventDefault(), wrap("~~"));
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      go();
    } else if (e.key === "Escape" && (replyTo || editing !== null || panel)) {
      e.preventDefault();
      if (panel) return setPanel(null);
      if (editing !== null) setText("");
      onCancel();
    } else if (e.key === "ArrowUp" && !text && !ups.length) {
      e.preventDefault();
      onEditLast();
    }
  };

  const MENU: { icon: PxName; label: string; hint: string; run: () => void }[] = [
    { icon: "image", label: "Photo or image", hint: "Up to 10, 8 MB each", run: () => (setPanel(null), fileIn.current?.click()) },
    { icon: "play", label: "GIF", hint: "Search or paste a link", run: () => (setGifQ(""), setPanel("gif")) },
    { icon: "smile", label: "Emoji", hint: "Or type :fire:", run: () => setPanel("emoji") },
    { icon: "brackets", label: "Code block", hint: "```like this```", run: () => (setPanel(null), wrap("```\n", "\n```")) },
    { icon: "eye", label: "Spoiler", hint: "||hidden until tapped||", run: () => (setPanel(null), wrap("||")) },
    { icon: "user", label: "Mention someone", hint: "Type @ to pick", run: () => (setPanel(null), insert(text && !/\s$/.test(text) ? " @" : "@")) },
  ];

  return (
    <div className="m-composer" ref={box}>
      <AnimatePresence>
        {drag && (
          <motion.div className="drop-veil" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div>
              <Px name="image" size={22} />
              <b>Drop to attach</b>
              <span>Images and GIFs, up to 10</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {suggest && (
          <motion.div
            className="suggest"
            role="listbox"
            aria-label={suggest.kind === "mention" ? "People" : suggest.kind === "slash" ? "Commands" : "Emoji"}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.14 }}
          >
            {suggest.kind === "mention" &&
              suggest.items.map((u, i) => (
                <button key={u.id} type="button" role="option" aria-selected={i === sel} onMouseEnter={() => setSel(i)} onMouseDown={(e) => (e.preventDefault(), choose(i))}>
                  <Avatar user={u} name={u.display_name} size={22} />
                  <b>{u.display_name}</b>
                  <span className="m-mono">@{u.username}</span>
                </button>
              ))}
            {suggest.kind === "slash" &&
              suggest.items.map((c, i) => (
                <button key={c.cmd} type="button" role="option" aria-selected={i === sel} onMouseEnter={() => setSel(i)} onMouseDown={(e) => (e.preventDefault(), choose(i))}>
                  <b className="m-mono">/{c.cmd}</b>
                  <span>{c.hint}</span>
                </button>
              ))}
            {suggest.kind === "emoji" &&
              suggest.items.map(([c, e], i) => (
                <button key={c} type="button" role="option" aria-selected={i === sel} onMouseEnter={() => setSel(i)} onMouseDown={(ev) => (ev.preventDefault(), choose(i))}>
                  <span className="sg-emo">{e}</span>
                  <span className="m-mono">:{c}:</span>
                </button>
              ))}
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {panel && (
          <motion.div
            className="plus-pop"
            data-kind={panel}
            initial={{ opacity: 0, y: 10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 520, damping: 34 }}
          >
            {panel === "menu" && (
              <div role="menu" aria-label="Add to message" className="plus-menu">
                {MENU.map((m, i) => (
                  <motion.button
                    key={m.label}
                    type="button"
                    role="menuitem"
                    className="plus-item"
                    onClick={m.run}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.025 }}
                  >
                    <span className="plus-ic">
                      <Px name={m.icon} size={14} />
                    </span>
                    <b>{m.label}</b>
                    <span>{m.hint}</span>
                  </motion.button>
                ))}
              </div>
            )}
            {panel === "gif" && <GifPicker initial={gifQ} onPick={addGif} onClose={() => setPanel(null)} />}
            {panel === "emoji" && <EmojiPicker onPick={(e) => insert(e)} />}
          </motion.div>
        )}
      </AnimatePresence>
      <div className="composer-box" data-drag={drag}>
        {(replyTo || editing !== null) && (
          <div className="composer-reply">
            {editing !== null ? (
              <>
                <Px name="compose" size={13} />
                <span>
                  <b>Editing message</b> · Esc to cancel
                </span>
              </>
            ) : (
              <>
                <Px name="reply" size={13} />
                <span>
                  Replying to <b>{replyTo!.name}</b> · {replyTo!.text || "Attachment"}
                </span>
              </>
            )}
            <Ib
              label="Cancel"
              onClick={() => {
                if (editing !== null) setText("");
                onCancel();
              }}
              style={{ width: 24, height: 24 }}
            >
              <Px name="close" />
            </Ib>
          </div>
        )}
        <AnimatePresence initial={false}>
          {ups.length > 0 && (
            <motion.div className="up-tray" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
              <AnimatePresence initial={false}>
                {ups.map((u) => (
                  <motion.div key={u.key} className="up" data-error={!!u.error} data-done={!!u.att} layout initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }}>
                    <img src={u.preview} alt="" />
                    {!u.att && !u.error && (
                      <svg className="up-ring" viewBox="0 0 36 36" aria-label={`Uploading ${Math.round(u.progress * 100)}%`}>
                        <circle cx="18" cy="18" r="15" pathLength={100} strokeDasharray={`${Math.max(4, u.progress * 100)} 100`} />
                      </svg>
                    )}
                    {u.error && <span className="up-err" title={u.error}>!</span>}
                    <button
                      type="button"
                      className="up-x"
                      aria-label="Remove attachment"
                      onClick={() => {
                        u.ctrl?.abort();
                        setUps((all) => all.filter((x) => x.key !== u.key));
                      }}
                    >
                      <Px name="close" size={10} />
                    </button>
                  </motion.div>
                ))}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="composer-line">
          <button
            type="button"
            className="plus-btn"
            aria-label="Add attachment, GIF or emoji"
            aria-expanded={panel !== null}
            data-open={panel !== null}
            onClick={() => setPanel(panel ? null : "menu")}
          >
            <Px name="plus" size={14} />
          </button>
          <textarea
            ref={ta}
            rows={1}
            value={text}
            placeholder={placeholder}
            aria-label="Message"
            aria-autocomplete="list"
            onChange={(e) => {
              setText(e.target.value);
              setCaret(e.target.selectionStart);
              if (e.target.value) sendTyping(conversationId);
            }}
            onSelect={(e) => setCaret((e.target as HTMLTextAreaElement).selectionStart)}
            onPaste={(e) => {
              const files = [...e.clipboardData.files].filter((f) => f.type.startsWith("image/"));
              if (files.length) {
                e.preventDefault();
                addFiles(files);
              }
            }}
            onKeyDown={onKey}
          />
          <button type="button" className="gif-btn hide-m" aria-label="GIFs" onClick={() => (setGifQ(""), setPanel(panel === "gif" ? null : "gif"))} data-open={panel === "gif"}>
            GIF
          </button>
          <motion.button
            type="button"
            className="send"
            data-ready={ready}
            aria-label={editing !== null ? "Save edit" : "Send"}
            disabled={!ready}
            onClick={go}
            whileTap={ready ? { scale: 0.86, rotate: -8 } : undefined}
          >
            <Px name="up" />
          </motion.button>
        </div>
        <input ref={fileIn} type="file" accept="image/*" multiple hidden onChange={(e) => (addFiles([...(e.target.files ?? [])]), (e.target.value = ""))} />
      </div>
      <div className="composer-hint hide-m" aria-hidden>
        <span><span className="m-mono">Enter</span> send</span>
        <span><span className="m-mono">@</span> mention</span>
        <span><span className="m-mono">/</span> commands</span>
        <span><span className="m-mono">↑</span> edit last</span>
      </div>
    </div>
  );
}
