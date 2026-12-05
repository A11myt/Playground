import "../tailwind.css";
import type { Metadata } from "next";
import { THEME_COLORS } from "@/lib/theme";

export const metadata: Metadata = {
  title: "Jason Playground — Frontend Experiments",
  description: "A personal playground of small frontend experiments and tools, built with Next.js, TypeScript and Tailwind CSS.",
  viewport: { width: "device-width", initialScale: 1 },
};

// Runs before the first paint so a stored dark theme is applied without a
// light flash. Must stay tiny and dependency-free; mirrors the toggle in
// page.tsx (localStorage key "theme", class "dark" on <html>).
// It also creates <meta name="theme-color"> (browser-bar colour) itself:
// a React-rendered meta whose content the script changed gets duplicated on
// hydration, so this tag stays outside React and syncThemeColor() updates it.
const themeScript = `try{var d=localStorage.getItem("theme")==="dark";if(d)document.documentElement.classList.add("dark");var m=document.createElement("meta");m.name="theme-color";m.content=d?"${THEME_COLORS.dark}":"${THEME_COLORS.light}";document.head.appendChild(m)}catch(e){}`;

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
    <div className="flex h-[100dvh] w-screen flex-row">
      {children}
    </div>
  );
}
