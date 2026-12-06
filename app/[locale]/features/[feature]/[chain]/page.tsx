import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { LatestArticlesRailLayout } from "@/components/articles/LatestArticlesRailLayout";
import { FeatureBadge } from "@/components/features/FeatureCards";
import {
  COLUMN_KEYS,
  ChainLogo,
  ChainNames,
  QuantumCellBody,
} from "@/components/features/QuantumStatusCell";
import { Link } from "@/i18n/navigation";
import { loadPublicArticleInflowCatalog } from "@/lib/articles/article-inflow-feed";
import { loadLatestArticlesRail } from "@/lib/articles/latest-articles-rail";
import { matchesChain } from "@/lib/features/chain-article-match";
import { listLogoKeys } from "@/lib/features/feature-logos";
import {
  FEATURES,
  buildFeatureIndex,
  featureHref,
  getFeature,
  stripTypeLabel,
  type FeatureDef,
} from "@/lib/features/features";
import {
  chainDisplayName,
  loadQuantumStatus,
  type ChainStatus,
  type QuantumStatus,
} from "@/lib/features/quantum-status";
import { localeAlternates } from "@/lib/seo/locale-alternates";
import { SITE_NAME, X_SITE_HANDLE } from "@/lib/site";

// チェーン別のページ (特集「量子と暗号資産」・どのチェーンも同じ欄・同じ作り)。
// 特集のページと同じく、記事の公開の合図で作り直し、時間での作り直しは保険 (6 時間)
export const revalidate = 21600;
export const dynamicParams = false;

const LOGO_SIZE = 48;

type Params = { locale: string; feature: string; chain: string };

/** 状況表を持つ特集の表。無い特集・知らないチェーンは null */
function resolve(
  featureSlug: string,
  chainKey: string,
): { feature: FeatureDef; status: QuantumStatus; chain: ChainStatus } | null {
  const feature = getFeature(featureSlug);
  if (!feature || feature.statusTable !== "quantum") return null;
  const status = loadQuantumStatus();
  const chain = status.chains.find((candidate) => candidate.key === chainKey);
  return chain ? { feature, status, chain } : null;
}

// locale は親の [locale]/layout.tsx が渡す (特集のページと同じ)
export function generateStaticParams() {
  const status = loadQuantumStatus();
  return FEATURES.filter((feature) => feature.statusTable === "quantum").flatMap((feature) =>
    status.chains.map((chain) => ({ feature: feature.slug, chain: chain.key })),
  );
}

function chainPageTitle(
  chain: Pick<ChainStatus, "nameJa" | "nameEn" | "symbol">,
  feature: Pick<FeatureDef, "titleJa">,
): string {
  return `${chainDisplayName(chain)} の量子耐性化｜${feature.titleJa}`;
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { locale, feature: featureSlug, chain: chainKey } = await params;
  const found = resolve(featureSlug, chainKey);
  if (!found) notFound();
  const { feature, chain } = found;
  const title = chainPageTitle(chain, feature);
  const description = `${chainDisplayName(chain)} は量子計算にどう備えているか。署名の方式・計画の段階・決める人・最近の動きを、一次の情報とともにまとめる。`;
  const image = {
    url: `/features/${feature.slug}/chains/${chain.key}-og.jpg`,
    width: 1200,
    height: 630,
    alt: `${chainDisplayName(chain)} ${feature.titleJa}`,
  };
  return {
    title,
    description,
    alternates: localeAlternates(locale, `${featureHref(feature)}/${chain.key}`),
    openGraph: {
      title,
      description,
      type: "website",
      locale: "ja_JP",
      siteName: SITE_NAME,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      site: X_SITE_HANDLE,
      images: [image.url],
    },
  };
}

export default async function ChainPage({ params }: { params: Promise<Params> }) {
  const { locale, feature: featureSlug, chain: chainKey } = await params;
  setRequestLocale(locale);
  const found = resolve(featureSlug, chainKey);
  if (!found) notFound();
  const { feature, chain } = found;
  const t = await getTranslations({ locale, namespace: "features" });

  const catalog = await loadPublicArticleInflowCatalog();
  const index = buildFeatureIndex(feature, catalog.articles);
  const rail = await loadLatestArticlesRail({
    locale,
    articles: catalog.articles,
    exceptFeatureSlug: feature.slug,
  });
  // このチェーンを扱った記事 = 特集の回と関連記事のうち、題に名前か別名を含むもの
  const candidateHrefs = new Set<string>([
    ...index.episodes.flatMap((row) => (row.article ? [row.article.href] : [])),
    ...(feature.relatedArticleHrefs ?? []),
  ]);
  const articles = catalog.articles
    .filter((article) => candidateHrefs.has(article.href))
    .filter((article) => matchesChain(article.titleJa, chain))
    .map((article) => ({ href: article.href, titleJa: stripTypeLabel(article.titleJa) }));

  const logoAvailable = listLogoKeys(feature.slug).has(chain.key);
  const copy = {
    checkedAt: (date: string) => t("checkedAt", { date }),
    currency: (symbol: string) => t("currency", { symbol }),
  };
  const columnLabels = {
    signature: t("colSignature"),
    keyExposure: t("colKeyExposure"),
    plan: t("colPlan"),
    targetYear: t("colTargetYear"),
    decider: t("colDecider"),
    latest: t("colLatest"),
  };

  return (
    <LatestArticlesRailLayout rail={rail}>
      <article data-quantum-chain-page={chain.key} className="min-w-0">
        <header>
          <p className="flex items-center gap-2 text-xs text-text-tertiary">
            <FeatureBadge />
            <Link href={featureHref(feature)} className="hover:text-accent">
              {feature.titleJa}
            </Link>
          </p>
          <h1 className="mt-3 flex items-center gap-3 text-2xl font-bold text-text-primary md:text-3xl">
            <ChainLogo
              featureSlug={feature.slug}
              chainKey={chain.key}
              available={logoAvailable}
              size={LOGO_SIZE}
            />
            <span>{chain.nameJa}</span>
          </h1>
          <p className="mt-1 text-sm text-text-tertiary">
            <ChainNames chain={chain} copy={copy} className="inline" />
          </p>
        </header>

        <dl data-quantum-chain-fields="" className="mt-8 divide-y divide-border-primary border-y border-border-primary">
          {COLUMN_KEYS.map((column) => (
            <div key={column} data-quantum-cell={column} className="py-4 text-sm leading-relaxed text-text-secondary">
              <dt className="mb-1 text-[11px] font-bold text-text-tertiary">{columnLabels[column]}</dt>
              <dd>
                <QuantumCellBody chain={chain} column={column} copy={copy} />
              </dd>
            </div>
          ))}
        </dl>

        {articles.length > 0 ? (
          <section data-quantum-chain-articles="" className="mt-10">
            <h2 className="text-sm font-bold text-text-primary">{t("chainArticlesHeading")}</h2>
            <ul className="mt-3 divide-y divide-border-primary border-y border-border-primary">
              {articles.map((article) => (
                <li key={article.href} className="py-3">
                  <Link href={article.href} className="text-sm font-bold text-text-primary hover:text-accent">
                    {article.titleJa}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <nav data-quantum-chain-nav="" className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-sm font-bold">
          <Link href={featureHref(feature)} className="text-accent hover:underline">
            {t("toFeature")}
          </Link>
          <Link href={`${featureHref(feature)}#${chain.key}`} className="text-accent hover:underline">
            {t("toStatusRow")}
          </Link>
        </nav>

        <p className="mt-10 border-t border-border-primary pt-4 text-[11px] leading-relaxed text-text-tertiary">
          {feature.noteJa}
        </p>
      </article>
    </LatestArticlesRailLayout>
  );
}
