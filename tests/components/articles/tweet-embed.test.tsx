/* @vitest-environment jsdom */
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { TweetCardView } from "@/components/articles/TweetEmbed";
import type { XPost, XPostResult } from "@/lib/articles/x-post";

const ID = "2102899767403851945";
const POST: XPost = {
  url: `https://x.com/SpaceX/status/${ID}`,
  authorName: "SpaceX",
  handle: "SpaceX",
  lang: "en",
  text: "Sunrise at Starbase.\n\n<b>not markup</b>",
  hasMedia: true,
};
const card = (result: XPostResult) =>
  render(<TweetCardView id={ID} handle="spacex" result={result} />).container;

describe("TweetCardView", () => {
  it("renders the post as one link with author, text and date", () => {
    const a = card({ status: "ok", post: POST }).querySelector("a[data-topic-tweet]")!;
    expect(a.getAttribute("href")).toBe(POST.url);
    expect(a.getAttribute("rel")).toBe("noopener noreferrer");
    expect(a.className).toContain("not-prose");
    expect(a.textContent).toContain("@SpaceX");
    expect(a.querySelector("[lang='en']")?.textContent).toBe(POST.text);
    expect(a.querySelector("b, iframe, script, video")).toBeNull();
    expect(a.querySelector("time")?.getAttribute("datetime")).toBe("2026-09-24");
    expect(a.textContent).toContain("画像・動画を X で見る");
  });

  it("does not promise media when the post has none", () => {
    const c = card({ status: "ok", post: { ...POST, hasMedia: false } });
    expect(c.textContent).toContain("X で投稿を見る");
    expect(c.textContent).not.toContain("画像・動画");
  });

  it("falls back to a link card, never a blank, when the post cannot be fetched", () => {
    const a = card({ status: "unavailable" }).querySelector("a")!;
    expect(a.getAttribute("href")).toBe(`https://x.com/spacex/status/${ID}`);
    expect(a.textContent).toContain("@spacex");
    expect(a.textContent).toContain("X で投稿を見る");
  });

  it("renders nothing for a removed post", () => {
    expect(card({ status: "missing" }).innerHTML).toBe("");
  });
});
