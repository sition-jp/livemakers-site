import { getTranslations } from "next-intl/server";

import type {
  LatestArticlesCopy,
  LatestVideoRows,
} from "@/components/home/LatestArticlesCard";
import {
  ARTICLE_FAMILIES,
  type ArticleFamily,
  type ArticleMeta,
} from "@/lib/articles/article-model";
import { loadPublicArticleInflowCatalog } from "@/lib/articles/article-inflow-feed";
import { selectLatestArticles } from "@/lib/articles/latest-articles";
import { resolveTodayJst } from "@/lib/home/resolve-today";
import { buildFeaturePlacement, type FeaturePromo } from "@/lib/features/promo";
import { getLatestPostedVideo, getPostedVideoCards } from "@/lib/videos";
import type { VideoRailCardProps } from "@/components/videos/VideoRailCard";

export interface LatestArticlesRailData {
  articles: ArticleMeta[];
  copy: LatestArticlesCopy;
  /** YouTube に上がった動画の記事 (2026-10-31 田平氏 GO・公開日時で記事に混ぜる) */
  videos: LatestVideoRows;
  /** 右の列の上の特集のカード (2026-12-01 田平氏 GO・12/7 から 2 つまで・期間の外・日本語以外では空) */
  features?: FeaturePromo[];
  /** 「特集」の棚 (2027-01-02 田平氏 GO・「最新の記事」のすぐ上) */
  featureShelf?: FeaturePromo[];
  /**
   * 右の列の一番上の「最新の動画」(2026-12-07 田平氏 GO・記事のページと同じ位置)。
   * YouTube に上がった回が無いとき・動画の一覧のページでは null
   */
  video?: Omit<VideoRailCardProps, "placement"> | null;
}

/**
 * 一覧ページ右レール「最新の記事」のデータ (2026-10-02 田平氏指示)。
 * ホーム右カラム⑤と同じ 20 本・同じ見出し・同じ lanes タグ。選定は
 * selectLatestArticles に一本化し、記事の時計は実 JST 今日 (ホームと同じ)。
 * catalog を既に読んだページは articles を渡す (二重 fetch を避ける)。
 */
export async function loadLatestArticlesRail({
  locale,
  articles,
  exceptFeatureSlug = null,
  showVideo = true,
}: {
  locale: string;
  articles?: readonly ArticleMeta[];
  /** 特集のページ自身では同じ特集のカードを出さない */
  exceptFeatureSlug?: string | null;
  /** 動画の一覧のページでは「最新の動画」の囲みを出さない (一覧そのものが動画) */
  showVideo?: boolean;
}): Promise<LatestArticlesRailData> {
  const catalogArticles =
    articles ?? (await loadPublicArticleInflowCatalog()).articles;
  const tHome = await getTranslations({ locale, namespace: "home" });
  const tArticles = await getTranslations({ locale, namespace: "articles" });
  const tVideos = await getTranslations({ locale, namespace: "videos" });
  const familyLabels = Object.fromEntries(
    ARTICLE_FAMILIES.map((family) => [family, tArticles(`family.${family}`)]),
  ) as Record<ArticleFamily, string>;

  const latestVideo = showVideo ? getLatestPostedVideo() : null;
  const placement = buildFeaturePlacement({
    articles: catalogArticles,
    locale,
    exceptSlug: exceptFeatureSlug,
  });

  return {
    articles: selectLatestArticles(
      catalogArticles,
      resolveTodayJst(new Date()),
    ),
    videos: { items: getPostedVideoCards(), label: tVideos("rowLabel") },
    video: latestVideo
      ? {
          video: latestVideo,
          heading: tVideos("railLatestHeading"),
          watchLabel: tVideos("railWatch"),
        }
      : null,
    features: placement.top,
    featureShelf: placement.shelf,
    copy: {
      title: tHome("gradient.latestTitle"),
      familyLabels,
      laneLabels: {
        macro: tHome("lanes.macro"),
        crypto: tHome("lanes.crypto"),
        rwa: tHome("lanes.rwa"),
      },
    },
  };
}
