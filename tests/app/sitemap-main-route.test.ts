import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, it, vi } from "vitest";

import { ARTICLE_FEED_PATHS } from "@/lib/revalidate";
import { renderSitemapXml } from "@/lib/site-sitemap";
import nextConfig from "@/next.config";

vi.mock("@/lib/articles/article-inflow-v2", () => ({ fetchArticleTopicIndex: vi.fn(async () => null) }));

// Next が「固定ファイルとして配備する」と決めるときの判定そのもの (型定義が無いので require で読む)
const { isStaticMetadataFile } = createRequire(import.meta.url)("next/dist/lib/metadata/is-metadata-route") as {
  isStaticMetadataFile: (route: string) => boolean;
};

// 2026-12-30: /sitemap.xml が固定ファイルとして配備され、次の配備まで新しい記事が載らなかった
describe("app/sitemap-main.xml/route.ts", () => {
  it("is reached from /sitemap.xml but is not deployed as a static file", async () => {
    expect(isStaticMetadataFile("/sitemap.xml")).toBe(true);
    expect(isStaticMetadataFile("/sitemap-main.xml")).toBe(false);
    expect(existsSync("app/sitemap.ts")).toBe(false);
    expect(existsSync("app/sitemap.xml")).toBe(false);
    expect(await nextConfig.rewrites?.()).toEqual([{ source: "/sitemap.xml", destination: "/sitemap-main.xml" }]);
    // 記事の公開の合図は、公開の URL と実体の path の両方に送る
    expect(ARTICLE_FEED_PATHS).toEqual(expect.arrayContaining(["/sitemap.xml", "/sitemap-main.xml"]));
  });

  it("serves the sitemap XML", async () => {
    const { GET } = await import("@/app/sitemap-main.xml/route");
    const response = await GET();
    expect(response.headers.get("Content-Type")).toBe("application/xml; charset=utf-8");
    expect(await response.text()).toContain("<loc>https://livemakers.com/ja</loc>");
  });

  it("escapes URLs and leaves out a missing lastmod", () => {
    const xml = renderSitemapXml([
      { url: "https://livemakers.com/a?x=1&y=2", lastModified: "2026-12-30T09:00:00+09:00" },
      { url: "https://livemakers.com/b" },
    ]);
    expect(xml).toContain("<loc>https://livemakers.com/a?x=1&amp;y=2</loc>\n<lastmod>2026-12-30T09:00:00+09:00</lastmod>");
    expect(xml).toContain("<url>\n<loc>https://livemakers.com/b</loc>\n</url>");
  });
});
