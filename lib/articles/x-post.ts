import { unstable_cache } from "next/cache";

import { decodeEntities, type FetchLike } from "@/lib/articles/link-preview";

/**
 * 記事の肝ツイート 1 本の中身を X の公開 oEmbed から取る (2026-12-22)。
 *
 * それまで使っていた react-tweet の取得口 (cdn.syndication.twimg.com/tweet-result) は
 * 2026-12-18〜19 ごろから全 ID に 403 を返す。X 自身の埋め込み部品を装う署名と
 * Origin を付ければ通るが、X が閉じた口なので使わない。oEmbed は X が公開している
 * 埋め込み用の口で、認証も費用も要らない。本文と投稿者だけが返り、画像・動画・
 * いいね数は返らない。
 *
 * 解析後の値だけを unstable_cache で 7 日持つ。取得に失敗したときは投げる —
 * 初回なら保存されず、保存済みなら Next が前の内容を返し続ける。期限はページの
 * revalidate (1 日) より長くする (短いとページの作り直しがそこまで早まる)。
 */
export type XPost = {
  url: string;
  authorName: string;
  handle: string;
  /** 投稿の言語 (`lang` 属性用)。分からなければ null。 */
  lang: string | null;
  text: string;
  hasMedia: boolean;
};

/** missing = X が 404 を返した (削除・非公開化)。unavailable = 一時的に取れない。 */
export type XPostResult = { status: "ok"; post: XPost } | { status: "missing" } | { status: "unavailable" };

const OEMBED_URL = "https://publish.x.com/oembed";
const TIMEOUT_MS = 3000;
const REVALIDATE_SECONDS = 7 * 86400;

const PARAGRAPH_RE = /<p\b([^>]*)>([\s\S]*?)<\/p>/;
const LANG_RE = /\blang="([A-Za-z-]{2,10})"/;
// 画像・動画が付いた投稿は、本文の末尾にこの形のリンクが入る
const MEDIA_LINK_RE = /\s*pic\.(?:twitter|x)\.com\/\w+/g;

/** oEmbed の応答を表示用の値にする。想定外の形なら null。HTML は文字に落とし、そのまま描かない。 */
export function parseXPost(data: unknown): XPost | null {
  if (typeof data !== "object" || data === null) return null;
  const { url, author_name: authorName, html } = data as Record<string, unknown>;
  if (typeof url !== "string" || typeof authorName !== "string" || typeof html !== "string") return null;
  const handle = /^https:\/\/(?:x|twitter)\.com\/(\w{1,15})\/status\/\d+$/.exec(url)?.[1];
  const paragraph = PARAGRAPH_RE.exec(html);
  if (!handle || !paragraph) return null;
  const raw = decodeEntities(paragraph[2].replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]*>/g, ""));
  const text = raw.replace(MEDIA_LINK_RE, "").trim();
  return {
    url,
    authorName,
    handle,
    lang: LANG_RE.exec(paragraph[1])?.[1] ?? null,
    text,
    hasMedia: text !== raw.trim(),
  };
}

/** キャッシュされる中身。404 は決まった結果として返し、それ以外の失敗は投げる。 */
export async function loadXPost(id: string, fetchImpl: FetchLike = fetch): Promise<XPostResult> {
  const query = new URLSearchParams({ url: `https://x.com/i/status/${id}`, omit_script: "1" });
  const res = await fetchImpl(`${OEMBED_URL}?${query}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (res.status === 404) return { status: "missing" };
  if (!res.ok) throw new Error(`X oEmbed ${id}: status ${res.status}`);
  const post = parseXPost(await res.json());
  if (!post) throw new Error(`X oEmbed ${id}: unexpected response`);
  return { status: "ok", post };
}

/** 投げた失敗を unavailable に倒す (記事表示を止めない)。 */
export function withUnavailable(
  load: (id: string) => Promise<XPostResult>,
): (id: string) => Promise<XPostResult> {
  return async (id) => {
    try {
      return await load(id);
    } catch (error) {
      console.error(error);
      return { status: "unavailable" };
    }
  };
}

/** 描画用 (TweetEmbed が使う)。 */
export const getXPost = withUnavailable(
  unstable_cache(async (id: string) => loadXPost(id), ["x-post"], { revalidate: REVALIDATE_SECONDS }),
);

const SNOWFLAKE_EPOCH_MS = 1288834974657;
const JST_OFFSET_MS = 9 * 3600 * 1000;

/** 投稿 ID に入っている投稿時刻から日本時間の日付 (YYYY-MM-DD)。2010 年より前の連番 ID は null。 */
export function xPostDateJst(id: string): string | null {
  const elapsed = Number(BigInt(id) >> BigInt(22));
  if (elapsed <= 0) return null;
  return new Date(SNOWFLAKE_EPOCH_MS + elapsed + JST_OFFSET_MS).toISOString().slice(0, 10);
}
