/* @vitest-environment jsdom */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { THEME_STORAGE_KEY } from "@/lib/theme/theme-init";

function mockDevice(prefersDark: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: prefersDark })),
  );
}

function blockStorage() {
  for (const method of ["getItem", "setItem", "removeItem"] as const) {
    vi.spyOn(Storage.prototype, method).mockImplementation(() => {
      throw new Error("blocked");
    });
  }
}

const theme = () => document.documentElement.getAttribute("data-theme");
const stored = () => window.localStorage.getItem(THEME_STORAGE_KEY);
const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

function expectPressed(name: "Auto" | "Light" | "Dark") {
  const pressed = screen
    .getAllByRole("button")
    .filter((b) => b.getAttribute("aria-pressed") === "true")
    .map((b) => b.textContent);
  expect(pressed).toEqual([name]);
}

beforeEach(() => {
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("data-theme-choice");
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("ThemeToggle", () => {
  it("offers Auto, Light and Dark, with Auto pressed for a visitor who never chose", () => {
    render(<ThemeToggle />);
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual([
      "Auto",
      "Light",
      "Dark",
    ]);
    expectPressed("Auto");
  });

  it("keeps Auto pressed when the device itself is dark", () => {
    // 初期化スクリプトが端末の設定でダークにした状態。選んだわけではない
    document.documentElement.setAttribute("data-theme", "dark");
    render(<ThemeToggle />);
    expectPressed("Auto");
    expect(theme()).toBe("dark");
  });

  it.each([
    ["light", "Light"],
    ["dark", "Dark"],
  ] as const)("shows a stored %s choice on mount", (value, label) => {
    window.localStorage.setItem(THEME_STORAGE_KEY, value);
    render(<ThemeToggle />);
    expectPressed(label);
  });

  it("switching to dark sets data-theme and persists the choice", () => {
    render(<ThemeToggle />);
    click("Dark");
    expect(theme()).toBe("dark");
    expect(stored()).toBe("dark");
    expectPressed("Dark");
  });

  it("switching to light removes the attribute (light = no attribute)", () => {
    render(<ThemeToggle />);
    click("Dark");
    click("Light");
    expect(theme()).toBeNull();
    expect(stored()).toBe("light");
    expectPressed("Light");
  });

  it("Auto forgets a stored light choice and goes dark on a dark device", () => {
    mockDevice(true);
    window.localStorage.setItem(THEME_STORAGE_KEY, "light");
    render(<ThemeToggle />);
    click("Auto");
    expect(stored()).toBeNull();
    expect(theme()).toBe("dark");
    expectPressed("Auto");
  });

  it("Auto forgets a stored dark choice and goes light on a light device", () => {
    mockDevice(false);
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    document.documentElement.setAttribute("data-theme", "dark");
    render(<ThemeToggle />);
    click("Auto");
    expect(stored()).toBeNull();
    expect(theme()).toBeNull();
    expectPressed("Auto");
  });

  it("Auto falls back to light when matchMedia is unavailable", () => {
    vi.stubGlobal("matchMedia", undefined);
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    document.documentElement.setAttribute("data-theme", "dark");
    render(<ThemeToggle />);
    click("Auto");
    expect(theme()).toBeNull();
  });

  it("follows a choice made in another tab", () => {
    mockDevice(false);
    render(<ThemeToggle />);
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    fireEvent(window, new StorageEvent("storage", { key: THEME_STORAGE_KEY }));
    expectPressed("Dark");
    expect(theme()).toBe("dark");
    window.localStorage.removeItem(THEME_STORAGE_KEY);
    fireEvent(window, new StorageEvent("storage", { key: THEME_STORAGE_KEY }));
    expectPressed("Auto");
    expect(theme()).toBeNull();
  });

  it("keeps the choice across a remount when storage is blocked", () => {
    blockStorage();
    mockDevice(false);
    // SiteChrome は市場データが届くとボタンを作り直す
    const { unmount } = render(<ThemeToggle />);
    click("Dark");
    unmount();
    render(<ThemeToggle />);
    expectPressed("Dark");
  });

  it("still applies the choice when storage is blocked", () => {
    blockStorage();
    mockDevice(false);
    render(<ThemeToggle />);
    expectPressed("Auto");
    click("Dark");
    expect(theme()).toBe("dark");
    expectPressed("Dark");
    click("Auto");
    expect(theme()).toBeNull();
    expectPressed("Auto");
  });
});
