import { describe, expect, it } from "vitest";
import {
  GRADIENT_REGIONS,
  REGION_MODULES,
  INDEX_NAV_MODULES,
  SPLIT_MODULES,
  splitVisibilityClass,
} from "@/lib/home/gradient-ledger";

describe("gradient ledger", () => {
  it("defines the three regions in DOM order", () => {
    // 2026-10-26 田平氏 GO (2 回目): スマホ専用の hero 領域を廃止 — スマホは
    // Intelligence Terminal (PC と同じ部品) を先頭に、その下に Daily Intel・12指標。
    expect(GRADIENT_REGIONS).toEqual(["leading", "coincident", "lagging"]);
  });
  it("defines module order per region (doctrine §4 gradient ledger)", () => {
    // 2026-08-14 Phase 3 (田平氏 GO): event-risk を schedule 直下・観測リストを
    // radar-observations として独立・mkt12-reading を lead-article 直下へ。
    // 2026-08-23 田平氏 GO: flash-promotion (昇格ペア) を撤去 — 公開以来一度も
    // ペアが成立しなかった空カード (spec 2026-08-23-terminal-switching-ux-design §D)。
    // 2026-10-09 田平氏 GO (案 A): radar-observations (観測リスト) を flash-list
    // (当日+前日の速報記事) へ置き換え — 同じ位置。
    // 2026-10-09 田平氏 GO: focus を末尾から schedule 直下へ (セッション →
    // 予定 → 注目銘柄チャートを連続させる)。
    // 2026-10-26 田平氏 GO: スマホ専用の Daily Intel 大カード・12指標 小カードを
    // focus の直下 (Intelligence Terminal の下) に置く。
    // 2026-11-23 田平氏 GO (案 A): サイクル予報のカードを速報の一覧の下へ (号が無い日は hidden)。
    // 2026-12-18 田平氏 GO: スマホだけ Deep Dive と最新の動画を 12指標の小カードの直下へ
    // (deep-dive-mobile / video-mobile・PC は右の列のまま)。
    expect(REGION_MODULES.leading).toEqual([
      "session-now", "schedule", "focus", "lead-card-mobile", "mkt12-card-mobile",
      "deep-dive-mobile", "video-mobile",
      "event-risk", "flash-list", "headlines", "cycle-forecast",
    ]);
    // 2026-08-23 田平氏 GO B-1: lead-article + mkt12-reading を morning-desk
    // (「Daily Intel」帯) へ統合し、signal-timeline を前面化。
    // 2026-10-26 田平氏 GO: 8/22 の 2 枚 (lead-article + mkt12-reading) へ戻す。
    // 2026-10-28 田平氏 GO: 資金調達 (funding) を右の列から直近の Signal の直下へ。
    expect(REGION_MODULES.coincident).toEqual([
      "lead-article", "mkt12-reading", "signal-timeline", "funding", "mkt12-tiles",
      "lane-values",
    ]);
    // 2026-10-26 田平氏 GO: スマホでは Event Risk を「最新の記事」の直前に出す
    // (event-risk-mobile = スマホだけの表現・左の event-risk はスマホで非表示)。
    // 2026-10-29 田平氏 GO: 金融再起動の現在地 (restart-map) を記事の枠に加える (新着順に混ぜる)。
    // 2026-12-18 田平氏 GO: スマホだけ 12指標のマス・レーン補完値をページの一番下
    // (最新の記事の後) へ (mkt12-tiles-mobile / lane-values-mobile・PC は中央の列のまま)。
    expect(REGION_MODULES.lagging).toEqual([
      "deep-dive", "atlas-entry", "mkt12-weekend", "weekly-brief", "restart-map", "video", "event-risk-mobile",
      "feature-shelf", "latest-articles", "mkt12-tiles-mobile", "lane-values-mobile", "turning-point-reserved",
    ]);
  });
  it("marks index-nav modules (dedup-exempt)", () => {
    expect(INDEX_NAV_MODULES).toEqual([
      "lead-card-mobile", "mkt12-card-mobile", "deep-dive-mobile",
      "flash-list", "event-risk-mobile",
      "atlas-entry", "mkt12-weekend", "weekly-brief", "restart-map", "funding", "latest-articles",
    ]);
  });
  // 2026-12-18 田平氏 GO: スマホと PC で置き場所を変える部品は「スマホ用」と「PC 用」の
  // 2 つに分ける (doctrine §4 追加規則・CSS の order は使わない)。片方は必ずもう片方の幅で
  // 隠れるので、PC 用を直してもスマホの見た目は動かず、その逆も同じ。
  it("pairs every mobile-only module with its desktop-only counterpart", () => {
    expect(SPLIT_MODULES).toEqual({
      "lead-card-mobile": "lead-article",
      "mkt12-card-mobile": "mkt12-reading",
      "event-risk-mobile": "event-risk",
      "deep-dive-mobile": "deep-dive",
      "video-mobile": "video",
      "mkt12-tiles-mobile": "mkt12-tiles",
      "lane-values-mobile": "lane-values",
    });
    const ledger = GRADIENT_REGIONS.flatMap((region) => [...REGION_MODULES[region]]);
    for (const [mobile, desktop] of Object.entries(SPLIT_MODULES)) {
      expect(ledger, mobile).toContain(mobile);
      expect(ledger, desktop).toContain(desktop);
      expect(splitVisibilityClass(mobile), mobile).toBe("xl:hidden");
      expect(splitVisibilityClass(desktop), desktop).toBe("hidden xl:block");
    }
    // 分けていない部品はどちらの幅でも見える (クラスを足さない)
    expect(splitVisibilityClass("signal-timeline")).toBeUndefined();
  });
});
