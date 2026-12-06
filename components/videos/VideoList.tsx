import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { FamilyBadge } from "@/components/articles/FamilyBadge";
import { FAMILY_COLORS } from "@/components/home/ArticleRow";
import { TagLabel } from "@/components/ui/TagLabel";
import { VideoSeriesTag } from "@/components/videos/VideoSeriesTag";
import { X_HANDLE, YOUTUBE_CHANNEL_URL } from "@/lib/site";
import { formatDurationJa, type Video } from "@/lib/videos";

/**
 * 動画の一覧 (YouTube チャンネル @LiveMakersCom)。新しい回が先。
 * カードは記事 (/videos/<slug>) へ飛ぶ。投稿前の回は「近日公開」を付ける。
 * 2026-10-31 田平氏 GO: シリーズ一覧と同じく右に「最新の記事」のレールを置く
 * (page 側の LatestArticlesRailLayout)。本体は左カラムの main。
 */
export function VideoList({
  videos,
  heading,
  intro,
  earlierVideos = [],
}: {
  videos: Video[];
  /** シリーズの一覧で、見出しと説明を差し替える (無ければ動画の一覧の文言) */
  heading?: string;
  intro?: string;
  /**
   * シリーズの一覧の下に添える「シリーズを始める前の、同じテーマの回」(2026-12-06 田平氏「(a)」)。
   * 空なら節を出さない
   */
  earlierVideos?: Video[];
}) {
  const t = useTranslations("videos");

  return (
    <main className="min-w-0">
      <h1 className="mb-6 text-3xl font-bold text-text-primary">{heading ?? t("title")}</h1>
      <p className="mb-4 max-w-3xl text-sm leading-relaxed text-text-secondary">{intro ?? t("intro")}</p>
      <p className="mb-12 text-sm">
        <a
          href={YOUTUBE_CHANNEL_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-pillar-overview hover:underline"
        >
          {t("channelLink", { handle: X_HANDLE })}
        </a>
      </p>

      {videos.length === 0 ? (
        <p className="text-sm text-text-tertiary">{t("empty")}</p>
      ) : (
        <VideoCardGrid videos={videos} />
      )}

      {earlierVideos.length > 0 ? (
        <section data-video-earlier className="mt-16 border-t border-border-primary pt-10">
          <h2 className="mb-3 text-xl font-bold text-text-primary">{t("earlierHeading")}</h2>
          <p className="mb-8 max-w-3xl text-sm leading-relaxed text-text-secondary">{t("earlierIntro")}</p>
          <VideoCardGrid videos={earlierVideos} titleLevel="h3" />
        </section>
      ) : null}
    </main>
  );
}

function VideoCardGrid({ videos, titleLevel = "h2" }: { videos: Video[]; titleLevel?: "h2" | "h3" }) {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      {videos.map((video) => (
        <VideoCard key={video.slug} video={video} titleLevel={titleLevel} />
      ))}
    </div>
  );
}

function VideoCard({ video, titleLevel }: { video: Video; titleLevel: "h2" | "h3" }) {
  const t = useTranslations("videos");
  const tArticles = useTranslations("articles");
  const Title = titleLevel;
  return (
    <div
      data-video-card={video.slug}
      className="flex flex-col overflow-hidden border border-border-primary bg-bg-secondary transition-colors hover:border-border-hover"
    >
      {/* アイキャッチ → 札の行 → 題・要約。札はシリーズの一覧へのリンクなので、
          記事へのリンクの外に置く (a を入れ子にしない・2026-12-05)。アイキャッチの
          リンクは題のリンクと同じ行き先なので、キーボードと読み上げから外す */}
      {video.eyecatch ? (
        <Link href={video.href} tabIndex={-1} aria-hidden="true" className="block aspect-[16/9] overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={video.eyecatch.src}
            alt={video.eyecatch.alt}
            width={video.eyecatch.width}
            height={video.eyecatch.height}
            className="h-full w-full object-cover"
          />
        </Link>
      ) : null}
      <div className="flex flex-wrap items-center gap-2 px-6 pt-6">
        <TagLabel>{t("episodeLabel", { number: String(video.episodeNumber) })}</TagLabel>
        {video.series ? <VideoSeriesTag series={video.series} /> : null}
        {video.youtubeVideoId ? null : <TagLabel>{t("comingSoon")}</TagLabel>}
      </div>
      <Link href={video.href} data-video-card-link className="group block">
        <div className="px-6 pb-6 pt-4">
          <Title className="mb-2 text-lg font-bold leading-snug text-text-primary group-hover:text-pillar-overview">
            {video.titleJa}
          </Title>
          {video.subtitleJa ? (
            <p className="mb-3 text-sm leading-snug text-text-secondary">{video.subtitleJa}</p>
          ) : null}
          <p className="mb-4 line-clamp-3 text-sm text-text-secondary">{video.excerptJa}</p>
          <div className="flex items-center justify-between text-[10px] tracking-label text-text-tertiary">
            <span>{formatDurationJa(video.durationSeconds)}</span>
            <span>{t("chapterCount", { count: String(video.chapters.length) })}</span>
          </div>
        </div>
      </Link>
      {/* 関連記事はカードの記事リンクの外 (a の入れ子を避ける) */}
      {video.relatedArticles.length > 0 ? (
        <div className="border-t border-border-primary px-6 py-4" data-video-related>
          <p className="mb-2 text-[10px] tracking-label text-text-tertiary">{t("relatedHeading")}</p>
          <ul className="space-y-1.5 text-xs leading-snug">
            {video.relatedArticles.map((article) => (
              <li key={article.href}>
                <Link href={article.href} className="text-text-secondary hover:text-pillar-overview hover:underline">
                  {/* 種類のバッジはリンクの中の span (href を渡さない = a を入れ子にしない) */}
                  {article.family ? (
                    <FamilyBadge
                      family={article.family}
                      label={tArticles(`family.${article.family}`)}
                      className="mr-1.5 font-mono text-[9px] font-bold tracking-label"
                      style={{ color: FAMILY_COLORS[article.family] }}
                    />
                  ) : null}
                  {article.titleJa}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
