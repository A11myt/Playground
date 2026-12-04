import "../tailwind.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Jason Playground — Frontend Experiments",
  description: "A personal playground of small frontend experiments and tools, built with Next.js, TypeScript and Tailwind CSS.",
};

// Runs before the first paint so a stored dark theme is applied without a
// light flash. Must stay tiny and dependency-free; mirrors the toggle in
// page.tsx (localStorage key "theme", class "dark" on <html>).
const themeScript = `try{if(localStorage.getItem("theme")==="dark")document.documentElement.classList.add("dark")}catch(e){}`;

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
    <div className="w-screen h-screen flex flex-row ">
      {children}
    </div>
  );
}
