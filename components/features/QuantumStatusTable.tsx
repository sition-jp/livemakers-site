import { Link } from "@/i18n/navigation";
import { formatMonthDayJa } from "@/lib/features/features";
import {
  PLAN_STAGE_LABEL_JA,
  type ChainStatus,
  type QuantumStatus,
  type StatusCell,
} from "@/lib/features/quantum-status";

/**
 * 量子耐性化の特集の状況表。事実だけを並べる (点数・色分け・順位の強調なし。段階は文字のラベルだけ)。
 * 並びは時価総額の順 (基準日は表の上)。全セルに一次ソースのリンクと確かめた日 (M/D 時点)。
 * 狭い画面では CSS だけでチェーンごとのカードに切り替える (列の見出しは各セルの小見出しに回す)。
 * ロゴは全チェーン同じ大きさ。ファイルの無いチェーンは同じ大きさの空きと名前。
 */
const LOGO_SIZE = 32;

type ColumnKey = "signature" | "keyExposure" | "plan" | "targetYear" | "decider" | "latest";

const COLUMN_KEYS: readonly ColumnKey[] = [
  "signature",
  "keyExposure",
  "plan",
  "targetYear",
  "decider",
  "latest",
];

/** 表の文言 (messages の features から。{capDate} {updated} {date} は置き換え済みの関数で渡す) */
export interface QuantumStatusCopy {
  heading: string;
  meta: (capDate: string, updated: string) => string;
  checkedAt: (date: string) => string;
  chain: string;
  columns: Record<ColumnKey, string>;
}

function Cell({ chain, column, label, copy }: { chain: ChainStatus; column: ColumnKey; label: string; copy: QuantumStatusCopy }) {
  const cell: StatusCell = chain[column];
  return (
    <td
      data-quantum-cell={column}
      className="px-3 py-3 align-top text-sm leading-relaxed text-text-secondary max-md:block max-md:px-0 max-md:py-2"
    >
      <span className="mb-0.5 block text-[11px] font-bold text-text-tertiary md:hidden">{label}</span>
      {column === "plan" ? (
        <span className="block text-[11px] font-bold text-text-primary">
          {PLAN_STAGE_LABEL_JA[chain.plan.stage]}
        </span>
      ) : null}
      {column === "latest" ? (
        <span className="block text-[11px] text-text-tertiary">{formatMonthDayJa(chain.latest.dateJst)}</span>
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
    <section data-quantum-status="" className="mt-10">
      <h2 className="text-sm font-bold text-text-primary">{copy.heading}</h2>
      <p data-quantum-meta="" className="mt-1 text-[11px] text-text-tertiary">
        {copy.meta(formatMonthDayJa(status.marketCapAsOfJst), formatMonthDayJa(status.updatedJst))}
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full border-collapse text-left max-md:block">
          <thead className="max-md:hidden">
            <tr className="border-y border-border-primary text-[11px] text-text-tertiary">
              <th className="px-3 py-2 font-bold">{copy.chain}</th>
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
                <th scope="row" className="px-3 py-3 align-top max-md:block max-md:px-0 max-md:py-1">
                  <Link
                    href={`/features/${featureSlug}/${chain.key}`}
                    data-quantum-chain-link=""
                    className="flex items-center gap-2 text-sm font-bold text-text-primary hover:text-accent"
                  >
                    {availableLogoKeys.has(chain.key) ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`/features/${featureSlug}/logos/${chain.key}.png`}
                        alt=""
                        width={LOGO_SIZE}
                        height={LOGO_SIZE}
                        className="shrink-0 object-contain"
                        style={{ width: LOGO_SIZE, height: LOGO_SIZE }}
                      />
                    ) : (
                      <span
                        data-quantum-logo-empty=""
                        data-size={`${LOGO_SIZE}x${LOGO_SIZE}`}
                        aria-hidden="true"
                        className="inline-block shrink-0"
                        style={{ width: LOGO_SIZE, height: LOGO_SIZE }}
                      />
                    )}
                    <span>{chain.nameJa}</span>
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
