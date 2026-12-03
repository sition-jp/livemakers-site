import type { SVGProps } from "react";

/**
 * LiveMakers のマーク。
 * tile = ライムの角丸の四角 + 黒いマーク (app/icon.svg・X のアイコンと同じ形)。
 * ヘッダーはこの形 (田平氏 2026-12-01 選択・12-03 に正式版より先行して切り替え・ライト/ダーク共通)。
 * tile なし = currentColor の単色マーク (文字色に従う)。
 */
export function LogoMark({
  tile = false,
  ...props
}: SVGProps<SVGSVGElement> & { tile?: boolean }) {
  const ink = tile ? "#000000" : "currentColor";
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      focusable="false"
      {...(tile ? { "data-logo-tile": "" } : {})}
      {...props}
      aria-hidden="true"
    >
      {tile ? <rect width="64" height="64" rx="10" fill="#8AE617" /> : null}
      <path fill={ink} d="M14 12H24V42H48V52H14Z" />
      <circle cx="45" cy="19" r="7" fill={ink} />
      <circle cx="34.5" cy="29" r="4" fill={ink} />
      <circle cx="28.5" cy="37.5" r="2.6" fill={ink} />
    </svg>
  );
}
