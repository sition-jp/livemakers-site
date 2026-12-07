import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LatestArticlesRailLayout } from "@/components/articles/LatestArticlesRailLayout";
import { VideoList } from "@/components/videos/VideoList";
import { loadLatestArticlesRail } from "@/lib/articles/latest-articles-rail";
import { localeAlternates } from "@/lib/seo/locale-alternates";
import { videoSeriesParams } from "@/lib/static-params";
import { isVideoSeriesId, VIDEO_SERIES, videoSeriesHref } from "@/lib/video-series";
import { getEarlierVideosForSeries, getVideosInSeries } from "@/lib/videos";

// シリーズの回の一覧 (2026-12-05 田平氏「B で進めて」)。動画の一覧と同じ間隔・同じ右レール。
// 回が 1 本以上あるシリーズだけをビルド時に作り、知らない id は 404 (ISR cost doctrine)。
// 下に「シリーズを始める前の、同じテーマの回」を添える (2026-12-06 田平氏「(a)」)。
export const dynamicParams = false;
export const revalidate = 21600;

export function generateStaticParams() {
  return videoSeriesParams();
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; series: string }>;
}): Promise<Metadata> {
  const { locale, series } = await params;
  if (!isVideoSeriesId(series)) return {};
  const t = await getTranslations({ locale, namespace: "videos" });
  return {
    title: `${VIDEO_SERIES[series].nameJa}｜${t("title")}`,
    description: VIDEO_SERIES[series].descriptionJa,
    alternates: localeAlternates(locale, videoSeriesHref(series)),
  };
}

export default async function VideoSeriesPage({
  params,
}: {
  params: Promise<{ locale: string; series: string }>;
}) {
  const { locale, series } = await params;
  setRequestLocale(locale);
  if (!isVideoSeriesId(series)) notFound();
  const videos = getVideosInSeries(series);
  if (videos.length === 0) notFound();
  const rail = await loadLatestArticlesRail({ locale, showVideo: false });
  return (
    <LatestArticlesRailLayout rail={rail}>
      <VideoList
        videos={videos}
        heading={VIDEO_SERIES[series].nameJa}
        intro={VIDEO_SERIES[series].descriptionJa}
        earlierVideos={getEarlierVideosForSeries(series)}
      />
    </LatestArticlesRailLayout>
  );
}
