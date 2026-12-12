import { describe, expect, it } from "vitest";

import { firstSentenceJa } from "@/lib/home/first-sentence";

describe("firstSentenceJa", () => {
  it("returns the text up to the first full stop", () => {
    expect(firstSentenceJa("原油が1割強下げた。WTIは$90.137へ。")).toBe("原油が1割強下げた。");
  });

  it("does not cut at a decimal point", () => {
    expect(firstSentenceJa("金利は4.88%へ13bp下げた。株も下げた。")).toBe("金利は4.88%へ13bp下げた。");
  });

  it("does not cut inside a quotation", () => {
    expect(firstSentenceJa("議長は「急がない。」と述べた。株は上げた。")).toBe(
      "議長は「急がない。」と述べた。",
    );
  });

  it("returns the whole text when there is no full stop", () => {
    expect(firstSentenceJa(" 米10年金利が低下 ")).toBe("米10年金利が低下");
  });

  it("returns undefined for a missing or blank text", () => {
    expect(firstSentenceJa(undefined)).toBeUndefined();
    expect(firstSentenceJa("  ")).toBeUndefined();
  });
});
