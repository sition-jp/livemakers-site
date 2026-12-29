import { afterEach, describe, expect, it, vi } from "vitest";

import {
  BANK_HALTS_SCHEMA_VERSION,
  EMPTY_BANK_HALTS,
  countHalts,
  formatDuration,
  formatMoment,
  isOverdue,
  loadBankHalts,
  parseBankHalts,
  type BankHalt,
} from "@/lib/features/bank-halts";
import { decideRevalidate } from "@/lib/revalidate";

const halt = (over: Partial<BankHalt> = {}): BankHalt => ({
  event_id: "a-bank",
  bank: "A銀行",
  country: "日本",
  reason: "preventive",
  status: "stopped",
  what_stopped: "アプリ",
  started: "2027-01-01T02:00+09:00",
  sources: [{ url: "https://bank.example/n", label: "A銀行", kind: "official" }],
  checked_on: "2027-01-08",
  ...over,
});
const doc = (over: Record<string, unknown> = {}) => ({
  schema_version: BANK_HALTS_SCHEMA_VERSION,
  generated_at: "2027-01-09T08:00:00+09:00",
  halts: [halt()],
  losses: [],
  ...over,
});
const respond = (status: number, body: unknown = null) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

afterEach(() => vi.unstubAllEnvs());

describe("bank halts feed", () => {
  it("drops only the rows that break the contract", () => {
    const parsed = parseBankHalts(doc({ halts: [halt(), halt({ sources: [] }), { event_id: "x" }] }));
    expect(parsed?.halts.map((row) => row.event_id)).toEqual(["a-bank"]);
    expect(parseBankHalts(doc({ schema_version: "v2" }))).toBeNull();
  });

  it("treats a missing file as not started, and a failure as an error that keeps the old page", async () => {
    expect(await loadBankHalts(respond(404))).toBe(EMPTY_BANK_HALTS);
    await expect(loadBankHalts(respond(503))).rejects.toThrow("503");
    await expect(loadBankHalts(respond(200, { broken: true }))).rejects.toThrow("contract");
    vi.stubEnv("NEXT_PHASE", "phase-production-build");
    expect(await loadBankHalts(respond(503))).toBe(EMPTY_BANK_HALTS);
  });

  it("counts investigating rows only while they are open", () => {
    const rows = [
      halt(),
      halt({ status: "limited", reason: "investigating" }),
      halt({ status: "resumed", resumed: "2027-01-03", reason: "investigating" }),
    ];
    expect(countHalts(rows)).toEqual({ scheduled: 0, stopped: 1, limited: 1, resumed: 1, investigating: 1 });
  });

  it("accepts the refresh signal for this page only", () => {
    const decide = (path: string) => decideRevalidate("t", "Bearer t", { paths: [path] });
    expect(decide("/ja/features/bank-halts")).toEqual({ ok: true, paths: ["/ja/features/bank-halts"] });
    expect(decide("/ja/features/other").ok).toBe(false);
    expect(decide("/ja/features/bank-halts/x").ok).toBe(false);
  });
});

describe("dates", () => {
  it.each([
    ["2027-01-01T02:00+09:00", "1/1 2:00"],
    ["2026-12-20", "12/20"],
    ["2026-12-27T09:30+02:00", "12/27 9:30 (現地)"],
  ])("%s", (value, label) => expect(formatMoment(value)).toBe(label));

  it.each([
    ["2027-01-01T02:00+09:00", "2027-01-03T08:00+09:00", "約 2 日 6 時間"],
    ["2027-01-01T00:00+09:00", "2027-01-04T00:00+09:00", "約 3 日"],
    ["2027-01-01T00:00+09:00", "2027-01-01T05:10+09:00", "約 5 時間"],
    ["2026-12-20", "2026-12-24", "約 4 日"],
    ["2026-12-31T19:00+09:00", "2027-01-01", "約 1 日"],
    ["2026-12-27", "2026-12-27", "その日のうち"],
  ])("%s → %s", (from, to, label) => expect(formatDuration(from, to)).toBe(label));

  it("flags a planned resume that has passed, but waits until the end of a date-only plan", () => {
    const now = "2027-01-04T08:00:00+09:00";
    expect(isOverdue(halt({ resume_planned: "2027-01-03T08:00+09:00" }), now)).toBe(true);
    expect(isOverdue(halt({ resume_planned: "2027-01-04" }), now)).toBe(false);
    expect(isOverdue(halt({ status: "scheduled", started: "2027-01-04T07:00+09:00" }), now)).toBe(true);
    expect(isOverdue(halt({ status: "resumed", resumed: "2027-01-03", resume_planned: "2027-01-03" }), now)).toBe(false);
  });
});
