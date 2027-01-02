import type { ReactNode } from "react";

import { FeatureRailCard, FeatureShelf } from "@/components/features/FeatureCards";
import { LatestArticlesCard } from "@/components/home/LatestArticlesCard";
import { VideoRailCard } from "@/components/videos/VideoRailCard";
import type { LatestArticlesRailData } from "@/lib/articles/latest-articles-rail";

/**
 * 一覧ページの 2 カラム枠 (2026-10-02 田平氏指示)。左 = ページ本体 (children)・
 * 右 = 「最新の記事」20 本 (ホーム右カラム⑤と同じ LatestArticlesCard)。
 * 寸法は記事詳細の右レール (max-w 1200 / 右 360px) と揃える。lg 未満は本体の下へ回る。
 * 行は LatestArticlesCard 側で indexNav (data-index-nav) 付き = 索引扱い。
 * 右の列の並び = 最新の動画 (2026-12-07 田平氏 GO・記事のページと同じく一番上) →
 * 特集のカード → 「特集」の棚 (2027-01-02) → 最新の記事。
 */
export function LatestArticlesRailLayout({
  rail,
  children,
}: {
  rail: LatestArticlesRailData;
  children: ReactNode;
}) {
  return (
    <div
      data-latest-rail-layout=""
      className="mx-auto w-full max-w-[1200px] px-4 py-10 sm:px-6 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-8"
    >
      {children}
      <aside
        data-latest-articles-rail=""
        aria-label={rail.copy.title}
        className="mt-12 min-w-0 lg:mt-0"
      >
        {rail.video ? (
          <div className="mb-6">
            <VideoRailCard {...rail.video} placement="latest" />
          </div>
        ) : null}
        {(rail.features ?? []).map((promo) => (
          <div key={promo.slug} className="mb-6">
            <FeatureRailCard promo={promo} />
          </div>
        ))}
        {rail.featureShelf && rail.featureShelf.length > 0 ? (
          <div className="mb-6">
            <FeatureShelf promos={rail.featureShelf} />
          </div>
        ) : null}
        <LatestArticlesCard articles={rail.articles} copy={rail.copy} videos={rail.videos} />
      </aside>
    </div>
  );
}
