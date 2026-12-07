/* @vitest-environment jsdom */
import { render } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { LatestArticlesRailLayout } from "@/components/articles/LatestArticlesRailLayout";
import { buildTestSeriesRailCopy } from "@/components/articles/SeriesRail";
import type { LatestArticlesRailData } from "@/lib/articles/latest-articles-rail";
import { buildFeaturePromos } from "@/lib/features/promo";
import type { VideoCardData } from "@/lib/videos";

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

const VIDEO: VideoCardData = {
  slug: "news-01-bitcoin-crash-three-fears",
  href: "/videos/news-01-bitcoin-crash-three-fears",
  titleJa: "ビットコイン2日で3割急落",
  subtitleJa: "副題",
  durationSeconds: 767,
  eyecatch: { src: "/thumbnails/video.jpg", width: 1536, height: 1024, alt: "絵" },
};

const railCopy = buildTestSeriesRailCopy();
const baseRail = (overrides: Partial<LatestArticlesRailData>): LatestArticlesRailData => ({
  articles: [],
  copy: {
    title: "最新の記事",
    familyLabels: railCopy.familyLabels,
    laneLabels: { macro: "MACRO", crypto: "CRYPTO", rwa: "RWA" },
  },
  videos: { items: [], label: "動画" },
  ...overrides,
});

const order = (container: HTMLElement) =>
  [...container.querySelectorAll("[data-latest-articles-rail] [data-video-rail], [data-latest-articles-rail] [data-feature-rail]")].map(
    (node) => (node.hasAttribute("data-video-rail") ? "video" : "feature"),
  );

describe("一覧のページの右の列の「最新の動画」(2026-12-07 田平氏 GO)", () => {
  it("一番上 (特集のカードより上) に出し、動画の記事へ飛ぶ", () => {
    const features = buildFeaturePromos({
      articles: [],
      locale: "ja",
      now: new Date("2026-12-10T00:00:00Z"),
    });
    const { container } = render(
      <LatestArticlesRailLayout
        rail={baseRail({
          features,
          video: { video: VIDEO, heading: "最新の動画", watchLabel: "動画を見る" },
        })}
      >
        <main />
      </LatestArticlesRailLayout>,
    );
    expect(order(container)).toEqual(["video", "feature", "feature"]);
    const aside = container.querySelector("[data-latest-articles-rail]")!;
    const card = aside.firstElementChild?.querySelector('[data-video-rail="latest"]');
    expect(card?.querySelector("a")).toHaveAttribute("href", "/videos/news-01-bitcoin-crash-three-fears");
    expect(card?.textContent).toContain("最新の動画");
  });

  it("動画が無いとき (YouTube に上がった回なし・動画の一覧のページ) は囲みを出さない", () => {
    for (const video of [null, undefined]) {
      const { container, unmount } = render(
        <LatestArticlesRailLayout rail={baseRail({ video })}>
          <main />
        </LatestArticlesRailLayout>,
      );
      expect(container.querySelector("[data-video-rail]")).toBeNull();
      unmount();
    }
  });
});
