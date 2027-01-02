/* @vitest-environment jsdom */
import { render, waitFor } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ArticleSeriesRailClient,
  resetArticleRailFeedForTest,
} from "@/components/articles/ArticleRailClient";
import { buildTestSeriesRailCopy } from "@/components/articles/SeriesRail";
import type { ArticleMeta } from "@/lib/articles/article-model";
import { buildFeaturePlacement, buildFeaturePromos, type FeaturePromo } from "@/lib/features/promo";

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

const CURRENT = {
  articleId: "signal-20261207-aaaa",
  family: "signal",
  titleJa: "何かの Signal",
  publishedAtJst: "2026-12-07T09:00:00+09:00",
  href: "/articles/signal-20261207-aaaa",
  lanes: [],
} as unknown as ArticleMeta;

const BOTH: FeaturePromo[] = buildFeaturePromos({
  articles: [],
  locale: "ja",
  now: new Date("2026-12-10T00:00:00Z"),
});

function stubFeed(body: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(body), { status: 200 })),
  );
}

async function railHrefs(props: { preferFeatureSlug?: string | null; showFeature?: boolean }) {
  const { container } = render(
    <ArticleSeriesRailClient
      current={CURRENT}
      copy={buildTestSeriesRailCopy()}
      showFeature={props.showFeature ?? true}
      preferFeatureSlug={props.preferFeatureSlug ?? null}
    />,
  );
  await waitFor(() =>
    expect(container.querySelector("[data-article-rail-pending]")).toBeNull(),
  );
  return [...container.querySelectorAll("[data-feature-rail]")].map((node) =>
    (node.closest("a") ?? node.querySelector("a"))?.getAttribute("href"),
  );
}

describe("記事のページの右の列の特集 (2026-12-07 田平氏: 2 つまで)", () => {
  afterEach(() => {
    resetArticleRailFeedForTest();
    vi.unstubAllGlobals();
  });

  it("新しい形 (features) は 2 つ並べ、読んでいる記事の特集を先頭にする", async () => {
    expect(BOTH.map((promo) => promo.slug)).toEqual(["2027-prophecy", "quantum-crypto"]);
    stubFeed({ articles: [], surfacePublished: false, features: BOTH, feature: BOTH[0] });
    expect(await railHrefs({ preferFeatureSlug: "quantum-crypto" })).toEqual([
      "/features/quantum-crypto",
      "/features/2027-prophecy",
    ]);
  });

  it("棚にある特集の記事を読んでいるときは、その特集を一番上へ出し、残りを棚に出す", async () => {
    const { top, shelf } = buildFeaturePlacement({
      articles: [],
      locale: "ja",
      now: new Date("2027-01-12T00:00:00Z"),
    });
    stubFeed({ articles: [], surfacePublished: false, features: top, featureShelf: shelf, feature: null });
    expect(await railHrefs({ preferFeatureSlug: "quantum-crypto" })).toEqual(["/features/quantum-crypto"]);
    const items = [...document.querySelectorAll("[data-feature-shelf-item]")];
    expect(items.map((item) => item.getAttribute("data-feature-shelf-item"))).toEqual(["2027-prophecy"]);
  });

  it("古い形 (feature 1 つ) の応答でも 1 つ出す", async () => {
    stubFeed({ articles: [], surfacePublished: false, feature: BOTH[0] });
    expect(await railHrefs({})).toEqual(["/features/2027-prophecy"]);
  });

  it("英語の記事 (showFeature なし) と形の違うカードは出さない", async () => {
    stubFeed({ articles: [], surfacePublished: false, features: BOTH });
    expect(await railHrefs({ showFeature: false })).toEqual([]);
    resetArticleRailFeedForTest();
    stubFeed({
      articles: [],
      surfacePublished: false,
      features: [{ slug: "x", href: "https://example.com" }, BOTH[1]],
    });
    expect(await railHrefs({})).toEqual(["/features/quantum-crypto"]);
  });
});
