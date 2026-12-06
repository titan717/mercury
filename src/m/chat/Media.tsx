import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import type { Attachment, Gif } from "@shared";
import { resolveApiUrl, USE_MOCKS } from "../../config";
import { api } from "../../lib/api";
import { uploadAttachment } from "../../lib/media";
import { Px } from "../px";
import { EMOJI_CODES } from "./rich";

const isImage = (a: Attachment) => a.mime.startsWith("image/");

/** Upload with progress; demo mode goes through the mock router. */
export function upload(file: File, onProgress: (p: number) => void, signal: AbortSignal): Promise<Attachment> {
  if (USE_MOCKS) {
    const fd = new FormData();
    fd.append("file", file);
    onProgress(0.6);
    return api("POST /v1/attachments", { body: fd }).then((a) => (onProgress(1), a));
  }
  return uploadAttachment(file, onProgress, signal);
}

export function gifAttachment(g: Gif): Attachment {
  return { id: g.id, url: g.url, mime: "image/gif", width: g.width, height: g.height, size: 0, name: g.title.slice(0, 120) };
}

/** Inline images (grid when several) and file chips under a message. */
export function AttachmentGrid({ items }: { items: Attachment[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const imgs = items.filter(isImage);
  const files = items.filter((a) => !isImage(a));
  return (
    <>
      {imgs.length > 0 && (
        <div className="att-grid" data-n={Math.min(imgs.length, 4)}>
          {imgs.slice(0, 4).map((a, i) => {
            const ratio = a.width && a.height ? Math.min(Math.max(a.width / a.height, 0.5), 2.2) : 1.4;
            return (
              <button
                key={a.id}
                type="button"
                className="att-img"
                style={imgs.length === 1 ? { aspectRatio: String(ratio) } : undefined}
                onClick={(e) => (e.stopPropagation(), setOpen(i))}
                aria-label={`Open ${a.name ?? "image"}`}
              >
                <img src={resolveApiUrl(a.url)} alt={a.name ?? ""} loading="lazy" decoding="async" draggable={false} />
                {a.mime === "image/gif" && <span className="att-badge">GIF</span>}
                {i === 3 && imgs.length > 4 && <span className="att-more">+{imgs.length - 4}</span>}
              </button>
            );
          })}
        </div>
      )}
      {files.map((a) => (
        <a key={a.id} className="att-file" href={resolveApiUrl(a.url)} target="_blank" rel="noreferrer noopener" onClick={(e) => e.stopPropagation()}>
          <Px name="doc" size={14} />
          <span>{a.name ?? "File"}</span>
          <small>{Math.max(1, Math.round(a.size / 1024))} KB</small>
        </a>
      ))}
      <AnimatePresence>{open !== null && <Viewer items={imgs} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}</AnimatePresence>
    </>
  );
}

function Viewer({ items, index, onIndex, onClose }: { items: Attachment[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") onIndex(Math.min(items.length - 1, index + 1));
      if (e.key === "ArrowLeft") onIndex(Math.max(0, index - 1));
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [index, items.length, onClose, onIndex]);
  const a = items[index];
  if (!a) return null;
  return createPortal(
    <motion.div className="mx-viewer" role="dialog" aria-label="Image viewer" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.img
        key={a.id}
        src={resolveApiUrl(a.url)}
        alt={a.name ?? ""}
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 380, damping: 32 }}
        onClick={(e) => e.stopPropagation()}
        drag="y"
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={0.6}
        onDragEnd={(_, i) => Math.abs(i.offset.y) > 120 && onClose()}
      />
      <div className="mx-viewer-bar" onClick={(e) => e.stopPropagation()}>
        <span>{a.name ?? "Image"}</span>
        {items.length > 1 && <span className="m-mono">{index + 1} / {items.length}</span>}
        <a className="cn-btn" href={resolveApiUrl(a.url)} download={a.name ?? "image"} target="_blank" rel="noreferrer noopener">
          <Px name="download" size={12} /> Save
        </a>
        <button type="button" className="cn-btn" onClick={onClose} aria-label="Close">
          <Px name="close" size={12} />
        </button>
      </div>
    </motion.div>,
    document.querySelector(".mx") ?? document.body,
  );
}

/** GIF search. Empty query shows a starter set. */
export function GifPicker({ initial = "", onPick, onClose }: { initial?: string; onPick: (g: Gif) => void; onClose: () => void }) {
  const [q, setQ] = useState(initial);
  const [res, setRes] = useState<Gif[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);
  useEffect(() => {
    const t = setTimeout(() => {
      setErr(null);
      api("GET /v1/gifs", { query: { q: q.trim(), limit: 24 } })
        .then((r) => setRes(r.results))
        .catch((e) => (setRes([]), setErr((e as Error).message)));
    }, q ? 280 : 0);
    return () => clearTimeout(t);
  }, [q]);
  const pasted = /^https:\/\/\S+\.(gif|webp)(\?\S*)?$/i.test(url.trim());
  return (
    <div className="gifp" role="dialog" aria-label="GIFs" onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), onClose())}>
      <input ref={input} className="m-input" placeholder="Search GIFs" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search GIFs" />
      <div className="gifp-grid">
        {res === null && Array.from({ length: 6 }, (_, i) => <span key={i} className="gifp-skel" />)}
        {res?.map((g, i) => (
          <motion.button
            key={g.id}
            type="button"
            className="gifp-item"
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: Math.min(i, 12) * 0.02 }}
            onClick={() => onPick(g)}
            title={g.title}
          >
            <img src={g.preview} alt={g.title} loading="lazy" />
          </motion.button>
        ))}
        {res?.length === 0 && <p className="gifp-empty">{err ?? "No GIFs for that. Try another word."}</p>}
      </div>
      <form
        className="gifp-url"
        onSubmit={(e) => {
          e.preventDefault();
          if (pasted) onPick({ id: `url:${url}`, url: url.trim(), preview: url.trim(), width: 320, height: 240, title: "GIF" });
        }}
      >
        <input className="m-input" placeholder="Or paste a GIF link" value={url} onChange={(e) => setUrl(e.target.value)} aria-label="GIF link" />
        <button type="submit" className="cn-btn" disabled={!pasted}>
          Send
        </button>
      </form>
    </div>
  );
}

const EMOJI_GRID = ["😀", "😁", "😂", "🤣", "😊", "😍", "😘", "😎", "🤔", "🙃", "😅", "😭", "😤", "🥳", "🤯", "😴", "👍", "👎", "👏", "🙌", "🙏", "💪", "👋", "🫡", "❤️", "🧡", "💛", "💚", "💙", "💜", "🔥", "✨", "🎉", "💯", "👀", "💀", "☕", "🍕", "🚀", "🌙"];

export function EmojiPicker({ onPick }: { onPick: (e: string) => void }) {
  const [q, setQ] = useState("");
  const hits = q.trim() ? EMOJI_CODES.filter(([c]) => c.includes(q.trim().toLowerCase())).map(([, e]) => e) : EMOJI_GRID;
  return (
    <div className="emop" role="dialog" aria-label="Emoji">
      <input className="m-input" placeholder="Find emoji, like fire" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find emoji" autoFocus />
      <div className="emop-grid">
        {[...new Set(hits)].map((e) => (
          <button key={e} type="button" onClick={() => onPick(e)} aria-label={e}>
            {e}
          </button>
        ))}
      </div>
    </div>
  );
}
