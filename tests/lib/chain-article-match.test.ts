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

describe("matchesChain: 英語の名前・通貨の記号・短い日本語の名前", () => {
  it("英語の名前と通貨の記号でも拾う (語の境界・大文字小文字を区別)", () => {
    const sui = { nameJa: "スイ", nameEn: "Sui", symbol: "SUI", aliases: [] };
    expect(matchesChain("Sui の新しい署名", sui)).toBe(true);
    expect(matchesChain("SUI が上がる", sui)).toBe(true);
    const ton = { nameJa: "トン", nameEn: "TON", symbol: "GRAM", aliases: [] };
    expect(matchesChain("GRAM の移行", ton)).toBe(true);
    expect(matchesChain("Telegram の話", ton)).toBe(false);
  });
  it("2 文字以下の日本語の名前では拾わない (シニア・スイス・ワシントンに当たるため)", () => {
    expect(matchesChain("シニア向けの話", { nameJa: "ニア", aliases: [] })).toBe(false);
    expect(matchesChain("スイスの銀行", { nameJa: "スイ", aliases: [] })).toBe(false);
    expect(matchesChain("ワシントンの規制", { nameJa: "トン", aliases: [] })).toBe(false);
    expect(matchesChain("ソラナの署名", { nameJa: "ソラナ", aliases: [] })).toBe(true);
  });
});
