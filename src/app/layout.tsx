import "../tailwind.css";
import type { Metadata } from "next";
import { DARK_QUERY, THEME_COLORS, THEME_STORAGE_KEY } from "@/lib/theme";

export const metadata: Metadata = {
  title: "Jason Playground — Frontend Experiments",
  description: "A personal playground of small frontend experiments and tools, built with Next.js, TypeScript and Tailwind CSS.",
  // viewport-fit=cover: in standalone mode the page draws under the notch and
  // home bar; the Playground wrapper below pads by the safe-area insets.
  viewport: { width: "device-width", initialScale: 1, viewportFit: "cover" },
  // iOS "Zum Home-Bildschirm": full screen, own name. The icon comes from
  // src/app/apple-icon.png, the manifest from src/app/manifest.ts.
  appleWebApp: { capable: true, title: "Playground", statusBarStyle: "default" },
  applicationName: "Playground",
};

// Runs before the first paint so the dark theme is applied without a light
// flash. Must stay tiny and dependency-free; mirrors isDarkTheme() in
// src/lib/theme.ts: a stored choice (localStorage "theme") wins, otherwise
// the system setting (prefers-color-scheme). Sets class "dark" on <html>.
// It also creates <meta name="theme-color"> (browser-bar colour) itself:
// a React-rendered meta whose content the script changed gets duplicated on
// hydration, so this tag stays outside React and syncThemeColor() updates it.
const themeScript = `try{var s=null;try{s=localStorage.getItem("${THEME_STORAGE_KEY}")}catch(e){}var d=s==="dark"||(s!=="light"&&matchMedia("${DARK_QUERY}").matches);if(d)document.documentElement.classList.add("dark");var m=document.createElement("meta");m.name="theme-color";m.content=d?"${THEME_COLORS.dark}":"${THEME_COLORS.light}";document.head.appendChild(m)}catch(e){}`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {

  return (
    // The theme script may add the "dark" class before React hydrates.
    <html lang="de" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <Playground>{children}</Playground>
      </body>
    </html>
  );
}

function Playground({ children }: { children: React.ReactNode;}) {
  return (
    // 100dvh instead of h-screen: on phones 100vh is taller than the visible
    // area while the address bar is shown, which hid the footer.
    // The safe-area paddings are 0 everywhere except under a notch / home bar
    // (only with viewport-fit=cover, i.e. mostly as a home-screen app); the
    // background fills that strip in the page colour.
    <div className="flex h-[100dvh] w-screen flex-row bg-snow-100 dark:bg-night-300 pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)]">
      {children}
    </div>
  );
}
