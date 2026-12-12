/** The colour theme someone picked in the header. "system" follows the device (prefers-color-scheme). */
export type Theme = "light" | "dark" | "system";

export const THEMES: readonly Theme[] = ["light", "dark", "system"];

/**
 * cookie set by the theme switch, read by the root layout so the first paint is already in the right theme.
 * Prefixed, because cookies on localhost are shared by every port, so other dev apps would see a plain "theme".
 */
export const THEME_COOKIE = "rb_theme";

export function parseTheme(value: unknown): Theme {
  return value === "light" || value === "dark" ? value : "system";
}

/** the value of <html data-theme>: none for "system", so the CSS media query decides */
export function themeAttribute(theme: Theme): "light" | "dark" | undefined {
  return theme === "system" ? undefined : theme;
}
