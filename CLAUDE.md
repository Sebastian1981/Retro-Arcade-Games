# Retro-Arcade-Games

Rund 5 kleine Arcade-Spiele im Stil der C64-Ära für kurze Spielpausen (ca. 5 Minuten).
Später Portfolio-Baustein auf der persönlichen Webseite. Eigener Flavor: Physik ist sichtbar.

## Technik
- Reines Frontend: HTML, CSS, JavaScript (ES-Module) mit Canvas 2D. Keine Frameworks, kein Build-Schritt, keine Abhängigkeiten.
- Statisches Hosting (GitHub Pages, später evtl. Azure Static Web Apps). Deshalb nur relative Pfade, nie `/absolut`.
- Kein Server, keine API-Schlüssel im Frontend. Highscores liegen in `localStorage`.

## Struktur
- `index.html` – Startseite mit der Spieleliste.
- `games/<spiel>/` – ein Ordner pro Spiel: `index.html`, `style.css`, `main.js`, `levels.js`, `SPEC.md`.
- `shared/` – geteilte Bausteine (Spielschleife, Eingabe, Ton, Highscores). Entsteht erst, wenn das
  zweite Spiel sie braucht; bis dahin liegen `loop.js`, `input.js`, `audio.js`, `highscores.js` im Ordner
  von Breakout und sind schon ohne Spielbezug geschrieben.

## Konventionen
- Sprache: Texte im Spiel, Doku und Commit-Nachrichten auf Deutsch; Bezeichner im Code auf Englisch.
- Eigene Namen, Figuren und Grafiken. Spielprinzipien nachbauen ja, Originalnamen, -grafiken und
  -levels nein.
- Feste logische Auflösung pro Spiel (Canvas), per CSS auf den Bildschirm skaliert, `image-rendering: pixelated`.
  Text (HUD, Menüs) ist HTML über dem Canvas, damit er scharf bleibt.
- Farben nur aus der 16-Farben-Palette (`PAL` in `main.js`).
- Physik mit festem Zeitschritt (120 Hz), Rendern per `requestAnimationFrame`.
- Jedes Spiel von Anfang an mit Tastatur **und** Touch; Spielfeld passt sich an Desktop und Handy an.
- Jedes Spiel hat mehrere Levels: Layouts als Daten (`levels.js`) oder steigende Parameter.
- `localStorage`-Schlüssel: `rag.<spiel>.<name>`.
- Ton über Web Audio (synthetisiert, keine Audiodateien), abschaltbar.

## Projektplan
| Nr. | Spiel | Ordner | Stand |
|---|---|---|---|
| 1 | Gitterbrecher (Breakout-Prinzip) | `games/breakout` | veröffentlicht, auch auf dem Handy getestet; Levels 3–5 noch ungetestet |
| 2 | Pong-Prinzip (Name offen) | `games/pong` | `SPEC.md` als Entwurf, wartet auf Freigabe; noch kein Code |
| 3–5 | Vorschlag: Lunar Lander, Asteroids, Snake | – | Auswahl und Reihenfolge noch nicht endgültig |

Veröffentlicht unter https://sebastian1981.github.io/Retro-Arcade-Games/ (GitHub Pages, Branch `main`, Ordner `/`).

Nächste Schritte:
1. Offene Entscheidungen in `games/pong/SPEC.md` klären, Spezifikation freigeben.
2. Pong nach dem Plan in der Spezifikation bauen, Schritt für Schritt.
3. Als ersten Schritt `loop.js`, `input.js`, `audio.js`, `highscores.js` nach `shared/` verschieben.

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
4. Reine Rechenlogik (Physik, Kollision) bekommt kleine Tests, die ohne Build-Schritt laufen.
5. Commits auf einem Branch; `main` ist der veröffentlichte Stand (GitHub Pages). Mergen und
   Pushen nur nach ausdrücklicher Freigabe.

## Lokal starten
ES-Module laufen nicht über `file://`, deshalb ein statischer Server:

    python -m http.server 8080

Dann http://localhost:8080 öffnen. (Für Claude: `.claude/launch.json`, Name `static`.)
