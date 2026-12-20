import { QuantumCellBody, ChainLogo, ChainNames, COLUMN_KEYS, type ColumnKey } from "@/components/features/QuantumStatusCell";
import { Link } from "@/i18n/navigation";
import { formatMonthDayJa } from "@/lib/features/features";
import type { ChainStatus, QuantumStatus } from "@/lib/features/quantum-status";

/**
 * 量子耐性化の特集の状況表。事実だけを並べる (点数・色分け・順位の強調なし。段階は文字のラベルだけ)。
 * 並びは時価総額の順 (基準日は表の上)。全セルに一次ソースのリンクと確かめた日 (M/D 時点)。
 * 狭い画面では CSS だけでチェーンごとのカードに切り替える (列の見出しは各セルの小見出しに回す)。
 * ロゴは全チェーン同じ外寸の下地 (高さ 24・幅 60 の箱の中に収める)。ファイルの無いチェーンは同じ外寸の空きと名前。
 * 広い画面では表を 1200px 以上にして横に動かし、チェーンの列は左に固定する。
 * チェーンの列は広い画面ではロゴの下に名前 (日本語・英語と通貨の記号) を置き、名前が途中で折れないようにする。
 */
const LOGO_SIZE = 24;

/** 表の文言 (messages の features から。{capDate} {updated} {date} は置き換え済みの関数で渡す) */
export interface QuantumStatusCopy {
  heading: string;
  /** 広い画面で表が横に動くことを伝える 1 行 */
  scrollHint: string;
  /** 横に動く領域の読み上げの名前 */
  scrollLabel: string;
  meta: (capDate: string, updated: string) => string;
  checkedAt: (date: string) => string;
  /** 通貨の記号の前置き (例:「通貨 BTC」) */
  currency: (symbol: string) => string;
  chain: string;
  columns: Record<ColumnKey, string>;
}

function Cell({ chain, column, label, copy }: { chain: ChainStatus; column: ColumnKey; label: string; copy: QuantumStatusCopy }) {
  return (
    <td
      data-quantum-cell={column}
      className="px-3 py-3 align-top text-sm leading-relaxed text-text-secondary max-md:block max-md:px-0 max-md:py-2"
    >
      <span className="mb-0.5 block text-[11px] font-bold text-text-tertiary md:hidden">{label}</span>
      <QuantumCellBody chain={chain} column={column} copy={copy} />
    </td>
  );
}

export function QuantumStatusTable({
  status,
  featureSlug,
  availableLogoKeys,
  copy,
}: {
  status: QuantumStatus;
  featureSlug: string;
  availableLogoKeys: ReadonlySet<string>;
  copy: QuantumStatusCopy;
}) {
  const chains = [...status.chains].sort((a, b) => a.marketCapRank - b.marketCapRank);
  return (
    <section id="status" data-quantum-status="" className="mt-10 scroll-mt-20">
      <h2 className="text-sm font-bold text-text-primary">{copy.heading}</h2>
      <p data-quantum-meta="" className="mt-1 text-[11px] text-text-tertiary">
        {copy.meta(formatMonthDayJa(status.marketCapAsOfJst), formatMonthDayJa(status.updatedJst))}
      </p>
      <p data-quantum-scroll-hint="" className="mt-1 text-[11px] text-text-tertiary max-md:hidden">
        {copy.scrollHint}
      </p>
      {/* 広い画面では表を 1200px 以上にして横に動かす (本文の幅では 7 列が細くなりすぎる)。
          チェーンの列は左に固定 (背景は不透明・ライト/ダークとも) */}
      <div
        data-quantum-scroll=""
        role="region"
        tabIndex={0}
        aria-label={copy.scrollLabel}
        className="mt-3 overflow-x-auto"
      >
        <table className="w-full border-collapse text-left max-md:block md:min-w-[1200px]">
          <thead className="max-md:hidden">
            <tr className="border-y border-border-primary text-[11px] text-text-tertiary">
              <th className="bg-bg-primary px-3 py-2 font-bold md:sticky md:left-0 md:z-10">{copy.chain}</th>
              {COLUMN_KEYS.map((column) => (
                <th key={column} className="px-3 py-2 font-bold">
                  {copy.columns[column]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="max-md:block">
            {chains.map((chain) => (
              <tr
                key={chain.key}
                id={chain.key}
                data-quantum-row=""
                className="border-b border-border-primary max-md:mb-4 max-md:block max-md:rounded-lg max-md:border max-md:bg-bg-secondary max-md:p-3"
              >
                <th
                  scope="row"
                  className="bg-bg-primary px-3 py-3 align-top md:sticky md:left-0 md:z-10 md:w-44 md:min-w-44 max-md:block max-md:bg-transparent max-md:px-0 max-md:py-1"
                >
                  <Link
                    href={`/features/${featureSlug}/${chain.key}`}
                    data-quantum-chain-link=""
                    className="flex items-center gap-2 text-sm font-bold text-text-primary hover:text-accent md:flex-col md:items-start"
                  >
                    <ChainLogo
                      featureSlug={featureSlug}
                      chainKey={chain.key}
                      available={availableLogoKeys.has(chain.key)}
                      size={LOGO_SIZE}
                    />
                    <span>
                      <span className="block">{chain.nameJa}</span>
                      <ChainNames chain={chain} copy={copy} />
                    </span>
                  </Link>
                </th>
                {COLUMN_KEYS.map((column) => (
                  <Cell key={column} chain={chain} column={column} label={copy.columns[column]} copy={copy} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
