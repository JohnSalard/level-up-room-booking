import { describe, expect, it } from "vitest";
import { parseTheme, THEME_COOKIE, themeAttribute, THEMES } from "../../apps/web/lib/theme.ts";

describe("theme", () => {
  it("keeps light and dark and falls back to the device for anything else", () => {
    expect(parseTheme("light")).toBe("light");
    expect(parseTheme("dark")).toBe("dark");
    expect(parseTheme("system")).toBe("system");
    expect(parseTheme(undefined)).toBe("system");
    expect(parseTheme("Dark")).toBe("system");
    expect(parseTheme("<script>")).toBe("system");
  });

  it("sets data-theme only for a fixed choice", () => {
    expect(themeAttribute("light")).toBe("light");
    expect(themeAttribute("dark")).toBe("dark");
    expect(themeAttribute("system")).toBeUndefined();
  });

  it("offers the three choices in order", () => {
    expect(THEMES).toEqual(["light", "dark", "system"]);
  });

  it("names its cookie after the app, since localhost cookies are shared by every port", () => {
    expect(THEME_COOKIE).toMatch(/^rb_/);
  });
});
