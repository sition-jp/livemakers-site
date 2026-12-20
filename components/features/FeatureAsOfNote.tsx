import { Link } from "@/i18n/navigation";
import type { FeatureAsOfNote as FeatureAsOfNoteData } from "@/lib/features/as-of-note";
import { formatMonthDayJa } from "@/lib/features/features";

/**
 * 「この記事は M/D 時点の内容です。最新は状況表で」の箱 (2026-12-20 田平氏 GO)。
 * 記事の本文は書いた日の記録のまま残し、最新の状況は特集の状況表へ案内する
 */
export function FeatureAsOfNote({
  note,
  copy,
}: {
  note: FeatureAsOfNoteData;
  copy: { body: (articleDate: string, updated: string) => string; link: string };
}) {
  return (
    <aside
      data-feature-as-of=""
      className="mb-8 rounded-lg border border-border-primary bg-bg-secondary px-4 py-3 text-sm leading-relaxed text-text-secondary"
    >
      <p>
        {copy.body(formatMonthDayJa(note.articleDateJst), formatMonthDayJa(note.statusUpdatedJst))}{" "}
        <Link href={note.statusHref} className="font-bold text-text-primary hover:underline">
          {copy.link}
        </Link>
      </p>
    </aside>
  );
}
