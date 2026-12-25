/**
 * 見通しの一覧 (/ja/outlook・2026-12-26 田平氏「準備を進める」)。
 *
 * 連載「次の時代の地図」の各号に書いた年つきの見通しと、それを書き直す条件を、年の順に並べる。
 * 正本は content/future-map/outlook.json。新しい号が出たら issues に号を足し、groups に行を足す。
 * 当たり外れの採点・的中率・予測の番号は持たない (連載の決まり)。
 */
import { z } from "zod";

import raw from "@/content/future-map/outlook.json";

const itemSchema = z
  .object({
    textJa: z.string().min(1),
    /** これが起きたら、見通しを書き直す */
    reviseIfJa: z.string().min(1),
    noteJa: z.string().min(1).optional(),
    /** 見通しを書いた号 (#N) */
    issue: z.number().int().positive(),
  })
  .strict();

const outlookSchema = z
  .object({
    /** 号 → 記事の slug */
    issues: z.record(z.string().regex(/^\d+$/), z.string().regex(/^future-map-\d{8}-[0-9a-f]{8}$/)),
    groups: z.array(z.object({ whenJa: z.string().min(1), items: z.array(itemSchema).min(1) }).strict()).min(1),
  })
  .strict()
  .superRefine((value, ctx) => {
    for (const item of value.groups.flatMap((group) => group.items)) {
      if (!value.issues[String(item.issue)]) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `#${item.issue} の記事が issues に無い` });
      }
    }
  });

export const OUTLOOK_HREF = "/outlook";
export const OUTLOOK_TITLE = "何年に何が変わるか";

export function parseOutlook(input: unknown) {
  const { issues, groups } = outlookSchema.parse(input);
  return groups.map((group) => ({
    whenJa: group.whenJa,
    items: group.items.map((item) => ({ ...item, href: `/articles/${issues[String(item.issue)]}` })),
  }));
}

export const OUTLOOK_GROUPS = parseOutlook(raw);
export const OUTLOOK_COUNT = OUTLOOK_GROUPS.reduce((sum, group) => sum + group.items.length, 0);
