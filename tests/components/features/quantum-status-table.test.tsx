/* @vitest-environment jsdom */
import { render } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { QuantumStatusTable } from "@/components/features/QuantumStatusTable";
import { parseQuantumStatus } from "@/lib/features/quantum-status";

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

function cell(text: string, checked = "2026-12-06") {
  return {
    text,
    sources: [{ url: `https://example.org/${encodeURIComponent(text)}`, labelJa: `${text}の出典` }],
    checkedJst: checked,
  };
}
function chain(key: string, rank: number, name: string) {
  return {
    key,
    nameJa: name,
    nameEn: `${key[0]!.toUpperCase()}${key.slice(1)}`,
    symbol: key.slice(0, 3).toUpperCase(),
    marketCapRank: rank,
    signature: cell(`${key}-sig`, "2026-12-03"),
    keyExposure: cell(`${key}-exp`),
    plan: { ...cell(`${key}-plan`), stage: "discussion" },
    targetYear: cell(`${key}-year`),
    decider: cell(`${key}-decider`),
    latest: { ...cell(`${key}-latest`), dateJst: "2026-11-20" },
  };
}
const status = parseQuantumStatus({
  marketCapAsOfJst: "2026-12-05",
  updatedJst: "2026-12-06",
  // 順不同で渡す (parse が時価総額の順に並べる)
  chains: [
    chain("ethereum", 2, "イーサリアム"),
    chain("bitcoin", 1, "ビットコイン"),
    { ...chain("solana", 3, "ソラナ"), plan: { ...cell("solana-plan"), stage: "live", stageScopeJa: "希望した口座だけ" } },
  ],
});

const copy = {
  heading: "チェーン別の状況",
  scrollHint: "横に動かすと全部の欄が見られます",
  scrollLabel: "チェーン別の状況の表 (横にスクロールできます)",
  meta: (capDate: string, updated: string) => `時価総額の順 (${capDate} 時点)・表の更新 ${updated}`,
  checkedAt: (date: string) => `${date} 時点`,
  currency: (symbol: string) => `通貨 ${symbol}`,
  chain: "チェーン",
  columns: {
    signature: "署名の方式",
    keyExposure: "公開鍵が見える場面",
    plan: "移行の計画",
    targetYear: "目標の年",
    decider: "決める人",
    latest: "最新の動き",
  },
};

function renderTable(keys: string[]) {
  return render(
    <QuantumStatusTable status={status} featureSlug="quantum-crypto" availableLogoKeys={new Set(keys)} copy={copy} />,
  );
}

describe("QuantumStatusTable", () => {
  it("renders rows in marketCapRank order with same logo size", () => {
    const { container } = renderTable(["bitcoin", "ethereum", "solana"]);
    const rows = Array.from(container.querySelectorAll("[data-quantum-row]"));
    expect(rows.map((r) => r.id)).toEqual(["bitcoin", "ethereum", "solana"]);
    const imgs = Array.from(container.querySelectorAll("img"));
    expect(imgs).toHaveLength(3);
    expect(new Set(imgs.map((i) => `${i.getAttribute("height")}|${i.className}`)).size).toBe(1);
    expect(imgs[0]?.getAttribute("src")).toBe("/features/quantum-crypto/logos/bitcoin.png");
    // 名前が隣に文字で出るので、ロゴは飾り (読み上げで名前が 2 回にならないように)
    expect(imgs.every((i) => i.getAttribute("alt") === "")).toBe(true);
  });

  it("each row links to chain page and has anchor id", () => {
    const { container } = renderTable(["bitcoin"]);
    const row = container.querySelector("#ethereum");
    expect(row).not.toBeNull();
    expect(row?.querySelector("a[data-quantum-chain-link]")?.getAttribute("href")).toBe(
      "/features/quantum-crypto/ethereum",
    );
  });

  it("each cell shows checked date as M/D and source links", () => {
    const { container } = renderTable([]);
    const row = container.querySelector("#bitcoin")!;
    const sig = row.querySelector("[data-quantum-cell='signature']")!;
    expect(sig.textContent).toContain("bitcoin-sig");
    expect(sig.textContent).toContain("12/3 時点");
    const link = sig.querySelector("a")!;
    expect(link.getAttribute("href")).toBe("https://example.org/bitcoin-sig");
    expect(link.getAttribute("rel")).toContain("noopener");
    for (const name of ["signature", "keyExposure", "plan", "targetYear", "decider", "latest"]) {
      const c = row.querySelector(`[data-quantum-cell='${name}']`)!;
      expect(c.querySelector("a[href^='https://']")).not.toBeNull();
      expect(c.textContent).toMatch(/\d+\/\d+ 時点/);
    }
    expect(row.querySelector("[data-quantum-cell='plan']")?.textContent).toContain("議論中");
    expect(row.querySelector("[data-quantum-cell='latest'] [data-quantum-event-date]")?.textContent).toBe("11/20");
  });

  it("latest.dateJst が無いチェーンは出来事の日を出さず、確認日 (M/D 時点) だけ出す", () => {
    const noDate = chain("toncoin", 4, "TON");
    delete (noDate.latest as { dateJst?: string }).dateJst;
    const st = parseQuantumStatus({ marketCapAsOfJst: "2026-12-05", updatedJst: "2026-12-06", chains: [noDate] });
    const { container } = render(
      <QuantumStatusTable status={st} featureSlug="quantum-crypto" availableLogoKeys={new Set()} copy={copy} />,
    );
    const latest = container.querySelector("[data-quantum-cell='latest']")!;
    expect(latest.textContent).toContain("toncoin-latest");
    expect(latest.textContent).toContain("12/6 時点");
    expect(latest.textContent).not.toContain("11/20");
    expect(latest.querySelector("[data-quantum-event-date]")).toBeNull();
  });

  it("全チェーンのロゴの下地の外寸が同じ (横長の solana・stellar・midnight も 4 倍・5 倍の幅にならない)", () => {
    const keys = ["bitcoin", "cardano", "solana", "stellar", "midnight"];
    const wide = parseQuantumStatus({
      marketCapAsOfJst: "2026-12-05",
      updatedJst: "2026-12-06",
      chains: keys.map((key, i) => chain(key, i + 1, key)),
    });
    const { container } = render(
      <QuantumStatusTable status={wide} featureSlug="quantum-crypto" availableLogoKeys={new Set(keys)} copy={copy} />,
    );
    const plates = Array.from(container.querySelectorAll("[data-quantum-logo-plate]")) as HTMLElement[];
    expect(plates).toHaveLength(keys.length);
    const box = (el: HTMLElement) => `${el.className}|${el.style.width}|${el.style.height}|${el.style.padding}|${el.style.boxSizing}`;
    expect(new Set(plates.map(box)).size).toBe(1);
    expect(plates[0]!.className).toContain("bg-white");
    // 外寸 = (60 + 余白 4×2 + 枠 1×2) × (24 + 4×2 + 1×2)
    expect(plates[0]!.style.width).toBe("70px");
    expect(plates[0]!.style.height).toBe("34px");
    // 中の箱は高さ 24・幅 60 (2.5 倍) で全チェーン同じ。ロゴは object-contain で箱の中に収める
    const inner = plates.map((p) => p.firstElementChild as HTMLElement);
    expect(new Set(inner.map((el) => `${el.style.width}|${el.style.height}`))).toEqual(new Set(["60px|24px"]));
    for (const img of Array.from(container.querySelectorAll("img"))) {
      expect(img.className).toContain("object-contain");
      expect(img.className).toContain("w-full");
      expect(img.className).toContain("h-full");
      expect(img.parentElement).toBe(img.closest("[data-quantum-logo-plate]")!.firstElementChild);
    }
    // 空きの箱 (ロゴのファイルが無い) も同じ外寸
    const none = render(
      <QuantumStatusTable status={wide} featureSlug="quantum-crypto" availableLogoKeys={new Set()} copy={copy} />,
    );
    const empties = Array.from(none.container.querySelectorAll("[data-quantum-logo-empty]")) as HTMLElement[];
    expect(empties).toHaveLength(keys.length);
    expect(new Set(empties.map((el) => `${el.style.width}x${el.style.height}|${el.getAttribute("data-size")}`))).toEqual(
      new Set(["70pxx34px|70x34"]),
    );
  });

  it("広い画面は 1200px 以上の表を横に動かせる領域に入れ、チェーンの列を左に固定する (狭い画面はカードのまま)", () => {
    const { container } = renderTable([]);
    const scroll = container.querySelector("[data-quantum-scroll]") as HTMLElement;
    expect(scroll.className).toContain("overflow-x-auto");
    expect(scroll.getAttribute("tabindex")).toBe("0");
    expect(scroll.getAttribute("role")).toBe("region");
    expect(scroll.getAttribute("aria-label")).toBe(copy.scrollLabel);
    const table = scroll.querySelector("table")!;
    expect(table.className).toContain("md:min-w-[1200px]");
    expect(table.className).toContain("max-md:block");
    const heads = Array.from(table.querySelectorAll("thead th"));
    expect(heads[0]!.className).toContain("md:sticky");
    expect(heads[0]!.className).toContain("md:left-0");
    expect(heads[0]!.className).toContain("bg-bg-primary");
    for (const th of Array.from(table.querySelectorAll("tbody th[scope='row']"))) {
      expect(th.className).toContain("md:sticky");
      expect(th.className).toContain("md:left-0");
      expect(th.className).toContain("bg-bg-primary");
    }
    // 狭い画面のカードの行はこれまでどおり (ブロック表示)
    expect(table.querySelector("tbody")!.className).toContain("max-md:block");
    expect(table.querySelector("[data-quantum-row]")!.className).toContain("max-md:block");
    const hint = container.querySelector("[data-quantum-scroll-hint]")!;
    expect(hint.textContent).toBe(copy.scrollHint);
    expect(hint.className).toContain("max-md:hidden");
  });

  it("renders name without logo when logo file missing", () => {
    const { container } = renderTable(["bitcoin"]);
    const eth = container.querySelector("#ethereum")!;
    expect(eth.querySelector("img")).toBeNull();
    const placeholder = eth.querySelector("[data-quantum-logo-empty]") as HTMLElement;
    const logo = container.querySelector("#bitcoin img") as HTMLImageElement;
    expect(placeholder.getAttribute("data-size")).toBe("70x34");
    expect(eth.textContent).toContain("イーサリアム");
  });

  it("shows market cap as-of date and updated date above table", () => {
    const { container } = renderTable([]);
    const meta = container.querySelector("[data-quantum-meta]")!;
    expect(meta.textContent).toContain("12/5");
    expect(meta.textContent).toContain("12/6");
    const table = container.querySelector("table")!;
    expect(meta.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("shows the stage scope next to the stage label", () => {
    const { container } = renderTable(["bitcoin", "ethereum", "solana"]);
    const row = container.querySelector("tr#solana") ?? container.querySelector("#solana");
    expect(row?.textContent).toContain("稼働中 (希望した口座だけ)");
    expect(container.querySelector("#bitcoin")?.textContent).toContain("議論中");
    expect(container.querySelector("#bitcoin")?.textContent).not.toContain("議論中 (");
  });

  it("shows the English name and the currency symbol under the Japanese name", () => {
    const { container } = renderTable(["bitcoin", "ethereum", "solana"]);
    const head = container.querySelector("#bitcoin th");
    expect(head?.textContent).toContain("ビットコイン");
    const names = head?.querySelector("[data-quantum-chain-names]");
    expect(names?.textContent).toBe("Bitcoin · 通貨 BIT");
    expect(names?.querySelector("[lang='en']")?.textContent).toBe("Bitcoin");
  });
});
