/**
 * 動画のシリーズ (2026-12-05 田平氏「B で進めて」・設計 docs/superpowers/specs/2026-12-05-video-series-tag-design.md)。
 *
 * シリーズの名前と説明はここ 1 か所に置く。video.json は `series: { id, number }`
 * だけを持つ (回ごとに名前がずれないように)。ふつうの回はシリーズなし。
 * fs を読まないので、ブラウザで描く部品からも使える。
 */

export const VIDEO_SERIES_IDS = ["future-surprises", "ai-robot-2050", "financial-reboot"] as const;

export type VideoSeriesId = (typeof VIDEO_SERIES_IDS)[number];

export const VIDEO_SERIES: Record<VideoSeriesId, { nameJa: string; descriptionJa: string }> = {
  "future-surprises": {
    nameJa: "未来の驚き",
    descriptionJa:
      "まだ来ていない未来を、一つの「もしも」から確かめるシリーズ。量子コンピューターがビットコインの鍵を解けたら、のような問いを、論文と、各社や国の機関の公式の発表で一歩ずつ確かめる。",
  },
  "ai-robot-2050": {
    nameJa: "AI とロボットの 2050 年",
    descriptionJa:
      "AI とロボットが 2050 年までに、私たちの仕事とお金と暮らしをどう変えるかを、年ごとに読む特集。読みは何年に何が起きるかを言い切り、外れる条件を添える。",
  },
  "financial-reboot": {
    nameJa: "金融再起動 × 世界の転換",
    descriptionJa:
      "金融の仕組みが作り替わっていく転換を、その週のニュースから読むシリーズ。何が起きたか、なぜ起きたか、次に何を見るかを、一次の資料で確かめる。",
  },
};

export interface VideoSeriesRef {
  id: VideoSeriesId;
  number: number;
}

/** 札の文字: "未来の驚き #1" */
export function videoSeriesLabel(series: VideoSeriesRef): string {
  return `${VIDEO_SERIES[series.id].nameJa} #${series.number}`;
}

export function videoSeriesHref(id: VideoSeriesId): string {
  return `/videos/series/${id}`;
}

export function isVideoSeriesId(value: string): value is VideoSeriesId {
  return (VIDEO_SERIES_IDS as readonly string[]).includes(value);
}
