import { formatMonthDayJa } from "@/lib/features/features";
import {
  PLAN_STAGE_LABEL_JA,
  type ChainStatus,
  type StatusCell,
} from "@/lib/features/quantum-status";

/** 状況表の 6 欄 (表とチェーンのページで同じ並び・同じ欄) */
export type ColumnKey = "signature" | "keyExposure" | "plan" | "targetYear" | "decider" | "latest";

export const COLUMN_KEYS: readonly ColumnKey[] = [
  "signature",
  "keyExposure",
  "plan",
  "targetYear",
  "decider",
  "latest",
];

/** 欄の文言 (messages の features から。{date} は置き換え済みの関数で渡す) */
export interface QuantumCellCopy {
  checkedAt: (date: string) => string;
}

/** 1 欄の中身: (計画は段階・最新の動きは日付) → 本文 → 一次ソースのリンクと「M/D 時点」 */
export function QuantumCellBody({
  chain,
  column,
  copy,
}: {
  chain: ChainStatus;
  column: ColumnKey;
  copy: QuantumCellCopy;
}) {
  const cell: StatusCell = chain[column];
  return (
    <>
      {column === "plan" ? (
        <span className="block text-[11px] font-bold text-text-primary">
          {PLAN_STAGE_LABEL_JA[chain.plan.stage]}
        </span>
      ) : null}
      {column === "latest" && chain.latest.dateJst ? (
        <span data-quantum-event-date="" className="block text-[11px] text-text-tertiary">
          {formatMonthDayJa(chain.latest.dateJst)}</span>
      ) : null}
      <span className="block">{cell.text}</span>
      <span className="mt-1 block text-[11px] text-text-tertiary">
        {cell.sources.map((source) => (
          <a
            key={source.url}
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mr-2 underline hover:text-accent"
          >
            {source.labelJa}
          </a>
        ))}
        <span>{copy.checkedAt(formatMonthDayJa(cell.checkedJst))}</span>
      </span>
    </>
  );
}

/** ロゴの最大の幅 = 高さの 4 倍 (ソラナなどの横長の文字ロゴが読める幅・これを超えたら箱の中で縮む) */
export const LOGO_MAX_WIDTH_RATIO = 4;

/**
 * チェーンのロゴ。全チェーン同じ高さ (height)・幅は自動で、最大 height × 4 まで (横長のロゴも読める)。
 * ファイルの無いチェーンは同じ高さの正方形の空きの箱
 */
export function ChainLogo({
  featureSlug,
  chainKey,
  available,
  size,
}: {
  featureSlug: string;
  chainKey: string;
  available: boolean;
  /** ロゴの高さ (px) */
  size: number;
}) {
  return available ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/features/${featureSlug}/logos/${chainKey}.png`}
      alt=""
      height={size}
      className="shrink-0 object-contain"
      style={{ height: size, width: "auto", maxWidth: size * LOGO_MAX_WIDTH_RATIO }}
    />
  ) : (
    <span
      data-quantum-logo-empty=""
      data-size={`${size}x${size}`}
      aria-hidden="true"
      className="inline-block shrink-0"
      style={{ width: size, height: size }}
    />
  );
}
