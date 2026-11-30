import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { resolveNavMode, TABS } from "./nav";
import { routeKey } from "../Shell";

describe("nav layout", () => {
  it("auto picks bottom bar, rail and sidebar by width", () => {
    expect(resolveNavMode("auto", 375)).toBe("bottom");
    expect(resolveNavMode("auto", 899)).toBe("bottom");
    expect(resolveNavMode("auto", 900)).toBe("rail");
    expect(resolveNavMode("auto", 1279)).toBe("rail");
    expect(resolveNavMode("auto", 1280)).toBe("sidebar");
  });
  it("honors a forced layout", () => {
    expect(resolveNavMode("bottom", 1600)).toBe("bottom");
    expect(resolveNavMode("rail", 375)).toBe("rail");
    expect(resolveNavMode("rail", 1600)).toBe("rail");
  });
  it("has exactly the five primary tabs", () => {
    expect(TABS.map((t) => t.label)).toEqual(["Home", "Messages", "Docks", "Moments", "Profile"]);
  });
  it("Messages stays lit on calls; Profile on settings", () => {
    expect(TABS.find((t) => t.match.test("/calls"))?.label).toBe("Messages");
    expect(TABS.find((t) => t.match.test("/settings/appearance"))?.label).toBe("Profile");
  });
});

describe("route transition keys", () => {
  it("animates between sections, not between chats on desktop", () => {
    expect(routeKey("/chats/a", false)).toBe(routeKey("/chats/b", false));
    expect(routeKey("/chats", false)).toBe("chats");
    expect(routeKey("/home", false)).not.toBe(routeKey("/chats", false));
  });
  it("slides list -> thread on phones", () => {
    expect(routeKey("/chats", true)).toBe("chats");
    expect(routeKey("/chats/a", true)).toBe("chats/thread");
    expect(routeKey("/chats/a", true)).toBe(routeKey("/chats/b", true));
  });
});

describe("icon rules", () => {
  it("no lucide Sparkle/Sparkles anywhere in src", () => {
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const f of readdirSync(dir)) {
        const p = join(dir, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(tsx?|css)$/.test(f) && !p.endsWith("nav.test.ts") && /\bSparkles?\b/.test(readFileSync(p, "utf8"))) hits.push(p);
      }
    };
    walk(join(__dirname, "../.."));
    expect(hits).toEqual([]);
  });
});
