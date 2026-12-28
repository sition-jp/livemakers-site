import { describe, expect, it } from "vitest";
import { selectTopMovers } from "@/components/home/TopMoversCard";
import type { MarketSnapshotCell } from "@/lib/home/market-snapshot";

const cell = (instrumentId: string, changeLabel: string | null) =>
  ({ instrumentId, nameJa: instrumentId, value: "1", changeLabel, direction: null }) as MarketSnapshotCell;

describe("selectTopMovers", () => {
  it("ranks by absolute change and never lists btc_vol", () => {
    const ids = selectTopMovers([
      cell("btc_vol", "-6.30%"), cell("btc_usd", "-2.08%"), cell("wti", "+4.00%"), cell("gold", null),
    ]).map((item) => item.instrumentId);
    expect(ids).toEqual(["wti", "btc_usd"]);
  });
});
