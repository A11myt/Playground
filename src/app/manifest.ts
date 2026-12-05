import type { MetadataRoute } from "next";
import { THEME_COLORS } from "@/lib/theme";

// Web app manifest (served as /manifest.webmanifest): lets the playground be
// added to the home screen and open full screen without browser chrome.
// No service worker on purpose: it is an online toy, offline caching would
// only add stale-version trouble.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Jason Playground",
    short_name: "Playground",
    description: "Kleine Frontend-Tools und UI-Experimente zum Durchblättern.",
    lang: "de",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: THEME_COLORS.dark,
    theme_color: THEME_COLORS.dark,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      // Same artwork: full-bleed background, content inside the safe zone.
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
