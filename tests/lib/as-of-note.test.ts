import { describe, expect, it } from "vitest";

import { buildFeatureAsOfNote, statusFeatureForArticle } from "@/lib/features/as-of-note";
import { QUANTUM_CRYPTO } from "@/lib/features/features";

describe("状況表のある特集の記事の「いつ時点か」の箱", () => {
  it("量子の特集の回の記事は、状況表の特集を返す", () => {
    expect(
      statusFeatureForArticle({
        titleJa: "🔬 Deep Dive｜特集「量子と暗号資産＃1」ビットコインからQRLまで、19チェーンの量子対策の地図",
      })?.slug,
    ).toBe(QUANTUM_CRYPTO.slug);
  });

  it("状況表の無い特集 (予言) の回と、特集の外の記事では出さない", () => {
    expect(
      statusFeatureForArticle({ titleJa: "🔬 Deep Dive｜特集「2027年の予言＃3」何かの見出し" }),
    ).toBeNull();
    expect(statusFeatureForArticle({ titleJa: "📡 Signal｜量子計算機の新しい論文" })).toBeNull();
  });

  it("表の節へのリンクと、記事の公開日・表の更新日を組む", () => {
    expect(
      buildFeatureAsOfNote(QUANTUM_CRYPTO, { publishedAtJst: "2026-12-12T10:13:00+09:00" }, "2026-12-20"),
    ).toEqual({
      statusHref: "/features/quantum-crypto#status",
      articleDateJst: "2026-12-12",
      statusUpdatedJst: "2026-12-20",
    });
  });
});
