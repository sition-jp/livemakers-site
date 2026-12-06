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

const COLUMNS: readonly { key: ColumnKey; labelJa: string }[] = [
  { key: "signature", labelJa: "署名の方式" },
  { key: "keyExposure", labelJa: "公開鍵が見える場面" },
  { key: "plan", labelJa: "移行の計画" },
  { key: "targetYear", labelJa: "目標の年" },
  { key: "decider", labelJa: "決める人" },
  { key: "latest", labelJa: "最新の動き" },
];

function Cell({ chain, column }: { chain: ChainStatus; column: (typeof COLUMNS)[number] }) {
  const cell: StatusCell = chain[column.key];
  return (
    <td
      data-quantum-cell={column.key}
      className="px-3 py-3 align-top text-sm leading-relaxed text-text-secondary max-md:block max-md:px-0 max-md:py-2"
    >
      <span className="mb-0.5 block text-[11px] font-bold text-text-tertiary md:hidden">{column.labelJa}</span>
      {column.key === "plan" ? (
        <span className="block text-[11px] font-bold text-text-primary">
          {PLAN_STAGE_LABEL_JA[chain.plan.stage]}
        </span>
      ) : null}
      {column.key === "latest" ? (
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
        <span>{formatMonthDayJa(cell.checkedJst)} 時点</span>
      </span>
    </td>
  );
}

export function QuantumStatusTable({
  status,
  featureSlug,
  availableLogoKeys,
}: {
  status: QuantumStatus;
  featureSlug: string;
  availableLogoKeys: ReadonlySet<string>;
}) {
  const chains = [...status.chains].sort((a, b) => a.marketCapRank - b.marketCapRank);
  return (
    <section data-quantum-status="" className="mt-10">
      <h2 className="text-sm font-bold text-text-primary">チェーン別の状況</h2>
      <p data-quantum-meta="" className="mt-1 text-[11px] text-text-tertiary">
        時価総額の順 ({formatMonthDayJa(status.marketCapAsOfJst)} 時点)・表の更新 {formatMonthDayJa(status.updatedJst)}
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full border-collapse text-left max-md:block">
          <thead className="max-md:hidden">
            <tr className="border-y border-border-primary text-[11px] text-text-tertiary">
              <th className="px-3 py-2 font-bold">チェーン</th>
              {COLUMNS.map((column) => (
                <th key={column.key} className="px-3 py-2 font-bold">
                  {column.labelJa}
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
                        alt={chain.nameJa}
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
                {COLUMNS.map((column) => (
                  <Cell key={column.key} chain={chain} column={column} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
