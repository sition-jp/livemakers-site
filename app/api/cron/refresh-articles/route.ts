import { revalidateTag } from "next/cache";

import { CRON_SECRET_ENV_KEY, decideArticleRefresh } from "@/lib/revalidate";

export const dynamic = "force-dynamic";

/**
 * 1 日 1 回の記事詳細の作り直し (2026-12-21・田平氏 GO「3 つとも直して」)。
 * 記事詳細に焼く前後リンクと棚の印を新しくする。前は refresh-home (1 日 6 回) が
 * 全記事ページを古くし、巡回が開くたびに作り直していた。
 * 古いページを出しながら裏で作り直す。env CRON_SECRET 未設定なら常に 404 (inert)。
 */
export async function GET(request: Request) {
  const decision = decideArticleRefresh(
    process.env[CRON_SECRET_ENV_KEY],
    request.headers.get("authorization"),
  );
  if (!decision.ok) {
    return Response.json(
      { ok: false, reason: decision.reason },
      { status: decision.status },
    );
  }
  for (const tag of decision.tags ?? []) {
    revalidateTag(tag, "max");
  }
  return Response.json({ ok: true, tags: decision.tags ?? [] });
}
