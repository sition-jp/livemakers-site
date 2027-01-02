/* @vitest-environment jsdom */
import path from "node:path";

import { render } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { HomeComposition } from "@/components/home/HomeComposition";
import {
  buildHomeCompositionProps,
  resolveHomeRadarSource,
} from "@/lib/home/build-home-props";
import {
  GRADIENT_REGIONS,
  REGION_MODULES,
  SPLIT_MODULES,
} from "@/lib/home/gradient-ledger";
import { buildFeaturePlacement } from "@/lib/features/promo";
import { orderLaggingModules } from "@/lib/home/lagging-order";
import { buildTestHomeCopy } from "@/lib/home/home-copy";

vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string;
    children: ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe("gradient home composition (doctrine §4 gradient ledger, G44)", () => {
  const props = buildHomeCompositionProps({
    today: "2026-07-10",
    articleCutoffToday: "2026-07-10",
    contentDir: path.join(process.cwd(), "tests", "fixtures", "content", "articles"),
  });
  const copy = buildTestHomeCopy();

  const renderHome = () =>
    render(
      <HomeComposition {...props} surfacePublished={false} copy={copy} />,
    );

  it("renders the four regions in ledger DOM order", () => {
    const { container } = renderHome();
    const groups = [...container.querySelectorAll("[data-ledger-group]")].map(
      (element) => element.getAttribute("data-ledger-group"),
    );
    expect(groups).toEqual([...GRADIENT_REGIONS]);
  });

  it("exposes the server-selected article catalog source on the root", () => {
    const { container } = render(
      <HomeComposition
        {...props}
        catalogSource="repository_plus_feed"
        surfacePublished={false}
        copy={copy}
      />,
    );

    expect(container.firstElementChild).toHaveAttribute(
      "data-home-catalog-source",
      "repository_plus_feed",
    );
  });

  it("exposes the honest-empty radar source on the root when nothing was injected (G43-d)", () => {
    // The fixture-backed `props` above never injects radar/promotions.
    // radarSource is resolved outside the builder (fix round 1, mirrors
    // catalogSource) — resolveHomeRadarSource degrades to honest-empty for
    // the same production-equivalent args, and HomeComposition's own default
    // (no explicit radarSource prop passed by renderHome) renders the same.
    expect(resolveHomeRadarSource({})).toBe("empty");
    const { container } = renderHome();
    expect(container.firstElementChild).toHaveAttribute(
      "data-home-radar-source",
      "empty",
    );
  });

  it("renders modules per region in ledger order (lagging article block newest-first, 2026-08-23 田平氏 GO A)", () => {
    const { container } = renderHome();
    for (const region of GRADIENT_REGIONS) {
      const section = container.querySelector(
        `[data-ledger-group="${region}"]`,
      )!;
      expect(section, region).not.toBeNull();
      const modules = [
        ...section.querySelectorAll("[data-column-module]"),
      ].map((element) => element.getAttribute("data-column-module"));
      const expected =
        region === "lagging"
          ? orderLaggingModules(props.slots)
          : [...REGION_MODULES[region]];
      expect(modules, region).toEqual(expected);
      // every region still renders exactly the ledger's module set
      expect([...modules].sort(), region).toEqual(
        [...REGION_MODULES[region]].sort(),
      );
    }
  });

  // 2026-10-26 田平氏 GO (スマホの並び): 表示の順番は HTML の順番のまま。スマホ
  // だけの表現 (xl:hidden) と PC だけの表現 (hidden xl:block) を出し分けて並べる。
  // Tailwind の class で「その幅で見えるか」を判定する (jsdom はレイアウトを持たない)。
  const visibleModules = (container: HTMLElement, width: "mobile" | "xl") =>
    [...container.querySelectorAll("[data-column-module]")]
      .filter((element) => {
        for (let node: Element | null = element; node; node = node.parentElement) {
          if (node.hasAttribute("hidden")) return false;
          const classes = [...node.classList];
          if (width === "mobile" && classes.includes("hidden")) return false;
          if (width === "xl") {
            if (classes.includes("xl:hidden")) return false;
            if (
              classes.includes("hidden") &&
              !classes.some((name) => /^(sm|md|lg|xl):(block|flex|grid)$/.test(name))
            ) {
              return false;
            }
          }
        }
        return true;
      })
      .map((element) => element.getAttribute("data-column-module"));

  // 資金調達が 0 本なら枠は hidden (列の余白を取らない) — 見える並びから外す
  // 動画の窓 (video) も YouTube に上がった回が無ければ hidden。この fixture には無い
  const funding = props.slots.fundingArticles.length > 0 ? ["funding"] : [];
  // 「特集」の棚 (feature-shelf) も、棚に移った特集が無ければ hidden。この fixture には無い

  // 2026-10-26 田平氏 GO (2 回目): スマホも Intelligence Terminal を先頭に PC と同じ
  // 部品 (セッションカード + 本日の更新予定の全行) で出し、その下に Daily Intel・12指標。
  // 旧スマホのセッション 1 行はセッション名が「昼・ア…」と切れて読めなかった。
  // 2026-12-18 田平氏 GO: スマホでは Deep Dive (と最新の動画) を 12指標の小カードの直下へ上げ、
  // 12指標のマス・レーン補完値はページの一番下へ下げる。PC の並びは下のテストで固定したまま。
  it("stacks the mobile page: Intelligence Terminal → Daily Intel → 12 indicators → Deep Dive → … → latest articles → market data", () => {
    const { container } = renderHome();
    const lagging = orderLaggingModules(props.slots).filter(
      (module) =>
        ![
          "deep-dive",
          "video",
          "event-risk-mobile",
          "feature-shelf",
          "latest-articles",
          "mkt12-tiles-mobile",
          "lane-values-mobile",
          "turning-point-reserved",
        ].includes(module),
    );
    expect(visibleModules(container, "mobile")).toEqual([
      "session-now",
      "schedule",
      "lead-card-mobile",
      "mkt12-card-mobile",
      "deep-dive-mobile",
      "flash-list",
      "headlines",
      "signal-timeline",
      ...funding,
      ...lagging,
      "event-risk-mobile",
      "latest-articles",
      "mkt12-tiles-mobile",
      "lane-values-mobile",
    ]);
    // セッションカードは Intelligence Terminal の見出しのすぐ下
    const leading = container.querySelector('[data-ledger-group="leading"]')!;
    const heading = leading.querySelector("h2")!;
    expect(heading.nextElementSibling?.getAttribute("data-column-module")).toBe("session-now");
    // 本日の更新予定はスマホでも PC と同じ全行 (幅で出し分けない)
    const schedule = leading.querySelector('[data-column-module="schedule"]')!;
    expect(schedule.querySelector(".hidden, .md\\:hidden")).toBeNull();
    expect(schedule.querySelector("h3")?.textContent).toBe(copy.schedule.title);
    expect(schedule.querySelector('a[href="/sessions/archive"]')).not.toBeNull();
    // 注目銘柄の行はスマホ幅で切らない (折り返す)・md 以上は 1 行で truncate
    const focusLines = [...schedule.querySelectorAll("[data-schedule-focus]")];
    expect(focusLines.length).toBeGreaterThan(0);
    for (const line of focusLines) {
      expect(line.classList.contains("truncate")).toBe(false);
      expect(line.classList.contains("md:truncate")).toBe(true);
    }
  });

  it("keeps the desktop columns unchanged by the mobile order", () => {
    const { container } = renderHome();
    // スマホ専用の部品 (SPLIT_MODULES のキー) は PC では見えない
    const lagging = orderLaggingModules(props.slots).filter(
      (module) =>
        !["video", "feature-shelf", "turning-point-reserved"].includes(module) && !(module in SPLIT_MODULES),
    );
    expect(visibleModules(container, "xl")).toEqual([
      "session-now",
      "schedule",
      "focus",
      "event-risk",
      "flash-list",
      "headlines",
      "lead-article",
      "mkt12-reading",
      "signal-timeline",
      ...funding,
      "mkt12-tiles",
      "lane-values",
      ...lagging,
    ]);
  });

  // 2027-01-02 田平氏 GO: 一番上の期間を終えた特集は「最新の記事」のすぐ上の棚へ (どの幅でも同じ位置)
  it("puts the feature shelf right above the latest articles on both widths", () => {
    const { shelf } = buildFeaturePlacement({
      articles: [],
      locale: "ja",
      now: new Date("2027-01-12T00:00:00Z"),
    });
    const { container } = render(
      <HomeComposition {...props} surfacePublished={false} copy={copy} featureShelf={shelf} />,
    );
    for (const width of ["mobile", "xl"] as const) {
      const visible = visibleModules(container, width);
      expect(visible.indexOf("feature-shelf")).toBe(visible.indexOf("latest-articles") - 1);
      expect(visible).toContain("feature-shelf");
    }
    expect(container.querySelectorAll("[data-feature-shelf-item]")).toHaveLength(2);
    expect(container.querySelector("[data-feature-rail]")).toBeNull();
  });

  it("shows the latest video right under Deep Dive on mobile, and keeps the desktop video in the right column", () => {
    const videoCard = {
      video: {
        slug: "ep001-finance-reboot",
        href: "/videos/ep001-finance-reboot",
        titleJa: "金融は再起動している",
        subtitleJa: "副題",
        durationSeconds: 2303,
        eyecatch: { src: "/thumbnails/video-ep001-finance-reboot.jpg", width: 1536, height: 1024, alt: "絵" },
      },
      heading: "最新の動画",
      watchLabel: "動画を見る",
    };
    const { container } = render(
      <HomeComposition {...props} surfacePublished={false} copy={copy} videoCard={videoCard} />,
    );
    const mobile = visibleModules(container, "mobile");
    expect(mobile.slice(mobile.indexOf("deep-dive-mobile"), mobile.indexOf("deep-dive-mobile") + 3)).toEqual([
      "deep-dive-mobile",
      "video-mobile",
      "flash-list",
    ]);
    expect(mobile).not.toContain("video");
    const desktop = visibleModules(container, "xl");
    expect(desktop).toContain("video");
    expect(desktop).not.toContain("video-mobile");
    const mobileVideo = container.querySelector('[data-column-module="video-mobile"]')!;
    expect(mobileVideo.querySelector('a[href="/videos/ep001-finance-reboot"]')).not.toBeNull();
  });

  it("hides the mobile video slot when no video is on YouTube yet", () => {
    const { container } = renderHome();
    const slot = container.querySelector('[data-column-module="video-mobile"]')!;
    expect(slot).toHaveAttribute("hidden");
    expect(slot.childElementCount).toBe(0);
  });

  // doctrine §4 追加規則: 出し分けた片方は必ず隠れ、同じ部品が同じ幅で 2 回見えない
  it("never shows a split module and its counterpart at the same width", () => {
    const { container } = renderHome();
    for (const width of ["mobile", "xl"] as const) {
      const visible = visibleModules(container, width);
      for (const [mobile, desktop] of Object.entries(SPLIT_MODULES)) {
        expect(
          visible.includes(mobile) && visible.includes(desktop),
          `${width}: ${mobile} + ${desktop}`,
        ).toBe(false);
      }
    }
  });

  it("renders the same Deep Dive and market data in the mobile copies as on desktop", () => {
    const { container } = renderHome();
    const text = (module: string) =>
      container.querySelector(`[data-column-module="${module}"]`)!.textContent;
    expect(text("deep-dive-mobile")).toBe(text("deep-dive"));
    expect(text("mkt12-tiles-mobile")).toBe(text("mkt12-tiles"));
    expect(text("lane-values-mobile")).toBe(text("lane-values"));
    // スマホ用の Deep Dive は索引扱い (記事 id の重複検査の対象外・gate 6)
    const mobileDeepDive = container.querySelector('[data-column-module="deep-dive-mobile"]')!;
    for (const anchor of mobileDeepDive.querySelectorAll("a[href]")) {
      expect(anchor.closest("[data-index-nav]")).not.toBeNull();
    }
  });

  it("keeps the mobile-only Daily Intel and 12 indicators cards free of data-article-id", () => {
    const { container } = renderHome();
    expect(container.querySelector('[data-ledger-group="hero"]')).toBeNull();
    for (const module of ["lead-card-mobile", "mkt12-card-mobile"]) {
      const wrapper = container.querySelector(`[data-column-module="${module}"]`)!;
      expect(wrapper.classList.contains("xl:hidden"), module).toBe(true);
      expect(wrapper.querySelectorAll("[data-article-id]"), module).toHaveLength(0);
    }
  });

  it("keeps the Daily Intel and 12 indicators desks desktop-only (single representation)", () => {
    const { container } = renderHome();
    for (const module of ["lead-article", "mkt12-reading"]) {
      const wrapper = container.querySelector(
        `[data-column-module="${module}"]`,
      )!;
      const hasDesktopOnly = (element: Element): boolean =>
        element.classList.contains("hidden") &&
        element.classList.contains("xl:block");
      expect(
        hasDesktopOnly(wrapper) ||
          [...wrapper.querySelectorAll("*")].some(hasDesktopOnly),
        module,
      ).toBe(true);
    }
  });

  it("no longer renders the masthead inside the composition (hoisted to page.tsx)", () => {
    const { container } = renderHome();
    expect(container.querySelector("h1")).toBeNull();
    expect(container.textContent).not.toContain(copy.masthead.title);
    expect(container.textContent).not.toContain(copy.masthead.subtitle);
  });

  it("keeps the turning-point reserved seat hidden and empty", () => {
    const { container } = renderHome();
    const seat = container.querySelector(
      '[data-column-module="turning-point-reserved"]',
    )!;
    expect(seat.hasAttribute("hidden")).toBe(true);
    expect(seat.getAttribute("aria-hidden")).toBe("true");
    expect(seat.textContent).toBe("");
  });

  it("renders the mkt12 reading as latest-only + archive link (Phase 3, 2026-08-14 / 2026-10-26 で 8/22 の欄へ戻す)", () => {
    const { container } = renderHome();
    const reading = container.querySelector("[data-mkt12-reading]")!;
    expect(reading).not.toBeNull();
    expect(reading.getAttribute("data-mkt12-variant")).toBe("morning");
    expect(
      [...reading.querySelectorAll("[data-mkt12-role]")].map((element) =>
        element.getAttribute("data-mkt12-role"),
      ),
    ).toEqual(["hero", "archive-link"]);
    const archiveLink = reading.querySelector(
      '[data-mkt12-role="archive-link"] a',
    )!;
    expect(archiveLink.getAttribute("href")).toBe(
      "/articles/series/mkt12-morning",
    );
  });

  // 2026-08-15 田平氏 GO: 土曜は mkt12-reading 枠を週末版モードへ切替
  // (2026-07-11 は土曜・fixture に当日週末版は無い = awaiting 分岐)
  it("switches the mkt12 reading to the weekend variant on Saturday", () => {
    // today (market clock) は fixture snapshot の 2026-07-10 のまま、
    // 記事時計 articleCutoffToday だけを土曜 2026-07-11 に進める
    const saturdayProps = buildHomeCompositionProps({
      today: "2026-07-10",
      articleCutoffToday: "2026-07-11",
      contentDir: path.join(
        process.cwd(),
        "tests",
        "fixtures",
        "content",
        "articles",
      ),
    });
    const { container } = render(
      <HomeComposition {...saturdayProps} surfacePublished={false} copy={copy} />,
    );
    const reading = container.querySelector("[data-mkt12-reading]")!;
    expect(reading.getAttribute("data-mkt12-variant")).toBe("weekend");
    // 2026-10-26: 8/22 の欄へ戻したので見出し h3 も週末系
    expect(reading.querySelector("h3")?.textContent).toBe(copy.mkt12.articleTitleWeekend);
    expect(reading.textContent).toContain(copy.mkt12.awaitingWeekend);
    expect(reading.textContent).toContain(copy.mkt12.previousWeekend);
    const previousLink = reading.querySelector(
      '[data-mkt12-role="hero"] a',
    )!;
    expect(previousLink.getAttribute("href")).toContain(
      "mkt12-weekend-2026-07-04",
    );
    const archiveLink = reading.querySelector(
      '[data-mkt12-role="archive-link"] a',
    )!;
    expect(archiveLink.getAttribute("href")).toBe(
      "/articles/series/mkt12-weekend",
    );
  });
});
