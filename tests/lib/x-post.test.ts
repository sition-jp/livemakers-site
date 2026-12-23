import { afterEach, describe, expect, it, vi } from "vitest";

import { loadXPost, parseXPost, withUnavailable, xPostDateJst } from "@/lib/articles/x-post";

// 2026-12-22 に publish.x.com/oembed が返した応答の形 (値は実物)
const OEMBED = {
  url: "https://x.com/SpaceX/status/2102899767403851945",
  author_name: "SpaceX",
  author_url: "https://x.com/SpaceX",
  html: '<blockquote class="twitter-tweet"><p lang="en" dir="ltr">Sunrise at Starbase.<br><br>Flight 14&#39;s launch &amp; more <a href="https://t.co/VnwI5v4eXQ">pic.twitter.com/VnwI5v4eXQ</a></p>&mdash; SpaceX (@SpaceX) <a href="https://x.com/SpaceX/status/2102899767403851945?ref_src=twsrc%5Etfw">September 23, 2026</a></blockquote>\n\n',
  type: "rich",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

afterEach(() => vi.restoreAllMocks());

describe("parseXPost", () => {
  it("turns the oEmbed HTML into plain text and separates the media link", () => {
    expect(parseXPost(OEMBED)).toEqual({
      url: OEMBED.url,
      authorName: "SpaceX",
      handle: "SpaceX",
      lang: "en",
      text: "Sunrise at Starbase.\n\nFlight 14's launch & more",
      hasMedia: true,
    });
  });

  it("keeps ordinary links in the text and reports no media", () => {
    const html = '<p lang="ja" dir="ltr">詳細 <a href="https://t.co/a1">https://t.co/a1</a></p>';
    expect(parseXPost({ ...OEMBED, html })).toMatchObject({ text: "詳細 https://t.co/a1", hasMedia: false });
  });

  it("never yields live markup: escaped tags stay text", () => {
    const html = "<p>&lt;script&gt;x&lt;/script&gt;<img src=x onerror=y>ok</p>";
    expect(parseXPost({ ...OEMBED, html })).toMatchObject({ text: "<script>x</script>ok", lang: null });
  });

  it("rejects unexpected shapes and non-X URLs", () => {
    expect(parseXPost(null)).toBeNull();
    expect(parseXPost({ error: "Forbidden." })).toBeNull();
    expect(parseXPost({ ...OEMBED, html: false })).toBeNull();
    expect(parseXPost({ ...OEMBED, url: "javascript:alert(1)//x.com/a/status/1" })).toBeNull();
    expect(parseXPost({ ...OEMBED, url: "https://evil.example/a/status/1" })).toBeNull();
  });
});

describe("loadXPost", () => {
  it("asks X's public oEmbed endpoint for the post", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(json(OEMBED));
    await expect(loadXPost("2102899767403851945", fetchImpl)).resolves.toMatchObject({ status: "ok" });
    const url = new URL(fetchImpl.mock.calls[0][0]);
    expect(url.origin + url.pathname).toBe("https://publish.x.com/oembed");
    expect(url.searchParams.get("url")).toBe("https://x.com/i/status/2102899767403851945");
  });

  it("returns missing for 404 so the removal is remembered", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response("<!DOCTYPE html>", { status: 404 }));
    await expect(loadXPost("1", fetchImpl)).resolves.toEqual({ status: "missing" });
  });

  it("throws on 403 / 5xx / unexpected bodies so failures are never cached", async () => {
    for (const res of [json({ error: "Forbidden." }, 403), json({}, 503), json({}), new Response("<html>")]) {
      await expect(loadXPost("1", vi.fn().mockResolvedValue(res))).rejects.toThrow();
    }
  });
});

it("withUnavailable logs the failure and lets the page render", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const load = withUnavailable(() => Promise.reject(new Error("boom")));
  await expect(load("1")).resolves.toEqual({ status: "unavailable" });
  expect(log).toHaveBeenCalledOnce();
});

describe("xPostDateJst", () => {
  it("reads the posting date from the id in Japan time", () => {
    expect(xPostDateJst("2133995779199025434")).toBe("2026-12-19"); // 12/18 23:xx UTC 前後
    expect(xPostDateJst("20")).toBeNull();
  });
});
