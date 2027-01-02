import type { RestartRow, RestartRowKey } from "@/lib/restart-map/board-feed";

const LABELS: Record<RestartRowKey, { label: string; unit: string }> = {
  net_interest_receipts: { label: "米国の利払い ÷ 税収", unit: "" },
  standing_repo_week_peak: { label: "常設レポの利用 (1 週間の最大)", unit: " 億ドル" },
  stablecoin_m2: { label: "ステーブルコイン ÷ M2", unit: "" },
};

/** "2026-11-30" → "11/30" */
function monthDay(iso: string): string {
  return `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;
}

/**
 * 金融再起動の現在地の枠の数字 (2027-01-02 田平氏 GO)。記事は月 1 回、ここの 3 つの数字は
 * 週 1 回 (土曜の朝) 新しくなる。行ごとに「いつ時点の値か」を添える (公表の遅れが行で違うため)。
 * 号の本文は日本語なので、ここも日本語 (段階の 1 行と同じ)。
 */
export function RestartBoardRows({ rows }: { rows: readonly RestartRow[] }) {
  if (rows.length === 0) return null;
  const checkedOn = rows.map((row) => row.checkedOn).toSorted().at(-1)!;
  return (
    <div
      data-restart-board=""
      className="mt-2 border-t border-border-primary pt-2 text-xs leading-relaxed text-text-secondary"
    >
      <p className="flex items-baseline justify-between gap-2">
        <span className="font-bold text-text-primary">最新の数字</span>
        <span className="text-[11px] text-text-tertiary">{monthDay(checkedOn)} 更新</span>
      </p>
      <dl className="mt-1 space-y-1">
        {rows.map((row) => (
          <div key={row.key} data-restart-row={row.key} className="flex flex-wrap items-baseline gap-x-2">
            <dt>{LABELS[row.key].label}</dt>
            <dd className="ml-auto text-right tabular-nums">
              <span className="font-semibold text-text-primary">
                {row.value}
                {LABELS[row.key].unit}
              </span>
              <span className="ml-1.5 text-[11px] text-text-tertiary">{monthDay(row.asOf)} 時点</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
