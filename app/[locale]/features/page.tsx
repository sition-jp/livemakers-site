import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { LatestArticlesRailLayout } from "@/components/articles/LatestArticlesRailLayout";
import { FeatureArt, FeatureBadge } from "@/components/features/FeatureCards";
import { Link } from "@/i18n/navigation";
import { loadPublicArticleInflowCatalog } from "@/lib/articles/article-inflow-feed";
import { loadLatestArticlesRail } from "@/lib/articles/latest-articles-rail";
import { FEATURES, buildFeatureIndex, featureHref } from "@/lib/features/features";
import { featureProgressLabelJa } from "@/lib/features/promo";
import { localeAlternates } from "@/lib/seo/locale-alternates";

// 特集の一覧 (2026-12-01 田平氏 GO・メニュー「特集」の行き先)。記事の公開の合図で作り直し、
// 時間での作り直しは保険 (6 時間)
export const revalidate = 21600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "features" });
  return {
    title: t("title"),
    description: t("intro"),
    alternates: localeAlternates(locale, "/features"),
  };
}

export default async function FeaturesIndexPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "features" });
  const catalog = await loadPublicArticleInflowCatalog();
  const rail = await loadLatestArticlesRail({ locale, articles: catalog.articles });
  const cards = FEATURES.map((feature) => {
    const index = buildFeatureIndex(feature, catalog.articles);
    return {
      feature,
      progress: featureProgressLabelJa({
        slug: feature.slug,
        href: featureHref(feature),
        titleJa: feature.titleJa,
        taglineJa: feature.taglineJa,
        hero: feature.hero,
        thumb: feature.thumb ?? feature.hero,
        totalEpisodes: index.totalEpisodes,
        publishedCount: index.publishedCount,
        latestPublishedN: index.latestPublishedN,
        ...(feature.plannedDates ? {} : { undated: true as const }),
      }),
    };
  });

  return (
    // 一覧そのものに特集のカードを重ねない
    <LatestArticlesRailLayout rail={{ ...rail, feature: null }}>
      <section data-features-index="" className="min-w-0">
        <h1 className="text-2xl font-bold text-text-primary">{t("title")}</h1>
        <p className="mt-2 text-sm text-text-secondary">{t("intro")}</p>
        <ul className="mt-6 grid gap-6 sm:grid-cols-2">
          {cards.map(({ feature, progress }) => (
            <li key={feature.slug} data-feature-card={feature.slug}>
              <Link href={featureHref(feature)} className="group block rounded-lg border border-border-primary bg-bg-secondary p-3 hover:border-[#c94a2e]">
                <div className="aspect-[16/9] overflow-hidden rounded">
                  <FeatureArt hero={feature.hero} titleJa={feature.titleJa} size="md" />
                </div>
                <p className="mt-3 flex items-center gap-2">
                  <FeatureBadge />
                  <span className="text-base font-bold text-text-primary group-hover:text-accent">
                    {feature.titleJa}
                  </span>
                </p>
                <p className="mt-1 text-sm text-text-secondary">{feature.taglineJa}</p>
                <p className="mt-1.5 text-[11px] font-bold text-[#c94a2e]">
                  {progress}
                  <span className="ml-2 font-normal text-text-tertiary">{t("toFeature")} ▶</span>
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </LatestArticlesRailLayout>
  );
}
