"use client";

import { useState } from "react";
import { THEME_COOKIE, THEMES, themeAttribute, type Theme } from "@/lib/theme";

const LABEL: Record<Theme, string> = { light: "Light", dark: "Dark", system: "Same as the device" };

const ICON: Record<Theme, string> = {
  light: "M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8z M12 2.5v2 M12 19.5v2 M4.6 4.6l1.4 1.4 M18 18l1.4 1.4 M2.5 12h2 M19.5 12h2 M4.6 19.4 6 18 M18 6l1.4-1.4",
  dark: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z",
  system: "M4 5h16v11H4z M9 20h6 M12 16v4",
};

/**
 * Light, dark, or whatever the device uses. Applies at once and is kept in a cookie, so the next page renders in it.
 * The layout mounts it with key={theme}: when a server render brings a theme picked in another tab, it starts over from that.
 */
export function ThemeSwitch({ initial }: { initial: Theme }) {
  const [theme, setTheme] = useState<Theme>(initial);

  function pick(next: Theme) {
    setTheme(next);
    const root = document.documentElement;
    // no transitions for this one frame, or buttons fade while the rest of the page has already flipped
    root.classList.add("theme-changing");
    const attribute = themeAttribute(next);
    if (attribute) root.dataset.theme = attribute;
    else delete root.dataset.theme;
    void getComputedStyle(root).color;
    requestAnimationFrame(() => root.classList.remove("theme-changing"));
    const secure = location.protocol === "https:" ? "; secure" : "";
    document.cookie = `${THEME_COOKIE}=${next}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax${secure}`;
  }

  return (
    <fieldset className="theme-switch">
      <legend className="sr-only">Theme</legend>
      {/* it needs JavaScript to apply and save a choice, so without it the device's theme is used and the switch is hidden */}
      <noscript>
        <style>{".theme-switch { display: none !important; }"}</style>
      </noscript>
      {THEMES.map((option) => (
        <label key={option} title={LABEL[option]}>
          <input
            type="radio"
            name="theme"
            value={option}
            checked={theme === option}
            onChange={() => pick(option)}
          />
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
            <path d={ICON[option]} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="sr-only">{LABEL[option]}</span>
        </label>
      ))}
    </fieldset>
  );
}
