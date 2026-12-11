import { describe, expect, it } from "vitest";
import { APP_TOOLS, slugHandle } from "./appTools";
import { TOOLKIT, modeOf, toolkitRequest } from "./toolkit";

describe("agent toolkit", () => {
  it("lists every app tool in the registry", () => {
    const names = new Set(TOOLKIT.map((t) => t.name));
    for (const t of APP_TOOLS) expect(names.has(t.name), t.name).toBe(true);
  });

  it("marks every changing app tool as a write", () => {
    for (const t of APP_TOOLS.filter((x) => x.writes)) expect(TOOLKIT.find((k) => k.name === t.name)?.permission).toBe("write");
  });

  it("never lets a write run silently from settings", () => {
    expect(modeOf("create_dock", { create_dock: "on" })).toBe("ask");
    expect(modeOf("list_docks", {})).toBe("on");
    expect(modeOf("web_search", { web_search: "off" })).toBe("off");
  });

  it("builds the request: off tools dropped, ask tools confirmed, web follows the switch", () => {
    const r = toolkitRequest({ list_docks: "off", search_people: "ask", deep_research: "ask" }, true);
    expect(r.client_tools.find((t) => t.name === "list_docks")).toBeUndefined();
    expect(r.client_tools.find((t) => t.name === "search_people")?.writes).toBe(true);
    expect(r.disabled_tools).toContain("list_docks");
    expect(r.confirm_tools).toEqual(["deep_research"]);
    expect(r.web).toBe(true);
    expect(toolkitRequest({}, false).web).toBe(false);
    expect(toolkitRequest({ web_search: "off", web_fetch: "off", deep_research: "off" }, true).web).toBe(false);
  });

  it("makes safe Dock handles", () => {
    expect(slugHandle("Weekend Plans!")).toBe("weekend-plans");
    expect(slugHandle("ÉtÉ 2027")).toBe("ete-2027");
    expect(slugHandle("!!!")).toBe("dock");
  });
});
