/**
 * 動画のシリーズ (2026-12-05 田平氏「B で進めて」・設計 docs/superpowers/specs/2026-12-05-video-series-tag-design.md)。
 * 2026-12-06 田平氏: 「未来の驚き」(仮の名前) を「未来の謎解き」に改名。id も
 * future-surprises → future-mysteries に変え、旧 URL は next.config.ts で恒久に送る。
 *
 * シリーズの名前と説明はここ 1 か所に置く。video.json は `series: { id, number }`
 * だけを持つ (回ごとに名前がずれないように)。ふつうの回はシリーズなし。
 * fs を読まないので、ブラウザで描く部品からも使える。
 */

export const VIDEO_SERIES_IDS = ["future-mysteries", "ai-robot-2050", "financial-reboot", "prophecy-2027", "quantum-crypto", "freedom-makers"] as const;

export type VideoSeriesId = (typeof VIDEO_SERIES_IDS)[number];

export const VIDEO_SERIES: Record<VideoSeriesId, { nameJa: string; descriptionJa: string }> = {
  "future-mysteries": {
    nameJa: "未来の謎解き",
    descriptionJa:
      "まだ来ていない未来の謎を、一つの問いから解いていくシリーズ。量子コンピューターがビットコインの鍵を解けたら、のような問いを、論文と、各社や国の機関の公式の発表で一歩ずつ確かめる。",
  },
  "ai-robot-2050": {
    nameJa: "AI とロボットの 2050 年",
    descriptionJa:
      "AI とロボットが 2050 年までに、私たちの仕事とお金と暮らしをどう変えるかを、年ごとに読む特集。読みは何年に何が起きるかを言い切り、外れる条件を添える。",
  },
  "financial-reboot": {
    nameJa: "金融再起動 × 世界の転換",
    descriptionJa:
      "金融の仕組みが作り替わっていく転換を、その週のニュースから読むシリーズ。何が起きたか、なぜ起きたか、次に何を見るかを、一次の資料で確かめる。",
  },
  // 2026-12-18 田平氏「特集に変える」。前編 = #1・後編 = #2 (番号は正の整数が要るため)
  "prophecy-2027": {
    nameJa: "特集 2027年の予言",
    descriptionJa:
      "2026 年の出来事から、2027 年に起きることを読み、期日と当たりの条件をつけた 20 枚の予言の札に書いた特集。前編はお金の作り直し、後編は AI が働き手になる年を読み、期日が来たら札のまま採点する。",
  },
  // 特集のページ (/features/quantum-crypto) の本編。2026-12-12 田平氏「札は『量子と暗号資産 #1』で」
  "quantum-crypto": {
    nameJa: "特集 量子と暗号資産",
    descriptionJa:
      "量子コンピューターと AI が、暗号資産を守る暗号の締め切りをどう早めるかを追う特集の本編。何が分かっていて何が伏せられているのか、取引所・チェーン・ビットコインの開発者がいつまでに何を変えるのかを、一次の資料で確かめる。",
  },
  // 2026-12-28 田平氏「番組の看板 FREEDOM MAKERS｜新世界に、根を張れ。」
  "freedom-makers": {
    nameJa: "FREEDOM MAKERS",
    descriptionJa:
      "新世界に、根を張れ。行き先に、許可はいらない。守ってほしいと頼む代わりに、道具を自分たちで作ってきた人たちの話から、AI とロボットの時代の自由を探るシリーズ。鍵を誰が持つのか、止めるボタンは誰の手にあるのかを、一次の資料でたどる。",
  },
};

/**
 * シリーズを始める前の、同じテーマの回 (2026-12-06 田平氏「(a)」)。旧回 (第 1〜21 回) は札も
 * #N も付けず、近いテーマのシリーズの一覧の下に添える。値は回の id (video.json の episodeId)。
 * 置き場所は見る人の興味の近さで決めた (数学・AI の 4 本 = 未来の謎解き・ほか = 金融再起動・
 * ep021 は「口座の本人確認」の面で金融再起動に寄せた)。札の無い回は、どれか 1 つに必ず入れる
 * (tests/lib/videos.test.ts が確かめる)。これからの回は必ずシリーズか特集に入れるので、ここは増えない。
 */
export const EARLIER_EPISODES: Record<VideoSeriesId, readonly string[]> = {
  "future-mysteries": ["ep003", "ep008", "ep016", "ep018"],
  "ai-robot-2050": [],
  "financial-reboot": [
    "ep001",
    "ep002",
    "ep004",
    "ep005",
    "ep006",
    "ep007",
    "ep009",
    "ep010",
    "ep011",
    "ep012",
    "ep013",
    "ep014",
    "ep015",
    "ep017",
    "ep019",
    "ep020",
    "ep021",
  ],
  "prophecy-2027": [],
  "quantum-crypto": [],
  "freedom-makers": [],
};

export interface VideoSeriesRef {
  id: VideoSeriesId;
  number: number;
}

/** 札の文字: "未来の謎解き #1" */
export function videoSeriesLabel(series: VideoSeriesRef): string {
  return `${VIDEO_SERIES[series.id].nameJa} #${series.number}`;
}

export function videoSeriesHref(id: VideoSeriesId): string {
  return `/videos/series/${id}`;
}

export function isVideoSeriesId(value: string): value is VideoSeriesId {
  return (VIDEO_SERIES_IDS as readonly string[]).includes(value);
}
