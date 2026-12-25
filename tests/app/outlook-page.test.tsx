// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const article = (n: number, family: string) => ({
  articleId: `${family}-${n}`,
  family,
  titleJa: `${family} ${n}`,
  publishedAtJst: new Date(Date.UTC(2026, 11, 19) - n * 86_400_000).toISOString().replace(".000Z", "+09:00"),
  publishedLabel: "x",
  lanes: [],
  href: `/articles/${family}-${n}`,
});

vi.mock("next-intl/server", () => ({
  setRequestLocale: () => {},
  getTranslations: async () => (key: string) => key,
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("@/i18n/navigation", () => ({
  redirect: vi.fn(),
  Link: ({ href, children, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/lib/articles/article-inflow-feed", () => ({
  loadPublicArticleInflowCatalog: vi.fn(async () => ({
    articles: ["future-map", "deep-dive"].flatMap((family) =>
      Array.from({ length: 120 }, (_, n) => article(n, family)),
    ),
    feedChecksum: null,
  })),
}));
vi.mock("@/lib/articles/article-inflow-v2", () => ({ fetchArticleTopicIndex: vi.fn(async () => null) }));
vi.mock("@/lib/articles/latest-articles-rail", () => ({
  loadLatestArticlesRail: vi.fn(async () => ({ articles: [], copy: { title: "rail" } })),
}));
vi.mock("@/lib/future-atlas/surface", () => ({ loadEffectiveSurfacePublished: vi.fn(async () => false) }));
vi.mock("@/lib/future-atlas/load", () => ({ loadFutureAtlas: vi.fn(async () => ({})) }));

import OutlookPage, { generateMetadata } from "@/app/[locale]/outlook/page";
import { renderSeriesListPage } from "@/components/articles/SeriesListPage";
import raw from "@/content/future-map/outlook.json";
import { OUTLOOK_COUNT, OUTLOOK_GROUPS, parseOutlook } from "@/lib/future-map-outlook";

afterEach(cleanup);

const at = (locale: string) => ({ params: Promise.resolve({ locale }) });

describe("見通しの一覧 (/ja/outlook)", () => {
  it("shows every outlook with its revision condition and a link to its issue", async () => {
    render(await OutlookPage(at("ja")));
    const rows = screen.getAllByRole("listitem");
    const items = OUTLOOK_GROUPS.flatMap((group) => group.items);
    expect(rows).toHaveLength(OUTLOOK_COUNT);
    items.forEach((item, i) => {
      expect(rows[i]).toHaveTextContent(item.textJa);
      expect(rows[i]).toHaveTextContent(item.reviseIfJa);
      expect(within(rows[i]).getByRole("link", { name: `次の時代の地図 #${item.issue} を読む` })).toHaveAttribute("href", item.href);
    });
  });

  it("is Japanese only", async () => {
    await expect(OutlookPage(at("en"))).rejects.toThrow("NOT_FOUND");
    await expect(generateMetadata(at("en"))).rejects.toThrow("NOT_FOUND");
    expect((await generateMetadata(at("ja"))).alternates?.languages).not.toHaveProperty("en");
  });

  it("rejects an outlook whose issue has no article", () => {
    const broken = structuredClone(raw) as { groups: { items: { issue: number }[] }[] };
    broken.groups[0].items[0].issue = 999;
    expect(() => parseOutlook(broken)).toThrow("#999");
  });
});

describe("「次の時代の地図」の一覧からのリンク", () => {
  const link = async (locale: string, series: string, page: number) => {
    render(await renderSeriesListPage({ locale, series, page }));
    return document.querySelector("[data-outlook-link]");
  };

  it("is one line on the first Japanese page, above the issues", async () => {
    const a = await link("ja", "future-map", 1);
    expect(a).toHaveAttribute("href", "/outlook");
    expect(a).toHaveTextContent(`これまでの見通し${OUTLOOK_COUNT}件`);
    const first = document.querySelector("[data-series-date]")!;
    expect(a!.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it.each([
    ["en", "future-map", 1],
    ["ja", "future-map", 2],
    ["ja", "deep-dive", 1],
  ] as const)("is absent on %s %s page %i", async (locale, series, page) => {
    expect(await link(locale, series, page)).toBeNull();
  });
});
