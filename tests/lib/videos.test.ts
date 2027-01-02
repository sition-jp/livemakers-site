import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  formatDurationJa,
  getAllVideos,
  getEarlierVideosForSeries,
  getLatestPostedVideo,
  getPostedVideoForArticle,
  getVideoBySlug,
  getVideosInSeries,
  groupSourcesByChapter,
  seriesWithVideos,
  timestampToSeconds,
  youtubeWatchUrl,
} from "@/lib/videos";
import { EARLIER_EPISODES, STANDALONE_EPISODES, VIDEO_SERIES_IDS, videoSeriesLabel } from "@/lib/video-series";

const EP001 = "ep001-finance-reboot";

const tempDirs: string[] = [];
afterEach(() => {
  for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

/** ep001 を一時ディレクトリへ写し、video.json / sources.json を書き換えた contentDir を返す */
function mutatedDir(mutate: (meta: Record<string, unknown>) => void): string {
  const contentDir = fs.mkdtempSync(path.join(os.tmpdir(), "videos-"));
  tempDirs.push(contentDir);
  const to = path.join(contentDir, EP001);
  fs.cpSync(path.join(process.cwd(), "content", "videos", EP001), to, { recursive: true });
  const meta = JSON.parse(fs.readFileSync(path.join(to, "video.json"), "utf8"));
  mutate(meta);
  fs.writeFileSync(path.join(to, "video.json"), JSON.stringify(meta));
  return contentDir;
}

/** ep001 を一時ディレクトリへ写し、video.json / sources.json を書き換えて読む */
function loadMutated(mutate: (meta: Record<string, unknown>, sources: Record<string, unknown>) => void) {
  const contentDir = fs.mkdtempSync(path.join(os.tmpdir(), "videos-"));
  tempDirs.push(contentDir);
  const from = path.join(process.cwd(), "content", "videos", EP001);
  const to = path.join(contentDir, EP001);
  fs.cpSync(from, to, { recursive: true });
  const meta = JSON.parse(fs.readFileSync(path.join(to, "video.json"), "utf8"));
  const sources = JSON.parse(fs.readFileSync(path.join(to, "sources.json"), "utf8"));
  mutate(meta, sources);
  fs.writeFileSync(path.join(to, "video.json"), JSON.stringify(meta));
  fs.writeFileSync(path.join(to, "sources.json"), JSON.stringify(sources));
  return () => getAllVideos({ contentDir });
}

describe("content/videos (repo の実データ)", () => {
  it("ep001 は 8 章・YouTube 概要欄と同じ時刻・出典の全件を持つ", () => {
    const video = getVideoBySlug(EP001);
    expect(video).not.toBeNull();
    expect(video!.href).toBe(`/videos/${EP001}`);
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual([
      "00:00",
      "06:29",
      "11:07",
      "16:25",
      "21:55",
      "26:45",
      "31:50",
      "36:07",
    ]);
    expect(video!.durationSeconds).toBe(41 * 60 + 25);
    // 概要欄に入りきらない出典の正本。件数は台本の写し (sources.json) と一致する
    const raw = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "content", "videos", EP001, "sources.json"), "utf8"),
    );
    expect(video!.sources).toHaveLength(raw.sources.length);
    expect(video!.sources.length).toBeGreaterThan(80);
    expect(video!.bodyJa.length).toBeGreaterThan(0);
  });

  it("ep005 は 6 章・YouTube 概要欄と同じ時刻・出典 108 件を持つ", () => {
    const video = getVideoBySlug("ep005-destruction-and-creation");
    expect(video).not.toBeNull();
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual([
      "00:00",
      "01:57",
      "05:59",
      "10:23",
      "17:05",
      "18:59",
    ]);
    expect(video!.durationSeconds).toBe(25 * 60 + 12);
    expect(video!.sources).toHaveLength(108);
  });

  it("ep006 は 6 章・YouTube 概要欄と同じ時刻・出典 48 件を持つ", () => {
    const video = getVideoBySlug("ep006-ai-installment");
    expect(video).not.toBeNull();
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual([
      "00:00",
      "01:43",
      "04:07",
      "06:59",
      "09:57",
      "12:10",
    ]);
    expect(video!.durationSeconds).toBe(15 * 60 + 15);
    expect(video!.sources).toHaveLength(48);
  });

  it("ep013 は第 12 回・5 章・YouTube 概要欄と同じ時刻・出典 10 件を持つ", () => {
    const video = getVideoBySlug("ep013-anthropic-ipo-eve");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("ep013");
    expect(video!.episodeNumber).toBe(12);
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual(["00:00", "01:02", "02:42", "04:23", "06:17"]);
    expect(video!.durationSeconds).toBe(7 * 60 + 43);
    expect(video!.sources).toHaveLength(10);
  });

  it("ep013 は YouTube の動画 ID を持つ", () => {
    const video = getVideoBySlug("ep013-anthropic-ipo-eve");
    expect(video).not.toBeNull();
    expect(video!.youtubeVideoId).toBe("DaU8Z4Go2tY");
  });

  it("ep010 は第 14 回・5 章・YouTube 概要欄と同じ時刻・出典 13 件を持ち、最新の投稿になる", () => {
    const video = getVideoBySlug("ep010-anthropic-ipo-first-day");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("ep010");
    expect(video!.episodeNumber).toBe(14);
    expect(video!.youtubeVideoId).toBe("CyUiWGgeJPQ");
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual(["00:00", "01:15", "03:17", "05:57", "08:48"]);
    expect(video!.durationSeconds).toBe(10 * 60 + 16);
    expect(video!.sources).toHaveLength(13);
  });

  it("ep015 は第 15 回・5 章・YouTube 概要欄と同じ時刻・出典 13 件を持ち、最新の投稿になる", () => {
    const video = getVideoBySlug("ep015-nikkei-3007-nisa");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("ep015");
    expect(video!.episodeNumber).toBe(15);
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual(["00:00", "01:01", "02:30", "04:14", "05:53"]);
    expect(video!.youtubeVideoId).toBe("oZUfZQ5ZTbc");
    expect(video!.durationSeconds).toBe(7 * 60 + 20);
    expect(video!.sources).toHaveLength(13);
  });

  it("ep016 は第 16 回・8 章・YouTube 概要欄と同じ時刻・出典 19 件を持ち、最新の投稿になる", () => {
    const video = getVideoBySlug("ep016-riemann-hypothesis-ai");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("ep016");
    expect(video!.episodeNumber).toBe(16);
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual([
      "00:00",
      "01:26",
      "03:17",
      "05:07",
      "06:59",
      "09:23",
      "10:51",
      "13:41",
    ]);
    expect(video!.youtubeVideoId).toBe("jo2Pm1xi8Qg");
    expect(video!.durationSeconds).toBe(16 * 60 + 9);
    expect(video!.sources).toHaveLength(19);
  });

  it("ep018 は第 17 回・8 章・YouTube 概要欄と同じ時刻・出典 32 件を持つ", () => {
    const video = getVideoBySlug("ep018-millennium-prize-ai");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("ep018");
    expect(video!.episodeNumber).toBe(17);
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual([
      "00:00",
      "01:51",
      "03:04",
      "04:30",
      "06:57",
      "08:39",
      "10:13",
      "12:30",
    ]);
    expect(video!.youtubeVideoId).toBe("I2ENuQf9KfA");
    expect(video!.durationSeconds).toBe(14 * 60 + 27);
    expect(video!.sources).toHaveLength(32);
  });

  it("ep017 は第 18 回・6 章・YouTube 概要欄と同じ時刻・出典 13 件を持つ", () => {
    const video = getVideoBySlug("ep017-bitcoin-four-year-cycle");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("ep017");
    expect(video!.episodeNumber).toBe(18);
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual([
      "00:00",
      "02:02",
      "06:14",
      "09:49",
      "12:50",
      "16:13",
    ]);
    expect(video!.youtubeVideoId).toBe("lTgo1ME7Zu0");
    expect(video!.durationSeconds).toBe(18 * 60 + 26);
    expect(video!.sources).toHaveLength(13);
  });

  it("ep019 は第 19 回・6 章・YouTube 概要欄と同じ時刻・出典 8 件を持つ", () => {
    const video = getVideoBySlug("ep019-ustr-301-japan-household-investment");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("ep019");
    expect(video!.episodeNumber).toBe(19);
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual([
      "00:00",
      "02:02",
      "04:10",
      "07:23",
      "12:26",
      "14:24",
    ]);
    expect(video!.youtubeVideoId).toBe("ZtNnci6N2Ss");
    expect(video!.durationSeconds).toBe(16 * 60 + 39);
    expect(video!.sources).toHaveLength(8);
  });

  it("ep020 は第 20 回・6 章・YouTube 概要欄と同じ時刻・出典 34 件を持つ", () => {
    const video = getVideoBySlug("ep020-spacex-shares-trump-accounts");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("ep020");
    expect(video!.episodeNumber).toBe(20);
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual([
      "00:00",
      "01:56",
      "04:41",
      "07:02",
      "09:32",
      "11:31",
    ]);
    expect(video!.youtubeVideoId).toBe("BoxRXn73vdU");
    expect(video!.durationSeconds).toBe(13 * 60 + 37);
    expect(video!.sources).toHaveLength(34);
  });

  it("ep021 は第 21 回・7 章・YouTube 概要欄と同じ時刻・出典 33 件を持つ", () => {
    const video = getVideoBySlug("ep021-data-leak-identity-proof");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("ep021");
    expect(video!.episodeNumber).toBe(21);
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual([
      "00:00",
      "02:07",
      "05:33",
      "07:14",
      "09:24",
      "12:24",
      "15:58",
    ]);
    expect(video!.durationSeconds).toBe(19 * 60 + 40);
    expect(video!.youtubeVideoId).toBe("0OPq0Lv9I0s");
    expect(video!.sources).toHaveLength(33);
  });

  it("prophecy-zenpen は第 26 回・6 章・YouTube 概要欄と同じ時刻・出典 51 件・シリーズ「特集 2027年の予言 #1」を持つ", () => {
    const video = getVideoBySlug("prophecy-2027-zenpen-money-remade");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("prophecy-zenpen");
    expect(video!.episodeNumber).toBe(26);
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual([
      "00:00",
      "02:19",
      "06:42",
      "09:58",
      "13:21",
      "16:49",
    ]);
    expect(video!.durationSeconds).toBe(18 * 60 + 48);
    expect(video!.youtubeVideoId).toBe("jsiGyioqwmM");
    expect(video!.sources).toHaveLength(51);
    expect(videoSeriesLabel(video!.series!)).toBe("特集 2027年の予言 #1");
  });

  it("wonder-02 は第 25 回・9 章・YouTube 概要欄と同じ時刻・出典 24 件・シリーズ「未来の謎解き #2」を持ち、最新の投稿になる", () => {
    const video = getVideoBySlug("wonder-02-ai-department-2027");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("wonder-02");
    expect(video!.episodeNumber).toBe(25);
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual([
      "00:00",
      "01:10",
      "04:49",
      "09:08",
      "11:46",
      "16:27",
      "19:49",
      "23:37",
      "26:12",
    ]);
    expect(video!.durationSeconds).toBe(28 * 60 + 18);
    expect(video!.youtubeVideoId).toBe("uyCyBuzE5vw");
    expect(video!.sources).toHaveLength(24);
    expect(videoSeriesLabel(video!.series!)).toBe("未来の謎解き #2");
  });

  it("news-06 は第 33 回・5 章・YouTube 概要欄と同じ時刻・出典 6 件・シリーズ「金融再起動 × 世界の転換 #6」を持つ", () => {
    const video = getVideoBySlug("news-06-ai-not-for-human-escalation");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("news-06");
    expect(video!.episodeNumber).toBe(33);
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual(["00:00", "01:34", "04:07", "07:26", "08:53"]);
    expect(video!.durationSeconds).toBe(10 * 60 + 44);
    expect(video!.youtubeVideoId).toBe("o9nDfruRypU");
    expect(video!.sources).toHaveLength(6);
    expect(videoSeriesLabel(video!.series!)).toBe("金融再起動 × 世界の転換 #6");
  });

  it("news-05 は第 32 回・5 章・YouTube 概要欄と同じ時刻・出典 13 件・シリーズ「金融再起動 × 世界の転換 #5」を持つ", () => {
    const video = getVideoBySlug("news-05-anthropic-nasdaq100");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("news-05");
    expect(video!.episodeNumber).toBe(32);
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual(["00:00", "01:34", "03:33", "06:08", "07:44"]);
    expect(video!.durationSeconds).toBe(9 * 60 + 58);
    expect(video!.youtubeVideoId).toBe("jTDoEMrM-hM");
    expect(video!.sources).toHaveLength(13);
    expect(videoSeriesLabel(video!.series!)).toBe("金融再起動 × 世界の転換 #5");
  });

  it("prophecy-kohen は第 31 回・8 章・YouTube 概要欄と同じ時刻・出典 41 件・シリーズ「特集 2027年の予言 #2」を持つ", () => {
    const video = getVideoBySlug("prophecy-2027-kohen-ai-worker");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("prophecy-kohen");
    expect(video!.episodeNumber).toBe(31);
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual([
      "00:00",
      "02:03",
      "04:07",
      "06:40",
      "08:42",
      "11:57",
      "15:43",
      "18:18",
    ]);
    expect(video!.durationSeconds).toBe(20 * 60 + 14);
    expect(video!.youtubeVideoId).toBe("WXhihnOZi7Y");
    expect(video!.sources).toHaveLength(41);
    expect(videoSeriesLabel(video!.series!)).toBe("特集 2027年の予言 #2");
  });

  it("news-07 は第 38 回・5 章・YouTube 概要欄と同じ時刻・出典 16 件・シリーズ「金融再起動 × 世界の転換 #7」を持つ", () => {
    const video = getVideoBySlug("news-07-is-bitcoin-safer-than-banks");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("news-07");
    expect(video!.episodeNumber).toBe(38);
    expect(video!.youtubeVideoId).toBe("IWy7KFmcAc0");
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual(["00:00", "01:12", "03:12", "05:12", "07:29"]);
    expect(video!.durationSeconds).toBe(9 * 60 + 33);
    expect(video!.sources).toHaveLength(16);
    expect(videoSeriesLabel(video!.series!)).toBe("金融再起動 × 世界の転換 #7");
  });

  it("news-08 は第 37 回・5 章・YouTube 概要欄と同じ時刻・出典 20 件・シリーズ「金融再起動 × 世界の転換 #8」を持つ", () => {
    const video = getVideoBySlug("news-08-us-rates-5-percent");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("news-08");
    expect(video!.episodeNumber).toBe(37);
    expect(video!.youtubeVideoId).toBe("NN2Sp594ys8");
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual(["00:00", "01:25", "02:57", "05:25", "07:49"]);
    expect(video!.durationSeconds).toBe(10 * 60 + 4);
    expect(video!.sources).toHaveLength(20);
    expect(videoSeriesLabel(video!.series!)).toBe("金融再起動 × 世界の転換 #8");
  });

  it("news-09 は第 36 回・5 章・YouTube 概要欄と同じ時刻・出典 10 件・シリーズ「金融再起動 × 世界の転換 #9」を持つ", () => {
    const video = getVideoBySlug("news-09-spacex-nvidia-who-pays");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("news-09");
    expect(video!.episodeNumber).toBe(36);
    expect(video!.youtubeVideoId).toBe("9bK6OjIFe8w");
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual(["00:00", "01:35", "03:01", "05:57", "07:45"]);
    expect(video!.durationSeconds).toBe(9 * 60 + 41);
    expect(video!.sources).toHaveLength(10);
    expect(videoSeriesLabel(video!.series!)).toBe("金融再起動 × 世界の転換 #9");
  });

  it("wonder-06 は第 51 回・7 章・YouTube 概要欄と同じ時刻・出典 4 件・シリーズ「未来の謎解き #6」を持つ", () => {
    const video = getVideoBySlug("quantum-money-banknote");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("wonder-06");
    expect(video!.episodeNumber).toBe(51);
    expect(video!.youtubeVideoId).toBe("6qByXEnalxo");
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual([
      "00:00",
      "00:42",
      "02:21",
      "04:24",
      "06:02",
      "07:46",
      "09:57",
    ]);
    expect(video!.durationSeconds).toBe(12 * 60 + 39);
    expect(video!.sources).toHaveLength(4);
    expect(videoSeriesLabel(video!.series!)).toBe("未来の謎解き #6");
  });

  it("news-20 は第 52 回・6 章・YouTube 概要欄と同じ時刻・出典 9 件・シリーズ「金融再起動 × 世界の転換 #20」を持ち、最新の投稿になる", () => {
    const video = getVideoBySlug("news-20-math-grand-unified-theory-anonymous-proof");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("news-20");
    expect(video!.episodeNumber).toBe(52);
    expect(video!.youtubeVideoId).toBe("74qv8ch8cDQ");
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual(["00:00", "00:41", "01:19", "03:17", "05:42", "08:37"]);
    expect(video!.durationSeconds).toBe(11 * 60 + 15);
    expect(video!.sources).toHaveLength(9);
    expect(videoSeriesLabel(video!.series!)).toBe("金融再起動 × 世界の転換 #20");
    expect(getLatestPostedVideo()?.slug).toBe("news-20-math-grand-unified-theory-anonymous-proof");
  });

  it("本編「お金の仕組みは、どう変わるのか」は第 47 回・7 章・YouTube 概要欄と同じ時刻・出典 16 件を持つ", () => {
    const video = getVideoBySlug("how-money-system-changes");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("restart-01");
    expect(video!.episodeNumber).toBe(47);
    expect(video!.youtubeVideoId).toBe("_VF1Kj2YHBY");
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual(["00:00", "01:17", "01:39", "03:02", "05:24", "07:26", "09:21"]);
    expect(video!.durationSeconds).toBe(12 * 60 + 33);
    expect(video!.sources).toHaveLength(16);
  });

  it("news-18 は第 48 回・6 章・YouTube 概要欄と同じ時刻・出典 2 件・シリーズ「金融再起動 × 世界の転換 #17」を持つ", () => {
    const video = getVideoBySlug("news-18-bitcoin-first-back-to-back-down-years");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("news-18");
    expect(video!.episodeNumber).toBe(48);
    expect(video!.youtubeVideoId).toBe("9c3ijheS4wQ");
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual(["00:00", "00:40", "01:19", "03:19", "05:11", "06:24"]);
    expect(video!.durationSeconds).toBe(8 * 60 + 21);
    expect(video!.sources).toHaveLength(2);
    expect(videoSeriesLabel(video!.series!)).toBe("金融再起動 × 世界の転換 #17");
  });

  it("news-19 は第 49 回・6 章・YouTube 概要欄と同じ時刻・出典 7 件・シリーズ「金融再起動 × 世界の転換 #18」を持つ", () => {
    const video = getVideoBySlug("news-19-tesla-optimus-retries-by-itself");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("news-19");
    expect(video!.episodeNumber).toBe(49);
    expect(video!.youtubeVideoId).toBe("k4OSVVRBwT4");
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual(["00:00", "00:36", "00:58", "02:06", "03:25", "04:42"]);
    expect(video!.durationSeconds).toBe(6 * 60 + 24);
    expect(video!.sources).toHaveLength(7);
    expect(videoSeriesLabel(video!.series!)).toBe("金融再起動 × 世界の転換 #18");
  });

  it("news-17 は第 50 回・6 章・YouTube 概要欄と同じ時刻・出典 6 件・シリーズ「金融再起動 × 世界の転換 #19」を持つ", () => {
    const video = getVideoBySlug("news-17-grok-5-path-to-number-one");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("news-17");
    expect(video!.episodeNumber).toBe(50);
    expect(video!.youtubeVideoId).toBe("qpBD_GxSmYo");
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual(["00:00", "00:26", "01:07", "03:03", "04:59", "06:45"]);
    expect(video!.durationSeconds).toBe(9 * 60 + 1);
    expect(video!.sources).toHaveLength(6);
    expect(videoSeriesLabel(video!.series!)).toBe("金融再起動 × 世界の転換 #19");
  });

  it("news-16 は第 46 回・6 章・YouTube 概要欄と同じ時刻・出典 7 件・シリーズ「金融再起動 × 世界の転換 #16」を持つ", () => {
    const video = getVideoBySlug("news-16-grok-claude-answers");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("news-16");
    expect(video!.episodeNumber).toBe(46);
    expect(video!.youtubeVideoId).toBe("jyF98QhUmQY");
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual(["00:00", "00:33", "01:13", "02:50", "04:49", "05:55"]);
    expect(video!.durationSeconds).toBe(8 * 60 + 16);
    expect(video!.sources).toHaveLength(7);
    expect(videoSeriesLabel(video!.series!)).toBe("金融再起動 × 世界の転換 #16");
  });

  it("news-15 は第 45 回・6 章・YouTube 概要欄と同じ時刻・出典 16 件・シリーズ「金融再起動 × 世界の転換 #15」を持つ", () => {
    const video = getVideoBySlug("news-15-yen-buying-27-trillion");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("news-15");
    expect(video!.episodeNumber).toBe(45);
    expect(video!.youtubeVideoId).toBe("NSssKKeFuh8");
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual(["00:00", "00:58", "01:24", "03:17", "05:59", "07:58"]);
    expect(video!.durationSeconds).toBe(10 * 60);
    expect(video!.sources).toHaveLength(16);
    expect(videoSeriesLabel(video!.series!)).toBe("金融再起動 × 世界の転換 #15");
  });

  it("news-12 は第 44 回・6 章・YouTube 概要欄と同じ時刻・出典 15 件・シリーズ「金融再起動 × 世界の転換 #12」を持つ", () => {
    const video = getVideoBySlug("news-12-us-strikes-cuba");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("news-12");
    expect(video!.episodeNumber).toBe(44);
    expect(video!.youtubeVideoId).toBe("B4Iy4B9u9hQ");
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual(["00:00", "00:39", "01:01", "03:14", "06:33", "08:06"]);
    expect(video!.durationSeconds).toBe(9 * 60 + 54);
    expect(video!.sources).toHaveLength(15);
    expect(videoSeriesLabel(video!.series!)).toBe("金融再起動 × 世界の転換 #12");
  });

  it("news-13 は第 43 回・6 章・YouTube 概要欄と同じ時刻・出典 8 件・シリーズ「金融再起動 × 世界の転換 #13」を持つ", () => {
    const video = getVideoBySlug("news-13-claude-device-check");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("news-13");
    expect(video!.episodeNumber).toBe(43);
    expect(video!.youtubeVideoId).toBe("t6IZOpgCTBQ");
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual(["00:00", "00:33", "01:09", "02:41", "05:50", "07:42"]);
    expect(video!.durationSeconds).toBe(9 * 60 + 50);
    expect(video!.sources).toHaveLength(8);
    expect(videoSeriesLabel(video!.series!)).toBe("金融再起動 × 世界の転換 #13");
  });

  it("news-14 は第 42 回・6 章・YouTube 概要欄と同じ時刻・出典 11 件・シリーズ「金融再起動 × 世界の転換 #14」を持つ", () => {
    const video = getVideoBySlug("news-14-google-gemini-code");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("news-14");
    expect(video!.episodeNumber).toBe(42);
    expect(video!.youtubeVideoId).toBe("Jxau8pzeN1s");
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual(["00:00", "00:30", "01:07", "02:47", "05:34", "06:54"]);
    expect(video!.durationSeconds).toBe(9 * 60 + 8);
    expect(video!.sources).toHaveLength(11);
    expect(videoSeriesLabel(video!.series!)).toBe("金融再起動 × 世界の転換 #14");
  });

  it("news-11 は第 41 回・6 章・YouTube 概要欄と同じ時刻・出典 11 件・シリーズ「金融再起動 × 世界の転換 #11」を持つ", () => {
    const video = getVideoBySlug("news-11-ai-hackers-30-dollars");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("news-11");
    expect(video!.episodeNumber).toBe(41);
    expect(video!.youtubeVideoId).toBe("_e83XR6n--s");
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual(["00:00", "00:39", "01:30", "03:53", "06:58", "09:36"]);
    expect(video!.durationSeconds).toBe(11 * 60 + 54);
    expect(video!.sources).toHaveLength(11);
    expect(videoSeriesLabel(video!.series!)).toBe("金融再起動 × 世界の転換 #11");
  });

  it("news-10 は第 40 回・5 章・YouTube 概要欄と同じ時刻・出典 8 件・シリーズ「金融再起動 × 世界の転換 #10」を持つ", () => {
    const video = getVideoBySlug("news-10-bitcoin-mining-at-a-loss");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("news-10");
    expect(video!.episodeNumber).toBe(40);
    expect(video!.youtubeVideoId).toBe("ZqrQfEb1CZg");
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual(["00:00", "01:43", "03:38", "05:44", "08:03"]);
    expect(video!.durationSeconds).toBe(9 * 60 + 54);
    expect(video!.sources).toHaveLength(8);
    expect(videoSeriesLabel(video!.series!)).toBe("金融再起動 × 世界の転換 #10");
  });

  it("wonder-05 は第 39 回・6 章・YouTube 概要欄と同じ時刻・出典 12 件・シリーズ「未来の謎解き #5」を持つ", () => {
    const video = getVideoBySlug("wonder-05-if-you-live-1000-years");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("wonder-05");
    expect(video!.episodeNumber).toBe(39);
    expect(video!.youtubeVideoId).toBe("ojPStn5yLTs");
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual(["00:00", "00:28", "02:22", "04:25", "06:39", "10:12"]);
    expect(video!.durationSeconds).toBe(12 * 60 + 55);
    expect(video!.sources).toHaveLength(12);
    expect(videoSeriesLabel(video!.series!)).toBe("未来の謎解き #5");
  });

  it("wonder-04 は第 35 回・6 章・YouTube 概要欄と同じ時刻・出典 12 件・シリーズ「未来の謎解き #4」を持つ", () => {
    const video = getVideoBySlug("wonder-04-if-aging-stopped");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("wonder-04");
    expect(video!.episodeNumber).toBe(35);
    expect(video!.youtubeVideoId).toBe("goDtn83ZBJc");
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual([
      "00:00",
      "01:13",
      "03:33",
      "06:25",
      "08:31",
      "11:09",
    ]);
    expect(video!.durationSeconds).toBe(13 * 60 + 39);
    expect(video!.sources).toHaveLength(12);
    expect(videoSeriesLabel(video!.series!)).toBe("未来の謎解き #4");
  });

  it("quantum-01 は第 34 回・7 章・YouTube 概要欄と同じ時刻・出典 51 件・シリーズ「特集 量子と暗号資産 #1」を持つ", () => {
    const video = getVideoBySlug("quantum-01-two-clocks");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("quantum-01");
    expect(video!.episodeNumber).toBe(34);
    expect(video!.youtubeVideoId).toBe("tN3CBNriiHI");
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual([
      "00:00",
      "02:53",
      "05:08",
      "08:48",
      "11:13",
      "14:44",
      "19:45",
    ]);
    expect(video!.durationSeconds).toBe(21 * 60 + 53);
    expect(video!.sources).toHaveLength(51);
    expect(videoSeriesLabel(video!.series!)).toBe("特集 量子と暗号資産 #1");
  });

  it("wonder-03 は第 30 回・6 章・YouTube 概要欄と同じ時刻・出典 9 件・シリーズ「未来の謎解き #3」を持つ", () => {
    const video = getVideoBySlug("wonder-03-ai-inner-speech");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("wonder-03");
    expect(video!.episodeNumber).toBe(30);
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual([
      "00:00",
      "01:11",
      "03:13",
      "04:46",
      "06:58",
      "08:58",
    ]);
    expect(video!.durationSeconds).toBe(11 * 60 + 17);
    expect(video!.youtubeVideoId).toBe("JcleqppbLlA");
    expect(video!.sources).toHaveLength(9);
    expect(videoSeriesLabel(video!.series!)).toBe("未来の謎解き #3");
  });

  it("news-03 は第 29 回・5 章・YouTube 概要欄と同じ時刻・出典 11 件・シリーズ「金融再起動 × 世界の転換 #4」を持つ", () => {
    const video = getVideoBySlug("news-03-claude-code-no-read");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("news-03");
    expect(video!.episodeNumber).toBe(29);
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual(["00:00", "01:29", "03:09", "04:47", "06:30"]);
    expect(video!.durationSeconds).toBe(9 * 60 + 22);
    expect(video!.youtubeVideoId).toBe("ekyDrbm7LmA");
    expect(video!.sources).toHaveLength(11);
    expect(videoSeriesLabel(video!.series!)).toBe("金融再起動 × 世界の転換 #4");
  });

  it("news-04 は第 28 回・5 章・YouTube 概要欄と同じ時刻・出典 4 件・シリーズ「金融再起動 × 世界の転換 #3」を持つ", () => {
    const video = getVideoBySlug("news-04-claude-opus-5-6");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("news-04");
    expect(video!.episodeNumber).toBe(28);
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual(["00:00", "01:33", "03:33", "05:58", "08:43"]);
    expect(video!.durationSeconds).toBe(10 * 60 + 55);
    expect(video!.youtubeVideoId).toBe("ogbY74d6bVg");
    expect(video!.sources).toHaveLength(4);
    expect(videoSeriesLabel(video!.series!)).toBe("金融再起動 × 世界の転換 #3");
  });

  it("news-02 は第 27 回・5 章・YouTube 概要欄と同じ時刻・出典 10 件・シリーズ「金融再起動 × 世界の転換 #2」を持つ", () => {
    const video = getVideoBySlug("news-02-anthropic-ai-research-block");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("news-02");
    expect(video!.episodeNumber).toBe(27);
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual(["00:00", "01:40", "03:25", "05:32", "08:10"]);
    expect(video!.durationSeconds).toBe(12 * 60 + 2);
    expect(video!.youtubeVideoId).toBe("Tp-fJNsB3Rs");
    expect(video!.sources).toHaveLength(10);
    expect(videoSeriesLabel(video!.series!)).toBe("金融再起動 × 世界の転換 #2");
  });

  it("news-01 は第 24 回・5 章・YouTube 概要欄と同じ時刻・出典 16 件・シリーズ「金融再起動 × 世界の転換 #1」を持つ", () => {
    const video = getVideoBySlug("news-01-bitcoin-crash-three-fears");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("news-01");
    expect(video!.episodeNumber).toBe(24);
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual(["00:00", "01:55", "03:12", "08:22", "09:34"]);
    expect(video!.durationSeconds).toBe(12 * 60 + 47);
    expect(video!.youtubeVideoId).toBe("jczVqgGpJno");
    expect(video!.sources).toHaveLength(16);
    expect(videoSeriesLabel(video!.series!)).toBe("金融再起動 × 世界の転換 #1");
  });

  it("wonder-01 は第 23 回・4 章・YouTube 概要欄と同じ時刻・出典 15 件・シリーズ「未来の謎解き #1」を持つ", () => {
    const video = getVideoBySlug("wonder-01-quantum-bitcoin-keys");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("wonder-01");
    expect(video!.episodeNumber).toBe(23);
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual(["00:00", "00:54", "03:25", "06:09"]);
    expect(video!.durationSeconds).toBe(8 * 60 + 27);
    expect(video!.youtubeVideoId).toBe("W55NLSkDDu8");
    expect(video!.sources).toHaveLength(15);
    expect(videoSeriesLabel(video!.series!)).toBe("未来の謎解き #1");
  });

  it("ep023 は第 22 回・7 章・YouTube 概要欄と同じ時刻・出典 21 件・シリーズ「AI とロボットの 2050 年 #1」を持つ", () => {
    const video = getVideoBySlug("ep023-ai-robot-2050-entry");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("ep023");
    expect(video!.episodeNumber).toBe(22);
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual([
      "00:00",
      "02:50",
      "04:52",
      "07:27",
      "10:46",
      "13:35",
      "16:40",
    ]);
    expect(video!.durationSeconds).toBe(19 * 60 + 11);
    expect(video!.youtubeVideoId).toBe("fxLc61s-4c4");
    expect(video!.sources).toHaveLength(21);
    expect(videoSeriesLabel(video!.series!)).toBe("AI とロボットの 2050 年 #1");
  });

  it("ep014 は第 13 回・5 章・YouTube 概要欄と同じ時刻・出典 7 件を持つ", () => {
    const video = getVideoBySlug("ep014-gdp-minus-boj-hike");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("ep014");
    expect(video!.episodeNumber).toBe(13);
    expect(video!.youtubeVideoId).toBe("vMjQPfRUGi4");
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual(["00:00", "01:07", "02:14", "04:17", "05:40"]);
    expect(video!.durationSeconds).toBe(7 * 60 + 5);
    expect(video!.sources).toHaveLength(7);
  });

  it("ep012 は第 11 回・7 章・YouTube 概要欄と同じ時刻・出典 29 件を持つ", () => {
    const video = getVideoBySlug("ep012-yen-160-rate-gap");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("ep012");
    expect(video!.episodeNumber).toBe(11);
    expect(video!.youtubeVideoId).toBe("MOrzqveDz90");
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual(["00:00", "01:18", "02:49", "04:01", "05:25", "06:48", "09:19"]);
    expect(video!.durationSeconds).toBe(10 * 60 + 55);
    expect(video!.sources).toHaveLength(29);
  });

  it("ep011 は第 10 回・6 章・YouTube 概要欄と同じ時刻・出典 20 件を持つ", () => {
    const video = getVideoBySlug("ep011-nvidia-ceo-transition");
    expect(video).not.toBeNull();
    expect(video!.episodeId).toBe("ep011");
    expect(video!.episodeNumber).toBe(10);
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual([
      "00:00",
      "01:17",
      "02:20",
      "04:59",
      "07:03",
      "09:20",
    ]);
    expect(video!.durationSeconds).toBe(11 * 60 + 3);
    expect(video!.sources).toHaveLength(20);
  });

  it("ep009 は 5 章・YouTube 概要欄と同じ時刻・出典 11 件を持つ", () => {
    const video = getVideoBySlug("ep009-anthropic-ipo-price");
    expect(video).not.toBeNull();
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual([
      "00:00",
      "00:47",
      "02:59",
      "04:49",
      "06:52",
    ]);
    expect(video!.durationSeconds).toBe(8 * 60 + 28);
    expect(video!.sources).toHaveLength(11);
  });

  it("ep008 は 7 章・YouTube 概要欄と同じ時刻・出典 34 件を持つ", () => {
    const video = getVideoBySlug("ep008-fable-5-2");
    expect(video).not.toBeNull();
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual([
      "00:00",
      "01:32",
      "05:24",
      "07:09",
      "10:22",
      "14:27",
      "17:18",
    ]);
    expect(video!.durationSeconds).toBe(21 * 60 + 12);
    expect(video!.sources).toHaveLength(34);
  });

  it("ep007 は 6 章・YouTube 概要欄と同じ時刻・出典 23 件を持つ", () => {
    const video = getVideoBySlug("ep007-anthropic-ipo-lottery");
    expect(video).not.toBeNull();
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual([
      "00:00",
      "01:23",
      "03:45",
      "06:28",
      "08:59",
      "10:29",
    ]);
    expect(video!.durationSeconds).toBe(13 * 60 + 41);
    expect(video!.sources).toHaveLength(23);
  });

  it("ep004 は 5 章・YouTube 概要欄と同じ時刻・出典 51 件を持つ", () => {
    const video = getVideoBySlug("ep004-what-to-believe");
    expect(video).not.toBeNull();
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual([
      "00:00",
      "01:44",
      "05:08",
      "07:58",
      "11:42",
    ]);
    expect(video!.durationSeconds).toBe(16 * 60 + 54);
    expect(video!.sources).toHaveLength(51);
  });

  it("ep003 は 6 章・YouTube 概要欄と同じ時刻・出典 11 件を持つ", () => {
    const video = getVideoBySlug("ep003-ai-near-future-timetable");
    expect(video).not.toBeNull();
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual([
      "00:00",
      "03:21",
      "06:09",
      "09:06",
      "13:02",
      "15:54",
    ]);
    expect(video!.durationSeconds).toBe(22 * 60 + 4);
    expect(video!.sources).toHaveLength(11);
  });

  it("ep002 は 6 章・YouTube 概要欄と同じ時刻・出典 51 件を持つ", () => {
    const video = getVideoBySlug("ep002-who-holds-the-key");
    expect(video).not.toBeNull();
    expect(video!.chapters.map((chapter) => chapter.start)).toEqual([
      "00:00",
      "03:12",
      "07:51",
      "12:53",
      "17:59",
      "23:00",
    ]);
    expect(video!.durationSeconds).toBe(28 * 60 + 50);
    expect(video!.sources).toHaveLength(51);
  });

  it("出典は全件がどこかの章に入る (取りこぼしなし)", () => {
    for (const video of getAllVideos()) {
      const grouped = groupSourcesByChapter(video).flatMap((group) => group.sources);
      expect(grouped).toHaveLength(video.sources.length);
    }
  });

  it("アイキャッチは public/ に実在する", () => {
    for (const video of getAllVideos()) {
      if (!video.eyecatch) continue;
      expect(fs.existsSync(path.join(process.cwd(), "public", video.eyecatch.src))).toBe(true);
    }
  });
});

describe("lib/videos の検証", () => {
  it("YouTube の動画 ID は 11 文字だけ通す", () => {
    expect(loadMutated((meta) => (meta.youtubeVideoId = "dQw4w9WgXcQ"))()[0].youtubeVideoId).toBe(
      "dQw4w9WgXcQ",
    );
    expect(() => loadMutated((meta) => (meta.youtubeVideoId = "https://youtu.be/dQw4w9WgXcQ"))()).toThrow();
    expect(() => loadMutated((meta) => (meta.youtubeVideoId = "short"))()).toThrow();
  });

  it("章は 0:00 から時刻順・動画の長さの内側", () => {
    expect(() =>
      loadMutated((meta) => {
        const chapters = meta.chapters as Array<{ start: string }>;
        chapters[1].start = "00:00";
      })(),
    ).toThrow(/time order/);
    expect(() =>
      loadMutated((meta) => {
        (meta.chapters as Array<{ start: string }>)[0].start = "00:05";
      })(),
    ).toThrow(/0:00/);
    expect(() => loadMutated((meta) => (meta.durationSeconds = 60))()).toThrow(/ends/);
  });

  it("関連記事はサイト内の /articles/ だけを通す", () => {
    expect(() =>
      loadMutated((meta) => {
        meta.relatedArticles = [{ titleJa: "外部", href: "https://example.com/x" }];
      })(),
    ).toThrow();
  });

  it("関連記事の family は任意・入れるなら slug の頭の種類と一致", () => {
    const withAndWithout = loadMutated((meta) => {
      meta.relatedArticles = [
        { titleJa: "深掘り", href: "/articles/deep-dive-20261111-e56c533b", family: "deep-dive" },
        { titleJa: "種類なし", href: "/articles/some-article" },
      ];
    })()[0].relatedArticles;
    expect(withAndWithout.map((article) => article.family)).toEqual(["deep-dive", undefined]);
    expect(() =>
      loadMutated((meta) => {
        meta.relatedArticles = [
          { titleJa: "食い違い", href: "/articles/deep-dive-20261111-e56c533b", family: "signal" },
        ];
      })(),
    ).toThrow(/slug prefix/);
    expect(() =>
      loadMutated((meta) => {
        meta.relatedArticles = [{ titleJa: "不明", href: "/articles/signal-1", family: "no-such-family" }];
      })(),
    ).toThrow();
  });

  it("repo の関連記事は slug の頭が種類なら family を持つ", () => {
    for (const video of getAllVideos()) {
      for (const article of video.relatedArticles) {
        const slug = article.href.replace("/articles/", "");
        const prefixed = /^[a-z0-9]+(?:-[a-z0-9]+)*?-\d{8}-/.test(slug);
        if (prefixed) expect(article.family, article.href).toBeDefined();
      }
    }
  });

  it("同じ URL の出典が 2 件あれば落とす", () => {
    expect(() =>
      loadMutated((_meta, sources) => {
        const list = sources.sources as Array<{ url: string }>;
        list[1].url = list[0].url;
      })(),
    ).toThrow(/duplicate source url/);
  });

  it("存在しない章を指す出典を落とす", () => {
    expect(() =>
      loadMutated((_meta, sources) => {
        (sources.sources as Array<{ chapter: number }>)[0].chapter = 99;
      })(),
    ).toThrow(/chapter 99/);
  });

  it("slug はディレクトリ名と一致し、不正な slug は読まない", () => {
    expect(() => loadMutated((meta) => (meta.slug = "other-slug"))()).toThrow(/directory name/);
    expect(getVideoBySlug("../etc")).toBeNull();
    expect(getVideoBySlug("no-such-video")).toBeNull();
  });
});

/** ep001 を slug を変えて何本も写した contentDir (シリーズの検証用) */
function seriesDir(entries: Array<{ slug: string; episodeNumber: number; series?: unknown }>): string {
  const contentDir = fs.mkdtempSync(path.join(os.tmpdir(), "videos-"));
  tempDirs.push(contentDir);
  for (const entry of entries) {
    const to = path.join(contentDir, entry.slug);
    fs.cpSync(path.join(process.cwd(), "content", "videos", EP001), to, { recursive: true });
    const meta = JSON.parse(fs.readFileSync(path.join(to, "video.json"), "utf8"));
    meta.slug = entry.slug;
    meta.episodeNumber = entry.episodeNumber;
    if (entry.series) meta.series = entry.series;
    fs.writeFileSync(path.join(to, "video.json"), JSON.stringify(meta));
  }
  return contentDir;
}

describe("動画のシリーズ (2026-12-05 田平氏「B で進めて」)", () => {
  it("回の名前は ep + 3 桁のほか、英小文字 + 2 桁 (wonder-01) と 前編・後編 (prophecy-zenpen) も通す", () => {
    const load = loadMutated((meta, sources) => {
      meta.episodeId = "wonder-01";
      sources.episodeId = "wonder-01";
    });
    expect(load()[0].episodeId).toBe("wonder-01");
    for (const episodeId of ["prophecy-zenpen", "prophecy-kohen"]) {
      const loadHalf = loadMutated((meta, sources) => {
        meta.episodeId = episodeId;
        sources.episodeId = episodeId;
      });
      expect(loadHalf()[0].episodeId).toBe(episodeId);
    }
    expect(() =>
      loadMutated((meta, sources) => {
        meta.episodeId = "prophecy-zenpen2";
        sources.episodeId = "prophecy-zenpen2";
      })(),
    ).toThrow();
    expect(() =>
      loadMutated((meta, sources) => {
        meta.episodeId = "wonder01";
        sources.episodeId = "wonder01";
      })(),
    ).toThrow();
  });

  it("シリーズは決まった id だけ・番号は正の整数", () => {
    const video = loadMutated((meta) => (meta.series = { id: "future-mysteries", number: 1 }))()[0];
    expect(video.series).toEqual({ id: "future-mysteries", number: 1 });
    expect(() => loadMutated((meta) => (meta.series = { id: "no-such-series", number: 1 }))()).toThrow();
    expect(() => loadMutated((meta) => (meta.series = { id: "future-mysteries", number: 0 }))()).toThrow();
  });

  it("同じシリーズで同じ番号の回が 2 本あれば落とす", () => {
    const contentDir = seriesDir([
      { slug: "a-1", episodeNumber: 1, series: { id: "future-mysteries", number: 1 } },
      { slug: "b-2", episodeNumber: 2, series: { id: "future-mysteries", number: 1 } },
    ]);
    expect(() => getAllVideos({ contentDir })).toThrow(/duplicate series number/);
  });

  it("シリーズの回だけを #1 から順に返し、ほかのシリーズとシリーズなしを混ぜない", () => {
    const contentDir = seriesDir([
      { slug: "s-2", episodeNumber: 5, series: { id: "future-mysteries", number: 2 } },
      { slug: "s-1", episodeNumber: 3, series: { id: "future-mysteries", number: 1 } },
      { slug: "other", episodeNumber: 4, series: { id: "ai-robot-2050", number: 1 } },
      { slug: "plain", episodeNumber: 6 },
    ]);
    expect(getVideosInSeries("future-mysteries", { contentDir }).map((video) => video.slug)).toEqual(["s-1", "s-2"]);
    expect(seriesWithVideos({ contentDir })).toEqual(["future-mysteries", "ai-robot-2050"]);
  });

  it("札の文字はシリーズ名と番号", () => {
    expect(videoSeriesLabel({ id: "future-mysteries", number: 1 })).toBe("未来の謎解き #1");
    expect(videoSeriesLabel({ id: "ai-robot-2050", number: 2 })).toBe("AI とロボットの 2050 年 #2");
    expect(videoSeriesLabel({ id: "prophecy-2027", number: 2 })).toBe("特集 2027年の予言 #2");
    expect(VIDEO_SERIES_IDS).toEqual(["future-mysteries", "ai-robot-2050", "financial-reboot", "prophecy-2027", "quantum-crypto"]);
  });
});

describe("シリーズを始める前の、同じテーマの回 (2026-12-06 田平氏「(a)」)", () => {
  it("札の無い回は、どれか 1 つのシリーズの下に必ず 1 回だけ添える (これからの回はシリーズか特集に入れる)", () => {
    const listed = Object.values(EARLIER_EPISODES).flat();
    expect(new Set(listed).size).toBe(listed.length);
    const plain = getAllVideos().filter((video) => !video.series).map((video) => video.episodeId);
    expect([...plain].sort()).toEqual([...listed, ...STANDALONE_EPISODES].sort());
    expect(listed.filter((id) => STANDALONE_EPISODES.includes(id))).toEqual([]);
  });

  it("添えるのは旧回 21 本 (数学・AI の 4 本 = 未来の謎解き・ほか 17 本 = 金融再起動)", () => {
    expect(getEarlierVideosForSeries("future-mysteries").map((video) => video.episodeId)).toEqual([
      "ep018",
      "ep016",
      "ep008",
      "ep003",
    ]);
    const finance = getEarlierVideosForSeries("financial-reboot");
    expect(finance).toHaveLength(17);
    expect(finance.map((video) => video.episodeNumber)).toEqual(
      [...finance.map((video) => video.episodeNumber)].sort((left, right) => right - left),
    );
    expect(finance.map((video) => video.episodeId)).toContain("ep021");
    expect(getEarlierVideosForSeries("ai-robot-2050")).toEqual([]);
    expect(getEarlierVideosForSeries("prophecy-2027")).toEqual([]);
    expect(getEarlierVideosForSeries("quantum-crypto")).toEqual([]);
  });

  it("札の付いた回は、id が表にあっても添えない", () => {
    const contentDir = seriesDir([
      { slug: "in-series", episodeNumber: 30, series: { id: "financial-reboot", number: 1 } },
      { slug: "earlier", episodeNumber: 1 },
    ]);
    expect(getEarlierVideosForSeries("financial-reboot", { contentDir }).map((video) => video.slug)).toEqual([
      "earlier",
    ]);
  });
});

describe("lib/videos の補助関数", () => {
  it("timestampToSeconds", () => {
    expect(timestampToSeconds("00:00")).toBe(0);
    expect(timestampToSeconds("04:19")).toBe(259);
    expect(timestampToSeconds("1:02:03")).toBe(3723);
    expect(() => timestampToSeconds("4:7")).toThrow();
  });

  it("formatDurationJa", () => {
    expect(formatDurationJa(2303)).toBe("38分23秒");
    expect(formatDurationJa(3723)).toBe("1時間2分3秒");
  });

  it("youtubeWatchUrl は 0 秒なら t を付けない", () => {
    expect(youtubeWatchUrl("dQw4w9WgXcQ")).toBe("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    expect(youtubeWatchUrl("dQw4w9WgXcQ", 259)).toBe(
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=259s",
    );
  });
});

describe("動画の窓に出す回 (YouTube に上がった回だけ)", () => {
  it("投稿前の回しか無ければ窓に出すものは無い", () => {
    const contentDir = mutatedDir((meta) => delete meta.youtubeVideoId);
    expect(getLatestPostedVideo({ contentDir })).toBeNull();
    expect(
      getPostedVideoForArticle("/articles/future-map-20261031-2ac42693", { contentDir }),
    ).toBeNull();
  });

  it("投稿後は最新の回と、関連記事に挙げた記事の解説動画を返す", () => {
    const contentDir = mutatedDir((meta) => (meta.youtubeVideoId = "dQw4w9WgXcQ"));
    expect(getLatestPostedVideo({ contentDir })?.href).toBe(`/videos/${EP001}`);
    expect(
      getPostedVideoForArticle("/articles/future-map-20261031-2ac42693", { contentDir })?.slug,
    ).toBe(EP001);
    expect(getPostedVideoForArticle("/articles/unrelated", { contentDir })).toBeNull();
  });
});
