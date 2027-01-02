import { describe, expect, it } from "vitest";

import {
  ARTICLE_FEED_PATHS,
  ARTICLE_HOURLY_ROUTES,
  ARTICLE_LISTING_ROUTES,
  ARTICLE_PUBLISH_ROUTES,
  articleSlugsFromPaths,
  decideArticleRefresh,
  decideCronRefresh,
  decideListingRefresh,
  decideRevalidate,
  pagePathTag,
  pageRouteTag,
} from "@/lib/revalidate";
import {
  ARTICLE_FRAME_CACHE_TAG,
  ARTICLE_OPTIONAL_CACHE_TAG,
} from "@/lib/articles/article-inflow-v2";
import { TERMINAL_FEED_CACHE_TAG } from "@/lib/terminal/live-market-feed";

const TOKEN = "test-revalidate-token";
const AUTH = `Bearer ${TOKEN}`;

describe("on-demand revalidation decision (GO#2 追補・GO#3 まで inert)", () => {
  it("is fully inert (404) while the token env is not provisioned", () => {
    const decision = decideRevalidate(undefined, AUTH, {
      paths: ["/ja/articles/x"],
    });
    expect(decision).toEqual({
      ok: false,
      status: 404,
      reason: "route_disabled",
    });
  });

  it("rejects a missing or wrong bearer token with 401", () => {
    expect(decideRevalidate(TOKEN, null, { paths: ["/ja"] })).toMatchObject({
      ok: false,
      status: 401,
    });
    expect(
      decideRevalidate(TOKEN, "Bearer wrong", { paths: ["/ja"] }),
    ).toMatchObject({ ok: false, status: 401 });
  });

  it("accepts only article-surface paths and dedupes", () => {
    const decision = decideRevalidate(TOKEN, AUTH, {
      paths: [
        "/ja",
        "/ja/articles",
        "/ja/articles/signal-20260807-abc12345",
        "/en/articles/series/signal",
        "/ja/articles/signal-20260807-abc12345",
      ],
    });
    // 2026-10-26 段 1: 記事の path を含む合図 = 記事カタログが変わった合図。
    // 一覧系のページの「種類」と RSS・sitemap もまとめて作り直す
    expect(decision).toEqual({
      ok: true,
      paths: [
        "/ja",
        "/ja/articles",
        "/ja/articles/signal-20260807-abc12345",
        "/en/articles/series/signal",
      ],
      // RSS・sitemap は paths と分ける (IndexNow と記事の slug は paths だけを見る)
      feeds: [...ARTICLE_FEED_PATHS],
      // 2026-12-16: 公開ですぐ作り直すのは中身が変わる一覧だけ。about・特集・
      // 動画一覧などは 1 時間ごとの cron (/api/cron/refresh-listings) に回す
      routes: [...ARTICLE_PUBLISH_ROUTES],
    });
  });

  // 2026-12-16: 合図 1 回で一覧系 15 種類を丸ごと古くしていたため、中身の変わらない
  // /ja/about まで 1 日 400 回以上作り直していた (ISR Writes が月 $20 ペース)
  it("refreshes only the pages a new article changes right away", () => {
    expect(ARTICLE_PUBLISH_ROUTES).toEqual([
      "/[locale]",
      "/[locale]/articles/today",
      "/[locale]/articles/series/[series]",
      "/[locale]/articles/series/[series]/page/[page]",
    ]);
    expect(ARTICLE_HOURLY_ROUTES).not.toContain("/[locale]");
    expect(ARTICLE_LISTING_ROUTES).toEqual([
      ...ARTICLE_PUBLISH_ROUTES,
      ...ARTICLE_HOURLY_ROUTES,
    ]);
  });

  // 未確認の記事の出し直し (記事のページだけの合図・公開の回ごとに来る) では
  // 一覧を古くしない。一覧は公開のとき (記事一覧の path を含む合図) に作り直し済み
  it("does not expand to listing routes for a detail-only re-purge", () => {
    const decision = decideRevalidate(TOKEN, AUTH, {
      paths: [
        "/ja/articles/signal-20260807-abc12345",
        "/en/articles/signal-20260807-abc12345",
      ],
    });
    expect(decision).toEqual({
      ok: true,
      paths: [
        "/ja/articles/signal-20260807-abc12345",
        "/en/articles/signal-20260807-abc12345",
      ],
    });
  });

  it("treats either locale's article index as the publish signal", () => {
    const decision = decideRevalidate(TOKEN, AUTH, { paths: ["/en/articles"] });
    expect(decision).toMatchObject({
      ok: true,
      feeds: [...ARTICLE_FEED_PATHS],
      routes: [...ARTICLE_PUBLISH_ROUTES],
    });
  });

  it("lists the listing route types and feeds that read the article catalog", () => {
    expect(ARTICLE_LISTING_ROUTES).toEqual([
      "/[locale]",
      "/[locale]/articles/today",
      "/[locale]/articles/series/[series]",
      "/[locale]/articles/series/[series]/page/[page]",
      // 「最新記事」の欄 (loadLatestArticlesRail) を持つページ
      "/[locale]/about",
      "/[locale]/sessions/archive",
      "/[locale]/sessions/archive/past",
      "/[locale]/future-atlas",
      // 2026-10-28 以降に増えた一覧
      "/[locale]/topics/[topic]",
      "/[locale]/topics/[topic]/page/[page]",
      "/[locale]/videos",
      "/[locale]/videos/series/[series]",
      "/[locale]/features",
      "/[locale]/features/[feature]",
      "/[locale]/features/bank-halts",
      "/[locale]/features/[feature]/[chain]",
    ]);
    // 記事詳細の「種類」は含めない — 公開レーンが記事ごとの path を送る
    expect(ARTICLE_LISTING_ROUTES).not.toContain("/[locale]/articles/[slug]");
    expect(ARTICLE_FEED_PATHS).toEqual([
      "/sitemap.xml",
      "/sitemap-main.xml",
      "/sitemap-news.xml",
      "/ja/feed.xml",
      "/ja/feed",
    ]);
  });

  it("does not expand to listing routes for the market-feed push (home + sessions only)", () => {
    const decision = decideRevalidate(TOKEN, AUTH, {
      paths: ["/ja", "/en", "/ja/sessions/2026-10-26-europe-bridge"],
    });
    expect(decision).toEqual({
      ok: true,
      paths: ["/ja", "/en", "/ja/sessions/2026-10-26-europe-bridge"],
    });
  });

  it("accepts session surfaces (archive + detail) — Phase 1, 2026-08-14", () => {
    const decision = decideRevalidate(TOKEN, AUTH, {
      paths: [
        "/ja/sessions",
        "/ja/sessions/archive",
        "/ja/sessions/2026-08-07-asia-open",
        "/en/sessions/archive",
      ],
    });
    expect(decision).toEqual({
      ok: true,
      paths: [
        "/ja/sessions",
        "/ja/sessions/archive",
        "/ja/sessions/2026-08-07-asia-open",
        "/en/sessions/archive",
      ],
    });
  });

  it.each([
    ["empty paths", { paths: [] }],
    ["not an array", { paths: "/ja" }],
    ["no payload", null],
    ["path traversal", { paths: ["/ja/../api"] }],
    ["non-article route", { paths: ["/api/revalidate"] }],
    ["absolute url", { paths: ["https://livemakers.com/ja"] }],
    ["sessions traversal", { paths: ["/ja/sessions/../../api"] }],
    ["sessions uppercase", { paths: ["/ja/sessions/2026-08-07-ASIA"] }],
  ])("rejects %s with 400", (_label, payload) => {
    expect(decideRevalidate(TOKEN, AUTH, payload)).toMatchObject({
      ok: false,
      status: 400,
    });
  });
});

describe("cron refresh backstop decision (Phase 1, 2026-08-14)", () => {
  it("is fully inert (404) while CRON_SECRET is not provisioned", () => {
    expect(decideCronRefresh(undefined, AUTH)).toEqual({
      ok: false,
      status: 404,
      reason: "route_disabled",
    });
  });

  it("rejects a missing or wrong bearer with 401", () => {
    expect(decideCronRefresh(TOKEN, null)).toMatchObject({
      ok: false,
      status: 401,
    });
    expect(decideCronRefresh(TOKEN, "Bearer wrong")).toMatchObject({
      ok: false,
      status: 401,
    });
  });

  // 2026-10-26 段 1: 時間での作り直しを 6 時間に延ばすので、セッション時刻と
  // 0 時の cron が home + セッション一覧を作り直し、市場データのタグで全ページの
  // ティッカー (共通の枠) を次のアクセス時に新しくする
  it("purges home + session archives and the market-feed tag on a valid call", () => {
    expect(decideCronRefresh(TOKEN, AUTH)).toEqual({
      ok: true,
      paths: ["/ja", "/en", "/ja/sessions/archive", "/en/sessions/archive"],
      tags: [TERMINAL_FEED_CACHE_TAG, ARTICLE_OPTIONAL_CACHE_TAG],
    });
  });
});

// 2026-10-26 (PR-A): 合図は「古いページを出しながら裏で作り直す」(stale-while-
// revalidate) で送る。revalidatePath はページを即時に捨てるので、作り直しが
// Blob の 403 で失敗すると前のページが残らず 500 になった (手元で再現)。
// revalidatePath が内部で使う印 (暗黙タグ) を revalidateTag(…, "max") で送る
// 2026-12-16: 「最新記事」の欄を持つが記事の公開で中身の本体が変わらない一覧は、
// 1 時間ごとにまとめて作り直す (欄の遅れは最大 1 時間)
describe("hourly listing refresh (2026-12-16)", () => {
  it("is fully inert (404) while CRON_SECRET is not provisioned", () => {
    expect(decideListingRefresh(undefined, AUTH)).toEqual({
      ok: false,
      status: 404,
      reason: "route_disabled",
    });
  });

  it("rejects a missing or wrong bearer with 401", () => {
    expect(decideListingRefresh(TOKEN, null)).toMatchObject({ ok: false, status: 401 });
    expect(decideListingRefresh(TOKEN, "Bearer nope")).toMatchObject({ ok: false, status: 401 });
  });

  it("refreshes the hourly listing routes and nothing else", () => {
    expect(decideListingRefresh(TOKEN, AUTH)).toEqual({
      ok: true,
      paths: [],
      routes: [...ARTICLE_HOURLY_ROUTES],
    });
  });

  it("is scheduled every hour in vercel.json", async () => {
    const fs = await import("node:fs");
    const vercel = JSON.parse(fs.readFileSync("vercel.json", "utf8")) as {
      crons: { path: string; schedule: string }[];
    };
    const schedules = vercel.crons
      .filter((cron) => cron.path === "/api/cron/refresh-listings")
      .map((cron) => cron.schedule);
    expect(schedules).toEqual(["20 * * * *"]);
  });

  it("sends the route types with the stale-while-revalidate profile", async () => {
    const fs = await import("node:fs");
    const source = fs.readFileSync("app/api/cron/refresh-listings/route.ts", "utf8");
    expect(source).toContain("decideListingRefresh(");
    expect(source).toContain('revalidateTag(pageRouteTag(route), "max")');
    expect(source).not.toMatch(/revalidatePath\(/);
  });
});

// 2026-12-21: 記事詳細 (6,000 ページ以上) を 1 日 6 回古くするのをやめ、1 日 1 回にした
describe("daily article refresh (2026-12-21)", () => {
  it("is fully inert (404) while CRON_SECRET is not provisioned", () => {
    expect(decideArticleRefresh(undefined, AUTH)).toEqual({
      ok: false,
      status: 404,
      reason: "route_disabled",
    });
  });

  it("rejects a missing or wrong bearer with 401", () => {
    expect(decideArticleRefresh(TOKEN, null)).toMatchObject({ ok: false, status: 401 });
    expect(decideArticleRefresh(TOKEN, "Bearer nope")).toMatchObject({ ok: false, status: 401 });
  });

  it("refreshes only the article-frame tag, which the 6x/day cron no longer sends", () => {
    expect(decideArticleRefresh(TOKEN, AUTH)).toEqual({
      ok: true,
      paths: [],
      tags: [ARTICLE_FRAME_CACHE_TAG],
    });
    expect(decideCronRefresh(TOKEN, AUTH)).not.toMatchObject({
      tags: expect.arrayContaining([ARTICLE_FRAME_CACHE_TAG]),
    });
  });

  it("is scheduled once a day in vercel.json", async () => {
    const fs = await import("node:fs");
    const vercel = JSON.parse(fs.readFileSync("vercel.json", "utf8")) as {
      crons: { path: string; schedule: string }[];
    };
    const schedules = vercel.crons
      .filter((cron) => cron.path === "/api/cron/refresh-articles")
      .map((cron) => cron.schedule);
    expect(schedules).toEqual(["50 22 * * *"]);
  });

  it("sends the tag with the stale-while-revalidate profile", async () => {
    const fs = await import("node:fs");
    const source = fs.readFileSync("app/api/cron/refresh-articles/route.ts", "utf8");
    expect(source).toContain("decideArticleRefresh(");
    expect(source).toContain('revalidateTag(tag, "max")');
    expect(source).not.toMatch(/revalidatePath\(/);
  });
});

describe("pagePathTag (the implicit tag revalidatePath would expire)", () => {
  it("matches Next.js's implicit tag prefix", async () => {
    const { NEXT_CACHE_IMPLICIT_TAG_ID } = await import("next/dist/lib/constants");
    expect(pagePathTag("/ja")).toBe(`${NEXT_CACHE_IMPLICIT_TAG_ID}/ja`);
  });

  it("drops a trailing slash like revalidatePath does", () => {
    expect(pagePathTag("/ja/articles/")).toBe("_N_T_/ja/articles");
    expect(pagePathTag("/en")).toBe("_N_T_/en");
  });

  it("is what both revalidation routes send, with the stale-while-revalidate profile", async () => {
    const fs = await import("node:fs");
    for (const file of ["app/api/revalidate/route.ts", "app/api/cron/refresh-home/route.ts"]) {
      const source = fs.readFileSync(file, "utf8");
      expect(source, file).toContain('revalidateTag(pagePathTag(path), "max")');
      expect(source, file).not.toMatch(/revalidatePath\(/);
    }
  });
});

// 段 1 (2026-11-12 入れ直し): ページの種類への合図も、前のページを保つ送り方にする。
// 10/26 の最初の段 1 は revalidatePath(route, "page") で即時に捨てていた
describe("pageRouteTag (the implicit tag revalidatePath(route, 'page') would expire)", () => {
  it("is the route's implicit tag with the page suffix", () => {
    expect(pageRouteTag("/[locale]/about")).toBe("_N_T_/[locale]/about/page");
    expect(pageRouteTag("/[locale]")).toBe("_N_T_/[locale]/page");
  });

  it("is what both revalidation routes send for route types", async () => {
    const fs = await import("node:fs");
    for (const file of ["app/api/revalidate/route.ts", "app/api/cron/refresh-home/route.ts"]) {
      const source = fs.readFileSync(file, "utf8");
      expect(source, file).toContain('revalidateTag(pageRouteTag(route), "max")');
    }
  });

  it("names a page file that exists for every listing route", async () => {
    const fs = await import("node:fs");
    for (const route of ARTICLE_LISTING_ROUTES) {
      expect(fs.existsSync(`app${route}/page.tsx`), route).toBe(true);
    }
  });
});

describe("articleSlugsFromPaths (段 2a)", () => {
  it("collects article slugs once, skipping series and non-article pages", () => {
    expect(
      articleSlugsFromPaths([
        "/ja",
        "/ja/articles/a-20261027-0123abcd",
        "/en/articles/a-20261027-0123abcd",
        "/ja/articles/series/signal",
        "/ja/articles/today",
        "/ja/articles",
      ]),
    ).toEqual(["a-20261027-0123abcd"]);
  });
});

// 2026-10-26 段 1: 「最新記事」の欄を持つページは、記事の公開で作り直す一覧に
// 必ず入れる (欄が 6 時間古いままになるのを防ぐ)。欄を使うページが増えたら
// ARTICLE_LISTING_ROUTES にも足す
describe("pages with the latest-articles rail are refreshed on publish", () => {
  it("covers every static page that renders loadLatestArticlesRail", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const walk = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);
        return entry.isDirectory() ? walk(full) : entry.name === "page.tsx" ? [full] : [];
      });
    const railPages = walk("app")
      .filter((file) => fs.readFileSync(file, "utf8").includes("loadLatestArticlesRail"))
      // search はリクエストごとに描画する (ISR ではない)
      .filter((file) => !file.includes(`${path.sep}search${path.sep}`))
      .map((file) => file.replace(/^app/, "").replace(/\/page\.tsx$/, ""));
    expect(railPages.length).toBeGreaterThan(0);
    for (const route of railPages) {
      expect(ARTICLE_LISTING_ROUTES, route).toContain(route);
    }
  });
});
