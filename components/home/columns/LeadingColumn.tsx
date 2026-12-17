import type { ReactNode } from "react";

import {
  REGION_MODULES,
  moduleClassName,
  type GradientRegion,
} from "@/lib/home/gradient-ledger";
import { getSessionBySlug } from "@/lib/sessions/session-registry";
import type { HomeCompositionProps } from "../HomeComposition";
import { EventRiskModule } from "../EventRiskModule";
import { FlashListCard } from "../FlashListCard";
import { HeadlineList } from "../HeadlineList";
import { ForecastRowsTable } from "../ForecastRowsTable";
import { IndexEntryCard } from "../IndexEntryCard";
import { MobileLeadCard, MobileMkt12Card } from "../MobileMorningCards";
import { SessionFocusChart } from "../SessionFocusChart";
import { SessionNowCard } from "../SessionNowCard";
import { SessionScheduleCard } from "../SessionScheduleCard";
import { DeepDiveModule } from "../SplitModuleBodies";
import { VideoRailCard } from "@/components/videos/VideoRailCard";

const REGION = "leading" satisfies GradientRegion;

/**
 * 左カラム = 先行 (G44 D5 / 2026-08-14 Phase 3 改訂)。モジュール順は勾配台帳
 * REGION_MODULES.leading。session-now・schedule はスマホも同じ部品 (2026-10-26)。
 * lead-card-mobile / mkt12-card-mobile = スマホ専用の Daily Intel・12指標カード
 * (focus 直下・PC は中央列の 2 欄)。
 * event-risk = 最新 event-risk-radar 記事 1 本 (focus 直下・desktop 専用 — mobile は
 * 右列の event-risk-mobile)・flash-list = 当日+前日の速報記事 (event-risk 直下) を描画する。
 * 2026-08-23 田平氏 GO: flash-promotion (昇格ペア) は撤去 — 公開以来一度も
 * ペアが成立しなかった空カード (spec 2026-08-23-terminal-switching-ux-design §D)。
 * 2026-10-09 田平氏 GO (案 A): 観測リスト (radar-observations) を速報リストへ置き換え。
 * 2026-10-09 田平氏 GO: focus を schedule 直下へ (順序の正本は台帳)。
 * session-now は live → live card / recentClosed → closed card / なし → fallback。
 * 2026-12-18 田平氏 GO: deep-dive-mobile / video-mobile = スマホ専用の Deep Dive と最新の動画
 * (12指標の小カードの直下・PC は右の列の deep-dive / video)。
 */
export type LeadingColumnProps = Pick<
  HomeCompositionProps,
  | "live"
  | "schedule"
  | "slots"
  | "focusSeries"
  | "focusSessionSlug"
  | "sessionProvenance"
  | "copy"
  | "showSessionEditorial"
> &
  Partial<
    Pick<
      HomeCompositionProps,
      "recentClosed" | "recentClosedProvenance" | "locale" | "videoCard"
    >
  >;

// 2026-10-26 田平氏 GO: session-now・schedule はスマホも PC と同じ部品で出す。
// Daily Intel・12指標・Deep Dive・動画のカードはスマホ専用、event-risk は PC 専用
// (スマホは右列の event-risk-mobile)。この出し分けは台帳の SPLIT_MODULES が決める
// (moduleClassName)。ここには列だけの出し分けを書く。
const MODULE_CLASSNAMES: Readonly<Record<string, string>> = {
  focus: "hidden md:block",
  // 中身はブラウザで読む。1 本も無い日は余白ごと消す
  headlines: "empty:hidden",
};

export function LeadingColumn({
  live,
  schedule,
  slots,
  focusSeries,
  focusSessionSlug,
  sessionProvenance,
  recentClosed = null,
  recentClosedProvenance = null,
  copy,
  showSessionEditorial = true,
  locale = "ja",
  videoCard = null,
}: LeadingColumnProps) {
  const sessionName = focusSessionSlug
    ? getSessionBySlug(focusSessionSlug).nameEn
    : copy.noLiveSession;

  const renderModule = (module: string): ReactNode => {
    switch (module) {
      case "session-now":
        return live && sessionProvenance ? (
          <SessionNowCard
            record={live}
            provenance={sessionProvenance}
            copy={copy.sessionNow}
            showEditorial={showSessionEditorial}
          />
        ) : recentClosed && recentClosedProvenance ? (
          <SessionNowCard
            record={recentClosed}
            provenance={recentClosedProvenance}
            copy={copy.sessionNow}
            showEditorial={showSessionEditorial}
            variant="closed"
          />
        ) : (
          <section className="rounded-lg border border-border-primary bg-bg-secondary p-4 text-sm text-text-tertiary">
            <p>{copy.noLiveSession}</p>
            <p className="mt-1 font-mono text-[11px]">
              {copy.sessionNow.nextUpdateLine}
            </p>
          </section>
        );
      case "schedule":
        // 2026-10-26 田平氏 GO: スマホも PC と同じ全行 (旧 compact は 1 行で
        // 情報が少なく、セッション名も読めなかった)
        return <SessionScheduleCard schedule={schedule} copy={copy.schedule} />;
      case "lead-card-mobile":
        return <MobileLeadCard lead={slots.lead} copy={copy} />;
      case "mkt12-card-mobile":
        return <MobileMkt12Card mkt12={slots.mkt12} copy={copy} />;
      case "deep-dive-mobile":
        // 2026-12-18 田平氏 GO: PC の右の列と同じ棚。写しなので棚ごと索引扱い (gate 6)
        return (
          <div data-index-nav>
            <DeepDiveModule slots={slots} copy={copy} />
          </div>
        );
      case "video-mobile":
        // 2026-12-18 田平氏 GO: PC の右の列と同じ窓 (窓自身が data-index-nav を持つ)
        return videoCard ? <VideoRailCard {...videoCard} placement="latest" /> : null;
      case "focus":
        return (
          <SessionFocusChart
            sessionName={sessionName}
            series={focusSeries}
            unavailableLabel={copy.unavailable}
            copy={copy.focus}
          />
        );
      case "event-risk":
        return (
          <EventRiskModule
            article={slots.eventRiskLatest}
            familyLabels={copy.familyLabels}
          />
        );
      case "flash-list":
        return (
          <FlashListCard
            articles={slots.flashRecent}
            copy={copy.flashList}
            locale={locale}
          />
        );
      case "headlines":
        // 見出しは日本語だけなので、英語のトップには出さない
        return locale === "en" ? null : <HeadlineList copy={copy.headlines} limit={10} />;
      case "cycle-forecast":
        // 2026-11-23 田平氏 GO (案 A): 最新号と天気の 1 行 (号に 1 行が無ければ題とリンクだけ・
        // 前の号の 1 行は付けない)。号が無い日は下の map で hidden にする
        return slots.cycleForecastLatest ? (
          <IndexEntryCard
            heading={copy.familyLabels["cycle-forecast"]}
            entryHref="/articles/series/cycle-forecast"
            entryLabel={copy.gradient.viewAll}
            latest={slots.cycleForecastLatest}
            copy={{ familyLabels: copy.familyLabels }}
            stageLine={slots.cycleForecastLatest.forecastNoteJa ?? null}
            lineKind="forecast-note"
            footer={
              // 指標の表 (2026-11-23 田平氏承認)。号に表が無ければ出さない (前の号の表は付けない)
              slots.cycleForecastLatest.forecastRowsJa ? (
                <ForecastRowsTable rows={slots.cycleForecastLatest.forecastRowsJa} />
              ) : null
            }
          />
        ) : null;
      default:
        return null;
    }
  };

  return (
    // 2026-11-23: space-y-6 → flex + gap-6。末尾のサイクル予報が号の無い日に hidden になると、
    // space-y は :not(:last-child) で速報の一覧の下に余白を残す。gap は display:none の子を飛ばす
    <section data-ledger-group={REGION} className="flex min-w-0 flex-col gap-6">
      <h2 className="text-xs font-bold uppercase tracking-label text-text-tertiary">
        {copy.intelligenceTerminal}
      </h2>
      {REGION_MODULES[REGION].map((module) =>
        // 号の無いサイクル予報・上がった動画の無い動画の窓は枠ごと隠す (列は gap なので余白も残らない)
        (module === "cycle-forecast" && !slots.cycleForecastLatest) ||
        (module === "video-mobile" && !videoCard) ? (
          <div key={module} data-column-module={module} hidden aria-hidden="true" />
        ) : (
          <div
            key={module}
            data-column-module={module}
            className={moduleClassName(module, MODULE_CLASSNAMES)}
          >
            {renderModule(module)}
          </div>
        ),
      )}
    </section>
  );
}
