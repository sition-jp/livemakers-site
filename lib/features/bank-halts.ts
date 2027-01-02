import { z } from "zod";

import { ARTICLE_BLOB_ORIGIN } from "@/lib/articles/article-inflow-validation.mjs";

/**
 * 特設ページ「銀行の停止と再開」(/features/bank-halts・2026-12-30 田平氏 GO・企画 = core
 * 08_DOCS/knowledge/plans/2026-12-30-lvm-bank-halts-page-plan.md)。
 *
 * 行は SDE の台帳 (livemakers_export/bank_halts.py) から 1 日 1 回届く。回 (#N) の無いページ
 * なので FEATURES には入れず、専用のページと、特集の一覧のカード 1 枚で出す。
 * 点数・順位・「危ない銀行」の印は置かない (企画 1 章)。
 */
export const BANK_HALTS_HREF = "/features/bank-halts";
export const BANK_HALTS_PATHNAME = "livemakers/bank_halts.v1.json";
export const BANK_HALTS_SCHEMA_VERSION = "livemakers_bank_halts_v1";
/** 更新は 1 日 1 回。反映は SDE の合図 (/api/revalidate) が受け持ち、時間は保険 */
export const BANK_HALTS_REVALIDATE_SECONDS = 21600;

export const BANK_HALTS_COPY = {
  titleJa: "銀行の停止と再開",
  leadJa: "止まった理由、残った手段、戻るまでの長さを、公式発表で 1 行ずつ追う。",
  taglineJa: "止まった理由・残った手段・戻るまでの長さ",
} as const;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MOMENT = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2})?[+-]\d{2}:\d{2})?$/;
const text = z.string().min(1);
const moment = z.string().regex(MOMENT);

const common = {
  event_id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  bank: text,
  country: text,
  sources: z
    .array(
      z.object({
        url: z.string().url().startsWith("https://"),
        label: text,
        kind: z.enum(["official", "press"]),
      }),
    )
    .min(1),
  checked_on: z.string().regex(DAY),
  note: text.optional(),
};

const haltSchema = z.object({
  ...common,
  reason: z.enum(["preventive", "suspicious", "attack", "investigating"]),
  status: z.enum(["scheduled", "stopped", "limited", "resumed"]),
  what_stopped: text,
  still_works: text.optional(),
  started: moment,
  resume_planned: moment.optional(),
  resumed: moment.optional(),
  money_impact: text.optional(),
  unconfirmed_since: z.string().regex(DAY).optional(),
});

const lossSchema = z.object({
  ...common,
  amount: text,
  finality: z.enum(["confirmed", "provisional"]),
  compensation: text.optional(),
});

const documentSchema = z.object({
  schema_version: z.literal(BANK_HALTS_SCHEMA_VERSION),
  generated_at: z.string().datetime({ offset: true }),
  halts: z.array(z.unknown()),
  losses: z.array(z.unknown()),
});

export type BankHalt = z.infer<typeof haltSchema>;
export type BankLoss = z.infer<typeof lossSchema>;
export interface BankHalts {
  halts: BankHalt[];
  losses: BankLoss[];
  generatedAt: string | null;
}

export const EMPTY_BANK_HALTS: BankHalts = { halts: [], losses: [], generatedAt: null };

export const REASON_LABEL_JA: Record<BankHalt["reason"], string> = {
  preventive: "先に閉じた",
  suspicious: "不審な動きで止めた",
  attack: "攻撃を受けて止めた",
  investigating: "調査中",
};
export const REASON_NOTE_JA: Record<BankHalt["reason"], string> = {
  preventive: "何も起きていないと説明し、予防を理由に止めた",
  suspicious: "動きを見つけて止めた。侵入は確認されていない",
  attack: "不正アクセスなどの攻撃を、銀行か当局が認めた",
  investigating: "銀行がまだ理由を言い切っていない",
};
export const STATUS_LABEL_JA: Record<BankHalt["status"], string> = {
  scheduled: "これから止まる",
  stopped: "止まっている",
  limited: "一部だけ使える",
  resumed: "戻った",
};

function parseRows<T>(schema: z.ZodType<T, z.ZodTypeDef, unknown>, rows: readonly unknown[]): T[] {
  return rows.flatMap((row) => {
    const parsed = schema.safeParse(row);
    return parsed.success ? [parsed.data] : [];
  });
}

/** 文書の検証。契約に合わない行だけ落とし、ページは生かす */
export function parseBankHalts(raw: unknown): BankHalts | null {
  const document = documentSchema.safeParse(raw);
  if (!document.success) return null;
  return {
    halts: parseRows(haltSchema, document.data.halts),
    losses: parseRows(lossSchema, document.data.losses),
    generatedAt: document.data.generated_at,
  };
}

/**
 * まだ置かれていない (404) ときは空の表 (「準備中」)。通信の失敗や壊れた文書は、ビルド中を
 * 除いて例外にする — 作り直しを中断して、前のページを残す
 */
export async function loadBankHalts(fetcher: typeof fetch = fetch): Promise<BankHalts> {
  try {
    const response = await fetcher(`${ARTICLE_BLOB_ORIGIN}/${BANK_HALTS_PATHNAME}`, {
      next: { revalidate: BANK_HALTS_REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 404) return EMPTY_BANK_HALTS;
    if (!response.ok) throw new Error(`bank-halts HTTP ${response.status}`);
    const parsed = parseBankHalts(await response.json());
    if (!parsed) throw new Error("bank-halts document rejected by the v1 contract");
    return parsed;
  } catch (error) {
    if (process.env.NEXT_PHASE === "phase-production-build") return EMPTY_BANK_HALTS;
    throw error;
  }
}

export function countHalts(halts: readonly BankHalt[]) {
  const open = halts.filter((row) => row.status !== "resumed");
  return {
    scheduled: open.filter((row) => row.status === "scheduled").length,
    stopped: open.filter((row) => row.status === "stopped").length,
    limited: open.filter((row) => row.status === "limited").length,
    resumed: halts.length - open.length,
    /** 上の数と重なる (止まっている行のうち、理由がまだ分からないもの) */
    investigating: open.filter((row) => row.reason === "investigating").length,
  };
}

/** `2027-01-01T02:00+09:00` → 「1/1 2:00」。日本時間でない時刻には「現地」を付ける */
export function formatMoment(value: string): string {
  const [day = "", clock] = value.split("T");
  const [, month, date] = day.split("-").map(Number);
  if (!clock) return `${month}/${date}`;
  return `${month}/${date} ${Number(clock.slice(0, 2))}:${clock.slice(3, 5)}${clock.endsWith("+09:00") ? "" : " (現地)"}`;
}

const HOUR_MS = 60 * 60 * 1000;

/** 止まっていた長さ。両方に時刻があれば時間まで、無ければ日付の差 */
export function formatDuration(started: string, ended: string): string {
  if (started.includes("T") && ended.includes("T")) {
    const hours = Math.round((Date.parse(ended) - Date.parse(started)) / HOUR_MS);
    if (hours < 1) return "1 時間未満";
    if (hours < 24) return `約 ${hours} 時間`;
    const rest = hours % 24;
    return `約 ${Math.floor(hours / 24)} 日${rest ? ` ${rest} 時間` : ""}`;
  }
  const days = Math.round((Date.parse(ended.slice(0, 10)) - Date.parse(started.slice(0, 10))) / (24 * HOUR_MS));
  return days < 1 ? "その日のうち" : `約 ${days} 日`;
}

/** 止める・戻す予定の時刻を過ぎたのに、行がそのまま (日付だけの予定は、その日の終わりまで待つ) */
export function isOverdue(row: BankHalt, generatedAt: string): boolean {
  const plan = row.status === "scheduled" ? row.started : row.resume_planned;
  if (row.status === "resumed" || !plan) return false;
  const planned = plan.includes("T") ? plan : `${plan}T23:59:59+09:00`;
  return Date.parse(planned) < Date.parse(generatedAt);
}

export interface SourcedNote {
  textJa: string;
  sourceLabelJa: string;
  sourceUrl: string;
}

/** 背景の数字 (企画 4 章)。ほかの人が数えた集計は、数え方の違いと日付を必ず添える */
export const BANK_HALTS_BACKGROUND: readonly SourcedNote[] = [
  {
    textJa:
      "銀行が欧州中央銀行に報告したサイバー事案は、2026 年に 90 件。前の年の 45 件から倍になった。監督理事会のトゥオミネン氏は、お金が消えると恐れる必要は無いとしたうえで、遅れや中断への備えを客に求めた。",
    sourceLabelJa: "欧州中央銀行・2026/12/21 公開の取材記事",
    sourceUrl:
      "https://www.bankingsupervision.europa.eu/press/interviews/date/2026/html/ssm.in261221~7ac61f793e.en.html",
  },
  {
    textJa:
      "日本では情報処理推進機構と国家サイバー統括室が、急がないシステムを一時止めることも選択肢の一つに挙げた。銀行だけに向けた文ではない。",
    sourceLabelJa: "IPA・2026/12/17 の注意喚起",
    sourceUrl: "https://www.ipa.go.jp/security/anshin/heads-up/alert20261217.html",
  },
  {
    textJa:
      "民間の集計では、直近 60 日に破られた銀行は 34 か国の 148 行。152 件のうち 79 件は、委託先などを経由していた。予防で止めただけの銀行は入っておらず、このページの行の数とは比べられない。",
    sourceLabelJa: "Daniel Batten 氏の集計・2026/12/29 更新分",
    sourceUrl: "https://batcoinz.com/banks-hacked",
  },
];

/** LiveMakers の読み。事実の表と分けて置く */
export const BANK_HALTS_READING_JA: readonly string[] = [
  "止まることが、守る手段の一つになった。銀行が使えない数日は、壊れた印とは限らない。見るのは、止まった理由、残った手段、戻るまでの長さの 3 つだ。",
  "振込、ATM、カード、引き落としは、同じ銀行でも別々に止まる。道が 1 本残るかどうかで、同じ停止の重さは変わる。止まる時間を前提に、お金の通り道を何本も持つ。LiveMakers はこの組み替えを、金融再起動の一場面として追う。",
];

/** 関連の記事 (カタログに載っているものだけ題つきで出す) */
export const BANK_HALTS_ARTICLE_HREFS: readonly string[] = [];

export const LEAK_CHECK_URL = "https://lifemakers.com/leak-check";
