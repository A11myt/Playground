# TODO für Jason

Punkte, die eine Entscheidung von dir brauchen. Claude erledigt sie nicht selbst.

- [ ] **`nvim-linux64.tar.gz` (11 MB) liegt im Repo.** Sieht versehentlich
      eingecheckt aus. Löschen? (Aus der Historie entfernen wäre ein
      Force-Push, das nur du machen solltest.)
- [ ] **Ungenutzte Abhängigkeiten** `next-auth`, `jsonwebtoken`,
      `graphql-request`, `next-themes`: geplant oder weg damit?
- [ ] **Veröffentlichen?** Falls der Playground ein öffentliches Portfolio
      werden soll: Hosting (z. B. Vercel) und Domain sind deine Entscheidung.
- [ ] **CI-Workflow** (lint, test, build, e2e) braucht einen Token mit
      `workflow`-Scope. Mit `npm run e2e` gibt es jetzt auch Browser-Tests,
      die in CI laufen könnten.
- [ ] **Lokale `CLAUDE.md` um „Verify“ ergänzen.** Sie ist per `.gitignore`
      ausgeschlossen, daher kann Claude sie nicht im PR pflegen. Vorschlag:
      `npm run lint && npm run typecheck && npm test && npm run tailwind && npm run build && npm run e2e`
      (wie im README unter „Prüfen“). Oder: `CLAUDE.md` doch einchecken?
- [ ] **Weather (Tool 9) kurz ausprobieren:** echte Ortssuche und 📍-Standort
      (braucht HTTPS oder localhost, über `cbox app-start` im Heimnetz per HTTP
      fragt das Handy evtl. gar nicht nach dem Standort). Die Tests laufen nur
      gegen gemockte Daten. Open-Meteo ist für nicht-kommerzielle Nutzung frei,
      eine Quellenangabe (CC BY 4.0) steht unter der Vorhersage. Falls der
      Playground öffentlich/kommerziell wird: Nutzungsbedingungen prüfen.
- [ ] **Leicht durchscheinende Navbar/Seitenleiste:** Durch den Alpha-Fix
      wirken `bg-snow-50/80` & Co. jetzt wie im Code geschrieben. Gefällt es,
      oder lieber wieder deckend (dann die `/80`, `/90`, `/60` entfernen)?
- [ ] **Am Handy ausprobieren** (Urlaubs-PR „Playground am Handy“):
      Wischen hoch/runter/links/rechts, lange Listen (Colors, Prio List)
      erst scrollen, dann blättern, Pull-to-Refresh sollte nicht mehr
      auslösen. Fühlen sich die Schwellen gut an? (Werte in `src/lib/swipe.ts`.)
      Außerdem: „Zum Home-Bildschirm“ (iOS) bzw. „App installieren“ (Android),
      Icon und Name „Playground“ ok? Als App: Kopfzeile nicht unter der
      Notch, Fußleiste nicht unter der Home-Leiste? Dark Mode folgt dem
      Handy, bis du den Knopf drückst. Pizza Calc öffnet die Zahlentastatur?
- [ ] **Prio List und Calculator-Verlauf ausprobieren** (PR „Prio List
      bearbeiten, Calculator-Verlauf“): Ist „Text antippen = umbenennen“
      intuitiv genug, oder lieber ein Stift-Symbol? Soll „Erledigte löschen“
      nachfragen (aktuell sofort, ohne Rückgängig)? Verlauf: 10 Einträge
      genug?
- [ ] **Weather-Stunden und Calculator-± ausprobieren** (PR „Weather
      stündlich, °C/°F, Calculator ±“): Am Handy über die Stundenleiste
      wischen, das soll nur die Leiste scrollen, nie das Tool wechseln.
      Reichen 24 Stunden? Beim °F-Umschalter bleibt der Wind in km/h, soll er
      dann mph zeigen? „Kopieren“ im Calculator-Verlauf braucht HTTPS oder
      localhost, über `cbox app-start` per HTTP tut der Knopf am Handy evtl.
      nichts (wie beim Text Cutter).
- [ ] **Timer (Tool 10) am Handy ausprobieren:** Countdown starten, Handy
      sperren, nach Ablauf entsperren: Die Zeit stimmt, aber der Piepton kommt
      erst, wenn die Seite wieder sichtbar ist (Browser pausieren gesperrte
      Tabs; echte Benachrichtigungen bräuchten HTTPS + Service Worker, also
      Hosting). Ist der Ton laut/lang genug? Passen die Schnellwahl-Zeiten
      (1, 3, 5, 10, 15, 25 min)? Beim iPhone vibriert nichts (Safari kann
      `navigator.vibrate` nicht).
- [ ] **Timer-Tastatur und Tab-Titel ausprobieren** (PR „Timer: Tab-Titel
      und Tastatur“): Leertaste/`R`/`+`/`L` am Desktop. Bleibt
      „⏰ Zeit abgelaufen!“ im Tab-Titel bis zum nächsten Klick im Timer
      zu lange stehen, oder genau richtig als Erinnerung?
- [ ] **Gemerkte Orte im Wetter ausprobieren** (PR „Weather: gemerkte
      Orte“): ☆ im Wetterbericht tippen, dann über die Chips wechseln.
      Reichen 8 Orte? Soll die Liste umsortierbar sein, oder reicht
      „in der Reihenfolge des Merkens“? „Mein Standort“ lässt sich auch
      merken, dann aber mit den Koordinaten von damals, nicht live.
- [ ] **Prio List umsortieren und Rückgängig ausprobieren** (PR „Prio List:
      Umsortieren und Rückgängig“): Am Handy den Griff ⠿ links ziehen. Ist er
      gut zu treffen, oder lieber „lange drücken auf die Zeile“? Verschoben
      wird nur innerhalb der Priorität (Priorität wechselt weiter per Badge).
      Der Rückgängig-Balken bleibt 6 s, ist das zu kurz/lang? Damit ist die
      alte Frage „Soll ‚Erledigte löschen‘ nachfragen?“ hoffentlich erledigt.
- [ ] **Pizza Calc ausprobieren** (PR „Pizza Calc: Anzahl, Blech, gemerkte
      Eingaben“): Der Preis gilt pro Stück, die Anzahl multipliziert ihn.
      Intuitiv, oder lieber Gesamtpreis eingeben? Reicht „Rund/Blech“, oder
      fehlt etwas (z. B. Rand abziehen, weil der Rand keiner isst)?
      Beträge stehen mit Punkt (`3.93 €`) wie bisher im Tool; lieber
      deutsches Komma?
- [ ] **Calculator: wiederholtes „=“ ausprobieren** (PR „Calculator:
      wiederholtes =“): `2 + 3 = = =` ergibt 8, 11 … wie am Tischrechner.
      Bewusst nicht umgesetzt ist die „Konstante“ mancher Tischrechner
      (`2 + 3 =`, dann `7 =` → 10). Fehlt dir das, oder würde es eher
      verwirren?
- [ ] **Prio List: Fälligkeitsdatum ausprobieren** (PR „Prio List:
      Fälligkeitsdatum“): Beim Anlegen das Datumsfeld neben der Priorität
      nutzen, bei bestehenden Aufgaben den Text antippen, dann erscheint das
      Datum darunter (Priorität und Löschen sind währenddessen ausgeblendet,
      damit am Handy Platz ist). Öffnet der native Datumswähler am Handy
      sauber, ohne dass die Bearbeitung vorher zugeht? (Getestet nur in
      Chromium/Playwright, nicht mit echtem iOS-/Android-Wähler.)
      Entscheidung: Überfällige Aufgaben bleiben an ihrem Platz in der
      eigenen Reihenfolge. Lieber automatisch nach Datum sortieren
      (innerhalb der Priorität) oder einen Schalter dafür?
- [ ] **„Meine Daten“ ausprobieren** (Draft-PR #14, wird über mehrere Läufe
      fertig): Datenbank-Symbol oben rechts. Am Handy „Sicherung
      herunterladen“ und „Sicherung laden …“ testen (getestet nur in
      Chromium/Playwright). Offene Fragen im PR: Prio List und gemerkte
      Orte werden beim Import jetzt standardmäßig **zusammengeführt** (Annahme,
      per Knopf auf „Ersetzen“ umschaltbar). Passt das als Standard? Echte Synchronisation über einen Server
      (z. B. Homelab) später interessant?
      **QR-Code mit echtem Handy scannen:** „Aufs Handy mitnehmen“ am
      Desktop, Code mit der Handy-Kamera scannen. Der QR-Encoder ist eigener
      Code (das Installieren von `qrcode` war auf der Box nicht erlaubt) und
      nur per Test gegen die Norm-Tabellen und Rücklesen geprüft, nie mit
      einer echten Kamera. Wichtig: Das Handy muss die Adresse im Link
      erreichen (über `cbox app-start` die Heimnetz-Adresse öffnen, nicht
      `localhost`).
- [ ] **Timer ausprobieren** (Draft-PR „Timer ausbauen“): mehrere Timer
      parallel (z. B. Nudeln + Tee), eigene Vorlagen, Intervall-Modus am
      Handy. Hört man die Phasentöne (zwei hoch = Arbeit, einer tief =
      Pause) gut? Passt es, dass eine Schnellwahl bei laufendem Timer einen
      zweiten startet, statt den laufenden zurückzusetzen?
      **Alarm:** Läuft ein Timer ab, klingelt es 1 min lang alle paar
      Sekunden, bis „Alarm aus“ (Leiste unten). Ist 1 min der richtige
      Standard? Benachrichtigung und „Bildschirm anlassen“ gehen nur über
      HTTPS oder localhost, über die Heimnetz-Adresse (HTTP) sind die
      Schalter ausgegraut. Soll der Playground dafür per HTTPS erreichbar
      werden (z. B. hinter dem Reverse-Proxy)?
