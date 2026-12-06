import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { applySlash, expandShortcodes, mentionsMe, RichMessage } from "./rich";
import { unseenFlags, CHANGELOG_ENTRIES } from "../../lib/changelogData";

const html = (text: string) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <RichMessage text={text} users={[]} me="ava" />
    </MemoryRouter>,
  );

describe("chat rich text", () => {
  it("finds mentions of me, @everyone and @here only on word boundaries", () => {
    expect(mentionsMe("hey @ava", "ava")).toBe(true);
    expect(mentionsMe("hey @Ava!", "ava")).toBe(true);
    expect(mentionsMe("@everyone ship it", "ava")).toBe(true);
    expect(mentionsMe("hey @avalon", "ava")).toBe(false);
    expect(mentionsMe("mail ava@x.com", "ava")).toBe(false);
  });

  it("runs slash commands", () => {
    expect(applySlash("/spoiler the end")).toBe("||the end||");
    expect(applySlash("/me waves")).toBe("_waves_");
    expect(applySlash("/code a()")).toBe("```\na()\n```");
    expect(applySlash("/nope hi")).toBeNull();
    expect(applySlash("not a command")).toBeNull();
    expect(html(applySlash("/shrug")!)).toContain("¯\\_(ツ)_/¯");
  });

  it("expands :emoji: codes and leaves unknown ones", () => {
    expect(expandShortcodes("ship :rocket: :nope:")).toBe("ship 🚀 :nope:");
  });

  it("renders markdown, spoilers, code and links without raw HTML", () => {
    const out = html("**bold** *it* `x<y` ||secret|| https://example.com <b>no</b>");
    expect(out).toContain("<strong>bold</strong>");
    expect(out).toContain("<em>it</em>");
    expect(out).toContain("x&lt;y");
    expect(out).toContain("rt-spoiler");
    expect(out).toContain('href="https://example.com"');
    expect(out).not.toContain("<b>no</b>");
  });
});

describe("changelog", () => {
  it("has no dates and a v0.6 entry first", () => {
    expect(CHANGELOG_ENTRIES[0].version).toBe("0.6");
    expect(JSON.stringify(CHANGELOG_ENTRIES)).not.toMatch(/"date"/);
  });
  it("marks entries newer than the last one opened", () => {
    const e = CHANGELOG_ENTRIES;
    expect(unseenFlags(e, e[1].id).map((x) => x.unseen).slice(0, 3)).toEqual([true, false, false]);
    expect(unseenFlags(e, null).every((x) => x.unseen)).toBe(true);
    expect(unseenFlags(e, e[0].id).some((x) => x.unseen)).toBe(false);
  });
});

import { plainPreview } from "../../stores/chat";
describe("list previews", () => {
  it("drop markdown and keep spoilers hidden", () => {
    expect(plainPreview("Testing ||secret|| and `code` **b** _it_\n> q")).toBe("Testing ▒▒▒ and code b it q");
  });
});
