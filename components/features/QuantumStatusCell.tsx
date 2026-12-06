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

/** ロゴの最大の幅 = 高さの 5 倍 (ソラナ 6.7:1 が読める幅・ミッドナイト 4.6:1 とステラ 3.8:1 は高さいっぱいで出る) */
export const LOGO_MAX_WIDTH_RATIO = 5;

/** ロゴの下地 (全チェーン同じ・明るい色。暗いテーマでも黒いロゴが消えないように) */
const PLATE_CLASS = "inline-flex shrink-0 items-center justify-center rounded-md border border-black/10 bg-white";
const PLATE_BORDER = 1;

/**
 * チェーンのロゴ。全チェーン同じ高さ (size)・幅は自動で、最大 size × 5 まで (横長のロゴも読める)。
 * 全チェーン同じ白い下地 (余白 size/6 ほど・細い枠) の上に置く。ファイルの無いチェーンは
 * 正方形のロゴを置いたときと同じ外寸の空きの箱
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
  const pad = size >= 40 ? 8 : 4;
  const outer = size + pad * 2 + PLATE_BORDER * 2;
  return available ? (
    <span
      data-quantum-logo-plate=""
      className={PLATE_CLASS}
      style={{ padding: pad, boxSizing: "border-box", height: outer }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/features/${featureSlug}/logos/${chainKey}.png`}
        alt=""
        height={size}
        className="object-contain"
        style={{ height: size, width: "auto", maxWidth: size * LOGO_MAX_WIDTH_RATIO }}
      />
    </span>
  ) : (
    <span
      data-quantum-logo-empty=""
      data-size={`${outer}x${outer}`}
      aria-hidden="true"
      className="inline-block shrink-0"
      style={{ width: outer, height: outer }}
    />
  );
}
