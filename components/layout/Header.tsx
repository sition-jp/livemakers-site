"use client";

import { useEffect, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { LogoMark } from "@/components/brand/LogoMark";
import { MailIcon } from "@/components/brand/MailIcon";
import { XIcon } from "@/components/brand/XIcon";
import { YouTubeIcon } from "@/components/brand/YouTubeIcon";
import { LogoColorBand } from "@/components/layout/LogoColorBand";
import { SearchBar } from "@/components/search/SearchBar";
import { SearchIcon } from "@/components/search/SearchIcon";
import { buildFlatNav } from "@/lib/home/nav-model";
import {
  X_HANDLE,
  X_PROFILE_URL,
  newsletterSubscribeUrl,
  youtubeSubscribeUrl,
} from "@/lib/site";

/**
 * ヘッダ 1 段目 (2026-08-14 田平氏指示で再構成):
 * logo + フラット 1 列ナビ (dropdown なし・左揃え)。旧右側クラスタ
 * (LIGHT/DARK・日付・SNAPSHOT チップ・version) は 3 段目
 * (GlobalProvenanceStrip) へ移設。言語トグル (EN/日本語) も 2026-08-23
 * 田平氏指示で同クラスタ (LIGHT/DARK の前) へ移設 → 2026-09-21 田平氏指示で
 * 非表示 (日本語版のみ稼働中、EN 導線は読者を迷わせるため)。
 * ロゴ横の段階バッジは 2026-09-21 田平氏指示で ALPHA → ベータ版 (nav.stage)。
 * ロゴは 2026-12-03 田平氏指示でライムの四角 + 黒いマーク (正式版の 1/1 を待たずに先行)。
 * 2027-01-01 正式版: 段階バッジ (ベータ版) を外す (田平氏 2026-12-01)。
 * ナビ順の正本 = buildFlatNav。
 * 検索 (2026-10-02 田平氏 GO): 🔍 ボタンは nav の外・右端 (スマホは ☰ の左)。
 * 押すか `/` キーでヘッダー直下に検索バーを開く。☰ パネルとは同時に開かない。
 * 公式 X (2026-10-12 田平氏 GO): 🔍 の左にアイコン。全幅で表示する。
 * メルマガと YouTube の登録 (2027-01-01 田平氏 GO): X の左にアイコン。日本語だけ・全幅。
 * 幅 360 未満は間隔を詰め、☰ が 2 行目に落ちないようにする。
 */
export function Header({ futureAtlasNav }: { futureAtlasNav: boolean }) {
  const locale = useLocale();
  const t = useTranslations("nav");
  const tSearch = useTranslations("search");
  const tFollow = useTranslations("follow");
  const nav = buildFlatNav(futureAtlasNav);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchButtonRef = useRef<HTMLButtonElement>(null);

  // `/` で検索を開く (入力欄・textarea・contenteditable にいる時と修飾キー付きは無視)
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
      ) {
        return;
      }
      event.preventDefault();
      setMobileOpen(false);
      setSearchOpen(true);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <header className="sticky top-0 z-50 border-b border-border-primary bg-bg-primary/95 backdrop-blur">
      <LogoColorBand />
      <div className="mx-auto flex max-w-[1920px] flex-wrap items-center gap-x-3 gap-y-2 px-4 min-[360px]:gap-x-5 py-3 sm:px-6 sm:py-4">
        <Link
          href="/"
          aria-label="LIVEMAKERS"
          className="flex items-center gap-2.5 text-text-primary"
        >
          <LogoMark tile className="h-7 w-7 shrink-0" />
          <span className="text-sm font-bold tracking-logo">LIVEMAKERS</span>
        </Link>

        {/* ナビ + 検索をひと塊で右寄せ。🔍 は nav の外だが同じ箱に入れ、ナビが
            ロゴの下へ回り込む幅 (≤1280px) でも 🔍 だけが次の行に落ちないようにする。
            スマホ (lg 未満) はナビが隠れ、🔍 が ☰ の左隣になる */}
        <div className="ml-auto flex min-w-0 items-center gap-x-2.5 min-[360px]:gap-x-4">
          {/* フラット 1 列ナビ (lg 以上・右寄せ — 2026-08-14 田平氏指示) */}
          <nav
            className="hidden min-w-0 flex-wrap items-center justify-end gap-x-4 gap-y-1 lg:flex"
            aria-label="primary"
          >
            {nav.map((item) => (
              <Link
                key={item.key}
                href={item.href}
                className="text-xs tracking-tabs text-text-secondary hover:text-text-primary"
              >
                {t(item.key)}
              </Link>
            ))}
          </nav>

          {locale === "ja" ? (
            <>
              <a
                href={newsletterSubscribeUrl("header")}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={tFollow("newsletterLink")}
                className="shrink-0 text-text-secondary hover:text-text-primary"
              >
                <MailIcon className="h-[18px] w-[18px]" />
              </a>
              <a
                href={youtubeSubscribeUrl("header")}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={tFollow("youtubeLink")}
                className="shrink-0 text-text-secondary hover:text-text-primary"
              >
                <YouTubeIcon className="h-[18px] w-[18px]" />
              </a>
            </>
          ) : null}

          <a
            href={X_PROFILE_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={tFollow("xProfile", { handle: X_HANDLE })}
            className="shrink-0 text-text-secondary hover:text-text-primary"
          >
            <XIcon className="h-4 w-4" />
          </a>

          <button
            ref={searchButtonRef}
            type="button"
            className="shrink-0 text-text-secondary hover:text-text-primary"
            aria-expanded={searchOpen}
            aria-controls="site-search"
            aria-label={tSearch("button")}
            onClick={() => {
              setMobileOpen(false);
              setSearchOpen((open) => !open);
            }}
          >
            <SearchIcon className="h-4 w-4" />
          </button>
        </div>

        {/* Mobile disclosure (lg 未満) — 同一順のフラットリスト */}
        <button
          type="button"
          className="text-text-secondary hover:text-text-primary lg:hidden"
          aria-expanded={mobileOpen}
          aria-controls="mobile-menu"
          aria-label={t("menu")}
          onClick={() => {
            setSearchOpen(false);
            setMobileOpen((open) => !open);
          }}
        >
          <span aria-hidden="true">☰</span>
        </button>
      </div>

      {searchOpen ? (
        <SearchBar
          onClose={() => setSearchOpen(false)}
          returnFocusRef={searchButtonRef}
        />
      ) : null}

      {mobileOpen ? (
        <div
          id="mobile-menu"
          className="border-t border-border-primary px-4 py-3 lg:hidden"
        >
          <div className="flex flex-col">
            {nav.map((item) => (
              <Link
                key={item.key}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="py-1.5 text-sm tracking-tabs text-text-secondary hover:text-text-primary"
              >
                {t(item.key)}
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </header>
  );
}
