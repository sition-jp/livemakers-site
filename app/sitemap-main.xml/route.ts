import { buildSitemapEntries, renderSitemapXml } from "@/lib/site-sitemap";

/**
 * 公開の URL は /sitemap.xml (next.config.ts の rewrites がここへつなぐ)。
 * 2026-12-30: 置き場所を app/sitemap.ts や app/sitemap.xml/ に戻さないこと。Next 16 の
 * Vercel 向けの出力 (next/dist/build/adapter/build-complete.js) は、ビルド時に作れる
 * /sitemap.xml を固定ファイルとして配備し、revalidate も公開の合図も無視する。
 * そのため次の配備まで新しい記事が載らなかった。
 * 鮮度は記事の公開の合図 (lib/revalidate.ts の ARTICLE_FEED_PATHS) で保ち、時間は 1 日の保険。
 */
export const revalidate = 86400;

export async function GET(): Promise<Response> {
  return new Response(renderSitemapXml(await buildSitemapEntries()), {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "s-maxage=86400, stale-while-revalidate",
    },
  });
}
