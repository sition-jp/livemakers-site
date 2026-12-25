import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { Link } from "@/i18n/navigation";
import { HOME_OG_IMAGE_PATH, SITE_NAME, X_HANDLE, X_PROFILE_URL, X_SITE_HANDLE } from "@/lib/site";

/**
 * はじめての方へ (2026-12-24 田平氏 GO・正式版のお披露目)。
 * X の固定ポストと YouTube の概要欄から来た人に、最初の 1 本を選んでもらうページ。
 * 日本語だけ。文の下書き = sition-core
 * 08_DOCS/reports/growth/2026-12-24-official-launch-kit-20270101/03-livemakers-start-page.md
 *
 * 右の「最新の記事」は付けない。付けると記事を公開するたびに作り直しが走る
 * (lib/revalidate.ts)。このページは固定で、読者には入口だけを見せる。
 */

const TITLE = "はじめての方へ";
const CARD_TITLE = `${TITLE}｜${SITE_NAME}`;
const INTRO =
  "LiveMakers は、「金融再起動」を追うインテリジェンス・ターミナルです。暗号資産、AI、科学技術、金利、国の借金、地政学。別々に見えるニュースを、お金の仕組みと世界秩序が作り直される 1 つの流れとして、毎日読みます。";
const YOUTUBE_URL = "https://www.youtube.com/@LiveMakersCom";

type Entry = { lead: string; label: string; href: string; body: string };

const BY_TIME: readonly Entry[] = [
  {
    lead: "朝いちばんに",
    label: "朝の12指標",
    href: "/articles/series/mkt12-morning",
    body: "ビットコイン、米国株の先物、ドル円、金、原油、米国の 10 年金利など、12 の値動きを 1 本で。",
  },
  {
    lead: "今日の全体を",
    label: "Daily Intel",
    href: "/articles/series/daily-intel",
    body: "今日の主役と、この先 48〜72 時間の分かれ道。急ぐ日は、先頭の「今日の主役」だけでも。",
  },
  {
    lead: "1 つを深く",
    label: "Deep Dive",
    href: "/articles/series/deep-dive",
    body: "1 つの論点を、出典をたどりながら長く読む記事。",
  },
  {
    lead: "土曜の朝",
    label: "Weekly Brief",
    href: "/articles/series/weekly-brief",
    body: "1 週間の動きを 1 本に。",
  },
];

const BY_QUESTION: readonly Entry[] = [
  {
    lead: "世界秩序と地政学の行方を読みたい",
    label: "次の時代の地図",
    href: "/articles/series/future-map",
    body: "世界秩序、地政学、科学技術の動きを重ねて、次の時代の形を描く連載。毎週土曜。",
  },
  {
    lead: "市場の 1 日を、時間ごとに追いたい",
    label: "インテリジェンス・ターミナル",
    href: "/sessions/archive",
    body: "アジア、欧州、ニューヨーク、深夜の 1 日 4 回。その時間の市場と出来事の読み解き。",
  },
  {
    lead: "この先どうなるのかを知りたい",
    label: "特集 2027年の予言",
    href: "/features/2027-prophecy",
    body: "20 の予言に、期日と当たりの条件を付けました。期日が来たら、札を書き換えずに採点します。",
  },
  {
    lead: "ビットコインは量子コンピューターに耐えられるのか",
    label: "特集 量子と暗号資産",
    href: "/features/quantum-crypto",
    body: "主なチェーンの備えを 1 つの表で比べられます。",
  },
  {
    lead: "今週、何が市場を動かすのか",
    label: "Event Risk Radar",
    href: "/articles/series/event-risk-radar",
    body: "その週の発表と、見ておく指標。",
  },
  {
    lead: "文字より動画がいい",
    label: "動画",
    href: "/videos",
    body: "図と言葉でほどく解説。YouTube でも見られます。",
  },
];

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (locale !== "ja") notFound();
  return {
    title: TITLE,
    description: INTRO,
    alternates: {
      canonical: "/ja/start",
      languages: { ja: "/ja/start", "x-default": "/ja/start" },
    },
    // X のカード: 題と説明はこのページのもの、絵はトップと同じ
    openGraph: {
      title: CARD_TITLE,
      description: INTRO,
      url: "/ja/start",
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

function EntryGrid({ entries }: { entries: readonly Entry[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {entries.map((entry) => (
        <li key={entry.href}>
          <Link
            href={entry.href}
            className="group block h-full rounded-lg border border-border-primary bg-bg-secondary p-5 hover:border-accent"
          >
            <span className="block text-xs text-text-secondary">{entry.lead}</span>
            <span className="mt-1 block text-lg font-bold text-text-primary group-hover:text-accent">
              {entry.label} <span aria-hidden="true">→</span>
            </span>
            <span className="mt-2 block text-pretty [word-break:auto-phrase] text-sm leading-relaxed text-text-secondary">
              {entry.body}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-14">
      <h2 className="mb-6 text-2xl font-light tracking-title">{title}</h2>
      {children}
    </section>
  );
}

const TEXT_LINK = "text-text-primary underline underline-offset-4 hover:text-accent";

export default async function StartPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (locale !== "ja") notFound();
  setRequestLocale(locale);

  return (
    <article className="mx-auto max-w-3xl px-6 py-20">
      <h1 className="mb-8 text-4xl font-light tracking-title md:text-5xl">{TITLE}</h1>
      <p className="mb-14 text-pretty [word-break:auto-phrase] text-lg leading-relaxed text-text-secondary">{INTRO}</p>

      <Section title="読む時間帯で選ぶ">
        <EntryGrid entries={BY_TIME} />
      </Section>

      <Section title="知りたいことで選ぶ">
        <EntryGrid entries={BY_QUESTION} />
      </Section>

      <Section title="読む前に知っておいてほしいこと">
        <ul className="space-y-4 leading-relaxed text-text-secondary">
          <li>
            <strong className="text-text-primary">予想と事実を分けて書きます。</strong>
            数字と日付は、公式発表や公的な統計などの一次ソースで確かめるのが基本です。
          </li>
          <li>
            <strong className="text-text-primary">AI を使って作っています。</strong>
            収集と下書きは AI が担い、検査を通った記事の多くは自動で公開されます。方針を決め、訂正に責任を持つのは人です。
          </li>
          <li>
            <strong className="text-text-primary">売買はすすめません。</strong>
            学びと調べもののための情報です。
          </li>
        </ul>
        <p className="mt-6 leading-relaxed text-text-secondary">
          くわしくは{" "}
          <Link href="/editorial-policy" className={TEXT_LINK}>
            編集方針
          </Link>{" "}
          と{" "}
          <Link href="/about" className={TEXT_LINK}>
            LiveMakers について
          </Link>{" "}
          へ。
        </p>
      </Section>

      <Section title="続けて読むには">
        <p className="leading-relaxed text-text-secondary">
          X の{" "}
          <a href={X_PROFILE_URL} target="_blank" rel="noopener noreferrer" className={TEXT_LINK}>
            @{X_HANDLE.replace(/^@/, "")}
          </a>{" "}
          で、毎日の記事と速報をお知らせしています。動画は YouTube の{" "}
          <a href={YOUTUBE_URL} target="_blank" rel="noopener noreferrer" className={TEXT_LINK}>
            @LiveMakersCom
          </a>{" "}
          で。
        </p>
      </Section>
    </article>
  );
}
