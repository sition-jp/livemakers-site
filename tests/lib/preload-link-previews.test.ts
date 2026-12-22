import { afterEach, expect, it, vi } from "vitest";

await vi.hoisted(async () => {
  const { AsyncLocalStorage } = await import("node:async_hooks");
  (globalThis as { AsyncLocalStorage?: unknown }).AsyncLocalStorage = AsyncLocalStorage;
});
// React の cache は RSC の描画の中だけで値を覚える。テストでは 1 回の描画を 1 つの値で表す
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: <T,>(create: () => T) => {
    let value: T | undefined;
    return () => (value ??= create());
  },
}));
vi.mock("next/cache", () => ({ unstable_cache: <T,>(fn: T) => fn }));

import { preloadLinkPreviews, resolvedLinkPreviews } from "@/lib/articles/link-preview";

afterEach(() => vi.unstubAllGlobals());

it("fetches each source once, stores failures as the fallback, and keeps the given order", async () => {
  const fetchMock = vi.fn(async (url: string) => {
    if (url.includes("slow")) await new Promise((resolve) => setTimeout(resolve, 10));
    if (url.includes("down")) throw new Error("down");
    return new Response('<meta property="og:site_name" content="Site">', {
      headers: { "content-type": "text/html" },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  const urls = ["https://slow.example/", "https://down.example/", "https://fast.example/"];

  await preloadLinkPreviews([...urls, urls[0]]);
  await preloadLinkPreviews(urls);

  expect(fetchMock).toHaveBeenCalledTimes(3);
  expect([...resolvedLinkPreviews()]).toEqual([
    [urls[0], { image: null, siteName: "Site" }],
    [urls[1], { image: null, siteName: "down.example" }],
    [urls[2], { image: null, siteName: "Site" }],
  ]);
});
