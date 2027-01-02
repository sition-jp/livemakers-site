/**
 * 特集 (2026-12-01 田平氏 GO・設計 = core
 * 08_DOCS/knowledge/specs/2026-12-01-lvm-feature-index-2027-prophecy-design.md)。
 *
 * 特集のページ (/features/<slug>)・一覧 (/features)・メニュー「特集」・トップの見出しの横の札・
 * 右の列の一番上のカードが、この 1 か所の定義を読む。記事は記事のカタログから題の照合で拾うので、
 * 記事が公開されるたびに PR を出す必要はない。
 */
import type { ArticleMeta } from "@/lib/articles/article-model";

import { QUANTUM_FEATURE_SLUG } from "./quantum-slug";

export interface FeatureImage {
  src: string;
  width: number;
  height: number;
  alt: string;
}

/** ページの下の方に出す節 (予言の特集の「答え合わせ」など)。英語のページの文は任意 (無ければ日本語) */
export interface FeatureAnswerSection {
  headingJa: string;
  bodyJa: string;
  headingEn?: string;
  bodyEn?: string;
}

export interface FeatureDef {
  slug: string;
  /** ページの題・札の題 (HTML の文字で出す。絵には焼き込まない) */
  titleJa: string;
  leadJa: string;
  /** 一覧・札に出す 1 行の説明 */
  taglineJa: string;
  /** 田平氏が Midjourney で描いた絵。届くまでは null (藍の地に題の文字で出す) */
  hero: FeatureImage | null;
  /** og:image 用 (1200×630)。null なら hero を使う */
  ogImage: FeatureImage | null;
  /** トップの見出しの横の札の小さな絵 (象徴に寄せた切り抜き)。null なら hero を使う */
  thumb: FeatureImage | null;
  /**
   * 回の数。予定日のある特集はこの数で打ち切る。予定日の無い特集では、いまの見込みの数
   * (表示の「全 N 本」の下限) にすぎず、これを超える番号の回も公開されればそのまま並ぶ
   */
  totalEpisodes: number;
  /**
   * #N の公開予定日 (JST・YYYY-MM-DD)。無い特集 (日付の決まっていない特集) は、
   * 公開済みの回だけを並べる
   */
  plannedDates?: readonly string[];
  /** 回の一覧の見出し。無ければ messages の features.episodesHeading (予言の「20 の予言」) */
  episodesHeadingJa?: string;
  /** 題から回の番号を拾う照合 (1 つ目の捕獲 = 番号・2 つ目 = 見出し) */
  episodeTitlePattern: RegExp;
  /** まとめの記事の照合 (1 つ目の捕獲 = 見出し) */
  summaryTitlePattern: RegExp;
  /**
   * 一番上 (右の列のカード・スマホの札) に出す期間 (JST・両端を含む)。どちらか無ければ出さない。
   * 終わりの目安 = 最後の記事から 2 週間。過ぎた特集は「特集」の棚へ移り、棚に期限は無い
   * (2027-01-02 田平氏 GO)。新しい回や動画が出て上へ戻すときは promoUntilJst を延ばす
   */
  promoFromJst?: string;
  promoUntilJst?: string;
  /**
   * この日 (JST・含む) までは、並べる特集の先頭に立つ (札もこの特集)。過ぎたら FEATURES の
   * 並び順に戻る (2026-12-07 田平氏: 予言は毎朝の公開が続く 12/20 まで先頭)
   */
  promoLeadUntilJst?: string;
  /** 回がまだ 1 本も無いときに札・カードへ出す 1 行 (無ければ「まもなく」) */
  promoIdleLabelJa?: string;
  playlistUrl: string | null;
  /** 本編の動画 (content/videos/<slug>) */
  videoSlugs: readonly string[];
  /** 本編がまだの間に動画の節へ出す 1 行 (null なら出さない) */
  videoNoteJa: string | null;
  /** 答え合わせの節。無い特集 (null / 未設定) はこの節を出さない */
  answerSection?: FeatureAnswerSection | null;
  /** チェーン別の状況表 (量子耐性化の特集)。ページへの表示は別の部品が受け持つ */
  statusTable?: "quantum";
  /** 特集を始める前に出た、同じテーマの関連記事の href */
  relatedArticleHrefs?: readonly string[];
  /** ページ下の注記 */
  noteJa: string;
}

function decemberDates(count: number): string[] {
  return Array.from(
    { length: count },
    (_, index) => `2026-12-${String(index + 1).padStart(2, "0")}`,
  );
}

export const PROPHECY_2027: FeatureDef = {
  slug: "2027-prophecy",
  titleJa: "特集 2027年の予言",
  leadJa:
    "2026 年の出来事から、2027 年を 1 本ずつ言い切る。予言は 20 本。2027 年の年末に、1 本ずつ答え合わせをする。",
  taglineJa: "2026 年の出来事から、2027 年を言い切る 20 の予言",
  // 2026-12-01 田平氏が Midjourney で描いた絵 (プロンプト A「望遠鏡と 20 の光」)
  hero: {
    src: "/features/2027-prophecy/hero.jpg",
    width: 1456,
    height: 816,
    alt: "藍の夜空へ向けた真鍮の望遠鏡と、右上へ弧を描いて並ぶ朱の小さな光。和紙を重ねた丘の上に立っている",
  },
  ogImage: {
    src: "/features/2027-prophecy/og.jpg",
    width: 1200,
    height: 630,
    alt: "藍の夜空へ向けた真鍮の望遠鏡と、右上へ弧を描いて並ぶ朱の小さな光。和紙を重ねた丘の上に立っている",
  },
  thumb: {
    src: "/features/2027-prophecy/thumb.jpg",
    width: 400,
    height: 225,
    alt: "藍の夜空へ向けた真鍮の望遠鏡と、右上へ弧を描いて並ぶ朱の小さな光。和紙を重ねた丘の上に立っている",
  },
  totalEpisodes: 20,
  plannedDates: decemberDates(20),
  episodeTitlePattern: /特集「2027年の予言[＃#](\d{1,2})」\s*(.*)$/,
  summaryTitlePattern: /特集「2027年の予言」まとめ\s*(.*)$/,
  promoFromJst: "2026-12-01",
  // 2027-01-02 田平氏 GO: 1/12 に棚へ (🪦 旧 2027-01-31)
  promoUntilJst: "2027-01-11",
  promoLeadUntilJst: "2026-12-20",
  playlistUrl: "https://www.youtube.com/playlist?list=PLZLPaVCHCNio",
  videoSlugs: ["prophecy-2027-zenpen-money-remade", "prophecy-2027-kohen-ai-worker"],
  videoNoteJa: "本編の動画は 2 本。前編はお金の作り直しにかかわる 10 枚、後編は AI が働き手になる年と国の備えにかかわる 10 枚を読む。",
  answerSection: {
    headingJa: "答え合わせ",
    bodyJa: "2027 年の年末に、20 本の予言を 1 本ずつ採点する。採点の記事が出たら、ここに足す。",
    headingEn: "Scoring",
    bodyEn: "At the end of 2027, each prophecy will be scored. The scoring article will be added here.",
  },
  noteJa:
    "価格・金利・為替・指数の水準は予言しない。予言は構造・政策・技術・普及について書いている。投資の助言ではない。",
};

/**
 * 特集「量子耐性化」(2026-12-06 田平氏 GO)。チェーンごとに量子計算への備えの進み具合を追う。
 * 回数・日付は決めない (公開済みの回だけ並べる)・答え合わせの節なし。
 * 題「量子と暗号資産」と slug `quantum-crypto` は 2026-12-06 田平氏が確定。題を変えるときは
 * titleJa・episodeTitlePattern・summaryTitlePattern を合わせて直す (slug は URL なので変えない)。
 */
export const QUANTUM_CRYPTO: FeatureDef = {
  slug: QUANTUM_FEATURE_SLUG,
  titleJa: "特集 量子と暗号資産",
  leadJa:
    "量子コンピュータが今の署名の仕組みを破れるようになる前に、各チェーンはどう備えるのか。署名の方式・計画の段階・決める人を、チェーンごとに一次の情報で追う。",
  taglineJa: "量子計算への備えを、チェーンごとに追う",
  // 2026-12-07 田平氏が Midjourney で描いた絵 (プロンプト H-C3「ほどけて組み替わる鍵」)
  hero: {
    src: "/features/quantum-crypto/hero.jpg",
    width: 1456,
    height: 816,
    alt: "水色の地に斜めに置かれた銀の古い鍵。鍵の先がシアン・青・琥珀の小さな立方体にほどけ、格子の上で新しい形に組み替わっていく",
  },
  ogImage: {
    src: "/features/quantum-crypto/og.jpg",
    width: 1200,
    height: 630,
    alt: "水色の地に斜めに置かれた銀の古い鍵。鍵の先がシアン・青・琥珀の小さな立方体にほどけ、格子の上で新しい形に組み替わっていく",
  },
  thumb: {
    src: "/features/quantum-crypto/thumb.jpg",
    width: 400,
    height: 225,
    alt: "水色の地に斜めに置かれた銀の古い鍵。鍵の先がシアン・青・琥珀の小さな立方体にほどけ、格子の上で新しい形に組み替わっていく",
  },
  totalEpisodes: 4,
  // 2026-12-07 田平氏: トップ・カテゴリー・記事のページの右の列に出す。
  // 2027-01-02 田平氏 GO: 1/12 に棚へ (🪦 旧 2027-03-31)
  promoFromJst: "2026-12-07",
  promoUntilJst: "2027-01-11",
  promoIdleLabelJa: "19 チェーンの状況表を公開中",
  episodeTitlePattern: /特集「量子と暗号資産[＃#](\d{1,2})」\s*(.*)$/,
  summaryTitlePattern: /特集「量子と暗号資産」まとめ\s*(.*)$/,
  episodesHeadingJa: "特集の記事",
  playlistUrl: null,
  videoSlugs: ["quantum-01-two-clocks"],
  videoNoteJa: "本編の 1 本目。量子の試算と、AI が見つけた弱点を重ねて、暗号の締め切りの全体像を読む。",
  answerSection: null,
  statusTable: "quantum",
  // 量子と暗号資産を扱った公開済みの Signal / Deep Dive (新しい順・2026-12-06 時点)。
  // カタログに無い href は出さない。チェーンのページの記事も、ここと特集の回から拾う
  relatedArticleHrefs: [
    "/articles/deep-dive-20261206-91ca6075",
    "/articles/signal-20261206-892bfcfe",
    "/articles/signal-20261206-582ec09e",
    "/articles/signal-20261206-bd75d1bd",
    "/articles/signal-20261205-c271fe89",
    "/articles/signal-20261205-1962ceb4",
    "/articles/deep-dive-20261205-3a81b7a0",
    "/articles/signal-20261205-3d5c0752",
    "/articles/deep-dive-20261205-5119998f",
    "/articles/signal-20261205-fc1b2a36",
    "/articles/signal-20261204-7e255fd6",
    "/articles/signal-20261204-a75d03d7",
    "/articles/signal-20261204-b50b6907",
    "/articles/signal-20261204-f860b22e",
    "/articles/signal-20261204-789f64aa",
    "/articles/signal-20261204-d48ad374",
    "/articles/signal-20261204-97a19c16",
    "/articles/signal-20261204-8b4b18c4",
    "/articles/signal-20261203-35e7c9fa",
    "/articles/signal-20261203-210c4f2d",
    "/articles/deep-dive-20261201-775569d4",
    "/articles/signal-20261129-21e1f7b8",
    "/articles/signal-20261125-ab1ac86b",
    "/articles/signal-20261124-642bed3e",
    "/articles/signal-20261116-465a5d64",
    "/articles/signal-20261112-bc813141",
    "/articles/signal-20261112-a6f8e427",
    "/articles/signal-20261110-286f8a1f",
    "/articles/deep-dive-20261109-5795a10d",
    "/articles/signal-20261107-ba3a9300",
    "/articles/signal-20261101-405882fe",
    "/articles/signal-20261022-cade8055",
    "/articles/deep-dive-20261019-cfda29a0",
    "/articles/deep-dive-20261019-8c2e310d",
    "/articles/signal-20261018-02e81f4f",
    "/articles/signal-20261017-54143649",
    "/articles/signal-20261017-79be71f7",
    "/articles/deep-dive-20261012-3381fa7a",
    "/articles/signal-20261012-c6891e49",
    "/articles/signal-20261011-f43deb74",
    "/articles/signal-20261011-537a4a26",
    "/articles/signal-20261010-20cccc76",
    "/articles/signal-20260825-85ea446b",
    "/articles/signal-quantum-eo-pqc-2026-06-23",
  ],
  noteJa:
    "表と記事は、それぞれに書いた確認日の時点の内容。各チェーンの計画は変わりうる。投資の助言ではない。",
};

/** 公開中の特集 (一覧の並び順 = 新しい順) */
export const FEATURES: readonly FeatureDef[] = [QUANTUM_CRYPTO, PROPHECY_2027];

export function getFeature(slug: string): FeatureDef | null {
  return FEATURES.find((feature) => feature.slug === slug) ?? null;
}

export function featureHref(feature: Pick<FeatureDef, "slug">): string {
  return `/features/${feature.slug}`;
}

export interface FeatureEpisodeRow {
  n: number;
  plannedDateJst: string;
  /** 公開済みの記事 (無ければ null) */
  article: { href: string; headline: string; publishedAtJst: string } | null;
}

export interface FeatureSummary {
  href: string;
  headline: string;
  publishedAtJst: string;
}

export interface FeatureIndex {
  episodes: FeatureEpisodeRow[];
  summary: FeatureSummary | null;
  publishedCount: number;
  /** 公開済みの回のうち一番大きい番号 (0 = まだ無い) */
  latestPublishedN: number;
  /**
   * 表示に使う全体の本数。予定日のある特集 = totalEpisodes。予定日の無い特集 =
   * totalEpisodes と公開済みの一番大きい番号の大きい方 (回を足しても定義を直さずに済む)
   */
  totalEpisodes: number;
}

/** 特集のページに出す関連記事の本数 (新しい順に先頭から)。チェーンのページは relatedArticleHrefs の全部から拾う */
export const FEATURE_PAGE_RELATED_LIMIT = 12;

/** 記事の題の先頭のラベル (「📡 Signal｜」「🔬 Deep Dive｜」など。｜の前の短い語) を外した見出し */
export function stripTypeLabel(title: string): string {
  const match = /^([^｜\n]{1,30})｜(.+)$/s.exec(title);
  if (!match || /[、。]/.test(match[1]!)) return title;
  return match[2]!.trim() || title;
}

/** 記事の題の先頭のラベル (「🔬 Deep Dive｜」など) を外した見出し */
function cleanHeadline(text: string): string {
  return text.replace(/^[\s｜|・:：-]+/, "").trim();
}

/**
 * カタログの記事から特集の回を組む。同じ番号の記事が 2 本あれば先に公開された方を採る
 * (後から出た訂正版などで行が入れ替わらないように)。予定日のある特集はまだの回も含めて
 * totalEpisodes 行 (それを超える番号は捨てる)・予定日の無い特集は公開済みの回をすべて番号順に
 * (totalEpisodes で打ち切らない。番号の上限は題の照合の 2 桁まで)。
 */
export function buildFeatureIndex(
  feature: FeatureDef,
  articles: readonly Pick<ArticleMeta, "titleJa" | "href" | "publishedAtJst">[],
): FeatureIndex {
  const plannedDates = feature.plannedDates;
  const byN = new Map<number, FeatureEpisodeRow["article"]>();
  let summary: FeatureSummary | null = null;
  for (const article of articles) {
    const episode = feature.episodeTitlePattern.exec(article.titleJa);
    if (episode) {
      const n = Number(episode[1]);
      if (n < 1 || (plannedDates && n > feature.totalEpisodes)) continue;
      const current = byN.get(n);
      if (!current || article.publishedAtJst < current.publishedAtJst) {
        byN.set(n, {
          href: article.href,
          headline: cleanHeadline(episode[2] ?? "") || article.titleJa,
          publishedAtJst: article.publishedAtJst,
        });
      }
      continue;
    }
    const summaryMatch = feature.summaryTitlePattern.exec(article.titleJa);
    if (summaryMatch && (!summary || article.publishedAtJst < summary.publishedAtJst)) {
      summary = {
        href: article.href,
        headline: cleanHeadline(summaryMatch[1] ?? "") || article.titleJa,
        publishedAtJst: article.publishedAtJst,
      };
    }
  }
  const episodes: FeatureEpisodeRow[] = plannedDates
    ? Array.from({ length: feature.totalEpisodes }, (_, index) => {
        const n = index + 1;
        return { n, plannedDateJst: plannedDates[index] ?? "", article: byN.get(n) ?? null };
      })
    : Array.from(byN.keys())
        .sort((a, b) => a - b)
        .map((n) => ({ n, plannedDateJst: "", article: byN.get(n) ?? null }));
  const published = episodes.filter((row) => row.article !== null);
  const latestPublishedN = published.reduce((max, row) => Math.max(max, row.n), 0);
  return {
    episodes,
    summary,
    publishedCount: published.length,
    latestPublishedN,
    totalEpisodes: plannedDates ? feature.totalEpisodes : Math.max(feature.totalEpisodes, latestPublishedN),
  };
}

/** いまの JST の日付 (YYYY-MM-DD) */
export function jstDate(now: Date = new Date()): string {
  return new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** トップの札・右の列のカードを出す期間の中か (JST の日付で両端を含む) */
export function isFeaturePromoActive(feature: FeatureDef, now: Date = new Date()): boolean {
  const { promoFromJst, promoUntilJst } = feature;
  // 期間の無い特集は札を出さない
  if (!promoFromJst || !promoUntilJst) return false;
  const today = jstDate(now);
  return today >= promoFromJst && today <= promoUntilJst;
}

/** 右の列に並べる特集の上限 (2026-12-07 田平氏: 1 つ → 2 つまで。多いと「最新の記事」が遠くなる) */
export const PROMO_LIMIT = 2;

/**
 * 右の列に並べる特集 (期間中のもの・最大 PROMO_LIMIT)。並びは
 * 1) preferSlug (読んでいる記事の特集) 2) promoLeadUntilJst の中の特集 3) FEATURES の順。
 */
export function activePromoFeatures(
  now: Date = new Date(),
  preferSlug: string | null = null,
): FeatureDef[] {
  const today = jstDate(now);
  const rank = (feature: FeatureDef): number => {
    if (preferSlug && feature.slug === preferSlug) return 0;
    if (feature.promoLeadUntilJst && today <= feature.promoLeadUntilJst) return 1;
    return 2;
  };
  return FEATURES.filter((feature) => isFeaturePromoActive(feature, now))
    .map((feature, order) => ({ feature, order }))
    .toSorted((a, b) => rank(a.feature) - rank(b.feature) || a.order - b.order)
    .slice(0, PROMO_LIMIT)
    .map(({ feature }) => feature);
}

/** 入口の期間が始まっているか (始まる前の特集は棚にも出さない) */
export function isFeaturePromoStarted(feature: FeatureDef, now: Date = new Date()): boolean {
  return Boolean(feature.promoFromJst) && jstDate(now) >= feature.promoFromJst!;
}

/** 札に出す 1 つ = 並びの先頭 (期間外なら null) */
export function activePromoFeature(now: Date = new Date()): FeatureDef | null {
  return activePromoFeatures(now)[0] ?? null;
}

/**
 * 記事がどの特集の記事か (回の題・まとめの題・関連記事の href)。どれでもなければ null。
 * 記事のページで、その特集のカードを先頭にするのに使う
 */
export function featureSlugForArticle(article: { titleJa: string; href: string }): string | null {
  const found = FEATURES.find(
    (feature) =>
      feature.episodeTitlePattern.test(article.titleJa) ||
      feature.summaryTitlePattern.test(article.titleJa) ||
      (feature.relatedArticleHrefs ?? []).includes(article.href),
  );
  return found?.slug ?? null;
}

/** 「12/5」の形 */
export function formatMonthDayJa(dateJst: string): string {
  const [, month, day] = dateJst.split("-");
  return `${Number(month)}/${Number(day)}`;
}
