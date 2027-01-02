import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { mapRestartBoard } from "@/lib/restart-map/board-feed";
import { restartIssueNumber, restartStageLine } from "@/lib/restart-map/stages";

// SDE livemakers_export/restart_board.py が 2027-01-02 の本物のデータから書いた節
const section = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "tests/fixtures/restart-map/section.json"), "utf8"),
);
const clone = () => structuredClone(section);

describe("restart board feed", () => {
  it("maps the SDE section", () => {
    const board = mapRestartBoard(section)!;
    expect(board.rows.map((row) => [row.key, row.value, row.asOf])).toEqual([
      ["net_interest_receipts", "20.10%", "2026-11-30"],
      ["standing_repo_week_peak", "205", "2026-12-31"],
      ["stablecoin_m2", "1.18%", "2027-01-01"],
    ]);
    expect(board.stagesByIssue[1].legacy_stress).toBe(3);
  });

  it("returns null for anything malformed", () => {
    expect(mapRestartBoard(undefined)).toBeNull();
    const breaks: ((s: ReturnType<typeof clone>) => void)[] = [
      (s) => void (s.extra = 1),
      (s) => void (s.schemaVersion = "v9"),
      (s) => void (s.rows[0].value = "20.10"),
      (s) => void (s.rows[0].asOf = "2026-02-31"),
      (s) => void (s.rows[0].asOf = "2027-01-03"),
      (s) => void s.rows.push(s.rows[0]),
      (s) => void (s.rows[0].key = "other"),
      (s) => void (s.stages[0].stages.payments = 5),
      (s) => void delete s.stages[0].stages.payments,
      (s) => void s.stages.push(s.stages[0]),
    ];
    for (const apply of breaks) {
      const bad = clone();
      apply(bad);
      expect(mapRestartBoard(bad), String(apply)).toBeNull();
    }
  });

  it("ties the stages to an issue by its number, then falls back to the table", () => {
    const stages = { ...mapRestartBoard(section)!.stagesByIssue[1], payments: 2 as const, machine_economy: 2 as const };
    const second = { articleId: "restart-map-20270107-deadbeef", titleJa: "🗺️ 金融再起動の現在地 #2｜見出し" };
    expect(restartIssueNumber(second.titleJa)).toBe(2);
    expect(restartIssueNumber("見出し｜金融再起動の現在地 #12")).toBe(12); // ラベルが後ろの形
    expect(restartIssueNumber("ほかの記事 #2｜見出し")).toBeNull();
    expect(restartStageLine(second, { 2: stages })).toBe("③ 旧システムの負荷 = 緊張 ／ ほか 6 系統は実験");
    expect(restartStageLine(second, { 1: stages })).toBeNull(); // 前の号の段階を付けない
    expect(
      restartStageLine({ articleId: "restart-map-20261026-3539f54e", titleJa: "🗺️ 金融再起動の現在地 #1｜x" }, undefined),
    ).toBe("③ 旧システムの負荷 = 緊張 ／ ほか 6 系統は兆し〜実験");
  });
});
