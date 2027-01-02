/* @vitest-environment jsdom */
import { readFileSync } from "node:fs";
import path from "node:path";

import { render, screen, within } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { CoincidentColumn } from "@/components/home/columns/CoincidentColumn";
import { LaggingColumn } from "@/components/home/columns/LaggingColumn";
import { LeadingColumn } from "@/components/home/columns/LeadingColumn";
import { REGION_MODULES } from "@/lib/home/gradient-ledger";
import {
  orderLaggingModules,
  LAGGING_ARTICLE_MODULES,
  laggingModuleLatest,
} from "@/lib/home/lagging-order";
import { buildHomeCompositionProps } from "@/lib/home/build-home-props";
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

const props = buildHomeCompositionProps({
  today: "2026-07-10",
  articleCutoffToday: "2026-07-10",
  contentDir: path.join(
    process.cwd(),
    "tests",
    "fixtures",
    "content",
    "articles",
  ),
});
const copy = buildTestHomeCopy();

function renderLeading() {
  return render(
    <LeadingColumn
      live={props.live}
      schedule={props.schedule}
      slots={props.slots}
      focusSeries={props.focusSeries}
      focusSessionSlug={props.focusSessionSlug}
      sessionProvenance={props.sessionProvenance}
      copy={copy}
    />,
  );
}

describe("LeadingColumn (gradient leading, D5)", () => {
  it("labels the lane Intelligence Terminal without renaming the four sessions", () => {
    renderLeading();
    expect(
      screen.getByRole("heading", { name: "Intelligence Terminal" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Asia Open Terminal").length).toBeGreaterThan(0);
  });

  it("shows an honest session fallback with the next update line when degraded (P0-1b)", () => {
    const degraded = buildHomeCompositionProps({
      today: "2026-07-10",
      articleCutoffToday: "2026-08-07",
      contentDir: path.join(
        process.cwd(),
        "tests",
        "fixtures",
        "content",
        "articles",
      ),
    });
    expect(degraded.live).toBeNull();
    const { container } = render(
      <LeadingColumn
        live={degraded.live}
        schedule={degraded.schedule}
        slots={degraded.slots}
        focusSeries={degraded.focusSeries}
        focusSessionSlug={degraded.focusSessionSlug}
        sessionProvenance={degraded.sessionProvenance}
        copy={copy}
      />,
    );
    // session-now カード (スマホも同じカード・2026-10-26)
    const sessionNow = within(
      container.querySelector('[data-column-module="session-now"]') as HTMLElement,
    );
    sessionNow.getByText("現在のセッションは切替中です");
    sessionNow.getByText("次の更新: Europe Bridge Terminal 12:03 JST");
  });

  it("renders modules in the ledger order", () => {
    const { container } = renderLeading();
    expect(
      [...container.querySelectorAll("[data-column-module]")].map((el) =>
        el.getAttribute("data-column-module"),
      ),
    ).toEqual([...REGION_MODULES.leading]);
  });

  it("splits event-risk (latest article) and flash-list (速報一覧) into two modules", () => {
    const { container } = renderLeading();
    // event-risk = 最新記事 1 本のみ (schedule 直下)
    const eventRisk = container.querySelector(
      '[data-column-module="event-risk"]',
    )!;
    expect(eventRisk.querySelector("[data-radar]")).toBeNull();
    const links = eventRisk.querySelectorAll("a[data-article-id]");
    expect(links).toHaveLength(1);
    expect(links[0]!.getAttribute("data-article-id")).toBe(
      "event-risk-radar-w29",
    );
    // flash-list = 当日+前日の速報記事 (2026-10-09 田平氏 GO 案 A で観測
    // カードから置き換え)。fixture に該当速報は無いので速報一覧リンクのみ。
    expect(
      container.querySelector('[data-column-module="radar-observations"]'),
    ).toBeNull();
    const flashList = container.querySelector(
      '[data-column-module="flash-list"]',
    )!;
    expect(flashList.querySelector("[data-flash-list]")).not.toBeNull();
    expect(flashList.querySelector("[data-radar]")).toBeNull();
    expect(
      [...flashList.querySelectorAll("a")].map((anchor) => anchor.getAttribute("href")),
    ).toEqual(["/articles/series/flash"]);
  });

  // 2026-08-23 田平氏 GO (spec §A): live が無く recentClosed がある → 終了カード。
  it("fills the switching gap with the most recent closed session (ended badge + link)", () => {
    const closed = {
      ...props.live!,
      liveStatus: "closed" as const,
      asOfJst: "2026-07-10T07:30:00+09:00",
    };
    const { container, getByText, queryByText } = render(
      <LeadingColumn
        live={null}
        recentClosed={closed}
        recentClosedProvenance={props.sessionProvenance}
        schedule={props.schedule}
        slots={props.slots}
        focusSeries={props.focusSeries}
        focusSessionSlug={props.focusSessionSlug}
        sessionProvenance={null}
        copy={copy}
      />,
    );
    expect(queryByText("現在のセッションは切替中です")).toBeNull();
    const card = container.querySelector('[data-column-module="session-now"] [data-session-state="closed"]');
    expect(card).not.toBeNull();
    getByText("SESSION · 05:03 JST 終了");
    getByText("次の更新: Europe Bridge Terminal 12:03 JST");
    expect(
      container.querySelector('[data-column-module="session-now"] a')?.getAttribute("href"),
    ).toBe("/sessions/2026-07-10-asia-open");
  });

  it("does not render a flash-promotion module (2026-08-23 撤去)", () => {
    const { container } = renderLeading();
    expect(container.querySelector('[data-column-module="flash-promotion"]')).toBeNull();
    expect(container.textContent).not.toContain("観測から記事へ");
  });
  // 2026-11-23 田平氏 GO (案 A): サイクル予報の最新号と天気の 1 行を速報の一覧の下に出す
  describe("cycle-forecast card", () => {
    const NOTE = "ビットコイン — 晴れ 1・くもり 4・雨 0（11 月 22 日の週）";
    const issue = (extra: Record<string, unknown> = {}) => ({
      ...props.slots.latestArticles[0]!,
      articleId: "cycle-forecast-20261123-f9082304",
      family: "cycle-forecast" as const,
      titleJa: "ビットコイン、底の時期でも下げは過去の底の 6 割台｜サイクル予報 #1",
      publishedAtJst: "2026-11-23T18:22:00+09:00",
      href: "/articles/cycle-forecast-20261123-f9082304",
      ...extra,
    });
    const renderWith = (cycleForecastLatest: unknown) =>
      render(
        <LeadingColumn
          live={props.live}
          schedule={props.schedule}
          slots={{ ...props.slots, cycleForecastLatest } as typeof props.slots}
          focusSeries={props.focusSeries}
          focusSessionSlug={props.focusSessionSlug}
          sessionProvenance={props.sessionProvenance}
          copy={copy}
        />,
      );

    it("sits right after the flash list in the leading column", () => {
      const { container } = renderWith(issue());
      const modules = [...container.querySelectorAll("[data-column-module]")].map((el) =>
        el.getAttribute("data-column-module"),
      );
      expect(modules.slice(-2)).toEqual(["headlines", "cycle-forecast"]);
    });

    it("hides the module when no issue has been published", () => {
      const { container } = renderWith(null);
      const slot = container.querySelector('[data-column-module="cycle-forecast"]')!;
      expect(slot.hasAttribute("hidden")).toBe(true);
      expect(slot.childElementCount).toBe(0);
    });

    it("spaces the column with gap so the hidden last module leaves no trailing margin", () => {
      // space-y-6 は :not(:last-child) に margin を付け hidden を見ない — 末尾が hidden だと
      // 速報の一覧の下に 24px が残る。gap は display:none の子を飛ばす (最終レビュー 2026-11-23)
      const { container } = renderWith(null);
      const column = container.querySelector('[data-ledger-group="leading"]')!;
      expect(column.classList.contains("space-y-6")).toBe(false);
      expect([...column.classList]).toEqual(expect.arrayContaining(["flex", "flex-col", "gap-6"]));
    });

    it("shows the latest issue and the series link without a weather line when the issue has none", () => {
      const { container } = renderWith(issue());
      const card = container.querySelector('[data-column-module="cycle-forecast"]')!;
      expect(card.hasAttribute("hidden")).toBe(false);
      expect(card.textContent).toContain(copy.familyLabels["cycle-forecast"]);
      expect(card.querySelector('a[href*="/articles/series/cycle-forecast"]')).not.toBeNull();
      expect(
        card.querySelector('[data-article-id="cycle-forecast-20261123-f9082304"]'),
      ).not.toBeNull();
      expect(card.querySelector("[data-forecast-note]")).toBeNull();
      // 索引の枠: リンクはすべて data-index-nav (記事 id の重複検査から外れる・gate 6)
      const anchors = [...card.querySelectorAll("a[href]")];
      expect(anchors.length).toBeGreaterThanOrEqual(2);
      for (const anchor of anchors) expect(anchor.closest("[data-index-nav]")).not.toBeNull();
    });

    it("adds the weather line of the latest issue", () => {
      const { container } = renderWith(issue({ forecastNoteJa: NOTE }));
      const card = container.querySelector('[data-column-module="cycle-forecast"]')!;
      expect(card.querySelector("[data-forecast-note]")?.textContent).toBe(NOTE);
      expect(card.querySelector("[data-restart-stages]")).toBeNull();
    });

    // 2026-11-23 (田平氏承認): 指標の表 — 天気・指標・今週の値の 3 つ・本採用だけ・アルトシーズンも
    const ROWS = [
      { scope: "btc", weather: "cloudy", label: "保有者の含み損益", value: "MVRV 1.15" },
      { scope: "btc", weather: "sunny", label: "200 週移動平均", value: "200 週線の −10.4%" },
      { scope: "btc", weather: "missing", label: "日足 RSI", value: "欠測" },
      { scope: "altseason", weather: "rain", label: "ETH/BTC 比", value: "90 日で −10.5%" },
    ];

    it("lists every indicator row under the weather line in the given order", () => {
      const { container } = renderWith(issue({ forecastNoteJa: NOTE, forecastRowsJa: ROWS }));
      const table = container.querySelector("[data-forecast-rows]")!;
      expect(table).not.toBeNull();
      const rows = [...table.querySelectorAll("[data-forecast-row]")];
      expect(rows.map((r) => r.querySelector("[data-forecast-label]")?.textContent)).toEqual([
        "保有者の含み損益", "200 週移動平均", "日足 RSI", "ETH/BTC 比",
      ]);
      expect(rows.map((r) => r.querySelector("[data-forecast-value]")?.textContent)).toEqual([
        "MVRV 1.15", "200 週線の −10.4%", "欠測", "90 日で −10.5%",
      ]);
      // 天気の 1 行の後に置く
      const note = container.querySelector("[data-forecast-note]")!;
      expect(note.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it("shows the weather as a symbol with the word for screen readers", () => {
      const { container } = renderWith(issue({ forecastRowsJa: ROWS }));
      const weathers = [...container.querySelectorAll("[data-forecast-row] [data-forecast-weather]")];
      expect(weathers.map((w) => w.getAttribute("data-forecast-weather"))).toEqual([
        "cloudy", "sunny", "missing", "rain",
      ]);
      expect(weathers.map((w) => w.textContent)).toEqual([
        "⛅くもり", "☀晴れ", "―欠測", "☔雨",
      ]);
      for (const w of weathers) {
        expect(w.querySelector('[aria-hidden="true"]')).not.toBeNull();
        expect(w.querySelector(".sr-only")).not.toBeNull();
      }
    });

    // 2026-11-28 (田平氏 GO): 天気をやめた号は、記号の代わりに判定の言葉の札を出す
    it("shows the word instead of the weather symbol when the row carries one", () => {
      const worded = [
        { ...ROWS[0], word: "目立った傾きなし" },
        { ...ROWS[1], word: "上がりやすい" },
        { ...ROWS[2], word: "欠測" },
        { ...ROWS[3], word: "下がりやすい" },
      ];
      const { container } = renderWith(issue({ forecastRowsJa: worded }));
      const words = [...container.querySelectorAll("[data-forecast-row] [data-forecast-word]")];
      expect(words.map((w) => w.textContent)).toEqual(["目立った傾きなし", "上がりやすい", "欠測", "下がりやすい"]);
      expect(container.querySelector("[data-forecast-row] [data-forecast-weather]")).toBeNull();
      expect(container.querySelector("[data-forecast-rows]")?.textContent).not.toMatch(/[☀⛅☔]/);
    });

    it("puts the altseason rows under their own heading", () => {
      const { container } = renderWith(issue({ forecastRowsJa: ROWS }));
      const heading = container.querySelector("[data-forecast-scope-heading]");
      expect(heading?.textContent).toBe("アルトシーズン");
      const alt = container.querySelector('[data-forecast-row][data-scope="altseason"]')!;
      expect(heading!.compareDocumentPosition(alt) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it("has no altseason heading when there are only bitcoin rows", () => {
      const { container } = renderWith(issue({ forecastRowsJa: ROWS.slice(0, 2) }));
      expect(container.querySelectorAll("[data-forecast-row]").length).toBe(2);
      expect(container.querySelector("[data-forecast-scope-heading]")).toBeNull();
    });

    it("shows no table when the issue has none", () => {
      const { container } = renderWith(issue({ forecastNoteJa: NOTE }));
      expect(container.querySelector("[data-forecast-rows]")).toBeNull();
    });
  });
});

describe("CoincidentColumn (gradient coincident, D6)", () => {
  function renderCoincident(slots = props.slots) {
    return render(
      <CoincidentColumn
        slots={slots}
        snapshot={props.snapshot}
        coreCells={props.coreCells}
        laneCells={props.laneCells}
        laneProvenance={props.laneProvenance}
        alt20={props.alt20}
        mkt12Provenance={props.mkt12Provenance}
        copy={copy}
      />,
    );
  }

  it("renders modules in the ledger order", () => {
    const { container } = renderCoincident();
    expect(
      [...container.querySelectorAll("[data-column-module]")].map((el) =>
        el.getAttribute("data-column-module"),
      ),
    ).toEqual([...REGION_MODULES.coincident]);
  });

  // 2026-10-26 田平氏 GO: 8/23 の「Daily Intel」帯 (1 枚) をやめ、8/22 の形
  // (Daily Intel 欄 + 今朝の12指標欄の 2 枚・どちらも大きなサムネのカード) へ戻す
  it("renders Daily Intel and this morning's 12 indicators as two separate cards", () => {
    const { container } = renderCoincident();
    // Daily Intel 欄: full カード (family ラベル行あり) + 下に一覧リンク・<xl hidden (D8)
    const leadWrapper = container.querySelector('[data-column-module="lead-article"]')!;
    expect(leadWrapper.classList.contains("hidden")).toBe(true);
    expect(leadWrapper.classList.contains("xl:block")).toBe(true);
    const leadCard = leadWrapper.querySelector('a[data-lead-variant="full"]')!;
    expect(leadCard.getAttribute("data-article-id")).toBe("daily-intel-2026-07-10");
    expect(leadCard.querySelector("[data-article-thumbnail]")).not.toBeNull();
    const intelLink = leadWrapper.querySelector('a[href="/articles/series/daily-intel"]')!;
    expect(intelLink.closest("[data-index-nav]")).not.toBeNull();
    expect(leadCard.compareDocumentPosition(intelLink) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    // 今朝の12指標欄: 見出し + Signal と同じ小サムネの行 + 下にアーカイブリンク
    // 2026-12-12 田平氏 GO: 大きなサムネのカード (Daily Intel と同じ大きさ) をやめる
    // 2026-10-26 田平氏 GO: スマホは左列のカード (mkt12-card-mobile) が担うので PC 専用
    const readingWrapper = container.querySelector('[data-column-module="mkt12-reading"]')!;
    expect(readingWrapper.classList.contains("hidden")).toBe(true);
    expect(readingWrapper.classList.contains("xl:block")).toBe(true);
    const reading = readingWrapper.querySelector("[data-mkt12-reading]")!;
    expect(reading.querySelector("h3")?.textContent).toBe(copy.mkt12.articleTitle);
    const card = reading.querySelector('[data-mkt12-role="hero"] a[data-article-id]')!;
    expect(card.getAttribute("data-article-id")).toBe("mkt12-morning-2026-07-10");
    expect(card.hasAttribute("data-thumb-row")).toBe(true);
    expect(card.hasAttribute("data-lead-variant")).toBe(false);
    expect(card.querySelector("[data-article-thumbnail]")).toBeNull();
    expect(card.textContent).toContain(copy.familyLabels["mkt12-morning"]);
    // 直近の Signal の行と同じ部品・同じ大きさのサムネ (縦の位置だけは次のテスト)
    const signalRow = container.querySelector(
      '[data-column-module="signal-timeline"] a[data-thumb-row]',
    )!;
    expect(card.firstElementChild!.className).toBe(signalRow.firstElementChild!.className);
    const archive = reading.querySelector('[data-mkt12-role="archive-link"]')!;
    expect(archive.querySelector('a[href="/articles/series/mkt12-morning"]')).not.toBeNull();
    expect(archive.hasAttribute("data-index-nav")).toBe(true);
    expect(card.compareDocumentPosition(archive) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // 右隣に並べない (8/23〜10/26 はスマホ幅で行が押し縮められた)
    expect(archive.parentElement).toBe(reading);
    expect(reading.classList.contains("flex-col")).toBe(true);

    // 8/23 の帯は残さない
    expect(container.querySelector("[data-morning-desk]")).toBeNull();
  });

  // 2026-12-12 田平氏 GO: 12指標の行だけ、要約の最初の 1 文 (2 行まで) を題名の下に
  // 出し、サムネを上寄せにする (大きさはそのまま)。Signal の行は変えない
  it("shows the first sentence of the 12 indicators summary and aligns the thumbnail to the top", () => {
    const { container } = renderCoincident({
      ...props.slots,
      mkt12: {
        ...props.slots.mkt12,
        article: {
          ...props.slots.mkt12.article!,
          excerptJa: "米10年金利は5.01%から4.88%へ下げた。株と金はそろって下げた。",
        },
      },
    });
    const card = container.querySelector(
      '[data-mkt12-reading] [data-mkt12-role="hero"] a[data-thumb-row]',
    )!;
    const summary = card.querySelector("[data-thumb-row-summary]")!;
    expect(summary.textContent).toBe("米10年金利は5.01%から4.88%へ下げた。");
    expect(summary.classList.contains("line-clamp-2")).toBe(true);
    expect(card.classList.contains("items-start")).toBe(true);
    expect(card.classList.contains("items-center")).toBe(false);

    const signalRows = container.querySelectorAll(
      '[data-column-module="signal-timeline"] a[data-thumb-row]',
    );
    expect(signalRows.length).toBeGreaterThan(0);
    for (const row of signalRows) {
      expect(row.querySelector("[data-thumb-row-summary]")).toBeNull();
      expect(row.classList.contains("items-center")).toBe(true);
    }
  });

  it("puts the signal timeline right after the 12 indicators card", () => {
    const { container } = renderCoincident();
    const modules = [...container.querySelectorAll("[data-column-module]")].map((el) =>
      el.getAttribute("data-column-module"),
    );
    expect(modules.slice(0, 3)).toEqual(["lead-article", "mkt12-reading", "signal-timeline"]);
  });

  it("renders the signal timeline with at least the floor of ten rows", () => {
    const { container } = renderCoincident();
    const timeline = container.querySelector(
      '[data-column-module="signal-timeline"]',
    )!;
    expect(
      timeline.querySelectorAll("a[data-article-id]").length,
    ).toBeGreaterThanOrEqual(10);
  });

  it("shows lane values with per-lane anchors and no article links", () => {
    const { container } = renderCoincident();
    const laneValues = container.querySelector(
      '[data-column-module="lane-values"]',
    )!;
    expect(laneValues.querySelectorAll("a")).toHaveLength(0);
    expect(
      [...laneValues.querySelectorAll("[data-lane]")].map((el) =>
        el.getAttribute("data-lane"),
      ),
    ).toEqual(["macro", "crypto", "rwa"]);
  });

  it("renders the alt20 grid in the crypto lane slot (— when alt20 is absent)", () => {
    const { container } = renderCoincident();
    const crypto = container.querySelector('[data-lane="crypto"]')!;
    expect(crypto.querySelectorAll('[data-testid="alt20-tile"]')).toHaveLength(0);
    expect(crypto.textContent).toContain("—");
    const withAlt = render(
      <CoincidentColumn
        slots={props.slots}
        snapshot={props.snapshot}
        coreCells={props.coreCells}
        laneCells={props.laneCells}
        laneProvenance={props.laneProvenance}
        alt20={{
          asOfJst: "2026-10-12T05:03:00+09:00",
          listVersion: "2026-10-11",
          items: [{ rank: 1, symbol: "BNB", changeLabel: "+0.10%", direction: "up" }],
          summary: { count: 1, up: 1, down: 0, flat: 0, medianChangeLabel: "+0.10%" },
        }}
        mkt12Provenance={props.mkt12Provenance}
        copy={copy}
      />,
    );
    const lane = withAlt.container.querySelector('[data-lane="crypto"]')!;
    expect(lane.querySelectorAll('[data-testid="alt20-tile"]')).toHaveLength(1);
  });

  // 2026-11-10: 昨夜の米国株は 12指標のマスの直後 (同じ mkt12-tiles 枠の末尾)。
  // 台帳は変えず、スマホでも 12指標 → 昨夜の米国株 → 主要アルトコイン20 の順になる
  it("places the US heatmap between the 12 indicators and the alt20 grid", () => {
    expect(renderCoincident().container.querySelector("[data-us-heatmap]")).toBeNull();
    const heatmap = JSON.parse(
      readFileSync(path.join(process.cwd(), "tests/fixtures/us-heatmap/section.json"), "utf8"),
    );
    const { container } = render(
      <CoincidentColumn
        slots={props.slots}
        snapshot={props.snapshot}
        coreCells={props.coreCells}
        laneCells={props.laneCells}
        laneProvenance={props.laneProvenance}
        alt20={{
          asOfJst: "2026-10-12T05:03:00+09:00",
          listVersion: "2026-10-11",
          items: [{ rank: 1, symbol: "BNB", changeLabel: "+0.10%", direction: "up" }],
          summary: { count: 1, up: 1, down: 0, flat: 0, medianChangeLabel: "+0.10%" },
        }}
        heatmap={heatmap}
        mkt12Provenance={props.mkt12Provenance}
        copy={copy}
      />,
    );
    const tiles = container.querySelector('[data-column-module="mkt12-tiles"]')!;
    const card = container.querySelector("[data-us-heatmap]")!;
    const alt = container.querySelector('[data-testid="alt20-tile"]')!;
    expect(card.closest("[data-column-module]")).toBe(tiles);
    expect(tiles.lastElementChild?.contains(card)).toBe(true);
    expect(card.querySelector("h3")?.textContent).toBe(copy.usHeatmap.title);
    expect(card.compareDocumentPosition(alt) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(card.textContent).toContain("11/9 の米国市場");
    expect(card.querySelector("title")?.textContent).toBe("NVDA +5.50%");
  });

  it("does not render the retired pair-section joint glyph", () => {
    const { container } = renderCoincident();
    expect(container.textContent).not.toContain("⇄");
  });
  // 2026-10-28 田平氏 GO: 資金調達の棚は直近の Signal の直下。0 本の本番では空の枠を
  // 隠す (列の space-y-6 の余白を取らない)・data-column-module は残す (台帳順の突合)
  it("places the funding shelf right after the signal timeline", () => {
    const fundingArticles = props.slots.latestArticles.slice(0, 1);
    expect(fundingArticles).toHaveLength(1);
    const { container } = render(
      <CoincidentColumn
        slots={{ ...props.slots, fundingArticles }}
        snapshot={props.snapshot}
        coreCells={props.coreCells}
        laneCells={props.laneCells}
        laneProvenance={props.laneProvenance}
        alt20={props.alt20}
        mkt12Provenance={props.mkt12Provenance}
        copy={copy}
      />,
    );
    const funding = container.querySelector('[data-column-module="funding"]')!;
    expect(
      funding.previousElementSibling?.getAttribute("data-column-module"),
    ).toBe("signal-timeline");
    expect(funding.hasAttribute("hidden")).toBe(false);
    expect(funding.hasAttribute("aria-hidden")).toBe(false);
    expect(funding.querySelector('a[href="/topics/funding"]')).not.toBeNull();
  });

  it("hides the empty funding wrapper when there are no funding articles", () => {
    const { container } = render(
      <CoincidentColumn
        slots={{ ...props.slots, fundingArticles: [] }}
        snapshot={props.snapshot}
        coreCells={props.coreCells}
        laneCells={props.laneCells}
        laneProvenance={props.laneProvenance}
        alt20={props.alt20}
        mkt12Provenance={props.mkt12Provenance}
        copy={copy}
      />,
    );
    const funding = container.querySelector('[data-column-module="funding"]')!;
    expect(funding).not.toBeNull();
    expect(funding.hasAttribute("hidden")).toBe(true);
    expect(funding.getAttribute("aria-hidden")).toBe("true");
    expect(funding.childElementCount).toBe(0);
  });

  it("keeps the lagging column free of the funding shelf", () => {
    expect(REGION_MODULES.lagging).not.toContain("funding");
  });
});

describe("LaggingColumn (gradient lagging, D7)", () => {
  // 2026-12-18: 末尾にスマホ用の 12指標のマス・レーン補完値を描くのでデータも渡す
  const laggingData = {
    snapshot: props.snapshot,
    coreCells: props.coreCells,
    laneCells: props.laneCells,
    laneProvenance: props.laneProvenance,
    alt20: props.alt20,
    mkt12Provenance: props.mkt12Provenance,
  };
  function renderLagging(surfacePublished = false) {
    return render(
      <LaggingColumn
        {...laggingData}
        slots={props.slots}
        surfacePublished={surfacePublished}
        copy={copy}
      />,
    );
  }

  it("renders the article modules newest-first, then the fixed ledger tail (2026-08-23 田平氏 GO A)", () => {
    const { container } = renderLagging();
    const rendered = [
      ...container.querySelectorAll("[data-column-module]"),
    ].map((el) => el.getAttribute("data-column-module"));
    expect(rendered).toEqual(orderLaggingModules(props.slots));
    // permutation of the ledger — nothing added, nothing dropped
    expect([...rendered].sort()).toEqual([...REGION_MODULES.lagging].sort());
    expect(rendered.slice(-4)).toEqual([
      "latest-articles",
      "mkt12-tiles-mobile",
      "lane-values-mobile",
      "turning-point-reserved",
    ]);
    // the article block really is in publishedAtJst descending order
    const stamps = rendered
      .slice(0, LAGGING_ARTICLE_MODULES.length)
      .map(
        (module) =>
          laggingModuleLatest(
            props.slots,
            module as (typeof LAGGING_ARTICLE_MODULES)[number],
          )?.publishedAtJst ?? "",
      )
      .filter((stamp) => stamp !== "");
    expect(stamps).toEqual([...stamps].sort().reverse());
    expect(
      container
        .querySelector('[data-ledger-group="lagging"]')!
        .getAttribute("data-lagging-order"),
    ).toBe("newest-first");
  });

  it("moves a module to the top when its latest article is the newest", () => {
    const newest = {
      ...props.slots.latestArticles[0]!,
      articleId: "weekly-brief-newest",
      family: "weekly-brief" as const,
      publishedAtJst: "2026-07-10T23:00:00+09:00",
      href: "/articles/weekly-brief-newest",
    };
    const { container } = render(
      <LaggingColumn
        {...laggingData}
        slots={{ ...props.slots, weeklyBriefLatest: newest }}
        surfacePublished={false}
        copy={copy}
      />,
    );
    const rendered = [
      ...container.querySelectorAll("[data-column-module]"),
    ].map((el) => el.getAttribute("data-column-module"));
    expect(rendered[0]).toBe("weekly-brief");
    expect(rendered.slice(-4)).toEqual([
      "latest-articles",
      "mkt12-tiles-mobile",
      "lane-values-mobile",
      "turning-point-reserved",
    ]);
  });

  // 2026-10-29 田平氏 GO: 金融再起動の現在地は新着順に混ぜ、枠の中に段階の 1 行を添える
  const restartIssue = (articleId: string) => ({
    ...props.slots.latestArticles[0]!,
    articleId,
    family: "restart-map" as const,
    titleJa: "🗺️ 金融再起動の現在地 #1｜米国の利払い費、税収の 19.47% に",
    publishedAtJst: "2026-07-10T23:30:00+09:00",
    href: `/articles/${articleId}`,
  });

  it("renders restart-map with the series entry and the confirmed stage line", () => {
    const { container } = render(
      <LaggingColumn
        {...laggingData}
        slots={{
          ...props.slots,
          restartMapLatest: restartIssue("restart-map-20261026-3539f54e"),
        }}
        surfacePublished={false}
        copy={copy}
      />,
    );
    const rendered = [
      ...container.querySelectorAll("[data-column-module]"),
    ].map((el) => el.getAttribute("data-column-module"));
    expect(rendered[0]).toBe("restart-map");
    const card = container.querySelector('[data-column-module="restart-map"]')!;
    expect(card.textContent).toContain("金融再起動の現在地");
    expect(
      card.querySelector('a[href*="/articles/series/restart-map"]'),
    ).not.toBeNull();
    expect(
      card.querySelector('[data-article-id="restart-map-20261026-3539f54e"]'),
    ).not.toBeNull();
    expect(card.querySelector("[data-restart-stages]")?.textContent).toBe(
      "③ 旧システムの負荷 = 緊張 ／ ほか 6 系統は兆し〜実験",
    );
  });

  // 2027-01-02 田平氏 GO: 記事は月 1 回・枠の 3 つの数字は週 1 回
  it("shows the weekly numbers with their own dates and the stages from the feed", () => {
    const stages = {
      payments: 1, reserves: 2, legacy_stress: 3, tokenization: 2, off_bank: 3, institutions: 2, machine_economy: 1,
    } as const;
    const { container } = render(
      <LaggingColumn
        {...laggingData}
        slots={{
          ...props.slots,
          restartMapLatest: {
            ...restartIssue("restart-map-20270128-deadbeef"),
            titleJa: "🗺️ 金融再起動の現在地 #3｜見出し",
          },
        }}
        restartBoard={{
          rows: [
            { key: "net_interest_receipts", value: "20.10%", asOf: "2026-11-30", checkedOn: "2027-01-02" },
            { key: "standing_repo_week_peak", value: "205", asOf: "2026-12-31", checkedOn: "2027-01-02" },
          ],
          stagesByIssue: { 3: stages },
        }}
        surfacePublished={false}
        copy={copy}
      />,
    );
    const card = container.querySelector('[data-column-module="restart-map"]')!;
    expect(card.querySelector("[data-restart-stages]")?.textContent).toBe(
      "③ 旧システムの負荷 = 緊張 ／ ほか 6 系統は兆し〜制度化",
    );
    const board = card.querySelector("[data-restart-board]")!;
    expect(board.textContent).toContain("1/2 更新");
    expect(board.querySelector('[data-restart-row="net_interest_receipts"]')?.textContent).toBe(
      "米国の利払い ÷ 税収20.10%11/30 時点",
    );
    expect(board.querySelector('[data-restart-row="standing_repo_week_peak"]')?.textContent).toContain("205 億ドル");
    expect(board.querySelector('[data-restart-row="stablecoin_m2"]')).toBeNull();
  });

  it("omits the stage line for an issue whose stages are not confirmed in the table", () => {
    const { container } = render(
      <LaggingColumn
        {...laggingData}
        slots={{
          ...props.slots,
          restartMapLatest: restartIssue("restart-map-20261126-deadbeef"),
        }}
        surfacePublished={false}
        copy={copy}
      />,
    );
    const card = container.querySelector('[data-column-module="restart-map"]')!;
    expect(card.querySelector("[data-article-id]")).not.toBeNull();
    expect(card.querySelector("[data-restart-stages]")).toBeNull();
  });

  it("treats only the deep-dive featured article as body content", () => {
    const { container } = renderLagging();
    const deepDive = container.querySelector(
      '[data-column-module="deep-dive"]',
    )!;
    const bodyLinks = [
      ...deepDive.querySelectorAll("a[data-article-id]"),
    ].filter((a) => a.closest("[data-index-nav]") === null);
    expect(bodyLinks).toHaveLength(1);
  });

  it("keeps every link in the index modules under data-index-nav", () => {
    const { container } = renderLagging();
    for (const module of [
      "atlas-entry",
      "mkt12-weekend",
      "weekly-brief",
      "restart-map",
      "latest-articles",
    ]) {
      const el = container.querySelector(`[data-column-module="${module}"]`)!;
      for (const anchor of el.querySelectorAll("a")) {
        expect(anchor.closest("[data-index-nav]")).not.toBeNull();
      }
    }
  });

  it("points the atlas entry at the future-map series while unpublished", () => {
    const { container } = renderLagging(false);
    const atlas = container.querySelector(
      '[data-column-module="atlas-entry"]',
    )!;
    expect(
      atlas.querySelector('a[href="/articles/series/future-map"]'),
    ).not.toBeNull();
  });

  it("switches the atlas entry to /future-atlas when published", () => {
    const { container } = renderLagging(true);
    const atlas = container.querySelector(
      '[data-column-module="atlas-entry"]',
    )!;
    expect(atlas.querySelector('a[href="/future-atlas"]')).not.toBeNull();
  });

  it("renders latest-articles as twenty index-nav rows (2026-08-14 田平氏指示)", () => {
    const { container } = renderLagging();
    const latest = container.querySelector(
      '[data-column-module="latest-articles"]',
    )!;
    expect(latest.querySelectorAll("a[data-article-id]")).toHaveLength(20);
  });
});
