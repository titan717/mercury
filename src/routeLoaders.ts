/**
 * Every screen is its own chunk. The loaders live here so navigation can warm a chunk on intent
 * (pointer over a nav item, keyboard focus, idle time) before the click lands.
 */
export const loaders = {
  home: () => import("./m/Home"),
  chats: () => import("./m/Chats"),
  activity: () => import("./m/Activity"),
  docks: () => import("./m/Docks"),
  agents: () => import("./m/Agents"),
  settings: () => import("./m/Settings"),
  person: () => import("./m/Person"),
  changelog: () => import("./m/Changelog"),
  auth: () => import("./m/Auth"),
  onboarding: () => import("./m/Onboarding"),
  connect: () => import("./m/device/Connect"),
  legal: () => import("./m/Legal"),
  download: () => import("./m/Download"),
};

type Key = keyof typeof loaders;
const warmed = new Set<Key>();

export function prefetch(key: Key) {
  if (warmed.has(key)) return;
  warmed.add(key);
  loaders[key]().catch(() => warmed.delete(key));
}

const BY_PATH: [RegExp, Key][] = [
  [/^\/home/, "home"],
  [/^\/chats/, "chats"],
  [/^\/(activity|calls)/, "activity"],
  [/^\/docks/, "docks"],
  [/^\/ai/, "agents"],
  [/^\/settings/, "settings"],
  [/^\/u\//, "person"],
  [/^\/changelog/, "changelog"],
  [/^\/(legal|terms|privacy)/, "legal"],
  [/^\/download/, "download"],
];

/** Warm the chunk for a path, e.g. from onPointerEnter on a link. */
export function prefetchPath(path: string) {
  const hit = BY_PATH.find(([re]) => re.test(path));
  if (hit) prefetch(hit[1]);
}

/** After sign-in, quietly warm the screens people open first. */
export function prefetchLikely() {
  const run = () => (["home", "chats", "activity", "settings"] as Key[]).forEach(prefetch);
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
  if (w.requestIdleCallback) w.requestIdleCallback(run, { timeout: 2500 });
  else setTimeout(run, 1200);
}
