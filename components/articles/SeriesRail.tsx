import { Link } from "@/i18n/navigation";
import type { ArticleFamily, ArticleLane, ArticleMeta } from "@/lib/articles/article-model";
import { ArticleRow } from "@/components/home/ArticleRow";
import type { LatestVideoRows } from "@/components/home/LatestArticlesCard";
import { LatestEntryRows } from "@/components/home/LatestEntryRows";
import { mergeLatestEntries, selectLatestArticles } from "@/lib/articles/latest-articles";
import { resolveTodayJst } from "@/lib/home/resolve-today";
import { buildAtlasEntry } from "@/lib/home/atlas-entry";
import { restartStageSummary } from "@/lib/restart-map/stages";
import { VideoRailCard, type VideoRailCardProps } from "@/components/videos/VideoRailCard";
import { FeatureRailCard, FeatureShelf } from "@/components/features/FeatureCards";
import type { FeaturePromo } from "@/lib/features/promo";

/**
 * 記事詳細のカテゴリ索引レール (G44 D9・2026-10-29 から 10 カテゴリ)。並び順は spec §4 で固定し、現在記事の
 * シリーズ枠だけを「このシリーズの他の記事」として先頭へ移す (カテゴリ総数は不変)。
 * - ① Session Terminal は入口リンクのみ (session family 記事は catalog に無い前提・P3-8)。
 * - ⑦ 未来アトラスは D4 と同じ flag 単一導出 (buildAtlasEntry・G46 §11.3)。
 * - ④ 最新の記事 = 全 family 更新順 20 本 (2026-08-21 田平氏指示で Deep Dive 常設枠を
 *   置換。ホーム右カラム⑤と同じ件数)。現在記事は除外・入口リンクなし。
 *   2026-12-12 田平氏 GO: 選び方をホーム・一覧ページの右レールと同じ
 *   selectLatestArticles に揃える (速報は載せない・今日より先の公開日は載せない・
 *   copy.laneLabels があれば lanes タグを付ける)。🪦 旧「全 family をそのまま更新順」。
 * - Deep Dive は常設枠を持たないが、Deep Dive 記事の閲覧中は current series として
 *   先頭へ 5 本の枠が立つ (置換前の挙動を維持)。
 * - 件数 = 最新の記事 20 本・current Deep Dive 5 本・他は各 1 本。
 *   全リンクは索引意味論 (data-index-nav)。
 * - 金融再起動の現在地 (restart-map) は 2026-10-29 田平氏 GO で常設の枠に (10 カテゴリ)。
 *   月 1 回の号を見落とさないよう Signal の後・最新の記事 20 本の前に置き、確定した
 *   段階の 1 行 (lib/restart-map/stages) を添える。
 * - 「特集」の棚 (2027-01-02 田平氏 GO) は「最新の記事」のすぐ上 = 金融再起動の現在地の下。
 *   現在地の記事の閲覧中に現在地の枠が先頭へ移っても、棚はこの位置のまま。
 * - 動画の記事 (/videos/<slug>) にも同じレールを置く (2026-10-31 田平氏 GO)。記事では
 *   ないので current = null (先頭へ移す枠なし・カテゴリは spec §4 の順のまま)。
 * - 動画の窓 (2026-10-31 田平氏 GO・YouTube に上がった回だけ): この記事を関連記事に
 *   挙げている回があれば「この記事の解説動画」、無ければ「最新の動画」。
 *   2026-12-07 田平氏 GO で、どちらも右の列の一番上 (特集のカードより上) に置く
 *   (動画の更新が増えたため)。🪦 旧「解説動画は特集の下・最新の動画は末尾」。
 */

export const RAIL_SECTIONS = [
  "session-terminal",
  "daily-intel",
  "signal",
  "restart-map",
  "latest-articles",
  "mkt12-morning",
  "event-risk-radar",
  "future-atlas",
  "mkt12-weekend",
  "weekly-brief",
] as const;
// deep-dive は常設枠から外れたが current series の hoist 先としては残る。
// landmark (節目シグナル・2026-10-03) も常設枠を持たず、閲覧中だけ current series として先頭に立つ
// cycle-forecast (サイクル予報・2026-11-23 田平氏「今はまだ」) も同じ — 常設枠を持たず閲覧中だけ
export type RailSection = (typeof RAIL_SECTIONS)[number] | "deep-dive" | "landmark" | "cycle-forecast";

const LATEST_ARTICLES_COUNT = 20;

const SECTION_FAMILY: Partial<Record<RailSection, ArticleFamily>> = {
  "daily-intel": "daily-intel",
  signal: "signal",
  landmark: "landmark",
  "restart-map": "restart-map",
  "cycle-forecast": "cycle-forecast",
  "deep-dive": "deep-dive",
  "mkt12-morning": "mkt12-morning",
  "event-risk-radar": "event-risk-radar",
  "future-atlas": "future-map",
  "mkt12-weekend": "mkt12-weekend",
  "weekly-brief": "weekly-brief",
};

const SECTION_COUNT: Partial<Record<RailSection, number>> = {
  "deep-dive": 5,
};

export interface SeriesRailCopy {
  railTitle: string;
  currentSeriesTitle: string;
  viewAll: string;
  sessionTerminalHeading: string;
  sessionTerminalEntry: string;
  latestArticlesHeading: string;
  atlasPublishedHeading: string;
  atlasUnpublishedHeading: string;
  familyLabels: Record<ArticleFamily, string>;
  /** 「最新の記事」の行の lanes タグ (ホームの右列と同じ文言・2026-12-12) */
  laneLabels?: Record<ArticleLane, string>;
}

const sectionForFamily = (family: ArticleFamily): RailSection | null => {
  const entry = (Object.entries(SECTION_FAMILY) as [RailSection, ArticleFamily][]).find(
    ([, candidate]) => candidate === family,
  );
  return entry ? entry[0] : null;
};

function RailArticleList({
  articles,
  copy,
  laneLabels,
}: {
  articles: ArticleMeta[];
  copy: SeriesRailCopy;
  laneLabels?: Record<ArticleLane, string>;
}) {
  if (articles.length === 0) return null;
  return (
    <div className="mt-1 border-t border-border-primary">
      {articles.map((article) => (
        <ArticleRow
          key={article.articleId}
          article={article}
          familyLabel={copy.familyLabels[article.family]}
          laneLabels={laneLabels}
          indexNav
        />
      ))}
    </div>
  );
}

export function SeriesRail({
  articles,
  current,
  surfacePublished,
  copy,
  relatedVideo = null,
  latestVideo = null,
  latestVideoRows = null,
  features = [],
  featureShelf = [],
  today,
}: {
  articles: ArticleMeta[];
  /** 閲覧中の記事。記事でないページ (動画の記事など) は null — 先頭へ移す枠も除外もしない */
  current: ArticleMeta | null;
  surfacePublished: boolean;
  copy: SeriesRailCopy;
  relatedVideo?: Omit<VideoRailCardProps, "placement"> | null;
  latestVideo?: Omit<VideoRailCardProps, "placement"> | null;
  latestVideoRows?: LatestVideoRows | null;
  /** 右の列の上の特集のカード (2026-12-01 田平氏 GO・12/7 から 2 つまで) */
  features?: readonly FeaturePromo[];
  /** 「特集」の棚 (2027-01-02 田平氏 GO)。「最新の記事」のすぐ上 = 金融再起動の現在地の下 */
  featureShelf?: readonly FeaturePromo[];
  /** 記事の時計 (JST の今日・YYYY-MM-DD)。省略時は今の時刻から (テストで固定する) */
  today?: string;
}) {
  const byNewest = (left: ArticleMeta, right: ArticleMeta): number =>
    right.publishedAtJst.localeCompare(left.publishedAtJst);
  const ofFamily = (family: ArticleFamily, count: number, excludeCurrent: boolean) =>
    articles
      .filter(
        (candidate) =>
          candidate.family === family &&
          (!excludeCurrent || candidate.articleId !== current?.articleId),
      )
      .toSorted(byNewest)
      .slice(0, count);

  const currentSection = current ? sectionForFamily(current.family) : null;
  const sections: RailSection[] = currentSection
    ? [currentSection, ...RAIL_SECTIONS.filter((section) => section !== currentSection)]
    : [...RAIL_SECTIONS];
  const order = sections.flatMap((section): (RailSection | "feature-shelf")[] =>
    section === "latest-articles" && featureShelf.length > 0 ? ["feature-shelf", section] : [section],
  );

  const atlas = buildAtlasEntry(
    surfacePublished,
    ofFamily("future-map", 1, false)[0] ?? null,
  );

  const video = relatedVideo
    ? <VideoRailCard {...relatedVideo} placement="related" />
    : latestVideo
      ? <VideoRailCard {...latestVideo} placement="latest" />
      : null;

  return (
    <aside
      data-article-rail=""
      data-index-nav=""
      className="mt-12 min-w-0 border-t border-border-primary pt-6 lg:mt-0 lg:border-t-0 lg:pt-0"
      aria-label={copy.railTitle}
    >
      {video ? <div className="mb-6">{video}</div> : null}
      {features.map((promo) => (
        <div key={promo.slug} className="mb-6">
          <FeatureRailCard promo={promo} />
        </div>
      ))}
      <p className="mb-3 text-[11px] font-bold tracking-label text-text-tertiary">
        {copy.railTitle}
      </p>
      <div className="space-y-4">
        {order.map((section) => {
          if (section === "feature-shelf") {
            return <FeatureShelf key={section} promos={featureShelf} />;
          }
          const isCurrent = section === currentSection;
          const family = SECTION_FAMILY[section];
          const count = SECTION_COUNT[section] ?? 1;

          let heading: string;
          let entryHref: string | null;
          if (section === "session-terminal") {
            heading = copy.sessionTerminalHeading;
            entryHref = "/sessions/archive";
          } else if (section === "latest-articles") {
            // 一覧そのもの (20 本) なので入口リンクは持たない
            heading = copy.latestArticlesHeading;
            entryHref = null;
          } else if (section === "future-atlas") {
            heading = surfacePublished
              ? copy.atlasPublishedHeading
              : copy.atlasUnpublishedHeading;
            entryHref = atlas.href;
          } else if (section === "weekly-brief") {
            heading = copy.familyLabels["weekly-brief"];
            entryHref = "/articles/series/weekly-brief";
          } else {
            heading = copy.familyLabels[family!];
            entryHref = `/articles/series/${family}`;
          }

          const rows =
            section === "session-terminal"
              ? []
              : section === "latest-articles"
                ? selectLatestArticles(
                    articles.filter((candidate) => candidate.articleId !== current?.articleId),
                    today ?? resolveTodayJst(new Date()),
                    LATEST_ARTICLES_COUNT,
                  )
                : section === "future-atlas"
                  ? (isCurrent
                      ? ofFamily("future-map", count, true)
                      : atlas.latest
                        ? [atlas.latest]
                        : [])
                  : ofFamily(family!, count, isCurrent);

          const stageLine =
            section === "restart-map" && rows[0]
              ? restartStageSummary(rows[0].articleId)
              : null;

          return (
            <section
              key={section}
              data-rail-section={section}
              className="rounded-lg border border-border-primary bg-bg-secondary p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold text-text-primary">
                  {isCurrent ? copy.currentSeriesTitle : heading}
                </h2>
                {entryHref ? (
                  <Link
                    href={entryHref}
                    className="whitespace-nowrap text-[11px] font-bold text-accent hover:underline"
                  >
                    {section === "session-terminal"
                      ? copy.sessionTerminalEntry
                      : copy.viewAll}
                  </Link>
                ) : null}
              </div>
              {section === "latest-articles" && latestVideoRows ? (
                // 2026-10-31 田平氏 GO: 動画の記事も公開日時で混ぜる (本数は 20 のまま)
                <div className="mt-1 border-t border-border-primary">
                  <LatestEntryRows
                    entries={mergeLatestEntries(rows, latestVideoRows.items, LATEST_ARTICLES_COUNT)}
                    familyLabels={copy.familyLabels}
                    laneLabels={copy.laneLabels}
                    videoLabel={latestVideoRows.label}
                  />
                </div>
              ) : (
                <RailArticleList
                  articles={rows}
                  copy={copy}
                  laneLabels={section === "latest-articles" ? copy.laneLabels : undefined}
                />
              )}
              {stageLine ? (
                <p
                  data-restart-stages=""
                  className="mt-2 text-xs font-semibold leading-relaxed text-text-secondary"
                >
                  {stageLine}
                </p>
              ) : null}
            </section>
          );
        })}
      </div>
    </aside>
  );
}

export function buildTestSeriesRailCopy(): SeriesRailCopy {
  return {
    railTitle: "ほかのシリーズ",
    currentSeriesTitle: "このシリーズの他の記事",
    viewAll: "一覧を見る",
    sessionTerminalHeading: "Session Terminal",
    sessionTerminalEntry: "アーカイブを見る",
    latestArticlesHeading: "最新の記事",
    atlasPublishedHeading: "未来アトラス",
    atlasUnpublishedHeading: "次の時代の地図",
    familyLabels: {
      "daily-intel": "Daily Intel",
      signal: "Signal",
      "deep-dive": "Deep Dive",
      "future-map": "次の時代の地図",
      "mkt12-morning": "朝の12指標",
      "mkt12-weekend": "週末の12指標",
      "event-risk-radar": "Event Risk Radar",
      "weekly-brief": "Weekly Brief",
      "future-atlas": "未来アトラス",
      session: "セッション記事",
      flash: "速報",
      landmark: "節目シグナル",
      "restart-map": "金融再起動の現在地",
      "cycle-forecast": "サイクル予報",
    },
  };
}
