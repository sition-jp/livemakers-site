import { SERIES_SLUGS } from "@/lib/articles/article-model";

/**
 * ナビの flag-aware 単一導出 (D3 / G44)。記事▾ グループと「未来アトラス」トップレベル項目を
 * surfacePublished から一つの関数で導出し、G46 §11.3「同一リリース」規律を flag flip だけで満たす。
 * href は locale-less (i18n Link 側が locale を前置する)。
 */
export interface NavItem {
  key: string;
  href: string;
}

export interface NavModel {
  articlesGroup: NavItem[]; // flag OFF: 11 項目 / ON: 10 項目 (future-map 除去・2026-09-21 flash 追加・2026-10-03 landmark 追加・2026-10-26 restart-map 追加・2026-11-23 cycle-forecast 追加)
  topLevel: NavItem[]; // ON のとき futureAtlas を先頭に含む
}

type SeriesSlug = (typeof SERIES_SLUGS)[number];

const seriesHref = (slug: SeriesSlug): string => `/articles/series/${slug}`;

export function buildNavModel(surfacePublished: boolean): NavModel {
  // Weekly Brief は記事レーンの series page へ (2026-09-19 田平氏指示)。旧 content/brief/ の
  // /brief はアーカイブ面で、series page 内の「これまでの Weekly Brief アーカイブ」から辿る。
  // future-map は flag OFF のみ。
  const articlesGroup: NavItem[] = [
    // 2026-09-21 田平氏 GO (案 1): 速報はトップ帯と対で先頭 (series page へ)
    { key: "flash", href: seriesHref("flash") },
    { key: "dailyIntel", href: seriesHref("daily-intel") },
    { key: "signal", href: seriesHref("signal") },
    { key: "deepDive", href: seriesHref("deep-dive") },
    { key: "mkt12Morning", href: seriesHref("mkt12-morning") },
    { key: "mkt12Weekend", href: seriesHref("mkt12-weekend") },
    { key: "eventRiskRadar", href: seriesHref("event-risk-radar") },
    { key: "weeklyBrief", href: seriesHref("weekly-brief") },
    ...(surfacePublished
      ? []
      : [{ key: "futureMap", href: seriesHref("future-map") }]),
    // 2026-10-29 田平氏: 金融再起動の現在地 (月次の定点観測) を次の時代の地図の後ろへ、
    // 節目シグナル (2026-10-03 GO・数年に一度の節目) をさらにその後ろへ。
    // 旧: 週末の12指標の後ろに 節目シグナル → 金融再起動の現在地 (2026-10-16 / 10-26)
    { key: "restartMap", href: seriesHref("restart-map") },
    { key: "cycleForecast", href: seriesHref("cycle-forecast") },
    { key: "landmark", href: seriesHref("landmark") },
  ];

  // 2026-08-14 Phase 3 (田平氏 GO): メニュー順 = Intelligence Terminal →
  // 記事▾ → (未来アトラス) → About。Header は topLevel[0] を 記事▾ の前に描く。
  const topLevel: NavItem[] = [
    { key: "sessionTerminal", href: "/sessions/archive" },
    ...(surfacePublished
      ? [{ key: "futureAtlas", href: "/future-atlas" }]
      : []),
    { key: "about", href: "/about" },
  ];

  return { articlesGroup, topLevel };
}

/**
 * フラット 1 列ナビ (2026-08-14 田平氏指示 — dropdown 廃止・左揃え)。
 * ヘッダ 1 段目・モバイルパネル・フッタが同一順で共有する:
 * トップ → Intelligence Terminal → 速報 → Daily Intel → Signal → Deep Dive → 動画 →
 * 特集 → 朝の12指標 → 週末の12指標 → Event Risk Radar → Weekly Brief →
 * 次の時代の地図 (published 時は同じ位置に 未来アトラス) → 金融再起動の現在地 →
 * 節目シグナル → About
 * 動画 (YouTube @LiveMakersCom の受け皿 /videos): 2026-11-14 田平氏指示で Deep Dive と
 * 朝の12指標の間へ (旧 2026-10-31: 節目シグナルと About の間)
 */
export function buildFlatNav(surfacePublished: boolean): NavItem[] {
  const { articlesGroup } = buildNavModel(surfacePublished);
  const articles = surfacePublished
    ? articlesGroup.flatMap((item) =>
        item.key === "weeklyBrief"
          ? [item, { key: "futureAtlas", href: "/future-atlas" }]
          : [item],
      )
    : articlesGroup;
  const withVideos = articles.flatMap((item) =>
    item.key === "deepDive"
      ? [
          item,
          { key: "videos", href: "/videos" },
          // 2026-12-01 田平氏 GO: 特集の一覧 (/features) を動画の後ろへ 1 項目だけ
          // (特集ごとには足さない・core specs/2026-12-01-lvm-feature-index-2027-prophecy-design.md)
          { key: "features", href: "/features" },
        ]
      : [item],
  );
  return [
    { key: "overview", href: "/" },
    { key: "sessionTerminal", href: "/sessions/archive" },
    ...withVideos,
    { key: "about", href: "/about" },
  ];
}
