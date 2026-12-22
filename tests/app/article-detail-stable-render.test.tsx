/* @vitest-environment jsdom */
import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { LinkPreview } from "@/lib/articles/link-preview";

/**
 * 記事ページは、X 投稿と出典カードの中身を描く前にそろえる (2026-12-22)。
 * 描画の途中で待つと、作り直すたびにページ内部のデータの並びが変わり、
 * Vercel の ISR 書き込みが毎回かかる。
 */
const mocks = vi.hoisted(() => ({
  store: new Map<string, unknown>(),
  preload: vi.fn(),
  lateFetch: vi.fn(),
  getXPost: vi.fn(),
}));

vi.mock("next-intl/server", () => ({
  setRequestLocale: vi.fn(),
  getTranslations: vi.fn(async () => (key: string) => key),
}));
vi.mock("@/i18n/navigation", () => ({ Link: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/lib/articles/link-preview", () => ({
  resolvedLinkPreviews: () => mocks.store,
  preloadLinkPreviews: mocks.preload,
  getLinkPreview: mocks.lateFetch,
}));
vi.mock("@/lib/articles/x-post", async () => ({
  xPostDateJst: () => "2026-09-24",
  getXPost: mocks.getXPost,
}));
vi.mock("@/lib/articles/prtimes-photos", () => ({ parseMarkedRelease: () => null, getPressPhotos: vi.fn() }));
vi.mock("@/lib/articles/article-inflow-feed", () => ({
  loadPublicArticleInflowCatalog: vi.fn(async () => ({ articles: [] })),
  loadPublicArticleInflowDetail: vi.fn(async () => ({
    article: {
      articleId: "signal-20261222-00000000",
      family: "signal",
      titleJa: "題",
      publishedAtJst: "2026-12-22T08:00:00+09:00",
      publishedLabel: "12-22 08:00 公開",
      lanes: [],
      href: "/articles/signal-20261222-00000000",
      source: "inflow",
    },
    body: BODY,
    declaredBodyChecksum: "c",
    renderedBodyChecksum: "c",
  })),
}));
vi.mock("@/lib/future-atlas/load", () => ({
  loadFutureAtlas: vi.fn(async () => ({
    manifest: { entries: [] },
    contracts: [],
    states: new Map(),
    config: { surfacePublished: false },
  })),
}));
vi.mock("@/components/articles/ArticleRailClient", () => ({
  ArticleRelatedClient: () => null,
  ArticleSeriesRailClient: () => null,
}));

const BODY = [
  "リード文。",
  "",
  "次の段落。",
  "",
  "一次ソース",
  "",
  "- [A 社](https://a.example/1)",
  "- [B 社](https://b.example/2)",
  "- [投稿](https://x.com/SpaceX/status/2102899767403851945)",
].join("\n");

import ArticleDetailPage from "@/app/[locale]/articles/[slug]/page";

const page = () =>
  ArticleDetailPage({ params: Promise.resolve({ locale: "ja", slug: "signal-20261222-00000000" }) });

beforeEach(() => {
  mocks.store.clear();
  mocks.lateFetch.mockReset();
  mocks.preload.mockReset().mockImplementation(async (urls: string[]) => {
    await new Promise((resolve) => setTimeout(resolve, 5));
    for (const url of urls) mocks.store.set(url, { image: null, siteName: new URL(url).hostname } satisfies LinkPreview);
  });
  mocks.getXPost.mockReset().mockResolvedValue({
    status: "ok",
    post: {
      url: "https://x.com/SpaceX/status/2102899767403851945",
      authorName: "SpaceX",
      handle: "SpaceX",
      lang: "en",
      text: "Sunrise at Starbase.",
      hasMedia: false,
    },
  });
});

describe("ArticleDetailPage", () => {
  it("has every source card and the X post ready before anything is drawn", async () => {
    const { container } = render(await page());
    expect(mocks.preload).toHaveBeenCalledWith(["https://a.example/1", "https://b.example/2"]);
    expect(mocks.getXPost).toHaveBeenCalledWith("2102899767403851945");
    expect([...container.querySelectorAll("[data-source-card]")].map((a) => a.textContent)).toEqual([
      "A 社a.example",
      "B 社b.example",
    ]);
    // 描画の途中での取得は 0 回 (ここが増えると作り直しで中身が変わる)
    expect(mocks.lateFetch).not.toHaveBeenCalled();
  });

  it("puts the fetched post right after the first paragraph", async () => {
    const { container } = render(await page());
    const card = container.querySelector("p + a[data-topic-tweet]");
    expect(card?.previousElementSibling?.textContent).toBe("リード文。");
    expect(card?.textContent).toContain("Sunrise at Starbase.");
  });
});
