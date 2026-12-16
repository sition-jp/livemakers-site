import { revalidateTag } from "next/cache";

import { CRON_SECRET_ENV_KEY, decideListingRefresh, pageRouteTag } from "@/lib/revalidate";

export const dynamic = "force-dynamic";

/**
 * 1 時間ごとの一覧の作り直し (2026-12-16・田平氏 GO「A と B を直して」)。
 * about・特集・動画一覧・棚などは「最新記事」の欄や記事の題を持つが、記事の公開で
 * 本体は変わらない。公開の合図のたびに作り直すと 1 日数百回の書き込みになるので、
 * ここで 1 時間に 1 回まとめて作り直す (欄の遅れは最大 1 時間)。
 * 古いページを出しながら裏で作り直す (作り直しに失敗しても前のページが残る)。
 * env CRON_SECRET 未設定なら常に 404 (inert)。
 */
export async function GET(request: Request) {
  const decision = decideListingRefresh(
    process.env[CRON_SECRET_ENV_KEY],
    request.headers.get("authorization"),
  );
  if (!decision.ok) {
    return Response.json(
      { ok: false, reason: decision.reason },
      { status: decision.status },
    );
  }
  for (const route of decision.routes ?? []) {
    revalidateTag(pageRouteTag(route), "max");
  }
  return Response.json({ ok: true, routes: decision.routes ?? [] });
}
