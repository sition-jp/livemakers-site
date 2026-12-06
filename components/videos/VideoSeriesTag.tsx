import { Link } from "@/i18n/navigation";
import { videoSeriesHref, videoSeriesLabel, type VideoSeriesRef } from "@/lib/video-series";

/**
 * シリーズの札 (「未来の謎解き #1」)。押すとそのシリーズの回の一覧へ
 * (2026-12-05 田平氏「B で進めて」)。見た目は TagLabel と同じ枠で、色だけ強める。
 */
export function VideoSeriesTag({ series }: { series: VideoSeriesRef }) {
  return (
    <Link
      href={videoSeriesHref(series.id)}
      data-video-series-tag={series.id}
      className="inline-block border border-pillar-overview px-3 py-1 text-[10px] tracking-label text-pillar-overview hover:bg-pillar-overview hover:text-bg-primary"
    >
      {videoSeriesLabel(series)}
    </Link>
  );
}
