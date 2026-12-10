import { describe, expect, it } from "vitest";
import { detectPlatform, formatSize, parseSums, pickNative, toNative, type GhRelease } from "./releases";

const rel = (tag: string, at: string, extra: Partial<GhRelease> = {}): GhRelease => ({
  tag_name: tag,
  name: tag,
  draft: false,
  prerelease: false,
  published_at: at,
  html_url: `https://github.com/x/releases/tag/${tag}`,
  assets: [],
  ...extra,
});

describe("download releases", () => {
  it("picks the newest native release and ignores desktop and drafts", () => {
    const r = pickNative([
      rel("v2026.12.5", "2026-12-06"),
      rel("native-v0.6.0", "2026-12-10"),
      rel("native-v0.7.0", "2026-12-20", { draft: true }),
      rel("native-v0.5.0", "2026-12-01"),
    ]);
    expect(r?.tag_name).toBe("native-v0.6.0");
    expect(pickNative([rel("v1", "2026-01-01")])).toBeNull();
  });

  it("maps assets to platforms with checksums", () => {
    const hex = "a".repeat(64);
    const n = toNative(
      rel("native-v1.0.0", "2026-12-22", {
        assets: [
          { name: "Mercury-1.0.0-macos.dmg", size: 10, browser_download_url: "u1", digest: `sha256:${"b".repeat(64)}` },
          { name: "Mercury-1.0.0-android.apk", size: 20, browser_download_url: "u2" },
          { name: "Mercury-1.0.0-android.aab", size: 30, browser_download_url: "u3" },
          { name: "SHA256SUMS.txt", size: 1, browser_download_url: "u4" },
        ],
      }),
      parseSums(`${hex}  Mercury-1.0.0-android.apk\n`),
    );
    expect(n.version).toBe("1.0.0");
    expect(n.downloads.map((d) => d.name)).toEqual(["Mercury-1.0.0-android.apk", "Mercury-1.0.0-android.aab", "Mercury-1.0.0-macos.dmg"]);
    expect(n.downloads[0].sha256).toBe(hex);
    expect(n.downloads[2].sha256).toBe("b".repeat(64));
    expect(n.downloads[1].sha256).toBeNull();
    expect(n.checksumsUrl).toBe("u4");
  });

  it("detects platforms from the user agent", () => {
    expect(detectPlatform("Mozilla/5.0 (Linux; Android 15; Pixel 9)")).toBe("android");
    expect(detectPlatform("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)")).toBe("ios");
    expect(detectPlatform("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)", 5)).toBe("ios");
    expect(detectPlatform("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)")).toBe("macos");
    expect(detectPlatform("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe("windows");
    expect(detectPlatform("Mozilla/5.0 (X11; Linux x86_64)")).toBeNull();
  });

  it("formats sizes", () => {
    expect(formatSize(52_428_800)).toBe("50.0 MB");
    expect(formatSize(2048)).toBe("2 KB");
  });
});
