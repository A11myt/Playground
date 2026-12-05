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
- **Farb-Variablen mit Alpha-Kanal** (`rgb(var(--x) / <alpha-value>)`), damit
  `bg-snow-50/90` & Co. wirken; derzeit ignoriert Tailwind die Deckkraft bei
  den `var(--…)`-Farben.

## Bald

- **Weather App** (`src/tools/WeatherApp.tsx` ist leer): z. B. Open-Meteo,
  braucht keinen API-Key.
- **Storybook-Stories** für die Bausteine (Storybook 7 ist eingerichtet,
  aber es gibt keine einzige Story).
- **Prio List**: Aufgaben umbenennen, erledigte gesammelt löschen.
- **Calculator-Verlauf** der letzten Rechnungen (auch in `localStorage`).

## Aufräumen

- Ungenutzt: `PageContainer.tsx`, `utils/ScrollHandler.tsx`, `IPage`/`ICallback`
  in `Interfaces.tsx`, `next-auth`, `jsonwebtoken`, `graphql-request`,
  `next-themes`. Entfernen, sobald klar ist, dass nichts davon geplant ist.
- `package.json` heißt noch `"buisness"`.
- Tool-Datum (`modalDate`) als echtes ISO-Datum speichern statt drei Strings.
- Major-Updates (Next 15/16, React 19, Storybook 8/9, ESLint 9) in einem
  eigenen PR, nicht nebenbei.

## Erledigt (2026-12-04)

- Text Cutter: `\"` beendet keinen String mehr.
- Prio List bleibt im `localStorage` gespeichert.
- Dark Mode ohne hellen Blitz beim Laden (Script im `<head>`).
- Deep Links `/#<tool-name>` und `/#<nummer>`.
- Playwright-Smoke-Tests (`npm run e2e`).
