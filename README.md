# Playground

Persönlicher Frontend-Spielplatz: kleine Tools und UI-Experimente in einer
Next.js-App, die man per Seitenleiste, Mausrad, Zifferntasten (1–9) oder
Pfeil-/Bild-Tasten (Pos1/Ende springen an die Enden), die Pfeilknöpfe in der
Fußleiste oder am Handy per Wischen (hoch/links = weiter, runter/rechts =
zurück) durchblättert. Mit Dark Mode (Nord-Farben) und eigener Farbpalette.
Jedes Tool ist direkt verlinkbar, z. B. `/#calculator` oder `/#5`.

## Tools

| # | Tool | Was es macht |
|---|------|--------------|
| 1 | Übersicht | Kacheln aller Tools, Klick oder Ziffer springt hin |
| 2 | Text Cutter | Entfernt Leerzeichen außerhalb von `"…"` (z. B. JSON kompakt machen, `\"` zählt als Teil des Strings), mit Kopieren-Button |
| 3 | Prio List | Mini-Aufgabenliste mit drei Prioritäten, bleibt im Browser gespeichert |
| 4 | Radial Menu | Kreisförmiges Kontextmenü mit Animation |
| 5 | Calculator | Taschenrechner mit Kettenrechnung, `%` wie am Tischrechner, Tastatur nach Klick in den Rechner |
| 6 | Pizza Calc | Vergleicht zwei Pizzen nach Preis pro cm² |
| 7 | Scroll Animation | CSS `animation-timeline: view()` zum Einblenden beim Scrollen |
| 8 | Colors | Komplette Palette aus `tailwind.config.ts`, Klick kopiert die Klasse |

## Stack

Next.js 13 (App Router), React 18, TypeScript, Tailwind CSS 3, Vitest,
Playwright (Smoke-Tests), Storybook 7 (eingerichtet, noch ohne Stories).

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
npm run typecheck  # tsc --noEmit, prüft auch Tests und e2e
npm test           # Vitest, reine Logik in src/lib
npm run tailwind && npm run build
npm run e2e        # Playwright gegen den Build (startet next start auf :3100)
npm run shots      # optional: Screenshots aller Tools (Handy hell/dunkel, Desktop)
```

`npm run e2e` läuft in zwei Projekten: `desktop` (1280×800) und `mobile`
(Pixel 7 mit Touch). Handy-spezifische Prüfungen stehen in
`e2e/mobile.spec.ts`. `npm run shots` legt PNGs nach
`e2e/.results/shots/` (nicht eingecheckt).

Die Smoke-Tests (`e2e/smoke.spec.ts`) öffnen jedes Tool, prüfen auf
Konsolenfehler und decken Deep Links, Dark Mode vor der Hydration, das
Speichern der Prio List und den Text Cutter ab. Einmalig nötig:
`npx playwright install chromium` (auf der claude-box schon vorhanden).

## Aufbau

```
src/app/          Layout, Seite, Navbar, Modal-Rahmen
src/components/   atomics / molecules (Tools und UI-Bausteine)
src/tools/        größere Tools (PizzaCalc)
src/lib/          reine Logik ohne React, mit Tests in src/lib/__tests__
e2e/              Playwright-Tests (Desktop + Handy)
scripts/          Hilfsskripte (Screenshots)
```

Neues Tool: Komponente anlegen, in `src/app/page.tsx` in `modalConfigs`
eintragen (der Deep Link ergibt sich aus dem Namen) und den Namen in die
Liste im ersten Smoke-Test aufnehmen. Rechenlogik am besten nach `src/lib/` und dort testen.

Ideen und nächste Schritte: [docs/ROADMAP.md](docs/ROADMAP.md).
