import { Link } from "@/i18n/navigation";
import { FamilyBadge } from "@/components/articles/FamilyBadge";
import type { ArticleMeta } from "@/lib/articles/article-model";
import { FAMILY_COLORS } from "./ArticleRow";

/**
 * 小サムネ付きの記事行 (2026-08-14 Phase 3b 田平氏要望)。
 * 直近の Signal 全行と Deep Dive の題名行で共用する。サムネ未検証/無しの
 * 記事は family 色のグラデーション帯で枠を保つ (CLS ゼロ・ArticleThumbnail
 * と同じ判断)。`indexNav` は ArticleRow と同じ dedup 免除の意味論。
 * `summaryJa` を渡した行だけ、題名の下に要約 (2 行まで) を出す。文字がサムネより
 * 高くなるので、サムネは題名の上端にそろえる (2026-12-12 田平氏 GO・12指標の行)。
 */
export function ArticleThumbRow({
  article,
  familyLabel,
  indexNav = false,
  trackArticleId = true,
  summaryJa,
}: {
  article: ArticleMeta;
  familyLabel: string;
  indexNav?: boolean;
  /** false = data-article-id を付けない (スマホ専用カードは id を持たない・gate 6) */
  trackArticleId?: boolean;
  summaryJa?: string;
}) {
  return (
    <Link
      href={article.href}
      data-article-id={trackArticleId ? article.articleId : undefined}
      data-index-nav={indexNav ? "" : undefined}
      data-thumb-row
      className={`group flex ${summaryJa ? "items-start" : "items-center"} gap-3 border-b border-border-primary px-3 py-2.5 text-left transition-colors hover:bg-bg-tertiary`}
    >
      <span className="w-24 shrink-0 overflow-hidden rounded">
        {article.thumbnailUrl ? (
          // Blob origin は next/image の許可リスト外運用のため素の img
          // (ArticleThumbnail と同じ判断)
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={article.thumbnailUrl}
            alt={article.titleJa}
            width={160}
            height={90}
            className="aspect-[16/9] h-auto w-full object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            className="block aspect-[16/9] w-full opacity-80"
            style={{
              background: `linear-gradient(120deg, ${FAMILY_COLORS[article.family]}, transparent)`,
            }}
          />
        )}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-text-primary group-hover:underline">
          {article.titleJa}
        </span>
        {summaryJa ? (
          <span
            data-thumb-row-summary
            className="mt-1 line-clamp-2 text-xs leading-relaxed text-text-secondary"
          >
            {summaryJa}
          </span>
        ) : null}
        <span className="mt-1.5 flex flex-wrap items-center gap-2">
          <FamilyBadge
            family={article.family}
            label={familyLabel}
            className="rounded-sm border px-1.5 py-0.5 text-[9px] font-bold tracking-label"
            style={{
              borderColor: FAMILY_COLORS[article.family],
              color: FAMILY_COLORS[article.family],
            }}
          />
          <time dateTime={article.publishedAtJst} className="whitespace-nowrap font-mono text-[10px] text-text-tertiary">
            {article.publishedLabel}
          </time>
        </span>
      </span>
    </Link>
  );
}
