# Roadmap

Ideen für den Playground, grob nach Nutzen/Aufwand sortiert. Nichts davon ist
beschlossen.

## Jetzt (klein, hoher Nutzen)

- **Verify-Abschnitt festhalten.** `CLAUDE.md` ist per `.gitignore` lokal.
  Die Prüfschritte stehen jetzt im README („Prüfen“); wer will, kopiert sie in
  die lokale `CLAUDE.md`.
- **Prio List speichern.** Aufgaben in `localStorage` halten (wie das
  Farbschema), sonst sind sie nach jedem Reload weg.
- **Theme ohne Flackern.** Dark Mode wird erst nach dem ersten Render aus
  `localStorage` gesetzt → kurzer heller Blitz. Lösung: kleines Inline-Script
  im `<head>` oder `next-themes` (ist schon als Abhängigkeit drin, wird aber
  nicht genutzt).
- **Text Cutter: escapte Anführungszeichen.** `\"` innerhalb eines Strings
  beendet den String fälschlich. Mit Test in `src/lib/textCutter.ts` lösbar.

## Bald

- **Weather App** (`src/tools/WeatherApp.tsx` ist leer): z. B. Open-Meteo,
  braucht keinen API-Key.
- **Storybook-Stories** für die Bausteine (Storybook 7 ist eingerichtet,
  aber es gibt keine einzige Story).
- **E2E-Smoke-Test** mit Playwright: Seite laden, jedes Tool anspringen,
  keine Konsolenfehler. Lokal wurde das für diesen Stand schon per Skript
  gemacht, es fehlt nur der Einbau ins Repo.
- **Deep Links**: `/#calculator` oder `?tool=5`, damit man ein Tool direkt
  verlinken kann.
- **Mobile**: Mausrad-Navigation gibt es auf dem Handy nicht; Wischgesten
  oder Pfeil-Buttons ergänzen.

## Aufräumen

- Ungenutzt: `PageContainer.tsx`, `utils/ScrollHandler.tsx`, `IPage`/`ICallback`
  in `Interfaces.tsx`, `next-auth`, `jsonwebtoken`, `graphql-request`,
  `next-themes`. Entfernen, sobald klar ist, dass nichts davon geplant ist.
- `package.json` heißt noch `"buisness"`.
- Tool-Datum (`modalDate`) als echtes ISO-Datum speichern statt drei Strings.
- Major-Updates (Next 15/16, React 19, Storybook 8/9, ESLint 9) in einem
  eigenen PR, nicht nebenbei.
