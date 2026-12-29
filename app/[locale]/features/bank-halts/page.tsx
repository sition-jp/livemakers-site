import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { LatestArticlesRailLayout } from "@/components/articles/LatestArticlesRailLayout";
import { BankLossTable, OpenHaltsTable, ResumedHaltsTable } from "@/components/features/BankHaltsTable";
import { FeatureArt, FeatureBadge } from "@/components/features/FeatureCards";
import { Link } from "@/i18n/navigation";
import { loadPublicArticleInflowCatalog } from "@/lib/articles/article-inflow-feed";
import { loadLatestArticlesRail } from "@/lib/articles/latest-articles-rail";
import {
  BANK_HALTS_ARTICLE_HREFS,
  BANK_HALTS_BACKGROUND,
  BANK_HALTS_COPY,
  BANK_HALTS_HREF,
  BANK_HALTS_READING_JA,
  LEAK_CHECK_URL,
  REASON_LABEL_JA,
  REASON_NOTE_JA,
  countHalts,
  formatMoment,
  loadBankHalts,
  type BankHalt,
} from "@/lib/features/bank-halts";
import { stripTypeLabel } from "@/lib/features/features";
import { localeAlternates } from "@/lib/seo/locale-alternates";
import { HOME_OG_IMAGE_PATH, SITE_NAME, X_SITE_HANDLE } from "@/lib/site";

// 特設ページ「銀行の停止と再開」(2026-12-30 田平氏 GO)。行は SDE から 1 日 1 回届き、
// 届いたときに /api/revalidate の合図で作り直す。時間での作り直しは保険 (6 時間)
export const revalidate = 21600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const { titleJa: title, leadJa: description } = BANK_HALTS_COPY;
  return {
    title,
    description,
    alternates: localeAlternates(locale, BANK_HALTS_HREF),
    openGraph: {
      title,
      description,
      type: "website",
      locale: "ja_JP",
      siteName: SITE_NAME,
      // 専用の絵が届くまではサイト共通の絵
      images: [{ url: HOME_OG_IMAGE_PATH, width: 1200, height: 630, alt: SITE_NAME }],
    },
    twitter: { card: "summary_large_image", site: X_SITE_HANDLE, title, description, images: [HOME_OG_IMAGE_PATH] },
  };
}

const OPEN_ORDER: readonly BankHalt["status"][] = ["stopped", "limited", "scheduled"];

function Section({ name, heading, children }: { name: string; heading: string; children: ReactNode }) {
  return (
    <section data-bank-section={name} className="mt-10">
      <h2 className="text-base font-bold text-text-primary">{heading}</h2>
      {children}
    </section>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="mt-3 text-sm text-text-tertiary">{children}</p>;
}

export default async function BankHaltsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "features" });
  const [catalog, data] = await Promise.all([loadPublicArticleInflowCatalog(), loadBankHalts()]);
  const rail = await loadLatestArticlesRail({ locale, articles: catalog.articles });
  const { halts, losses, generatedAt } = data;
  // いま止まっている → 絞っている → これから止まる の順 (同じ中では配信の順 = 新しい順)
  const open = OPEN_ORDER.flatMap((status) => halts.filter((row) => row.status === status));
  const resumed = halts.filter((row) => row.status === "resumed");
  const counts = countHalts(halts);
  const tiles: [string, number][] = [
    ["止まっている", counts.stopped],
    ["一部だけ使える", counts.limited],
    ...(counts.scheduled ? ([["これから止まる", counts.scheduled]] as [string, number][]) : []),
    ["戻った", counts.resumed],
    ["うち調査中", counts.investigating],
  ];
  const articles = BANK_HALTS_ARTICLE_HREFS.flatMap((href) => {
    const article = catalog.articles.find((candidate) => candidate.href === href);
    return article ? [{ href, titleJa: stripTypeLabel(article.titleJa) }] : [];
  });

  return (
    <LatestArticlesRailLayout rail={rail}>
      <article data-feature-page="bank-halts" className="min-w-0">
        <div className="aspect-[16/9] overflow-hidden rounded-lg">
          <FeatureArt hero={null} titleJa={BANK_HALTS_COPY.titleJa} size="lg" eager />
        </div>
        <header className="mt-6">
          <p className="flex items-center gap-2 text-xs text-text-tertiary">
            <FeatureBadge />
            <Link href="/features" className="hover:text-accent">
              {t("listHeading")}
            </Link>
          </p>
          <h1 className="mt-2 text-2xl font-bold text-text-primary md:text-3xl">{BANK_HALTS_COPY.titleJa}</h1>
          <p className="mt-3 text-sm leading-relaxed text-text-secondary">{BANK_HALTS_COPY.leadJa}</p>
        </header>

        {generatedAt ? (
          <>
            <p data-bank-updated="" className="mt-6 text-[11px] text-text-tertiary">
              最終更新 {formatMoment(generatedAt)}・1 日 1 回、公式発表を確かめて更新
            </p>
            <dl className="mt-2 grid grid-cols-2 gap-2 sm:auto-cols-fr sm:grid-flow-col sm:grid-cols-none">
              {tiles.map(([label, value]) => (
                <div
                  key={label}
                  data-bank-count={label}
                  className="rounded-lg border border-border-primary bg-bg-secondary p-3"
                >
                  <dt className="text-[11px] text-text-tertiary">{label}</dt>
                  <dd className="mt-1 font-mono text-2xl font-bold text-text-primary">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-2 text-[11px] text-text-tertiary">
              数は表の行の数。同じ原因で止まった複数の銀行は、1 行にまとめている。
            </p>

            <Section name="open" heading="いま止まっている・絞っている">
              {open.length > 0 ? (
                <OpenHaltsTable rows={open} generatedAt={generatedAt} />
              ) : (
                <Empty>いま載せている停止は無い。</Empty>
              )}
            </Section>
            <Section name="resumed" heading="戻った銀行">
              {resumed.length > 0 ? (
                <ResumedHaltsTable rows={resumed} />
              ) : (
                <Empty>再開を確かめた銀行は、まだ無い。</Empty>
              )}
            </Section>
            {losses.length > 0 ? (
              <Section name="losses" heading="お金を取られた銀行">
                <BankLossTable rows={losses} />
              </Section>
            ) : null}

            <Section name="reasons" heading="理由の 4 つの分け方">
              <dl className="mt-3 space-y-2 text-sm text-text-secondary">
                {(Object.keys(REASON_LABEL_JA) as BankHalt["reason"][]).map((key) => (
                  <div key={key} className="sm:flex sm:gap-3">
                    <dt className="shrink-0 font-bold text-text-primary sm:w-44">{REASON_LABEL_JA[key]}</dt>
                    <dd>{REASON_NOTE_JA[key]}</dd>
                  </div>
                ))}
              </dl>
            </Section>
          </>
        ) : (
          <Empty>{t("pending")}</Empty>
        )}

        <Section name="background" heading="背景">
          <ul className="mt-3 space-y-3 text-sm leading-relaxed text-text-secondary">
            {BANK_HALTS_BACKGROUND.map((note) => (
              <li key={note.sourceUrl}>
                {note.textJa}
                <a
                  href={note.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-0.5 block text-[11px] text-accent hover:underline"
                >
                  {note.sourceLabelJa}
                </a>
              </li>
            ))}
          </ul>
        </Section>

        <Section name="reading" heading="LiveMakers の読み">
          {BANK_HALTS_READING_JA.map((paragraph) => (
            <p key={paragraph} className="mt-3 text-sm leading-relaxed text-text-secondary">
              {paragraph}
            </p>
          ))}
        </Section>

        {articles.length > 0 ? (
          <Section name="articles" heading={t("relatedHeading")}>
            <ul className="mt-3 divide-y divide-border-primary border-y border-border-primary">
              {articles.map((article) => (
                <li key={article.href} className="py-3">
                  <Link href={article.href} className="text-sm font-bold text-text-primary hover:text-accent">
                    {article.titleJa}
                  </Link>
                </li>
              ))}
            </ul>
          </Section>
        ) : null}

        <div className="mt-10 space-y-2 border-t border-border-primary pt-4 text-[11px] leading-relaxed text-text-tertiary">
          <p>
            載せるのは、銀行・中央銀行・監督当局の発表があり、攻撃か予防を理由に客の使う手段が止まったか、お金が取られた件。
            システムの入れ替えや定期の休止は載せない。銀行の安全度を示す表ではなく、取引の助言でもない。
          </p>
          <p>
            自分の使うサービスの漏えいや停止は、LifeMakers の
            <a href={LEAK_CHECK_URL} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
              漏えい・攻撃チェック
            </a>
            で確かめられる。
          </p>
        </div>
      </article>
    </LatestArticlesRailLayout>
  );
}
