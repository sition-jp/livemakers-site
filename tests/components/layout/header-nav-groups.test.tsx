/* @vitest-environment jsdom */
import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { getSnapshotChromeMeta } from "@/lib/home/market-snapshot";
import ja from "@/messages/ja.json";

vi.mock("next/navigation", () => ({
  usePathname: () => "/ja",
}));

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
  usePathname: () => "/",
}));

function renderHeader(futureAtlasNav: boolean) {
  return render(
    <NextIntlClientProvider locale="ja" messages={ja}>
      <Header futureAtlasNav={futureAtlasNav}
      />
    </NextIntlClientProvider>,
  );
}

function renderFooter(futureAtlasNav: boolean) {
  return render(
    <NextIntlClientProvider locale="ja" messages={ja}>
      <Footer futureAtlasNav={futureAtlasNav} />
    </NextIntlClientProvider>,
  );
}

describe("flat header nav (2026-08-14 田平氏指示 — dropdown 廃止)", () => {
  const EXPECTED_UNPUBLISHED = [
    "/",
    "/sessions/archive",
    // 2026-09-21 田平氏 GO (案 1): 速報はトップ帯と対でナビ先頭 (Intelligence Terminal の次)
    "/articles/series/flash",
    "/articles/series/daily-intel",
    "/articles/series/signal",
    "/articles/series/deep-dive",
    // 2026-11-14 田平氏指示: 動画 (YouTube の受け皿) は Deep Dive と 朝の12指標の間
    // (旧 2026-10-31: 節目シグナルと About の間)
    "/videos",
      "/features",
    "/articles/series/mkt12-morning",
    "/articles/series/mkt12-weekend",
    "/articles/series/event-risk-radar",
    "/articles/series/weekly-brief",
    "/articles/series/future-map",
    // 2026-10-29 田平氏: 金融再起動の現在地は次の時代の地図の後ろ・節目シグナルはその後ろ
    "/articles/series/restart-map",
    // 2026-11-23: サイクル予報は金融再起動の現在地の後ろ・節目シグナルの前
    "/articles/series/cycle-forecast",
    "/articles/series/landmark",
    "/about",
  ];

  it("renders the flat left-aligned nav in the fixed order (unpublished)", () => {
    const { container } = renderHeader(false);
    const nav = container.querySelector('nav[aria-label="primary"]')!;
    expect([...nav.querySelectorAll("a")].map((a) => a.getAttribute("href")))
      .toEqual(EXPECTED_UNPUBLISHED);
    // dropdown は存在しない (ポップアップなしの田平氏指示)
    expect(container.querySelector('button[aria-controls="articles-menu"]'))
      .toBeNull();
    // 先頭 2 つのラベル
    const labels = [...nav.querySelectorAll("a")].map((a) => a.textContent);
    expect(labels[0]).toBe("トップ");
    expect(labels[1]).toBe("Intelligence Terminal");
    expect(labels[2]).toBe("速報");
  });

  it("swaps future-map for future-atlas at the same slot when published", () => {
    const { container } = renderHeader(true);
    const nav = container.querySelector('nav[aria-label="primary"]')!;
    const hrefs = [...nav.querySelectorAll("a")].map((a) =>
      a.getAttribute("href"),
    );
    expect(hrefs).not.toContain("/articles/series/future-map");
    // 次の時代の地図と同じ位置 (Weekly Brief の後・金融再起動の現在地の前)
    expect(hrefs).toEqual(
      EXPECTED_UNPUBLISHED.map((href) =>
        href === "/articles/series/future-map" ? "/future-atlas" : href,
      ),
    );
  });

  it("exposes a mobile disclosure with the same flat order", () => {
    renderHeader(false);
    const menuButton = screen.getByRole("button", { name: "メニュー" });
    expect(menuButton).toHaveAttribute("aria-expanded", "false");
    expect(document.getElementById("mobile-menu")).toBeNull();

    fireEvent.click(menuButton);
    expect(menuButton).toHaveAttribute("aria-expanded", "true");
    const mobile = document.getElementById("mobile-menu")!;
    expect([...mobile.querySelectorAll("a")].map((a) => a.getAttribute("href")))
      .toEqual(EXPECTED_UNPUBLISHED);
  });

  it("renders the footer nav in the same flat order", () => {
    const { container } = renderFooter(false);
    const nav = container.querySelector('nav[aria-label="footer"]')!;
    expect([...nav.querySelectorAll("a")].map((a) => a.getAttribute("href")))
      .toEqual(EXPECTED_UNPUBLISHED);
  });
});
