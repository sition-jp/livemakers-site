/**
 * AI ボットなど、自動で来る相手の一覧 (2026-11-15 田平氏 GO)。
 *
 * - robots.txt で名指しするもの (`robots: true`) と、User-Agent から種別を
 *   判定するもの (来訪の計測) の両方の元データ。
 * - `source` は各社の公式の説明ページ。名前と用途はそこで確かめたもの。
 * - 公式ページで確かめられなかった名前 (Bytespider・TelegramBot・Discordbot)
 *   は入れていない。来た場合は `other_bot` として数えられる。
 */

export type BotCategory =
  | "training"
  | "search"
  | "user_fetch"
  | "search_engine"
  | "preview"
  | "other_bot";

export interface KnownBot {
  name: string;
  /** User-Agent に含まれる文字列 (大文字小文字を区別しない)。 */
  token: string;
  category: BotCategory;
  /** robots.txt で名指しするか。 */
  robots: boolean;
  /** 公式の説明ページ。 */
  source: string;
  /**
   * AI の種類でも 10 件に 1 件だけ記録するか (2026-12-16 田平氏 GO)。
   * 30 日の基準値で 1 日 1,000〜5,000 回来ていた AI 検索だけに付ける。全件にすると
   * D1 の書き込みが多い日に 1 日 5 万前後になり、無料枠を守れなくなるため
   * (core `08_DOCS/reports/ventures/ai_bot_baseline/2026-12-16-lvm-30d.md` §5)。
   */
  sampled?: boolean;
}

const OPENAI = "https://developers.openai.com/api/docs/bots";
const ANTHROPIC =
  "https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler";
const PERPLEXITY = "https://docs.perplexity.ai/guides/bots";
const META = "https://developers.facebook.com/docs/sharing/webmasters/web-crawlers";
const GOOGLE = "https://developers.google.com/search/docs/crawling-indexing/google-common-crawlers";
const BING = "https://www.bing.com/webmasters/help/which-crawlers-does-bing-use-8c184ec0";
const SLACK = "https://api.slack.com/robots";
const X_CARDS = "https://developer.x.com/en/docs/x-for-websites/cards/guides/getting-started";
const EXA = "https://crawler.exa.ai/";
const LINKUP = "https://linkup.so/bot";

function bot(
  name: string,
  category: BotCategory,
  robots: boolean,
  source: string,
  sampled = false,
): KnownBot {
  return sampled
    ? { name, token: name, category, robots, source, sampled }
    : { name, token: name, category, robots, source };
}

export const KNOWN_BOTS: readonly KnownBot[] = [
  bot("GPTBot", "training", true, OPENAI),
  bot("OAI-SearchBot", "search", true, OPENAI),
  bot("ChatGPT-User", "user_fetch", true, OPENAI),
  bot("ClaudeBot", "training", true, ANTHROPIC),
  bot("Claude-SearchBot", "search", true, ANTHROPIC),
  bot("Claude-User", "user_fetch", true, ANTHROPIC),
  bot("PerplexityBot", "search", true, PERPLEXITY),
  bot("Perplexity-User", "user_fetch", true, PERPLEXITY),
  bot("CCBot", "training", true, "https://commoncrawl.org/ccbot"),
  bot("meta-externalagent", "training", true, META),
  bot("Amazonbot", "training", true, "https://developer.amazon.com/amazonbot"),
  // 2026-12-16 追加 (30 日の基準値で other_bot の最多だった AI 検索)。名前と用途は各社の
  // 公式ページで確認: Meta「AI search result quality」・Exa「search and retrieval」・
  // Linkup「web search index」。Linkup-User は利用者の求めで 1 ページずつ取りに来るもの。
  bot("meta-webindexer", "search", true, META, true),
  bot("ExaSearchBot", "search", true, EXA, true),
  bot("LinkupBot", "search", true, LINKUP, true),
  bot("Linkup-User", "user_fetch", true, LINKUP),
  bot("Googlebot", "search_engine", false, GOOGLE),
  bot("Bingbot", "search_engine", false, BING),
  bot("Slackbot", "preview", false, SLACK),
  bot("Twitterbot", "preview", false, X_CARDS),
  bot("facebookexternalhit", "preview", false, META),
];

const SAMPLED_BOT_NAMES: ReadonlySet<string> = new Set(
  KNOWN_BOTS.filter((b) => b.sampled).map((b) => b.name),
);

/** 種類にかかわらず 10 件に 1 件だけ記録するボットか。 */
export function isSampledBot(name: string): boolean {
  return SAMPLED_BOT_NAMES.has(name);
}

/** User-Agent を持たず robots.txt のトークンだけで効くもの。 */
export const ROBOTS_ONLY_TOKENS: readonly string[] = [
  "Google-Extended",
  "Applebot-Extended",
];

/** robots.txt の除外。`*` と名指しの全グループで同じものを使う。 */
export const ROBOTS_DISALLOW: readonly string[] = [
  "/api/",
  "/ja/article-inflow-preview",
  "/en/article-inflow-preview",
  "/ja/terminal-preview",
  "/en/terminal-preview",
  "/ja/forecast-lab",
  "/en/forecast-lab",
  "/*?_rsc=",
  "/*&_rsc=",
];

// 短い名前が長い名前に含まれる組 (Claude-User / ClaudeBot など) を取り違えない
// よう、長い token から順に照合する。
const BY_TOKEN_LENGTH = [...KNOWN_BOTS].sort((a, b) => b.token.length - a.token.length);

export function classifyUserAgent(
  ua: string | null | undefined,
): { bot: string; category: BotCategory } | null {
  if (!ua) return null;
  const lower = ua.toLowerCase();
  for (const b of BY_TOKEN_LENGTH) {
    if (lower.includes(b.token.toLowerCase())) {
      return { bot: b.name, category: b.category };
    }
  }
  if (/bot|crawler|spider/i.test(ua)) return { bot: "other", category: "other_bot" };
  return null;
}
