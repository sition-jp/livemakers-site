import type { ReactNode } from "react";

import {
  REASON_LABEL_JA,
  STATUS_LABEL_JA,
  formatDuration,
  formatMoment,
  isOverdue,
  type BankHalt,
  type BankLoss,
} from "@/lib/features/bank-halts";

/**
 * 「銀行の停止と再開」の表。事実だけを並べる (点数・順位・色での危険度なし)。
 * 狭い画面では CSS だけで 1 行 = 1 枚のカードに切り替える (QuantumStatusTable と同じ作り)。
 */
const UNDISCLOSED = "公表なし";

interface Column<Row> {
  key: string;
  label: string;
  cell: (row: Row) => ReactNode;
}

function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="inline-block whitespace-nowrap rounded border border-border-primary px-1.5 py-0.5 text-[11px] font-bold leading-tight text-text-primary">
      {children}
    </span>
  );
}

function Small({ children }: { children: ReactNode }) {
  return <span className="mt-1 block text-[11px] text-text-tertiary">{children}</span>;
}

function Sources({ row }: { row: BankHalt | BankLoss }) {
  const unconfirmed = "unconfirmed_since" in row ? row.unconfirmed_since : undefined;
  return (
    <>
      {row.sources.map((source) => (
        <a
          key={source.url}
          href={source.url}
          target="_blank"
          rel="noopener noreferrer"
          className="block text-accent hover:underline"
        >
          {source.label}
          {source.kind === "press" ? " (報道)" : ""}
        </a>
      ))}
      <Small>{formatMoment(row.checked_on)} 確認</Small>
      {unconfirmed ? <Small>{formatMoment(unconfirmed)} から公式ページを確認できていない</Small> : null}
    </>
  );
}

function Table<Row extends BankHalt | BankLoss>({
  id,
  label,
  rows,
  columns,
}: {
  id: string;
  label: string;
  rows: readonly Row[];
  columns: readonly Column<Row>[];
}) {
  return (
    <div
      role="region"
      tabIndex={0}
      aria-label={`${label}の表 (横にスクロールできます)`}
      className="mt-3 overflow-x-auto"
    >
      <table data-bank-table={id} className="w-full border-collapse text-left max-md:block md:min-w-[700px]">
        <thead className="max-md:hidden">
          <tr className="border-y border-border-primary text-[11px] text-text-tertiary">
            <th className="bg-bg-primary px-3 py-2 font-bold md:sticky md:left-0 md:z-10">銀行</th>
            {columns.map((column) => (
              <th key={column.key} className="px-3 py-2 font-bold">
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="max-md:block">
          {rows.map((row) => (
            <tr
              key={row.event_id}
              id={row.event_id}
              data-bank-row=""
              className="scroll-mt-20 border-b border-border-primary max-md:mb-4 max-md:block max-md:rounded-lg max-md:border max-md:bg-bg-secondary max-md:p-3"
            >
              <th
                scope="row"
                className="bg-bg-primary px-3 py-3 align-top text-sm font-bold text-text-primary md:sticky md:left-0 md:z-10 md:w-32 md:min-w-32 max-md:block max-md:bg-transparent max-md:px-0 max-md:py-1"
              >
                {row.bank}
                <span className="mt-0.5 block text-[11px] font-normal text-text-tertiary">{row.country}</span>
              </th>
              {columns.map((column) => (
                <td
                  key={column.key}
                  data-bank-cell={column.key}
                  className="px-3 py-3 align-top text-sm leading-relaxed text-text-secondary max-md:block max-md:px-0 max-md:py-1.5"
                >
                  <span className="mb-0.5 block text-[11px] font-bold text-text-tertiary md:hidden">
                    {column.label}
                  </span>
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const reason: Column<BankHalt> = {
  key: "reason",
  label: "理由",
  cell: (row) => (
    <>
      <Badge>{REASON_LABEL_JA[row.reason]}</Badge>
      {row.note ? <Small>{row.note}</Small> : null}
      <Small>客のお金への影響: {row.money_impact ?? UNDISCLOSED}</Small>
    </>
  ),
};
const stopped: Column<BankHalt> = { key: "stopped", label: "止まったもの", cell: (row) => row.what_stopped };
const works: Column<BankHalt> = { key: "works", label: "残ったもの", cell: (row) => row.still_works ?? UNDISCLOSED };
const sources = { key: "sources", label: "出典・確認日", cell: (row: BankHalt | BankLoss) => <Sources row={row} /> };

/** 表① いま止まっている・絞っている */
export function OpenHaltsTable({ rows, generatedAt }: { rows: readonly BankHalt[]; generatedAt: string }) {
  const period: Column<BankHalt> = {
    key: "period",
    label: "いま・期間",
    cell: (row) => (
      <>
        <Badge>{STATUS_LABEL_JA[row.status]}</Badge>
        <span className="mt-1 block">{formatMoment(row.started)} から</span>
        <span className="block">
          {row.resume_planned ? `${formatMoment(row.resume_planned)} に再開の予定` : "再開の予定は公表なし"}
        </span>
        {isOverdue(row, generatedAt) ? <Small>予定の時刻を過ぎた。公式の続報はまだ確かめられていない</Small> : null}
      </>
    ),
  };
  return (
    <Table id="open" label="止まっている銀行" rows={rows} columns={[reason, stopped, works, period, sources]} />
  );
}

/** 表② 戻った銀行 */
export function ResumedHaltsTable({ rows }: { rows: readonly BankHalt[] }) {
  const period: Column<BankHalt> = {
    key: "period",
    label: "止まっていた長さ",
    cell: (row) =>
      row.resumed ? (
        <>
          <span className="block font-bold text-text-primary">{formatDuration(row.started, row.resumed)}</span>
          <span className="block">
            {formatMoment(row.started)} 〜 {formatMoment(row.resumed)}
          </span>
        </>
      ) : null,
  };
  return (
    <Table id="resumed" label="戻った銀行" rows={rows} columns={[reason, stopped, works, period, sources]} />
  );
}

/** 表③ お金を取られた銀行 */
export function BankLossTable({ rows }: { rows: readonly BankLoss[] }) {
  const columns: Column<BankLoss>[] = [
    {
      key: "amount",
      label: "金額",
      cell: (row) => (
        <>
          <span className="block font-bold text-text-primary">{row.amount}</span>
          <Badge>{row.finality === "confirmed" ? "確定" : "暫定"}</Badge>
          {row.note ? <Small>{row.note}</Small> : null}
        </>
      ),
    },
    { key: "compensation", label: "補償の発表", cell: (row) => row.compensation ?? UNDISCLOSED },
    sources,
  ];
  return <Table id="losses" label="お金を取られた銀行" rows={rows} columns={columns} />;
}
