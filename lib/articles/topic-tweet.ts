const STATUS_RE =
  /https?:\/\/(?:www\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/status(?:es)?\/(\d+)/g;

// 自社アカウントのポストは「外部一次ソース」でない (SIPO Phase 1 と同判断)。
// livemakerscom = 2026-09-11 改名後の LiveMakers (旧 @SITIONjp)
const OWN_HANDLES = new Set(["sitionjp", "livemakerscom", "sipo_tokyo", "lifemakerscom"]);

export type TopicTweet = { id: string; handle: string };

/**
 * 本文で最初に現れる外部アカウントの X 投稿の ID と投稿者 (無ければ null)。
 * 記事の肝ツイート 1 本をリード直後に埋め込むための決定論選定
 * (2026-08-14 田平氏 GO — 3 サイト展開の Phase 2)。
 */
export function extractTopicTweet(body: string): TopicTweet | null {
  for (const m of body.matchAll(STATUS_RE)) {
    if (OWN_HANDLES.has(m[1].toLowerCase())) continue;
    return { id: m[2], handle: m[1] };
  }
  return null;
}
