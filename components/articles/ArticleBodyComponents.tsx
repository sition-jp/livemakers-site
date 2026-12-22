import { Children, isValidElement, type ComponentProps, type ReactNode } from "react";

import { PressPhotosBlock } from "@/components/articles/PressPhotos";
import { SourceCard } from "@/components/articles/SourceCard";
import { SourceCardListItem } from "@/components/articles/SourceCardListItem";
import { TweetEmbed } from "@/components/articles/TweetEmbed";
import { VideoEmbed } from "@/components/articles/VideoEmbed";
import {
  classifyMarkerHeading,
  displayHeadingText,
  hasDailyIntelBlockHeadings,
  slugifyHeading,
} from "@/lib/articles/toc";
import { parseMarkedRelease } from "@/lib/articles/prtimes-photos";
import type { SourceLink } from "@/lib/articles/source-links";
import { extractTopicTweet } from "@/lib/articles/topic-tweet";
import { extractTopicVideoId } from "@/lib/articles/topic-video";
import type { XPostResult } from "@/lib/articles/x-post";

/**
 * 記事本文 MDX の描画コンポーネント (G44 D10 の h2 anchor に加え、
 * X 公開体裁の平文マーカー見出しを表示層で昇格する)。
 *
 * mirror/site-first の本文は `■ 見出し` / Daily Intel ブロック絵文字で章を
 * 区切るが、markdown 見出しではないため素通しだと本文と同じ段落で描画される。
 * 本文文字列は feed checksum の証跡 (source = rendered) なので一切変更せず、
 * 「単独段落 1 行のマーカー行」だけを h2/h3 タグへ差し替える。表示テキストからは
 * ■ / ▫ を外す (2026-09-26 — 見出し装飾と二重になるため。LMK サイトと同じ扱い)。
 * id は lib/articles/toc.ts の抽出と同一規則・同一順序で採番し、
 * TOC のアンカーとクライアント JS なしで一致させる。
 */
export function createArticleMdxComponents(
  body: string,
  sourceLinks: readonly SourceLink[] = [],
  tweetResult: XPostResult = { status: "unavailable" },
): {
  h2: (props: ComponentProps<"h2">) => ReactNode;
  p: (props: ComponentProps<"p">) => ReactNode;
  blockquote: (props: ComponentProps<"blockquote">) => ReactNode;
  li: (props: ComponentProps<"li">) => ReactNode;
} {
  const hasBlocks = hasDailyIntelBlockHeadings(body);
  const used = new Map<string, number>();
  // 肝ツイート 1 本 (2026-08-14 Phase 2) と当事者動画 1 本 (2026-10-04
  // 改善策 ④・いずれも田平氏 GO) を、ツイート → 動画の順に「最初の実段落」
  // 「次の実段落」の直後へ 1 つずつ添える (片方だけなら最初の実段落の直後)。
  // single-pass 前提の closure 状態は上の `used` Map と同じ既存パターン。
  // body 文字列と checksum 契約には触れない
  const tweet = extractTopicTweet(body);
  const videoId = extractTopicVideoId(body);
  const pendingMedia: ReactNode[] = [];
  if (tweet !== null) pendingMedia.push(<TweetEmbed {...tweet} result={tweetResult} />);
  if (videoId !== null) pendingMedia.push(<VideoEmbed id={videoId} />);
  // ツイートも動画も無い記事は、筆頭の出典を最初の実段落の直後に大きいカードで
  // (2026-10-05 設計書 source-link-cards §2-3)。sourceLinks は remark 段階で埋まる
  const mediaCount = pendingMedia.length;
  let realParagraphs = 0;

  const claimId = (text: string): string => {
    const base = slugifyHeading(text);
    const count = (used.get(base) ?? 0) + 1;
    used.set(base, count);
    return count === 1 ? base : `${base}-${count}`;
  };

  const lenientTextOf = (children: ReactNode): string => {
    if (typeof children === "string") return children;
    if (Array.isArray(children)) return children.map(lenientTextOf).join("");
    return "";
  };

  /** 段落全体が素のテキストのときだけ文字列を返す (リンク等を含む段落は昇格対象外)。 */
  const plainTextOf = (children: ReactNode): string | null => {
    if (typeof children === "string") return children;
    if (Array.isArray(children)) {
      const parts = children.map(plainTextOf);
      if (parts.some((part) => part === null)) return null;
      return parts.join("");
    }
    return null;
  };

  function H2({ children, ...props }: ComponentProps<"h2">) {
    return (
      <h2 id={claimId(lenientTextOf(children))} {...props}>
        {children}
      </h2>
    );
  }

  function P({ children, ...props }: ComponentProps<"p">) {
    const text = plainTextOf(children);
    if (text !== null && !text.includes("\n")) {
      const marker = classifyMarkerHeading(text, hasBlocks);
      if (marker) {
        const Tag = marker.level === 2 ? "h2" : "h3";
        return (
          <Tag id={claimId(text)} data-marker-heading="">
            {displayHeadingText(text)}
          </Tag>
        );
      }
    }
    realParagraphs += 1;
    const realIndex = realParagraphs;
    const media = pendingMedia.shift();
    if (media !== undefined) {
      return (
        <>
          <p {...props}>{children}</p>
          {media}
        </>
      );
    }
    const lead = sourceLinks[0];
    // 印付き PR TIMES リリースの写真 (2026-10-06 設計書 prtimes-press-photos §5):
    // ツイート・動画の数 + 1 番目の実段落の直後。大きいカードの代わりに置く
    const press = sourceLinks.find((link) => parseMarkedRelease(link.url) !== null);
    if (press && realIndex === mediaCount + 1) {
      return (
        <>
          <p {...props}>{children}</p>
          <PressPhotosBlock
            url={press.url}
            fallbackLead={mediaCount === 0 ? lead : undefined}
            eagerFirst={realIndex === 1}
          />
        </>
      );
    }
    if (!press && realIndex === 1 && tweet === null && videoId === null && lead) {
      return (
        <>
          <p {...props}>{children}</p>
          <SourceCard url={lead.url} label={lead.label} size="large" />
        </>
      );
    }
    return <p {...props}>{children}</p>;
  }

  /**
   * 出典注記ブロック (2026-09-11 田平氏 GO)。two_independent 記事の開示は
   * 本文の文ではなく、記事末の `> **出典について** …` 引用ブロックに置かれる。
   * その引用ブロックだけを小さな注記欄 (aside) として描き、本文と読み分け
   * られるようにする。body 文字列と checksum 契約には触れない (表示層のみ)。
   * 判定: 先頭の非空白子孫が <strong>出典について</strong> であること。
   */
  const SOURCE_NOTE_LABEL = "出典について";

  const firstMeaningfulChild = (children: ReactNode): ReactNode => {
    for (const child of Children.toArray(children)) {
      if (typeof child === "string" && child.trim() === "") continue;
      return child;
    }
    return null;
  };

  const isSourceNoteLabel = (node: ReactNode): boolean =>
    isValidElement(node) &&
    node.type === "strong" &&
    (plainTextOf((node.props as { children?: ReactNode }).children) ?? "").trim() ===
      SOURCE_NOTE_LABEL;

  const startsWithSourceNoteLabel = (children: ReactNode): boolean => {
    const first = firstMeaningfulChild(children);
    if (first === null || !isValidElement(first)) return false;
    if (isSourceNoteLabel(first)) return true;
    // blockquote > p (= 本 map の P) > [strong, text] の 1 段だけ降りる
    const inner = firstMeaningfulChild((first.props as { children?: ReactNode }).children);
    return isSourceNoteLabel(inner);
  };

  function Blockquote({ children, ...props }: ComponentProps<"blockquote">) {
    if (startsWithSourceNoteLabel(children)) {
      return (
        <aside
          data-source-note=""
          className="not-prose my-8 rounded-md border border-neutral-200 bg-neutral-50 px-4 py-3 text-[0.8125rem] leading-relaxed text-neutral-600 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-400 [&_p]:m-0 [&_strong]:mr-1 [&_strong]:font-semibold [&_strong]:text-neutral-700 dark:[&_strong]:text-neutral-300"
        >
          {children}
        </aside>
      );
    }
    return <blockquote {...props}>{children}</blockquote>;
  }

  return { h2: H2, p: P, blockquote: Blockquote, li: SourceCardListItem };
}
