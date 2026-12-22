import { describe, expect, it } from "vitest";

import { extractTopicTweet } from "@/lib/articles/topic-tweet";

describe("extractTopicTweet", () => {
  it("returns the first external status id (x.com / twitter.com 両対応)", () => {
    const body = "リード https://x.com/Cardano/status/2087897484144111727 続き";
    expect(extractTopicTweet(body)).toEqual({ id: "2087897484144111727", handle: "Cardano" });
  });

  it("skips own accounts (case-insensitive)", () => {
    const body = [
      "https://x.com/SITIONjp/status/111",
      "https://x.com/SIPO_Tokyo/status/222",
      "https://x.com/LifeMakersCom/status/333",
      // 2026-09-11 改名後の LiveMakers (旧 @SITIONjp)
      "https://x.com/LiveMakersCom/status/334",
      "https://twitter.com/IntersectMBO/status/444",
    ].join("\n");
    expect(extractTopicTweet(body)).toEqual({ id: "444", handle: "IntersectMBO" });
  });

  it("ignores query strings when picking the id", () => {
    const body = "A https://twitter.com/Cardano/status/555?s=20&t=abc B";
    expect(extractTopicTweet(body)).toEqual({ id: "555", handle: "Cardano" });
  });

  it("returns null when no external status url exists", () => {
    expect(extractTopicTweet("https://example.com/page のみ")).toBeNull();
    expect(extractTopicTweet("")).toBeNull();
  });
});
