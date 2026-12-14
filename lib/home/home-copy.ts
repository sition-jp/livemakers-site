import jaMessages from "@/messages/ja.json";

import type { ArticleFamily } from "@/lib/articles/article-model";
import type { IndicatorTileCopy } from "@/components/home/IndicatorTileCard";
import type { LeadArticleLabels } from "@/components/home/LeadArticleCard";
import type { FlashListCopy } from "@/components/home/FlashListCard";
import type { HeadlineListCopy } from "@/components/home/HeadlineList";
import type { SessionFocusCopy } from "@/components/home/SessionFocusChart";
import type { SessionNowCopy } from "@/components/home/SessionNowCard";
import type { SessionScheduleCopy } from "@/components/home/SessionScheduleCard";
import type { TopMoversCopy } from "@/components/home/TopMoversCard";
import type { Alt20GridCopy } from "@/components/home/Alt20Grid";
import type { UsHeatmapCardCopy } from "@/components/home/UsHeatmapCard";
import type { ProvenanceLabels } from "@/components/home/WindowProvenanceRow";
import type { LaneId } from "./instruments";

export interface HomeCopyContext {
  sessionName: string;
  nextSessionName: string;
  nextSessionTime: string;
  remainingSessions: number;
  /** 2026-08-23 GO B-1: Signal ヘッダ鮮度 (slots.signalTimelineSummary 由来) */
  signalTodayCount: number;
  signalLatestAt: string | null;
}

type Translator = (
  key: string,
  values?: Record<string, string | number>,
) => string;

export interface HomeCopy {
  provenance: ProvenanceLabels;
  globalProvenanceNote: string;
  unavailable: string;
  noLiveSession: string;
  intelligenceTerminal: string;
  // 記事 family → 読者向けラベル (family.* キー由来・locale 依存)。勾配カラムの共通記事
  // 行部品 (ArticleRow / ArticleCardSmall) が使う恒久的な family ラベル源 (G44 D5/D7)。
  familyLabels: Record<ArticleFamily, string>;
  masthead: {
    title: string;
    subtitle: string;
  };
  hero: {
    sessionLabel: string;
    /** 2026-08-23 (spec §A): live 無し・直前 closed あり のラベル/末尾 */
    closedSessionLabel: string;
    closedSuffix: string;
    /** 2026-08-23 digest-only: 時刻の後ろに付ける「読み解きのみ」 */
    digestOnlyLabel: string;
    sessionFallback: string;
    leadFamily: string;
    leadPending: string;
  };
  gradient: {
    signalTitle: string;
    laneValuesTitle: string;
    deepDiveTitle: string;
    latestTitle: string;
    viewAll: string;
    dailyIntelSeriesLink: string;
    signalSeriesLink: string;
    signalViewAll: string;
    deepDiveSeriesLink: string;
    fundingTitle: string;
    fundingViewAll: string;
    atlasHeadingUnpublished: string;
    atlasHeadingPublished: string;
    // 整形済み文字列 (null = そのセグメントを描かない・honest empty)
    signalFreshness: {
      todayCount: string | null;
      latestAt: string | null;
    };
  };
  sessionNow: SessionNowCopy;
  schedule: SessionScheduleCopy;
  focus: SessionFocusCopy;
  lead: LeadArticleLabels;
  mkt12: {
    groupTitle: string;
    groupSubtitle: string;
    sectionTitle: string;
    jointLabel: string;
    articleTitle: string;
    awaiting: string;
    previous: string;
    archiveLink: string;
    // 土曜の weekend variant 用 (2026-08-15 田平氏 GO)
    articleTitleWeekend: string;
    awaitingWeekend: string;
    previousWeekend: string;
    indicator: IndicatorTileCopy;
    movers: TopMoversCopy;
  };
  // 2026-08-23: sectionTitle / jointLabel / promoted (昇格ペア) は撤去 (spec §D)
  // 2026-10-09 田平氏 GO (案 A): radar.observations (観測カード) → flashList
  flashList: FlashListCopy;
  headlines: HeadlineListCopy;
  lanes: {
    titles: Record<LaneId, string>;
    subtitle: string;
    alt20: Alt20GridCopy;
  };
  usHeatmap: UsHeatmapCardCopy;
}

export function buildHomeCopy(
  translate: Translator,
  context: HomeCopyContext,
): HomeCopy {
  const provenance = {
    review: translate("provenance.review"),
    source: translate("provenance.source"),
    asOf: translate("provenance.asOf"),
    packet: translate("provenance.packet"),
  };
  const familyLabels = Object.fromEntries(
    [
      "daily-intel",
      "signal",
      "deep-dive",
      "future-map",
      "mkt12-morning",
      "mkt12-weekend",
      "event-risk-radar",
      "weekly-brief",
      "session",
      "landmark",
      "restart-map",
      "cycle-forecast",
    ].map((family) => [family, translate(`family.${family}`)]),
  ) as Record<ArticleFamily, string>;

  return {
    provenance,
    globalProvenanceNote: translate("provenance.note"),
    unavailable: translate("general.unavailable"),
    noLiveSession: translate("general.noLiveSession"),
    intelligenceTerminal: translate("general.intelligenceTerminal"),
    familyLabels,
    masthead: {
      title: translate("masthead.title"),
      subtitle: translate("masthead.subtitle"),
    },
    hero: {
      sessionLabel: translate("hero.sessionLabel"),
      closedSessionLabel: translate("hero.closedSessionLabel"),
      closedSuffix: translate("hero.closedSuffix"),
      digestOnlyLabel: translate("hero.digestOnlyLabel"),
      sessionFallback: translate("general.noLiveSession"),
      leadFamily: familyLabels["daily-intel"],
      leadPending: translate("hero.leadPending"),
    },
    gradient: {
      signalTitle: translate("gradient.signalTitle"),
      laneValuesTitle: translate("gradient.laneValuesTitle"),
      deepDiveTitle: translate("gradient.deepDiveTitle"),
      latestTitle: translate("gradient.latestTitle"),
      dailyIntelSeriesLink: translate("gradient.dailyIntelSeriesLink"),
      signalSeriesLink: translate("gradient.signalSeriesLink"),
      signalViewAll: translate("gradient.signalViewAll"),
      deepDiveSeriesLink: translate("gradient.deepDiveSeriesLink"),
      fundingTitle: translate("gradient.fundingTitle"),
      fundingViewAll: translate("gradient.fundingViewAll"),
      viewAll: translate("gradient.viewAll"),
      atlasHeadingUnpublished: translate("gradient.atlasHeadingUnpublished"),
      atlasHeadingPublished: translate("gradient.atlasHeadingPublished"),
      signalFreshness: {
        todayCount:
          context.signalTodayCount > 0
            ? translate("gradient.signalTodayCount", {
                count: context.signalTodayCount,
              })
            : null,
        latestAt: context.signalLatestAt
          ? translate("gradient.signalLatestAt", { time: context.signalLatestAt })
          : null,
      },
    },
    sessionNow: {
      sessionBadgeSuffix: translate("sessionNow.sessionBadgeSuffix"),
      closedBadgeSuffix: translate("sessionNow.closedBadgeSuffix"),
      digestOnlyLabel: translate("sessionNow.digestOnlyLabel"),
      digestFreshnessPrefix: translate("sessionNow.digestFreshnessPrefix"),
      noSnapshotNote: translate("sessionNow.noSnapshotNote"),
      freshnessPrefix: translate("sessionNow.freshnessPrefix"),
      nextUpdateLine: translate("sessionNow.nextUpdateLine", {
        name: context.nextSessionName,
        time: context.nextSessionTime,
      }),
      readFull: translate("sessionNow.readFull"),
      editorialPrefix: translate("sessionNow.editorialPrefix"),
      editorialSuffix: translate("sessionNow.editorialSuffix"),
      provenance,
    },
    schedule: {
      title: translate("schedule.title"),
      // {date} は行ごとに SessionScheduleCard が埋める (placeholder を素通しする)
      previous: translate("schedule.previous", { date: "{date}" }),
      live: translate("schedule.live"),
      archive: translate("schedule.archive"),
      compactBadge: translate("schedule.compactBadge", {
        count: context.remainingSessions,
      }),
      compactPrevious: translate("schedule.compactPrevious"),
      focusPrefix: translate("schedule.focusPrefix"),
    },
    focus: {
      title: translate("focus.title"),
      snapshotBadge: translate("focus.snapshotBadge"),
      basePrefix: translate("focus.basePrefix"),
      description: translate("focus.description", {
        session: context.sessionName,
      }),
      provenance,
    },
    lead: {
      pending: translate("lead.pending"),
      pendingNote: translate("lead.pendingNote"),
      previous: translate("lead.previous"),
      family: familyLabels["daily-intel"],
    },
    mkt12: {
      groupTitle: translate("mkt12.groupTitle"),
      groupSubtitle: translate("mkt12.groupSubtitle"),
      sectionTitle: translate("mkt12.sectionTitle"),
      jointLabel: translate("mkt12.jointLabel"),
      articleTitle: translate("mkt12.articleTitle"),
      awaiting: translate("mkt12.awaiting"),
      previous: translate("mkt12.previous"),
      archiveLink: translate("mkt12.archiveLink"),
      articleTitleWeekend: translate("mkt12.articleTitleWeekend"),
      awaitingWeekend: translate("mkt12.awaitingWeekend"),
      previousWeekend: translate("mkt12.previousWeekend"),
      indicator: {
        title: translate("mkt12.indicator.title"),
        dataDatePrefix: translate("mkt12.indicator.dataDatePrefix"),
        snapshotBadge: translate("mkt12.indicator.snapshotBadge"),
        scrollHint: translate("mkt12.indicator.scrollHint"),
        regimeLabel: translate("mkt12.indicator.regimeLabel"),
        provenance,
      },
      movers: {
        title: translate("mkt12.movers.title"),
        subtitle: translate("mkt12.movers.subtitle"),
        provenance,
      },
    },
    flashList: {
      title: translate("flashList.title"),
      empty: translate("flashList.empty"),
      seriesLink: translate("flashList.seriesLink"),
    },
    headlines: {
      title: translate("headlines.title"),
      subtitle: translate("headlines.subtitle"),
      all: translate("headlines.all"),
      empty: translate("headlines.empty"),
    },
    lanes: {
      titles: {
        macro: translate("lanes.macro"),
        crypto: translate("lanes.crypto"),
        rwa: translate("lanes.rwa"),
      },
      subtitle: translate("lanes.subtitle"),
      alt20: {
        summary: (s) =>
          translate("alt20.summary", {
            count: s.count,
            up: s.up,
            down: s.down,
            median: s.medianChangeLabel,
          }),
        unavailable: translate("alt20.unavailable"),
      },
    },
    usHeatmap: {
      title: translate("usHeatmap.title"),
      tooltip: (symbol, changeLabel) =>
        translate("usHeatmap.tooltip", { symbol, change: changeLabel }),
      themesTitle: translate("usHeatmap.themesTitle"),
      themeTooltip: (name, changeLabel, members) =>
        translate("usHeatmap.themeTooltip", {
          name,
          change: changeLabel,
          members: members.join("・"),
          count: members.length,
        }),
    },
  };
}

function testTranslator(
  key: string,
  values: Record<string, string | number> = {},
): string {
  const value = key
    .split(".")
    .reduce<unknown>(
      (current, segment) =>
        typeof current === "object" && current !== null
          ? (current as Record<string, unknown>)[segment]
          : undefined,
      jaMessages.home,
    );
  if (typeof value !== "string") {
    throw new Error(`missing home test copy: ${key}`);
  }
  return Object.entries(values).reduce(
    (text, [name, replacement]) =>
      text.replaceAll(`{${name}}`, String(replacement)),
    value,
  );
}

export function buildTestHomeCopy(
  overrides: Partial<HomeCopyContext> = {},
): HomeCopy {
  return buildHomeCopy(testTranslator, {
    sessionName: "Asia Open Terminal",
    nextSessionName: "Europe Bridge Terminal",
    nextSessionTime: "12:03",
    remainingSessions: 3,
    // fixture 2026-07-10 の Signal 2 本 (cbdc 08:30 / stablecoin 06:10) に一致
    signalTodayCount: 2,
    signalLatestAt: "07-10 08:30",
    ...overrides,
  });
}
