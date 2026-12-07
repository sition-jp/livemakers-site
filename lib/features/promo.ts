import type { ArticleMeta } from "@/lib/articles/article-model";

import {
  activePromoFeature,
  buildFeatureIndex,
  featureHref,
  type FeatureImage,
} from "./features";

/**
 * トップの見出しの横の札・右の列の一番上のカードに出す特集 (2026-12-01 田平氏 GO)。
 * 期間 (promoFromJst〜promoUntilJst) の外・日本語以外では null。期間を持たない特集
 * (量子耐性化の特集など) は札を出さない (activePromoFeature が拾わない)。特集のページ自身では
 * 同じ特集を重ねて出さない (exceptSlug)。
 */
export interface FeaturePromo {
  slug: string;
  href: string;
  titleJa: string;
  taglineJa: string;
  hero: FeatureImage | null;
  /** トップの札の小さな絵 (無ければ hero) */
  thumb: FeatureImage | null;
  totalEpisodes: number;
  publishedCount: number;
  latestPublishedN: number;
  /** 予定日の無い特集 (全体の本数を約束しない)。無ければ予定日のある特集 */
  undated?: true;
}

export function buildFeaturePromo({
  articles,
  locale,
  now = new Date(),
  exceptSlug = null,
}: {
  articles: readonly Pick<ArticleMeta, "titleJa" | "href" | "publishedAtJst">[];
  locale: string;
  now?: Date;
  exceptSlug?: string | null;
}): FeaturePromo | null {
  if (locale !== "ja") return null;
  const feature = activePromoFeature(now);
  if (!feature || feature.slug === exceptSlug) return null;
  const index = buildFeatureIndex(feature, articles);
  return {
    slug: feature.slug,
    href: featureHref(feature),
    titleJa: feature.titleJa,
    taglineJa: feature.taglineJa,
    hero: feature.hero,
    thumb: feature.thumb ?? feature.hero,
    totalEpisodes: index.totalEpisodes,
    publishedCount: index.publishedCount,
    latestPublishedN: index.latestPublishedN,
    ...(feature.plannedDates ? {} : { undated: true as const }),
  };
}

/** 「#3 まで公開中」/「全 20 本」/「12/1 から毎朝」。予定日の無い特集は本数を約束しない */
export function featureProgressLabelJa(promo: FeaturePromo): string {
  if (promo.undated) {
    return promo.latestPublishedN === 0 ? "まもなく" : `#${promo.latestPublishedN} まで公開`;
  }
  if (promo.publishedCount >= promo.totalEpisodes) return `全 ${promo.totalEpisodes} 本`;
  if (promo.latestPublishedN === 0) return `全 ${promo.totalEpisodes} 本・まもなく`;
  return `#${promo.latestPublishedN} まで公開中・全 ${promo.totalEpisodes} 本`;
}
