import { useEffect, useState } from "react";
import { Home, MessageCircle, Anchor, Orbit, UserRound, NotebookPen, ListChecks, Vault, type LucideIcon } from "lucide-react";
import { useSettings } from "../../stores/settings";

export interface NavTab {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Path prefixes that light this tab up. */
  match: RegExp;
  coach?: string;
  mcoach?: string;
}

/** The five primary destinations (bottom bar, rail and sidebar share them). */
export const TABS: NavTab[] = [
  { to: "/home", label: "Home", icon: Home, match: /^\/home/ },
  { to: "/chats", label: "Messages", icon: MessageCircle, match: /^\/(chats|calls)(\/|$)/, coach: "nav-messages" },
  { to: "/docks", label: "Docks", icon: Anchor, match: /^\/docks/, coach: "nav-docks", mcoach: "m-docks" },
  { to: "/moments", label: "Moments", icon: Orbit, match: /^\/moments/ },
  { to: "/profile", label: "Profile", icon: UserRound, match: /^\/(profile|settings|share|tasks|notes|vault|notifications)/, mcoach: "m-profile" },
];

/** Notes, Tasks and Vault live under "Workspace" on Home, in the sidebar and in the profile menu. */
export const WORKSPACE = [
  { to: "/notes", label: "Notes", icon: NotebookPen, sub: "Notes next to your tasks", coach: "ws-notes" },
  { to: "/tasks", label: "Tasks", icon: ListChecks, sub: "Due today and coming up", coach: "ws-tasks" },
  { to: "/vault", label: "Vault", icon: Vault, sub: "Your files, 5 GB free", coach: "ws-drive" },
] as const;

export type NavMode = "bottom" | "rail" | "sidebar";

/** Resolve the nav chrome from settings.navLayout and the viewport (<900 bottom, 900-1279 rail, >=1280 sidebar). */
export function resolveNavMode(layout: "auto" | "bottom" | "rail", width: number): NavMode {
  if (layout === "bottom") return "bottom";
  if (layout === "rail") return "rail";
  if (width < 900) return "bottom";
  if (width < 1280) return "rail";
  return "sidebar";
}

const mq = (q: string) => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia(q) : null);

/** Viewport width bucketed at the two nav breakpoints (matchMedia, so resizes inside a bucket don't re-render). */
function useWidthBucket(): number {
  const read = () => (mq("(max-width: 899px)")?.matches ? 375 : mq("(min-width: 1280px)")?.matches ? 1280 : 1024);
  const [w, setW] = useState(read);
  useEffect(() => {
    const lists = [mq("(max-width: 899px)"), mq("(min-width: 1280px)")];
    const on = () => setW(read());
    lists.forEach((l) => l?.addEventListener?.("change", on));
    return () => lists.forEach((l) => l?.removeEventListener?.("change", on));
  }, []);
  return w;
}

export function useNavMode(): { mode: NavMode; narrow: boolean } {
  const layout = useSettings((s) => s.navLayout) ?? "auto";
  const w = useWidthBucket();
  return { mode: resolveNavMode(layout, w), narrow: w < 900 };
}
