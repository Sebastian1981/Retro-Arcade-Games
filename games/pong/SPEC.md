# Impulsduell (Pong-Prinzip)

**Status: umgesetzt und veröffentlicht.** Freigegeben am 19.12.2026. Vom Entwickler gespielt und abgenommen am 19.12.2026 (Issue #13), ohne Änderungswünsche.

Ein Duell gegen den Computer: Zwei Schläger spielen sich ein Teilchen zu. Wer es am Gegner
vorbeibringt, bekommt den Punkt. Der Ordnername `pong` bezeichnet das Genre, Name und Grafik sind eigene.

## Regeln
- Hochformat: der eigene Schläger ist unten, der des Computers oben. Die Seitenwände reflektieren.
- Passiert das Teilchen den oberen Rand, punktet der Spieler; passiert es den unteren, punktet der Computer.
- Eine Runde geht bis 5 Punkte. Gewinnt der Spieler, folgt das nächste Level mit stärkerem Gegner.
  Gewinnt der Computer, ist das Spiel vorbei.
- Aufschlag: nach 1 s Pause aus der Feldmitte, in Richtung dessen, der den letzten Punkt abgegeben hat.
  Der erste Aufschlag einer Runde geht zum Spieler.
- Wertung für die Bestenliste: 10 × Levelnummer pro eigenem Punkt, dazu 100 × Levelnummer pro gewonnener Runde.

## Physik
- Elastische Stöße an den Seitenwänden (Betrag der Geschwindigkeit bleibt erhalten).
- Schläger wie in Gitterbrecher: Abprallwinkel hängt vom Auftreffpunkt ab (Mitte senkrecht, Rand bis 60°),
  dazu Impulsübertrag von einem bewegten Schläger. Gilt für beide Schläger.
- Ballwechsel wird schneller: jeder Schlägertreffer erhöht das Tempo um 4 %, höchstens auf das 1,8-Fache
  des Level-Grundtempos. Nach jedem Punkt gilt wieder das Grundtempo.
- **Gegner mit Reaktionszeit:** Der Computer sieht das Teilchen nicht dort, wo es ist, sondern dort,
  wo es vor der Zeit τ war (Totzeit). Auf diese veraltete Position fährt er mit begrenzter
  Höchstgeschwindigkeit zu. Bewegt sich das Teilchen von ihm weg, fährt er zur Mitte zurück.
  Dadurch ist er mit steilen Winkeln und schnellen Ballwechseln schlagbar, ohne dass Zufall im Spiel ist.
- Das HUD zeigt Betrag `v` des Teilchens und die Reaktionszeit `τ` des Gegners.

## Steuerung
Wie in Gitterbrecher, das Eingabemodul wird unverändert wiederverwendet.

| Aktion | Tastatur | Maus | Touch |
|---|---|---|---|
| Schläger | ← → oder A D | Zeiger folgt | Finger ziehen (relativ, überall auf dem Bildschirm) |
| Start | Leertaste, Enter | Klick | Tippen |
| Pause | P, Esc | Knopf | Knopf |
| Ton an/aus | M | Knopf | Knopf |

Pause automatisch, wenn der Tab in den Hintergrund geht.

## Levels
Steigende Parameter als Daten in `levels.js`. Werte sind Startwerte und werden beim Spielen abgestimmt.

| Level | Grundtempo Teilchen (px/s) | Höchsttempo Gegner (px/s) | Reaktionszeit τ (ms) |
|---|---|---|---|
| 1 | 130 | 90 | 300 |
| 2 | 145 | 110 | 250 |
| 3 | 160 | 130 | 200 |
| 4 | 175 | 150 | 160 |
| 5 | 190 | 170 | 120 |

Ab Level 6 steigen Tempo und Gegnertempo um je 10 px/s weiter, τ bleibt bei 120 ms.

## Technik
- Logische Auflösung 240 × 320 wie Gitterbrecher, oben 24 px HUD. Schläger 36 × 8, Teilchen 4 × 4.
- Fester Physikschritt 1/120 s, Text als HTML über dem Canvas, Farben aus der 16-Farben-Palette.
- **Geteilte Module:** `loop.js`, `input.js`, `audio.js`, `highscores.js` wandern aus `games/breakout`
  nach `shared/` und werden von beiden Spielen importiert.
- **Testbare Rechenlogik:** Die reine Physik liegt in `physics.js` ohne Zugriff auf Canvas oder DOM:
  Reflexion am Schläger, Normieren der Geschwindigkeit, Totzeit und Bewegung des Gegners.
  Tests in `physics.test.js`, ausgeführt mit dem in Node eingebauten Testläufer (`node --test`),
  also ohne Abhängigkeiten und ohne Build-Schritt.
- Highscores: die besten 5 in `localStorage` unter `rag.pong.scores`.
- Ton: kurze Rechteckwellen über Web Audio, getrennte Tonhöhen für Wand, eigenen und gegnerischen Schläger.

## Plan
Jeder Schritt ist ein eigener Commit. Nach jedem Schritt wird im Browser getestet und angehalten,
damit der Diff gelesen werden kann.

1. **Module nach `shared/` verschieben.** Gitterbrecher importiert von dort und läuft unverändert.
2. **Gerüst:** Seite, Spielfeld, eigener Schläger mit Tastatur, Maus und Touch.
3. **Physik mit Tests:** `physics.js` mit Reflexion und Normierung, dazu die ersten Tests.
   Teilchen fliegt, prallt an Wänden und am eigenen Schläger ab.
4. **Gegner:** Totzeit und Höchsttempo, mit Tests. Oberer Schläger spielt mit.
5. **Spielablauf:** Punkte, Aufschlag, Runden, Levels aus `levels.js`, Spielende.
6. **Ausbau:** Ton, Bestenliste, Start- und Pausenbildschirm, HUD mit `v` und `τ`.
7. **Einbinden:** Startseite, `README.md` und Projektplan in `CLAUDE.md` aktualisieren.

## Entscheidungen
Bei der Freigabe entschieden, jeweils mit der verworfenen Alternative:

1. **Name:** „Impulsduell“. Verworfen: „Rückprall“, „Totzeit“.
2. **Format:** Hochformat mit Schlägern unten und oben, weil es auf dem Handy besser passt und die
   Eingabe unverändert bleibt. Verworfen: klassisches Querformat.
3. **Niederlage:** Runde bis 5 Punkte, eine verlorene Runde beendet das Spiel; das hält eine Partie
   bei etwa 5 Minuten. Verworfen: 3 Leben über alle Runden.
4. **Gemeinsame Physik:** `physics.js` zunächst nur für Impulsduell, Gitterbrecher bleibt unangetastet.
   Umstellen, wenn ein drittes Spiel dieselbe Logik braucht. Verworfen: sofort nach `shared/`.
5. **Pull-Requests:** Ein PR pro Schritt des Plans, weil `main` die veröffentlichte Seite ist.
   Sobald es Tests gibt (Schritt 3), laufen sie über GitHub Actions bei jedem PR.
   Verworfen: lokal committen und am Ende einmal mergen.

## Entscheidungen während der Umsetzung
Nicht in der freigegebenen Spezifikation enthalten, unterwegs entschieden:

1. **Layout und Farbpalette nach `shared/`** (`arcade.css`, `palette.js`), obwohl der Plan nur die vier
   Module nannte. Sonst hätte jedes Spiel eine Kopie gebraucht.
2. **Der Gegner sieht auch die Flugrichtung verzögert**, nicht nur die Position. Er fährt also erst
   τ nach dem Schlag des Spielers los. Das folgt aus „er sieht das Teilchen, wo es vor τ war“,
   stand aber nicht ausdrücklich in der Spezifikation.
3. **Der Verlauf der Beobachtungen wird bei jedem Aufschlag geleert**, damit der Gegner nicht auf
   Positionen aus dem vorigen Ballwechsel reagiert.
4. **Die Spielzeit steht in der Pause still.** Sonst würde der Gegner Beobachtungen „verschlafen“.
5. **Zustand über `?debug` lesbar** (`window.__state`), damit Browsertests Runden gezielt herbeiführen können.
6. **Level-Werte unverändert** wie in der Tabelle oben. Ob sie sich gut spielen, ist nicht beurteilt
   worden und Teil der Abnahme.
7. **Schläger 8 statt 5 px dick** (nach der Abnahme). Auf dem Handy verdeckte der Finger den Schläger.
   Die Breite bleibt 36 px, damit das Spiel nicht leichter wird. Beide Schläger wachsen zur Feldmitte
   hin (je 3 px), die Außenkanten bleiben. 8 statt rechnerisch 7,5, weil nur ganze Pixel gehen.
