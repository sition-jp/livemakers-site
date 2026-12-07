import type { ArticleMeta } from "@/lib/articles/article-model";

import {
  activePromoFeatures,
  buildFeatureIndex,
  featureHref,
  type FeatureDef,
  type FeatureImage,
} from "./features";

/**
 * トップの見出しの横の札・右の列のカードに出す特集 (2026-12-01 田平氏 GO・12/7 から 2 つまで)。
 * 期間 (promoFromJst〜promoUntilJst) の外・日本語以外では出さない。特集のページ自身では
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
  /** 回がまだ無いときの 1 行 (無ければ「まもなく」) */
  idleLabelJa?: string;
}

type PromoArticle = Pick<ArticleMeta, "titleJa" | "href" | "publishedAtJst">;

/** 特集 1 つ分のカードの中身 (期間に関係なく作る・特集の一覧のカードもこれを使う) */
export function toFeaturePromo(feature: FeatureDef, articles: readonly PromoArticle[]): FeaturePromo {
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
    ...(feature.promoIdleLabelJa ? { idleLabelJa: feature.promoIdleLabelJa } : {}),
  };
}

/**
 * 右の列に並べる特集のカード (2026-12-07 田平氏: 1 つ → 2 つまで)。期間の外・日本語以外は
 * 空。特集のページ自身では同じ特集を出さない (exceptSlug・ほかの特集は出す)。preferSlug
 * (読んでいる記事の特集) を先頭にする
 */
export function buildFeaturePromos({
  articles,
  locale,
  now = new Date(),
  exceptSlug = null,
  preferSlug = null,
}: {
  articles: readonly PromoArticle[];
  locale: string;
  now?: Date;
  exceptSlug?: string | null;
  preferSlug?: string | null;
}): FeaturePromo[] {
  if (locale !== "ja") return [];
  return activePromoFeatures(now, preferSlug)
    .filter((feature) => feature.slug !== exceptSlug)
    .map((feature) => toFeaturePromo(feature, articles));
}

/** 並べたカードのうち preferSlug の特集を先頭へ (ブラウザで読む記事のページ用・他の順は保つ) */
export function preferFeaturePromo(
  promos: readonly FeaturePromo[],
  preferSlug: string | null,
): FeaturePromo[] {
  if (!preferSlug) return [...promos];
  return promos
    .map((promo, order) => ({ promo, order }))
    .toSorted(
      (a, b) =>
        Number(b.promo.slug === preferSlug) - Number(a.promo.slug === preferSlug) ||
        a.order - b.order,
    )
    .map(({ promo }) => promo);
}

/** 札に出す 1 つ (並びの先頭)。無ければ null */
export function buildFeaturePromo(options: {
  articles: readonly PromoArticle[];
  locale: string;
  now?: Date;
  exceptSlug?: string | null;
}): FeaturePromo | null {
  return buildFeaturePromos(options)[0] ?? null;
}

/** 「#3 まで公開中」/「全 20 本」/「12/1 から毎朝」。予定日の無い特集は本数を約束しない */
export function featureProgressLabelJa(promo: FeaturePromo): string {
  if (promo.undated) {
    if (promo.latestPublishedN === 0) return promo.idleLabelJa ?? "まもなく";
    return `#${promo.latestPublishedN} まで公開`;
  }
  if (promo.publishedCount >= promo.totalEpisodes) return `全 ${promo.totalEpisodes} 本`;
  if (promo.latestPublishedN === 0) return `全 ${promo.totalEpisodes} 本・まもなく`;
  return `#${promo.latestPublishedN} まで公開中・全 ${promo.totalEpisodes} 本`;
}
