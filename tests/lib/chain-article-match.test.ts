import { describe, expect, it } from "vitest";

import { matchesChain } from "@/lib/features/chain-article-match";

const chain = (nameJa: string, aliases: string[]) => ({ nameJa, aliases });

describe("matchesChain", () => {
  it("名前 (日本語) は部分一致", () => {
    expect(matchesChain("特集 ビットコインの署名", chain("ビットコイン", ["BTC"]))).toBe(true);
  });
  it("ASCII の別名は語の境界で大文字小文字を区別する", () => {
    const algo = chain("アルゴランド", ["ALGO"]);
    expect(matchesChain("An algorithm for ALGOrithm", algo)).toBe(false);
    expect(matchesChain("algorithm の話", algo)).toBe(false);
    expect(matchesChain("ALGO の移行", algo)).toBe(true);
    const eth = chain("イーサリアム", ["ETH"]);
    expect(matchesChain("ETH の署名", eth)).toBe(true);
    expect(matchesChain("量子と ETH", eth)).toBe(true);
    expect(matchesChain("Ethics の話", eth)).toBe(false);
    expect(matchesChain("eth の話", eth)).toBe(false);
    const ton = chain("TON", ["TON"]);
    expect(matchesChain("Washington の話", ton)).toBe(false);
    expect(matchesChain("TON が動く", ton)).toBe(true);
    expect(matchesChain("adapt", chain("Aptos", ["APT"]))).toBe(false);
  });
  it("日本語の別名は部分一致", () => {
    expect(matchesChain("ミッドナイト計画", chain("x", ["ミッドナイト"]))).toBe(true);
  });
  it("nameJa が ASCII でも語の境界で見る (TON は Washington に当たらない)", () => {
    expect(matchesChain("Washington", chain("TON", []))).toBe(false);
  });
});
