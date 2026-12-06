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

function renderTable(keys: string[]) {
  return render(
    <QuantumStatusTable status={status} featureSlug="quantum-crypto" availableLogoKeys={new Set(keys)} />,
  );
}

describe("QuantumStatusTable", () => {
  it("renders rows in marketCapRank order with same logo size", () => {
    const { container } = renderTable(["bitcoin", "ethereum", "solana"]);
    const rows = Array.from(container.querySelectorAll("[data-quantum-row]"));
    expect(rows.map((r) => r.id)).toEqual(["bitcoin", "ethereum", "solana"]);
    const imgs = Array.from(container.querySelectorAll("img"));
    expect(imgs).toHaveLength(3);
    expect(new Set(imgs.map((i) => `${i.getAttribute("width")}x${i.getAttribute("height")}`)).size).toBe(1);
    expect(imgs[0]?.getAttribute("src")).toBe("/features/quantum-crypto/logos/bitcoin.png");
    expect(imgs[0]?.getAttribute("alt")).toBe("ビットコイン");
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
    expect(row.querySelector("[data-quantum-cell='latest']")?.textContent).toContain("11/20");
  });

  it("renders name without logo when logo file missing", () => {
    const { container } = renderTable(["bitcoin"]);
    const eth = container.querySelector("#ethereum")!;
    expect(eth.querySelector("img")).toBeNull();
    const placeholder = eth.querySelector("[data-quantum-logo-empty]") as HTMLElement;
    const logo = container.querySelector("#bitcoin img") as HTMLImageElement;
    expect(placeholder.getAttribute("data-size")).toBe(`${logo.getAttribute("width")}x${logo.getAttribute("height")}`);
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
