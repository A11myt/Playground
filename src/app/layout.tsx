import "../tailwind.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Jason Playground — Frontend Experiments",
  description: "A personal playground of small frontend experiments and tools, built with Next.js, TypeScript and Tailwind CSS.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {

  return (
    <html lang="de">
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
