# Urlaubsvorhaben: Playground am Handy

Branch `claude/urlaub-20261204`, ein Draft-PR für den ganzen Urlaub (bis 2026-12-07).

## Ziel

Den Playground auf dem Handy so gut bedienbar machen wie am Rechner:
blättern per Wischen statt Mausrad, Vor/Zurück-Knöpfe, Tools, die auf 390 px
Breite nicht gequetscht sind, als App auf den Startbildschirm legbar und
mit Tests im Handy-Format, damit das so bleibt.

## Warum

Jason steuert die claude-box vom Handy, der Playground ist aber auf Maus und
Tastatur gebaut: Navigation per Mausrad und Ziffern gibt es am Handy nicht,
die Fußleiste sagt „Weiter scrollen für mehr“, der aktive Tool-Chip liegt
oft außerhalb des Bildes. Die Roadmap führt „Mobile“ schon unter „Jetzt“.

## Meilensteine

- [x] **M1 Mobile-Basis und Tests im Handy-Format.** Playwright-Projekt
      `mobile` (Pixel 7, Touch), Screenshot-Skript, `100dvh` statt
      `h-screen`, Viewport/`theme-color`, aktiver Chip scrollt in Sicht,
      Fußleisten-Hinweis passend zum Gerät, `tsc --noEmit` grün und als
      `npm run typecheck` im Verify.
- [x] **M2 Wischgesten.** Reine Logik `src/lib/swipe.ts` (Schwelle,
      Richtung, Achse, innere Scrollbereiche) mit Vitest, im ToolPager per
      Touch-Events, e2e-Test mit echten Touch-Events.
- [x] **M3 Vor/Zurück-Knöpfe und Pfeiltasten.** Sichtbare Knöpfe in der
      Fußleiste, `ArrowUp/Down`, `PageUp/Down`, `Home/End`; ARIA-Live-Ansage
      für den Seitenwechsel.
- [ ] **M4 Tools touch-tauglich.** Prio-List-Eingabe umbrechen,
      Radial Menu auf schmalen Screens skalieren, `inputmode` für
      Zahlenfelder (Pizza Calc), Tap-Ziele ≥ 40 px, Screenshot-Durchsicht
      aller Tools.
- [ ] **M5 Auf den Startbildschirm.** Web-App-Manifest, Icons (aus SVG
      erzeugt, eingecheckt), `apple-touch-icon`, `display: standalone`,
      Safe-Area-Abstände (Notch). Kein Service Worker.
- [ ] **M6 Dark Mode nach Systemeinstellung,** solange nichts gespeichert
      ist (`prefers-color-scheme`), inkl. Live-Wechsel und e2e-Test.
      Annahme siehe „Fragen an Jason“.

## Risiken

- Touch-Gesten kollidieren mit Scrollbereichen in Tools (Colors, Scroll
  Animation, lange Prio List). Gegenmittel: dieselbe
  `canScrollInside`-Logik wie beim Mausrad, nur blättern, wenn innen nichts
  mehr scrollen kann.
- Playwright-Touch ist eine Simulation (CDP `Input.dispatchTouchEvent`),
  echtes iOS-Safari-Verhalten (Gummiband, Adressleiste) ist auf der Box
  nicht prüfbar. Steht in TODO-Jason.md als Handy-Test.
- Icons: keine fremden Grafiken, nur selbst erzeugte (Initiale „J.“ in
  Orange), damit keine Lizenzfrage entsteht.

## Fragen an Jason

1. **Dark Mode nach System (M6):** Soll der Playground ohne gespeicherte
   Wahl dem System folgen? Annahme: ja; die eigene Wahl per Knopf hat
   Vorrang und bleibt gespeichert. Leicht rückgängig (eine Zeile im
   Theme-Script).
2. **Wischrichtung:** Die Seiten liegen untereinander (Mausrad). Annahme:
   hoch wischen = nächstes Tool, wie beim Scrollen; links/rechts wischen
   blättert ebenfalls (links = weiter), weil das am Handy natürlicher ist.
3. **App-Name auf dem Startbildschirm (M5):** Annahme „Playground“.

## Stand

**Lauf 1 (2026-12-05):** Plan geschrieben, M1, M2 und M3 erledigt.

- M1: Playwright läuft in zwei Projekten (`desktop`, `mobile` = Pixel 7 mit
  Touch), Handy-Prüfungen in `e2e/mobile.spec.ts`. Layout nutzt `100dvh`,
  die Chip-Leiste scrollt das aktive Tool in Sicht, die Fußleiste sagt am
  Touchgerät „Wischen für mehr“ (neue Tailwind-Varianten `touch:` und
  `pointer-fine:`), `<meta name="theme-color">` folgt dem Farbschema.
  `tsconfig` auf `es2017`, `npm run typecheck` neu und grün.
  `npm run shots` macht Screenshots aller Tools (Handy hell/dunkel, Desktop).
- Stolpersteine: `tailwind.config.ts` hat gemischte CRLF/LF-Zeilenenden.
  Ein von React gerendertes `<meta name="theme-color">`, dessen `content`
  das Theme-Script vor der Hydration ändert, wird von Next/React verdoppelt;
  das Meta-Tag legt deshalb das Script selbst an.
- Gefunden für M4: Im Dark Mode ist der aktive Chip hell hinterlegt
  (`bg-futureOrange-500/10` greift nicht, weil die Farben CSS-Variablen ohne
  Alpha-Kanal sind).
- M2: `src/lib/swipe.ts` erkennt Wischgesten (Mindestweg 60 px oder
  schneller Flick ab 25 px, Achsenverhältnis 1,5, max. 1 s), 11 Vitest-Tests.
  Der ToolPager blättert per Touch; hat die Geste etwas im Tool gescrollt
  (lange Liste, Colors), blättert er nicht. Wischen in Eingabefeldern und in
  Bereichen mit `data-no-swipe` wird ignoriert, zwei Finger (Zoom) brechen
  ab. `overscroll-behavior: none` auf `html`/`body`, damit Pull-to-Refresh
  nicht dazwischenfunkt. e2e-Tests wischen mit echten CDP-Touch-Events.
- Nicht geprüft: echtes iOS-Safari/Android-Gerät (Gefühl der Schwellen,
  Gummiband). Steht in TODO-Jason.md.
- M3: Fußleiste mit Vor/Zurück-Knöpfen (40 px am Handy, 28 px mit Maus)
  und „n / 8“. Tasten: Pfeile, Bild auf/ab, Pos1/Ende (nicht in
  Eingabefeldern, ein fokussierter Scrollbereich scrollt zuerst). Eine
  `aria-live`-Zeile sagt den Seitenwechsel an. Nicht sichtbare Seiten sind
  jetzt `inert` (vorher konnte man per Tab in versteckte Tools springen).
  Am Handy heißt der Hinweis nur noch „Wischen“ (ohne Pfeil).
- Als Nächstes: M4 (Tools touch-tauglich). Gefunden dafür zusätzlich: Im
  Dark Mode ist der Untertitel der Übersicht kaum lesbar.
