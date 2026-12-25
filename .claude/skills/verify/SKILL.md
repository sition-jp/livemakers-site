---
name: verify
description: "LiveMakers サイトの画面・部品・API (app components lib hooks proxy) を変えたとき、commit の前に画面を開いて確かめる。記事データ・文書・テストだけの変更では使わない。"
---

型の検査とテストは PR で自動で動く。ここでは、自動では分からない画面を見る。

1. `npm test -- <変えた所のテスト>` を動かす。
2. 画面を開く。worktree で `node_modules` がリンクなら `npx next dev --webpack -p <空いているポート>`、本体なら `npm run dev`。
3. 変えたページを見る。
   - 日本語 (`/ja/...`) と英語 (`/en/...`)
   - 幅 1280 と 390。390 では `document.documentElement.scrollWidth === clientWidth`
   - console のエラー 0・画像の欠け 0・リンク切れ 0
   - 同じ部品を使う別のページ 1 つ
4. 変える前と見た目が同じはずの所は、origin/main と並べて比べる。
5. 見たページと結果を言う。起動しなかったら、そのエラーを言う。

`npm run build` は記事の配信データを読みに行く。ルートの種類・metadata・キャッシュを変えたときだけ動かす。
