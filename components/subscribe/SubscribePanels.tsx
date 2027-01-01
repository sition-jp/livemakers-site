import type { ReactNode } from "react";

import { MailIcon } from "@/components/brand/MailIcon";
import { YouTubeIcon } from "@/components/brand/YouTubeIcon";
import { newsletterSubscribeUrl, youtubeSubscribeUrl } from "@/lib/site";

/**
 * メルマガと YouTube の登録の案内 (2027-01-01 田平氏 GO)。2 つを必ず 1 組で出す。
 * 日本語のページだけ (どちらも日本語のため)。画面をふさぐ形 (ポップアップ) にはしない。
 */
export type SubscribeCopy = {
  newsletterTitle: string;
  newsletterBody: string;
  newsletterButton: string;
  youtubeTitle: string;
  youtubeBody: string;
  youtubeButton: string;
  /** 「YouTube でチャンネル登録」。トップの細いカードは絵だけで YouTube と示すので、読み上げ用に渡す。 */
  youtubeLink: string;
};

const SOLID_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-full bg-text-primary font-bold text-bg-primary transition-opacity hover:opacity-85";

function Panel({
  icon,
  title,
  body,
  button,
  href,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  button: string;
  href: string;
}) {
  return (
    <div className="flex flex-col rounded-lg border border-border-primary bg-bg-primary p-4">
      <p className="text-sm font-bold text-text-primary">{title}</p>
      <p className="mb-4 mt-1 text-pretty text-[13px] leading-relaxed text-text-secondary [word-break:auto-phrase]">
        {body}
      </p>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={`${SOLID_BUTTON} mt-auto w-full px-5 py-3 text-sm`}
      >
        {icon}
        {button}
      </a>
    </div>
  );
}

/** 記事の終わり: 説明つきの大きいボタンを 2 つ並べる (スマホは縦)。 */
export function SubscribePanels({ copy }: { copy: SubscribeCopy }) {
  return (
    <div data-subscribe="article" className="grid gap-3 sm:grid-cols-2">
      <Panel
        icon={<MailIcon className="h-4 w-4" />}
        title={copy.newsletterTitle}
        body={copy.newsletterBody}
        button={copy.newsletterButton}
        href={newsletterSubscribeUrl("article")}
      />
      <Panel
        icon={<YouTubeIcon className="h-4 w-4" />}
        title={copy.youtubeTitle}
        body={copy.youtubeBody}
        button={copy.youtubeButton}
        href={youtubeSubscribeUrl("article")}
      />
    </div>
  );
}

/** トップ: 見出しの近くの細いカード 1 枚。下の速報や 3 列を押し下げない高さにする。 */
export function SubscribeStrip({ copy }: { copy: SubscribeCopy }) {
  return (
    <aside
      data-subscribe="home"
      aria-label={`${copy.newsletterButton}・${copy.youtubeLink}`}
      className="flex flex-col gap-3 rounded-lg border border-border-primary bg-bg-secondary px-3 py-3 sm:flex-row sm:px-4 sm:items-center sm:justify-between sm:gap-6"
    >
      <p className="min-w-0 text-[13px] leading-snug text-text-secondary">
        <span className="block font-bold text-text-primary">{copy.newsletterTitle}</span>
        <span className="mt-0.5 block text-pretty text-[11px] [word-break:auto-phrase]">{copy.newsletterBody}</span>
      </p>
      <div className="flex shrink-0 flex-wrap gap-2">
        <a
          href={newsletterSubscribeUrl("home")}
          target="_blank"
          rel="noopener noreferrer"
          className={`${SOLID_BUTTON} flex-1 whitespace-nowrap px-3 py-2 text-xs sm:flex-none sm:px-4`}
        >
          <MailIcon className="h-3.5 w-3.5" />
          {copy.newsletterButton}
        </a>
        <a
          href={youtubeSubscribeUrl("home")}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={copy.youtubeLink}
          className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-border-primary bg-bg-primary px-3 py-2 text-xs font-bold text-text-primary transition-colors hover:bg-bg-tertiary sm:flex-none sm:px-4"
        >
          <YouTubeIcon className="h-3.5 w-3.5" />
          {copy.youtubeButton}
        </a>
      </div>
    </aside>
  );
}
