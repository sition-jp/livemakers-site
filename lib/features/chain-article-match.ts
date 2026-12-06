/**
 * 「このチェーンを扱った記事」の判定 (fs を読まない純関数)。
 * ASCII だけの名前・別名 (ALGO・ETH・APT・TON …) は、語の境界で大文字小文字を区別して探す。
 * 部分一致だと algorithm / Ethics / adapt / Washington に当たるため。
 * 日本語を含む名前・別名は従来どおり部分一致。
 * 英語の名前と通貨の記号でも拾う。2 文字以下の日本語の名前 (ニア・スイ・トン) は
 * シニア・スイス・ワシントンに当たるので使わない (英字の名前・記号・別名で拾う)。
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

const SHORT_JA_NAME_MAX = 2;

export function matchesChain(
  title: string,
  chain: { nameJa: string; nameEn?: string; symbol?: string; aliases: readonly string[] },
): boolean {
  const useNameJa = ASCII_ONLY.test(chain.nameJa) || [...chain.nameJa].length > SHORT_JA_NAME_MAX;
  const needles = [
    ...(useNameJa ? [chain.nameJa] : []),
    ...(chain.nameEn ? [chain.nameEn] : []),
    ...(chain.symbol ? [chain.symbol] : []),
    ...chain.aliases,
  ];
  return needles.some((needle) => matchesNeedle(title, needle));
}
