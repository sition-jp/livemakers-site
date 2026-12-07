import { describe, expect, it } from "vitest";

import {
  PLAN_STAGE_LABEL_JA,
  QUANTUM_FEATURE_SLUG,
  loadQuantumStatus,
  parseQuantumStatus,
  chainDisplayName,
  planStageLabelJa,
} from "@/lib/features/quantum-status";

const cell = () => ({
  text: "見本",
  sources: [{ url: "https://example.com/a", labelJa: "見本" }],
  checkedJst: "2026-12-06",
});

function chain(key: string, rank: number): Record<string, unknown> {
  return {
    key,
    nameJa: key,
    nameEn: "Example",
    symbol: "EXM",
    marketCapRank: rank,
    signature: cell(),
    keyExposure: cell(),
    plan: { ...cell(), stage: "none" },
    targetYear: cell(),
    decider: cell(),
    latest: { ...cell(), dateJst: "2026-12-01" },
  };
}

function doc(chains: unknown[]): Record<string, unknown> {
  return { marketCapAsOfJst: "2026-12-06", updatedJst: "2026-12-06", chains };
}

describe("parseQuantumStatus", () => {
  it("parses valid status and sorts by marketCapRank", () => {
    const s = parseQuantumStatus(doc([chain("cardano", 10), chain("bitcoin", 1)]));
    expect(s.chains.map((c) => c.key)).toEqual(["bitcoin", "cardano"]);
  });

  it("rejects cell without sources", () => {
    const c = chain("bitcoin", 1);
    (c.signature as Record<string, unknown>).sources = [];
    expect(() => parseQuantumStatus(doc([c]))).toThrow();
  });

  it("rejects cell without checkedJst", () => {
    const c = chain("bitcoin", 1);
    delete (c.signature as Record<string, unknown>).checkedJst;
    expect(() => parseQuantumStatus(doc([c]))).toThrow();
  });

  it("rejects unknown fields", () => {
    const c = chain("bitcoin", 1);
    c.score = 3;
    expect(() => parseQuantumStatus(doc([c]))).toThrow();
    const d = chain("bitcoin", 1);
    (d.plan as Record<string, unknown>).grade = "A";
    expect(() => parseQuantumStatus(doc([d]))).toThrow();
    expect(() => parseQuantumStatus({ ...doc([chain("bitcoin", 1)]), rank: 1 })).toThrow();
  });

  it("rejects duplicate keys", () => {
    expect(() => parseQuantumStatus(doc([chain("bitcoin", 1), chain("bitcoin", 2)]))).toThrow();
  });

  it("rejects non-https source url", () => {
    const c = chain("bitcoin", 1);
    (c.signature as Record<string, unknown>).sources = [{ url: "http://example.com", labelJa: "x" }];
    expect(() => parseQuantumStatus(doc([c]))).toThrow();
  });

  it("rejects bad stage, bad date and bad key", () => {
    const a = chain("bitcoin", 1);
    (a.plan as Record<string, unknown>).stage = "great";
    expect(() => parseQuantumStatus(doc([a]))).toThrow();
    const b = chain("bitcoin", 1);
    (b.signature as Record<string, unknown>).checkedJst = "12/06";
    expect(() => parseQuantumStatus(doc([b]))).toThrow();
    expect(() => parseQuantumStatus(doc([chain("Bit Coin", 1)]))).toThrow();
  });
});

describe("date validation", () => {
  it.each(["2026-02-30", "2026-02-31", "2026-04-31"])("rejects nonexistent date %s", (d) => {
    const c = chain("bitcoin", 1);
    (c.signature as Record<string, unknown>).checkedJst = d;
    expect(() => parseQuantumStatus(doc([c]))).toThrow(/date/);
    expect(() => parseQuantumStatus({ ...doc([chain("bitcoin", 1)]), updatedJst: d })).toThrow(/date/);
  });
});

describe("loadQuantumStatus", () => {
  it("loads the sample file", () => {
    const s = loadQuantumStatus();
    expect(QUANTUM_FEATURE_SLUG).toBe("quantum-crypto");
    expect(s.chains.length).toBeGreaterThan(0);
    expect(PLAN_STAGE_LABEL_JA.approved).toBe("承認済み");
  });
});

describe("aliases", () => {
  it("defaults to empty and accepts non-empty strings", () => {
    expect(parseQuantumStatus(doc([chain("a", 1)])).chains[0]!.aliases).toEqual([]);
    const withAlias = { ...chain("a", 1), aliases: ["BTC"] };
    expect(parseQuantumStatus(doc([withAlias])).chains[0]!.aliases).toEqual(["BTC"]);
  });
  it("rejects blank or non-array aliases", () => {
    expect(() => parseQuantumStatus(doc([{ ...chain("a", 1), aliases: [""] }]))).toThrow(/aliases/);
    expect(() => parseQuantumStatus(doc([{ ...chain("a", 1), aliases: "BTC" }]))).toThrow(/aliases/);
  });
});

describe("latest.dateJst は任意", () => {
  it("無くても通り、dateJst は undefined", () => {
    const c = chain("toncoin", 1);
    const latest = c.latest as Record<string, unknown>;
    delete latest.dateJst;
    const s = parseQuantumStatus(doc([c]));
    expect(s.chains[0]!.latest.dateJst).toBeUndefined();
  });
  it("あれば実在の日付だけ通す", () => {
    const c = chain("a", 1);
    (c.latest as Record<string, unknown>).dateJst = "2026-02-30";
    expect(() => parseQuantumStatus(doc([c]))).toThrow(/date/);
    expect(parseQuantumStatus(doc([chain("b", 1)])).chains[0]!.latest.dateJst).toBe("2026-12-01");
  });
});

describe("plan.stageScopeJa (段階の範囲・2026-12-06 田平氏「範囲を書き足す」)", () => {
  it("parses optional stageScopeJa and adds it to the stage label", () => {
    const c = chain("stellar", 1);
    c.plan = { ...cell(), stage: "live", stageScopeJa: "コントラクトの口座だけ" };
    const s = parseQuantumStatus(doc([c]));
    expect(s.chains[0]?.plan.stageScopeJa).toBe("コントラクトの口座だけ");
    expect(planStageLabelJa(s.chains[0]!.plan)).toBe("稼働中 (コントラクトの口座だけ)");
  });

  it("label is the plain stage when there is no scope", () => {
    const s = parseQuantumStatus(doc([chain("bitcoin", 1)]));
    expect(s.chains[0]?.plan.stageScopeJa).toBeUndefined();
    expect(planStageLabelJa(s.chains[0]!.plan)).toBe(PLAN_STAGE_LABEL_JA.none);
  });

  it("rejects empty or long stageScopeJa", () => {
    const empty = chain("a", 1);
    empty.plan = { ...cell(), stage: "live", stageScopeJa: " " };
    expect(() => parseQuantumStatus(doc([empty]))).toThrow();
    const long = chain("b", 1);
    long.plan = { ...cell(), stage: "live", stageScopeJa: "あ".repeat(21) };
    expect(() => parseQuantumStatus(doc([long]))).toThrow();
  });

  it("real data: the live chains that cover only some accounts say so", () => {
    const s = loadQuantumStatus();
    const scope = Object.fromEntries(s.chains.map((c) => [c.key, c.plan.stageScopeJa]));
    for (const key of ["stellar", "near", "algorand"]) {
      expect(s.chains.find((c) => c.key === key)?.plan.stage).toBe("live");
      expect(scope[key]).toBeTruthy();
    }
    // QRL はチェーン全体が量子耐性の署名で動いているので範囲を書かない
    expect(scope.qrl).toBeUndefined();
  });
});

describe("英語の名前と通貨の記号 (2026-12-06 田平氏「英語も併記・通貨も表示」)", () => {
  it("requires nameEn (ASCII) and symbol (A-Z 0-9, 2-6 chars)", () => {
    const noEn = chain("a", 1);
    delete noEn.nameEn;
    expect(() => parseQuantumStatus(doc([noEn]))).toThrow();
    const jaEn = chain("b", 1);
    jaEn.nameEn = "ビットコイン";
    expect(() => parseQuantumStatus(doc([jaEn]))).toThrow();
    for (const bad of ["btc", "B", "BITCOIN", "B-C"]) {
      const c = chain("c", 1);
      c.symbol = bad;
      expect(() => parseQuantumStatus(doc([c]))).toThrow();
    }
  });

  it("chainDisplayName = 日本語 (English・記号)", () => {
    expect(chainDisplayName({ nameJa: "ビットコイン", nameEn: "Bitcoin", symbol: "BTC" })).toBe("ビットコイン (Bitcoin・BTC)");
  });

  it("real data: English names and currency symbols of the 19 chains", () => {
    const s = loadQuantumStatus();
    const got = Object.fromEntries(s.chains.map((c) => [c.key, `${c.nameJa}|${c.nameEn}|${c.symbol}`]));
    expect(got).toEqual({
      bitcoin: "ビットコイン|Bitcoin|BTC",
      ethereum: "イーサリアム|Ethereum|ETH",
      bnb: "BNB チェーン|BNB Chain|BNB",
      xrp: "XRP レジャー|XRP Ledger|XRP",
      solana: "ソラナ|Solana|SOL",
      tron: "トロン|TRON|TRX",
      cardano: "カルダノ|Cardano|ADA",
      stellar: "ステラ|Stellar|XLM",
      near: "ニア|NEAR Protocol|NEAR",
      litecoin: "ライトコイン|Litecoin|LTC",
      avalanche: "アバランチ|Avalanche|AVAX",
      sui: "スイ|Sui|SUI",
      // 通貨は 2026-06-15 に Toncoin (TON) → Gram (GRAM) へ改名。チェーンの名前は TON のまま
      toncoin: "トン|TON|GRAM",
      hedera: "ヘデラ|Hedera|HBAR",
      algorand: "アルゴランド|Algorand|ALGO",
      polkadot: "ポルカドット|Polkadot|DOT",
      midnight: "ミッドナイト|Midnight|NIGHT",
      aptos: "アプトス|Aptos|APT",
      qrl: "QRL|Quantum Resistant Ledger|QRL",
    });
  });
});
