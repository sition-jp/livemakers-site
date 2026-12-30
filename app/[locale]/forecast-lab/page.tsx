import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { setRequestLocale } from "next-intl/server";

import { checkForecastLab } from "@/lib/forecast-lab/gate";
import { loadForecastFeed, type CycleLabel, type Feed, type ScoreGroup, type TodayItem } from "@/lib/forecast-lab/feed";
import {
  CYCLE_WORDS, HORIZON_JA, MARK_PT, MOVE_SIZE_JA, TURN_SIZE_JA, averageLine, averageProbability, cycleLine, cycleWhy, glance,
  jstTime, landmarkName, md, pct, tpWord, turnNote, type Tone,
} from "@/lib/forecast-lab/view";

/**
 * /forecast-lab — 予測サービス 段階 ② の内部ページ (パスワード付き・公開しない)。
 *
 * 設計 = core 08_DOCS/knowledge/specs/2026-11-27-lvm-forecast-app-stage2-design.md (案 A' 2026-11-27 田平氏)。
 * - 入口の鍵は proxy.ts + lib/forecast-lab/gate.ts (FORECAST_APP_PASSWORD が無ければ 404)
 * - 同じ鍵をこのページでも確かめる。proxy を通らずに届いた要求にも数字を出さないため (Next.js の CVE-2026-44575 / 45109)
 * - 数字は非公開の台帳 repo の app_feed.json を、読み取り専用の鍵で毎回読む (この repo には置かない)
 * - 今日の予報は、期間の順の 3 つの層 (今週〜今月 / 3 か月 / 数年)。先頭に、期間ごとのひとことを 3 行だけ出し、
 *   説明は折りたたむ (core 2026-12-25-at-turning-point-program-and-7d-redesign-design.md §4)
 * - 影の版 (試験中の予報) は書き出しに入らないので、ここにも出ない
 */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "予測サービス (内部)",
  robots: { index: false, follow: false },
};

const card = "my-4 scroll-mt-20 rounded-xl border border-border-primary bg-bg-secondary p-4";
const fine = "text-xs leading-relaxed text-text-tertiary";

// 札の見た目: はっきりした時だけ塗る。相場の上げ下げの色 (緑・赤) は使わない (売買の合図に見えるため)
const PILL: Record<Tone, string> = {
  hi: "bg-accent text-bg-primary border-accent", lo: "border-accent text-accent", same: "border-border-primary text-text-tertiary",
};
const CYCLE_TONE: Record<CycleLabel, Tone> = { up: "hi", down: "lo", weak_up: "lo", flat: "same", undecided: "same", missing: "same" };

function Pill({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`inline-block rounded-full border px-2 py-0.5 text-xs font-semibold ${PILL[tone]}`}>{children}</span>;
}

/** 0〜100% の横棒。縦の線 = 平均、点 = 今日。 */
function Bar({ p, base }: { p: number; base: number }) {
  return (
    <div className="relative my-2 h-1.5 rounded-full bg-border-primary" role="img" aria-label={`今日 ${pct(p)}・平均 ${pct(base)}`}>
      <div className="absolute -inset-y-1 w-0.5 bg-text-tertiary" style={{ left: `${base * 100}%` }} />
      <div className="absolute -top-1 h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-accent" style={{ left: `${p * 100}%` }} />
    </div>
  );
}

function Cell({ i }: { i: TodayItem | undefined }) {
  if (!i) return <div className={fine}>記録なし</div>;
  const w = tpWord(i);
  return (
    <div>
      <Pill tone={w.tone}>{w.word}</Pill>
      <div className="mt-1 text-sm"><b className="text-base">{pct(i.probability)}</b>{" "}
        <span className="text-text-secondary">平均 {pct(i.base_rate)}</span></div>
      <Bar p={i.probability} base={i.base_rate} />
    </div>
  );
}

function LayerHead({ span, name, when }: { span: string; name: string; when: string }) {
  return (
    <h2 className="mb-2 flex flex-wrap items-baseline gap-x-2 font-bold">
      <span className="text-lg">{span}</span><span className="text-sm text-text-secondary">{name}</span>
      <span className="text-xs font-normal text-text-tertiary">{when}</span>
    </h2>
  );
}

function More({ children }: { children: ReactNode }) {
  return (
    <details className="mt-3 border-t border-border-primary pt-2">
      <summary className="cursor-pointer text-xs text-text-secondary">この見方と数字の意味</summary>
      <div className={`${fine} mt-2 space-y-1`}>{children}</div>
    </details>
  );
}

function Today({ feed }: { feed: Feed }) {
  const items = feed.today.items;
  const cy = feed.cycle;
  const find = (asset: string, event: string, horizon: string) =>
    items.find((i) => i.asset === asset && i.event === event && i.horizon === horizon);
  const active = cy.items.filter((r) => r.status === "active");
  return (
    <section id="today">
      <div className={card}>
        <h2 className="mb-2 text-sm text-text-secondary">いまの見立て</h2>
        <ul className="space-y-3">
          {glance(feed).map((g) => (
            <li key={g.id}><a href={`#${g.id}`} className="grid grid-cols-[5.5rem_1fr] items-baseline gap-2">
              <span className="text-xs text-text-tertiary">{g.span}</span>
              <span className="text-lg font-bold leading-snug">{g.text}</span></a></li>
          ))}
        </ul>
        <p className={`${fine} mt-3`}>3 つは見ている期間が違うので、向きがそろわないことがあります。</p>
      </div>

      <div className={card} id="tp">
        <LayerHead span="今週〜今月" name="ターニングポイント" when={`毎朝・${md(feed.today.forecast_date)} の予報`} />
        {["BTC", "ETH"].map((a) => (
          <div key={a} className="border-t border-border-primary py-3 first-of-type:border-t-0">
            <h3 className="font-bold">{a}</h3>
            {(["move", "turn"] as const).map((e) => (
              <div key={e} className="mt-2">
                <div className="text-sm font-semibold">{e === "move" ? "大きく動くか" : "天井か底が付くか"}</div>
                <div className="mt-1 grid grid-cols-2 gap-4">
                  {["7D", "30D"].map((h) => (
                    <div key={h}>
                      <div className={fine}>{HORIZON_JA[h]} ({(e === "turn" ? TURN_SIZE_JA : MOVE_SIZE_JA)[h]})</div>
                      <Cell i={find(a, e, h)} />
                      {e === "turn" ? <div className={fine}>{turnNote(feed.turns, a, h)}</div> : null}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ))}
        <More>
          <p>大きい数字 = AI の確率。横棒の点が今日、縦の線が平均です。平均との差が {MARK_PT} ポイント以上の時だけ、色の付いた札を付けます。</p>
          <p>{averageLine(items[0]?.base_info ?? null)}。</p>
          <p>「大きく動く」は、上か下のどちらかへ、かっこの幅以上に動くことです。幅は、その日の値動きの荒さで変わります。</p>
          <p>「天井か底」は、終値がそこから 5% (30 日は 15%) 以上折り返した所。折り返すまでは候補です。上がるか下がるかは、この予報では分かりません。</p>
        </More>
      </div>

      {cy.issue ? (
        <div className={card} id="cycle">
          <LayerHead span="3 か月" name="サイクル予報" when={`週 1 回・#${cy.issue} (${md(cy.week)} の週)`} />
          {(["btc", "altseason"] as const).map((scope) => {
            const line = cycleLine(cy.label_totals?.[scope]);
            return (
              <div key={scope} className="border-t border-border-primary py-3 first-of-type:border-t-0">
                <h3 className="font-bold">{scope === "btc" ? "BTC" : "アルトコイン"}{line ? <span className="font-normal"> — {line}</span> : null}</h3>
                <ul className="mt-2 space-y-3">
                  {active.filter((r) => r.scope === scope).map((r) => (
                    <li key={r.skill_id} className="text-sm">
                      {r.label ? <Pill tone={CYCLE_TONE[r.label]}>{CYCLE_WORDS[r.label]}</Pill> : null}{" "}
                      <b>{r.name ?? r.skill_id}</b>{" "}
                      <span className="text-text-secondary">{r.value_text}</span>
                      <div className={fine}>{cycleWhy(r)}</div>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
          <More>
            <p>{md(cy.due_at)} に答え合わせをします。試験中の指標 {cy.items.length - active.length} 本は入れていません。似た指標は 1 つと数えるので、上の数は指標の本数より少ないことがあります。</p>
            <p>札は、過去の割合が平均から 10 ポイント以上離れた時だけ「上がりやすい」「下がりやすい」などになります。それより近い時は「目立った傾きなし」です。値動きが小さいという意味ではありません。</p>
          </More>
        </div>
      ) : null}

      <div className={card} id="landmark">
        <LayerHead span="数年" name="節目シグナル" when="数年に数回だけ点灯" />
        {feed.landmark.count ? (
          <ul className="space-y-2">{[...feed.landmark.items].sort((a, b) => b.lit_on.localeCompare(a.lit_on)).map((o) => (
            <li key={`${o.indicator}${o.lit_on}`} className="text-sm"><b>{landmarkName(o.indicator)}</b>{" "}
              <span className="text-text-secondary">{md(o.lit_on)} に点灯{o.direction === "negative" ? "・下向き" : o.direction === "positive" ? "・上向き" : ""}</span></li>
          ))}</ul>
        ) : <div className={fine}>点灯した節目はありません。</div>}
        <More><p>確率ではなく「点灯した・していない」で見ます。台帳に記録があるものだけを載せています。</p></More>
      </div>
    </section>
  );
}

function Scores({ feed }: { feed: Feed }) {
  const nat = feed.scores.filter((g) => g.scope === "natural");
  const all = feed.scores.filter((g) => g.scope === "all");
  const sum = (gs: ScoreGroup[]) => gs.reduce((a, g) => a + (g.resolved || 0), 0);
  const done = feed.readiness.live_natural_7d30d_resolved ?? 0;
  const goal = feed.readiness.public_target ?? 300;
  const pts = all.flatMap((g) => g.calibration ?? []);
  const W = 300, H = 220, pad = 30, X = (v: number) => pad + v * (W - pad - 10), Y = (v: number) => H - pad - v * (H - pad - 10);
  return (
    <section id="scores">
      <div className={`${card} text-lg font-bold`}>
        台帳に入ってから答えが出た予報は {sum(nat)} 件です。まだ少ないので、成績は「参考」として見てください。
        <span className="mt-1 block text-sm font-normal text-text-secondary">
          台帳を始める前の記録も含めると {sum(all)} 件。公開するのは、台帳に入ってからの答えが {goal} 件たまってからです。</span>
        <div className="my-2 h-2.5 overflow-hidden rounded-full bg-border-primary">
          <div className="h-full bg-accent" style={{ width: `${Math.min(100, (done / goal) * 100)}%` }} /></div>
        <span className="text-sm font-normal text-text-secondary">公開の条件まで: {done} / {goal} 件</span>
      </div>
      <div className={card}>
        <h2 className="mb-1 font-bold">問いごとの成績</h2>
        {all.filter((g) => g.resolved).map((g) => {
          const n = nat.find((x) => x.asset === g.asset && x.event === g.event && x.horizon === g.horizon);
          const a = averageProbability(g.calibration), r = g.hits / g.resolved;
          const gap = a == null ? null : (r - a) * 100;
          const word = gap == null ? "" : gap >= 10 ? "AI の確率より多く起きた" : gap <= -10 ? "AI の確率より少なかった" : "AI の確率に近い";
          return (
            <div key={`${g.asset}${g.event}${g.horizon}`} className="border-t border-border-primary py-3 first:border-t-0">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-semibold">{g.asset} {g.event === "turn" ? "天井か底" : "大きく動く"} — {HORIZON_JA[g.horizon]}</span>
                <span className="rounded-full border border-border-primary px-2 text-xs text-text-tertiary">{word}</span>
              </div>
              <div className="text-sm text-text-secondary">AI の平均 <b className="text-text-primary">{pct(a)}</b> → 実際に起きた{" "}
                <b className="text-text-primary">{pct(r)}</b> ({g.hits} / {g.resolved} 回)</div>
              <div className={fine}>台帳に入ってから: {n?.resolved ? `${n.hits} / ${n.resolved} 回` : "まだ答えなし"}</div>
            </div>
          );
        })}
        <div className={fine}>「起きた」は、問いの出来事が実際に起きた回数です。AI の確率が「起きた割合」に近いほど、確率の言い方が正確です。
          答えの出た日が近い予報は窓が重なるので、独立した例はこの件数より少なくなります。</div>
      </div>
      <div className={card}>
        <h2 className="mb-1 font-bold">AI が「◯割」と言った時、実際に何割起きたか</h2>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-md" role="img" aria-label="確率と実際の割合の図">
          <line x1={X(0)} y1={Y(0)} x2={X(1)} y2={Y(1)} stroke="currentColor" strokeOpacity={0.4} strokeDasharray="4 4" />
          <line x1={X(0)} y1={Y(0)} x2={X(1)} y2={Y(0)} stroke="currentColor" strokeOpacity={0.2} />
          <line x1={X(0)} y1={Y(0)} x2={X(0)} y2={Y(1)} stroke="currentColor" strokeOpacity={0.2} />
          {[0, 0.5, 1].map((v) => (
            <g key={v} fill="currentColor" fillOpacity={0.6} fontSize={11}>
              <text x={X(v)} y={H - 8} textAnchor="middle">{v * 100}%</text><text x={6} y={Y(v) + 4}>{v * 100}%</text></g>
          ))}
          {pts.map((c, k) => <circle key={k} cx={X(c.p)} cy={Y(c.rate)} r={3 + Math.sqrt(c.n) * 1.5} className="fill-accent" fillOpacity={0.55} />)}
        </svg>
        <div className={fine}>横 = AI の確率、縦 = 実際に起きた割合。点線の上に乗るほど正確。点が大きいほど件数が多い。台帳を始める前の記録も含みます。</div>
      </div>
      <div className={card}>
        <h2 className="mb-1 font-bold">最近の答え合わせ</h2>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-text-tertiary"><th>答えの日</th><th>問い</th><th className="text-right">AI</th><th className="text-right">結果</th></tr></thead>
          <tbody>{feed.recent.slice(0, 12).map((x, k) => (
            <tr key={k} className="border-t border-border-primary">
              <td>{md(x.resolved_on)}</td>
              <td>{x.asset} {x.event === "turn" ? "天井か底" : "大きく動く"} {HORIZON_JA[x.horizon]}{x.before_ledger ? <span className={fine}> (台帳前)</span> : null}</td>
              <td className="text-right">{pct(x.probability)}</td>
              <td className="text-right">{x.outcome === "hit" ? "起きた" : "起きなかった"}</td>
            </tr>))}</tbody>
        </table>
        <div className={fine}>確率が低いのに起きた予報も、高いのに起きなかった予報も、消さずに載せています。</div>
      </div>
    </section>
  );
}

export default async function ForecastLabPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const gate = checkForecastLab((await headers()).get("authorization"), process.env.FORECAST_APP_PASSWORD);
  if (!gate.ok) notFound();
  const feed = await loadForecastFeed();
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 text-text-primary">
      <p className="rounded-lg border border-border-primary bg-bg-secondary px-3 py-2 text-xs text-text-tertiary">
        内部用のページです。公開していません (パスワード付き・検索に出ません)。</p>
      <h1 className="mt-3 text-2xl font-bold">AI の相場予報</h1>
      {!feed ? (
        <p className={`${card} text-sm`}>予報の記録を読めませんでした (読み取りの鍵が無いか、台帳の書き出しがまだありません)。</p>
      ) : (
        <>
          <p className="text-sm text-text-tertiary">{md(feed.today.forecast_date)} の終値をもとにした予報 ({jstTime(feed.generated_at)} 更新・毎朝)</p>
          <nav className="my-4 flex gap-2 text-sm">
            <a href="#today" className="flex-1 rounded-lg border border-border-primary p-2 text-center">今日の予報</a>
            <a href="#scores" className="flex-1 rounded-lg border border-border-primary p-2 text-center">成績</a>
          </nav>
          <Today feed={feed} />
          <Scores feed={feed} />
          <div className={`${card} text-xs leading-relaxed text-text-secondary`}>
            <b>「平均」とは？</b><br />
            過去に、その出来事が実際に起きた割合です。今日の相場の予想ではありません。<br />
            ・今週〜今月: 2021 年 12 月〜2025 年 10 月の毎日 (約 1,300〜1,400 日) から数えた固定の数字です。<br />
            ・3 か月: 指標ごとに、値がある最初の年からの全部の週で数えます。<br />
            相場が変わると、平均そのものが今に合わなくなることがあります。成績で、実際に起きた割合と見比べてください。<br /><br />
            <b>この記録について</b><br />
            予報は出した時のまま残し、あとから消したり書き直したりしません。記録は行ごとに前の行の印をつないでいて、書き換えると印が合わなくなります。
            いまの記録: 予報 {feed.chain["forecasts.jsonl"]?.rows ?? "—"} 行・答え {feed.chain["resolutions.jsonl"]?.rows ?? "—"} 行・
            毎日の記録 {feed.chain["heartbeat.jsonl"]?.rows ?? "—"} 日分。<br /><br />
            <b>この予報が教えてくれないこと</b>: 上がるか下がるか・いくらになるか・いつ買うか売るか。確率は平均と比べて見るもので、売買の勧めではありません。
          </div>
        </>
      )}
    </main>
  );
}
