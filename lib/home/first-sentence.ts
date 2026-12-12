/**
 * 日本語の要約から最初の 1 文だけを取り出す (2026-12-12 田平氏 GO・トップの
 * 12指標の行)。要約全文は 70〜100 字で 2 行に収まらず途中で切れるため。
 * 句点の直後が閉じ括弧なら引用の途中なので、そこでは切らない。
 */
export function firstSentenceJa(text: string | undefined): string | undefined {
  const trimmed = text?.trim();
  if (!trimmed) return undefined;
  return /^[\s\S]*?。(?![」』）])/.exec(trimmed)?.[0] ?? trimmed;
}
