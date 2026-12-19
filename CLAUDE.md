# Retro-Arcade-Games

Rund 5 kleine Arcade-Spiele im Stil der C64-Ära für kurze Spielpausen (ca. 5 Minuten).
Später Portfolio-Baustein auf der persönlichen Webseite. Eigener Flavor: Physik ist sichtbar.

## Technik
- Reines Frontend: HTML, CSS, JavaScript (ES-Module) mit Canvas 2D. Keine Frameworks, kein Build-Schritt, keine Abhängigkeiten.
- Statisches Hosting (GitHub Pages, später evtl. Azure Static Web Apps). Deshalb nur relative Pfade, nie `/absolut`.
- Kein Server, keine API-Schlüssel im Frontend. Highscores liegen in `localStorage`.

## Struktur
- `index.html` – Startseite mit der Spieleliste.
- `games/<spiel>/` – ein Ordner pro Spiel: `index.html`, `main.js`, `levels.js`, `SPEC.md`.
- `shared/` – geteilte Bausteine ohne Spielbezug: `loop.js` (Spielschleife), `input.js` (Eingabe),
  `audio.js` (Ton), `highscores.js` (Bestenliste), `palette.js` (Farben), `arcade.css` (Layout von
  Spielfeld, HUD, Overlay, Leiste und Knopfleiste). Gehaltene Knöpfe: `input.held(name)` gilt für Tasten
  (`bindings`) und für eingeblendete Knöpfe (`data-hold="name"` im HTML, `class="has-pad"` am `body`).
  Einzelne Tastendrücke in ihrer Reihenfolge liefert `input.takePresses()`, Wischgesten `input.takeSwipe()`. Spiele binden sie über `../../shared/` ein.
  Ein Baustein kommt erst hierher, wenn ein zweites Spiel ihn braucht.

## Konventionen
- Sprache: Texte im Spiel, Doku und Commit-Nachrichten auf Deutsch; Bezeichner im Code auf Englisch.
- Eigene Namen, Figuren und Grafiken. Spielprinzipien nachbauen ja, Originalnamen, -grafiken und
  -levels nein.
- Feste logische Auflösung pro Spiel (Canvas), per CSS auf den Bildschirm skaliert, `image-rendering: pixelated`.
  Text (HUD, Menüs) ist HTML über dem Canvas, damit er scharf bleibt.
- Farben nur aus der 16-Farben-Palette (`PAL` in `shared/palette.js`).
- Physik mit festem Zeitschritt (120 Hz), Rendern per `requestAnimationFrame`.
- Jedes Spiel von Anfang an mit Tastatur **und** Touch; Spielfeld passt sich an Desktop und Handy an.
- Jedes Spiel hat mehrere Levels: Layouts als Daten (`levels.js`) oder steigende Parameter.
- `localStorage`-Schlüssel: `rag.<spiel>.<name>`.
- Ton über Web Audio (synthetisiert, keine Audiodateien), abschaltbar.

## Projektplan
| Nr. | Spiel | Ordner | Stand |
|---|---|---|---|
| 1 | Gitterbrecher (Breakout-Prinzip) | `games/breakout` | veröffentlicht, auch auf dem Handy getestet; Levels 3–5 noch ungetestet |
| 2 | Impulsduell (Pong-Prinzip) | `games/pong` | spielbar auf `develop`, alle 7 Schritte erledigt; Abnahme durch den Entwickler offen (#13), noch nicht auf der Startseite verlinkt |
| 3 | Sinkflug (Lunar-Lander-Prinzip) | `games/lander` | spielbar auf `develop`, alle 6 Schritte erledigt; Abnahme durch den Entwickler offen (#21) |
| 4 | Trümmerfeld (Asteroids-Prinzip) | `games/asteroids` | spielbar auf `develop`, alle 6 Schritte erledigt; Abnahme durch den Entwickler offen (#28) |
| 5 | Kettenreaktion (Snake-Prinzip) | `games/snake` | `SPEC.md` abgenommen, in Umsetzung auf `develop` (Tickets #29–#33) |

Tickets: Jeder Schritt eines Spiels ist ein GitHub-Issue mit Checkliste, Label pro Spiel
(`gitterbrecher`, `impulsduell`, …) und Meilenstein pro Spiel. Der Pull-Request eines Schritts
enthält `Closes #N`, damit das Issue beim Mergen automatisch schließt. Das wirkt nur bei Merges nach
`main`; bei Merges nach `develop` wird das Issue von Hand geschlossen, mit Verweis auf den Pull-Request.

Veröffentlicht unter https://sebastian1981.github.io/Retro-Arcade-Games/ (GitHub Pages, Branch `main`, Ordner `/`).

Nächste Schritte:
1. Spiele 3 bis 5 nach „Arbeitsweise ab Spiel 3“ umsetzen, Reihenfolge: Sinkflug, Trümmerfeld,
   Kettenreaktion (Sinkflug führt die Touch-Knöpfe ein, die Trümmerfeld wiederverwendet).
2. Abnahme und Feinschliff aller Spiele durch den Entwickler (#13, #21, #28, #34), danach `develop` nach `main`.

Diese Tabelle und die Spieleliste in `README.md` und `index.html` bei jedem neuen Spiel
oder Standwechsel im selben Commit aktualisieren.

## Arbeitsweise
Ziel ist nachvollziehbares Agentic Coding, kein Vibe-Coding: Der Entwickler soll jede Entscheidung
erklären können. Gitterbrecher entstand noch in einem Zug; ab dem zweiten Spiel gilt:
1. Zuerst `SPEC.md` (Regeln, Steuerung, Levels, Technik) und ein Plan. Offene Entscheidungen
   (Name, Auflösung, Physik-Parameter, Level-Ideen) werden gefragt, nicht angenommen.
   Code erst nach Freigabe der Spezifikation.
2. In kleinen Schritten bauen (z. B. Bewegung, dann Kollision, dann Levels). Jeder Schritt ist ein
   eigener Commit und wird kurz erklärt: was, warum, welche Alternative.
3. Nach jedem Schritt im Browser testen (Desktop- und Handy-Viewport), dann anhalten, damit der
   Entwickler den Diff lesen und selbst testen kann.
4. Reine Rechenlogik (Physik, Kollision) liegt in eigenen Dateien ohne Canvas- und DOM-Zugriff
   (z. B. `physics.js`) und bekommt Tests daneben (`physics.test.js`).
5. Ein Branch und ein Pull-Request pro Schritt; `main` ist der veröffentlichte Stand (GitHub Pages).
   Branch pushen und PR öffnen ist in Ordnung, gemergt wird nur nach ausdrücklicher Freigabe.

## Arbeitsweise ab Spiel 3: am Stück nach abgenommener Spezifikation
Der Entwickler nimmt vorne die Spezifikation ab und hinten das fertige Spiel, nicht mehr jeden Schritt
(„human on the loop“). Dafür gilt abweichend von oben:

1. **Die Spezifikation ist der Vertrag.** Sie enthält alle Entscheidungen mit Alternativen und
   Abnahmekriterien als Checkliste. Abgenommen ist sie, wenn ihr Pull-Request gemergt ist.
2. **Sammelbranch `develop`.** Pull-Requests der Umsetzung gehen nach `develop`, nicht nach `main`.
   Claude merged sie selbst, sobald die Tests grün sind und der Browsertest bestanden ist.
   `main` (die Live-Seite) bleibt unberührt, bis der Entwickler das Spiel abgenommen hat.
3. **Weiter ein Ticket und ein Pull-Request pro Schritt**, mit Beschreibung von Was, Warum und Getestet.
   So bleibt der Verlauf nachlesbar, auch wenn niemand zwischendurch prüft.
4. **Fertig heißt:** `node --test` grün, Browsertest im Desktop- und Handy-Viewport ohne Konsolenfehler,
   Checkliste des Tickets abgehakt.
5. **Entscheidungsprotokoll.** Was während der Umsetzung entschieden wird und nicht in der Spezifikation
   steht, kommt dort unter „Entscheidungen während der Umsetzung“ mit Begründung hinein.
   Abweichungen von der Spezifikation ebenso; größere Abweichungen stoppen den Lauf und werden gefragt.
6. **Alle Spiele in einem Durchlauf**, ohne Rückfragen zwischen den Spielen. Vor jedem Spiel werden
   Spezifikation und Tickets neu gelesen. (Ursprünglich: eine Session pro Spiel; geändert, damit der
   Entwickler keine Sessions starten muss.)
7. **Abnahme am Ende:** Der Entwickler spielt auf `develop`. Feinschliff (Tempo, Schwierigkeit, Gefühl,
   echtes Handy, Ton) wird als Tickets gesammelt und abgearbeitet. Erst danach geht ein Pull-Request
   von `develop` nach `main`; den merged der Entwickler.

Was Claude nicht beurteilen kann und deshalb immer beim Entwickler bleibt: ob sich ein Spiel gut anfühlt,
wie es klingt und wie es sich auf einem echten Handy bedient.

## Tests
Im Projektordner, mit dem in Node eingebauten Testläufer (keine Abhängigkeiten, kein `package.json`):

    node --test

Er findet alle Dateien `*.test.js`. Dieselben Tests laufen über GitHub Actions
(`.github/workflows/tests.yml`) bei jedem Pull-Request und bei jedem Push auf `main`.
Vor jedem Commit an Rechenlogik lokal ausführen.

## Testen im Browser
Jedes Spiel ab Impulsduell legt mit `?debug` in der Adresse seinen Zustand unter `window.__state` ab
(z. B. `games/pong/index.html?debug`). Browsertests lesen und setzen darüber gezielt Werte, etwa um
eine gewonnene Runde zu prüfen, ohne sie spielen zu müssen. Ohne `?debug` ist nichts global sichtbar.
Ab Sinkflug gibt es dazu `window.__step(n)`: Es spult n Physikschritte (je 1/120 s) sofort vor.
Browsertests nutzen das statt Wartezeiten, weil eine Vorschau im Hintergrund gedrosselt läuft und
Zeitmessungen dann nicht stimmen.

## Lokal starten
ES-Module laufen nicht über `file://`, deshalb ein statischer Server:

    python -m http.server 8080

Dann http://localhost:8080 öffnen. (Für Claude: `.claude/launch.json`, Name `static`.)
