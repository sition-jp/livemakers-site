import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { LatestArticlesRailLayout } from "@/components/articles/LatestArticlesRailLayout";
import { FeatureArt, FeatureBadge } from "@/components/features/FeatureCards";
import { QuantumStatusTable } from "@/components/features/QuantumStatusTable";
import { VideoRailCard } from "@/components/videos/VideoRailCard";
import { Link } from "@/i18n/navigation";
import { loadPublicArticleInflowCatalog } from "@/lib/articles/article-inflow-feed";
import { loadLatestArticlesRail } from "@/lib/articles/latest-articles-rail";
import {
  FEATURES,
  buildFeatureIndex,
  featureHref,
  formatMonthDayJa,
  getFeature,
  FEATURE_PAGE_RELATED_LIMIT,
  jstDate,
  stripTypeLabel,
} from "@/lib/features/features";
import { listLogoKeys } from "@/lib/features/feature-logos";
import { loadQuantumStatus } from "@/lib/features/quantum-status";
import { localeAlternates } from "@/lib/seo/locale-alternates";
import { SITE_NAME, X_SITE_HANDLE } from "@/lib/site";
import { getPostedVideoCards } from "@/lib/videos";

// 特集のページ (2026-12-01 田平氏 GO・core specs/2026-12-01-lvm-feature-index-2027-prophecy-design.md)。
// 回は記事のカタログから題の照合で拾う。1 時間ごとの cron で作り直し (lib/revalidate.ts の
// ARTICLE_HOURLY_ROUTES・2026-12-16 に公開の合図から移した)、時間での作り直しは保険 (6 時間)
export const revalidate = 21600;
export const dynamicParams = false;

export function generateStaticParams() {
  return FEATURES.map((feature) => ({ feature: feature.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; feature: string }>;
}): Promise<Metadata> {
  const { locale, feature: slug } = await params;
  const feature = getFeature(slug);
  if (!feature) notFound();
  const image = feature.ogImage ?? feature.hero;
  return {
    title: feature.titleJa,
    description: feature.leadJa,
    alternates: localeAlternates(locale, featureHref(feature)),
    openGraph: {
      title: feature.titleJa,
      description: feature.leadJa,
      type: "website",
      locale: "ja_JP",
      siteName: SITE_NAME,
      ...(image
        ? { images: [{ url: image.src, width: image.width, height: image.height, alt: image.alt }] }
        : {}),
    },
    twitter: {
      card: "summary_large_image",
      site: X_SITE_HANDLE,
      ...(image ? { images: [image.src] } : {}),
    },
  };
}

export default async function FeaturePage({
  params,
}: {
  params: Promise<{ locale: string; feature: string }>;
}) {
  const { locale, feature: slug } = await params;
  setRequestLocale(locale);
  const feature = getFeature(slug);
  if (!feature) notFound();
  const t = await getTranslations({ locale, namespace: "features" });
  const tVideos = await getTranslations({ locale, namespace: "videos" });

  const catalog = await loadPublicArticleInflowCatalog();
  const index = buildFeatureIndex(feature, catalog.articles);
  // 予定日を過ぎても記事が無い回 (止めた回など) は「準備中」
  const today = jstDate();
  const rail = await loadLatestArticlesRail({
    locale,
    articles: catalog.articles,
    exceptFeatureSlug: feature.slug,
  });
  const videos = getPostedVideoCards().filter((video) =>
    feature.videoSlugs.some((videoSlug) => video.href === `/videos/${videoSlug}`),
  );
  // 動画の節は、動画・動画の注・再生リストのどれかがあるときだけ (量子の特集のように無いときは見出しも出さない)
  const hasVideoSection =
    videos.length > 0 || Boolean(feature.videoNoteJa && videos.length < 2) || Boolean(feature.playlistUrl);
  // 答え合わせの節は特集の定義にあるときだけ (英語のページは英語の文があればそれ)
  const answer = feature.answerSection ?? null;
  // 状況表 (量子耐性化の特集)。ロゴのファイルはサーバー側で数える
  const quantumStatus = feature.statusTable === "quantum" ? loadQuantumStatus() : null;
  const logoKeys = quantumStatus ? listLogoKeys(feature.slug) : new Set<string>();
  // 関連記事は、カタログに載っている href だけを題つきで出す (載っていないものは出さない)
  // (新しい順に並べた先頭の FEATURE_PAGE_RELATED_LIMIT 本まで。全部はチェーンのページが使う)
  const relatedArticles = (feature.relatedArticleHrefs ?? [])
    .flatMap((href) => {
      const article = catalog.articles.find((candidate) => candidate.href === href);
      return article ? [{ href, titleJa: stripTypeLabel(article.titleJa) }] : [];
    })
    .slice(0, FEATURE_PAGE_RELATED_LIMIT);

  return (
    <LatestArticlesRailLayout rail={rail}>
      <article data-feature-page={feature.slug} className="min-w-0">
        <div className="aspect-[16/9] overflow-hidden rounded-lg">
          <FeatureArt hero={feature.hero} titleJa={feature.titleJa} size="lg" eager />
        </div>
        <header className="mt-6">
          <p className="flex items-center gap-2 text-xs text-text-tertiary">
            <FeatureBadge />
            <Link href="/features" className="hover:text-accent">
              {t("listHeading")}
            </Link>
          </p>
          <h1 className="mt-2 text-2xl font-bold text-text-primary md:text-3xl">{feature.titleJa}</h1>
          <p className="mt-3 text-sm leading-relaxed text-text-secondary">{feature.leadJa}</p>
        </header>

        {index.summary ? (
          <section data-feature-summary="" className="mt-8">
            <Link
              href={index.summary.href}
              className="block rounded-lg border border-[#c94a2e] bg-bg-secondary p-4 hover:border-accent"
            >
              <span className="text-[11px] font-bold text-[#c94a2e]">{t("summaryLabel")}</span>
              <span className="mt-1 block text-base font-bold text-text-primary">
                {index.summary.headline}
              </span>
            </Link>
          </section>
        ) : null}

        <section className="mt-8">
          <h2 className="text-sm font-bold text-text-primary">
            {feature.episodesHeadingJa ?? t("episodesHeading")}
          </h2>
          <ol data-feature-episodes="" className="mt-3 divide-y divide-border-primary border-y border-border-primary">
            {index.episodes.map((row) => (
              <li
                key={row.n}
                data-feature-episode={row.n}
                data-state={row.article ? "published" : "upcoming"}
                className="flex items-baseline gap-3 py-3"
              >
                <span className="w-10 shrink-0 font-mono text-sm font-bold text-[#c94a2e]">#{row.n}</span>
                {row.article ? (
                  <Link href={row.article.href} className="group min-w-0 flex-1">
                    <span className="block text-sm font-bold leading-snug text-text-primary group-hover:text-accent">
                      {row.article.headline}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-text-tertiary">
                      {formatMonthDayJa(row.article.publishedAtJst.slice(0, 10))} ・ {t("readArticle")} ▶
                    </span>
                  </Link>
                ) : (
                  <span className="min-w-0 flex-1 text-sm text-text-tertiary">
                    {row.plannedDateJst && row.plannedDateJst >= today
                      ? t("upcoming", { date: formatMonthDayJa(row.plannedDateJst) })
                      : t("pending")}
                  </span>
                )}
              </li>
            ))}
          </ol>
          {index.episodes.length === 0 ? (
            // 予定日の無い特集で、まだ 1 回も公開していないとき
            <p data-feature-episodes-empty="" className="mt-3 text-sm text-text-tertiary">
              {t("pending")}
            </p>
          ) : null}
        </section>

        {quantumStatus ? (
          <QuantumStatusTable
            status={quantumStatus}
            featureSlug={feature.slug}
            availableLogoKeys={logoKeys}
            copy={{
              heading: t("statusHeading"),
              scrollHint: t("statusScrollHint"),
              scrollLabel: t("statusScrollLabel"),
              meta: (capDate, updated) => t("statusMeta", { capDate, updated }),
              checkedAt: (date) => t("checkedAt", { date }),
              currency: (symbol) => t("currency", { symbol }),
              chain: t("colChain"),
              columns: {
                signature: t("colSignature"),
                keyExposure: t("colKeyExposure"),
                plan: t("colPlan"),
                targetYear: t("colTargetYear"),
                decider: t("colDecider"),
                latest: t("colLatest"),
              },
            }}
          />
        ) : null}

        {hasVideoSection ? (
          <section className="mt-10">
            <h2 className="text-sm font-bold text-text-primary">{t("videosHeading")}</h2>
            {videos.length > 0 ? (
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                {videos.map((video) => (
                  <VideoRailCard
                    key={video.href}
                    video={video}
                    heading={video.titleJa}
                    watchLabel={tVideos("railWatch")}
                    placement="latest"
                  />
                ))}
              </div>
            ) : null}
            {feature.videoNoteJa && videos.length < 2 ? (
              <p className="mt-3 text-sm text-text-secondary">{feature.videoNoteJa}</p>
            ) : null}
            {feature.playlistUrl ? (
              <p className="mt-3 text-sm">
                <a
                  href={feature.playlistUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-feature-playlist=""
                  className="font-bold text-accent hover:underline"
                >
                  ▶ {t("playlist")}
                </a>
              </p>
            ) : null}
          </section>
        ) : null}

        {answer ? (
          <section data-feature-answer="" className="mt-10">
            <h2 className="text-sm font-bold text-text-primary">
              {locale === "en" ? (answer.headingEn ?? answer.headingJa) : answer.headingJa}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-text-secondary">
              {locale === "en" ? (answer.bodyEn ?? answer.bodyJa) : answer.bodyJa}
            </p>
          </section>
        ) : null}

        {relatedArticles.length > 0 ? (
          <section data-feature-related="" className="mt-10">
            <h2 className="text-sm font-bold text-text-primary">{t("relatedHeading")}</h2>
            <ul className="mt-3 divide-y divide-border-primary border-y border-border-primary">
              {relatedArticles.map((article) => (
                <li key={article.href} className="py-3">
                  <Link href={article.href} className="text-sm font-bold text-text-primary hover:text-accent">
                    {article.titleJa}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <p className="mt-10 border-t border-border-primary pt-4 text-[11px] leading-relaxed text-text-tertiary">
          {feature.noteJa}
        </p>
      </article>
    </LatestArticlesRailLayout>
  );
}
