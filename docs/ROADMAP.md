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
- **Zifferntaste für Tool 10+:** Mit Weather sind es 9 Tools, die Tasten 1–9
  sind voll. Für ein zehntes Tool braucht es eine Idee (z. B. `0` = 10 oder
  zweistellige Eingabe).

## Bald

- **Weather ausbauen:** mehrere gemerkte Orte, Wind in mph passend zu °F,
  Regenradar/Warnungen (Open-Meteo hat keine Warnungen, bräuchte DWD-API).
- **Storybook-Stories** für die Bausteine (Storybook 7 ist eingerichtet,
  aber es gibt keine einzige Story).
- **Prio List**: Reihenfolge innerhalb einer Priorität per Ziehen ändern,
  optional Fälligkeitsdatum.
- **Calculator**: Klammern oder Punkt-vor-Strich (heute wie ein Tischrechner
  strikt von links nach rechts).

## Aufräumen

- Ungenutzt: `PageContainer.tsx`, `utils/ScrollHandler.tsx`, `IPage`/`ICallback`
  in `Interfaces.tsx`, `next-auth`, `jsonwebtoken`, `graphql-request`,
  `next-themes`. Entfernen, sobald klar ist, dass nichts davon geplant ist.
- `package.json` heißt noch `"buisness"`.
- Tool-Datum (`modalDate`) als echtes ISO-Datum speichern statt drei Strings.
- Major-Updates (Next 15/16, React 19, Storybook 8/9, ESLint 9) in einem
  eigenen PR, nicht nebenbei.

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
