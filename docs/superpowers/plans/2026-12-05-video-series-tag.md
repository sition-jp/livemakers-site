# 動画のシリーズの札と wonder-01 の動画ページ Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 動画にシリーズの札（`未来の驚き #1`）とシリーズの一覧ページを足し、wonder-01 の動画ページを載せる。

**Architecture:** シリーズの名前・説明は `lib/video-series.ts` の 1 か所。video.json は `series: { id, number }` を持つだけ。札はカードと動画ページの見出しの行に出て `/videos/series/<id>` へ。シリーズの一覧ページは `VideoList` を見出し・説明・並びを差し替えて使う。

**Tech Stack:** Next.js (app router・next-intl)・zod・vitest + testing-library。

**Spec:** `docs/superpowers/specs/2026-12-05-video-series-tag-design.md`

## Global Constraints

- シリーズ id = `future-surprises`（未来の驚き）・`ai-robot-2050`（AI とロボットの 2050 年）
- 札の文字 = `<シリーズ名> #<number>`（例 `未来の驚き #1`）
- 回の名前の検査 = `^(ep\d{3}|[a-z]+-\d{2})$`
- シリーズの一覧 = `/videos/series/<id>`・`#1` から順・回が 1 本以上のシリーズだけ・`dynamicParams = false`・`revalidate = 21600`
- wonder-01: slug `wonder-01-quantum-bitcoin-keys`・episodeNumber 23・507 秒・4 章（00:00 / 00:54 / 03:25 / 06:09）・出典 15 件・YouTube `W55NLSkDDu8`・公開 `2026-12-05T13:14:26+09:00`
- 公開面の文は常体・売買をすすめない・仮説は仮説と書く

## Review Focus

1. カードの中でリンクが入れ子にならない（札は題のリンクの外）— Task 2 のテストで `a a` が無いことを見る
2. 知らないシリーズ id を video.json に書いたら読み込みで落ちる — Task 1 のテスト
3. 同じシリーズで番号が重なったら読み込みで落ちる — Task 1 のテスト
4. シリーズの一覧ページに、ほかのシリーズの回やシリーズなしの回が混ざらない — Task 1 の `getVideosInSeries` のテスト
5. 新しいページが ISR の間隔の決まり（isr-intervals のテスト）と sitemap から漏れない — Task 3

---

### Task 1: シリーズのデータと読み込み

**Files:** Create `lib/video-series.ts` · Modify `lib/videos.ts` · Test `tests/lib/videos.test.ts`

**Interfaces — Produces:**
- `VIDEO_SERIES: Record<VideoSeriesId, { nameJa: string; descriptionJa: string }>`・`type VideoSeriesId = "future-surprises" | "ai-robot-2050"`・`VIDEO_SERIES_IDS`
- `VideoMeta.series?: { id: VideoSeriesId; number: number }`
- `videoSeriesLabel(series: { id; number }): string` → `"未来の驚き #1"`
- `getVideosInSeries(id: VideoSeriesId, options?): Video[]`（number の小さい順）・`seriesWithVideos(options?): VideoSeriesId[]`

- [ ] テスト（失敗を見る）: `episodeId: "wonder-01"` を受ける / `"wonder01"` を落とす / 知らない `series.id` を落とす / 同じシリーズで同じ number の 2 本を落とす（`/duplicate series number/`）/ `getVideosInSeries` が number 順でほかを混ぜない / `videoSeriesLabel({id:"future-surprises",number:1}) === "未来の驚き #1"`
- [ ] 実装 → 緑・`npx vitest run tests/lib/videos.test.ts`
- [ ] commit

### Task 2: 札（カードと動画ページ）とシリーズの一覧

**Files:** Modify `components/videos/VideoList.tsx`・`components/videos/VideoArticle.tsx`・`messages/ja.json`・`messages/en.json` · Create `app/[locale]/videos/series/[series]/page.tsx`・`components/videos/VideoSeriesTag.tsx` · Test `tests/components/videos/video-pages.test.tsx`

**Interfaces — Consumes:** Task 1 の全部。**Produces:** `VideoList` の props に `heading?: string`・`intro?: string`（無ければ今の文言）。`videoSeriesSlugParams(): Array<{ series: string }>`（`lib/static-params.ts`）。

- [ ] テスト（失敗を見る）: シリーズのある回のカードに `未来の驚き #1` のリンク（href `/videos/series/future-surprises`）があり、カードに `a a` が無く、`[data-video-card-link]` は題のリンクを指す / シリーズの無い回に札が無い / 動画ページの見出しの行に同じ札のリンク / `heading` を渡すと h1 がそれになる
- [ ] 実装: カード = アイキャッチのリンク（`tabIndex={-1}`・`aria-hidden`）→ 札の行（リンクの外）→ 題・要約のリンク（`data-video-card-link`）。シリーズのページ = h1 シリーズ名・説明・`getVideosInSeries`・`← 動画の一覧`。`generateMetadata` で題と説明
- [ ] 緑・`npx vitest run tests/components/videos`
- [ ] commit

### Task 3: sitemap・作り直しの合図・ISR の決まり

**Files:** Modify `app/sitemap.ts`・`lib/revalidate.ts`・`tests/app/isr-intervals.test.ts`・`tests/lib/revalidate.test.ts`・`tests/app/sitemap.test.ts`

- [ ] テスト（失敗を見る）: sitemap に `/ja/videos/series/future-surprises` / `ARTICLE_LISTING_ROUTES` に `/[locale]/videos/series/[series]` / isr-intervals の SIX_HOURS に新しいページ
- [ ] 実装 → 緑 → commit

### Task 4: wonder-01 と ep023 のデータ

**Files:** Create `content/videos/wonder-01-quantum-bitcoin-keys/{video.json,ja.md,sources.json}`・`public/thumbnails/video-wonder-01-quantum-bitcoin-keys.jpg` · Modify `content/videos/ep023-ai-robot-2050-entry/video.json`（`series: {id:"ai-robot-2050", number:1}`）· Test `tests/lib/videos.test.ts`

- [ ] テスト（失敗を見る）: wonder-01 が第 23 回・4 章の時刻・507 秒・出典 15 件・`W55NLSkDDu8`・シリーズ `未来の驚き #1`・最新の投稿になる / ep023 のシリーズ `AI とロボットの 2050 年 #1`。ep023 のテストの「最新の投稿になる」を外す
- [ ] sources.json = `node scripts/videos/sync-sources.mjs <lumen の episodes/wonder-01/script.yaml> wonder-01-quantum-bitcoin-keys`
- [ ] アイキャッチ = 動画の字のない 1 コマ（錠前と鍵）を jpg に
- [ ] ja.md = 台本の段落から（三つの問いと答えの表 → 章ごとの見出し）
- [ ] 緑（`npx vitest run`・`npx tsc --noEmit` は scratch tsconfig で）→ commit

### Task 5: ローカルで見る・PR

- [ ] `npm run dev` で `/ja/videos`・`/ja/videos/wonder-01-quantum-bitcoin-keys`・`/ja/videos/series/future-surprises` を開いて見る（スクリーンショット）
- [ ] push と PR は田平氏に聞いてから
