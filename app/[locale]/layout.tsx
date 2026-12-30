import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { preload } from "react-dom";
import { routing } from "@/i18n/routing";
import { SiteChrome } from "@/components/layout/SiteChrome";
import { GoogleAnalytics } from "@/components/layout/GoogleAnalytics";
import { loadFutureAtlas } from "@/lib/future-atlas/load";
import { pickClientMessages } from "@/lib/i18n/client-messages";
import { localeDefaultMetadata } from "@/lib/seo/locale-default-metadata";
import { RSS_FEED_URL, SITE_NAME } from "@/lib/site";
import type { Metadata } from "next";
import { THEME_INIT_SCRIPT } from "@/lib/theme/theme-init";
import "../fonts.css";

// 文字 (Inter・Noto Sans JP) は app/fonts.css と public/fonts に置く。ビルド中に Google から
// 受け取る next/font/google には戻さない — 受け取りの失敗で本番のビルドが落ちた (2026-12-29)。
// ここの 3 つは、どのページでもすぐ使うので先に読む: Inter の英数字・Noto の英数字・よく出る漢字。
const PRELOADED_FONTS = [
  "/fonts/inter-v21/latin.woff2",
  "/fonts/noto-sans-jp-v57/latin.woff2",
  "/fonts/noto-sans-jp-v57/111.woff2",
] as const;

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return localeDefaultMetadata(locale);
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  for (const href of PRELOADED_FONTS) {
    preload(href, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  }

  const messages = await getMessages();
  // 2026-10-26 (PR-A): 共通の枠は記事カタログを読まない。カタログは 1.6MB で
  // データキャッシュに載らず、全ページの作り直しのたびに取得が走っていた。
  // 未来アトラスの nav も config だけで決める (T4-2 の feed 判定 = カタログ読みは、
  // 未来アトラスの本体ページ・一覧ページ側に残す)
  // 2026-11-20 (Vercel ISR Writes 削減): 市場データ (ticker・来歴帯) も焼かない。
  // ブラウザが /api/chrome から読む (SiteChrome)。全ページの HTML が市場データの
  // 更新 (1 日 6 回) のたびに変わり、作り直しのたびに書き込み料金が掛かっていた
  const futureAtlas = await loadFutureAtlas();
  const surfacePublished = futureAtlas.config.surfacePublished;

  // Applies the theme before first paint so there is no light-flash: a stored
  // choice wins, otherwise the device setting (2026-12-03 田平氏 GO・A 案).
  // Light is the default and needs no attribute; suppressHydrationWarning
  // covers the client-set data-theme. See lib/theme/theme-init.ts.
  const themeInitScript = THEME_INIT_SCRIPT;

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        {/* 2026-11-09 到達の第 0 段: RSS の自動検出。フィードリーダーやニュース
            アプリがページから購読先を見つけられるようにする。metadata の
            alternates はページごとに丸ごと上書きされるので、ここで直接置く */}
        <link
          rel="alternate"
          type="application/rss+xml"
          title={SITE_NAME}
          href={RSS_FEED_URL}
        />
      </head>
      <body>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        {/* ISR コスト doctrine (2026-10-26): 全ページに焼き込まれるので
            chrome 分の辞書だけを渡す。ページ固有の client component は
            ScopedIntlProvider で包む (lib/i18n/client-messages.ts) */}
        <NextIntlClientProvider messages={pickClientMessages(messages, "chrome")}>
          <SiteChrome futureAtlasNav={surfacePublished}>
            {children}
          </SiteChrome>
        </NextIntlClientProvider>
        <GoogleAnalytics />
      </body>
    </html>
  );
}
