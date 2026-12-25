/**
 * テーマ (ライト / ダーク) の決め方 (2026-12-03 田平氏 GO・A 案 = 端末の設定に従う)。
 *
 * - 「Light / Dark」を押したことがある人 = 保存した色 (localStorage の lmk-theme) を使う
 * - 押したことがない人 = 端末の設定 (prefers-color-scheme) に従う。iPhone・Mac の
 *   「自動」なら日没でダークになる
 * - 「Auto」を押した人 = 保存した色を消し、押したことがない人と同じ扱いに戻す
 *   (2026-12-25 田平氏 GO)
 * - ページを開いたまま端末が切り替わったら追う (保存した色がない人だけ)
 * - JS が動かない・matchMedia が無い = ライト (属性なし = ライトが既定)
 *
 * 最初の描画の前に動かすため、<body> の先頭に文字列のまま埋め込む。
 * ボタン (components/ui/ThemeToggle.tsx) は、いまの色ではなく選んだもの
 * (Auto / Light / Dark) を示す。
 */
export type ThemeName = "light" | "dark";

export const THEME_STORAGE_KEY = "lmk-theme";

/** 保存が使えないブラウザで、押した色をそのページの間だけ <html> に控える属性。 */
export const THEME_CHOICE_ATTRIBUTE = "data-theme-choice";

const asTheme = (value: string | null): ThemeName | null =>
  value === "light" || value === "dark" ? value : null;

/** 押して選んだ色。押したことがない・Auto に戻したときは null。 */
export function readStoredTheme(): ThemeName | null {
  try {
    return asTheme(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return asTheme(document.documentElement.getAttribute(THEME_CHOICE_ATTRIBUTE));
  }
}

/** 端末の設定がダークか。matchMedia が無いときは false (= ライト)。 */
export function prefersDarkDevice(): boolean {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  );
}

export const THEME_INIT_SCRIPT =
  `try{var d=document.documentElement,` +
  `m=typeof window.matchMedia==="function"?window.matchMedia("(prefers-color-scheme: dark)"):null;` +
  `var a=function(){var s=null;try{s=localStorage.getItem("${THEME_STORAGE_KEY}")}catch(e){s=d.getAttribute("${THEME_CHOICE_ATTRIBUTE}")}` +
  `if(s==="dark"||(s!=="light"&&m&&m.matches))d.setAttribute("data-theme","dark");` +
  `else d.removeAttribute("data-theme")};` +
  `a();if(m&&m.addEventListener)m.addEventListener("change",a)}catch(e){}`;
