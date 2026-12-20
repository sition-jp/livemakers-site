/* @vitest-environment jsdom */
import { render } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * 状況表のある特集の記事の「いつ時点か・最新は状況表で」の箱 (2026-12-20 田平氏 GO)。
 * mock 境界は article-detail-json-ld-and-date.test.tsx と同じ。
 */
const mocks = vi.hoisted(() => ({
  loadCatalog: vi.fn(),
  loadDetail: vi.fn(),
  notFound: vi.fn((): never => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

vi.mock("next-intl/server", () => ({
  setRequestLocale: vi.fn(),
  getTranslations: vi.fn(async () => (key: string) => key),
}));
vi.mock("next/navigation", () => ({ notFound: mocks.notFound }));
vi.mock("next-mdx-remote/rsc", () => ({
  MDXRemote: () => null,
}));
vi.mock("remark-gfm", () => ({ default: vi.fn() }));
vi.mock("@/lib/articles/article-model", async () => {
  const actual = await vi.importActual<typeof import("@/lib/articles/article-model")>(
    "@/lib/articles/article-model",
  );
  return {
    SERIES_SLUGS: actual.SERIES_SLUGS,
    ARTICLE_FAMILIES: actual.ARTICLE_FAMILIES,
    getAllArticles: vi.fn(() => []),
  };
});
vi.mock("@/lib/articles/article-inflow-feed", () => ({
  loadPublicArticleInflowCatalog: mocks.loadCatalog,
  loadPublicArticleInflowDetail: mocks.loadDetail,
}));
vi.mock("@/lib/future-atlas/surface", () => ({
  loadEffectiveSurfacePublished: vi.fn(async () => false),
}));
vi.mock("@/lib/future-atlas/load", () => ({
  loadFutureAtlas: vi.fn(async () => ({
    manifest: { entries: [] },
    contracts: [],
    states: new Map(),
    config: { surfacePublished: false },
  })),
}));
vi.mock("@/components/future-atlas/ArticleContractBlock", () => ({
  ArticleContractBlock: () => null,
}));
vi.mock("@/components/future-atlas/AuthorshipLine", () => ({ AuthorshipLine: () => null }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    ...rest
  }: { href: string; children: ReactNode } & AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import ArticleDetailPage from "@/app/[locale]/articles/[slug]/page";
import { loadQuantumStatus } from "@/lib/features/quantum-status";

async function renderPage(titleJa: string, locale = "ja") {
  const articleId = "deep-dive-20261212-61fb564a";
  const article = {
    articleId,
    family: "deep-dive",
    titleJa,
    publishedAtJst: "2026-12-12T10:13:00+09:00",
    publishedLabel: "12-12 10:13 公開",
    lanes: [],
    href: `/articles/${articleId}`,
    source: "inflow",
  };
  mocks.loadCatalog.mockResolvedValue({ articles: [article], feedChecksum: null });
  mocks.loadDetail.mockResolvedValue({
    article,
    body: "本文\n",
    declaredBodyChecksum: "x",
    renderedBodyChecksum: "x",
  });
  const { container } = render(
    await ArticleDetailPage({ params: Promise.resolve({ locale, slug: articleId }) }),
  );
  return container;
}

beforeEach(() => {
  mocks.notFound.mockClear();
});

describe("article detail: feature as-of note", () => {
  it("量子の特集の回には、本文の前に状況表への案内を出す", async () => {
    const container = await renderPage(
      "🔬 Deep Dive｜特集「量子と暗号資産＃1」ビットコインからQRLまで、19チェーンの量子対策の地図",
    );
    const note = container.querySelector("article [data-feature-as-of]")!;
    expect(note).not.toBeNull();
    expect(note.querySelector("a")).toHaveAttribute("href", "/features/quantum-crypto#status");
    // 本文より前 (サムネの前) に置く
    const body = container.querySelector("[data-testid=article-inflow-public-body]")!;
    expect(note.compareDocumentPosition(body) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(loadQuantumStatus().updatedJst).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("特集の外の記事と、状況表の無い特集の回には出さない", async () => {
    for (const title of ["🔬 Deep Dive｜休眠ビットコインの行方", "🔬 Deep Dive｜特集「2027年の予言＃3」何かの見出し"]) {
      const container = await renderPage(title);
      expect(container.querySelector("[data-feature-as-of]")).toBeNull();
    }
  });
});
