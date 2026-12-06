import fs from "node:fs";
import path from "node:path";

/** public/features/<slug>/logos/ にあるロゴのキー (<key>.png)。ディレクトリが無ければ空 (サーバー専用) */
export function listLogoKeys(slug: string): Set<string> {
  try {
    const dir = path.join(process.cwd(), "public", "features", slug, "logos");
    return new Set(
      fs
        .readdirSync(dir)
        .filter((name) => name.endsWith(".png"))
        .map((name) => name.slice(0, -".png".length)),
    );
  } catch {
    return new Set();
  }
}
