"use client";

import { useEffect, useState } from "react";
import {
  THEME_CHOICE_ATTRIBUTE,
  THEME_STORAGE_KEY,
  prefersDarkDevice,
  readStoredTheme,
  type ThemeName,
} from "@/lib/theme/theme-init";

/** auto = 保存した色なし (端末の設定に従う)。light / dark = 押して選んだ色。 */
type ThemeChoice = "auto" | ThemeName;

const OPTIONS: readonly { value: ThemeChoice; label: string }[] = [
  { value: "auto", label: "Auto" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

function applyTheme(choice: ThemeChoice) {
  const theme =
    choice === "auto" ? (prefersDarkDevice() ? "dark" : "light") : choice;
  // Light is the default: it is expressed as the *absence* of the attribute
  // so a fresh visitor with no storage gets light without any JS running.
  if (theme === "dark") {
    document.documentElement.setAttribute("data-theme", "dark");
  } else {
    document.documentElement.removeAttribute("data-theme");
  }
}

export function ThemeToggle() {
  // The server render assumes no stored choice. The real choice is read after
  // mount, so hydration never mismatches. The page colour itself is already
  // set pre-paint by the inline init script in the locale layout.
  const [choice, setChoice] = useState<ThemeChoice>("auto");

  useEffect(() => {
    setChoice(readStoredTheme() ?? "auto");
    // 別のタブで選び直したら、このタブの色とボタンも合わせる (key が null = 全消去)
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== THEME_STORAGE_KEY) return;
      const next = readStoredTheme() ?? "auto";
      setChoice(next);
      applyTheme(next);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  function select(next: ThemeChoice) {
    setChoice(next);
    applyTheme(next);
    try {
      if (next === "auto") {
        // 保存した色を消す = 押したことがない状態に戻す。以後は初期化
        // スクリプトが端末の切り替わりも追う
        window.localStorage.removeItem(THEME_STORAGE_KEY);
      } else {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      }
    } catch {
      // Storage unavailable (private mode etc.) — keep the choice on <html>
      // so it survives a toggle remount and device switches on this page.
      document.documentElement.setAttribute(THEME_CHOICE_ATTRIBUTE, next);
    }
  }

  return (
    <div
      role="group"
      aria-label="Theme"
      className="flex border border-border-primary p-0.5"
    >
      {OPTIONS.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          aria-pressed={choice === value}
          onClick={() => select(value)}
          className={`px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-label transition-colors focus-visible:outline focus-visible:outline-1 focus-visible:outline-pillar-overview sm:px-2 ${
            choice === value
              ? "bg-text-primary text-bg-primary"
              : "text-text-tertiary hover:text-text-primary"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
