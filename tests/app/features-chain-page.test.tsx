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
    logoKeys: { current: new Set<string>() },
    catalogArticles: [
      article("ep1", "🔬 Deep Dive｜特集「量子と暗号資産＃1」ビットコインの署名の行方", "2026-12-20T06:20:00+09:00"),
      article("ep2", "🔬 Deep Dive｜特集「量子と暗号資産＃2」BTC の移行案を読む", "2026-12-21T06:20:00+09:00"),
      article("ep3", "🔬 Deep Dive｜特集「量子と暗号資産＃3」カルダノの計画", "2026-12-22T06:20:00+09:00"),
      article("rel1", "📡 Signal｜ビットコインの量子の前置き", "2026-11-30T06:20:00+09:00"),
      article("other", "📡 Signal｜ビットコインと関係ない特集外の記事", "2026-11-29T06:20:00+09:00"),
    ],
  };
});

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("notFound");
  },
}));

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

// ロゴのディレクトリは実物 (public/features/.../logos) に頼らない
vi.mock("@/lib/features/feature-logos", () => ({
  listLogoKeys: () => logoKeys.current,
}));

// 状況表の中身は実データに頼らない (データの更新でこのテストが壊れないよう fixture を使う)
vi.mock("@/lib/features/quantum-status", async (importActual) => {
  const actual = await importActual<typeof import("@/lib/features/quantum-status")>();
  const cell = (text: string) => ({
    text,
    sources: [{ url: "https://example.org/src", labelJa: "出典" }],
    checkedJst: "2026-12-06",
  });
  const chain = (key: string, nameJa: string, rank: number, aliases: string[], withDate = true) => ({
    key,
    nameJa,
    nameEn: `${key[0]!.toUpperCase()}${key.slice(1)}`,
    symbol: key.slice(0, 3).toUpperCase(),
    aliases,
    marketCapRank: rank,
    signature: cell(`${key}-sig`),
    keyExposure: cell(`${key}-exp`),
    plan: { ...cell(`${key}-plan`), stage: "none" },
    targetYear: cell(`${key}-year`),
    decider: cell(`${key}-decider`),
    latest: { ...cell(`${key}-latest`), ...(withDate ? { dateJst: "2026-11-20" } : {}) },
  });
  const fixture = actual.parseQuantumStatus({
    marketCapAsOfJst: "2026-12-06",
    updatedJst: "2026-12-06",
    chains: [
      chain("bitcoin", "ビットコイン", 1, ["BTC"]),
      chain("cardano", "カルダノ", 19, ["ADA"]),
      chain("toncoin", "TON", 35, ["TON"], false),
      chain("solana", "ソラナ", 7, ["SOL"]),
      chain("stellar", "ステラ", 21, ["XLM"]),
      chain("midnight", "ミッドナイト", 75, ["NIGHT"]),
    ],
  });
  return { ...actual, loadQuantumStatus: () => fixture };
});

import ChainPage, { generateMetadata, generateStaticParams } from "@/app/[locale]/features/[feature]/[chain]/page";
import { getFeature, QUANTUM_CRYPTO } from "@/lib/features/features";
import { loadQuantumStatus } from "@/lib/features/quantum-status";

const params = (feature: string, chain: string, locale = "ja") => Promise.resolve({ locale, feature, chain });
const slug = QUANTUM_CRYPTO.slug;

async function renderChain(chain: string, locale = "ja") {
  return render(await ChainPage({ params: params(slug, chain, locale) }));
}

describe("チェーンのページ: 静的パラメータ", () => {
  it("static params cover every chain in status.json and nothing else", () => {
    const keys = loadQuantumStatus().chains.map((chain) => chain.key);
    // locale は親の [locale]/layout.tsx が渡す (特集のページ [feature] と同じ作り)
    const expected = keys.map((chain) => ({ feature: slug, chain }));
    expect(generateStaticParams()).toEqual(expect.arrayContaining(expected));
    expect(generateStaticParams()).toHaveLength(expected.length);
    expect(generateStaticParams().every((p) => !("locale" in p))).toBe(true);
  });
});

describe("チェーンのページ: metadata", () => {
  it("title and og image (1200x630 jpg)", async () => {
    const chain = loadQuantumStatus().chains[0]!;
    const meta = await generateMetadata({ params: params(slug, chain.key) });
    expect(meta.title).toBe(`${chain.nameJa} (${chain.nameEn}・${chain.symbol}) の量子耐性化｜${getFeature(slug)!.titleJa}`);
    expect(meta.title).toBe("ビットコイン (Bitcoin・BIT) の量子耐性化｜特集 量子と暗号資産");
    const images = (meta.openGraph as { images: Array<{ url: string; width: number; height: number; alt: string }> }).images;
    expect(images).toEqual([
      {
        url: `/features/${slug}/chains/${chain.key}-og.jpg`,
        width: 1200,
        height: 630,
        alt: "ビットコイン (Bitcoin・BIT) 特集 量子と暗号資産",
      },
    ]);
    expect((meta.twitter as { images: string[] }).images).toEqual([`/features/${slug}/chains/${chain.key}-og.jpg`]);
  });

  it("unknown chain / feature without a status table is 404", async () => {
    await expect(generateMetadata({ params: params(slug, "no-such-chain") })).rejects.toThrow("notFound");
    await expect(ChainPage({ params: params(slug, "no-such-chain") })).rejects.toThrow("notFound");
    await expect(ChainPage({ params: params("2027-prophecy", "bitcoin") })).rejects.toThrow("notFound");
    await expect(generateMetadata({ params: params("nope", "bitcoin") })).rejects.toThrow("notFound");
  });
});

describe("チェーンのページ: 中身", () => {
  it("6 欄を同じ順で・各欄に出典と M/D 時点を出す", async () => {
    const chain = loadQuantumStatus().chains.find((c) => c.key === "bitcoin")!;
    const { container } = await renderChain("bitcoin");
    expect(container.querySelector("h1")?.textContent).toBe(chain.nameJa);
    expect(container.querySelector("[data-quantum-chain-names]")?.textContent).toBe("Bitcoin · 通貨 BIT");
    const cells = Array.from(container.querySelectorAll("[data-quantum-cell]"));
    expect(cells.map((c) => c.getAttribute("data-quantum-cell"))).toEqual([
      "signature", "keyExposure", "plan", "targetYear", "decider", "latest",
    ]);
    expect(cells.map((c) => c.querySelector("dt")?.textContent)).toEqual([
      "署名の方式", "公開鍵が見える場面", "移行の計画", "目標の年", "決める人", "最新の動き",
    ]);
    for (const cell of cells) {
      expect(cell.querySelectorAll("a[href^='https://']").length).toBeGreaterThan(0);
      expect(cell.textContent).toMatch(/\d{1,2}\/\d{1,2} 時点/);
    }
  });

  it("全チェーンで同じ構造 (欄の数・順・ロゴの箱の大きさ)", async () => {
    const shapes = new Set<string>();
    for (const chain of loadQuantumStatus().chains) {
      const { container, unmount } = await renderChain(chain.key);
      const cols = Array.from(container.querySelectorAll("[data-quantum-cell]")).map((c) => c.getAttribute("data-quantum-cell"));
      const empty = container.querySelector("[data-quantum-logo-empty]");
      shapes.add(JSON.stringify([cols, empty?.getAttribute("data-size")]));
      unmount();
    }
    expect(shapes.size).toBe(1);
  });

  it("ロゴ: ファイルがあれば img (alt 空)・無ければ同じ大きさの空きの箱", async () => {
    logoKeys.current = new Set();
    const missing = await renderChain("bitcoin");
    expect(missing.container.querySelector("img")).toBeNull();
    const box = missing.container.querySelector("[data-quantum-logo-empty]");
    expect(box?.getAttribute("data-size")).toBe("138x66");
    missing.unmount();
    logoKeys.current = new Set(["bitcoin"]);
    try {
      const present = await renderChain("bitcoin");
      const img = present.container.querySelector("h1 img");
      expect(img?.getAttribute("src")).toBe(`/features/${slug}/logos/bitcoin.png`);
      expect(img?.getAttribute("alt")).toBe("");
      expect(img?.getAttribute("height")).toBe("48");
      expect(img?.className).toContain("object-contain");
    } finally {
      logoKeys.current = new Set();
    }
  });

  it("全チェーンでロゴの下地の外寸が同じ (横長の solana・midnight・stellar も)", async () => {
    const keys = ["bitcoin", "cardano", "toncoin", "solana", "midnight", "stellar"];
    logoKeys.current = new Set(keys);
    try {
      const boxes = new Set<string>();
      const inners = new Set<string>();
      for (const key of keys) {
        const r = await renderChain(key);
        const img = r.container.querySelector("h1 img") as HTMLImageElement;
        const plate = img.closest("[data-quantum-logo-plate]") as HTMLElement;
        boxes.add(`${plate.className}|${plate.style.width}|${plate.style.height}|${plate.style.padding}|${plate.style.boxSizing}`);
        const inner = plate.firstElementChild as HTMLElement;
        inners.add(`${inner.style.width}|${inner.style.height}|${img.className}`);
        r.unmount();
      }
      expect(Array.from(boxes)).toEqual([expect.stringMatching(/bg-white.*\|138px\|66px\|8px\|border-box$/)]);
      expect(Array.from(inners)).toEqual([expect.stringMatching(/^120px\|48px\|.*object-contain/)]);
    } finally {
      logoKeys.current = new Set();
    }
  });

  it("特集の注記をナビの下に出す (特集のページと同じ見た目)", async () => {
    const { container } = await renderChain("bitcoin");
    const note = container.querySelector("article > p:last-child") as HTMLElement;
    expect(note.textContent).toBe(QUANTUM_CRYPTO.noteJa);
    expect(note.className).toContain("text-[11px]");
    expect(note.className).toContain("border-t");
    const nav = container.querySelector("[data-quantum-chain-nav]")!;
    expect(nav.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("記事: 題に名前か別名を含む特集の回と関連記事だけ・無ければ節ごと出さない", async () => {
    const original = QUANTUM_CRYPTO.relatedArticleHrefs;
    (QUANTUM_CRYPTO as { relatedArticleHrefs?: readonly string[] }).relatedArticleHrefs = ["/articles/rel1", "/articles/missing"];
    try {
      const status = loadQuantumStatus();
      const bitcoin = status.chains.find((c) => c.key === "bitcoin")!;
      const { container } = await renderChain("bitcoin");
      const section = container.querySelector("[data-quantum-chain-articles]");
      const hrefs = Array.from(section?.querySelectorAll("a") ?? []).map((a) => a.getAttribute("href"));
      // 名前の一致 (ep1・rel1) と別名 (BTC → ep2) が入る。特集外の記事・他チェーンの回は入らない
      expect(bitcoin.aliases).toContain("BTC");
      expect(hrefs).toContain("/articles/ep1");
      expect(hrefs).toContain("/articles/rel1");
      expect(hrefs).not.toContain("/articles/other");
      expect(hrefs).not.toContain("/articles/ep3");
      expect(hrefs).toContain("/articles/ep2");
      // 題の先頭の種別のラベル (「📡 Signal｜」「🔬 Deep Dive｜」) は外す (特集の回の一覧と同じ)
      const titles = Array.from(section?.querySelectorAll("a") ?? []).map((a) => a.textContent);
      expect(titles).toContain("ビットコインの量子の前置き");
      expect(titles.some((t) => t?.includes("Signal｜") || t?.includes("Deep Dive｜"))).toBe(false);
      expect(section?.querySelector("h2")?.textContent).toBe("このチェーンを扱った記事");
    } finally {
      (QUANTUM_CRYPTO as { relatedArticleHrefs?: readonly string[] }).relatedArticleHrefs = original;
    }
    const cardano = await renderChain("cardano");
    const hrefs = Array.from(cardano.container.querySelectorAll("[data-quantum-chain-articles] a")).map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual(["/articles/ep3"]);
    cardano.unmount();
  });

  it("特集のページの 12 本より古い関連記事も、チェーンのページは全部の中から拾う", async () => {
    const original = QUANTUM_CRYPTO.relatedArticleHrefs;
    const fillers = Array.from({ length: 12 }, (_, i) => `/articles/fill${i}`);
    catalogArticles.push(
      ...fillers.map((href, i) => ({
        articleId: `fill${i}`, family: "signal" as const, titleJa: `📡 Signal｜関係ない記事 ${i}`,
        publishedAtJst: "2026-12-05T06:20:00+09:00", publishedLabel: "12-05", lanes: [], href,
      })),
      { articleId: "oldsol", family: "signal" as const, titleJa: "📡 Signal｜ソラナの古い耐量子の記事", publishedAtJst: "2026-10-01T06:20:00+09:00", publishedLabel: "10-01", lanes: [], href: "/articles/oldsol" },
    );
    (QUANTUM_CRYPTO as { relatedArticleHrefs?: readonly string[] }).relatedArticleHrefs = [...fillers, "/articles/oldsol"];
    try {
      const { container } = await renderChain("solana");
      const hrefs = Array.from(container.querySelectorAll("[data-quantum-chain-articles] a")).map((a) => a.getAttribute("href"));
      expect(hrefs).toEqual(["/articles/oldsol"]);
    } finally {
      (QUANTUM_CRYPTO as { relatedArticleHrefs?: readonly string[] }).relatedArticleHrefs = original;
      catalogArticles.splice(catalogArticles.length - 13, 13);
    }
  });

  it("記事が無ければ節も見出しも出さない", async () => {
    const chains = loadQuantumStatus().chains.filter((c) => c.key !== "bitcoin" && c.key !== "cardano");
    if (chains.length === 0) return;
    const { container } = await renderChain(chains[0]!.key);
    expect(container.querySelector("[data-quantum-chain-articles]")).toBeNull();
  });

  it("出来事の日が無いチェーン (TON) は日付を出さず、確認日だけ出す", async () => {
    const { container } = await renderChain("toncoin");
    const latest = container.querySelector("[data-quantum-cell='latest']")!;
    expect(latest.textContent).toContain("toncoin-latest");
    expect(latest.textContent).toContain("12/6 時点");
    expect(latest.querySelector("[data-quantum-event-date]")).toBeNull();
    const dated = await renderChain("bitcoin");
    expect(dated.container.querySelector("[data-quantum-event-date]")?.textContent).toBe("11/20");
  });

  it("特集のページと表の行へのリンク", async () => {
    const { container } = await renderChain("bitcoin");
    const hrefs = Array.from(container.querySelectorAll("[data-quantum-chain-nav] a")).map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual([`/features/${slug}`, `/features/${slug}#bitcoin`]);
  });
});
