import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import nextConfig from "@/next.config";

// 作り直し (ISR) のときに content/videos を実行時に読むページは、その関数に
// content/videos を同梱しないと動画が 0 本になる (シリーズの一覧は 404 になる)。
// 2026-12-05 動画のシリーズの一覧で同梱を足し忘れたのを最終レビューで見つけた。
const APP_DIR = path.join(process.cwd(), "app");

function pageFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return pageFiles(full);
    return entry.name === "page.tsx" ? [full] : [];
  });
}

function routeOf(file: string): string {
  return "/" + path.relative(APP_DIR, path.dirname(file)).split(path.sep).join("/");
}

describe("next.config の outputFileTracingIncludes", () => {
  it("動画を読み、時間で作り直すページは content/videos を同梱する", () => {
    const includes = (nextConfig as { outputFileTracingIncludes?: Record<string, string[]> })
      .outputFileTracingIncludes ?? {};
    const needing = pageFiles(APP_DIR)
      .filter((file) => {
        const source = fs.readFileSync(file, "utf8");
        const readsVideos = /@\/lib\/videos|LatestArticlesRailLayout/.test(source);
        const regenerates = /export const revalidate = \d/.test(source);
        return readsVideos && regenerates;
      })
      .map(routeOf);
    expect(needing).toContain("/[locale]/videos/series/[series]");
    const missing = needing.filter((route) => !(includes[route] ?? []).includes("./content/videos/**/*"));
    expect(missing).toEqual([]);
  });

  it("特集のページは状況表とロゴを同梱する", () => {
    const includes = (nextConfig as { outputFileTracingIncludes?: Record<string, string[]> })
      .outputFileTracingIncludes ?? {};
    for (const route of ["/[locale]/features/[feature]", "/[locale]/features/[feature]/[chain]"]) {
      expect(includes[route]).toEqual(
        expect.arrayContaining(["./content/features/**/*", "./public/features/*/logos/*"]),
      );
    }
  });
});
