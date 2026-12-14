import { headlineFeedUrl, readHeadlines, type Headline } from "@/lib/headlines/headline-feed";

// 20 分ごとに変わる一覧なので、ページ (ISR) には入れずブラウザから読む。
// CDN に 5 分だけ置く — ページの作り直しと ISR の書き込みは増えない
export const dynamic = "force-dynamic";

async function load(): Promise<Headline[]> {
  const url = headlineFeedUrl(process.env.LIVEMAKERS_TERMINAL_FEED_URL);
  if (!url) return [];
  try {
    const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(5000) });
    return response.ok ? readHeadlines(await response.json(), new Date()) : [];
  } catch {
    return [];
  }
}

export async function GET() {
  return Response.json(
    { items: await load() },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } },
  );
}
