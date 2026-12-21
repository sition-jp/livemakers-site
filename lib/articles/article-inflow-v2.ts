import "server-only";

import {
  mapInflowArticle,
  type ArticleInflowPublicArticle,
} from "@/lib/articles/article-inflow-contract";
import {
  ARTICLE_BLOB_ORIGIN,
  parseArticleFamilyIndex,
  parseArticleRail,
  parseArticleRecord,
  parseArticleTopicIndex,
  type ArticleInflowCatalogItem,
} from "@/lib/articles/article-inflow-validation.mjs";
import { isArticleTopic, type ArticleTopic } from "@/lib/articles/topics";
import { stripUnverifiedThumbnails } from "@/lib/articles/thumbnail-verification";

/**
 * カタログ v2 (段 2a・2026-10-27): 記事ページ用の小さなファイルを読む。
 *
 * 記事ページは v1 カタログ (1.6MB・データキャッシュの上限 2MB を保存の形で
 * 超える) を読まず、記事 1 本の記録だけを必須として読む。記録は期限なしで
 * 保存し (`force-cache`)、記事の合図 (`articleRecordTag`) でだけ消す —
 * Next.js 16 は期限切れの保存を作り直しの最中に取り直しを待つので
 * (patch-fetch.js:752)、時間で切れる保存では Blob の 403 の間に記事ページを
 * 守れない。Vercel のデータキャッシュはデプロイをまたいで残る。
 *
 * rail と前後リンクの一覧は「なくても描ける」もの。取れなければ null。
 * 計画: sition-core 08_DOCS/knowledge/plans/2026-10-27-lvm-catalog-v2-article-detail-plan.md
 */

export const ARTICLE_INFLOW_V2_BASE_URL_ENV_KEY = "LIVEMAKERS_ARTICLE_INFLOW_V2_BASE_URL";
const FETCH_ATTEMPTS = 2;
const FETCH_TIMEOUT_MS = 4_000;
// 段 1 (2026-11-12 入れ直し): rail・前後リンク・棚の一覧は記事詳細が読むので、
// ここの値が記事詳細の作り直し間隔の上限になる。記事詳細の 1 日に合わせ、
// cron (1 日 6 回) が ARTICLE_OPTIONAL_CACHE_TAG で合図して新しくする
export const OPTIONAL_REVALIDATE_SECONDS = 86400;
export const ARTICLE_OPTIONAL_CACHE_TAG = "lvm-article-optional";
// 2026-12-21: 記事詳細の HTML に焼く補助ファイル (前後リンク・棚の印) だけの印。
// ARTICLE_OPTIONAL_CACHE_TAG を共有していたので、cron が 1 日 6 回、全記事ページ
// (6,000 以上) を古くし、巡回が開くたびに作り直していた。こちらは 1 日 1 回だけ
// 合図する (`/api/cron/refresh-articles`)。新しい記事のページは公開の合図で作るので
// 遅れない。遅れるのは、直前の記事に付く「次の記事」のリンクだけ (最大 1 日)
export const ARTICLE_FRAME_CACHE_TAG = "lvm-article-frame";
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HREF_BASE = "/articles";
// 手元の確認 (Task 7) のための配信サーバーだけを Blob 以外に許す。
// 本番の値が localhost を指すことはない
const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost"]);

export type ArticleRecordResult =
  | { kind: "found"; article: ArticleInflowPublicArticle }
  | { kind: "missing" }
  | { kind: "unavailable" };

export type ArticleRail = {
  generatedAt: string;
  latest: ArticleInflowPublicArticle[];
  byFamily: Record<string, ArticleInflowPublicArticle[]>;
};

export type ArticleFamilyIndex = {
  family: string;
  items: { slug: string; title: string; publishedAt: string }[];
};

export type ArticleTopicIndex = {
  topic: ArticleTopic;
  generatedAt: string;
  articles: ArticleInflowPublicArticle[];
};

function v2BaseUrl(): string | null {
  const value = process.env[ARTICLE_INFLOW_V2_BASE_URL_ENV_KEY]?.replace(/\/+$/, "");
  if (!value) return null;
  if (value.startsWith(`${ARTICLE_BLOB_ORIGIN}/`)) return value;
  try {
    return LOCAL_HOSTS.has(new URL(value).hostname) ? value : null;
  } catch {
    return null;
  }
}

// article-inflow-feed.ts の ARTICLE_INFLOW_PUBLIC_FLAG_ENV_KEY と同じ値
// (同じ名前であることはテストで確かめる)。feed.ts は v2 を読むので、v2 から
// feed.ts を読むと互いを読み合う形になり、feed.ts を差し替えるテストで壊れる
const PUBLIC_FLAG_ENV_KEY = "LIVEMAKERS_ARTICLE_INFLOW_PUBLIC_ENABLED";

export function isArticleInflowV2Enabled(): boolean {
  const flag = process.env[PUBLIC_FLAG_ENV_KEY];
  return (flag === "1" || flag === "true") && v2BaseUrl() !== null;
}

export function articleRecordTag(slug: string): string {
  return `lvm-article-record:${slug}`;
}

export function familyFromSlug(slug: string): string | null {
  return /^(.+)-\d{8}-[0-9a-f]{8}$/.exec(slug)?.[1] ?? null;
}

function toArticle(item: ArticleInflowCatalogItem): ArticleInflowPublicArticle {
  const [verified] = stripUnverifiedThumbnails({ articles: [item] }).articles;
  return mapInflowArticle(verified, HREF_BASE);
}

/** 取得して JSON を返す。404 は "missing"、それ以外の失敗は null (2 回試す)。 */
async function fetchJson(
  url: string,
  init: RequestInit,
  fetcher: typeof fetch,
): Promise<unknown | "missing" | null> {
  let lastFailure = "unknown";
  for (let attempt = 1; attempt <= FETCH_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetcher(url, {
        ...init,
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (response.status === 404) return "missing";
      if (response.ok) return await response.json();
      lastFailure = `status ${response.status}`;
    } catch (error) {
      lastFailure = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    }
  }
  console.warn(`[article-inflow-v2] ${url} unavailable after ${FETCH_ATTEMPTS} attempts (${lastFailure})`);
  return null;
}

export async function fetchArticleRecord(
  slug: string,
  fetcher: typeof fetch = fetch,
): Promise<ArticleRecordResult> {
  const base = v2BaseUrl();
  if (!base) return { kind: "unavailable" };
  if (!SLUG_PATTERN.test(slug)) return { kind: "missing" };
  const payload = await fetchJson(
    `${base}/records/${slug}.json`,
    { cache: "force-cache", next: { tags: [articleRecordTag(slug)] } },
    fetcher,
  );
  if (payload === "missing") return { kind: "missing" };
  if (payload === null) return { kind: "unavailable" };
  const record = parseArticleRecord(payload);
  if (!record || record.environment !== "production") {
    console.warn(`[article-inflow-v2] record contract rejected for slug=${slug}`);
    return { kind: "unavailable" };
  }
  if ("withdrawn" in record) {
    return record.slug === slug ? { kind: "missing" } : { kind: "unavailable" };
  }
  if (record.article.slug !== slug) {
    console.warn(`[article-inflow-v2] record slug mismatch for slug=${slug}`);
    return { kind: "unavailable" };
  }
  return { kind: "found", article: toArticle(record.article) };
}

export async function fetchArticleRail(
  fetcher: typeof fetch = fetch,
): Promise<ArticleRail | null> {
  const base = v2BaseUrl();
  if (!base) return null;
  const payload = await fetchJson(
    `${base}/rail.json`,
    { next: { revalidate: OPTIONAL_REVALIDATE_SECONDS, tags: [ARTICLE_OPTIONAL_CACHE_TAG] } },
    fetcher,
  );
  const rail = payload && payload !== "missing" ? parseArticleRail(payload) : null;
  if (!rail || rail.environment !== "production") return null;
  return {
    generatedAt: rail.generated_at,
    latest: rail.latest.map(toArticle),
    byFamily: Object.fromEntries(
      Object.entries(rail.by_family).map(([family, items]) => [family, items.map(toArticle)]),
    ),
  };
}

export async function fetchArticleFamilyIndex(
  family: string,
  fetcher: typeof fetch = fetch,
): Promise<ArticleFamilyIndex | null> {
  const base = v2BaseUrl();
  if (!base || !SLUG_PATTERN.test(family)) return null;
  const payload = await fetchJson(
    `${base}/families/${family}.json`,
    { next: { revalidate: OPTIONAL_REVALIDATE_SECONDS, tags: [ARTICLE_FRAME_CACHE_TAG] } },
    fetcher,
  );
  const index = payload && payload !== "missing" ? parseArticleFamilyIndex(payload) : null;
  if (!index || index.environment !== "production" || index.family !== family) return null;
  return {
    family: index.family,
    items: index.items.map((item) => ({
      slug: item.slug,
      title: item.title,
      publishedAt: item.published_at,
    })),
  };
}

// 棚の一覧 (topics/<topic>.json)。なくても描ける — 取れなければ null。
// 公開の切り替えが切れていれば読まない (隠した記事へのリンクを棚・トップ・
// sitemap に残さない)。項目を記事の形にできなければ null (呼び側を 500 にしない)
export async function fetchArticleTopicIndex(
  topic: ArticleTopic,
  fetcher: typeof fetch = fetch,
  // 記事詳細だけが ARTICLE_FRAME_CACHE_TAG を渡す (読むページに付く印が変わる)
  cacheTag: string = ARTICLE_OPTIONAL_CACHE_TAG,
): Promise<ArticleTopicIndex | null> {
  const base = v2BaseUrl();
  if (!base || !isArticleInflowV2Enabled() || !isArticleTopic(topic)) return null;
  const payload = await fetchJson(
    `${base}/topics/${topic}.json`,
    { next: { revalidate: OPTIONAL_REVALIDATE_SECONDS, tags: [cacheTag] } },
    fetcher,
  );
  const index = payload && payload !== "missing" ? parseArticleTopicIndex(payload) : null;
  if (!index || index.environment !== "production" || index.topic !== topic) return null;
  let articles: ArticleInflowPublicArticle[];
  try {
    articles = index.items.map(toArticle);
  } catch (error) {
    console.warn(
      `[article-inflow-v2] topic ${topic} item rejected (${error instanceof Error ? error.message.slice(0, 200) : String(error)})`,
    );
    return null;
  }
  return { topic, generatedAt: index.generated_at, articles };
}
