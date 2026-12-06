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
  chains: [chain("ethereum", 2, "イーサリアム"), chain("bitcoin", 1, "ビットコイン"), chain("solana", 3, "ソラナ")],
});

const copy = {
  heading: "チェーン別の状況",
  meta: (capDate: string, updated: string) => `時価総額の順 (${capDate} 時点)・表の更新 ${updated}`,
  checkedAt: (date: string) => `${date} 時点`,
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
    expect(new Set(imgs.map((i) => `${i.getAttribute("height")}|${i.style.height}|${i.style.maxWidth}`)).size).toBe(1);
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

  it("横長のロゴ (solana・stellar・midnight) も bitcoin と同じ高さ・同じ最大幅", () => {
    const wide = parseQuantumStatus({
      marketCapAsOfJst: "2026-12-05",
      updatedJst: "2026-12-06",
      chains: [chain("bitcoin", 1, "ビットコイン"), chain("solana", 3, "ソラナ"), chain("stellar", 21, "ステラ"), chain("midnight", 75, "ミッドナイト")],
    });
    const { container } = render(
      <QuantumStatusTable status={wide} featureSlug="quantum-crypto" availableLogoKeys={new Set(["bitcoin", "solana", "stellar", "midnight"])} copy={copy} />,
    );
    const imgs = Array.from(container.querySelectorAll("img")) as HTMLImageElement[];
    expect(imgs).toHaveLength(4);
    // 全チェーン同じ下地 (同じ class・同じ余白)
    const plates = Array.from(container.querySelectorAll("[data-quantum-logo-plate]")) as HTMLElement[];
    expect(plates).toHaveLength(4);
    expect(new Set(plates.map((el) => `${el.className}|${el.style.padding}|${el.style.height}`)).size).toBe(1);
    expect(plates[0]!.className).toContain("bg-white");
    expect(imgs.every((img) => img.parentElement?.hasAttribute("data-quantum-logo-plate"))).toBe(true);
    for (const img of imgs) {
      expect(img.style.height).toBe("24px");
      expect(img.style.width).toBe("auto");
      expect(img.style.maxWidth).toBe("120px");
    }
  });

  it("renders name without logo when logo file missing", () => {
    const { container } = renderTable(["bitcoin"]);
    const eth = container.querySelector("#ethereum")!;
    expect(eth.querySelector("img")).toBeNull();
    const placeholder = eth.querySelector("[data-quantum-logo-empty]") as HTMLElement;
    const logo = container.querySelector("#bitcoin img") as HTMLImageElement;
    expect(placeholder.getAttribute("data-size")).toBe("34x34");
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
});
