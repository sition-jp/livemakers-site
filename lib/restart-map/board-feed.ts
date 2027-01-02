import { z } from "zod";

import { RESTART_TRACKS, type RestartStages } from "@/lib/restart-map/stages";

/**
 * 金融再起動の現在地の枠 (terminal feed の最上位 `restart`・2027-01-02 田平氏 GO)。
 * 週 1 回 (土曜の朝) の 3 つの数字と、号ごとに確定した段階。
 * SDE `livemakers_export/export_validator.validate_restart` と 1:1。崩れていれば null
 * (枠は数字なし・段階は stages.ts の表だけ、という今までの形で出る)。言葉はサイト側に置く。
 */
export const RESTART_ROW_KEYS = [
  "net_interest_receipts",
  "standing_repo_week_peak",
  "stablecoin_m2",
] as const;
export type RestartRowKey = (typeof RESTART_ROW_KEYS)[number];

export interface RestartRow {
  key: RestartRowKey;
  value: string;
  asOf: string;
  checkedOn: string;
}

export interface RestartBoard {
  rows: RestartRow[];
  /** 号の番号 → 確定した段階 */
  stagesByIssue: Record<number, RestartStages>;
}

const VALUE_RE: Record<RestartRowKey, RegExp> = {
  net_interest_receipts: /^\d{1,2}\.\d{2}%$/,
  standing_repo_week_peak: /^\d{1,3}(,\d{3})*(\.\d)?$/, // 億ドル
  stablecoin_m2: /^\d{1,2}\.\d{2}%$/,
};

const isoDate = z.string().refine((value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}, "ISO date");

const rowSchema = z
  .object({ key: z.enum(RESTART_ROW_KEYS), value: z.string(), asOf: isoDate, checkedOn: isoDate })
  .strict()
  .refine((row) => VALUE_RE[row.key].test(row.value), "bad value")
  .refine((row) => row.asOf <= row.checkedOn, "asOf after checkedOn");

const stage = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);
const stagesSchema = z
  .object(Object.fromEntries(RESTART_TRACKS.map((track) => [track.key, stage])))
  .strict();

const unique = (values: readonly unknown[]) => new Set(values).size === values.length;

const boardSchema = z
  .object({
    schemaVersion: z.literal("livemakers_restart_v0.1"),
    rows: z
      .array(rowSchema)
      .max(RESTART_ROW_KEYS.length)
      .refine((rows) => unique(rows.map((row) => row.key)), "duplicate key"),
    stages: z
      .array(z.object({ issue: z.number().int().min(1), stages: stagesSchema }).strict())
      .max(3)
      .refine((items) => unique(items.map((item) => item.issue)), "duplicate issue"),
  })
  .strict();

export function mapRestartBoard(section: unknown): RestartBoard | null {
  const parsed = boardSchema.safeParse(section);
  if (!parsed.success) return null;
  return {
    rows: parsed.data.rows,
    stagesByIssue: Object.fromEntries(
      parsed.data.stages.map((item) => [item.issue, item.stages as RestartStages]),
    ),
  };
}
