import { formatMonthDayJa } from "@/lib/features/features";
import {
  planStageLabelJa,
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

/** 欄の文言 (messages の features から。{date} {symbol} は置き換え済みの関数で渡す) */
export interface QuantumCellCopy {
  checkedAt: (date: string) => string;
  currency: (symbol: string) => string;
}

/** 日本語の名前の下に添える 1 行:「Bitcoin · 通貨 BTC」(表・カード・チェーンのページで同じ形) */
export function ChainNames({ chain, copy, className }: { chain: ChainStatus; copy: QuantumCellCopy; className?: string }) {
  return (
    <span data-quantum-chain-names="" className={className ?? "block text-[11px] font-normal text-text-tertiary"}>
      <span lang="en">{chain.nameEn}</span>
      {" · "}
      {copy.currency(chain.symbol)}
    </span>
  );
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
          {planStageLabelJa(chain.plan)}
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

/** ロゴの箱の幅 = 高さの 2.5 倍 (全チェーン同じ。正方形も横長の文字ロゴも同じ箱の中に収める) */
export const LOGO_BOX_WIDTH_RATIO = 2.5;

/** ロゴの下地 (全チェーン同じ・明るい色。暗いテーマでも黒いロゴが消えないように) */
const PLATE_CLASS = "inline-flex shrink-0 items-center justify-center rounded-md border border-black/10 bg-white";
const PLATE_BORDER = 1;

/** 下地の外寸 (全チェーン同じ)。ロゴの高さ size から決まる */
export function logoPlateSize(size: number): { width: number; height: number; pad: number; innerWidth: number } {
  const pad = size >= 40 ? 8 : 4;
  const innerWidth = size * LOGO_BOX_WIDTH_RATIO;
  return {
    pad,
    innerWidth,
    width: innerWidth + pad * 2 + PLATE_BORDER * 2,
    height: size + pad * 2 + PLATE_BORDER * 2,
  };
}

/**
 * チェーンのロゴ。下地の外寸は全チェーン同じ (ロゴ用の箱 = 高さ size × 幅 size の 2.5 倍の中に、
 * 縦横比を保って中央に収める。どのチェーンのロゴも大きく見せない)。下地は全チェーン同じ白い色。
 * ファイルの無いチェーンも同じ外寸の空きの箱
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
  /** ロゴの箱の高さ (px) */
  size: number;
}) {
  const plate = logoPlateSize(size);
  const outer = { width: plate.width, height: plate.height };
  return available ? (
    <span
      data-quantum-logo-plate=""
      data-size={`${plate.width}x${plate.height}`}
      className={PLATE_CLASS}
      style={{ ...outer, padding: plate.pad, boxSizing: "border-box" }}
    >
      <span className="block" style={{ width: plate.innerWidth, height: size }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/features/${featureSlug}/logos/${chainKey}.png`}
          alt=""
          height={size}
          className="block h-full w-full object-contain"
        />
      </span>
    </span>
  ) : (
    <span
      data-quantum-logo-empty=""
      data-size={`${plate.width}x${plate.height}`}
      aria-hidden="true"
      className="inline-block shrink-0"
      style={outer}
    />
  );
}
