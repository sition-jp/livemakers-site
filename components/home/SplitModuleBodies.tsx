import type { HomeCompositionProps } from "./HomeComposition";
import { DeepDiveShelf } from "./DeepDiveShelf";
import { IndicatorTileCard } from "./IndicatorTileCard";
import { LaneValuesCard } from "./LaneValuesCard";
import { TopMoversCard } from "./TopMoversCard";
import { UsHeatmapCard } from "./UsHeatmapCard";

/**
 * PC 用とスマホ用で同じ中身を描く部品 (2026-12-18 田平氏 GO・SPLIT_MODULES)。
 * 置き場所 (どの列のどこか) だけを分け、中身はここ 1 か所で作るので、
 * カードの中身を直せば両方の幅に同じく効く。置き場所は台帳 (gradient-ledger) が決める。
 */

export type Mkt12TilesModuleProps = Pick<
  HomeCompositionProps,
  "slots" | "snapshot" | "coreCells" | "mkt12Provenance" | "copy"
> &
  Partial<Pick<HomeCompositionProps, "heatmap">>;

/** 12指標のマス + 変動幅上位 + 昨夜の米国市場 (PC = 中央の列 mkt12-tiles・スマホ = 一番下 mkt12-tiles-mobile) */
export function Mkt12TilesModule({
  slots,
  snapshot,
  coreCells,
  mkt12Provenance,
  copy,
  heatmap = null,
}: Mkt12TilesModuleProps) {
  return (
    <div className="space-y-3">
      <IndicatorTileCard
        cells={coreCells}
        dataDate={snapshot.dataDate}
        asOfLabel={snapshot.asOfLabel}
        regimeNoteJa={slots.mkt12.article?.regimeNoteJa}
        provenance={mkt12Provenance}
        copy={copy.mkt12.indicator}
      />
      <TopMoversCard
        cells={coreCells}
        provenance={mkt12Provenance}
        copy={copy.mkt12.movers}
      />
      {/* 2026-11-10: 昨夜の米国市場は 12指標のマスの直後。直後の lane-values に
          主要アルトコイン20 があるので 12指標 → 昨夜の米国市場 → アルト20 の順 */}
      <UsHeatmapCard heatmap={heatmap} copy={copy.usHeatmap} />
    </div>
  );
}

export type LaneValuesModuleProps = Pick<
  HomeCompositionProps,
  "laneCells" | "laneProvenance" | "alt20" | "copy"
>;

/** レーン補完値 + 主要アルトコイン20 (PC = 中央の列 lane-values・スマホ = 一番下 lane-values-mobile) */
export function LaneValuesModule({
  laneCells,
  laneProvenance,
  alt20,
  copy,
}: LaneValuesModuleProps) {
  return (
    <LaneValuesCard
      laneCells={laneCells}
      laneProvenance={laneProvenance}
      alt20={alt20}
      copy={{
        title: copy.gradient.laneValuesTitle,
        laneLabels: copy.lanes.titles,
        provenance: copy.provenance,
        alt20: copy.lanes.alt20,
      }}
    />
  );
}

/** Deep Dive の棚 (PC = 右の列 deep-dive・スマホ = 12指標の小カードの直下 deep-dive-mobile) */
export function DeepDiveModule({
  slots,
  copy,
}: Pick<HomeCompositionProps, "slots" | "copy">) {
  return (
    <DeepDiveShelf
      articles={slots.deepDives}
      copy={{
        title: copy.gradient.deepDiveTitle,
        familyLabels: copy.familyLabels,
        seriesLink: copy.gradient.deepDiveSeriesLink,
      }}
    />
  );
}
