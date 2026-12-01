/**
 * 特集 (2026-12-01 田平氏 GO・設計 = core
 * 08_DOCS/knowledge/specs/2026-12-01-lvm-feature-index-2027-prophecy-design.md)。
 *
 * 特集のページ (/features/<slug>)・一覧 (/features)・メニュー「特集」・トップの見出しの横の札・
 * 右の列の一番上のカードが、この 1 か所の定義を読む。記事は記事のカタログから題の照合で拾うので、
 * 記事が公開されるたびに PR を出す必要はない。
 */
import type { ArticleMeta } from "@/lib/articles/article-model";

export interface FeatureImage {
  src: string;
  width: number;
  height: number;
  alt: string;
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
  totalEpisodes: number;
  /** #N の公開予定日 (JST・YYYY-MM-DD) */
  plannedDates: readonly string[];
  /** 題から回の番号を拾う照合 (1 つ目の捕獲 = 番号・2 つ目 = 見出し) */
  episodeTitlePattern: RegExp;
  /** まとめの記事の照合 (1 つ目の捕獲 = 見出し) */
  summaryTitlePattern: RegExp;
  /** トップの札・右の列のカードを出す期間 (JST・両端を含む) */
  promoFromJst: string;
  promoUntilJst: string;
  playlistUrl: string | null;
  /** 本編の動画 (content/videos/<slug>) */
  videoSlugs: readonly string[];
  /** 本編がまだの間に動画の節へ出す 1 行 (null なら出さない) */
  videoNoteJa: string | null;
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
  promoUntilJst: "2027-01-31",
  playlistUrl: "https://www.youtube.com/playlist?list=PLZLPaVCHCNio",
  videoSlugs: [],
  videoNoteJa: "本編の動画は、前編 (#1〜#10) を 12 月 12 日、後編 (#11〜#20) を 12 月 26 日に公開する予定。",
  noteJa:
    "価格・金利・為替・指数の水準は予言しない。予言は構造・政策・技術・普及について書いている。投資の助言ではない。",
};

/** 公開中の特集 (一覧の並び順 = 新しい順) */
export const FEATURES: readonly FeatureDef[] = [PROPHECY_2027];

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
}

/** 記事の題の先頭のラベル (「🔬 Deep Dive｜」など) を外した見出し */
function cleanHeadline(text: string): string {
  return text.replace(/^[\s｜|・:：-]+/, "").trim();
}

/**
 * カタログの記事から特集の 20 回を組む。同じ番号の記事が 2 本あれば先に公開された方を採る
 * (後から出た訂正版などで行が入れ替わらないように)。
 */
export function buildFeatureIndex(
  feature: FeatureDef,
  articles: readonly Pick<ArticleMeta, "titleJa" | "href" | "publishedAtJst">[],
): FeatureIndex {
  const byN = new Map<number, FeatureEpisodeRow["article"]>();
  let summary: FeatureSummary | null = null;
  for (const article of articles) {
    const episode = feature.episodeTitlePattern.exec(article.titleJa);
    if (episode) {
      const n = Number(episode[1]);
      if (n < 1 || n > feature.totalEpisodes) continue;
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
  const episodes = Array.from({ length: feature.totalEpisodes }, (_, index) => {
    const n = index + 1;
    return {
      n,
      plannedDateJst: feature.plannedDates[index] ?? "",
      article: byN.get(n) ?? null,
    };
  });
  const published = episodes.filter((row) => row.article !== null);
  return {
    episodes,
    summary,
    publishedCount: published.length,
    latestPublishedN: published.reduce((max, row) => Math.max(max, row.n), 0),
  };
}

/** いまの JST の日付 (YYYY-MM-DD) */
export function jstDate(now: Date = new Date()): string {
  return new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** トップの札・右の列のカードを出す期間の中か (JST の日付で両端を含む) */
export function isFeaturePromoActive(feature: FeatureDef, now: Date = new Date()): boolean {
  const today = jstDate(now);
  return today >= feature.promoFromJst && today <= feature.promoUntilJst;
}

/** 札・カードに出す「いま出しているもの」1 つ (期間外なら null) */
export function activePromoFeature(now: Date = new Date()): FeatureDef | null {
  return FEATURES.find((feature) => isFeaturePromoActive(feature, now)) ?? null;
}

/** 「12/5」の形 */
export function formatMonthDayJa(dateJst: string): string {
  const [, month, day] = dateJst.split("-");
  return `${Number(month)}/${Number(day)}`;
}
