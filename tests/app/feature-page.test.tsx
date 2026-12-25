/* @vitest-environment jsdom */
import { render } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import type { ArticleMeta } from "@/lib/articles/article-model";
import en from "@/messages/en.json";
import ja from "@/messages/ja.json";

const { catalogArticles, logoKeys } = vi.hoisted(() => {
  const article = (articleId: string, titleJa: string, publishedAtJst: string): ArticleMeta => ({
    articleId,
    family: "deep-dive",
    titleJa,
    publishedAtJst,
    publishedLabel: publishedAtJst.slice(5, 16),
    lanes: [],
    href: `/articles/${articleId}`,
  });
  return {
    // ロゴのディレクトリは実物 (public/features/.../logos) に頼らない (ロゴを作っても壊れないように)
    logoKeys: { current: new Set<string>() },
    catalogArticles: [
      article("p1", "🔬 Deep Dive｜特集「2027年の予言＃1」一つ目の予言", "2026-12-01T06:20:00+09:00"),
      article("rel1", "📡 Signal｜量子の前置きの記事", "2026-11-30T06:20:00+09:00"),
      article("q2", "🔬 Deep Dive｜特集「量子と暗号資産＃2」二つ目の回", "2026-12-20T06:20:00+09:00"),
    ],
  };
});

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("notFound");
  },
}));

// 実際の文言で描く (ja / en の messages の features の節)
vi.mock("next-intl/server", () => ({
  setRequestLocale: vi.fn(),
  getTranslations: async ({ locale, namespace }: { locale: string; namespace: string }) => {
    const messages = (locale === "en" ? en : ja) as unknown as Record<string, Record<string, string>>;
    return (key: string, values?: Record<string, string>) => {
      let text = messages[namespace]?.[key] ?? `${namespace}.${key}`;
      for (const [name, value] of Object.entries(values ?? {})) text = text.replace(`{${name}}`, value);
      return text;
    };
  },
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children: ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/lib/articles/article-inflow-feed", () => ({
  loadPublicArticleInflowCatalog: vi.fn(async () => ({ articles: catalogArticles, feedChecksum: null })),
}));

vi.mock("@/lib/articles/latest-articles-rail", () => ({
  loadLatestArticlesRail: vi.fn(async () => ({ feature: null })),
}));

vi.mock("@/components/articles/LatestArticlesRailLayout", () => ({
  LatestArticlesRailLayout: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));

vi.mock("@/lib/features/feature-logos", () => ({
  listLogoKeys: () => logoKeys.current,
}));

vi.mock("@/lib/videos", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/videos")>()),
  getPostedVideoCards: () => [],
}));

import { FEATURE_PAGE_RELATED_LIMIT, getFeature } from "@/lib/features/features";
import FeaturePage from "@/app/[locale]/features/[feature]/page";

async function renderFeature(feature: string, locale = "ja") {
  const page = await FeaturePage({ params: Promise.resolve({ locale, feature }) });
  return render(page);
}

describe("特集のページ", () => {
  it("予言の特集は 20 行・答え合わせの節を出す (日本語)", async () => {
    const { container } = await renderFeature("2027-prophecy");
    expect(container.querySelectorAll("[data-feature-episode]")).toHaveLength(20);
    const answer = container.querySelector("[data-feature-answer]");
    expect(answer?.querySelector("h2")?.textContent).toBe("答え合わせ");
    expect(answer?.querySelector("p")?.textContent).toBe(
      "2027 年の年末に、20 本の予言を 1 本ずつ採点する。採点の記事が出たら、ここに足す。",
    );
    expect(container.textContent).toContain("20 の予言");
  });

  it("予言の特集の英語のページも答え合わせの文はそのまま", async () => {
    const { container } = await renderFeature("2027-prophecy", "en");
    const answer = container.querySelector("[data-feature-answer]");
    expect(answer?.querySelector("h2")?.textContent).toBe("Scoring");
    expect(answer?.querySelector("p")?.textContent).toBe(
      "At the end of 2027, each prophecy will be scored. The scoring article will be added here.",
    );
  });

  it("量子の特集は公開済みの回だけ・答え合わせの節なし・予言の見出しを出さない", async () => {
    const { container } = await renderFeature("quantum-crypto");
    const rows = Array.from(container.querySelectorAll("[data-feature-episode]"));
    expect(rows.map((row) => row.getAttribute("data-feature-episode"))).toEqual(["2"]);
    expect(rows[0]?.getAttribute("data-state")).toBe("published");
    expect(container.querySelector("[data-feature-answer]")).toBeNull();
    expect(container.textContent).not.toContain("答え合わせ");
    expect(container.textContent).not.toContain("20 の予言");
  });

  it("状況表は量子の特集だけ・予言の特集には出さない", async () => {
    const quantum = await renderFeature("quantum-crypto");
    expect(quantum.container.querySelector("[data-quantum-status]")).not.toBeNull();
    expect(quantum.container.querySelectorAll("[data-quantum-row]").length).toBeGreaterThan(0);
    expect(quantum.container.querySelector("[data-feature-related]")).toBeNull();
    // ロゴのディレクトリが無くても (モックで空) 落ちず、画像なしの空きの箱になる
    expect(quantum.container.querySelector("[data-quantum-row] img")).toBeNull();
    expect(quantum.container.querySelectorAll("[data-quantum-logo-empty]").length).toBeGreaterThan(0);
    expect(quantum.container.querySelector("[data-quantum-status] h2")?.textContent).toBe("チェーン別の状況");
    quantum.unmount();
    const prophecy = await renderFeature("2027-prophecy");
    expect(prophecy.container.querySelector("[data-quantum-status]")).toBeNull();
    expect(prophecy.container.querySelector("[data-feature-related]")).toBeNull();
  });

  it("関連記事: カタログにある href だけを表と注記の間に出す", async () => {
    const feature = getFeature("quantum-crypto")!;
    const original = feature.relatedArticleHrefs;
    (feature as { relatedArticleHrefs?: readonly string[] }).relatedArticleHrefs = [
      "/articles/rel1",
      "/articles/not-in-catalog",
    ];
    try {
      const { container } = await renderFeature("quantum-crypto");
      const related = container.querySelector("[data-feature-related]")!;
      expect(related.querySelector("h2")?.textContent).toBe("関連記事");
      const links = Array.from(related.querySelectorAll("a"));
      expect(links.map((a) => a.getAttribute("href"))).toEqual(["/articles/rel1"]);
      expect(links[0]?.textContent).toBe("量子の前置きの記事");
      const table = container.querySelector("[data-quantum-status]")!;
      const note = container.querySelector("article > p:last-child")!;
      expect(table.compareDocumentPosition(related) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(related.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    } finally {
      (feature as { relatedArticleHrefs?: readonly string[] }).relatedArticleHrefs = original;
    }
  });

  it("量子の特集の並び: 回の一覧 → 状況表 → 動画の節 (本編の注・再生リストは無し) → 関連記事 → 注記", async () => {
    const feature = getFeature("quantum-crypto")!;
    const original = feature.relatedArticleHrefs;
    (feature as { relatedArticleHrefs?: readonly string[] }).relatedArticleHrefs = ["/articles/rel1"];
    try {
      const { container } = await renderFeature("quantum-crypto");
      const episodes = container.querySelector("[data-feature-episodes]")!;
      const table = container.querySelector("[data-quantum-status]")!;
      const related = container.querySelector("[data-feature-related]")!;
      const note = container.querySelector("article > p:last-child")!;
      const follows = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      expect(follows(episodes, table)).toBe(true);
      expect(follows(table, related)).toBe(true);
      expect(follows(related, note)).toBe(true);
      // 回の一覧の直後の節が状況表 (間に別の節が入らない)
      expect(episodes.closest("section")!.nextElementSibling).toBe(table);
      const videoSection = Array.from(container.querySelectorAll("section")).find(
        (el) => el.querySelector("h2")?.textContent === "動画",
      )!;
      expect(videoSection.textContent).toContain("本編の 1 本目。");
      expect(follows(table, videoSection)).toBe(true);
      expect(follows(videoSection, related)).toBe(true);
      expect(container.querySelector("[data-feature-playlist]")).toBeNull();
    } finally {
      (feature as { relatedArticleHrefs?: readonly string[] }).relatedArticleHrefs = original;
    }
  });

  it("予言の特集の並びと中身はこれまでどおり: 回の一覧 → 動画の節 (注・再生リスト) → 答え合わせ → 注記", async () => {
    const { container } = await renderFeature("2027-prophecy");
    const headings = Array.from(container.querySelectorAll("h2")).map((h) => h.textContent);
    expect(headings).toEqual(["20 の予言", "動画", "答え合わせ"]);
    const videoSection = Array.from(container.querySelectorAll("section")).find(
      (el) => el.querySelector("h2")?.textContent === "動画",
    )!;
    expect(videoSection.textContent).toContain("本編の動画は 2 本。前編はお金の作り直しにかかわる 10 枚、後編は AI が働き手になる年と国の備えにかかわる 10 枚を読む。");
    expect(videoSection.querySelector("[data-feature-playlist]")?.getAttribute("href")).toBe(
      "https://www.youtube.com/playlist?list=PLZLPaVCHCNio",
    );
    const answer = container.querySelector("[data-feature-answer]")!;
    expect(videoSection.nextElementSibling).toBe(answer);
    expect(container.querySelector("[data-feature-episodes]")!.closest("section")!.nextElementSibling).toBe(videoSection);
    expect(container.querySelector("article > p:last-child")?.textContent).toBe(
      "価格・金利・為替・指数の水準は予言しない。予言は構造・政策・技術・普及について書いている。投資の助言ではない。",
    );
    expect(container.querySelector("[data-quantum-status]")).toBeNull();
  });

  it("関連記事は新しい順の先頭 12 本まで (定義の全部は残る)", async () => {
    expect(FEATURE_PAGE_RELATED_LIMIT).toBe(12);
    const feature = getFeature("quantum-crypto")!;
    const original = feature.relatedArticleHrefs;
    const many = Array.from({ length: 20 }, (_, i) => `/articles/many${i}`);
    catalogArticles.push(...many.map((href, i) => ({
      articleId: `many${i}`, family: "signal" as const, titleJa: `📡 Signal｜量子の記事 ${i}`,
      publishedAtJst: "2026-12-01T06:20:00+09:00", publishedLabel: "12-01", lanes: [], href,
    })));
    (feature as { relatedArticleHrefs?: readonly string[] }).relatedArticleHrefs = many;
    try {
      const { container } = await renderFeature("quantum-crypto");
      const hrefs = Array.from(container.querySelectorAll("[data-feature-related] a")).map((a) => a.getAttribute("href"));
      expect(hrefs).toEqual(many.slice(0, 12));
      expect(feature.relatedArticleHrefs).toHaveLength(20);
    } finally {
      (feature as { relatedArticleHrefs?: readonly string[] }).relatedArticleHrefs = original;
      catalogArticles.splice(catalogArticles.length - many.length, many.length);
    }
  });

  it("ロゴのあるチェーンだけ img・他は同じ大きさの空きの箱", async () => {
    logoKeys.current = new Set(["bitcoin"]);
    try {
      const { container } = await renderFeature("quantum-crypto");
      const imgs = container.querySelectorAll("[data-quantum-row] img");
      expect(imgs).toHaveLength(1);
      expect(imgs[0]?.getAttribute("src")).toBe("/features/quantum-crypto/logos/bitcoin.png");
    } finally {
      logoKeys.current = new Set();
    }
  });
});
