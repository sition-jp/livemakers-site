import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { Link } from "@/i18n/navigation";
import { OUTLOOK_GROUPS, OUTLOOK_HREF, OUTLOOK_TITLE } from "@/lib/future-map-outlook";
import { HOME_OG_IMAGE_PATH, SITE_NAME, X_SITE_HANDLE } from "@/lib/site";

/**
 * 見通しの一覧 (/ja/outlook)。連載「次の時代の地図」の一覧から 1 行のリンクで入る。
 * 日本語だけ (見通しの訳が無い)。右の「最新の記事」は付けない (/start と同じ理由:
 * 付けると記事を公開するたびに作り直しが走る)。
 */

const SERIES_HREF = "/articles/series/future-map";
const PATH = `/ja${OUTLOOK_HREF}`;
const CARD_TITLE = `${OUTLOOK_TITLE}｜${SITE_NAME}`;
const INTRO =
  "「次の時代の地図」の各号で示した見通しを、年の順に並べた。条件に当たることが起きたら、その見通しは書き直す。";
// 連載の色。暗い表示でも読めるよう、本文の色を混ぜる (元の色のままだと暗い地で沈む)
const ACCENT = "text-[color-mix(in_srgb,var(--lmk-family-future-map)_65%,var(--lmk-text-primary))]";
const TEXT_LINK = "underline underline-offset-4 hover:text-accent";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (locale !== "ja") notFound();
  return {
    title: OUTLOOK_TITLE,
    description: INTRO,
    alternates: { canonical: PATH, languages: { ja: PATH, "x-default": PATH } },
    openGraph: {
      title: CARD_TITLE,
      description: INTRO,
      url: PATH,
      type: "website",
      locale: "ja_JP",
      siteName: SITE_NAME,
      images: [{ url: HOME_OG_IMAGE_PATH, width: 1200, height: 630, alt: SITE_NAME }],
    },
    twitter: {
      card: "summary_large_image",
      site: X_SITE_HANDLE,
      title: CARD_TITLE,
      description: INTRO,
      images: [HOME_OG_IMAGE_PATH],
    },
  };
}

export default async function OutlookPage({ params }: Props) {
  const { locale } = await params;
  if (locale !== "ja") notFound();
  setRequestLocale(locale);

  return (
    <article className="mx-auto max-w-[848px] px-4 py-10 sm:px-6">
      <Link href={SERIES_HREF} className={`text-[13px] text-text-secondary ${TEXT_LINK}`}>
        次の時代の地図
      </Link>
      <h1 className="mt-2 text-3xl font-bold text-text-primary">{OUTLOOK_TITLE}</h1>
      <p className="mt-3 text-pretty leading-relaxed text-[var(--lmk-text-body)] [word-break:auto-phrase]">{INTRO}</p>

      <div className="mt-7 border-t-[3px] border-[var(--lmk-family-future-map)]">
        {OUTLOOK_GROUPS.map((group) => (
          <section
            key={group.whenJa}
            data-outlook-when={group.whenJa}
            className="border-b border-border-hover pt-3 sm:grid sm:grid-cols-[112px_minmax(0,1fr)] sm:pt-0"
          >
            <h2 className={`font-bold leading-relaxed sm:py-3.5 ${ACCENT}`}>
              {group.whenJa}
            </h2>
            <ul className="divide-y divide-border-primary">
              {group.items.map((item) => (
                <li key={item.textJa} className="flex items-start justify-between gap-4 py-3.5">
                  <div className="min-w-0">
                    <p className="text-pretty font-bold leading-relaxed text-text-primary">{item.textJa}</p>
                    {item.noteJa && <p className="mt-0.5 text-[13px] text-text-secondary">{item.noteJa}</p>}
                    <p className="mt-1 text-pretty text-sm leading-relaxed text-[var(--lmk-text-body)]">
                      <span className="mr-2.5 block text-text-secondary sm:inline">書き直す条件</span>
                      {item.reviseIfJa}
                    </p>
                  </div>
                  <Link
                    href={item.href}
                    aria-label={`次の時代の地図 #${item.issue} を読む`}
                    className={`shrink-0 pb-3 pl-2 text-sm font-bold leading-relaxed underline underline-offset-4 ${ACCENT}`}
                  >
                    #{item.issue}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <p className="mt-8 text-sm leading-relaxed text-[var(--lmk-text-body)]">
        番号を押すと、その見通しを書いた号を読める。すべての号は
        <Link href={SERIES_HREF} className={`font-bold ${TEXT_LINK}`}>
          次の時代の地図
        </Link>
        にある。
      </p>
    </article>
  );
}
