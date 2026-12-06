/**
 * 「このチェーンを扱った記事」の判定 (fs を読まない純関数)。
 * ASCII だけの名前・別名 (ALGO・ETH・APT・TON …) は、語の境界で大文字小文字を区別して探す。
 * 部分一致だと algorithm / Ethics / adapt / Washington に当たるため。
 * 日本語を含む名前・別名は従来どおり部分一致。
 */
const ASCII_ONLY = /^[\x20-\x7e]+$/;

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesNeedle(title: string, needle: string): boolean {
  if (!ASCII_ONLY.test(needle)) return title.includes(needle);
  // 前後が英数字・アンダースコアでないこと (日本語の文字は境界として扱う)
  return new RegExp(`(?<![A-Za-z0-9_])${escapeRegExp(needle)}(?![A-Za-z0-9_])`).test(title);
}

export function matchesChain(title: string, chain: { nameJa: string; aliases: readonly string[] }): boolean {
  return [chain.nameJa, ...chain.aliases].some((needle) => matchesNeedle(title, needle));
}
