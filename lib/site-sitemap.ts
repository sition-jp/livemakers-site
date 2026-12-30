import type { MetadataRoute } from "next";

import { loadPublicArticleInflowCatalog } from "@/lib/articles/article-inflow-feed";
import { fetchArticleTopicIndex } from "@/lib/articles/article-inflow-v2";
import { SERIES_SLUGS } from "@/lib/articles/article-model";
import { escapeXml } from "@/lib/articles/xml-escape";
import { isSearchIndexableArticle, isSearchIndexableFamily } from "@/lib/articles/search-visibility";
import { OUTLOOK_HREF } from "@/lib/future-map-outlook";
import { SITE_URL } from "@/lib/site";
import { videoSeriesHref } from "@/lib/video-series";
import { getAllVideos, seriesWithVideos } from "@/lib/videos";

/**
 * G3 (2026-09-11 田平氏 GO): sitemap.xml が 404 だった穴を塞ぐ。
 *
 * 記事は本番カタログ (`loadPublicArticleInflowCatalog` — repository
 * fixture + inflow feed の合成、記事詳細ページと同じ関数) から機械生成する。
 *
 * ja のみを載せる (en は含めない): inflow feed の契約
 * (`article-inflow-validation.mjs`) に English title/body フィールドが
 * 無く、`/en/articles/<slug>` は EN 訳ではなく JA 本文をそのまま再描画する
 * (`article-inflow-feed.ts` の `loadArticleInflowDetail` は inflow 記事の
 * body を locale 引数で分岐しない)。実在しない翻訳の URL を sitemap に
 * 載せると、Google に重複コンテンツとして扱われる URL を自ら増やすだけに
 * なるため、真の翻訳が入るまでは ja のみとする。
 */
export async function buildSitemapEntries(): Promise<MetadataRoute.Sitemap> {
  const catalog = await loadPublicArticleInflowCatalog();

  // 速報など検索に出さない種類と、印の無い Signal (2026-11-23) は載せない
  // (lib/articles/search-visibility.ts)
  const articleEntries: MetadataRoute.Sitemap = catalog.articles
    .filter((article) => isSearchIndexableArticle(article))
    .map((article) => ({
      url: `${SITE_URL}/ja${article.href}`,
      lastModified: article.publishedAtJst,
    }));

  const seriesEntries: MetadataRoute.Sitemap = SERIES_SLUGS.filter((slug) =>
    isSearchIndexableFamily(slug),
  ).map((slug) => ({
    url: `${SITE_URL}/ja/articles/series/${slug}`,
  }));

  // 棚ページ: 一覧が 1 本以上取れたときだけ載せる (取れなければ載せない・失敗しても sitemap は落とさない)
  const fundingIndex = await fetchArticleTopicIndex("funding").catch(() => null);
  const topicEntries: MetadataRoute.Sitemap =
    fundingIndex && fundingIndex.articles.length > 0
      ? [{ url: `${SITE_URL}/ja/topics/funding` }]
      : [];

  // 動画 (YouTube @LiveMakersCom の受け皿): 一覧 + 各回の記事 (出典の全件の正本)
  const videos = getAllVideos();
  const videoEntries: MetadataRoute.Sitemap =
    videos.length > 0
      ? [
          { url: `${SITE_URL}/ja/videos` },
          // シリーズの回の一覧 (2026-12-05): 回のあるシリーズだけ
          ...seriesWithVideos().map((series) => ({ url: `${SITE_URL}/ja${videoSeriesHref(series)}` })),
          ...videos.map((video) => ({
            url: `${SITE_URL}/ja${video.href}`,
            ...(video.publishedAtJst ? { lastModified: video.publishedAtJst } : {}),
          })),
        ]
      : [];

  const staticEntries: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/ja` },
    { url: `${SITE_URL}/ja/start` },
    // 見通しの一覧 (2026-12-26): 日本語だけ
    { url: `${SITE_URL}/ja${OUTLOOK_HREF}` },
    { url: `${SITE_URL}/ja/about` },
    { url: `${SITE_URL}/ja/editorial-policy` },
    { url: `${SITE_URL}/ja/contact` },
    { url: `${SITE_URL}/ja/privacy` },
  ];

  return [
    ...staticEntries,
    ...seriesEntries,
    ...topicEntries,
    ...videoEntries,
    ...articleEntries,
  ];
}

export function renderSitemapXml(entries: MetadataRoute.Sitemap): string {
  const urls = entries.map(({ url, lastModified }) => {
    const lastmod = lastModified instanceof Date ? lastModified.toISOString() : lastModified;
    return [
      "<url>",
      `<loc>${escapeXml(url)}</loc>`,
      ...(lastmod ? [`<lastmod>${escapeXml(lastmod)}</lastmod>`] : []),
      "</url>",
    ].join("\n");
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>
`;
}
