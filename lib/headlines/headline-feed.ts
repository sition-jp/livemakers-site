/**
 * 各社の報道を 1 行で伝える欄の材料。Mac 側が Vercel Blob に置く headlines.public.json を読む。
 * まだ置かれていないとき・読めないときは空 (トップの欄は枠ごと出ない)。
 */
export interface Headline {
  id: string;
  headline: string;
  detail: string;
  source: string;
  url: string;
  publishedAtJst: string;
}

const SCHEMA = "livemakers_headlines_v1";
const MAX_AGE_MS = 48 * 60 * 60 * 1000;
const POST_URL = /^https:\/\/x\.com\/[A-Za-z0-9_]+\/status\/\d+$/;
const JST_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?\+09:00$/;

/** 市場データ (LIVEMAKERS_TERMINAL_FEED_URL) と同じ置き場所にある */
export function headlineFeedUrl(terminalFeedUrl: string | undefined): string | null {
  if (!terminalFeedUrl || !URL.canParse(terminalFeedUrl)) return null;
  return new URL("/livemakers/headlines.public.json", terminalFeedUrl).href;
}

function isHeadline(value: unknown): value is Headline {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.id === "string" &&
    typeof row.headline === "string" &&
    row.headline !== "" &&
    typeof row.detail === "string" &&
    typeof row.source === "string" &&
    typeof row.url === "string" &&
    POST_URL.test(row.url) &&
    typeof row.publishedAtJst === "string" &&
    JST_TIME.test(row.publishedAtJst)
  );
}

export function readHeadlines(payload: unknown, now: Date): Headline[] {
  const feed = payload as { schema?: unknown; items?: unknown } | null;
  if (feed?.schema !== SCHEMA || !Array.isArray(feed.items)) return [];
  return feed.items
    .filter(isHeadline)
    .filter((row) => now.getTime() - Date.parse(row.publishedAtJst) <= MAX_AGE_MS)
    .sort((a, b) => Date.parse(b.publishedAtJst) - Date.parse(a.publishedAtJst));
}
