import { describe, expect, it } from "vitest";
import { buildFlatNav, buildNavModel } from "@/lib/home/nav-model";

describe("buildNavModel", () => {
  it("keeps 12 dropdown items (flash first, restart-map, cycle-forecast and landmark after future-map) and no top-level atlas while unpublished (G46 §11.3)", () => {
    const nav = buildNavModel(false);
    expect(nav.articlesGroup.map((i) => i.key)).toEqual([
      "flash",
      "dailyIntel",
      "signal",
      "deepDive",
      "mkt12Morning",
      "mkt12Weekend",
      "eventRiskRadar",
      "weeklyBrief",
      "futureMap",
      "restartMap",
      "cycleForecast",
      "landmark",
    ]);
    expect(nav.articlesGroup.find((i) => i.key === "futureMap")?.href).toBe(
      "/articles/series/future-map",
    );
    // 2026-09-21 田平氏 GO (案 1): 速報はナビ先頭 (トップ帯と対) — series page へ
    expect(nav.articlesGroup[0].href).toBe("/articles/series/flash");
    expect(nav.topLevel.map((i) => i.key)).toEqual(["sessionTerminal", "about"]);
  });

  it("promotes atlas to top level and drops future-map in the same derivation when published", () => {
    const nav = buildNavModel(true);
    expect(nav.articlesGroup).toHaveLength(11);
    expect(nav.articlesGroup.some((i) => i.key === "futureMap")).toBe(false);
    // Phase 3 (2026-08-14): sessionTerminal (= Intelligence Terminal) が先頭
    expect(nav.topLevel.map((i) => i.key)).toEqual([
      "sessionTerminal",
      "futureAtlas",
      "about",
    ]);
    expect(nav.topLevel[0].href).toBe("/sessions/archive");
    expect(nav.topLevel[1].href).toBe("/future-atlas");
  });

  it("points the weekly brief at the article-lane series page (2026-09-19)", () => {
    for (const surfacePublished of [false, true]) {
      const nav = buildNavModel(surfacePublished);
      expect(nav.articlesGroup.find((i) => i.key === "weeklyBrief")?.href).toBe(
        "/articles/series/weekly-brief",
      );
    }
  });
});

describe("buildFlatNav", () => {
  it("places 動画 between Deep Dive and 朝の12指標 (2026-11-14 田平氏指示)", () => {
    for (const surfacePublished of [false, true]) {
      const keys = buildFlatNav(surfacePublished).map((i) => i.key);
      const at = keys.indexOf("videos");
      expect(keys.slice(at - 1, at + 3)).toEqual(["deepDive", "videos", "features", "mkt12Morning"]);
      expect(keys.filter((k) => k === "videos")).toHaveLength(1);
      expect(keys.slice(-2)).toEqual(["landmark", "about"]);
    }
    expect(buildFlatNav(false).find((i) => i.key === "videos")?.href).toBe("/videos");
  });
});

describe("buildFlatNav 特集", () => {
  it("places 特集 right after 動画, once, pointing at /features (2026-12-01 田平氏 GO)", () => {
    for (const surfacePublished of [false, true]) {
      const keys = buildFlatNav(surfacePublished).map((i) => i.key);
      expect(keys.indexOf("features")).toBe(keys.indexOf("videos") + 1);
      expect(keys.filter((k) => k === "features")).toHaveLength(1);
    }
    expect(buildFlatNav(true).find((i) => i.key === "features")?.href).toBe("/features");
  });
});
