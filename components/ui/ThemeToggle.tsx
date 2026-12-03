"use client";

import { useEffect, useState } from "react";

import { THEME_STORAGE_KEY, type ThemeName } from "@/lib/theme/theme-init";

export { THEME_STORAGE_KEY, type ThemeName };

function applyTheme(theme: ThemeName) {
  // Light is the default: it is expressed as the *absence* of the attribute
  // so a fresh visitor with no storage gets light without any JS running.
  if (theme === "dark") {
    document.documentElement.setAttribute("data-theme", "dark");
  } else {
    document.documentElement.removeAttribute("data-theme");
  }
}

export function ThemeToggle() {
  // The server render assumes the light default. The real theme is synced
  // from the DOM after mount (set pre-paint by the inline init script in the
  // locale layout — stored choice, else the device setting), so hydration
  // never mismatches.
  const [theme, setTheme] = useState<ThemeName>("light");

  useEffect(() => {
    const root = document.documentElement;
    const sync = () =>
      setTheme(root.getAttribute("data-theme") === "dark" ? "dark" : "light");
    sync();
    // 押したことがない人は端末の設定に従う。ページを開いたまま端末が
    // 切り替わると初期化スクリプトが data-theme を書き換えるので、それに合わせる
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);

  function select(next: ThemeName) {
    setTheme(next);
    applyTheme(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Storage unavailable (private mode etc.) — the theme still applies
      // for the current page view.
    }
  }

  return (
    <div
      role="group"
      aria-label="Theme"
      className="flex border border-border-primary p-0.5"
    >
      {(["light", "dark"] as const).map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={theme === option}
          onClick={() => select(option)}
          className={`px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-label transition-colors focus-visible:outline focus-visible:outline-1 focus-visible:outline-pillar-overview sm:px-2 ${
            theme === option
              ? "bg-text-primary text-bg-primary"
              : "text-text-tertiary hover:text-text-primary"
          }`}
        >
          {option === "light" ? "Light" : "Dark"}
        </button>
      ))}
    </div>
  );
}
