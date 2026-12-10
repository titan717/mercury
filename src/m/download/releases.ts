/* Reads the newest native release (tag `native-v*`) from GitHub and sorts its assets by platform. */

export type Platform = "android" | "ios" | "windows" | "macos";

export interface GhAsset {
  name: string;
  size: number;
  browser_download_url: string;
  digest?: string | null;
}

export interface GhRelease {
  tag_name: string;
  name: string | null;
  draft: boolean;
  prerelease: boolean;
  published_at: string | null;
  html_url: string;
  assets: GhAsset[];
}

export interface Download {
  platform: Platform;
  label: string;
  kind: string;
  name: string;
  url: string;
  size: number;
  sha256: string | null;
  primary: boolean;
}

export interface NativeRelease {
  version: string;
  tag: string;
  publishedAt: string | null;
  url: string;
  downloads: Download[];
  checksumsUrl: string | null;
}

export const REPO = "titan717/mercury";

export const PLATFORM_LABEL: Record<Platform, string> = {
  android: "Android",
  ios: "iPhone and iPad",
  windows: "Windows",
  macos: "macOS",
};

const RULES: { platform: Platform; test: RegExp; kind: string; primary: boolean }[] = [
  { platform: "android", test: /-android\.apk$/i, kind: "APK", primary: true },
  { platform: "android", test: /-android\.aab$/i, kind: "App bundle (AAB)", primary: false },
  { platform: "windows", test: /-windows-x64-setup\.exe$/i, kind: "Installer", primary: true },
  { platform: "windows", test: /-windows-x64\.zip$/i, kind: "Portable zip", primary: false },
  { platform: "macos", test: /-macos\.dmg$/i, kind: "DMG", primary: true },
  { platform: "ios", test: /-ios\.ipa$/i, kind: "IPA", primary: true },
  { platform: "ios", test: /-ios-unsigned\.ipa$/i, kind: "Unsigned IPA (developers)", primary: false },
];

/** Newest non-draft `native-v*` release. */
export function pickNative(releases: GhRelease[]): GhRelease | null {
  const list = releases.filter((r) => !r.draft && r.tag_name.startsWith("native-v"));
  list.sort((a, b) => (b.published_at ?? "").localeCompare(a.published_at ?? ""));
  return list[0] ?? null;
}

/** Parses `sha256sum` output: "<hex>  <name>". */
export function parseSums(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const m = /^([a-f0-9]{64})\s+\*?(.+)$/i.exec(line.trim());
    if (m) out[m[2].trim()] = m[1].toLowerCase();
  }
  return out;
}

export function toNative(r: GhRelease, sums: Record<string, string> = {}): NativeRelease {
  const downloads: Download[] = [];
  for (const a of r.assets) {
    const rule = RULES.find((x) => x.test.test(a.name));
    if (!rule) continue;
    const digest = a.digest?.startsWith("sha256:") ? a.digest.slice(7) : null;
    downloads.push({
      platform: rule.platform,
      label: PLATFORM_LABEL[rule.platform],
      kind: rule.kind,
      name: a.name,
      url: a.browser_download_url,
      size: a.size,
      sha256: sums[a.name] ?? digest,
      primary: rule.primary,
    });
  }
  const order: Platform[] = ["android", "ios", "windows", "macos"];
  downloads.sort((a, b) => order.indexOf(a.platform) - order.indexOf(b.platform) || Number(b.primary) - Number(a.primary));
  const sumsAsset = r.assets.find((a) => a.name === "SHA256SUMS.txt");
  return {
    version: r.tag_name.replace(/^native-v/, ""),
    tag: r.tag_name,
    publishedAt: r.published_at,
    url: r.html_url,
    downloads,
    checksumsUrl: sumsAsset?.browser_download_url ?? null,
  };
}

/** Best guess at the visitor's platform; null for Linux and unknown. */
export function detectPlatform(ua: string, touchPoints = 0): Platform | null {
  if (/android/i.test(ua)) return "android";
  if (/iphone|ipad|ipod/i.test(ua)) return "ios";
  // iPadOS reports itself as a Mac; touch gives it away.
  if (/macintosh|mac os x/i.test(ua)) return touchPoints > 1 ? "ios" : "macos";
  if (/windows/i.test(ua)) return "windows";
  return null;
}

export function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

export async function loadNativeRelease(signal?: AbortSignal): Promise<NativeRelease | null> {
  const res = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=30`, {
    headers: { accept: "application/vnd.github+json" },
    signal,
  });
  if (!res.ok) throw new Error(res.status === 403 ? "GitHub is rate limiting this page. Try again in a minute." : `GitHub returned ${res.status}.`);
  const rel = pickNative((await res.json()) as GhRelease[]);
  if (!rel) return null;
  let sums: Record<string, string> = {};
  const needSums = rel.assets.some((a) => !a.digest);
  const sumsAsset = rel.assets.find((a) => a.name === "SHA256SUMS.txt");
  if (needSums && sumsAsset) {
    try {
      const t = await fetch(sumsAsset.browser_download_url, { signal });
      if (t.ok) sums = parseSums(await t.text());
    } catch {
      // Asset downloads may not allow cross-origin reads; the file link is still shown.
    }
  }
  return toNative(rel, sums);
}
