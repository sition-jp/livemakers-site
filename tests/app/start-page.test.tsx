// @vitest-environment jsdom
import { existsSync } from "node:fs";

import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next-intl/server", () => ({ setRequestLocale: () => {} }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import StartPage, { generateMetadata } from "@/app/[locale]/start/page";
import { SERIES_SLUGS } from "@/lib/articles/article-model";
import { FEATURES, featureHref } from "@/lib/features/features";

afterEach(cleanup);

const ja = { params: Promise.resolve({ locale: "ja" }) };

describe("はじめての方へ (/ja/start)", () => {
  it("links only to pages that exist", async () => {
    render(await StartPage(ja));
    const hrefs = screen.getAllByRole("link").map((a) => a.getAttribute("href")!);
    const internal = hrefs.filter((href) => href.startsWith("/"));
    expect(internal.length).toBeGreaterThanOrEqual(10);
    for (const href of internal) {
      const series = href.match(/^\/articles\/series\/(.+)$/)?.[1];
      if (series) expect(SERIES_SLUGS as readonly string[]).toContain(series);
      else if (href.startsWith("/features/")) expect(FEATURES.map((f) => featureHref(f))).toContain(href);
      else expect(existsSync(`app/[locale]${href}/page.tsx`), href).toBe(true);
    }
    expect(hrefs.filter((href) => !href.startsWith("/")).sort()).toEqual([
      "https://www.youtube.com/@LiveMakersCom",
      "https://x.com/LiveMakersCom",
    ]);
  });

  it("says that AI writes and that many articles are published automatically", async () => {
    render(await StartPage(ja));
    expect(document.body.textContent).toContain("検査を通った記事の多くは自動で公開されます");
    expect(document.body.textContent).toContain("売買はすすめません");
  });

  // 2026-12-24 田平氏指定の言葉
  it("names the themes the owner asked for", async () => {
    render(await StartPage(ja));
    const meta = await generateMetadata(ja);
    for (const word of ["世界秩序", "地政学", "科学技術", "インテリジェンス・ターミナル"]) {
      expect(document.body.textContent).toContain(word);
      expect(meta.description).toContain(word);
    }
  });

  it("has its own link card title and description", async () => {
    const meta = await generateMetadata(ja);
    expect(meta.openGraph?.title).toBe("はじめての方へ｜LiveMakers");
    expect(meta.twitter?.title).toBe("はじめての方へ｜LiveMakers");
    expect(meta.openGraph?.description).toBe(meta.description);
    expect(meta.openGraph?.images).toEqual([
      expect.objectContaining({ url: "/og-home-horizon.jpg", width: 1200, height: 630 }),
    ]);
  });

  it("is Japanese only", async () => {
    const en = { params: Promise.resolve({ locale: "en" }) };
    await expect(StartPage(en)).rejects.toThrow("NOT_FOUND");
    await expect(generateMetadata(en)).rejects.toThrow("NOT_FOUND");
    expect((await generateMetadata(ja)).alternates?.languages).not.toHaveProperty("en");
  });
});
