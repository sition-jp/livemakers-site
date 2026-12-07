/**
 * 量子耐性化の特集の slug。名前が決まったらここ 1 か所を直す。
 * fs を読まない小さなファイルに分けているのは、特集の定義 (features.ts) がブラウザ側の部品
 * (FeatureCards → promo → features) からも読まれるため。quantum-status.ts は node:fs を読むので
 * features.ts から直接は import しない。
 */
export const QUANTUM_FEATURE_SLUG = "quantum-crypto";
