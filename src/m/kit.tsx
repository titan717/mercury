import {
  forwardRef,
  useEffect,
  useRef,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { X } from "lucide-react";
import type { User } from "@shared";
import { resolveApiUrl } from "../config";
import { toneFromAccent } from "../lib/onboarding";
import { useToasts } from "../stores/toast";

/* ---------- Buttons ---------- */

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: "primary" | "secondary" | "ghost" | "danger";
  size?: "md" | "lg";
  block?: boolean;
  busy?: boolean;
};

export const Btn = forwardRef<HTMLButtonElement, BtnProps>(function Btn(
  {
    tone = "secondary",
    size = "md",
    block,
    busy,
    className = "",
    children,
    disabled,
    type = "button",
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={`m-btn m-btn-${tone} ${size === "lg" ? "m-btn-lg" : ""} ${block ? "m-btn-block" : ""} ${className}`}
      data-busy={busy || undefined}
      disabled={disabled || busy}
      {...rest}
    >
      {children}
    </button>
  );
});

type IbProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  pressed?: boolean;
};

export const Ib = forwardRef<HTMLButtonElement, IbProps>(function Ib(
  { label, pressed, className = "", children, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={`ib ${className}`}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      {...rest}
    >
      {children}
    </button>
  );
});

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="kbd">{children}</kbd>;
}

export const MOD =
  typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform)
    ? "⌘"
    : "Ctrl";

/* ---------- Avatar ---------- */

const TONES = [
  "#dcd3fb",
  "#d6e4fd",
  "#d3f1e3",
  "#fde2cc",
  "#fbd9e6",
  "#e6e0f8",
  "#d6edf4",
];

/** Tones someone can pick for themselves during setup (stored as user.accent). */
const AV_TONE = { lilac: "#dcd3fb", sky: "#d6e4fd", mint: "#d3f1e3", peach: "#fde2cc", rose: "#fbd9e6" } as const;

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function initials(name: string) {
  const parts = name.replace(/^[@#]/, "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function Avatar({
  user,
  name,
  url,
  size = 32,
  online,
  square,
}: {
  user?: (Pick<User, "id" | "display_name" | "username" | "avatar_url"> & { accent?: string | null; official?: boolean }) | null;
  name?: string;
  url?: string | null;
  size?: number;
  online?: boolean;
  square?: boolean;
}) {
  const picked = toneFromAccent(user?.accent);
  const label = name ?? user?.display_name ?? user?.username ?? "?";
  // The official account always wears the Mercury mark, even before its photo is set.
  const src = resolveApiUrl(url ?? user?.avatar_url ?? (user?.official ? `${location.origin}/brand/logo-mark.png` : null));
  const seed = user?.id ?? label;
  return (
    <span
      className="av"
      data-shape={square ? "square" : undefined}
      style={{
        width: size,
        height: size,
        fontSize: Math.max(10, Math.round(size * 0.38)),
        ["--av" as string]: picked ? AV_TONE[picked] : TONES[hash(seed) % TONES.length],
      }}
      aria-hidden
    >
      {src ? (
        <img src={src} alt="" loading="lazy" />
      ) : size < 22 ? (
        initials(label).slice(0, 1)
      ) : (
        initials(label)
      )}
      {online && <i className="m-presence" />}
    </span>
  );
}

/* ---------- Dialog ---------- */

export function Dialog({
  title,
  onClose,
  children,
  foot,
  width,
  labelledBy,
  bare,
}: {
  title?: string;
  onClose: () => void;
  children: ReactNode;
  foot?: ReactNode;
  width?: number;
  labelledBy?: string;
  bare?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
      if (e.key === "Tab" && ref.current) {
        const f = ref.current.querySelectorAll<HTMLElement>(
          "button,input,textarea,a[href],[tabindex='0']",
        );
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey, true);
    requestAnimationFrame(() => {
      const auto = ref.current?.querySelector<HTMLElement>(
        "[data-autofocus], input, textarea",
      );
      auto?.focus();
    });
    return () => {
      document.removeEventListener("keydown", onKey, true);
      prev?.focus?.();
    };
  }, [onClose]);
  return (
    <div
      className="mx-layer"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={ref}
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-label={labelledBy ? undefined : title}
        aria-labelledby={labelledBy}
        style={width ? { width: `min(${width}px, 100%)` } : undefined}
      >
        {!bare && title && (
          <div className="dialog-head">
            <h2>{title}</h2>
            <Ib label="Close" onClick={onClose}>
              <X />
            </Ib>
          </div>
        )}
        {bare ? children : <div className="dialog-body">{children}</div>}
        {foot && <div className="dialog-foot">{foot}</div>}
      </div>
    </div>
  );
}

/* ---------- Misc ---------- */

export function Empty({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="m-empty">
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action && <div style={{ marginTop: 6 }}>{action}</div>}
    </div>
  );
}

export function SkeletonRows({ n = 6 }: { n?: number }) {
  return (
    <div aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="m-row" style={{ pointerEvents: "none" }}>
          <span className="av" style={{ width: 36, height: 36 }} />
          <div className="row-main" style={{ display: "grid", gap: 8 }}>
            <span
              className="skel"
              style={{ width: `${40 + ((i * 17) % 35)}%` }}
            />
            <span
              className="skel"
              style={{ width: `${55 + ((i * 23) % 30)}%`, opacity: 0.6 }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function Toggle({
  on,
  onChange,
  label,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      className="m-toggle"
      onClick={() => onChange(!on)}
    />
  );
}

export function Toasts() {
  const items = useToasts((s) => s.toasts);
  return (
    <div className="mx-toasts" role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className="mx-toast" data-kind={t.kind}>
          <i />
          {t.text}
          {t.action && (
            <button
              type="button"
              className="mx-toast-act"
              onClick={() => {
                t.action!.onClick();
                useToasts.getState().dismiss(t.id);
              }}
            >
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

/* ---------- Time ---------- */

const pad = (n: number) => String(n).padStart(2, "0");

export function clock(iso: string) {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function shortWhen(iso: string | null | undefined, now = Date.now()) {
  if (!iso) return "";
  const d = new Date(iso);
  const diff = now - d.getTime();
  if (diff < 60_000) return "now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m`;
  const today = new Date(now);
  if (d.toDateString() === today.toDateString()) return clock(iso);
  const y = new Date(now - 86_400_000);
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  if (diff < 6 * 86_400_000)
    return d.toLocaleDateString(undefined, { weekday: "short" });
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function dayLabel(iso: string, now = Date.now()) {
  const d = new Date(iso);
  const today = new Date(now);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === new Date(now - 86_400_000).toDateString())
    return "Yesterday";
  return d.toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: d.getFullYear() === today.getFullYear() ? undefined : "numeric",
  });
}

export function useTitle(t: string) {
  useEffect(() => {
    document.title = t ? `${t} · Mercury` : "Mercury";
  }, [t]);
}

/** Mercury mark: three orbits around a core. No face, no mascot. */
export function Mark({ size = 20 }: { size?: number }) {
  // One violet voxel seen from above: the same mark as the landing page.
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="mark">
      <path d="M16 3 28 10 16 17 4 10Z" fill="#A99BFA" />
      <path d="M4 10 16 17V30L4 23Z" fill="#6A4CF0" />
      <path d="M28 10 16 17V30L28 23Z" fill="#4A35B0" />
    </svg>
  );
}
