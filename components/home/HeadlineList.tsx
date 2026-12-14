"use client";

import { useEffect, useState } from "react";

import { Link } from "@/i18n/navigation";
import type { Headline } from "@/lib/headlines/headline-feed";

export interface HeadlineListCopy {
  title: string;
  subtitle: string;
  all: string;
  empty: string;
}

/** スマホ (1 列) のトップで見せる本数。続きは一覧で */
const MOBILE_LIMIT = 5;

let pending: Promise<Headline[]> | null = null;

function load(): Promise<Headline[]> {
  pending ??= fetch("/api/headlines")
    .then((response) => (response.ok ? response.json() : { items: [] }))
    .then((body: { items?: Headline[] } | null) =>
      Array.isArray(body?.items) ? body.items : [],
    )
    .catch(() => [])
    .then((items) => {
      // 取れなかった回は次の画面遷移で取り直せるようにする
      if (items.length === 0) pending = null;
      return items;
    });
  return pending;
}

/** テスト用: 共有している取得結果を捨てる */
export function resetHeadlinesForTest(): void {
  pending = null;
}

/**
 * 各社の報道を 1 行で伝える欄 (2026-12-15 田平氏 GO)。速報 = 自社の記事、こちら = 元の投稿への案内。
 * limit あり = トップの欄 (無い日は何も出さない)・limit なし = 一覧ページ。
 */
export function HeadlineList({ copy, limit }: { copy: HeadlineListCopy; limit?: number }) {
  const [items, setItems] = useState<Headline[] | null>(null);
  useEffect(() => {
    let active = true;
    load().then((loaded) => {
      if (active) setItems(loaded);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!items) return null;
  if (items.length === 0) {
    return limit ? null : <p className="text-sm text-text-tertiary">{copy.empty}</p>;
  }
  return (
    <section
      data-headline-list
      className="rounded-lg border border-border-primary bg-bg-secondary p-4"
    >
      {limit ? (
        <>
          <h3 className="text-sm font-bold text-text-primary">{copy.title}</h3>
          <p className="mt-1 text-[11px] text-text-tertiary">{copy.subtitle}</p>
        </>
      ) : null}
      <ul className="divide-y divide-dashed divide-border-primary">
        {items.slice(0, limit).map((item, index) => (
          <li
            key={item.id}
            className={limit && index >= MOBILE_LIMIT ? "hidden md:block" : undefined}
          >
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="group block py-2.5"
            >
              <span className="flex justify-between gap-2 text-[10px] text-text-tertiary">
                <time dateTime={item.publishedAtJst} className="font-mono">
                  {item.publishedAtJst.slice(5, 10).replace("-", "/")}{" "}
                  {item.publishedAtJst.slice(11, 16)}
                </time>
                <span>{item.source} ↗</span>
              </span>
              <span className="mt-1 block text-[13px] leading-snug text-text-primary group-hover:underline">
                {item.headline}
              </span>
              {item.detail ? (
                <span className="mt-1 block text-[11px] leading-relaxed text-text-secondary">
                  {item.detail}
                </span>
              ) : null}
            </a>
          </li>
        ))}
      </ul>
      {limit ? (
        <div className="mt-3 text-right">
          <Link
            href="/news"
            data-index-nav=""
            className="text-[11px] tracking-[0.08em] text-text-secondary underline underline-offset-4"
          >
            {copy.all}
          </Link>
        </div>
      ) : null}
    </section>
  );
}
