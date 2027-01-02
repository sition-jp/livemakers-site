/* @vitest-environment jsdom */
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { BankLossTable, OpenHaltsTable, ResumedHaltsTable } from "@/components/features/BankHaltsTable";
import type { BankHalt } from "@/lib/features/bank-halts";

const row: BankHalt = {
  event_id: "a-bank",
  bank: "A銀行",
  country: "日本",
  reason: "preventive",
  status: "stopped",
  what_stopped: "アプリ",
  started: "2027-01-01T02:00+09:00",
  resume_planned: "2027-01-03T08:00+09:00",
  sources: [
    { url: "https://bank.example/n", label: "A銀行", kind: "official" },
    { url: "https://news.example/n", label: "B新聞", kind: "press" },
  ],
  checked_on: "2027-01-08",
  unconfirmed_since: "2027-01-07",
};

describe("bank halts tables", () => {
  it("shows what the bank did not disclose, press sources, and an overdue plan", () => {
    const { container } = render(<OpenHaltsTable rows={[row]} generatedAt="2027-01-09T08:00:00+09:00" />);
    const text = container.textContent ?? "";
    for (const part of ["先に閉じた", "止まっている", "公表なし", "B新聞 (報道)", "1/8 確認", "予定の時刻を過ぎた"]) {
      expect(text).toContain(part);
    }
    expect(text).toContain("1/7 から公式ページを確認できていない");
  });

  it("shows how long a resumed bank was closed", () => {
    const { container } = render(
      <ResumedHaltsTable rows={[{ ...row, status: "resumed", resumed: "2027-01-03T08:00+09:00" }]} />,
    );
    expect(container.textContent).toContain("約 2 日 6 時間");
  });

  it("labels a provisional loss", () => {
    const { event_id, bank, country, sources, checked_on } = row;
    const { container } = render(
      <BankLossTable
        rows={[{ event_id, bank, country, sources, checked_on, amount: "約 1 億ユーロ", finality: "provisional" }]}
      />,
    );
    expect(container.textContent).toContain("暫定");
  });
});
