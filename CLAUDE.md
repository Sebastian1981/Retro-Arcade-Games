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

## Arbeitsweise
- Pro Spiel zuerst `SPEC.md` (Regeln, Steuerung, Levels, Technik), dann minimale spielbare Version, dann ausbauen.
- Nach jedem Schritt im Browser testen (Desktop- und Handy-Viewport).
- Jeder funktionierende Stand ist ein Git-Commit.

## Lokal starten
ES-Module laufen nicht über `file://`, deshalb ein statischer Server:

    python -m http.server 8080

Dann http://localhost:8080 öffnen. (Für Claude: `.claude/launch.json`, Name `static`.)
