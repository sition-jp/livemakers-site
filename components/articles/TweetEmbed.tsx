import { getXPost, xPostDateJst, type XPostResult } from "@/lib/articles/x-post";

/**
 * 記事の肝ツイート 1 本の静的カード (2026-08-14 田平氏 GO — Phase 2)。
 * サーバーで取った本文を自前で描き、カード全体を投稿へのリンクにする。
 * prose 配下で崩れないよう not-prose で切る。
 *
 * 取得できないときは空欄にせず、記事本文から分かる投稿者と日付だけのカードを出す
 * (2026-12-22 — X の仕様変更で全記事が空欄になったため)。削除された投稿は
 * リンク先が無いので何も描かない。
 *
 * いいね数など取得のたびに変わる値は載せない (ページの中身が変わると Vercel の
 * ISR 書き込みが増える)。
 */
type Props = { id: string; handle: string };

export async function TweetEmbed({ id, handle }: Props) {
  return <TweetCardView id={id} handle={handle} result={await getXPost(id)} />;
}

export function TweetCardView({ id, handle, result }: Props & { result: XPostResult }) {
  if (result.status === "missing") return null;
  const post = result.status === "ok" ? result.post : null;
  const date = xPostDateJst(id);
  return (
    <a
      href={post?.url ?? `https://x.com/${handle}/status/${id}`}
      target="_blank"
      rel="noopener noreferrer"
      data-topic-tweet={id}
      className="not-prose mx-auto my-6 block max-w-[550px] rounded-xl border border-border-primary bg-bg-secondary px-4 py-3 no-underline transition-colors hover:bg-bg-tertiary"
    >
      <span className="block text-sm">
        {post ? <span className="mr-1.5 font-semibold text-text-primary">{post.authorName}</span> : null}
        <span className={post ? "text-text-tertiary" : "font-semibold text-text-primary"}>
          @{post?.handle ?? handle}
        </span>
      </span>
      {post?.text ? (
        <span
          lang={post.lang ?? undefined}
          className="mt-2 block whitespace-pre-line text-[0.9375rem] leading-relaxed text-text-primary [overflow-wrap:anywhere]"
        >
          {post.text}
        </span>
      ) : null}
      <span className="mt-2 flex flex-wrap justify-between gap-x-3 text-xs text-text-tertiary">
        {date ? <time dateTime={date}>{date}</time> : null}
        <span>{post?.hasMedia ? "画像・動画を X で見る" : "X で投稿を見る"} ↗</span>
      </span>
    </a>
  );
}
