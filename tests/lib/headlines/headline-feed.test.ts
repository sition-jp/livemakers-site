import { afterEach, describe, expect, it, vi } from "vitest";

import { GET } from "@/app/api/headlines/route";
import { headlineFeedUrl, readHeadlines } from "@/lib/headlines/headline-feed";

const NOW = new Date("2026-12-15T03:00:00+09:00");
const item = (over: Record<string, unknown> = {}) => ({
  id: "x_1",
  headline: "ステランティス、カナダ工場の売却を取りやめ",
  detail: "",
  source: "ロイター",
  url: "https://x.com/a/status/1",
  publishedAtJst: "2026-12-15T01:00:00+09:00",
  ...over,
});
const feed = (items: unknown[]) => ({ schema: "livemakers_headlines_v1", items });

afterEach(() => {
  delete process.env.LIVEMAKERS_TERMINAL_FEED_URL;
  vi.unstubAllGlobals();
});

describe("readHeadlines", () => {
  it("新しい順に並べる", () => {
    const rows = readHeadlines(
      feed([item(), item({ id: "x_2", publishedAtJst: "2026-12-15T02:00:00+09:00" })]),
      NOW,
    );
    expect(rows.map((row) => row.id)).toEqual(["x_2", "x_1"]);
  });

  it("48 時間より古いものは出さない (Mac 側が止まっても古いまま残らない)", () => {
    expect(readHeadlines(feed([item({ publishedAtJst: "2026-12-13T02:00:00+09:00" })]), NOW)).toEqual([]);
  });

  it("X の投稿以外へのリンク・形の違う行は捨て、残りは出す", () => {
    const rows = readHeadlines(
      feed([
        item({ id: "x_2", url: "https://evil.example/a/status/1" }),
        item({ id: "x_3", url: "javascript:alert(1)" }),
        item({ id: "x_4", headline: "" }),
        item({ id: "x_5", publishedAtJst: "きのう" }),
        null,
        item(),
      ]),
      NOW,
    );
    expect(rows.map((row) => row.id)).toEqual(["x_1"]);
  });

  it("知らない版・形は空にする", () => {
    expect(readHeadlines({ schema: "v9", items: [item()] }, NOW)).toEqual([]);
    expect(readHeadlines(null, NOW)).toEqual([]);
  });
});

describe("/api/headlines", () => {
  it("市場データと同じ置き場所の headlines.public.json を読む", () => {
    expect(headlineFeedUrl("https://blob.test/livemakers/terminal_feed.public.json?v=1")).toBe(
      "https://blob.test/livemakers/headlines.public.json",
    );
    expect(headlineFeedUrl(undefined)).toBeNull();
    expect(headlineFeedUrl("not a url")).toBeNull();
  });

  it("まだ公開していない (404)・取得の失敗では空を返す", async () => {
    process.env.LIVEMAKERS_TERMINAL_FEED_URL = "https://blob.test/t.json";
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 404 })));
    expect(await (await GET()).json()).toEqual({ items: [] });
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("down"))));
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ items: [] });
  });

  it("CDN に 5 分だけ置く (ページの作り直しを増やさない)", async () => {
    expect((await GET()).headers.get("cache-control")).toBe(
      "public, s-maxage=300, stale-while-revalidate=600",
    );
  });
});
