# Roadmap

Ideen für den Playground, grob nach Nutzen/Aufwand sortiert. Nichts davon ist
beschlossen.

## Jetzt (klein, hoher Nutzen)

- **Verify-Abschnitt festhalten.** `CLAUDE.md` ist per `.gitignore` lokal.
  Die Prüfschritte stehen jetzt im README („Prüfen“); wer will, kopiert sie in
  die lokale `CLAUDE.md`.
- **Mobile und Dark Mode nach System:** im Urlaubs-PR „Playground am Handy“
  (Wischen, Vor/Zurück, touch-taugliche Tools, Startbildschirm,
  `prefers-color-scheme`). Offen: Test auf echten Geräten.
- **Tool 11+:** Taste `0` ist jetzt Tool 10 (Timer), damit ist die
  Ziffernreihe voll. Ein elftes Tool bräuchte eine neue Idee (z. B.
  zweistellige Eingabe oder nur über Seitenleiste/Wischen erreichbar).
- **Timer am gesperrten Handy:** Die Benachrichtigung kommt nur, solange der
  Browser die Seite noch weckt. Wirklich pünktlich ginge es nur mit Web Push
  (Server) oder einer nativen Hülle. Bis dahin: „Bildschirm anlassen“.

## Bald

- **Weather ausbauen:** Wind in mph passend zu °F (wartet auf Jasons Antwort),
  Regenradar/Warnungen (Open-Meteo hat keine Warnungen, bräuchte DWD-API).
- **Storybook-Stories** für die Bausteine (Storybook 7 ist eingerichtet,
  aber es gibt keine einzige Story).
- **Prio List**: beim Ziehen am Listenrand automatisch scrollen (bei sehr
  langen Listen); evtl. „nach Datum sortieren“ als Schalter (wartet auf
  Jasons Antwort, siehe TODO).
- **Calculator**: Klammern oder Punkt-vor-Strich (heute wie ein Tischrechner
  strikt von links nach rechts).

## Aufräumen

- Ungenutzt: `PageContainer.tsx`, `utils/ScrollHandler.tsx`, `IPage`/`ICallback`
  in `Interfaces.tsx`, `next-auth`, `jsonwebtoken`, `graphql-request`,
  `next-themes`. Entfernen, sobald klar ist, dass nichts davon geplant ist.
- Tool-Datum (`modalDate`) als echtes ISO-Datum speichern statt drei Strings.
- Major-Updates (Next 15/16, React 19, Storybook 8/9, ESLint 9) in einem
  eigenen PR, nicht nebenbei.

## Erledigt: Befehlspalette (Draft-PR, wartet auf Review)

- [x] M1 Palette: Strg+K, `/`, Lupe in der Navbar; Tools und erste Aktionen
      finden (Umlaute, Stichwörter, Anfangsbuchstaben, Taste).
- [x] M2 Inhalte der Tools als Einträge: laufende Timer, Timer-Vorlagen
      (starten im Hintergrund), gemerkte Orte, offene Aufgaben. „Alarm aus“
      bewusst nicht: Die Leiste dafür liegt schon auf jedem Tool, `Esc` geht.
- [x] M3 Schnelleingabe: `t 5 Tee` startet einen Timer, `+ Milch !hoch
      @morgen` legt eine Aufgabe an, ohne das Tool zu wechseln.
- [x] M4 Rechnen in der Palette: `2+3*4`, Klammern, Punkt vor Strich, `%`,
      `^`; Enter kopiert, zweiter Treffer rechnet im Calculator weiter,
      beides im Calculator-Verlauf (jetzt auch mit längeren Rechnungen).
- [x] M5 Zuletzt genutzt zuerst (auch nach Neuladen), Beispiele zum
      Antippen bei leerer Eingabe, Doku und e2e.

## Erledigt: Timer ausbauen (Draft-PR, wartet auf Review)

- [x] Mehrere Countdowns parallel, optional mit Namen, jeder mit eigenem
      Alarm; Tab-Titel zeigt den nächsten ablaufenden. Alte Speicherstände
      (ein `countdown`) werden zum einzigen Timer.
- [x] Eigene Vorlagen („Tee · 4:00“) zusätzlich zur festen Schnellwahl,
      eigener Key `timer.presets`, in „Meine Daten“ zusammenführbar. Läuft
      der angezeigte Timer, startet eine Vorlage einen zweiten daneben.
- [x] Intervall-Modus (dritter Reiter): Pomodoro, Tabata, 40/20 oder
      eigener Plan, eigener Ton je Phase, über Zeitstempel wie die Stoppuhr
      (`src/lib/interval.ts`, Key `timer.interval`).
- [x] Alarm, der bis zum Bestätigen wiederholt („Alarm aus“-Leiste auf
      jedem Tool, `Esc`), Dauer einstellbar, und optionale Benachrichtigung,
      wenn der Tab im Hintergrund ist (`public/timer-sw.js`, nur für
      Benachrichtigungen, ohne Caching). Einstellungen unter `timer.settings`.
- [x] Abschluss: „Bildschirm anlassen, solange ein Timer läuft“ (Wake Lock),
      Doku, e2e.

## Erledigt: „Meine Daten“

- [x] Daten-Dialog: Übersicht pro Tool, Zurücksetzen, Sicherung als
      JSON-Datei herunterladen und mit Vorschau wiederherstellen.
- [x] Live-Aktualisierung: Tools übernehmen Import/Zurücksetzen und
      Änderungen aus anderen Tabs ohne Neuladen.
- [x] Aufs Handy mitnehmen: Übertragungs-Link und QR-Code (Daten im
      URL-Fragment, komprimiert, ohne Server).
- [x] Zusammenführen statt nur Ersetzen (Prio List, gemerkte Orte).
- [x] Erinnerung an die letzte Sicherung, Doku und Abschluss.
- Später, wenn gewünscht: echte Synchronisation über einen Dienst im
  Homelab; Löschliste („Tombstones“), damit gelöschte Aufgaben beim
  Zusammenführen nicht zurückkommen.

## Erledigt (2026-12-07)

- Prio List: optionales Fälligkeitsdatum (`due` als `YYYY-MM-DD` im
  gespeicherten Eintrag, alte Listen bleiben gültig). Setzen beim Anlegen oder
  beim Bearbeiten (Text antippen, Datum darunter, ✕ entfernt es, Esc
  verwirft). Anzeige: „heute fällig“, „morgen“, „Do, 10. Dez.“, „überfällig
  seit 1. Dez.“ (rot); die Kopfzeile zählt überfällige offene Aufgaben.
  Die Reihenfolge bleibt die eigene, das Datum sortiert nicht um.

## Erledigt (2026-12-06, fünfter Lauf)

- Calculator: wiederholtes `=` wiederholt die letzte Rechnung wie am
  Tischrechner (`2 + 3 = =` → 8, `2 × 3 = =` → 18), jede Wiederholung landet
  im Verlauf. Jede andere Taste außer `±` beendet die Wiederholung.
- Calculator: Die kleine Zeile über der Anzeige zeigte bei Kettenrechnungen
  Rundungsrauschen (`0.30000000000000004 +` nach `0.1 + 0.2 +`), jetzt `0.3 +`.

## Erledigt (2026-12-06, vierter Lauf)

- Pizza Calc: Anzahl pro Seite (1–20, „2 kleine gegen 1 große“), Form rund
  oder Blech (Länge × Breite), Ergebnis nennt das Angebot beim Namen und
  zeigt, wie viel mehr Fläche es hat. Eingaben bleiben im `localStorage`,
  „Zurücksetzen“ leert sie. e2e: `e2e/pizzaCalc.spec.ts`.

## Erledigt (2026-12-06, dritter Lauf)

- Prio List: Reihenfolge innerhalb einer Priorität per Ziehgriff ⠿ (Maus
  oder Finger, blättert nie das Tool um) oder fokussiert mit ↑/↓. Die
  Reihenfolge ist die Reihenfolge im gespeicherten Array, alte Listen
  bleiben unverändert.
- Prio List: „Rückgängig“-Balken (6 s) nach ✕ und „Erledigte löschen“.
- e2e: `e2e/prioList.spec.ts`; ToolPager überspringt Tasten, die ein Tool
  schon mit `preventDefault()` behandelt hat.

## Erledigt (2026-12-06, zweiter Lauf)

- Weather: gemerkte Orte. ☆/★ im Wetterbericht, bis zu 8 Orte als Chips
  unter der Suche (ältester fliegt raus), aktiver Ort hervorgehoben.
- `package.json` heißt jetzt `playground` statt `buisness`.

## Erledigt (2026-12-06)

- Timer: Restzeit bzw. Stoppuhr-Zeit im Tab-Titel (`⏳ 4:05 · …`,
  `⏰ Zeit abgelaufen!` nach dem Alarm), Tastatur: Leertaste Start/Pause,
  `R` Zurücksetzen, `+` eine Minute mehr, `L` Runde. Wirkt nur, solange der
  Timer die sichtbare Seite ist.

## Erledigt (2026-12-05, vierter Lauf)

- Timer (Tool 10): Countdown mit Schnellwahl, eigener Dauer, „+1 min“ und
  Alarm (Web Audio + Vibration), Stoppuhr mit Runden; über Zeitstempel und
  `localStorage`, läuft also bei gesperrtem Handy/Neuladen richtig weiter.
- Taste `0` öffnet Tool 10, die Übersicht zeigt pro Kachel die echte Taste.

## Erledigt (2026-12-05, dritter Lauf)

- Weather: stündliche Vorhersage für die nächsten 24 Stunden ab der aktuellen
  Stunde des Orts (seitlich scrollbar, Wischen darüber blättert nicht um),
  °C/°F-Umschalter (wird lokal umgerechnet, kein neuer Abruf; gemerkt).
- Calculator: `±`-Taste (auch F9), Verlauf „Kopieren“ als Text, älteste
  Rechnung zuerst.

## Erledigt (2026-12-05, zweiter Lauf)

- Prio List: Aufgaben umbenennen (Text antippen, Enter/Verlassen speichert,
  Esc verwirft), Priorität per Badge durchschalten, „Erledigte löschen“.
- Calculator-Verlauf: letzte 10 Rechnungen im `localStorage`, Eintrag
  antippen übernimmt das Ergebnis (auch als zweiten Operanden).

## Erledigt (2026-12-05)

- Farben mit Alpha-Kanal: `bg-snow-50/90`, `bg-night-300/80` usw. wirken jetzt
  (Navbar, Modal, Seitenleiste sind dadurch leicht durchscheinend, wie im
  Code ursprünglich gemeint). Nord-Frost-Farben `frost-*` waren nicht
  definiert und sind ergänzt, `aurora-500` ist in der Palette.
- Weather App (Tool 9) mit Open-Meteo.

## Erledigt (2026-12-04)

- Text Cutter: `\"` beendet keinen String mehr.
- Prio List bleibt im `localStorage` gespeichert.
- Dark Mode ohne hellen Blitz beim Laden (Script im `<head>`).
- Deep Links `/#<tool-name>` und `/#<nummer>`.
- Playwright-Smoke-Tests (`npm run e2e`).
