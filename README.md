# Retro-Arcade-Games

Kleine Arcade-Spiele im Stil der Heimcomputer der 80er, direkt im Browser spielbar.
Gedacht für eine Spielpause von fünf Minuten. Eigener Dreh: Physik spielt sichtbar mit.

**Spielen:** https://sebastian1981.github.io/Retro-Arcade-Games/

Das Projekt entsteht mit Agentic Coding (Claude Code): Spezifikation zuerst, dann kleine,
geprüfte Schritte. Die Konventionen dafür stehen in [CLAUDE.md](CLAUDE.md).

## Spiele

| Spiel | Prinzip | Physik | Stand |
|---|---|---|---|
| [Gitterbrecher](games/breakout/) | Bausteine mit Schläger und Teilchen zerlegen | Elastische Stöße, Impulsübertrag vom Schläger, Trümmer unter Schwerkraft | spielbar |
| Sinkflug | Sanft landen mit begrenztem Treibstoff (Lunar-Lander-Prinzip) | Schwerkraft echter Himmelskörper, Schub, Luftwiderstand | geplant, [Spezifikation](games/lander/SPEC.md) |
| Trümmerfeld | Brocken ausweichen und zerschießen (Asteroids-Prinzip) | Trägheit, Rückstoß, Impulserhaltung beim Teilen | geplant, [Spezifikation](games/asteroids/SPEC.md) |
| Impulsduell | Duell gegen den Computer (Pong-Prinzip) | Reflexion, Impulsübertrag, Gegner mit Reaktionszeit | in Arbeit, [Spezifikation](games/pong/SPEC.md) |
| Kettenreaktion | Wachsen, ohne sich zu beißen (Snake-Prinzip) | Bonus zerfällt mit Halbwertszeit | geplant, [Spezifikation](games/snake/SPEC.md) |

Jedes Spiel bekommt einen eigenen Namen und eigene Grafiken; Details stehen in der jeweiligen `SPEC.md`.

## Steuerung

Alle Spiele laufen mit Tastatur, Maus und Touch und passen sich an Desktop und Handy an.
Die Tasten stehen auf dem Startbildschirm des jeweiligen Spiels.

## Technik

- Reines Frontend: HTML, CSS und JavaScript (ES-Module) mit Canvas 2D. Keine Frameworks, kein Build-Schritt.
- Läuft vollständig im Browser, statisch gehostet über GitHub Pages. Kein Server, keine laufenden Kosten.
- Highscores liegen lokal im Browser (`localStorage`) und sind damit nicht fälschungssicher.
- Ton wird über Web Audio erzeugt, es gibt keine Audiodateien.

## Aufbau

    index.html          Startseite mit der Spieleliste
    games/<spiel>/      ein Ordner pro Spiel, mit eigener SPEC.md
    shared/             geteilte Bausteine: Spielschleife, Eingabe, Ton, Bestenliste, Farben, Layout
    CLAUDE.md           Konventionen und Projektplan

## Lokal starten

ES-Module laufen nicht über `file://`, deshalb ein kleiner statischer Server:

    python -m http.server 8080

Dann http://localhost:8080 öffnen.

## Tests

Die Rechenlogik (Physik) hat Tests, die ohne Abhängigkeiten mit Node laufen:

    node --test

Sie laufen außerdem automatisch bei jedem Pull-Request.

## Lizenz

Siehe [LICENSE](LICENSE).
