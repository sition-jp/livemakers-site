/**
 * 状況表のある特集の記事に出す「いつ時点の記事か」の箱 (2026-12-20 田平氏 GO)。
 *
 * 記事は書いた日の一次ソースで確かめた記録なので、本文は後から書き直さない。最新の状況は
 * 特集のページの状況表が受け持つ。記事の冒頭でその分担を読み手に伝え、表へ案内する。
 * 対象 = 特集の回とまとめの記事だけ (関連記事の href では出さない)。
 */
import { FEATURES, featureHref, type FeatureDef } from "./features";

export interface FeatureAsOfNote {
  /** 状況表の節へのリンク (特集のページの #status) */
  statusHref: string;
  /** 記事の公開日 (JST・YYYY-MM-DD) */
  articleDateJst: string;
  /** 状況表の最後の更新日 (JST・YYYY-MM-DD) */
  statusUpdatedJst: string;
}

/** 記事が回かまとめになっている、状況表つきの特集。無ければ null */
export function statusFeatureForArticle(article: { titleJa: string }): FeatureDef | null {
  return (
    FEATURES.find(
      (feature) =>
        feature.statusTable !== undefined &&
        (feature.episodeTitlePattern.test(article.titleJa) ||
          feature.summaryTitlePattern.test(article.titleJa)),
    ) ?? null
  );
}

export function buildFeatureAsOfNote(
  feature: FeatureDef,
  article: { publishedAtJst: string },
  statusUpdatedJst: string,
): FeatureAsOfNote {
  return {
    statusHref: `${featureHref(feature)}#status`,
    articleDateJst: article.publishedAtJst.slice(0, 10),
    statusUpdatedJst,
  };
}
