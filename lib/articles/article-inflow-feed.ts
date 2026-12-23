import "server-only";

import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { cache } from "react";

import {
  getAllArticles,
  getArticleBody,
} from "@/lib/articles/article-model";
import {
  buildArticleInflowPublicCatalog,
  buildArticleInflowPreviewCatalog,
  calculateArticleBodyChecksum,
  isSafeArticleInflowBody,
  parseArticleInflowFeed,
  type ArticleInflowFeed,
  type ArticleInflowPublicCatalog,
  type ArticleInflowPreviewArticle,
  type ArticleInflowPreviewCatalog,
} from "@/lib/articles/article-inflow-contract";
import {
  parseArticleInflowBody,
  parseArticleInflowCatalog,
  type ArticleInflowSource,
} from "@/lib/articles/article-inflow-validation.mjs";
import { fetchArticleRecord, isArticleInflowV2Enabled } from "@/lib/articles/article-inflow-v2";
import { stripUnverifiedThumbnails } from "@/lib/articles/thumbnail-verification";

export const ARTICLE_INFLOW_FEED_ENV_KEY = "LIVEMAKERS_ARTICLE_INFLOW_FEED_URL";
export const ARTICLE_INFLOW_PREVIEW_FLAG_ENV_KEY = "LIVEMAKERS_ARTICLE_INFLOW_PREVIEW_ENABLED";
export const ARTICLE_INFLOW_PRODUCTION_FEED_ENV_KEY =
  "LIVEMAKERS_ARTICLE_INFLOW_PRODUCTION_FEED_URL";
// FEEDSPLIT T7: 設定されている時だけ catalog v1 (本文なし・data cache 内) を
// 正とし、v0 feed は fallback に回る。未設定なら従来どおり v0 のみ
export const ARTICLE_INFLOW_PRODUCTION_CATALOG_ENV_KEY =
  "LIVEMAKERS_ARTICLE_INFLOW_PRODUCTION_CATALOG_URL";
export const ARTICLE_INFLOW_PUBLIC_FLAG_ENV_KEY = "LIVEMAKERS_ARTICLE_INFLOW_PUBLIC_ENABLED";

export interface ArticleInflowPreviewDetail {
  article: ArticleInflowPreviewArticle;
  body: string;
  declaredBodyChecksum: string;
  renderedBodyChecksum: string;
}
export type ArticleInflowPublicDetail = ArticleInflowPreviewDetail;
export { isSafeArticleInflowBody };

export function isArticleInflowPreviewEnabled(): boolean {
  const value = process.env[ARTICLE_INFLOW_PREVIEW_FLAG_ENV_KEY];
  return value === "1" || value === "true";
}

export function isArticleInflowPublicEnabled(): boolean {
  const value = process.env[ARTICLE_INFLOW_PUBLIC_FLAG_ENV_KEY];
  return value === "1" || value === "true";
}

/**
 * 2026-08-23 (田平氏 GO): one bounded retry before the repository-only
 * degrade — same posture as the terminal feed (#106). Right after the #107
 * deploy (14:47–14:53 JST) only the article feed failed to load while the
 * Blob payload and this loader were verified sound; /ja pinned the
 * repository-only render in ISR for 5 minutes and a fresh /en prerender at
 * 14:51 failed the same way — the fourth "先祖返り" read of a transient fetch
 * (8/10, 8/11, 8/23 ×2, all right after deploys). Only fetch-level failures
 * (thrown error, non-ok status, unreadable body) retry; a payload the
 * contract rejects is returned as null immediately because it will not
 * change on retry. The failure reason is included in the warning so Vercel
 * runtime logs can tell the failure modes apart. Two attempts × the
 * per-attempt timeout stay inside the route budget (the terminal feed fetch
 * runs in parallel, not in series).
 */
export const ARTICLE_INFLOW_FEED_FETCH_ATTEMPTS = 2;
export const ARTICLE_INFLOW_FEED_FETCH_TIMEOUT_MS = 4_000;

/**
 * 2026-08-23 (田平氏 GO 案 B): in-process memo + single-flight.
 *
 * The production feed (1.67MB, 148 articles with bodies) exceeds the Next.js
 * fetch-cache per-item limit — `incremental-cache` rejects items whose
 * JSON.stringify (body stored as base64, ×4/3 ≈ 2.22MB) is over 2MB, logged
 * on Vercel as "Failed to set Next.js data cache … items over 2MB can not be
 * cached". So `next: { revalidate: 3600 }` below never applied to this feed:
 * every render of every page that loads the catalog re-downloaded 1.67MB
 * from Blob. Right after a deploy / the hourly revalidate, dozens of article
 * pages re-render at once → dozens of concurrent 1.67MB downloads → some
 * fail → `repository_only` (the "先祖返り" read on 8/10, 8/11, 8/23 ×2).
 *
 * This memo keeps the last validated feed per (url, environment) in module
 * scope for ARTICLE_INFLOW_FEED_MEMO_TTL_MS and collapses concurrent calls
 * into one in-flight load, so a warm Fluid instance downloads the feed once
 * per window instead of once per render. Failures (null) are never memoized.
 * The TTL is deliberately short (2 minutes, not the 5-minute ISR window):
 * the site-first publish path pushes an on-demand revalidate right after a
 * new article lands, and a long memo would hold the previous catalog on
 * warm instances. The structural fix (split the feed into a body-less
 * catalog + per-article bodies) is a separate gate.
 *
 * 2026-09-22: the catalog (FEEDSPLIT, ~460KB) is NOT memoized — it fits the
 * data cache, and a shared memo defeats revalidatePath (see
 * fetchProductionArticleInflowFeed). Only the v0 feed (used when the catalog
 * env is unset) uses this memo at runtime.
 * 2026-10-26: the catalog grew to 1.6MB and no longer fits the data cache, so
 * it IS memoized during `next build` only (a one-off snapshot with no
 * revalidatePath).
 * 2026-10-27: at runtime the catalog shares an in-flight fetch only
 * (fetchCatalogInFlightShared) — a settled result is never reused.
 */
export const ARTICLE_INFLOW_FEED_MEMO_TTL_MS = 120_000;

interface InflowFeedMemoEntry {
  at: number;
  feed: ArticleInflowSource;
}

const inflowFeedMemo = new Map<string, InflowFeedMemoEntry>();
const inflowFeedInFlight = new Map<string, Promise<ArticleInflowSource | null>>();
const catalogInFlight = new Map<string, Promise<ArticleInflowSource | null>>();
const catalogFailedAt = new Map<string, number>();

/**
 * 2026-12-22 (費用): 最後に読めたカタログと、その版の印 (ETag)。
 *
 * カタログ (6.8MB・圧縮 1.3MB) はデータキャッシュに載らず、一覧ページの作り直しの
 * たびに Blob から丸ごと取り直していた (Blob 転送の大半)。次の取得では
 * `If-None-Match` に印を付け、変わっていなければ Blob は 304 (中身なし) を返すので、
 * 手元のカタログをそのまま使う。
 *
 * 9/22 に外した時間制の memo とは違う — **毎回かならず Blob に聞き**、304 のときだけ
 * 使う。古い版が残る幅は今までと同じ (Blob の配信側の max-age=300 だけ) で、
 * 新しい記事の 404 や取り下げた記事の焼き付きは増えない。
 */
interface CatalogSnapshot {
  etag: string;
  feed: ArticleInflowSource;
}
const catalogSnapshots = new Map<string, CatalogSnapshot>();

/** テスト用: memo と in-flight を破棄する。 */
export function resetArticleInflowFeedMemo(): void {
  inflowFeedMemo.clear();
  inflowFeedInFlight.clear();
  catalogInFlight.clear();
  catalogFailedAt.clear();
  catalogSnapshots.clear();
}

function memoKey(url: string, requiredEnvironment?: string): string {
  return `${requiredEnvironment ?? "any"}|${url}`;
}

async function loadValidatedArticleInflowFeedMemoized(
  url: string,
  fetcher: typeof fetch,
  requiredEnvironment?: ArticleInflowSource["environment"],
  parse: (raw: unknown) => ArticleInflowSource | null = parseArticleInflowFeed,
): Promise<ArticleInflowSource | null> {
  const key = memoKey(url, requiredEnvironment);
  const now = Date.now();
  const cached = inflowFeedMemo.get(key);
  if (cached && now - cached.at <= ARTICLE_INFLOW_FEED_MEMO_TTL_MS) {
    return cached.feed;
  }
  const inFlight = inflowFeedInFlight.get(key);
  if (inFlight) return inFlight;
  const load = fetchValidatedArticleInflowFeed(url, fetcher, requiredEnvironment, parse)
    .then((feed) => {
      if (feed) inflowFeedMemo.set(key, { at: Date.now(), feed });
      return feed;
    })
    .finally(() => {
      inflowFeedInFlight.delete(key);
    });
  inflowFeedInFlight.set(key, load);
  return load;
}

/**
 * 2026-10-27: 実行時のカタログ取得は、同じインスタンスで進行中の取得に相乗りする。
 * カタログ (1.6MB) はデータキャッシュに載らないので、同時に走る作り直しがそれぞれ
 * Blob へ取りに行き、403 の時間帯は失敗を数倍に増やしていた (本番ログ)。
 * 取得が終わったら結果は捨てる — 9/22 の焼き付き (終わった結果を 120 秒使い回した)
 * は起きない。相乗りで古くなりうる幅は取得中の 1 秒前後で、Blob 側のキャッシュ
 * (max-age=300) より小さい。
 *
 * 失敗だけは ARTICLE_INFLOW_CATALOG_FAILURE_HOLD_MS の間覚えて、Blob へ行かずに
 * すぐ失敗を返す。記事ページの作り直しが失敗すると、Next.js は 500 用の描画で
 * generateMetadata をもう一度呼ぶ (React の cache をまたぐ別の描画) ため、
 * 失敗 1 回で Blob に 2 回当たっていた (手元の再現)。失敗は中身を持たないので、
 * 覚えても古い記事は出ない。戻るのが最大でこの秒数だけ遅れる。
 */
export const ARTICLE_INFLOW_CATALOG_FAILURE_HOLD_MS = 10_000;

function fetchCatalogInFlightShared(
  url: string,
  fetcher: typeof fetch,
): Promise<ArticleInflowSource | null> {
  const inFlight = catalogInFlight.get(url);
  if (inFlight) return inFlight;
  const failedAt = catalogFailedAt.get(url);
  if (
    failedAt !== undefined &&
    Date.now() - failedAt < ARTICLE_INFLOW_CATALOG_FAILURE_HOLD_MS
  ) {
    return Promise.resolve(null);
  }
  const load = fetchValidatedArticleInflowFeed(
    url, fetcher, "production", parseArticleInflowCatalog, catalogSnapshots,
  ).then((feed) => {
    if (feed === null) catalogFailedAt.set(url, Date.now());
    else catalogFailedAt.delete(url);
    return feed;
  }).finally(() => {
    catalogInFlight.delete(url);
  });
  catalogInFlight.set(url, load);
  return load;
}

function describeFailure(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
}

export const ARTICLE_INFLOW_CATALOG_REVALIDATE_SECONDS = 21600;

async function fetchValidatedArticleInflowFeed(
  url: string,
  fetcher: typeof fetch,
  requiredEnvironment?: ArticleInflowSource["environment"],
  parse: (raw: unknown) => ArticleInflowSource | null = parseArticleInflowFeed,
  // 渡したときだけ「変わっていなければ送らない」取得にする (実行時のカタログ)
  snapshots?: Map<string, CatalogSnapshot>,
): Promise<ArticleInflowSource | null> {
  let lastFailure = "unknown";
  const snapshot = snapshots?.get(url);
  for (
    let attempt = 1;
    attempt <= ARTICLE_INFLOW_FEED_FETCH_ATTEMPTS;
    attempt += 1
  ) {
    try {
      const response = await fetcher(url, {
        headers: snapshot
          ? { Accept: "application/json", "If-None-Match": snapshot.etag }
          : { Accept: "application/json" },
        // ISR cost doctrine (2026-08-21 田平氏 GO): 300s data cache が
        // 全記事ページの実効 ISR 間隔を 5 分へ引き戻し、ISR Writes 42万回/11日
        // + Fluid CPU 38h の主因になっていた。鮮度は公開レーンの on-demand
        // revalidate (push purge) が担うため 3600s で読者影響なし。
        // 段 1 (2026-11-12 入れ直し): ここの値は一覧系ページの作り直し間隔の
        // 上限になる (カタログは 2MB を超えて保存されないが、値は効く)。一覧系の
        // 6 時間に合わせる。鮮度は公開の合図と 1 時間ごとの cron (ARTICLE_LISTING_ROUTES) が担う
        next: { revalidate: ARTICLE_INFLOW_CATALOG_REVALIDATE_SECONDS },
        signal: AbortSignal.timeout(ARTICLE_INFLOW_FEED_FETCH_TIMEOUT_MS),
      });
      if (snapshot && response.status === 304) return snapshot.feed;
      if (!response.ok) {
        lastFailure = `status ${response.status}`;
      } else {
        const raw = await response.json();
        const feed = parse(raw);
        if (!feed || (requiredEnvironment && feed.environment !== requiredEnvironment)) {
          console.warn("[article-inflow] feed contract rejected; using repository-only content");
          return null;
        }
        // T1a (INFLOW-G2 D3): サムネは origin / atomic union / path checksum を
        // 検証し、通らない記事はサムネのみ剥がす (記事と feed は生存)。
        // bytes は取りに行かない (2026-10-17・照合は書き込み側の readback)
        const verified = stripUnverifiedThumbnails(feed);
        const etag = snapshots ? response.headers?.get("etag") : null;
        if (etag) snapshots?.set(url, { etag, feed: verified });
        return verified;
      }
    } catch (error) {
      lastFailure = describeFailure(error);
    }
    if (attempt < ARTICLE_INFLOW_FEED_FETCH_ATTEMPTS) {
      console.warn(
        `[article-inflow] feed fetch attempt ${attempt}/${ARTICLE_INFLOW_FEED_FETCH_ATTEMPTS} failed (${lastFailure}); retrying`,
      );
    }
  }
  console.warn(
    `[article-inflow] feed request failed after ${ARTICLE_INFLOW_FEED_FETCH_ATTEMPTS} attempts (${lastFailure}); using repository-only content`,
  );
  return null;
}

export async function fetchArticleInflowFeed(
  fetcher: typeof fetch = fetch,
): Promise<ArticleInflowSource | null> {
  const url = process.env[ARTICLE_INFLOW_FEED_ENV_KEY];
  if (!url) return null;
  return loadValidatedArticleInflowFeedMemoized(url, fetcher);
}

export async function fetchProductionArticleInflowFeed(
  fetcher: typeof fetch = fetch,
): Promise<ArticleInflowSource | null> {
  if (!isArticleInflowPublicEnabled()) return null;
  // FEEDSPLIT T7: catalog v1 が設定されていればそれだけを正とする。
  // 2026-10-27: 取得失敗時の v0 feed への fallback は撤去した。v0 も同じ Blob に
  // あり、カタログが 403 のときは v0 も 403 で、失敗 1 回につき Blob へ 2 倍
  // 当たっていただけだった (本番ログ・手元の再現)。失敗は null を返し、
  // 呼び出し側 (loadProductionArticleInflowFeed) が前のページを保つ
  const catalogUrl = process.env[ARTICLE_INFLOW_PRODUCTION_CATALOG_ENV_KEY];
  if (catalogUrl) {
    // 2026-09-22: catalog は memo しない。~460KB で data cache (2MB 上限) に
    // 載るので memo の元の理由 (1.8MB の v0 を毎描画ダウンロード) が無い。
    // 逆に memo はインスタンス内の全描画で共有され revalidate で消えないため、
    // revalidatePath で再生成した記事ページが別ページの読んだ旧 catalog を使い、
    // 新記事 404・取り下げ記事 200 が焼き付いた (9/22 14:30 / 14:56 実測)。
    // data cache 経由なら再生成された path の implicit tag で旧 entry を捨てられる
    // 2026-10-26: ただし catalog は 1.6MB に育ち data cache にも載らなくなった
    // (キャッシュ用の形で 2.17MB)。`next build` では約 1,000 ページがページごとに
    // 取りに行き、Blob に 403 で拒否されてトップが repository-only で焼かれていた。
    // ビルドは 1 回きりの snapshot で revalidatePath も来ないので、ビルド中だけ
    // memo + single-flight で取得をプロセスあたり 1 回に絞る。実行時は進行中の
    // 取得への相乗りだけ (fetchCatalogInFlightShared)
    return process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD
      ? loadValidatedArticleInflowFeedMemoized(
          catalogUrl, fetcher, "production", parseArticleInflowCatalog)
      : fetchCatalogInFlightShared(catalogUrl, fetcher);
  }
  const url = process.env[ARTICLE_INFLOW_PRODUCTION_FEED_ENV_KEY];
  if (!url) return null;
  return loadValidatedArticleInflowFeedMemoized(url, fetcher, "production");
}

export const ARTICLE_INFLOW_BODY_FETCH_TIMEOUT_MS = 4_000;

/**
 * 本文の取得の結果。"rejected" = 取れたが契約に合わない (retry しても変わらない・
 * その記事は「見つからない」)。"unavailable" = 取れなかった (403・5xx・404・
 * タイムアウト・読めない JSON)。
 */
type ArticleInflowBodyResult =
  | { kind: "found"; body: string }
  | { kind: "rejected" }
  | { kind: "unavailable" };

/**
 * FEEDSPLIT T7: body blob は content-addressed (URL に checksum) で不変 —
 * force-cache で恒久キャッシュしてよい。1 記事 ~5-20KB なので data cache の
 * 2MB 上限とは無縁。失敗はその 1 記事の詳細だけに留まり、catalog と
 * 一覧は生存する (v0 の「1 記事の欠陥が feed 全体を落とす」より故障半径が狭い)。
 *
 * 2026-11-09: 取れなかった (403 など) ときは "unavailable" を返し、呼び側で
 * 作り直しを中断する。以前は notFound (404) に落としていて、その 404 が ISR に
 * 1 時間残った。10/24〜26 に Googlebot が新しい記事で 404 を約 190 回受け、
 * 新しい記事のクロールが止まった (sition-core
 * 08_DOCS/reports/growth/2026-11-09-lvm-google-impressions-drop-root-cause.md)。
 * 本文の Blob の 404 も "unavailable" に入れる — 記録がある記事の本文が
 * 無いのは公開直後の配信の遅れか不整合で、「記事が無い」ではない。
 */
async function fetchArticleInflowBody(
  bodyUrl: string,
  expected: { slug: string; bodyChecksum: string },
  fetcher: typeof fetch = fetch,
): Promise<ArticleInflowBodyResult> {
  let lastFailure = "unknown";
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const response = await fetcher(bodyUrl, {
        headers: { Accept: "application/json" },
        cache: "force-cache",
        signal: AbortSignal.timeout(ARTICLE_INFLOW_BODY_FETCH_TIMEOUT_MS),
      });
      if (response.ok) {
        const body = parseArticleInflowBody(await response.json(), expected);
        if (body === null) {
          // contract 拒否は retry しても変わらない
          console.warn(
            `[article-inflow] body blob rejected for slug=${expected.slug}`);
          return { kind: "rejected" };
        }
        return { kind: "found", body };
      }
      lastFailure = `status ${response.status}`;
    } catch (error) {
      // fetch レベルの失敗 (タイムアウト・読めない JSON) のみ retry 対象
      lastFailure = error instanceof Error ? error.name : String(error);
    }
  }
  console.warn(
    `[article-inflow] body fetch failed for slug=${expected.slug} (${lastFailure})`);
  return { kind: "unavailable" };
}

export async function loadArticleInflowPreviewCatalog(): Promise<ArticleInflowPreviewCatalog> {
  return buildArticleInflowPreviewCatalog(getAllArticles(), await fetchArticleInflowFeed());
}

/**
 * 2026-10-26 (PR-A): 本番の記事フィードが実行時に取れなかったことを表す。
 * Vercel 上ではカタログ (1.6MB・データキャッシュに載らない) の取得が 1 日中
 * たびたび 403 で拒否されている (ランタイムログ)。取れなかった作り直しを
 * リポジトリ内の記事だけで描くと、その古いページがキャッシュされて次の
 * 作り直しまで残る (2026-10-26 21:46 の /ja)。このエラーで作り直しを中断すると、
 * Next.js は前の正常なページを出し続ける。
 */
export class ArticleInflowUnavailableError extends Error {
  constructor() {
    super("production article feed unavailable; keeping the previous render");
    this.name = "ArticleInflowUnavailableError";
  }
}

/**
 * 取れなかったときの扱い。"throw" (既定) = 作り直しを中断して前のページを保つ。
 * "degrade" = リポジトリ内の記事だけで描く (リクエストごとに描く検索ページ用)。
 */
export type ArticleInflowUnavailablePolicy = "throw" | "degrade";

// 2026-10-26 (PR-A): 1 回の作り直し (1 リクエスト) の中では本番フィードを 1 回だけ
// 取る。layout・page・generateMetadata・未来アトラスの判定がそれぞれ読んでいて、
// 1 回の作り直しでカタログを約 3 回取っていた。React の cache はリクエストを
// またがないので、9/22 の「古いカタログの焼き付き」(プロセス内 memo) は起きない
const fetchProductionArticleInflowFeedForRequest = cache(() =>
  fetchProductionArticleInflowFeed());

function productionFeedConfigured(): boolean {
  return isArticleInflowPublicEnabled() && Boolean(
    process.env[ARTICLE_INFLOW_PRODUCTION_CATALOG_ENV_KEY] ||
      process.env[ARTICLE_INFLOW_PRODUCTION_FEED_ENV_KEY],
  );
}

/**
 * 実行時の本番フィード (1 リクエスト 1 回)。取れなければ既定でエラーにする。
 * ビルド中は従来どおり null (リポジトリ内の記事で作る) — ビルドを落とすより、
 * 次の作り直しで直る prerender のほうがよい。
 */
export async function loadProductionArticleInflowFeed(
  onUnavailable: ArticleInflowUnavailablePolicy = "throw",
): Promise<ArticleInflowSource | null> {
  const feed = await fetchProductionArticleInflowFeedForRequest();
  if (
    feed === null &&
    onUnavailable === "throw" &&
    productionFeedConfigured() &&
    process.env.NEXT_PHASE !== PHASE_PRODUCTION_BUILD
  ) {
    throw new ArticleInflowUnavailableError();
  }
  return feed;
}

export async function loadPublicArticleInflowCatalog(
  options: { onUnavailable?: ArticleInflowUnavailablePolicy } = {},
): Promise<ArticleInflowPublicCatalog> {
  return buildArticleInflowPublicCatalog(
    getAllArticles(),
    await loadProductionArticleInflowFeed(options.onUnavailable),
  );
}

async function loadArticleInflowDetail(
  catalog: ArticleInflowPreviewCatalog,
  slug: string,
  locale: "ja" | "en",
): Promise<ArticleInflowPreviewDetail | null> {
  const article = catalog.articles.find((candidate) => candidate.articleId === slug);
  if (!article) return null;
  return loadDetailForArticle(article, slug, locale);
}

/**
 * 取れなかったときは null (notFound = 404) にせず、作り直しを中断する。
 * 404 は ISR に残り、Google は新しい URL の 404 を処理せずクロールを減らす。
 * 中断した描画は 500 になるがキャッシュされず、前の正常なページがあればそれが
 * 出続ける (#318)。Next.js 16 のページは 503 を返せない (404/401/403/
 * リダイレクト/500 だけ) — Google は 500 と 503 を同じに扱う (クロールを
 * 一時的に減らし、URL はすぐには外さない)。ビルド中は従来どおり null。
 */
function articleInflowUnavailable(): null {
  if (process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD) return null;
  throw new ArticleInflowUnavailableError();
}

async function loadInflowBody(article: ArticleInflowPreviewArticle): Promise<string | null> {
  if (article.inflowBody != null) return article.inflowBody;
  if (!article.bodyUrl || !article.declaredBodyChecksum) return null;
  const result = await fetchArticleInflowBody(article.bodyUrl, {
    slug: article.articleId,
    bodyChecksum: article.declaredBodyChecksum,
  });
  if (result.kind === "found") return result.body;
  if (result.kind === "rejected") return null;
  return articleInflowUnavailable();
}

async function loadDetailForArticle(
  article: ArticleInflowPreviewArticle,
  slug: string,
  locale: "ja" | "en",
): Promise<ArticleInflowPreviewDetail | null> {
  const body = article.source === "inflow"
    ? await loadInflowBody(article)
    : getArticleBody(slug, locale);
  if (body == null) return null;
  const renderedBodyChecksum = calculateArticleBodyChecksum(body);
  return {
    article,
    body,
    declaredBodyChecksum: article.declaredBodyChecksum ?? renderedBodyChecksum,
    renderedBodyChecksum,
  };
}

export async function loadArticleInflowPreviewDetail(
  slug: string,
  locale: "ja" | "en",
): Promise<ArticleInflowPreviewDetail | null> {
  return loadArticleInflowDetail(await loadArticleInflowPreviewCatalog(), slug, locale);
}

export async function loadPublicArticleInflowDetail(
  slug: string,
  locale: "ja" | "en",
): Promise<ArticleInflowPublicDetail | null> {
  if (isArticleInflowV2Enabled()) return loadPublicArticleDetailV2(slug, locale);
  return loadArticleInflowDetail(await loadPublicArticleInflowCatalog(), slug, locale);
}

/**
 * 段 2a (2026-10-27): v1 カタログ (1.6MB) を読まずに、記事 1 本の記録から描く。
 * リポジトリの記事が優先 (v1 と同じ)。記録が 404・取り下げ → null (notFound)。
 * 取れない (403 など) → 前のページを保つ (ビルド中は null)。
 */
async function loadPublicArticleDetailV2(
  slug: string,
  locale: "ja" | "en",
): Promise<ArticleInflowPublicDetail | null> {
  const repository = getAllArticles().find((candidate) => candidate.articleId === slug);
  if (repository) {
    return loadDetailForArticle(
      { ...repository, href: `/articles/${repository.articleId}`, source: "repository" },
      slug,
      locale,
    );
  }
  const record = await fetchArticleRecord(slug);
  if (record.kind === "missing") return null;
  if (record.kind === "unavailable") return articleInflowUnavailable();
  return loadDetailForArticle(record.article, slug, locale);
}
