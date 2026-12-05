import { describe, expect, it } from "vitest";
import { describePermission, diffStats, diffStrings, parseUnifiedDiff } from "./permission";

describe("describePermission", () => {
  it("edit with a unified diff shows the path and the changed lines", () => {
    const v = describePermission("edit_file", { path: "src/lib/time.ts", diff: "--- a/src/lib/time.ts\n+++ b/src/lib/time.ts\n@@ -1,3 +1,3 @@\n const a = 1;\n-const b = 2;\n+const b = 3;\n" });
    expect(v.title).toBe("Edit a file");
    expect(v.target).toBe("src/lib/time.ts");
    expect(v.diff?.map((l) => l.kind)).toEqual(["hunk", "ctx", "del", "add"]);
    expect(diffStats(v.diff!)).toEqual({ add: 1, del: 1 });
  });
  it("opencode-style edit metadata (permission.request) is understood", () => {
    const v = describePermission("edit", { patterns: ["src/a.ts"], metadata: { filepath: "/w/src/a.ts", diff: "@@ -1 +1 @@\n-x\n+y" }, always: [] });
    expect(v.target).toBe("/w/src/a.ts");
    expect(diffStats(v.diff!)).toEqual({ add: 1, del: 1 });
  });
  it("old/new string edits become a small diff", () => {
    const v = describePermission("edit", { filePath: "a.ts", oldString: "one\ntwo\nthree", newString: "one\n2\nthree" });
    expect(v.diff).toEqual([
      { kind: "ctx", text: "one" },
      { kind: "del", text: "two" },
      { kind: "add", text: "2" },
      { kind: "ctx", text: "three" },
    ]);
  });
  it("commands show the exact command and cwd", () => {
    const v = describePermission("bash", { command: "pnpm vitest run src/lib/time.test.ts", cwd: "/srv/app" });
    expect(v).toMatchObject({ title: "Run a command", targetLabel: "Command", target: "pnpm vitest run src/lib/time.test.ts", cwd: "/srv/app" });
    expect(describePermission("bash", { patterns: ["git status"], metadata: {} }).target).toBe("git status");
  });
  it("messages, fetches, GitHub and unknown tools", () => {
    expect(describePermission("draft_message", { to: "Maya", text: "hi" })).toMatchObject({ title: "Draft a message", target: "Maya", preview: "hi" });
    expect(describePermission("webfetch", { url: "https://example.com" })).toMatchObject({ title: "Fetch a web page", target: "https://example.com" });
    expect(describePermission("open_pr", { repo: "titan717/mercury", branch: "fix", title: "Fix" })).toMatchObject({ title: "Open a pull request", target: "titan717/mercury · fix" });
    expect(describePermission("mystery_tool", null).title).toBe("Use mystery tool");
  });
});

describe("diff helpers", () => {
  it("parseUnifiedDiff drops file headers", () => {
    expect(parseUnifiedDiff("diff --git a b\nindex 1..2\n--- a\n+++ b\n+x").map((l) => l.kind)).toEqual(["add"]);
  });
  it("diffStrings on identical input is only context", () => {
    expect(diffStrings("a", "a").every((l) => l.kind === "ctx")).toBe(true);
  });
});
