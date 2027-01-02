import { Link } from "@/i18n/navigation";
import type { FeatureImage } from "@/lib/features/features";
import { featureProgressLabelJa, type FeaturePromo } from "@/lib/features/promo";

/**
 * 特集の入口 (2026-12-01 田平氏 GO・core specs/2026-12-01-lvm-feature-index-2027-prophecy-design.md)。
 * 色は動画と同じ「札と朱」— 藍 #25324f・和紙の白 #f6f2e9・朱 #c94a2e。題は絵に焼き込まず
 * HTML の文字で出す。絵 (Midjourney) が届くまでは藍の地に題の文字で出す。
 */

const INDIGO = "bg-[#25324f]";
const WASHI = "text-[#f6f2e9]";
const VERMILION_BG = "bg-[#c94a2e]";
const VERMILION_TEXT = "text-[#c94a2e]";

/** 絵 (無ければ藍の地に題) — aspect は親が決める */
export function FeatureArt({
  hero,
  titleJa,
  size = "md",
  eager = false,
}: {
  hero: FeatureImage | null;
  titleJa: string;
  size?: "sm" | "md" | "lg";
  eager?: boolean;
}) {
  if (hero) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={hero.src}
        alt={hero.alt}
        width={hero.width}
        height={hero.height}
        loading={eager ? "eager" : "lazy"}
        className="h-full w-full object-cover"
      />
    );
  }
  const textSize = size === "lg" ? "text-2xl md:text-4xl" : size === "md" ? "text-base" : "text-[10px]";
  return (
    <div
      data-feature-art-fallback=""
      aria-hidden="true"
      className={`flex h-full w-full items-center justify-center ${INDIGO} ${WASHI}`}
    >
      <span className={`px-2 text-center font-bold leading-tight tracking-wide ${textSize}`}>
        {titleJa.replace(/^特集\s*/, "")}
      </span>
    </div>
  );
}

/** 朱の小さな「特集」の札 */
export function FeatureBadge() {
  return (
    <span
      className={`inline-block rounded-sm px-1.5 py-0.5 text-[10px] font-bold leading-none ${VERMILION_BG} ${WASHI}`}
    >
      特集
    </span>
  );
}

/**
 * 右の列の一番上のカード (記事のページ・一覧・動画のページ)。VideoRailCard と同じ形。
 * 索引扱い (data-index-nav)。
 */
export function FeatureRailCard({ promo }: { promo: FeaturePromo }) {
  return (
    <section
      data-feature-rail={promo.slug}
      data-index-nav=""
      className="rounded-lg border border-border-primary bg-bg-secondary p-3"
    >
      <h2 className="mb-2 flex items-center gap-2 text-xs font-bold text-text-primary">
        <FeatureBadge />
        <span>{promo.titleJa}</span>
      </h2>
      <Link href={promo.href} className="group block">
        <div className="aspect-[16/9] overflow-hidden rounded">
          <FeatureArt hero={promo.hero} titleJa={promo.titleJa} size="md" />
        </div>
        <p className="mt-2 text-sm font-bold leading-snug text-text-primary group-hover:text-accent">
          {promo.taglineJa}
        </p>
        <p className={`mt-1.5 text-[11px] font-bold ${VERMILION_TEXT}`}>
          ▶ 特集の一覧へ
          <span className="ml-2 font-normal text-text-tertiary">{featureProgressLabelJa(promo)}</span>
        </p>
      </Link>
    </section>
  );
}

/**
 * トップの見出し「いまを見る・今日を読む・未来を描く」の右の札 (2026-12-01 田平氏の案)。
 * 高さは見出しの 2 行ぶんに収め、下の速報の帯や 3 列を押し下げない。
 */
export function FeatureMastheadCard({ promo }: { promo: FeaturePromo }) {
  return (
    <Link
      href={promo.href}
      data-feature-masthead={promo.slug}
      data-index-nav=""
      className="group flex min-w-0 items-center gap-3 rounded-lg border border-border-primary bg-bg-secondary p-2 pr-4 hover:border-[#c94a2e]"
    >
      <span className="block h-14 w-[100px] shrink-0 overflow-hidden rounded">
        <FeatureArt hero={promo.thumb ?? promo.hero} titleJa={promo.titleJa} size="sm" eager />
      </span>
      <span className="min-w-0">
        <span className="flex items-center gap-2">
          <FeatureBadge />
          <span className="truncate text-sm font-bold text-text-primary group-hover:text-accent">
            {promo.titleJa.replace(/^特集\s*/, "")}
          </span>
        </span>
        <span className="mt-1 block truncate text-[11px] text-text-secondary">{promo.taglineJa}</span>
        <span className={`mt-0.5 block text-[11px] font-bold ${VERMILION_TEXT}`}>
          {featureProgressLabelJa(promo)} ▶
        </span>
      </span>
    </Link>
  );
}

/**
 * スマホ (xl 未満) の見出しの下に、有効な特集の札を渡した順に縦に並べる (2026-12-18 田平氏
 * 「2 つ並べて」)。12/7 から右の列は 2 つまで並ぶが、札は 1 枠のままで、2 つ目の特集が
 * スマホに出ていなかった。広い画面 (xl) では右の列の一番上のカードが受け持つので隠す。
 * 特集が無ければ枠ごと出さない。
 */
export function FeatureMastheadStack({ promos }: { promos: readonly FeaturePromo[] }) {
  if (promos.length === 0) return null;
  return (
    <div data-feature-masthead-stack="" className="mt-3 flex flex-col gap-2 xl:hidden">
      {promos.map((promo) => (
        <FeatureMastheadCard key={promo.slug} promo={promo} />
      ))}
    </div>
  );
}


/**
 * 「特集」の棚 (2027-01-02 田平氏 GO)。一番上の期間を終えた特集を、小さな絵と題の行で並べる。
 * 置き場所は「最新の記事」のすぐ上に固定 (トップ・記事・動画・一覧の右の列)。期限は無い。
 * 索引扱い (data-index-nav)。特集が無ければ枠ごと出さない。
 */
export function FeatureShelf({ promos }: { promos: readonly FeaturePromo[] }) {
  if (promos.length === 0) return null;
  return (
    <section
      data-feature-shelf=""
      data-index-nav=""
      className="rounded-lg border border-border-primary bg-bg-secondary p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs font-bold text-text-primary">特集</h2>
        <Link
          href="/features"
          className="whitespace-nowrap text-[11px] font-bold text-accent hover:underline"
        >
          特集の一覧
        </Link>
      </div>
      <ul className="mt-2 divide-y divide-border-primary border-t border-border-primary">
        {promos.map((promo) => (
          <li key={promo.slug}>
            <Link
              href={promo.href}
              data-feature-shelf-item={promo.slug}
              className="group flex min-w-0 items-center gap-3 py-2.5"
            >
              <span className="block h-[54px] w-24 shrink-0 overflow-hidden rounded">
                <FeatureArt hero={promo.thumb ?? promo.hero} titleJa={promo.titleJa} size="sm" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold leading-snug text-text-primary group-hover:text-accent">
                  {promo.titleJa.replace(/^特集\s*/, "")}
                </span>
                <span className="mt-0.5 block text-[11px] leading-snug text-text-secondary">
                  {promo.taglineJa}
                </span>
                <span className="mt-0.5 block text-[11px] text-text-tertiary">
                  {featureProgressLabelJa(promo)}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
