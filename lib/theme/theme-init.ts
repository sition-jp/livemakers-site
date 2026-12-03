/**
 * テーマ (ライト / ダーク) の決め方 (2026-12-03 田平氏 GO・A 案 = 端末の設定に従う)。
 *
 * - 「Light / Dark」を押したことがある人 = 保存した色 (localStorage の lmk-theme) を使う
 * - 押したことがない人 = 端末の設定 (prefers-color-scheme) に従う。iPhone・Mac の
 *   「自動」なら日没でダークになる
 * - ページを開いたまま端末が切り替わったら追う (押したことがない人だけ)
 * - JS が動かない・matchMedia が無い = ライト (属性なし = ライトが既定)
 *
 * 最初の描画の前に動かすため、<body> の先頭に文字列のまま埋め込む。
 * ボタン (components/ui/ThemeToggle.tsx) は data-theme の変化を見て表示を合わせる。
 */
export type ThemeName = "light" | "dark";

export const THEME_STORAGE_KEY = "lmk-theme";

export const THEME_INIT_SCRIPT =
  `try{var d=document.documentElement,` +
  `m=typeof window.matchMedia==="function"?window.matchMedia("(prefers-color-scheme: dark)"):null;` +
  `var a=function(){var s=null;try{s=localStorage.getItem("${THEME_STORAGE_KEY}")}catch(e){}` +
  `if(s==="dark"||(s!=="light"&&m&&m.matches))d.setAttribute("data-theme","dark");` +
  `else d.removeAttribute("data-theme")};` +
  `a();if(m&&m.addEventListener)m.addEventListener("change",a)}catch(e){}`;
