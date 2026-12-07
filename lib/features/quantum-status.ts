/**
 * 量子耐性化の特集の「チェーン別の状況表」(設計 = 特集「量子耐性化」)。
 * 事実だけを持つ。点数・等級・順位ラベルの項目は置けない (知らない項目は検証で弾く)。
 * 各セルに 1 本以上の https の出典と確認日 (checkedJst) が要る。
 * parseQuantumStatus は純関数 (テストしやすい)。loadQuantumStatus だけが fs を読む (build 時)。
 */
import fs from "node:fs";
import path from "node:path";

import { QUANTUM_FEATURE_SLUG } from "./quantum-slug";

/** 特集の slug (正本 = quantum-slug.ts・fs を読まないファイル)。 */
export { QUANTUM_FEATURE_SLUG };

export type PlanStage = "none" | "discussion" | "proposed" | "approved" | "implementing" | "live";
export interface SourceLink {
  url: string;
  labelJa: string;
}
export interface StatusCell {
  text: string;
  sources: SourceLink[];
  checkedJst: string; // YYYY-MM-DD
}
export interface ChainStatus {
  key: string;
  nameJa: string;
  /** 英語の名前 (表とページで日本語の名前に併記・2026-12-06 田平氏) */
  nameEn: string;
  /** 通貨の記号 (例: BTC。チェーンの名前と違うことがある: TON の通貨は GRAM) */
  symbol: string;
  /** 記事の題でこのチェーンを拾う別名 (例: ビットコイン → "BTC")。無ければ空 */
  aliases: string[];
  marketCapRank: number;
  signature: StatusCell;
  keyExposure: StatusCell;
  /**
   * stageScopeJa = 段階がチェーンの一部だけに当てはまるときの範囲 (例:「コントラクトの口座だけ」)。
   * 「稼働中」がチェーン全体のことと読まれないように書く (2026-12-06 田平氏)。全体なら無い
   */
  plan: StatusCell & { stage: PlanStage; stageScopeJa?: string };
  targetYear: StatusCell;
  decider: StatusCell;
  /** dateJst = 出来事の日。日付のある出来事が無いチェーンは無い (確認日を出来事の日として出さない) */
  latest: StatusCell & { dateJst?: string };
}
export interface QuantumStatus {
  marketCapAsOfJst: string;
  updatedJst: string;
  chains: ChainStatus[];
}

export const PLAN_STAGE_LABEL_JA: Record<PlanStage, string> = {
  none: "計画なし",
  discussion: "議論中",
  proposed: "提案中",
  approved: "承認済み",
  implementing: "実装中",
  live: "稼働中",
};

const STAGES = Object.keys(PLAN_STAGE_LABEL_JA) as PlanStage[];
/** 範囲の書き添えは短く (欄の頭の 1 行に収める) */
const STAGE_SCOPE_MAX = 20;

/** 段階の表示: 範囲があれば「稼働中 (コントラクトの口座だけ)」 */
export function planStageLabelJa(plan: { stage: PlanStage; stageScopeJa?: string }): string {
  const label = PLAN_STAGE_LABEL_JA[plan.stage];
  return plan.stageScopeJa ? `${label} (${plan.stageScopeJa})` : label;
}
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const KEY_RE = /^[a-z0-9-]+$/;
const ASCII_NAME_RE = /^[\x20-\x7e]+$/;
const SYMBOL_RE = /^[A-Z0-9]{2,6}$/;

/** 題・共有の絵の説明に使う名前:「ビットコイン (Bitcoin・BTC)」 */
export function chainDisplayName(chain: Pick<ChainStatus, "nameJa" | "nameEn" | "symbol">): string {
  return `${chain.nameJa} (${chain.nameEn}・${chain.symbol})`;
}

type Obj = Record<string, unknown>;

function fail(where: string, msg: string): never {
  throw new Error(`quantum-status: ${where}: ${msg}`);
}

function obj(v: unknown, where: string, allowed: readonly string[]): Obj {
  if (typeof v !== "object" || v === null || Array.isArray(v)) fail(where, "object expected");
  const o = v as Obj;
  for (const k of Object.keys(o)) {
    if (!allowed.includes(k)) fail(where, `unknown field "${k}"`);
  }
  return o;
}

function str(o: Obj, k: string, where: string): string {
  const v = o[k];
  if (typeof v !== "string" || v.trim() === "") fail(`${where}.${k}`, "non-empty string expected");
  return v;
}

function date(o: Obj, k: string, where: string): string {
  const v = str(o, k, where);
  // Date.parse は 2026-02-30 を 3 月へ繰り上げるので、往復一致で実在の日付かを確かめる。
  if (!DATE_RE.test(v) || Number.isNaN(Date.parse(v)) || new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) !== v) {
    fail(`${where}.${k}`, "valid date (YYYY-MM-DD) expected");
  }
  return v;
}

const CELL_FIELDS = ["text", "sources", "checkedJst"] as const;

function cell(v: unknown, where: string, extra: readonly string[] = []): { o: Obj; cell: StatusCell } {
  const o = obj(v, where, [...CELL_FIELDS, ...extra]);
  const rawSources = o.sources;
  if (!Array.isArray(rawSources) || rawSources.length < 1) fail(`${where}.sources`, "at least 1 source required");
  const sources = rawSources.map((s, i) => {
    const so = obj(s, `${where}.sources[${i}]`, ["url", "labelJa"]);
    const url = str(so, "url", `${where}.sources[${i}]`);
    if (!url.startsWith("https://")) fail(`${where}.sources[${i}].url`, "https url required");
    return { url, labelJa: str(so, "labelJa", `${where}.sources[${i}]`) };
  });
  return { o, cell: { text: str(o, "text", where), sources, checkedJst: date(o, "checkedJst", where) } };
}

function chain(v: unknown, i: number): ChainStatus {
  const where = `chains[${i}]`;
  const o = obj(v, where, [
    "key", "nameJa", "nameEn", "symbol", "aliases", "marketCapRank", "signature", "keyExposure", "plan", "targetYear", "decider", "latest",
  ]);
  const key = str(o, "key", where);
  if (!KEY_RE.test(key)) fail(`${where}.key`, "lowercase letters, digits, hyphen only");
  const rank = o.marketCapRank;
  if (typeof rank !== "number" || !Number.isInteger(rank) || rank < 1) fail(`${where}.marketCapRank`, "positive integer expected");
  const rawAliases = o.aliases ?? [];
  if (!Array.isArray(rawAliases) || rawAliases.some((a) => typeof a !== "string" || a.trim() === "")) {
    fail(`${where}.aliases`, "array of non-empty strings expected");
  }
  const nameEn = str(o, "nameEn", where);
  if (!ASCII_NAME_RE.test(nameEn)) fail(`${where}.nameEn`, "ASCII only");
  const symbol = str(o, "symbol", where);
  if (!SYMBOL_RE.test(symbol)) fail(`${where}.symbol`, "2-6 uppercase letters or digits");
  const plan = cell(o.plan, `${where}.plan`, ["stage", "stageScopeJa"]);
  const stage = plan.o.stage;
  if (typeof stage !== "string" || !STAGES.includes(stage as PlanStage)) fail(`${where}.plan.stage`, "unknown stage");
  let stageScopeJa: string | undefined;
  if (plan.o.stageScopeJa !== undefined) {
    stageScopeJa = str(plan.o, "stageScopeJa", `${where}.plan`);
    if ([...stageScopeJa].length > STAGE_SCOPE_MAX) fail(`${where}.plan.stageScopeJa`, `at most ${STAGE_SCOPE_MAX} characters`);
  }
  const latest = cell(o.latest, `${where}.latest`, ["dateJst"]);
  return {
    key,
    nameJa: str(o, "nameJa", where),
    nameEn,
    symbol,
    aliases: rawAliases as string[],
    marketCapRank: rank,
    signature: cell(o.signature, `${where}.signature`).cell,
    keyExposure: cell(o.keyExposure, `${where}.keyExposure`).cell,
    plan: { ...plan.cell, stage: stage as PlanStage, ...(stageScopeJa === undefined ? {} : { stageScopeJa }) },
    targetYear: cell(o.targetYear, `${where}.targetYear`).cell,
    decider: cell(o.decider, `${where}.decider`).cell,
    latest: {
      ...latest.cell,
      ...(latest.o.dateJst === undefined ? {} : { dateJst: date(latest.o, "dateJst", `${where}.latest`) }),
    },
  };
}

export function parseQuantumStatus(raw: unknown): QuantumStatus {
  const o = obj(raw, "root", ["marketCapAsOfJst", "updatedJst", "chains"]);
  if (!Array.isArray(o.chains) || o.chains.length < 1) fail("chains", "non-empty array expected");
  const chains = o.chains.map(chain);
  const seen = new Set<string>();
  for (const c of chains) {
    if (seen.has(c.key)) fail("chains", `duplicate key "${c.key}"`);
    seen.add(c.key);
  }
  chains.sort((a, b) => a.marketCapRank - b.marketCapRank);
  return {
    marketCapAsOfJst: date(o, "marketCapAsOfJst", "root"),
    updatedJst: date(o, "updatedJst", "root"),
    chains,
  };
}

export function loadQuantumStatus(): QuantumStatus {
  const file = path.join(process.cwd(), "content", "features", QUANTUM_FEATURE_SLUG, "status.json");
  return parseQuantumStatus(JSON.parse(fs.readFileSync(file, "utf8")));
}
