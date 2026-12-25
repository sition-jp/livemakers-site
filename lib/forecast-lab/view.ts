// 予測サービスの内部ページの言葉の決まり。
// 正本 = core 2026-12-25-at-turning-point-program-and-7d-redesign-design.md §4・2026-11-28-lvm-forecast-words-and-combined-screen-design.md §3。
// 確率の予報は「当たり・外れ」と書かず「起きた・起きなかった」。比べる相手は「平均」と書き、期間と日数を添える。
import type { BaseInfo, Calib, CycleItem, CycleLabel, Feed, TodayItem, Turns } from "./feed";

export const HORIZON_JA: Record<string, string> = { "7D": "7 日以内", "30D": "30 日以内" };
/** 「大きく動く」の幅。その日の荒さで幅の中を動く (analytics/forecast_ledger/tp_defs.py の min_floor_pct〜pct_move)。 */
export const MOVE_SIZE_JA: Record<string, string> = { "7D": "上下 3〜5%", "30D": "上下 6〜10%" };
export const TURN_SIZE_JA: Record<string, string> = { "7D": "5% 以上", "30D": "15% 以上" };

export const pct = (v: number | null | undefined) => (v == null ? "—" : `${Math.round(v * 100)}%`);
export const md = (d: string | null | undefined) => (d ? `${+d.slice(5, 7)}/${+d.slice(8, 10)}` : "—");
export const ym = (d: string) => `${d.slice(0, 4)} 年 ${+d.slice(5, 7)} 月`;

/** 札を付ける境目 (平均との差・ポイント)。これより小さい差は「目立った兆しなし」。 */
export const MARK_PT = 5;
export type Tone = "hi" | "lo" | "same";

const TP_WORDS: Record<TodayItem["event"], Record<Tone, string>> = {
  move: { hi: "大きく動きやすい", lo: "凪 (動きにくい)", same: "目立った兆しなし" },
  turn: { hi: "天井か底が付きやすい", lo: "天井か底が付きにくい", same: "目立った兆しなし" },
};

export function tpWord(i: Pick<TodayItem, "event" | "diff_pt">): { tone: Tone; word: string } {
  const d = i.diff_pt;
  const tone: Tone = d == null ? "same" : d >= MARK_PT ? "hi" : d <= -MARK_PT ? "lo" : "same";
  return { tone, word: TP_WORDS[i.event][tone] };
}

/** はっきりした兆し (差が境目以上) を、差の大きい順に 1 文ずつ。 */
export function tpSigns(items: TodayItem[]): string[] {
  return items.filter((i) => tpWord(i).tone !== "same")
    .sort((a, b) => Math.abs(b.diff_pt!) - Math.abs(a.diff_pt!))
    .map((i) => {
      const w = tpWord(i);
      const word = i.event === "move" && w.tone === "lo" ? "動きにくい" : w.word;
      return `${i.asset} は ${HORIZON_JA[i.horizon]}に${word}`;
    });
}

const KIND_JA = { top: "天井", bottom: "底" } as const;

/** 「いちばん新しい節目は 12/16 の底。いまは 12/22 が天井の候補」。次がどちらかは言い切らない
 *  (直近の逆が先に付いたのは過去の 6〜7 割で、必ずではない = core の設計書 §4)。 */
export function turnNote(turns: Turns | undefined, asset: string, horizon: string): string | null {
  const t = turns?.[asset]?.[horizon];
  if (!t) return null;
  const now = t.candidate ? `。いまは ${md(t.candidate.date)} が${KIND_JA[t.candidate.kind]}の候補` : "";
  return `いちばん新しい節目は ${md(t.last.date)} の${KIND_JA[t.last.kind]}${now}`;
}

export const CYCLE_WORDS: Record<CycleLabel, string> = {
  up: "上がりやすい", flat: "目立った傾きなし", down: "下がりやすい",
  weak_up: "上がりにくい", undecided: "まだ決められない", missing: "欠測",
};

/** サイクル予報の 1 文。数は記事と同じ (似た指標は 1 つと数える)。向きが両方あれば「分かれている」。 */
export function cycleLine(n: Record<CycleLabel, number> | undefined | null): string | null {
  if (!n) return null;
  const total = Object.values(n).reduce((a, x) => a + x, 0);
  if (!total) return null;
  const down = n.down + n.weak_up;
  if (n.up && down) return `見方が分かれています (上向き ${n.up}・下向き ${down}・${total} つのうち)`;
  if (n.up) return `${total} つの見方のうち ${n.up} つが「上がりやすい」`;
  if (down) return `${total} つの見方のうち ${down} つが${n.down && n.weak_up ? "下向き" : n.down ? "「下がりやすい」" : "「上がりにくい」"}`;
  if (n.flat) return "目立った傾きなし";
  return n.undecided ? "まだ決められない" : "欠測 (元のデータを読めなかった)";
}

export function cycleWhy(i: CycleItem): string {
  if (i.published_up_pct == null || i.published_base_pct == null) return "過去の例が少ない";
  const what = i.scope === "altseason" ? " ETH が BTC より強くなっていた" : "上がっていた";
  return `過去に同じ状態だった週は、12 週後に${what}のが ${Math.round(i.published_up_pct)}%` +
    ` (${i.since ? `${i.since} 年からの` : ""}平均は ${Math.round(i.published_base_pct)}%)`;
}

// 節目の全部の種類 (SDE の analytics/landmark_chart.py と同じキー)。足りない時は、内部の名前を出さずに言う
const LANDMARK_JA: Record<string, string> = {
  stablecoin_supply_yoy_flip: "ステーブルコインの量 (前の年と比べた増減) の向きが変わった",
  stablecoin_supply_ath: "ステーブルコインの量が、久しぶりに過去最高になった",
  btc_mvrv_below_1: "BTC を持つ人の平均が、含み損に変わった",
  btc_mvrv_recover_1: "BTC を持つ人の平均が、含み益に戻った",
  btc_below_200wma: "BTC が、約 4 年の平均の値段を下回った",
  btc_macd_2w_golden_below_zero: "BTC の 2 週間ごとの勢いが、下げの中で上向きに変わった",
  btc_macd_1m_golden_cross: "BTC の月ごとの勢いが、上向きに変わった",
  btc_macd_1m_dead_cross: "BTC の月ごとの勢いが、下向きに変わった",
  btc_funding_30d_negative: "BTC の先物が、売りに傾いた",
  btc_etf_cum_high: "BTC の現物 ETF に入ったお金が、久しぶりに過去最高になった",
  eth_etf_cum_high: "ETH の現物 ETF に入ったお金が、久しぶりに過去最高になった",
};
export const landmarkName = (k: string) => LANDMARK_JA[k] ?? "新しい節目が点灯した";

/** 先頭に出す「期間 → ひとこと」の 3 行。混ぜて 1 つの結論にしない。 */
export function glance(feed: Feed): { span: string; id: string; text: string }[] {
  const signs = tpSigns(feed.today.items);
  const newest = [...feed.landmark.items].sort((a, b) => b.lit_on.localeCompare(a.lit_on))[0];
  const btc = cycleLine(feed.cycle.label_totals?.btc);
  return [
    { span: "今週〜今月", id: "tp",
      text: !feed.today.items.length ? "予報の記録がありません"
        : signs.length ? signs[0] + (signs.length > 1 ? ` (ほか ${signs.length - 1} つ)` : "") : "目立った兆しなし" },
    { span: "3 か月", id: "cycle", text: btc ? `BTC は${/^\d/.test(btc) ? " " : ""}${btc}` : "号の記録を読めません" },
    { span: "数年", id: "landmark",
      text: newest ? `${landmarkName(newest.indicator)} (${md(newest.lit_on)})` : "点灯した節目なし" },
  ];
}

/** 書き出した時刻 (UTC) を日本時間で「12/25 9:40」に。 */
export function jstTime(iso: string): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "—";
  const d = new Date(t + 9 * 3600_000);
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()} ${d.getUTCHours()}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

export function averageLine(b: BaseInfo | null): string {
  if (!b || b.days == null) return "平均を数えた期間の記録がありません";
  return `平均 = ${ym(b.start)}〜${ym(b.end)}の約 ${b.days.toLocaleString("ja-JP")} 日のうち、この出来事が実際に起きた日の割合`;
}

/** 較正の点から「AI の平均の確率」(件数で重み付け)。点が無ければ null. */
export function averageProbability(c: Calib[] | null): number | null {
  if (!c || !c.length) return null;
  const n = c.reduce((a, x) => a + x.n, 0);
  return n ? c.reduce((a, x) => a + x.p * x.n, 0) / n : null;
}
