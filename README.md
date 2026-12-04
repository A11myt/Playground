# Playground

Persönlicher Frontend-Spielplatz: kleine Tools und UI-Experimente in einer
Next.js-App, die man per Seitenleiste, Mausrad oder Zifferntasten (1–9)
durchblättert. Mit Dark Mode (Nord-Farben) und eigener Farbpalette.

## Tools

| # | Tool | Was es macht |
|---|------|--------------|
| 1 | Übersicht | Kacheln aller Tools, Klick oder Ziffer springt hin |
| 2 | Text Cutter | Entfernt Leerzeichen außerhalb von `"…"` (z. B. JSON kompakt machen), mit Kopieren-Button |
| 3 | Prio List | Mini-Aufgabenliste mit drei Prioritäten |
| 4 | Radial Menu | Kreisförmiges Kontextmenü mit Animation |
| 5 | Calculator | Taschenrechner mit Kettenrechnung, `%` wie am Tischrechner, Tastatur nach Klick in den Rechner |
| 6 | Pizza Calc | Vergleicht zwei Pizzen nach Preis pro cm² |
| 7 | Scroll Animation | CSS `animation-timeline: view()` zum Einblenden beim Scrollen |
| 8 | Colors | Komplette Palette aus `tailwind.config.ts`, Klick kopiert die Klasse |

## Stack

Next.js 13 (App Router), React 18, TypeScript, Tailwind CSS 3, Vitest,
Storybook 7 (eingerichtet, noch ohne Stories).

## Loslegen

```bash
npm ci
npm run tailwind   # src/styles/globals.css -> src/tailwind.css (wird eingecheckt)
npm run dev        # http://localhost:3000
```

Während der Entwicklung zusätzlich `npm run tailwind-watcher` laufen lassen,
sonst fehlen neue Tailwind-Klassen (das CSS wird nicht von Next erzeugt,
sondern als `src/tailwind.css` vorgebaut).

## Prüfen

```bash
npm run lint
npm test           # Vitest, reine Logik in src/lib
npm run tailwind && npm run build
```

## Aufbau

```
src/app/          Layout, Seite, Navbar, Modal-Rahmen
src/components/   atomics / molecules (Tools und UI-Bausteine)
src/tools/        größere Tools (PizzaCalc)
src/lib/          reine Logik ohne React, mit Tests in src/lib/__tests__
```

Neues Tool: Komponente anlegen, in `src/app/page.tsx` in `modalConfigs`
eintragen. Rechenlogik am besten nach `src/lib/` und dort testen.

Ideen und nächste Schritte: [docs/ROADMAP.md](docs/ROADMAP.md).
