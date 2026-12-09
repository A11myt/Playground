# Playground

Persönlicher Frontend-Spielplatz: kleine Tools und UI-Experimente in einer
Next.js-App, die man per Seitenleiste, Mausrad, Zifferntasten (1–9, `0` = Tool 10) oder
Pfeil-/Bild-Tasten (Pos1/Ende springen an die Enden), die Pfeilknöpfe in der
Fußleiste oder am Handy per Wischen (hoch/links = weiter, runter/rechts =
zurück) durchblättert. Mit Dark Mode (Nord-Farben; folgt der Systemeinstellung,
bis man per Knopf selbst wählt) und eigener Farbpalette.
Jedes Tool ist direkt verlinkbar, z. B. `/#calculator` oder `/#5`.
Am Handy lässt sich der Playground als App auf den Startbildschirm legen
(„Zum Home-Bildschirm“ bzw. „App installieren“): eigenes Icon, Vollbild,
Abstände für Notch und Home-Leiste. Kein Service Worker, also kein Offline-Modus.

**Befehlspalette** (Strg+K / ⌘K, `/` oder die Lupe oben rechts): Tool oder
Befehl tippen, ↑/↓ wählen, Enter führt aus. Die Suche ignoriert
Groß-/Kleinschreibung und Umlaute, kennt Stichwörter („todo“, „pomodoro“,
„wetter“), Anfangsbuchstaben („pc“ = Pizza Calc) und die Taste des Tools
(„0“ = Timer). Dazu Aktionen wie Farbschema und „Meine Daten“ und die
Inhalte der Tools: laufende Timer (oben, Enter zeigt sie im Timer), eigene
Timer-Vorlagen („Tee · 4:00 starten“ startet im Hintergrund, man bleibt im
aktuellen Tool, eine kurze Meldung bestätigt), gemerkte Orte („Wetter in
Kiel“) und offene Aufgaben (erst beim Tippen, springt zur Prio List).
Schnelleingabe statt Suche: `t 5`, `t 2:30 Tee` oder `timer 1,5 Nudeln`
startet einen Countdown im Hintergrund; `+ Milch kaufen !hoch @morgen` legt
eine Aufgabe an (`!hoch`/`!h`, `!mittel`/`!m`, `!niedrig`/`!n`; `@heute`,
`@morgen`, `@übermorgen`, `@fr`/`@freitag`, `@24.12.`, `@2026-12-24`;
ohne Angabe Mittel und ohne Datum). Was noch nicht passt, steht ausgegraut
mit Hinweis oben (`src/lib/quickEntry.ts`).
Rechnen: `2+3*4`, `(1,5+2)*3`, `2^10`, `200 + 19 %` zeigt das Ergebnis als
ersten Treffer (Punkt vor Strich, Klammern, Komma oder Punkt, `x`/`×`/`÷`).
`%` rechnet wie der Calculator: `a + b %` heißt „b Prozent von a dazu“,
sonst ist `b %` = b/100. Enter kopiert das Ergebnis, der zweite Treffer
öffnet den Calculator mit dem Ergebnis; beides landet im Calculator-Verlauf.
Eine einzelne Zahl bleibt eine Suche (Taste des Tools), `=+5` erzwingt
Rechnen (`src/lib/paletteMath.ts`).
Leer geöffnet stehen die zuletzt genutzten Einträge oben („zuletzt“,
höchstens fünf, nur in diesem Browser unter `palette.recent`, nicht in der
Sicherung) und unten Beispiele zum Antippen (`t 5 Tee`, `+ Milch @morgen`,
`19,90*3`). Beim Suchen gewinnt bei gleich gutem Treffer der zuletzt genutzte.
Suchlogik: `src/lib/commandPalette.ts`, Einträge aus den Tool-Daten:
`src/lib/paletteContent.ts`, zusammengesetzt in `src/app/page.tsx`
(`commands`). Den Timer steuert die Palette über ein Fenster-Event
(`src/components/utils/timerBridge.ts`), damit der Ton noch in der
Nutzergeste freigeschaltet wird.

**Meine Daten** (Knopf mit dem Datenbank-Symbol oben rechts): zeigt, was die
Tools in diesem Browser gespeichert haben (Aufgaben, Rechner-Verlauf, Orte,
Timer, Farbschema), setzt einzelne Tools zurück (zweimal tippen) und lädt
alles als JSON-Sicherung herunter (`playground-backup-JJJJ-MM-TT.json`).
„Sicherung laden …“ zeigt vor dem Übernehmen pro Tool, was in der Datei steht
und was gerade gespeichert ist; nur die angehakten Tools werden übernommen.
Prio List, Weather und die Timer-Vorlagen werden dabei standardmäßig **zusammengeführt** (per
Knopf auf „Ersetzen“ umschaltbar): Neue Aufgaben kommen ans Ende, gleiche
Aufgaben (gleicher Text, Groß-/Kleinschreibung egal) gelten als erledigt,
wenn sie es auf einem der Geräte sind, und bekommen ein fehlendes
Fälligkeitsdatum; gemerkte Orte werden vereinigt (max. 8), aktueller Ort und
Einheit bleiben; neue Timer-Vorlagen kommen dazu, laufende Timer bleiben.
Gelöschte Aufgaben kommen beim Zusammenführen zurück, wenn
das andere Gerät sie noch hat (es gibt keine Löschliste). Die übrigen Tools
werden ersetzt.
Der Dialog zeigt, wann zuletzt gesichert wurde (Datei oder Link,
`playground.lastBackup`, gehört nicht zur Sicherung). Ist das über 30 Tage
her, bekommt der Knopf einen orangen Punkt.
Zurücksetzen und Wiederherstellen wirken sofort, ohne Neuladen, und
Änderungen in einem zweiten Tab (z. B. neue Aufgabe, Farbschema) erscheinen
in den anderen offenen Tabs.
„Aufs Handy mitnehmen“ packt alles in einen Übertragungs-Link
(`/#daten=z.…`, deflate-komprimiert, base64url) und zeigt ihn als QR-Code.
Die Daten stehen nur im URL-Fragment, das der Browser nie an den Server
schickt. Öffnet das andere Gerät den Link, erscheint dieselbe Vorschau wie
beim Datei-Import, und die Daten verschwinden sofort aus der Adresszeile.
Ist der Link zu lang für einen gut scanbaren QR-Code (über Version 30, etwa
1,7 KB), bleibt „Link kopieren“/„Teilen …“. Der QR-Encoder ist eigener Code
ohne Abhängigkeit (`src/lib/qr.ts`), der Link steht in `src/lib/transfer.ts`.
Die Logik steht in `src/lib/backup.ts`; ein neues Tool mit gespeicherten
Daten trägt dort seinen Bereich in `DATA_AREAS` ein und liest seine Keys in
`useStorageChange(keys, …)` (`src/components/utils/useStorageChange.ts`) neu ein.

## Tools

| # | Tool | Was es macht |
|---|------|--------------|
| 1 | Übersicht | Kacheln aller Tools, Klick oder Ziffer springt hin |
| 2 | Text Cutter | Entfernt Leerzeichen außerhalb von `"…"` (z. B. JSON kompakt machen, `\"` zählt als Teil des Strings), mit Kopieren-Button |
| 3 | Prio List | Mini-Aufgabenliste mit drei Prioritäten, bleibt im Browser gespeichert. Text antippen = umbenennen, Prioritäts-Badge antippen = Hoch → Mittel → Niedrig, „Erledigte löschen“ räumt auf. Griff ⠿ ziehen (oder fokussieren und ↑/↓) sortiert innerhalb einer Priorität um; nach dem Löschen gibt es 6 s lang „Rückgängig“. Optional mit Fälligkeitsdatum (beim Anlegen oder per Text antippen): „heute fällig“, „morgen“, Wochentag, Überfälliges rot und oben mitgezählt |
| 4 | Radial Menu | Kreisförmiges Kontextmenü mit Animation |
| 5 | Calculator | Taschenrechner mit Kettenrechnung, `%` wie am Tischrechner, wiederholtes `=` wiederholt die letzte Rechnung (`2 + 3 = =` → 8), Tastatur nach Klick in den Rechner, `±`-Taste (Tastatur: F9), Verlauf der letzten 10 Rechnungen (gespeichert, Eintrag antippen übernimmt das Ergebnis, „Kopieren“ legt ihn als Text in die Zwischenablage) |
| 6 | Pizza Calc | Vergleicht zwei Angebote nach Preis pro cm²: rund (Durchmesser) oder Blech (Länge × Breite), mit Anzahl (z. B. „2 kleine gegen 1 große“). Sagt, welches Angebot günstiger ist und um wie viel; Eingaben bleiben gespeichert, „Zurücksetzen“ leert sie |
| 7 | Scroll Animation | CSS `animation-timeline: view()` zum Einblenden beim Scrollen |
| 8 | Colors | Komplette Palette aus `tailwind.config.ts`, Klick kopiert die Klasse |
| 9 | Weather | Aktuelles Wetter, die nächsten 24 Stunden (seitlich scrollbar) und 7 Tage Vorhersage (Open-Meteo, ohne API-Key), Ortssuche oder eigener Standort, °C/°F umschaltbar; merkt sich Ort und Einheit. Mit ☆ kommen bis zu 8 Orte in die Schnellauswahl (Chips unter der Suche) |
| 10 | Timer | Countdown mit Schnellwahl (1–25 min), eigener Dauer (`7`, `1,5`, `2:30`, `1:00:00`), „+1 min“ und Alarm (Piepton + Vibration). Mit „+ Timer“ laufen bis zu 8 Countdowns parallel, jeder optional mit Namen („Nudeln“, „Tee“) und eigenem Alarm; die Chips oben wechseln, ✕ entfernt einen. „☆ Als Vorlage merken“ legt Name + Dauer als eigene Vorlage ab („Tee · 4:00“, bis 12, „Bearbeiten“ löscht). Läuft der angezeigte Timer, startet eine Vorlage/Schnellwahl einen zweiten Timer daneben, statt ihn anzuhalten. Intervall-Modus für Pomodoro (25/5 × 4), Tabata (20 s/10 s × 8), 40/20 × 8 oder eigene Arbeit/Pause/Runden: zwei hohe Pieptöne = Arbeit, ein tiefer = Pause, Fortschrittsbalken, Tab-Titel `🔁 Arbeit 3/8 0:12`. Der Alarm wiederholt sich (einstellbar: einmal, 30 s, 1 min, 3 min), bis man „Alarm aus“ tippt; die Leiste dafür erscheint unten auf jedem Tool (`Esc` geht auch). Unter „Alarm:“ optional eine Browser-Benachrichtigung, wenn der Tab im Hintergrund ist, und „Bildschirm anlassen“, solange ein Timer läuft (beides nur über HTTPS oder localhost). Stoppuhr mit Runden. Läuft über Zeitstempel weiter, auch bei gesperrtem Handy oder nach Neuladen. Restzeit steht im Tab-Titel (der nächste ablaufende Countdown mit Name, z. B. `⏳ 2:59 Tee (+1)`); Tastatur: Leertaste Start/Pause (bei klingelndem Alarm: Alarm aus), `R` Zurücksetzen, `+` 1 min, `L` Runde, `Esc` Alarm aus |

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
src/tools/        größere Tools (PizzaCalc, WeatherApp)
src/lib/          reine Logik ohne React, mit Tests in src/lib/__tests__
e2e/              Playwright-Tests (Desktop + Handy)
scripts/          Hilfsskripte (Screenshots, App-Icons)
```

Farben: Die Variablen in `src/styles/globals.css` enthalten RGB-Kanäle
(`--snow-50: 236 239 244;`, Hex als Kommentar), `tailwind.config.ts` macht
daraus `rgb(var(--snow-50) / <alpha-value>)`. Dadurch funktionieren
Deckkraft-Klassen wie `bg-snow-50/90`. Außerhalb von Tailwind:
`rgb(var(--snow-50))`. Neue Farbe: Variable als Kanäle anlegen, mit
`channel("--name")` in die Config eintragen; `colors.test.ts` prüft beides.

Weather: Netzwerk-Tests mocken Open-Meteo mit den JSON-Dateien in
`e2e/fixtures/`, `npm run shots` ebenso.

App-Icons: Quelle ist `scripts/icon.svg` (auch als Favicon `src/app/icon.svg`).
Nach Änderungen `npm run icons` ausführen, das rendert die PNGs
(`public/icons/`, `src/app/apple-icon.png`) per Playwright; sie werden eingecheckt.
Das Manifest kommt aus `src/app/manifest.ts`.

Am Handy gilt: Tap-Ziele mindestens 40 px, Formularfelder mindestens 16 px
Schrift (sonst zoomt iOS beim Antippen), Hinweise für Maus/Tastatur mit
`touch:hidden` ausblenden. `e2e/mobile.spec.ts` prüft das für alle Tools.

Neues Tool: Komponente anlegen, in `src/app/page.tsx` in `modalConfigs`
eintragen (der Deep Link ergibt sich aus dem Namen) und den Namen in die
Liste im ersten Smoke-Test aufnehmen. Rechenlogik am besten nach `src/lib/` und dort testen.

Ideen und nächste Schritte: [docs/ROADMAP.md](docs/ROADMAP.md).
