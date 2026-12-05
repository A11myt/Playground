/** Browser-bar colours (`<meta name="theme-color">`), matching the page background. */
export const THEME_COLORS = {
  light: "#D8DEE9", // snow-100
  dark: "#2E3440", // night-300
} as const;

/** localStorage key of an explicit choice made with the toggle button. */
export const THEME_STORAGE_KEY = "theme";
export const DARK_QUERY = "(prefers-color-scheme: dark)";

export type StoredTheme = "light" | "dark" | null;

/** Anything but "light"/"dark" counts as "no choice made" (follow the system). */
export function parseStoredTheme(value: string | null | undefined): StoredTheme {
  return value === "light" || value === "dark" ? value : null;
}

/**
 * Dark or not: an explicit choice wins, otherwise the system setting.
 * The inline theme script in layout.tsx does the same before first paint;
 * keep both in sync.
 */
export function isDarkTheme(stored: StoredTheme, systemDark: boolean): boolean {
  return stored === null ? systemDark : stored === "dark";
}

/** Updates the theme-color meta tag so the mobile browser bar follows the theme. */
export function syncThemeColor(isDark: boolean, doc: Document = document): void {
  doc
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", isDark ? THEME_COLORS.dark : THEME_COLORS.light);
}

/** Sets the `dark` class on <html> and the browser-bar colour. */
export function applyTheme(isDark: boolean, doc: Document = document): void {
  doc.documentElement.classList.toggle("dark", isDark);
  syncThemeColor(isDark, doc);
}

export function readStoredTheme(): StoredTheme {
  try {
    return parseStoredTheme(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return null; // storage blocked: just follow the system
  }
}

export function storeTheme(theme: "light" | "dark"): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // blocked storage: the choice lasts until reload
  }
}
