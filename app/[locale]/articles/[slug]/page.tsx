import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { MDXRemote } from "next-mdx-remote/rsc";

import { Link } from "@/i18n/navigation";
import { topicPageHref } from "@/lib/articles/topics";
import { FAMILY_COLORS } from "@/components/home/ArticleRow";
import { ArticleContractBlock } from "@/components/future-atlas/ArticleContractBlock";
import { AuthorshipLine } from "@/components/future-atlas/AuthorshipLine";
import { EditorialDeskLine } from "@/components/articles/EditorialDeskLine";
import { ArticleJsonLd } from "@/components/seo/ArticleJsonLd";
import { createArticleMdxComponents } from "@/components/articles/ArticleBodyComponents";
import { ArticlePrevNext } from "@/components/articles/ArticlePrevNext";
import { FollowBox } from "@/components/articles/FollowBox";
import { ShareButtons } from "@/components/articles/ShareButtons";
import { ArticleThumbnail } from "@/components/articles/ArticleThumbnail";
import { FeatureAsOfNote } from "@/components/features/FeatureAsOfNote";
import { FamilyBadge } from "@/components/articles/FamilyBadge";
import { ArticleRelatedClient, ArticleSeriesRailClient } from "@/components/articles/ArticleRailClient";
import type { SeriesRailCopy } from "@/components/articles/SeriesRail";
import {
  ARTICLE_FAMILIES,
  SERIES_SLUGS,
  getAllArticles,
  type ArticleFamily,
  type ArticleMeta,
} from "@/lib/articles/article-model";
import {
  loadPublicArticleInflowCatalog,
  loadPublicArticleInflowDetail,
} from "@/lib/articles/article-inflow-feed";
import { buildArticleMetadata } from "@/lib/articles/article-metadata";
import { formatPublishedLabelWithYear } from "@/lib/articles/published-date";
import { seriesPageHref } from "@/lib/articles/series-pagination";
import { getSeriesNeighbors } from "@/lib/articles/related";
import {
  loadArticleDetailFrame,
  type ArticleDetailFrame,
} from "@/lib/articles/article-detail-context";
import { isArticleInflowV2Enabled } from "@/lib/articles/article-inflow-v2";
import { ARTICLE_MDX_OPTIONS } from "@/lib/articles/article-mdx-options";
import { applyArticleDisplayTransform } from "@/lib/articles/display-transform";
import { preloadLinkPreviews } from "@/lib/articles/link-preview";
import { createSourceCardCollector } from "@/lib/articles/source-links";
import { extractToc } from "@/lib/articles/toc";
import { extractTopicTweet } from "@/lib/articles/topic-tweet";
import { getXPost } from "@/lib/articles/x-post";
import { featureSlugForArticle } from "@/lib/features/features";
import { buildFeatureAsOfNote, statusFeatureForArticle } from "@/lib/features/as-of-note";
import { loadQuantumStatus } from "@/lib/features/quantum-status";
import { loadFutureAtlas } from "@/lib/future-atlas/load";
import { SITE_URL, X_HANDLE } from "@/lib/site";
import { getLatestPostedVideo, getPostedVideoCards, getPostedVideoForArticle } from "@/lib/videos";

export const dynamicParams = true;
// 2026-08-21 田平氏 GO (ISR コスト): 記事詳細 (~270 paths) が ISR Writes の
// 大半を占めるため 3600s へ。新規公開 slug は公開レーンが revalidatePath で
// 即時 purge するので反映は遅れない。既存記事の本文はほぼ不変。
// 2026-10-26 段 1: 86400s (1 日) へ。公開・訂正・取り下げは記事ごとの合図で即時、
// 時間での作り直しは合図が届かなかったときの保険。
export const revalidate = 86400;

const TOC_MIN_HEADINGS = 3;

async function loadDetailFrameFromCatalog(article: ArticleMeta): Promise<ArticleDetailFrame> {
  const catalog = await loadPublicArticleInflowCatalog();
  return {
    neighbors: getSeriesNeighbors(catalog.articles, article),
    topics: [],
  };
}

export function generateStaticParams() {
  return getAllArticles().map((article) => ({ slug: article.articleId }));
}

/**
 * 記事固有の OG / Twitter Card (2026-08-07 修復).
 *
 * これが無いと root layout の既定 metadata がそのまま外へ出て、X の
 * カードは記事タイトルでもサムネでもなくサイト共通の説明文になる。
 * 組み立ては lib/articles/article-metadata.ts (テスト対象) に置く。
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const language = locale === "en" ? "en" : "ja";
  const detail = await loadPublicArticleInflowDetail(slug, language);
  if (!detail) return {};
  return buildArticleMetadata({
    article: detail.article,
    lang: language,
    body: detail.body,
  });
}

export default async function ArticleDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("articles");
  const tFollow = await getTranslations("follow");
  const tShare = await getTranslations("share");
  const tTopics = await getTranslations("topics");
  const tVideos = await getTranslations("videos");
  const tHome = await getTranslations("home");

  const language = locale === "en" ? "en" : "ja";
  const detail = await loadPublicArticleInflowDetail(slug, language);
  if (!detail) notFound();
  const { article, body } = detail;
  const title = language === "en" ? (article.titleEn ?? article.titleJa) : article.titleJa;
  const futureAtlas = await loadFutureAtlas();
  // 段 2a (2026-10-27): v2 が有効なら v1 カタログ (1.6MB) を読まない。前後リンクは
  // 取れなければ空で描く (記事ページを 500 にしない)。
  // 2026-11-20 (Vercel ISR Writes 削減): 右レーンと関連記事は HTML に焼かず、
  // ブラウザが別に読む (components/articles/ArticleRailClient)。新しい記事が出る
  // たびに全記事ページの中身が変わり、作り直しのたびに書き込み料金が掛かっていた
  const { neighbors, topics } = isArticleInflowV2Enabled()
    ? await loadArticleDetailFrame(article)
    : await loadDetailFrameFromCatalog(article);
  const manifestEntry = futureAtlas.manifest.entries.find((entry) => entry.articleId === article.articleId);
  const contracts = manifestEntry?.kind === "forecast"
    ? futureAtlas.contracts.filter((contract) => contract.articleId === article.articleId)
    : [];

  // INFLOW-G2 D2: 表示層タイトル抑止。受領 body (= source) は不変のまま、
  // MDX へ渡すテキストだけを変換する。T1a 時点では transform は inert
  // (ACTIVE_ARTICLE_DISPLAY_TRANSFORM_ID = "none"・display == source)
  const display = applyArticleDisplayTransform(body, title);
  const toc = extractToc(display.displayBody);
  const showToc = toc.length >= TOC_MIN_HEADINGS;

  const familyLabel = t(`family.${article.family}`);
  const familySeriesHref = (SERIES_SLUGS as readonly string[]).includes(article.family)
    ? seriesPageHref(article.family, 1)
    : undefined;
  const familyLabels = Object.fromEntries(
    ARTICLE_FAMILIES.map((family) => [family, t(`family.${family}`)]),
  ) as Record<ArticleFamily, string>;
  const railCopy: SeriesRailCopy = {
    railTitle: t("detail.railTitle"),
    currentSeriesTitle: t("detail.currentSeriesTitle"),
    viewAll: t("detail.viewAll"),
    sessionTerminalHeading: t("detail.sessionTerminalHeading"),
    sessionTerminalEntry: t("detail.sessionTerminalEntry"),
    latestArticlesHeading: t("detail.latestArticlesHeading"),
    atlasPublishedHeading: t("detail.atlasPublishedHeading"),
    atlasUnpublishedHeading: t("detail.atlasUnpublishedHeading"),
    familyLabels,
    // 「最新の記事」の lanes タグ (ホームの右列と同じ文言・2026-12-12 田平氏 GO)
    laneLabels: {
      macro: tHome("lanes.macro"),
      crypto: tHome("lanes.crypto"),
      rwa: tHome("lanes.rwa"),
    },
  };

  // 状況表のある特集の回・まとめの記事: 「いつ時点の記事か・最新は状況表で」の箱 (2026-12-20 田平氏 GO)
  const statusFeature = language === "ja" ? statusFeatureForArticle(article) : null;
  const asOfNote =
    statusFeature?.statusTable === "quantum"
      ? buildFeatureAsOfNote(statusFeature, article, loadQuantumStatus().updatedJst)
      : null;
  const tFeatures = await getTranslations("features");

  // 右レーンの動画の窓 (2026-10-31 田平氏 GO・YouTube に上がった回だけ)
  const relatedVideo = getPostedVideoForArticle(`/articles/${article.articleId}`);
  const latestVideo = relatedVideo ? null : getLatestPostedVideo();
  const watchLabel = tVideos("railWatch");

  // 出典節のカード化 (2026-10-05 source-link-cards)。remark 段階で項目に目印を
  // 付け、筆頭の出典を大きいカード用に集める
  const sourceCardCollector = createSourceCardCollector();

  // X 投稿と出典カードの中身を、描く前にそろえる (2026-12-22・ISR Writes 削減)。
  // 描画の途中で待つと、取得が終わった順にページ内部のデータが並び、作り直すたびに
  // 中身が変わる。出典の URL は本文を組み立てると出そろう
  const topicTweet = extractTopicTweet(display.displayBody);
  const tweetResult = topicTweet ? await getXPost(topicTweet.id) : undefined;
  const renderedBody = await MDXRemote({
    source: display.displayBody,
    components: createArticleMdxComponents(
      display.displayBody,
      sourceCardCollector.links,
      tweetResult,
    ),
    options: {
      blockJS: true,
      blockDangerousJS: true,
      mdxOptions: {
        ...ARTICLE_MDX_OPTIONS,
        remarkPlugins: [...ARTICLE_MDX_OPTIONS.remarkPlugins, sourceCardCollector.remarkPlugin],
      },
    },
  });
  await preloadLinkPreviews(sourceCardCollector.links.map((link) => link.url));

  return (
    <div
      data-article-layout=""
      className="mx-auto w-full max-w-[1200px] px-4 py-10 sm:px-6 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-8"
    >
      <ArticleJsonLd
        articleId={article.articleId}
        titleJa={article.titleJa}
        publishedAtJst={article.publishedAtJst}
        family={article.family}
        thumbnailUrl={article.thumbnailUrl}
        lang={language}
      />
      <article className="mx-auto w-full max-w-[80ch] min-w-0">
        <header className="mb-8 border-b border-border-primary pb-6">
          {/* 文字の形は <p> に置く (行の高さを前と同じにする — バッジ側に置くと
              <p> が既定の 16px の行になり、ヘッダーが約 9px 高くなる) */}
          <p className="mb-3 font-mono text-[10px] font-bold uppercase tracking-label">
            {/* 種類のバッジ = 同じ種類の一覧への入口 (2026-11-16 設計 §5-3)。
                一覧ページの無い種類 (session・future-atlas) はリンクにしない */}
            <FamilyBadge
              family={article.family}
              label={familyLabel}
              href={familySeriesHref}
              className={familySeriesHref ? "hover:underline" : undefined}
              style={{ color: FAMILY_COLORS[article.family] }}
            />
          </p>
          <h1 className="text-3xl font-bold leading-tight text-text-primary sm:text-4xl">
            {title}
          </h1>
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-text-tertiary">
            <time dateTime={article.publishedAtJst}>
              {formatPublishedLabelWithYear(article.publishedAtJst)}
            </time>
            {topics.includes("funding") ? (
              // 資金調達の棚に入っている記事の印 (棚の一覧から引く・記事データは変えない)
              <Link
                href={topicPageHref("funding", 1)}
                data-article-topic="funding"
                className="rounded border border-border-primary px-1.5 py-0.5 text-[10px] font-bold tracking-label text-text-secondary hover:text-text-primary"
              >
                {tTopics("funding.chip")}
              </Link>
            ) : null}
          </div>
          {article.excerptJa ? (
            // site-first 記事の packet meta 由来の要約 (TQ3)。mirror 記事は
            // excerpt を持たない = 冒頭リード段落がその役割を担う (非表示)
            <p
              data-article-excerpt=""
              className="mt-4 border-l-2 border-border-primary pl-4 text-[15px] leading-relaxed text-text-secondary"
            >
              {article.excerptJa}
            </p>
          ) : null}
        </header>
        {/* 署名 (2026-09-09)。future-atlas 連載は人が書く vision 記事なので個人名つきの
            AuthorshipLine、それ以外は編集デスク署名。どちらも header 直後に 1 本だけ出る */}
        {manifestEntry ? (
          <AuthorshipLine authorshipMode={manifestEntry.authorshipMode} />
        ) : (
          <EditorialDeskLine label={t("detail.editorialDesk")} />
        )}
        {contracts.map((contract) => {
          const state = futureAtlas.states.get(contract.forecastId);
          if (!state) {
            throw new Error(`missing replay state for ${contract.forecastId}`);
          }
          return (
            <ArticleContractBlock
              key={contract.forecastId}
              contract={contract}
              state={state}
            />
          );
        })}
        {/* INFLOW-G2 T1a (D4): 検証済みサムネ or placeholder 帯。固定 16:9 枠で
            画像有無により本文位置が動かない (CLS ゼロ)。atlas chrome の
            「authorship は header 直後」契約を守るため authorship/contract の後段 */}
        {asOfNote ? (
          <FeatureAsOfNote
            note={asOfNote}
            copy={{
              body: (articleDate, updated) => tFeatures("asOfNote", { articleDate, updated }),
              link: tFeatures("asOfNoteLink"),
            }}
          />
        ) : null}
        <ArticleThumbnail
          thumbnailUrl={article.thumbnailUrl}
          family={article.family}
          title={title}
          variant="fixed"
          className="mb-8 rounded-lg border border-border-primary"
        />
        {showToc ? (
          <nav
            data-article-toc=""
            aria-label={t("detail.tocTitle")}
            className="mb-8 rounded-lg border border-border-primary bg-bg-secondary p-4"
          >
            <p className="text-[11px] font-bold tracking-label text-text-tertiary">
              {t("detail.tocTitle")}
            </p>
            <ol className="mt-2 space-y-1.5">
              {toc.map((item) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    className="text-sm text-text-secondary hover:text-text-primary hover:underline"
                  >
                    {item.text}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        ) : null}
        <div
          data-testid="article-inflow-public-body"
          lang="ja"
          data-article-source={article.source}
          data-article-slug={article.articleId}
          data-declared-body-checksum={detail.declaredBodyChecksum}
          data-source-body-checksum={detail.renderedBodyChecksum}
          data-display-body-checksum={display.displayBodyChecksum}
          data-display-transform-id={display.displayTransformId}
          /* data-rendered-body-checksum = deprecated compatibility alias
             (値 = 受領 body の checksum)。新 observer は source/display の
             3 点 (T2a) を検証根拠にし、この alias を根拠にしない */
          data-rendered-body-checksum={detail.renderedBodyChecksum}
          className="prose prose-neutral max-w-none dark:prose-invert"
        >
          {renderedBody}
        </div>
        {/* 2026-11-09 到達の第 0 段: 本文の直後にシェアボタン (X・LINE・はてブ) */}
        <ShareButtons
          url={`${SITE_URL}/${language}/articles/${article.articleId}`}
          title={title}
          copy={{
            heading: tShare("heading"),
            x: tShare("x"),
            line: tShare("line"),
            hatena: tShare("hatena"),
          }}
        />
        {/* 2026-10-12 田平氏 GO: 本文の直後・前後記事の前に X / Google のフォロー枠。
            2027-01-01 田平氏 GO: 日本語の記事ではメルマガと YouTube の登録を上に大きく出す */}
        <FollowBox
          copy={{
            heading: tFollow("heading"),
            body: tFollow("body"),
            xButton: tFollow("xButton", { handle: X_HANDLE }),
            googleButton: tFollow("googleButton"),
          }}
          subscribe={
            language === "ja"
              ? {
                  newsletterTitle: tFollow("newsletterTitle"),
                  newsletterBody: tFollow("newsletterBody"),
                  newsletterButton: tFollow("newsletterButton"),
                  youtubeTitle: tFollow("youtubeTitle"),
                  youtubeBody: tFollow("youtubeBody"),
                  youtubeButton: tFollow("youtubeButton"),
                  youtubeLink: tFollow("youtubeLink"),
                }
              : null
          }
        />
        <ArticlePrevNext
          prev={neighbors.prev}
          next={neighbors.next}
          prevLabel={t("detail.prevLabel", { series: familyLabel })}
          nextLabel={t("detail.nextLabel", { series: familyLabel })}
        />
        <ArticleRelatedClient
          current={article}
          title={t("detail.relatedTitle")}
          familyLabels={familyLabels}
        />
      </article>
      <ArticleSeriesRailClient
        current={article}
        copy={railCopy}
        relatedVideo={
          relatedVideo
            ? { video: relatedVideo, heading: tVideos("railRelatedHeading"), watchLabel }
            : null
        }
        latestVideo={
          latestVideo
            ? { video: latestVideo, heading: tVideos("railLatestHeading"), watchLabel }
            : null
        }
        latestVideoRows={{ items: getPostedVideoCards(), label: tVideos("rowLabel") }}
        showFeature={language === "ja"}
        preferFeatureSlug={featureSlugForArticle(article)}
      />
    </div>
  );
}
