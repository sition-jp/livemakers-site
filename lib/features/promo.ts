import type { ArticleMeta } from "@/lib/articles/article-model";

import {
  FEATURES,
  PROMO_LIMIT,
  activePromoFeatures,
  buildFeatureIndex,
  featureHref,
  isFeaturePromoStarted,
  jstDate,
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
  /** 予定日がすべて過ぎた (渡された記事に回が残っていなくても「全 N 本」と出す) */
  completed?: true;
  /** 回がまだ無いときの 1 行 (無ければ「まもなく」) */
  idleLabelJa?: string;
}

type PromoArticle = Pick<ArticleMeta, "titleJa" | "href" | "publishedAtJst">;

/**
 * 特集 1 つ分のカードの中身 (期間に関係なく作る・特集の一覧のカードもこれを使う)。
 * 記事のページに渡る記事 (rail.json) は新しいものだけで、終わった特集の回は入っていない。
 * 本数を数えると「まもなく」になるので、予定日がすべて過ぎた特集には completed を付ける
 */
export function toFeaturePromo(
  feature: FeatureDef,
  articles: readonly PromoArticle[],
  now: Date = new Date(),
): FeaturePromo {
  const index = buildFeatureIndex(feature, articles);
  const lastPlanned = feature.plannedDates?.at(-1);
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
    ...(lastPlanned && jstDate(now) > lastPlanned ? { completed: true as const } : {}),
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
    .map((feature) => toFeaturePromo(feature, articles, now));
}

/** 特集の置き場所。top = 一番上の大きなカード・shelf = 「最新の記事」のすぐ上の小さな棚 */
export interface FeaturePlacement {
  top: FeaturePromo[];
  shelf: FeaturePromo[];
}

/**
 * 特集を一番上と棚に分ける (2027-01-02 田平氏 GO)。一番上 = 入口の期間の中 (最大 PROMO_LIMIT)・
 * 棚 = 入口の期間が始まった残り全部 (期限なし・FEATURES の順)。どの特集も 1 か所にだけ出る。
 * 日本語以外は両方とも空。特集のページ自身では同じ特集を出さない (exceptSlug)
 */
export function buildFeaturePlacement({
  articles,
  locale,
  now = new Date(),
  exceptSlug = null,
}: {
  articles: readonly PromoArticle[];
  locale: string;
  now?: Date;
  exceptSlug?: string | null;
}): FeaturePlacement {
  if (locale !== "ja") return { top: [], shelf: [] };
  const onTop = new Set(activePromoFeatures(now).map((feature) => feature.slug));
  return {
    top: buildFeaturePromos({ articles, locale, now, exceptSlug }),
    shelf: FEATURES.filter(
      (feature) =>
        isFeaturePromoStarted(feature, now) && !onTop.has(feature.slug) && feature.slug !== exceptSlug,
    ).map((feature) => toFeaturePromo(feature, articles, now)),
  };
}

/**
 * 読んでいる記事の特集 (preferSlug) を、棚にあっても一番上の先頭へ動かす (ブラウザで読む記事の
 * ページ用)。一番上は最大 PROMO_LIMIT のままで、あふれた特集は棚の先頭へ回る
 */
export function preferFeaturePlacement(
  { top, shelf }: FeaturePlacement,
  preferSlug: string | null,
): FeaturePlacement {
  const all = [...top, ...shelf];
  const preferred = preferSlug ? all.find((promo) => promo.slug === preferSlug) : undefined;
  if (!preferred) return { top, shelf };
  const nextTop = [preferred, ...top.filter((promo) => promo !== preferred)].slice(0, PROMO_LIMIT);
  return { top: nextTop, shelf: all.filter((promo) => !nextTop.includes(promo)) };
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
  if (promo.completed || promo.publishedCount >= promo.totalEpisodes) return `全 ${promo.totalEpisodes} 本`;
  if (promo.latestPublishedN === 0) return `全 ${promo.totalEpisodes} 本・まもなく`;
  return `#${promo.latestPublishedN} まで公開中・全 ${promo.totalEpisodes} 本`;
}
