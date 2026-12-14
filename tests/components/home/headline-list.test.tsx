/* @vitest-environment jsdom */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { HeadlineList, resetHeadlinesForTest } from "@/components/home/HeadlineList";
import { buildTestHomeCopy } from "@/lib/home/home-copy";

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

const copy = buildTestHomeCopy().headlines;
const items = Array.from({ length: 12 }, (_, i) => ({
  id: `x_${i}`,
  headline: `見出し${i}`,
  detail: i === 0 ? "補足の1行" : "",
  source: "ロイター",
  url: `https://x.com/a/status/${i}`,
  publishedAtJst: "2026-12-14T23:49:00+09:00",
}));
const respond = (body: unknown) =>
  vi.stubGlobal("fetch", vi.fn(async () => Response.json(body)));

beforeEach(() => resetHeadlinesForTest());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("HeadlineList", () => {
  it("トップでは 10 本と一覧へのリンクを出す", async () => {
    respond({ items });
    const { container } = render(<HeadlineList copy={copy} limit={10} />);
    await screen.findByText("見出し0");
    expect(container.querySelectorAll("li")).toHaveLength(10);
    expect(screen.getByText("補足の1行")).toBeTruthy();
    // スマホは 5 本まで (Signal を押し下げすぎない)
    expect(container.querySelectorAll("li.hidden")).toHaveLength(5);
    expect(container.querySelector('a[href="/news"]')).not.toBeNull();
  });

  it("押すと元の投稿を別のタブで開く", async () => {
    respond({ items: items.slice(0, 1) });
    render(<HeadlineList copy={copy} limit={10} />);
    const link = (await screen.findByText("見出し0")).closest("a")!;
    expect(link.getAttribute("href")).toBe("https://x.com/a/status/0");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer nofollow");
    expect(link.textContent).toContain("ロイター");
    expect(link.textContent).toContain("12/14 23:49");
  });

  it("トップでは 1 本も無ければ欄ごと出さない", async () => {
    respond({ items: [] });
    const { container } = render(<HeadlineList copy={copy} limit={10} />);
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(container.innerHTML).toBe("");
  });

  it("応答の形が違っても止まらず、欄を出さない", async () => {
    respond({ schema: "other" });
    const { container } = render(<HeadlineList copy={copy} limit={10} />);
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(container.innerHTML).toBe("");
  });

  it("一覧ページでは全部を出し、無ければその旨を書く", async () => {
    respond({ items });
    const { container } = render(<HeadlineList copy={copy} />);
    await screen.findByText("見出し11");
    expect(container.querySelector('a[href="/news"]')).toBeNull();
    cleanup();
    resetHeadlinesForTest();
    respond({ items: [] });
    render(<HeadlineList copy={copy} />);
    expect(await screen.findByText(copy.empty)).toBeTruthy();
  });
});
