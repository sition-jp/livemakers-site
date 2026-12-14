import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { HeadlineList } from "@/components/home/HeadlineList";
import { localeAlternates } from "@/lib/seo/locale-alternates";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "home.headlines" });
  return {
    title: t("title"),
    description: t("pageLead"),
    alternates: localeAlternates(locale, "/news"),
    // 元の投稿への案内だけのページなので、検索には出さない
    robots: { index: false, follow: true },
  };
}

export default async function NewsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home.headlines");
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold text-text-primary">{t("title")}</h1>
      <p className="mb-6 mt-3 text-sm text-text-secondary">{t("pageLead")}</p>
      <HeadlineList
        copy={{ title: t("title"), subtitle: t("subtitle"), all: t("all"), empty: t("empty") }}
      />
    </main>
  );
}
