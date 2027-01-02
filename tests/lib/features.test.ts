import { describe, expect, it } from "vitest";

import {
  FEATURES,
  PROPHECY_2027,
  QUANTUM_CRYPTO,
  PROMO_LIMIT,
  activePromoFeature,
  activePromoFeatures,
  buildFeatureIndex,
  featureSlugForArticle,
  featureHref,
  formatMonthDayJa,
  getFeature,
  isFeaturePromoActive,
  stripTypeLabel,
} from "@/lib/features/features";
import { QUANTUM_FEATURE_SLUG } from "@/lib/features/quantum-status";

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
  it("予言は 2026-12-01 〜 2027-01-11 の間だけ一番上に出す (2027-01-02 田平氏 GO)", () => {
    // 2027-01-11 23:59 JST = 14:59 UTC
    expect(isFeaturePromoActive(PROPHECY_2027, new Date("2027-01-11T14:59:00Z"))).toBe(true);
    // 2027-01-12 00:00 JST = 2027-01-11 15:00 UTC
    expect(isFeaturePromoActive(PROPHECY_2027, new Date("2027-01-11T15:00:00Z"))).toBe(false);
    // 2026-12-01 00:00 JST = 2026-11-30 15:00 UTC
    expect(isFeaturePromoActive(PROPHECY_2027, new Date("2026-11-30T15:00:00Z"))).toBe(true);
    expect(isFeaturePromoActive(PROPHECY_2027, new Date("2026-11-30T14:59:00Z"))).toBe(false);
    // 1/12 からは 2 つとも一番上の期間の外 (棚へ移る・2027-01-02 田平氏 GO)
    expect(activePromoFeature(new Date("2027-01-12T00:00:00Z"))).toBeNull();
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

describe("回数・日付の決まっていない特集 (量子耐性化の特集で足した任意の項目)", () => {
  it("prophecy feature index unchanged", () => {
    expect(PROPHECY_2027.totalEpisodes).toBe(20);
    expect(PROPHECY_2027.plannedDates?.[0]).toBe("2026-12-01");
    expect(PROPHECY_2027.plannedDates?.[19]).toBe("2026-12-20");
    expect(PROPHECY_2027.answerSection).toEqual({
      headingJa: "答え合わせ",
      bodyJa: "2027 年の年末に、20 本の予言を 1 本ずつ採点する。採点の記事が出たら、ここに足す。",
      headingEn: "Scoring",
      bodyEn: "At the end of 2027, each prophecy will be scored. The scoring article will be added here.",
    });
    const index = buildFeatureIndex(PROPHECY_2027, [
      article("特集「2027年の予言＃2」二つ目", "/articles/two", "2026-12-02T06:20:00+09:00"),
    ]);
    // 予定日のある特集は、まだの回も含めて 20 行を並べる
    expect(index.episodes).toHaveLength(20);
    expect(index.episodes.map((row) => row.plannedDateJst)).toEqual(
      Array.from({ length: 20 }, (_, i) => `2026-12-${String(i + 1).padStart(2, "0")}`),
    );
    expect(index.episodes[0]).toEqual({ n: 1, plannedDateJst: "2026-12-01", article: null });
    expect(index.episodes[1]?.article?.href).toBe("/articles/two");
    expect(index.publishedCount).toBe(1);
    expect(index.latestPublishedN).toBe(2);
    expect(index.totalEpisodes).toBe(20);
    // 予定日のある特集は従来どおり 20 で打ち切る
    expect(
      buildFeatureIndex(PROPHECY_2027, [
        article("特集「2027年の予言＃21」範囲外", "/articles/p21", "2026-12-21T06:20:00+09:00"),
      ]).publishedCount,
    ).toBe(0);
  });

  it("feature without plannedDates lists only published episodes", () => {
    expect(QUANTUM_CRYPTO.plannedDates).toBeUndefined();
    const index = buildFeatureIndex(QUANTUM_CRYPTO, [
      article("🔬 Deep Dive｜特集「量子と暗号資産＃3」三つ目", "/articles/q3", "2027-01-10T06:20:00+09:00"),
      article("🔬 Deep Dive｜特集「量子と暗号資産＃1」一つ目", "/articles/q1", "2026-12-20T06:20:00+09:00"),
      article("特集「2027年の予言＃1」別の特集", "/articles/p1", "2026-12-01T06:20:00+09:00"),
    ]);
    expect(index.episodes).toEqual([
      {
        n: 1,
        plannedDateJst: "",
        article: { href: "/articles/q1", headline: "一つ目", publishedAtJst: "2026-12-20T06:20:00+09:00" },
      },
      {
        n: 3,
        plannedDateJst: "",
        article: { href: "/articles/q3", headline: "三つ目", publishedAtJst: "2027-01-10T06:20:00+09:00" },
      },
    ]);
    expect(index.publishedCount).toBe(2);
    expect(index.latestPublishedN).toBe(3);
    expect(buildFeatureIndex(QUANTUM_CRYPTO, []).episodes).toEqual([]);
  });

  it("量子の特集を一番上に出す期間は 2026-12-07 〜 2027-01-11 (2027-01-02 田平氏 GO)", () => {
    expect(QUANTUM_CRYPTO.promoFromJst).toBe("2026-12-07");
    expect(QUANTUM_CRYPTO.promoUntilJst).toBe("2027-01-11");
    expect(isFeaturePromoActive(QUANTUM_CRYPTO, new Date("2026-12-06T14:59:00Z"))).toBe(false);
    expect(isFeaturePromoActive(QUANTUM_CRYPTO, new Date("2026-12-06T15:00:00Z"))).toBe(true);
    expect(isFeaturePromoActive(QUANTUM_CRYPTO, new Date("2027-01-11T14:59:00Z"))).toBe(true);
    expect(isFeaturePromoActive(QUANTUM_CRYPTO, new Date("2027-01-11T15:00:00Z"))).toBe(false);
  });

  it("quantum episode title matches full and half width hash", () => {
    expect(QUANTUM_CRYPTO.slug).toBe(QUANTUM_FEATURE_SLUG);
    expect(getFeature(QUANTUM_FEATURE_SLUG)).toBe(QUANTUM_CRYPTO);
    expect(FEATURES).toEqual([QUANTUM_CRYPTO, PROPHECY_2027]);
    const index = buildFeatureIndex(QUANTUM_CRYPTO, [
      article("特集「量子と暗号資産＃1」全角", "/articles/full", "2026-12-20T06:20:00+09:00"),
      article("📡 Signal｜特集「量子と暗号資産#2」半角", "/articles/half", "2026-12-21T06:20:00+09:00"),
      article("特集「量子と暗号資産＃12」二桁", "/articles/two-digit", "2026-12-22T06:20:00+09:00"),
    ]);
    // 日付の無い特集は totalEpisodes (いまの見込み 4) で打ち切らない — #12 も並ぶ
    expect(index.episodes.map((row) => [row.n, row.article?.headline])).toEqual([
      [1, "全角"],
      [2, "半角"],
      [12, "二桁"],
    ]);
    expect(index.latestPublishedN).toBe(12);
    expect(index.publishedCount).toBe(3);
    expect(index.totalEpisodes).toBe(12);
    expect(QUANTUM_CRYPTO.episodeTitlePattern.exec("特集「量子と暗号資産＃12」二桁")?.[1]).toBe("12");
    // #0 は回の番号として採らない
    expect(
      buildFeatureIndex(QUANTUM_CRYPTO, [
        article("特集「量子と暗号資産＃0」範囲外", "/articles/zero", "2026-12-22T06:20:00+09:00"),
      ]).episodes,
    ).toEqual([]);
    expect(QUANTUM_CRYPTO.totalEpisodes).toBe(4);
    expect(buildFeatureIndex(QUANTUM_CRYPTO, []).totalEpisodes).toBe(4);
    expect(QUANTUM_CRYPTO.answerSection ?? null).toBeNull();
    expect(QUANTUM_CRYPTO.statusTable).toBe("quantum");
    expect(QUANTUM_CRYPTO.relatedArticleHrefs?.length).toBeGreaterThan(0);
    expect(QUANTUM_CRYPTO.noteJa).toContain("投資の助言ではない");
  });
});

describe("記事の題の先頭の種別のラベル", () => {
  it("「📡 Signal｜」「🔬 Deep Dive｜」を外す・ラベルの無い題はそのまま", () => {
    expect(stripTypeLabel("📡 Signal｜Hedera、耐量子の署名に Falcon を採用する計画")).toBe("Hedera、耐量子の署名に Falcon を採用する計画");
    expect(stripTypeLabel("🔬 Deep Dive｜Cardano の耐量子化、いまどこまで来たか")).toBe("Cardano の耐量子化、いまどこまで来たか");
    expect(stripTypeLabel("量子は「いつ来るか」より「いつ守りに入るか」で見る")).toBe("量子は「いつ来るか」より「いつ守りに入るか」で見る");
    // ｜より前が文 (読点・句点を含む) のときはラベルと見なさない
    expect(stripTypeLabel("緊張は続く、しかし｜原油は巻き戻る")).toBe("緊張は続く、しかし｜原油は巻き戻る");
  });
});

describe("特集「量子と暗号資産」の関連記事の一覧", () => {
  const hrefs = QUANTUM_CRYPTO.relatedArticleHrefs ?? [];

  it("記事の href の形で・重複せず・新しい順 (記事 ID の日付が下がる順)", () => {
    expect(hrefs.length).toBeGreaterThan(0);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    expect(hrefs.every((href) => /^\/articles\/[a-z0-9-]+$/.test(href))).toBe(true);
    const dates = hrefs.map((href) => /-(20\d{6})-/.exec(href)?.[1] ?? /-(20\d{2}-\d{2}-\d{2})$/.exec(href)?.[1]?.replaceAll("-", "") ?? "");
    expect(dates.every((d) => d.length === 8)).toBe(true);
    expect([...dates].sort().reverse()).toEqual(dates);
  });

  // 公開のカタログは本番の feed (ネットワーク) から読むので、テストでは href が解決することまでは確かめられない。
  // 解決しない href はページ側が出さない (feature-page.test.tsx の「関連記事: カタログにある href だけ」)
  it("リポジトリの記事 (content/articles) にある href は実在する", async () => {
    const { existsSync } = await import("node:fs");
    const { join } = await import("node:path");
    for (const href of hrefs) {
      const id = href.replace("/articles/", "");
      const dir = join(process.cwd(), "content/articles", id);
      // 本番 feed だけにある記事 (YYYYMMDD-8桁の ID) は対象外。リポジトリに置いてある ID だけ確かめる
      if (/-20\d{6}-[0-9a-f]{8}$/.test(id)) continue;
      expect(existsSync(join(dir, "meta.json"))).toBe(true);
    }
  });
});

describe("特集を 2 つまで並べる (2026-12-07 田平氏)", () => {
  const slugs = (now: string, prefer?: string | null) =>
    activePromoFeatures(new Date(now), prefer).map((feature) => feature.slug);

  it("12/20 までは予言が先頭・12/21 からは量子が先頭 (札もこの先頭)", () => {
    expect(PROMO_LIMIT).toBe(2);
    expect(slugs("2026-12-10T00:00:00Z")).toEqual(["2027-prophecy", "quantum-crypto"]);
    expect(slugs("2026-12-20T14:59:00Z")).toEqual(["2027-prophecy", "quantum-crypto"]);
    expect(slugs("2026-12-20T15:00:00Z")).toEqual(["quantum-crypto", "2027-prophecy"]);
    expect(activePromoFeature(new Date("2026-12-10T00:00:00Z"))).toBe(PROPHECY_2027);
    expect(activePromoFeature(new Date("2026-12-21T00:00:00Z"))).toBe(QUANTUM_CRYPTO);
  });

  it("期間の外の特集は落とす (予言も量子も 1/11 まで)", () => {
    expect(slugs("2026-12-06T00:00:00Z")).toEqual(["2027-prophecy"]);
    expect(slugs("2027-01-11T14:59:00Z")).toEqual(["quantum-crypto", "2027-prophecy"]);
    expect(slugs("2027-01-11T15:00:00Z")).toEqual([]);
    expect(activePromoFeature(new Date("2027-01-11T15:00:00Z"))).toBeNull();
  });

  it("読んでいる記事の特集を先頭にする (期間の外の特集は先頭にしない)", () => {
    expect(slugs("2026-12-10T00:00:00Z", "quantum-crypto")).toEqual([
      "quantum-crypto",
      "2027-prophecy",
    ]);
    expect(slugs("2026-12-25T00:00:00Z", "2027-prophecy")).toEqual([
      "2027-prophecy",
      "quantum-crypto",
    ]);
    expect(slugs("2027-01-12T00:00:00Z", "2027-prophecy")).toEqual([]);
    expect(slugs("2026-12-10T00:00:00Z", "no-such-feature")).toEqual([
      "2027-prophecy",
      "quantum-crypto",
    ]);
  });

  it("記事がどの特集の記事か (回の題・まとめの題・関連記事の href)", () => {
    expect(
      featureSlugForArticle({ titleJa: "特集「量子と暗号資産＃2」ビットコイン", href: "/articles/x" }),
    ).toBe("quantum-crypto");
    expect(
      featureSlugForArticle({ titleJa: "特集「2027年の予言#3」何か", href: "/articles/y" }),
    ).toBe("2027-prophecy");
    expect(
      featureSlugForArticle({
        titleJa: "何かの Signal",
        href: "/articles/signal-quantum-eo-pqc-2026-06-23",
      }),
    ).toBe("quantum-crypto");
    expect(featureSlugForArticle({ titleJa: "関係のない記事", href: "/articles/z" })).toBeNull();
  });
});
