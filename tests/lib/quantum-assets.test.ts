import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { QUANTUM_FEATURE_SLUG, loadQuantumStatus } from "@/lib/features/quantum-status";

const pub = (...parts: string[]) => path.join(process.cwd(), "public", "features", QUANTUM_FEATURE_SLUG, ...parts);

/** JPEG の SOF マーカーから (幅, 高さ) を読む (依存なし) */
function jpegSize(file: string): { width: number; height: number } {
  const buf = fs.readFileSync(file);
  let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xff) throw new Error(`bad jpeg marker at ${i}`);
    const marker = buf[i + 1]!;
    const len = buf.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    }
    i += 2 + len;
  }
  throw new Error("no SOF marker");
}

describe("状況表の全チェーンに画像がある", () => {
  const chains = loadQuantumStatus().chains;
  it("chain が 1 件以上", () => expect(chains.length).toBeGreaterThan(0));
  it.each(chains.map((c) => c.key))("%s: ロゴ png と og jpg (1200x630)", (key) => {
    expect(fs.existsSync(pub("logos", `${key}.png`)), `logos/${key}.png`).toBe(true);
    const og = pub("chains", `${key}-og.jpg`);
    expect(fs.existsSync(og), `chains/${key}-og.jpg`).toBe(true);
    expect(jpegSize(og)).toEqual({ width: 1200, height: 630 });
  });
});
