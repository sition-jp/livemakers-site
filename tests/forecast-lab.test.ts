import { afterEach, describe, expect, it, vi } from "vitest";

await vi.hoisted(async () => {
  const { AsyncLocalStorage } = await import("node:async_hooks");
  (globalThis as { AsyncLocalStorage?: unknown }).AsyncLocalStorage = AsyncLocalStorage;
});

vi.mock("server-only", () => ({}));

import { NextRequest, type NextFetchEvent } from "next/server";

import proxy from "@/proxy";
import { checkForecastLab, FORECAST_LAB_PATH } from "@/lib/forecast-lab/gate";
import { FEED_URL, loadForecastFeed, type Feed } from "@/lib/forecast-lab/feed";
import { averageLine, averageProbability, cycleLine, cycleWhy, glance, jstTime, landmarkName, tpWord, turnNote } from "@/lib/forecast-lab/view";
import { ROBOTS_DISALLOW } from "@/lib/ai-bots";

const basic = (pw: string) => `Basic ${btoa(`lvm:${pw}`)}`;
const event = { waitUntil: vi.fn() } as unknown as NextFetchEvent;
const req = (path: string, auth?: string) =>
  new NextRequest(`https://livemakers.com${path}`, { headers: auth ? { authorization: auth } : {} });

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("forecast-lab gate", () => {
  it("is closed (404) when no password is configured", () => {
    expect(checkForecastLab(basic("x"), undefined)).toEqual({ ok: false, status: 404 });
  });
  it("asks for a password (401) and accepts only the right one", () => {
    expect(checkForecastLab(null, "s3cret")).toEqual({ ok: false, status: 401 });
    expect(checkForecastLab(basic("wrong"), "s3cret")).toEqual({ ok: false, status: 401 });
    expect(checkForecastLab("Basic !!!", "s3cret")).toEqual({ ok: false, status: 401 });
    expect(checkForecastLab(basic("s3cret"), "s3cret")).toEqual({ ok: true });
  });
  it("matches only the forecast-lab paths and is kept out of robots", () => {
    expect(FORECAST_LAB_PATH.test("/ja/forecast-lab")).toBe(true);
    expect(FORECAST_LAB_PATH.test("/en/forecast-lab/x")).toBe(true);
    expect(FORECAST_LAB_PATH.test("/ja/forecast-labs")).toBe(false);
    expect(ROBOTS_DISALLOW).toContain("/ja/forecast-lab");
  });
});

describe("proxy on /ja/forecast-lab", () => {
  it("404 without a configured password, 401 without auth, noindex either way", async () => {
    let res = await proxy(req("/ja/forecast-lab"), event);
    expect(res.status).toBe(404);
    vi.stubEnv("FORECAST_APP_PASSWORD", "s3cret");
    res = await proxy(req("/ja/forecast-lab"), event);
    expect(res.status).toBe(401);
    expect(res.headers.get("www-authenticate")).toContain("Basic");
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });
  it("passes through with the right password and is never cached publicly", async () => {
    vi.stubEnv("FORECAST_APP_PASSWORD", "s3cret");
    const res = await proxy(req("/ja/forecast-lab", basic("s3cret")), event);
    expect(res.status).toBeLessThan(400);
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });
});

describe("forecast-lab feed", () => {
  it("returns null without a read token and never calls GitHub", async () => {
    const f = vi.fn();
    expect(await loadForecastFeed({}, f as unknown as typeof fetch)).toBeNull();
    expect(f).not.toHaveBeenCalled();
  });
  it("reads the private ledger file with the token and checks the schema", async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ schema: "lfa_v1", today: { items: [] } })));
    const feed = await loadForecastFeed({ FORECAST_LEDGER_READ_TOKEN: "t" }, f as unknown as typeof fetch);
    expect(feed?.schema).toBe("lfa_v1");
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(FEED_URL);
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer t");
    expect(init.cache).toBe("no-store");
    const bad = vi.fn(async () => new Response(JSON.stringify({ schema: "other" })));
    expect(await loadForecastFeed({ FORECAST_LEDGER_READ_TOKEN: "t" }, bad as unknown as typeof fetch)).toBeNull();
    const down = vi.fn(async () => new Response("no", { status: 404 }));
    expect(await loadForecastFeed({ FORECAST_LEDGER_READ_TOKEN: "t" }, down as unknown as typeof fetch)).toBeNull();
  });
});

describe("forecast-lab words", () => {
  const item = (diff: number | null) => ({ asset: "BTC", event: "turn" as const, event_ja: "", horizon: "30D" as const,
    probability: 0.3, base_rate: 0.48, diff_pt: diff, text: null, due_at: null, model_version: "it-2026-10",
    base_info: { start: "2021-12-28", end: "2025-10-16", days: 1329 } });
  it("says what the average counted, or that the period is unknown", () => {
    expect(averageLine(item(0).base_info)).toBe(
      "平均 = 2021 年 12 月〜2025 年 10 月の約 1,329 日のうち、この出来事が実際に起きた日の割合");
    expect(averageLine(null)).toBe("平均を数えた期間の記録がありません");
  });
  it("marks a question only when it is 5 points or more away from the average", () => {
    expect(tpWord({ event: "move", diff_pt: 5 })).toEqual({ tone: "hi", word: "大きく動きやすい" });
    expect(tpWord({ event: "move", diff_pt: -5 }).word).toBe("凪 (動きにくい)");
    expect(tpWord({ event: "turn", diff_pt: 4.9 }).word).toBe("目立った兆しなし");
    expect(tpWord({ event: "turn", diff_pt: null }).tone).toBe("same");
  });
  it("shows the newest turn and the candidate without promising which comes next", () => {
    const turns = { BTC: { "7D": { last: { date: "2026-12-16", kind: "bottom" as const },
      candidate: { date: "2026-12-22", kind: "top" as const } } } };
    expect(turnNote(turns, "BTC", "7D")).toBe("いちばん新しい節目は 12/16 の底。いまは 12/22 が天井の候補");
    expect(turnNote(turns, "ETH", "7D")).toBeNull();
    expect(turnNote(undefined, "BTC", "7D")).toBeNull();
  });
  it("says the cycle forecast in one line without hiding a split", () => {
    const n = { up: 0, flat: 0, down: 0, weak_up: 0, undecided: 0, missing: 0 };
    expect(cycleLine({ ...n, up: 1, flat: 3 })).toBe("4 つの見方のうち 1 つが「上がりやすい」");
    expect(cycleLine({ ...n, up: 1, down: 2, flat: 1 })).toBe("見方が分かれています (上向き 1・下向き 2・4 つのうち)");
    expect(cycleLine({ ...n, weak_up: 1, flat: 1 })).toBe("2 つの見方のうち 1 つが「上がりにくい」");
    expect(cycleLine({ ...n, flat: 4 })).toBe("目立った傾きなし");
    expect(cycleLine({ ...n, down: 1, weak_up: 2, flat: 1 })).toBe("4 つの見方のうち 3 つが下向き");
    expect(cycleLine({ ...n, missing: 3 })).toBe("欠測 (元のデータを読めなかった)");
    expect(landmarkName("btc_mvrv_recover_1")).toBe("BTC を持つ人の平均が、含み益に戻った");
    expect(landmarkName("something_new")).not.toContain("_");
    expect(cycleLine({ ...n, undecided: 2 })).toBe("まだ決められない");
    expect(cycleLine(n)).toBeNull();
    expect(cycleLine(undefined)).toBeNull();
  });
  it("writes times in Japan time and the reason in plain words", () => {
    expect(jstTime("2026-12-25T00:40:03Z")).toBe("12/25 9:40");
    expect(jstTime("2026-12-31T15:05:00Z")).toBe("1/1 0:05");
    expect(jstTime("x")).toBe("—");
    const i = { skill_id: "s", name: "n", scope: "btc", status: "active", weather: "sunny",
      published_up_pct: 73.2, published_base_pct: 56.7, since: "2014" };
    expect(cycleWhy(i)).toBe("過去に同じ状態だった週は、12 週後に上がっていたのが 73% (2014 年からの平均は 57%)");
    expect(cycleWhy({ ...i, published_up_pct: null })).toBe("過去の例が少ない");
  });
  it("leads with one short line per time span and survives an older feed", () => {
    const feed = { today: { items: [item(5.3), item(-6), item(1)] }, landmark: { count: 0, items: [] },
      cycle: { items: [] } } as unknown as Feed;
    const g = glance(feed);
    expect(g.map((x) => x.span)).toEqual(["今週〜今月", "3 か月", "数年"]);
    expect(g[0].text).toMatch(/にくい \(ほか 1 つ\)$/);
    expect(g[1].text).toBe("号の記録を読めません");
    expect(g[2].text).toBe("点灯した節目なし");
    expect(glance({ ...feed, today: { items: [item(1)] } } as unknown as Feed)[0].text).toBe("目立った兆しなし");
  });
  it("weights the average probability by count", () => {
    expect(averageProbability([{ p: 0.5, n: 1, hits: 1, rate: 1 }, { p: 0.8, n: 3, hits: 2, rate: 0.67 }])).toBeCloseTo(0.725);
    expect(averageProbability(null)).toBeNull();
  });
});

describe("forecast-lab feed (local file for development only)", () => {
  it("is ignored in production", async () => {
    const f = vi.fn();
    expect(await loadForecastFeed({ NODE_ENV: "production", FORECAST_FEED_FILE: "/nope.json" },
      f as unknown as typeof fetch)).toBeNull();
    expect(f).not.toHaveBeenCalled();
  });
});
