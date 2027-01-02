import { describe, expect, it } from "vitest";

import type { ArticleMeta } from "@/lib/articles/article-model";
import { REGION_MODULES } from "@/lib/home/gradient-ledger";
import {
  LAGGING_ARTICLE_MODULES,
  laggingModuleLatest,
  orderLaggingModules,
  type LaggingLatestSlots,
} from "@/lib/home/lagging-order";

const mk = (
  articleId: string,
  family: ArticleMeta["family"],
  publishedAtJst: string,
): ArticleMeta => ({
  articleId,
  family,
  titleJa: articleId,
  publishedAtJst,
  publishedLabel: publishedAtJst.slice(5, 16),
  lanes: [],
  href: `/articles/${articleId}`,
});

// 2026-08-23 (土) の本番実測に倣う: 地図 10:37 > 週末12指標 09:38 > Brief 07:55 > Deep Dive 08-15
const saturday: LaggingLatestSlots = {
  deepDives: [
    mk("dd-0815", "deep-dive", "2026-08-15T13:59:00+09:00"),
    mk("dd-0814", "deep-dive", "2026-08-14T21:00:00+09:00"),
  ],
  atlasLatest: mk("fm-0822", "future-map", "2026-08-22T10:37:00+09:00"),
  mkt12WeekendLatest: mk("we-0822", "mkt12-weekend", "2026-08-22T09:38:00+09:00"),
  weeklyBriefLatest: mk("wb-0822", "weekly-brief", "2026-08-22T07:55:00+09:00"),
  // 月 1 回の号は、公開から日が経つと記事の枠の下へ沈む (2026-10-29 田平氏 GO・C 案)
  restartMapLatest: mk("rm-0801", "restart-map", "2026-08-01T20:42:00+09:00"),
};

describe("lagging-order (2026-08-23 田平氏 GO A: 記事の枠は新着順・末尾の枠は固定)", () => {
  it("names exactly the five article modules of the lagging ledger", () => {
    expect([...LAGGING_ARTICLE_MODULES]).toEqual([
      "deep-dive",
      "atlas-entry",
      "mkt12-weekend",
      "weekly-brief",
      "restart-map",
    ]);
    for (const module of LAGGING_ARTICLE_MODULES) {
      expect(REGION_MODULES.lagging).toContain(module);
    }
  });

  it("resolves each module to its latest article (deep-dive = featured head)", () => {
    expect(laggingModuleLatest(saturday, "deep-dive")?.articleId).toBe("dd-0815");
    expect(laggingModuleLatest(saturday, "atlas-entry")?.articleId).toBe("fm-0822");
    expect(laggingModuleLatest(saturday, "mkt12-weekend")?.articleId).toBe("we-0822");
    expect(laggingModuleLatest(saturday, "weekly-brief")?.articleId).toBe("wb-0822");
    expect(laggingModuleLatest(saturday, "restart-map")?.articleId).toBe("rm-0801");
    expect(laggingModuleLatest({ ...saturday, deepDives: [] }, "deep-dive")).toBeNull();
  });

  // 2026-10-26: 末尾の固定枠に event-risk-mobile (スマホ専用) が最新記事の直前で加わる
  // 2026-10-31: video (最新の動画) は公開日時が無いと記事の枠の直後 (日時ありは下のテスト)
  it("orders the article modules newest-first and keeps the ledger tail fixed", () => {
    expect(orderLaggingModules(saturday)).toEqual([
      "atlas-entry",
      "mkt12-weekend",
      "weekly-brief",
      "deep-dive",
      "restart-map",
      "video",
      "event-risk-mobile",
      "feature-shelf",
      "latest-articles",
      "mkt12-tiles-mobile",
      "lane-values-mobile",
      "turning-point-reserved",
    ]);
  });

  it("always returns a permutation of the lagging ledger", () => {
    const ordered = orderLaggingModules(saturday);
    expect(ordered).toHaveLength(REGION_MODULES.lagging.length);
    expect([...ordered].sort()).toEqual([...REGION_MODULES.lagging].sort());
  });

  it("pushes modules without an article to the end of the article block, in ledger order", () => {
    const sparse: LaggingLatestSlots = {
      ...saturday,
      atlasLatest: null,
      weeklyBriefLatest: null,
    };
    expect(orderLaggingModules(sparse)).toEqual([
      "mkt12-weekend",
      "deep-dive",
      "restart-map",
      "atlas-entry",
      "weekly-brief",
      "video",
      "event-risk-mobile",
      "feature-shelf",
      "latest-articles",
      "mkt12-tiles-mobile",
      "lane-values-mobile",
      "turning-point-reserved",
    ]);
  });

  it("falls back to ledger order on equal timestamps", () => {
    const same = "2026-08-22T09:00:00+09:00";
    const tied: LaggingLatestSlots = {
      deepDives: [mk("dd", "deep-dive", same)],
      atlasLatest: mk("fm", "future-map", same),
      mkt12WeekendLatest: mk("we", "mkt12-weekend", same),
      weeklyBriefLatest: mk("wb", "weekly-brief", same),
      restartMapLatest: mk("rm", "restart-map", same),
    };
    expect(orderLaggingModules(tied)).toEqual([...REGION_MODULES.lagging]);
  });

  it("matches the ledger when every module is empty", () => {
    const empty: LaggingLatestSlots = {
      deepDives: [],
      atlasLatest: null,
      mkt12WeekendLatest: null,
      weeklyBriefLatest: null,
      restartMapLatest: null,
    };
    expect(orderLaggingModules(empty)).toEqual([...REGION_MODULES.lagging]);
  });

  it("puts a fresh restart-map issue at the top on its publication day", () => {
    const fresh = {
      ...saturday,
      restartMapLatest: mk("rm-0822", "restart-map", "2026-08-22T20:42:00+09:00"),
    };
    expect(orderLaggingModules(fresh)[0]).toBe("restart-map");
  });

  // 2026-10-31 田平氏 GO: 動画の枠も記事の枠と同じく新着順に混ぜる (固定の枠をやめる)
  it("puts a freshly posted video at the top, by its YouTube publication time", () => {
    const ordered = orderLaggingModules(saturday, {
      videoPublishedAtJst: "2026-08-22T12:24:07+09:00",
    });
    expect(ordered.slice(0, 3)).toEqual(["video", "atlas-entry", "mkt12-weekend"]);
    expect(ordered.slice(-6)).toEqual([
      "event-risk-mobile",
      "feature-shelf",
      "latest-articles",
      "mkt12-tiles-mobile",
      "lane-values-mobile",
      "turning-point-reserved",
    ]);
  });

  it("sinks an older video below newer article modules", () => {
    expect(
      orderLaggingModules(saturday, { videoPublishedAtJst: "2026-08-20T12:00:00+09:00" }),
    ).toEqual([
      "atlas-entry",
      "mkt12-weekend",
      "weekly-brief",
      "video",
      "deep-dive",
      "restart-map",
      "event-risk-mobile",
      "feature-shelf",
      "latest-articles",
      "mkt12-tiles-mobile",
      "lane-values-mobile",
      "turning-point-reserved",
    ]);
  });

  it("does not mutate the ledger", () => {
    const before = [...REGION_MODULES.lagging];
    orderLaggingModules(saturday);
    expect(REGION_MODULES.lagging).toEqual(before);
  });
});
