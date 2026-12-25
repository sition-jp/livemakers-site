/* @vitest-environment jsdom */
/**
 * テーマの初期化スクリプト (2026-12-03 田平氏 GO・A 案 = 端末の設定に従う)。
 * 押したことがある人は保存した色 (lmk-theme) を使い、押したことがない人は
 * 端末の prefers-color-scheme に従う。ページを開いたまま端末が切り替わったら追う。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { THEME_INIT_SCRIPT, THEME_STORAGE_KEY } from "@/lib/theme/theme-init";

type Listener = () => void;

function mockDevice(prefersDark: boolean) {
  const listeners: Listener[] = [];
  const mql = {
    matches: prefersDark,
    media: "(prefers-color-scheme: dark)",
    addEventListener: (_: string, fn: Listener) => listeners.push(fn),
    removeEventListener: vi.fn(),
  };
  vi.stubGlobal(
    "matchMedia",
    vi.fn((q: string) => {
      expect(q).toBe("(prefers-color-scheme: dark)");
      return mql;
    }),
  );
  return {
    flip(dark: boolean) {
      mql.matches = dark;
      listeners.forEach((fn) => fn());
    },
  };
}

function runScript() {
  // eslint-disable-next-line no-new-func
  new Function(THEME_INIT_SCRIPT)();
}

const theme = () => document.documentElement.getAttribute("data-theme");

beforeEach(() => {
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("data-theme-choice");
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("THEME_INIT_SCRIPT", () => {
  it("uses the lmk-theme storage key", () => {
    expect(THEME_STORAGE_KEY).toBe("lmk-theme");
  });

  it("follows a dark device when the visitor never chose", () => {
    mockDevice(true);
    runScript();
    expect(theme()).toBe("dark");
  });

  it("stays light on a light device when the visitor never chose", () => {
    mockDevice(false);
    runScript();
    expect(theme()).toBeNull();
  });

  it("keeps a stored light choice on a dark device", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "light");
    mockDevice(true);
    runScript();
    expect(theme()).toBeNull();
  });

  it("keeps a stored dark choice on a light device", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    mockDevice(false);
    runScript();
    expect(theme()).toBe("dark");
  });

  it("falls back to light when matchMedia is unavailable", () => {
    vi.stubGlobal("matchMedia", undefined);
    runScript();
    expect(theme()).toBeNull();
  });

  it("follows the device when storage throws (private mode)", () => {
    mockDevice(true);
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    runScript();
    expect(theme()).toBe("dark");
  });

  it("keeps an in-page choice on device switches when storage throws", () => {
    const device = mockDevice(false);
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    runScript();
    document.documentElement.setAttribute("data-theme-choice", "light");
    device.flip(true);
    expect(theme()).toBeNull();
  });

  it("tracks the device switching while the page is open (no choice stored)", () => {
    const device = mockDevice(false);
    runScript();
    device.flip(true);
    expect(theme()).toBe("dark");
    device.flip(false);
    expect(theme()).toBeNull();
  });

  it("ignores device switches once the visitor has chosen", () => {
    const device = mockDevice(false);
    runScript();
    window.localStorage.setItem(THEME_STORAGE_KEY, "light");
    device.flip(true);
    expect(theme()).toBeNull();
  });
});
