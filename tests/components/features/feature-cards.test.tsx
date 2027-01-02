/* @vitest-environment jsdom */
import path from "node:path";

import { render } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { SeriesRail, buildTestSeriesRailCopy } from "@/components/articles/SeriesRail";
import {
  FeatureMastheadCard,
  FeatureMastheadStack,
  FeatureRailCard,
  FeatureShelf,
} from "@/components/features/FeatureCards";
import { HomeComposition } from "@/components/home/HomeComposition";
import { buildHomeCompositionProps } from "@/lib/home/build-home-props";
import { buildTestHomeCopy } from "@/lib/home/home-copy";
import {
  buildFeaturePlacement,
  buildFeaturePromo,
  buildFeaturePromos,
  featureProgressLabelJa,
  preferFeaturePlacement,
  type FeaturePromo,
} from "@/lib/features/promo";
import { isAllowedChromeRoute } from "@/lib/livemakers-terminal-preview/public-topology";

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

const IN_WINDOW = new Date("2026-12-05T00:00:00Z");
const ARTICLES = [
  {
    titleJa: "🔬 Deep Dive｜特集「2027年の予言＃1」日銀、国債の買い入れを再び増やす年に",
    href: "/articles/deep-dive-20261201-5672f88f",
    publishedAtJst: "2026-12-01T06:29:48+09:00",
  },
  {
    titleJa: "🔬 Deep Dive｜特集「2027年の予言＃3」三つ目",
    href: "/articles/deep-dive-20261203-cccc",
    publishedAtJst: "2026-12-03T06:20:00+09:00",
  },
];

function promo(): FeaturePromo {
  const built = buildFeaturePromo({ articles: ARTICLES, locale: "ja", now: IN_WINDOW });
  if (!built) throw new Error("expected a promo in the window");
  return built;
}

describe("buildFeaturePromo", () => {
  it("期間の中・日本語なら特集のカードの中身を組む", () => {
    expect(promo()).toEqual({
      slug: "2027-prophecy",
      href: "/features/2027-prophecy",
      titleJa: "特集 2027年の予言",
      taglineJa: "2026 年の出来事から、2027 年を言い切る 20 の予言",
      hero: {
        src: "/features/2027-prophecy/hero.jpg",
        width: 1456,
        height: 816,
        alt: expect.stringContaining("望遠鏡"),
      },
      thumb: {
        src: "/features/2027-prophecy/thumb.jpg",
        width: 400,
        height: 225,
        alt: expect.stringContaining("望遠鏡"),
      },
      totalEpisodes: 20,
      publishedCount: 2,
      latestPublishedN: 3,
    });
  });

  it("英語・期間の外・特集のページ自身では出さない", () => {
    expect(buildFeaturePromo({ articles: ARTICLES, locale: "en", now: IN_WINDOW })).toBeNull();
    expect(
      buildFeaturePromo({ articles: ARTICLES, locale: "ja", now: new Date("2027-04-01T00:00:00Z") }),
    ).toBeNull();
    expect(
      buildFeaturePromo({
        articles: ARTICLES,
        locale: "ja",
        now: IN_WINDOW,
        exceptSlug: "2027-prophecy",
      }),
    ).toBeNull();
  });

  it("進み具合の 1 行", () => {
    expect(featureProgressLabelJa(promo())).toBe("#3 まで公開中・全 20 本");
    expect(featureProgressLabelJa({ ...promo(), publishedCount: 0, latestPublishedN: 0 })).toBe(
      "全 20 本・まもなく",
    );
    expect(featureProgressLabelJa({ ...promo(), publishedCount: 20, latestPublishedN: 20 })).toBe(
      "全 20 本",
    );
  });

  it("予定日の無い特集は本数を約束しない", () => {
    const undated = { ...promo(), undated: true as const, totalEpisodes: 4 };
    expect(featureProgressLabelJa({ ...undated, publishedCount: 0, latestPublishedN: 0 })).toBe("まもなく");
    expect(featureProgressLabelJa({ ...undated, publishedCount: 2, latestPublishedN: 2 })).toBe("#2 まで公開");
    expect(featureProgressLabelJa({ ...undated, publishedCount: 4, latestPublishedN: 4 })).toBe("#4 まで公開");
  });
});

describe("buildFeaturePromos (2026-12-07 田平氏: 2 つまで並べる)", () => {
  const AFTER_QUANTUM = new Date("2026-12-10T00:00:00Z");
  const slugs = (promos: FeaturePromo[]) => promos.map((item) => item.slug);

  it("期間の重なる 2 つを並べる・札 (buildFeaturePromo) は先頭", () => {
    const promos = buildFeaturePromos({ articles: ARTICLES, locale: "ja", now: AFTER_QUANTUM });
    expect(slugs(promos)).toEqual(["2027-prophecy", "quantum-crypto"]);
    expect(buildFeaturePromo({ articles: ARTICLES, locale: "ja", now: AFTER_QUANTUM })?.slug).toBe(
      "2027-prophecy",
    );
    expect(buildFeaturePromos({ articles: ARTICLES, locale: "en", now: AFTER_QUANTUM })).toEqual([]);
  });

  it("特集のページ自身はほかの特集だけを出す・読んでいる記事の特集を先頭にする", () => {
    expect(
      slugs(
        buildFeaturePromos({
          articles: ARTICLES,
          locale: "ja",
          now: AFTER_QUANTUM,
          exceptSlug: "quantum-crypto",
        }),
      ),
    ).toEqual(["2027-prophecy"]);
    expect(
      slugs(
        buildFeaturePromos({
          articles: ARTICLES,
          locale: "ja",
          now: AFTER_QUANTUM,
          preferSlug: "quantum-crypto",
        }),
      ),
    ).toEqual(["quantum-crypto", "2027-prophecy"]);
  });

  it("量子の特集は回が無い間「19 チェーンの状況表を公開中」と出す", () => {
    const quantum = buildFeaturePromos({ articles: [], locale: "ja", now: AFTER_QUANTUM })[1];
    expect(quantum.slug).toBe("quantum-crypto");
    expect(featureProgressLabelJa(quantum)).toBe("19 チェーンの状況表を公開中");
  });

});

describe("特集の置き場所: 一番上と棚 (2027-01-02 田平氏 GO)", () => {
  const LAST_DAY = new Date("2027-01-11T14:59:00Z"); // 1/11 23:59 JST
  const MOVED = new Date("2027-01-11T15:00:00Z"); // 1/12 00:00 JST
  const place = (now: Date, options: { locale?: string; exceptSlug?: string } = {}) =>
    buildFeaturePlacement({ articles: ARTICLES, locale: "ja", now, ...options });
  const slugs = ({ top, shelf }: { top: FeaturePromo[]; shelf: FeaturePromo[] }) => ({
    top: top.map((item) => item.slug),
    shelf: shelf.map((item) => item.slug),
  });

  it("1/11 までは 2 つとも一番上・1/12 からは 2 つとも棚・その後も棚に残る", () => {
    expect(slugs(place(LAST_DAY))).toEqual({ top: ["quantum-crypto", "2027-prophecy"], shelf: [] });
    const moved = { top: [], shelf: ["quantum-crypto", "2027-prophecy"] };
    expect(slugs(place(MOVED))).toEqual(moved);
    expect(slugs(place(new Date("2028-01-01T00:00:00Z")))).toEqual(moved);
  });

  it("入口の期間が始まる前の特集は棚にも出さない・英語では両方空・特集のページ自身は出さない", () => {
    expect(slugs(place(new Date("2026-12-05T00:00:00Z")))).toEqual({
      top: ["2027-prophecy"],
      shelf: [],
    });
    expect(place(MOVED, { locale: "en" })).toEqual({ top: [], shelf: [] });
    expect(slugs(place(MOVED, { exceptSlug: "quantum-crypto" }))).toEqual({
      top: [],
      shelf: ["2027-prophecy"],
    });
  });

  it("読んでいる記事の特集は棚から一番上へ・あふれた特集は棚へ・どれも 1 回だけ出る", () => {
    expect(slugs(preferFeaturePlacement(place(MOVED), "2027-prophecy"))).toEqual({
      top: ["2027-prophecy"],
      shelf: ["quantum-crypto"],
    });
    expect(slugs(preferFeaturePlacement(place(LAST_DAY), "2027-prophecy"))).toEqual({
      top: ["2027-prophecy", "quantum-crypto"],
      shelf: [],
    });
    const named = (slug: string): FeaturePromo => ({ ...promo(), slug });
    const full = { top: [named("a"), named("b")], shelf: [named("c"), named("d")] };
    expect(slugs(preferFeaturePlacement(full, "d"))).toEqual({ top: ["d", "a"], shelf: ["b", "c"] });
    expect(slugs(preferFeaturePlacement(full, null))).toEqual({ top: ["a", "b"], shelf: ["c", "d"] });
    expect(slugs(preferFeaturePlacement(full, "none"))).toEqual({ top: ["a", "b"], shelf: ["c", "d"] });
  });

  it("予定日がすべて過ぎた特集は、渡された記事に回が無くても「まもなく」と出さない", () => {
    const { shelf } = buildFeaturePlacement({ articles: [], locale: "ja", now: MOVED });
    expect(shelf.map(featureProgressLabelJa)).toEqual(["19 チェーンの状況表を公開中", "全 20 本"]);
    // 最後の予定日 (12/20) のうちはまだ「まもなく」
    const before = buildFeaturePromos({ articles: [], locale: "ja", now: new Date("2026-12-20T14:59:00Z") });
    expect(featureProgressLabelJa(before[0]!)).toBe("全 20 本・まもなく");
  });

  it("棚は小さな絵と題の行で特集のページへ飛び、一覧へのリンクを持つ・空なら枠ごと出さない", () => {
    const { container } = render(<FeatureShelf promos={place(MOVED).shelf} />);
    const shelf = container.querySelector("[data-feature-shelf]")!;
    expect(shelf.hasAttribute("data-index-nav")).toBe(true);
    expect([...shelf.querySelectorAll("a")].map((link) => link.getAttribute("href"))).toEqual([
      "/features",
      "/features/quantum-crypto",
      "/features/2027-prophecy",
    ]);
    expect(shelf.querySelector("img")?.getAttribute("src")).toBe("/features/quantum-crypto/thumb.jpg");
    expect(render(<FeatureShelf promos={[]} />).container.querySelector("[data-feature-shelf]")).toBeNull();
  });

  it("記事の右の列では、金融再起動の現在地の次・最新の記事の直前に出る", () => {
    const { container } = render(
      <SeriesRail
        articles={[]}
        current={null}
        surfacePublished={false}
        copy={buildTestSeriesRailCopy()}
        featureShelf={place(MOVED).shelf}
      />,
    );
    const shelf = container.querySelector("[data-feature-shelf]")!;
    expect(shelf.previousElementSibling?.getAttribute("data-rail-section")).toBe("restart-map");
    expect(shelf.nextElementSibling?.getAttribute("data-rail-section")).toBe("latest-articles");
  });
});

describe("特集の入口のカード", () => {
  it("右の列のカードは特集のページへ飛び、絵が無いときは藍の地に題を出す", () => {
    const { container } = render(<FeatureRailCard promo={{ ...promo(), hero: null, thumb: null }} />);
    const card = container.querySelector("[data-feature-rail='2027-prophecy']");
    expect(card).not.toBeNull();
    expect(card?.hasAttribute("data-index-nav")).toBe(true);
    const link = card?.querySelector("a");
    expect(link?.getAttribute("href")).toBe("/features/2027-prophecy");
    expect(isAllowedChromeRoute(link!.getAttribute("href")!)).toBe(true);
    expect(card?.querySelector("[data-feature-art-fallback]")?.textContent).toBe("2027年の予言");
    expect(card?.textContent).toContain("#3 まで公開中");
  });

  it("絵があれば絵を出す", () => {
    const hero = { src: "/features/2027-prophecy/hero.jpg", width: 1600, height: 900, alt: "望遠鏡" };
    const { container } = render(<FeatureRailCard promo={{ ...promo(), hero }} />);
    expect(container.querySelector("img")?.getAttribute("src")).toBe(hero.src);
    expect(container.querySelector("[data-feature-art-fallback]")).toBeNull();
  });

  it("トップの見出しの横の札は小さな切り抜きの絵を使う", () => {
    const { container } = render(<FeatureMastheadCard promo={promo()} />);
    expect(container.querySelector("img")?.getAttribute("src")).toBe(
      "/features/2027-prophecy/thumb.jpg",
    );
    const link = container.querySelector("a[data-feature-masthead='2027-prophecy']");
    expect(link?.getAttribute("href")).toBe("/features/2027-prophecy");
    expect(link?.textContent).toContain("2027年の予言");
    expect(link?.textContent).toContain("#3 まで公開中");
  });

  // 2026-12-18 田平氏「2 つ並べて」: スマホの見出しの下の札は 1 枠だったので、PC の右の列に
  // 出ている 2 つ目の特集 (量子と暗号資産) がスマホに出ていなかった。特集の数だけ縦に並べる
  it("スマホの見出しの下には、有効な特集の札を渡した順に全部並べる (PC では隠す)", () => {
    const quantum = { ...promo(), slug: "quantum-crypto", href: "/features/quantum-crypto" };
    const { container } = render(<FeatureMastheadStack promos={[promo(), quantum]} />);
    const stack = container.querySelector("[data-feature-masthead-stack]")!;
    expect(stack.classList.contains("xl:hidden")).toBe(true);
    expect(
      [...stack.querySelectorAll("a[data-feature-masthead]")].map((link) =>
        link.getAttribute("data-feature-masthead"),
      ),
    ).toEqual(["2027-prophecy", "quantum-crypto"]);
  });

  it("有効な特集が無ければスマホの札の枠ごと出さない", () => {
    const { container } = render(<FeatureMastheadStack promos={[]} />);
    expect(container.querySelector("[data-feature-masthead-stack]")).toBeNull();
  });

  it("記事の右の列 (SeriesRail) の一番上に出る・無ければ出ない", () => {
    const copy = buildTestSeriesRailCopy();
    const withFeature = render(
      <SeriesRail articles={[]} current={null} surfacePublished={false} copy={copy} features={[promo()]} />,
    );
    const aside = withFeature.container.querySelector("[data-article-rail]");
    expect(aside?.firstElementChild?.querySelector("[data-feature-rail]")).not.toBeNull();
    const without = render(
      <SeriesRail articles={[]} current={null} surfacePublished={false} copy={copy} />,
    );
    expect(without.container.querySelector("[data-feature-rail]")).toBeNull();
  });

  it("記事の右の列に 2 つ並べるときは渡した順に上から", () => {
    const copy = buildTestSeriesRailCopy();
    const quantum = { ...promo(), slug: "quantum-crypto", href: "/features/quantum-crypto" };
    const { container } = render(
      <SeriesRail
        articles={[]}
        current={null}
        surfacePublished={false}
        copy={copy}
        features={[quantum, promo()]}
      />,
    );
    const hrefs = [...container.querySelectorAll("[data-feature-rail]")].map((node) =>
      (node.closest("a") ?? node.querySelector("a"))?.getAttribute("href"),
    );
    expect(hrefs).toEqual(["/features/quantum-crypto", "/features/2027-prophecy"]);
  });
});

describe("トップの右の列 (2026-12-01 田平氏: 広い画面では右の列の一番上)", () => {
  const props = buildHomeCompositionProps({
    today: "2026-07-10",
    articleCutoffToday: "2026-07-10",
    contentDir: path.join(process.cwd(), "tests", "fixtures", "content", "articles"),
  });
  const copy = buildTestHomeCopy();

  it("特集があれば右の列の先頭に xl だけで出す・台帳の枠には数えない", () => {
    const { container } = render(
      <HomeComposition {...props} surfacePublished={false} copy={copy} featurePromos={[promo()]} />,
    );
    const column = container.querySelector('[data-ledger-group="lagging"]')!;
    const first = column.firstElementChild!;
    expect(first.getAttribute("data-feature-slot")).toBe("lagging-top");
    expect(first.className).toContain("hidden");
    expect(first.className).toContain("xl:block");
    expect(first.querySelector("a")?.getAttribute("href")).toBe("/features/2027-prophecy");
    expect(first.hasAttribute("data-column-module")).toBe(false);
  });

  it("2 つあれば両方を右の列の先頭の枠に並べる", () => {
    const quantum = { ...promo(), slug: "quantum-crypto", href: "/features/quantum-crypto" };
    const { container } = render(
      <HomeComposition
        {...props}
        surfacePublished={false}
        copy={copy}
        featurePromos={[promo(), quantum]}
      />,
    );
    const slot = container.querySelector("[data-feature-slot='lagging-top']")!;
    expect([...slot.querySelectorAll("a")].map((a) => a.getAttribute("href"))).toEqual([
      "/features/2027-prophecy",
      "/features/quantum-crypto",
    ]);
  });

  it("特集が無ければ何も足さない", () => {
    const { container } = render(<HomeComposition {...props} surfacePublished={false} copy={copy} />);
    expect(container.querySelector("[data-feature-slot]")).toBeNull();
  });
});

