import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// proxy.ts を通らずにページへ届いた要求でも、数字を読む前に止まることを確かめる
// (Next.js の proxy すり抜け CVE-2026-44575 / CVE-2026-45109 への備え)。
const state = vi.hoisted(() => ({ auth: null as string | null, load: vi.fn(async () => null) }));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(state.auth ? { authorization: state.auth } : {}),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("next-intl/server", () => ({ setRequestLocale: () => {} }));
vi.mock("@/lib/forecast-lab/feed", () => ({ loadForecastFeed: state.load }));

import ForecastLabPage from "@/app/[locale]/forecast-lab/page";

const basic = (pw: string) => `Basic ${btoa(`lvm:${pw}`)}`;
const open = (auth: string | null) => {
  state.auth = auth;
  return ForecastLabPage({ params: Promise.resolve({ locale: "ja" }) });
};

beforeEach(() => state.load.mockClear());
afterEach(() => vi.unstubAllEnvs());

describe("forecast-lab page without the proxy", () => {
  it.each([["no password sent", null], ["a wrong password", basic("wrong")]])(
    "is not found and never reads the feed with %s",
    async (_name, auth) => {
      vi.stubEnv("FORECAST_APP_PASSWORD", "s3cret");
      await expect(open(auth)).rejects.toThrow("NOT_FOUND");
      expect(state.load).not.toHaveBeenCalled();
    },
  );
  it("is not found when no password is configured", async () => {
    vi.stubEnv("FORECAST_APP_PASSWORD", "");
    await expect(open(basic(""))).rejects.toThrow("NOT_FOUND");
    expect(state.load).not.toHaveBeenCalled();
  });
  it("opens with the right password", async () => {
    vi.stubEnv("FORECAST_APP_PASSWORD", "s3cret");
    await expect(open(basic("s3cret"))).resolves.toBeTruthy();
    expect(state.load).toHaveBeenCalledOnce();
  });
});
