/* @vitest-environment jsdom */
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { createArticleMdxComponents } from "@/components/articles/ArticleBodyComponents";

// TweetEmbed は非同期の Server Component で jsdom では render できないため、
// 注入位置の検証はスタブで行う (描画は tweet-embed.test.tsx)
vi.mock("@/components/articles/TweetEmbed", () => ({
  TweetEmbed: ({ id, handle }: { id: string; handle: string }) => (
    <div data-topic-tweet={id} data-handle={handle} />
  ),
}));

vi.mock("@/components/articles/SourceCard", () => ({
  SourceCard: ({ url, size }: { url: string; size: string }) => (
    <div data-source-card-stub={size} data-url={url} />
  ),
}));

vi.mock("@/components/articles/PressPhotos", () => ({
  PressPhotosBlock: ({
    url,
    fallbackLead,
    eagerFirst,
  }: {
    url: string;
    fallbackLead?: { url: string; label: string };
    eagerFirst: boolean;
  }) => (
    <div
      data-press-stub=""
      data-url={url}
      data-fallback={fallbackLead?.url ?? ""}
      data-eager={String(eagerFirst)}
    />
  ),
}));

const SIGNAL_BODY = ["リード文。", "", "■ 発表されたこと", "", "本文。"].join("\n");
const DAILY_INTEL_BODY = [
  "📋 Daily Intel 8/3｜タイトル",
  "",
  "🎯 今日の主役",
  "",
  "本文。",
  "",
  "📎 直近24時間の動き",
  "",
  "■ 重要な動き",
  "- 項目",
].join("\n");

describe("createArticleMdxComponents", () => {
  it("promotes a single-line ■ paragraph to h2 (id keeps the marker, displayed text drops it)", () => {
    const { p: P } = createArticleMdxComponents(SIGNAL_BODY);
    const { container } = render(<P>■ 発表されたこと</P>);
    const heading = container.querySelector("h2")!;
    expect(heading).not.toBeNull();
    expect(heading.id).toBe("■-発表されたこと");
    expect(heading.textContent).toBe("発表されたこと");
    expect(container.querySelector("p")).toBeNull();
  });

  it("demotes ■/▫ to h3 when the body carries daily-intel block headings", () => {
    const { p: P } = createArticleMdxComponents(DAILY_INTEL_BODY);
    const important = render(<P>■ 重要な動き</P>);
    expect(important.container.querySelector("h3")).not.toBeNull();
    expect(important.container.querySelector("h2")).toBeNull();
    const block = render(<P>🎯 今日の主役</P>);
    expect(block.container.querySelector("h2")).not.toBeNull();
  });

  it("drops ■/▫ from the displayed heading text but keeps daily-intel emoji headings", () => {
    const { p: P } = createArticleMdxComponents(DAILY_INTEL_BODY);
    const sub = render(<P>▫ その他の動き</P>);
    const h3 = sub.container.querySelector("h3")!;
    expect(h3.textContent).toBe("その他の動き");
    expect(h3.id).toBe("▫-その他の動き");
    const block = render(<P>🎯 今日の主役</P>);
    expect(block.container.querySelector("h2")!.textContent).toBe("🎯 今日の主役");
  });

  it("leaves multi-line and non-plain-text paragraphs untouched", () => {
    const { p: P } = createArticleMdxComponents(SIGNAL_BODY);
    const multiline = render(<P>{"▫ その他の動き\n・一行 https://example.com"}</P>);
    expect(multiline.container.querySelector("p")).not.toBeNull();
    expect(multiline.container.querySelector("h2, h3")).toBeNull();
    const withElement = render(
      <P>
        ■ リンク入り<a href="https://example.com">x</a>
      </P>,
    );
    expect(withElement.container.querySelector("p")).not.toBeNull();
  });

  it("leaves title / footer emoji lines as paragraphs (📋 📡 📌 は昇格しない)", () => {
    const { p: P } = createArticleMdxComponents(DAILY_INTEL_BODY);
    for (const line of [
      "📋 Daily Intel 8/3｜タイトル",
      "📡 Signal｜見出し",
      "📌 関連記事: タイトル",
    ]) {
      const { container } = render(<P>{line}</P>);
      expect(container.querySelector("p"), line).not.toBeNull();
      expect(container.querySelector("h2, h3"), line).toBeNull();
    }
  });

  it("shares ordinal id dedup between markdown h2 and promoted markers", () => {
    const { h2: H2, p: P } = createArticleMdxComponents(SIGNAL_BODY);
    const first = render(<H2>観測</H2>);
    const second = render(<P>■ 観測</P>);
    const third = render(<H2>観測</H2>);
    expect(first.container.querySelector("h2")!.id).toBe("観測");
    expect(second.container.querySelector("h2")!.id).toBe("■-観測");
    expect(third.container.querySelector("h2")!.id).toBe("観測-2");
  });

  it("renders a 出典について blockquote as a source-note aside (2026-09-11)", () => {
    const { p: P, blockquote: BQ } = createArticleMdxComponents(SIGNAL_BODY);
    const { container } = render(
      <BQ>
        <P>
          <strong>出典について</strong> 本稿の事実関係は複数の独立した報道が一致して伝える内容にもとづく。
        </P>
      </BQ>,
    );
    const aside = container.querySelector("aside[data-source-note]");
    expect(aside).not.toBeNull();
    expect(aside!.textContent).toContain("出典について");
    expect(container.querySelector("blockquote")).toBeNull();
  });

  it("leaves ordinary blockquotes untouched", () => {
    const { p: P, blockquote: BQ } = createArticleMdxComponents(SIGNAL_BODY);
    const { container } = render(
      <BQ>
        <P>「発言の引用」と述べた。</P>
      </BQ>,
    );
    expect(container.querySelector("blockquote")).not.toBeNull();
    expect(container.querySelector("aside[data-source-note]")).toBeNull();
    const bold = render(
      <BQ>
        <P>
          <strong>強調だがラベルではない</strong> 続き。
        </P>
      </BQ>,
    );
    expect(bold.container.querySelector("aside[data-source-note]")).toBeNull();
  });
});

// ---- 肝ツイート埋め込み (2026-08-14 田平氏 GO — 3 サイト展開の Phase 2) ------

const TWEET_BODY = [
  "リード文。 https://x.com/Cardano/status/777",
  "",
  "■ 章",
  "",
  "本文。",
].join("\n");

describe("topic tweet injection", () => {
  it("attaches the embed once, right after the first real paragraph", () => {
    const { p: P } = createArticleMdxComponents(TWEET_BODY);
    const first = render(<P>リード文。</P>);
    expect(
      first.container.querySelector("[data-topic-tweet='777'][data-handle='Cardano']"),
    ).not.toBeNull();
    expect(first.container.querySelector("p")).not.toBeNull();
    const second = render(<P>本文。</P>);
    expect(second.container.querySelector("[data-topic-tweet]")).toBeNull();
  });

  it("does not consume the embed on marker headings", () => {
    const { p: P } = createArticleMdxComponents(TWEET_BODY);
    const marker = render(<P>■ 章</P>);
    expect(marker.container.querySelector("[data-topic-tweet]")).toBeNull();
    const lead = render(<P>リード文。</P>);
    expect(
      lead.container.querySelector("[data-topic-tweet='777']"),
    ).not.toBeNull();
  });

  it("does nothing for bodies without an external tweet", () => {
    const { p: P } = createArticleMdxComponents(SIGNAL_BODY);
    const { container } = render(<P>リード文。</P>);
    expect(container.querySelector("[data-topic-tweet]")).toBeNull();
  });
});

const VIDEO = "https://www.youtube.com/watch?v=WpGs7DKe8QY";

describe("topic video injection (2026-10-04)", () => {
  it("puts the tweet after the 1st real paragraph and the video after the 2nd", () => {
    const { p: P } = createArticleMdxComponents(`${TWEET_BODY}\n\n${VIDEO}`);
    const first = render(<P>リード文。</P>).container;
    expect(first.querySelector("[data-topic-tweet='777']")).not.toBeNull();
    expect(first.querySelector("[data-topic-video]")).toBeNull();
    // マーカー見出しは段落として数えない
    const marker = render(<P>■ 章</P>).container;
    expect(marker.querySelector("[data-topic-video]")).toBeNull();
    const second = render(<P>本文。</P>).container;
    expect(second.querySelector("[data-topic-video='WpGs7DKe8QY']")).not.toBeNull();
    const third = render(<P>続き。</P>).container;
    expect(third.querySelector("[data-topic-tweet], [data-topic-video]")).toBeNull();
  });

  it("puts a lone video right after the first real paragraph", () => {
    const { p: P } = createArticleMdxComponents(`リード文。 ${VIDEO}`);
    const first = render(<P>リード文。</P>).container;
    const iframe = first.querySelector("[data-topic-video='WpGs7DKe8QY'] iframe");
    expect(iframe?.getAttribute("src")).toBe(
      "https://www.youtube-nocookie.com/embed/WpGs7DKe8QY",
    );
    expect(iframe?.getAttribute("loading")).toBe("lazy");
    expect(render(<P>本文。</P>).container.querySelector("[data-topic-video]")).toBeNull();
  });
});

const LEAD_SOURCE = { url: "https://research.glassnode.com/w38/", label: "glassnode Research" };

describe("large source card (2026-10-05)", () => {
  it("puts the lead source after the 1st real paragraph when there is no tweet or video", () => {
    const { p: P } = createArticleMdxComponents("リード文。\n\n■ 章\n\n本文。", [LEAD_SOURCE]);
    // マーカー見出しは段落として数えない
    expect(render(<P>■ 章</P>).container.querySelector("[data-source-card-stub]")).toBeNull();
    const lead = render(<P>リード文。</P>).container;
    expect(lead.querySelector("[data-source-card-stub='large']")?.getAttribute("data-url")).toBe(LEAD_SOURCE.url);
    expect(render(<P>本文。</P>).container.querySelector("[data-source-card-stub]")).toBeNull();
  });

  it("does not add a large card when a tweet exists", () => {
    const { p: P } = createArticleMdxComponents(TWEET_BODY, [LEAD_SOURCE]);
    expect(render(<P>リード文。</P>).container.querySelector("[data-source-card-stub]")).toBeNull();
  });

  it("exposes the li override", () => {
    const { li: LI } = createArticleMdxComponents(SIGNAL_BODY);
    const { container } = render(
      <ul>
        <LI data-source-url={LEAD_SOURCE.url} data-source-label={LEAD_SOURCE.label}>x</LI>
      </ul>,
    );
    expect(container.querySelector("[data-source-card-stub='small']")).not.toBeNull();
  });
});

const MARKED = "https://prtimes.jp/main/html/rd/p/000000017.000148444.html#sition-photos";
const PRESS_LINKS = [LEAD_SOURCE, { url: MARKED, label: "ウインテック プレスリリース (PR TIMES)" }];

describe("PR TIMES photos (2026-10-06)", () => {
  it("replaces the large card after the 1st real paragraph when there is no tweet or video", () => {
    const { p: P } = createArticleMdxComponents("リード文。\n\n■ 章\n\n本文。", PRESS_LINKS);
    expect(render(<P>■ 章</P>).container.querySelector("[data-press-stub]")).toBeNull();
    const lead = render(<P>リード文。</P>).container;
    const stub = lead.querySelector("[data-press-stub]");
    expect(stub?.getAttribute("data-fallback")).toBe(LEAD_SOURCE.url);
    expect(stub?.getAttribute("data-eager")).toBe("true");
    expect(lead.querySelector("[data-source-card-stub]")).toBeNull();
  });

  it("goes after the paragraph following the tweet", () => {
    const { p: P } = createArticleMdxComponents(TWEET_BODY, PRESS_LINKS);
    const first = render(<P>リード文。</P>).container;
    expect(first.querySelector("[data-topic-tweet]")).not.toBeNull();
    expect(first.querySelector("[data-press-stub]")).toBeNull();
    const second = render(<P>本文。</P>).container.querySelector("[data-press-stub]");
    expect(second?.getAttribute("data-fallback")).toBe("");
    expect(second?.getAttribute("data-eager")).toBe("false");
  });
});
