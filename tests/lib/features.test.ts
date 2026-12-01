import { describe, expect, it } from "vitest";

import {
  FEATURES,
  PROPHECY_2027,
  activePromoFeature,
  buildFeatureIndex,
  featureHref,
  formatMonthDayJa,
  getFeature,
  isFeaturePromoActive,
} from "@/lib/features/features";

const article = (titleJa: string, href: string, publishedAtJst: string) => ({
  titleJa,
  href,
  publishedAtJst,
});

describe("特集「2027年の予言」の 20 回", () => {
  it("題の番号で記事を拾い、ラベルを外した見出しを出す (全角・半角の ＃ の両方)", () => {
    const index = buildFeatureIndex(PROPHECY_2027, [
      article(
        "🔬 Deep Dive｜特集「2027年の予言＃1」日銀、国債の買い入れを再び増やす年に",
        "/articles/deep-dive-20261201-5672f88f",
        "2026-12-01T06:29:48+09:00",
      ),
      article(
        "🔬 Deep Dive｜特集「2027年の予言#2」次の見出し",
        "/articles/deep-dive-20261202-aaaa",
        "2026-12-02T06:20:00+09:00",
      ),
      article("Signal｜関係のない記事", "/articles/signal-x", "2026-12-01T08:00:00+09:00"),
    ]);
    expect(index.episodes).toHaveLength(20);
    expect(index.episodes[0]).toEqual({
      n: 1,
      plannedDateJst: "2026-12-01",
      article: {
        href: "/articles/deep-dive-20261201-5672f88f",
        headline: "日銀、国債の買い入れを再び増やす年に",
        publishedAtJst: "2026-12-01T06:29:48+09:00",
      },
    });
    expect(index.episodes[1]?.article?.headline).toBe("次の見出し");
    expect(index.episodes[2]).toEqual({ n: 3, plannedDateJst: "2026-12-03", article: null });
    expect(index.episodes[19]?.plannedDateJst).toBe("2026-12-20");
    expect(index.publishedCount).toBe(2);
    expect(index.latestPublishedN).toBe(2);
    expect(index.summary).toBeNull();
  });

  it("同じ番号が 2 本あれば先に公開された方・範囲外の番号は捨てる", () => {
    const index = buildFeatureIndex(PROPHECY_2027, [
      article("特集「2027年の予言＃3」後の版", "/articles/b", "2026-12-03T09:00:00+09:00"),
      article("特集「2027年の予言＃3」先の版", "/articles/a", "2026-12-03T06:20:00+09:00"),
      article("特集「2027年の予言＃21」範囲外", "/articles/c", "2026-12-21T06:20:00+09:00"),
      article("特集「2027年の予言＃0」範囲外", "/articles/d", "2026-12-21T06:20:00+09:00"),
    ]);
    expect(index.episodes[2]?.article?.href).toBe("/articles/a");
    expect(index.publishedCount).toBe(1);
  });

  it("まとめの記事を拾う", () => {
    const index = buildFeatureIndex(PROPHECY_2027, [
      article(
        "特集「2027年の予言」まとめ 20 の予言を一枚に",
        "/articles/summary",
        "2026-12-21T06:20:00+09:00",
      ),
    ]);
    expect(index.summary).toEqual({
      href: "/articles/summary",
      headline: "20 の予言を一枚に",
      publishedAtJst: "2026-12-21T06:20:00+09:00",
    });
    expect(index.publishedCount).toBe(0);
  });

  it("見出しが空なら題をそのまま出す", () => {
    const index = buildFeatureIndex(PROPHECY_2027, [
      article("特集「2027年の予言＃4」", "/articles/e", "2026-12-04T06:20:00+09:00"),
    ]);
    expect(index.episodes[3]?.article?.headline).toBe("特集「2027年の予言＃4」");
  });
});

describe("札・カードの期間 (JST の日付で両端を含む)", () => {
  it("2026-12-01 〜 2027-01-31 の間だけ出す", () => {
    // 2027-01-31 23:59 JST = 14:59 UTC
    expect(isFeaturePromoActive(PROPHECY_2027, new Date("2027-01-31T14:59:00Z"))).toBe(true);
    // 2027-02-01 00:00 JST = 2027-01-31 15:00 UTC
    expect(isFeaturePromoActive(PROPHECY_2027, new Date("2027-01-31T15:00:00Z"))).toBe(false);
    // 2026-12-01 00:00 JST = 2026-11-30 15:00 UTC
    expect(isFeaturePromoActive(PROPHECY_2027, new Date("2026-11-30T15:00:00Z"))).toBe(true);
    expect(isFeaturePromoActive(PROPHECY_2027, new Date("2026-11-30T14:59:00Z"))).toBe(false);
    expect(activePromoFeature(new Date("2027-02-02T00:00:00Z"))).toBeNull();
    expect(activePromoFeature(new Date("2026-12-10T00:00:00Z"))?.slug).toBe("2027-prophecy");
  });
});

describe("特集の定義", () => {
  it("URL・照合の補助", () => {
    expect(featureHref(PROPHECY_2027)).toBe("/features/2027-prophecy");
    expect(getFeature("2027-prophecy")).toBe(PROPHECY_2027);
    expect(getFeature("nope")).toBeNull();
    expect(formatMonthDayJa("2026-12-05")).toBe("12/5");
    expect(new Set(FEATURES.map((feature) => feature.slug)).size).toBe(FEATURES.length);
  });

  it("題・リード・注記は予言の水準を言わない決まりを守る (水準を予言しないと注記する)", () => {
    expect(PROPHECY_2027.noteJa).toContain("水準は予言しない");
    expect(PROPHECY_2027.plannedDates).toHaveLength(PROPHECY_2027.totalEpisodes);
  });
});
