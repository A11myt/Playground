/** Browser-bar colours (`<meta name="theme-color">`), matching the page background. */
export const THEME_COLORS = {
  light: "#D8DEE9", // snow-100
  dark: "#2E3440", // night-300
} as const;

/** Updates the theme-color meta tag so the mobile browser bar follows the theme. */
export function syncThemeColor(isDark: boolean, doc: Document = document): void {
  doc
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", isDark ? THEME_COLORS.dark : THEME_COLORS.light);
}
