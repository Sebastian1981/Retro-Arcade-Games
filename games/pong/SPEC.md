# Impulsduell (Pong-Prinzip)

**Status: umgesetzt und veröffentlicht.** Freigegeben am 19.12.2026. Vom Entwickler gespielt und abgenommen am 19.12.2026 (Issue #13), ohne Änderungswünsche.

**Erweiterung „Drei Gegner“:** freigegeben am 20.12.2026 (#63), umgesetzt auf `develop` (#65, #67, #69).
Nach dem ersten Spieltest wurden Sprinter und Vorausdenker neu abgestimmt, siehe „Abstimmung nach dem ersten Spieltest“.
Die Abnahme durch den Entwickler steht aus. Siehe Abschnitt am Ende.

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

## Erweiterung: drei Gegner
Anlass: Wer etwas Übung hat, besiegt den Gegner dauernd. Statt ihn nur über die Levels schneller zu machen,
wählt der Spieler vor dem Start einen von drei Gegnern, die unterschiedlich „denken“.

### Ausgangslage
Der bisherige Gegner hat drei Handicaps:

1. **Höchsttempo:** in Level 1 sind es 90 px/s. Ein steil geschlagenes Teilchen bewegt sich seitlich mit bis
   zu 113 px/s (130 px/s bei 60°), im schnellen Ballwechsel mit bis zu 203 px/s.
2. **Reaktionszeit τ:** Er sieht das Teilchen dort, wo es vor τ war. Bei 113 px/s seitlich und τ = 300 ms
   hinkt er 34 px hinterher; sein Schläger reicht 18 px von der Mitte aus.
3. **Keine Vorhersage:** Er fährt der gesehenen Position nach, nicht zum Auftreffpunkt.

Wegen Punkt 2 verfehlt selbst ein beliebig schneller Gegner steile Bälle, solange er nur hinterherfährt.

### Die drei Gegner
| Nr. | Name | Ziel, auf das er zufährt | Höchsttempo | Schlagbar durch |
|---|---|---|---|---|
| 1 | Verfolger | gesehene Position des Teilchens (wie bisher) | wie in der Level-Tabelle | steile Winkel, schon bei mäßigem Tempo |
| 2 | Sprinter | gesehene Position des Teilchens (wie bisher) | 1,5 × Level-Tabelle | steile Winkel, aber erst im schnellen Ballwechsel |
| 3 | Vorausdenker | berechneter Auftreffpunkt auf seiner Linie | wie in der Level-Tabelle | Tempo: Er erfährt die neue Flugbahn erst nach τ und schafft den Weg dann nicht mehr |

Für alle drei gilt unverändert: Reaktionszeit τ aus der Level-Tabelle; fliegt das Teilchen (nach dem gesehenen
Stand) von ihm weg, fährt er zur Mitte zurück; kein Zufall.

**Vorhersage des Vorausdenkers:** Aus dem gesehenen Stand (Position und Geschwindigkeit von vor τ) rechnet er
die gerade Flugbahn bis zu seiner Linie aus. Die Seitenwände werden eingerechnet: Die Bahn wird an den Wänden
gespiegelt, bis sie die Linie erreicht. Er rechnet nur mit dem, was er sieht; den Tempozuwachs und den Schlag
des Spielers kennt er erst τ später.

**Stellschraube:** Die Zahl der Banden, die er vorausrechnet, ist ein Parameter. Startwert: alle. Ist er beim
Spielen zu stark, wird sie begrenzt (z. B. auf eine); ein Ball über mehr Banden täuscht ihn dann, weil er die
Bahn nach der letzten berechneten Bande gerade weiterdenkt.

**Sichtbare Physik:** Beim Vorausdenker zeigt eine kleine Marke auf seiner Linie den Punkt, an dem er das
Teilchen erwartet. Nach einem Schlag des Spielers springt sie erst nach τ.

### Auswahl und Ablauf
- Der Startbildschirm zeigt die drei Gegner als Knöpfe. Auswahl mit den Tasten 1–3, Klick oder Antippen;
  gestartet wird wie bisher.
- Die letzte Wahl wird gemerkt (`rag.pong.opponent`). Ohne gemerkte Wahl ist Gegner 1 vorgewählt.
- Levels, Punkte bis zum Rundengewinn, Aufschlag und Wertung bleiben wie bisher und gelten je Gegner.
- Das HUD zeigt den Namen des Gegners. Nach Spielende führt der Weg zurück zum Startbildschirm mit Auswahl.

### Technik
- `physics.js` bekommt eine reine Funktion für den Auftreffpunkt (Position, Geschwindigkeit, Linie, Wände,
  Höchstzahl Banden → x-Wert), mit Tests in `physics.test.js`: gerader Flug, eine Bande, mehrere Banden,
  Begrenzung der Banden, Teilchen fliegt weg.
- Die Gegner stehen als Daten in `levels.js` (Name, Tempofaktor, Vorhersage ja/nein, Höchstzahl Banden).
  `main.js` verzweigt nur an einer Stelle: bei der Wahl des Ziels.
- Die Beobachtungen des Gegners enthalten zusätzlich die Höhe und die Geschwindigkeit des Teilchens.
- Bestenliste je Gegner: Gegner 1 behält `rag.pong.scores` (vorhandene Einträge bleiben gültig),
  Gegner 2 und 3 bekommen `rag.pong.scores.2` und `rag.pong.scores.3`.
- Mit `?debug` steht der gewählte Gegner in `window.__state`.

### Plan
Ein Ticket und ein Pull-Request pro Schritt, nach `develop`:

1. **Vorhersage:** Funktion für den Auftreffpunkt in `physics.js`, mit Tests.
2. **Gegner als Daten:** drei Gegner in `levels.js`, Zielwahl und Tempofaktor in `main.js`, Marke des Vorausdenkers.
3. **Auswahl:** Knöpfe auf dem Startbildschirm, Tasten 1–3, gemerkte Wahl, Name im HUD, Bestenliste je Gegner.
4. **Abschluss:** Abnahmekriterien prüfen, diese Spezifikation und die Doku auf Stand bringen.

### Entscheidungen
Jeweils mit der verworfenen Alternative:

1. **Drei wählbare Gegner statt nur stärkerer Levels.** Verworfen: Level-Werte anheben; das ändert das Tempo,
   aber nicht die Schwäche gegen steile Winkel.
2. **Sprinter mit 1,5-fachem Tempo und sonst gleicher Logik** (Vorschlag des Entwicklers). Verworfen: kürzere
   Reaktionszeit; die steigt schon über die Levels.
3. **Vorausdenker mit normalem Tempo.** Verworfen: zusätzlich 1,5-faches Tempo; in Level 1 ist das Teilchen
   bis zu vier Sekunden unterwegs, mit Vorhersage käme er dann praktisch überall hin.
4. **Schwäche des Vorausdenkers über die Zahl der Banden, nicht über Zufall.** Verworfen: zufälliger
   Rechenfehler; die Spezifikation verlangt einen Gegner ohne Zufall.
5. **Auswahl auf dem Startbildschirm.** Verworfen: Gegner wechselt automatisch mit dem Level; dann könnte
   man nicht gezielt gegen einen üben.
6. **Bestenliste je Gegner.** Verworfen: eine gemeinsame Liste (die höchsten Punkte holt man gegen den
   leichtesten) und ein Punktefaktor je Gegner (ein weiterer Wert zum Abstimmen).
7. **Namen:** Verfolger, Sprinter, Vorausdenker. Verworfen: „Gegner 1–3“ (sagt nichts über das Verhalten).

### Offen bis zur Abnahme
Startwerte, die nur beim Spielen beurteilt werden können: Tempofaktor 1,5 des Sprinters, Tempo und Zahl der
Banden des Vorausdenkers, Sichtbarkeit der Marke.

### Abnahmekriterien
- [x] Auf dem Startbildschirm lassen sich drei Gegner wählen: Tasten 1–3, Maus, Touch.
- [x] Die Wahl bleibt nach dem Neuladen erhalten.
- [x] Verfolger verhält sich wie der bisherige Gegner (gleiche Werte, gleiche Tests).
- [x] Sprinter fährt mit dem 1,5-fachen Höchsttempo des Levels.
- [x] Vorausdenker fährt zum berechneten Auftreffpunkt, Banden eingerechnet, und reagiert erst nach τ.
- [x] Die Marke des Vorausdenkers zeigt sein Ziel; bei den anderen Gegnern gibt es keine.
- [x] Das HUD zeigt den Namen des Gegners.
- [x] Jeder Gegner hat seine eigene Bestenliste; vorhandene Einträge stehen bei Gegner 1.
- [x] `node --test` grün, Browsertest im Desktop- und Handy-Viewport ohne Konsolenfehler.

### Entscheidungen während der Umsetzung
Nicht in der freigegebenen Erweiterung enthalten, unterwegs entschieden:

1. **Die Zielwahl ist eine reine Funktion** (`opponentTarget` in `physics.js`) statt einer Verzweigung in
   `main.js`. So ist sie ohne Browser testbar.
2. **`window.__step(n)` gibt es jetzt auch in Impulsduell** (mit `?debug`), wie ab Sinkflug. Damit lässt sich
   derselbe Ball gegen alle drei Gegner prüfen, ohne auf die Zeit zu warten.
3. **HUD-Zeile gekürzt:** `L1  Du 0 : 0 Vorausdenker` statt `Level 1  Du 0 : 0`, sonst passt der Name nicht.
4. **Knöpfe untereinander** statt nebeneinander, weil drei Namen in der Feldbreite zu klein würden.
5. **Der Satz „Dein Schläger unten. Der Gegner reagiert mit Verzögerung.“ entfällt** auf dem Startbildschirm,
   damit eine volle Bestenliste Platz hat. Stattdessen steht dort ein Satz zum gewählten Gegner.
6. **Die Marke des Vorausdenkers** ist ein gelber Strich (4 × 2 px) knapp über seinem Schläger.
7. **Bei der Vorhersage zählt die Vorderkante des Schlägers** als Linie, und gerechnet wird mit der Mitte
   des Teilchens zwischen den Wänden.

### Prüfung der Abnahmekriterien
Im Browser mit `__state` und `__step` geprüft, Desktop- und Handy-Viewport (375 × 812):

- Derselbe steile Ball (113 px/s seitlich, Level 1) gegen alle drei: Der Verfolger fährt höchstens 90 px/s und
  verfehlt. Der Sprinter fährt bis 135 px/s und verfehlt wegen der Reaktionszeit trotzdem. Der Vorausdenker
  fängt ihn mit 90 px/s; seine Marke erscheint 38 Schritte (0,3 s) nach dem Schlag.
- Wahl per Taste, Klick und Touch; sie bleibt nach dem Neuladen erhalten.
- Ein Spielende gegen den Vorausdenker trägt nur in dessen Liste ein; die Liste des Verfolgers bleibt.

Nicht beurteilt und Teil der Abnahme: ob die drei Gegner sich gut abgestuft spielen (Tempofaktor 1,5,
Tempo und Zahl der Banden des Vorausdenkers) und ob die Marke gut zu sehen ist.

### Abstimmung nach dem ersten Spieltest
Rückmeldung des Entwicklers am 20.12.2026: Der Sprinter ist nicht spürbar stärker als der Verfolger und
bewegt sich ruckartig; der Vorausdenker ist kaum zu schlagen. Die Tabelle „Die drei Gegner“ und die
Entscheidungen 2 bis 4 oben gelten deshalb nicht mehr so, wie sie dort stehen.

Nachgerechnet wurde mit rund 370 Schlägen je Gegner aus verschiedenen Positionen und Winkeln; gezählt wird,
wie viele der Gegner fängt (Level 1, bei Grundtempo / im schnellen Ballwechsel mit 1,8-fachem Tempo):

| Gegner | Fangquote | Befund |
|---|---|---|
| Verfolger | 55 % / 27 % | unverändert |
| Sprinter alt (Tempo × 1,5) | 56 % / 31 % | Tempo ist nicht der Engpass, selbst × 3 bringt nichts |
| Sprinter neu (Tempo × 1,5, τ × 2/3) | 78 % / 44 % | |
| Vorausdenker alt (exakt) | 100 % / 90 % | |
| Vorausdenker neu (Irrtum bis 15 %) | 76 % / 66 % | |

1. **Sprinter: zusätzlich kürzere Reaktionszeit (τ × 2/3).** Wer einer veralteten Position nachfährt, verfehlt
   jedes Teilchen, das sich seitlich schneller als etwa 67 px/s bewegt (τ = 300 ms, halbe Schlägerbreite 18 px),
   egal wie schnell er fährt. Das HUD zeigt seine eigene Reaktionszeit. Verworfen: τ × 0,5 (fängt bei
   Grundtempo alles) und τ × 0,8 (zu nah am Verfolger).
2. **Vorausdenker: Irrtum pro Schlag.** Bei jedem Schlag des Spielers (und beim Aufschlag zu ihm) verschätzt er
   sich einmal um einen zufälligen Anteil von höchstens 15 % der Strecke, die das Teilchen seitlich zurücklegt.
   Gerade Bälle sieht er genau, steile Bälle über die Bande ungenau. Der Irrtum bleibt bis zum nächsten Schlag;
   die Marke zeigt das verschätzte Ziel. Verworfen: ein Irrtum, der beim Näherkommen schrumpft (ändert die
   Fangquote kaum, er hat genug Zeit zu korrigieren), keine Bande einrechnen (83 % / 63 %, wirkt eher dumm als
   ungenau) und 20 % (69 % / 60 %, liegt bei Grundtempo unter dem Sprinter).
3. **Damit ist Zufall im Gegner.** Das weicht von der ursprünglichen Spezifikation („ohne dass Zufall im Spiel
   ist“) und von Entscheidung 4 der Erweiterung ab; der Entwickler hat es so entschieden.
4. **Die Werte stehen als Daten in `levels.js`** (`reactionFactor`, `aimError`); der Irrtum selbst ist die reine
   Funktion `aimOffset` in `physics.js` mit Tests.

Weiter offen für die Abnahme: ob die Abstufung sich jetzt richtig anfühlt.

### Nachjustieren des Vorausdenkers
Rückmeldung des Entwicklers am 20.12.2026: Der Vorausdenker spielt sich gut, bleibt aber stehen, auch wenn
offensichtlich ist, dass er falsch steht. Ein Mensch würde nachrücken, sobald das Teilchen näher kommt.

1. **Sein Irrtum schrumpft im letzten Drittel des Felds vor seiner Linie** gleichmäßig auf null
   (`correctFrom: 1/3`). Er sieht also genauer, je näher das Teilchen kommt; die Marke wandert mit.
   Auch das sieht er erst nach τ, und sein Tempo ist begrenzt: Große Irrtümer holt er nicht mehr auf.
2. **Der Anfangsirrtum steigt dafür von 15 % auf 25 %**, weil das Nachjustieren ihn stärker macht.
3. **Fangquote** (Level 1, Grundtempo / schneller Ballwechsel): 91 % / 62 %, vorher 76 % / 66 %.
   Bei ruhigem Tempo fängt er jetzt mehr, weil er Zeit zum Korrigieren hat; Punkte gibt es vor allem
   im schnellen Ballwechsel. Dieser Preis ist in jeder Variante mit Nachjustieren zu zahlen.
4. **Verworfen:** ab der Feldmitte dem Teilchen nachfahren wie Verfolger und Sprinter (Vorschlag des
   Entwicklers; 56 % / 39 %, weil er eine richtige Stelle wieder verlässt und der veralteten Position
   hinterherläuft); Nachjustieren ab der Feldmitte mit 30 % (97 % / 70 %, bei ruhigem Tempo fast
   unschlagbar); letztes Viertel mit 20 % (90 % / 61 %) und letztes Fünftel mit 20 % (83 % / 60 %),
   bei denen das Nachrücken kaum zu sehen wäre.

### Sprinter: Tempo × 1,95
Wunsch des Entwicklers am 20.12.2026: Sprinter noch einmal 30 % schneller (1,5 × 1,3 = 1,95).
Nachgerechnet ändert das die Fangquote nicht (Level 1 weiter 78 % / 44 %): Sein Engpass bleibt die
Reaktionszeit, nicht das Tempo. Er bewegt sich schneller und ist früher zurück in der Mitte, fängt aber
dieselben Bälle. Stärker würde er nur mit kürzerer Reaktionszeit (`reactionFactor`).

### Sprinter: Reaktionszeit × 0,6
Am 20.12.2026 vom Entwickler gewünscht, damit der Sprinter tatsächlich schwerer wird: Reaktionszeit 60 % der
Level-Zeit statt zwei Drittel (Level 1: 180 ms statt 200 ms). Gerechnet mit Tempo × 1,95, Level 1 bei
Grundtempo / 1,4-fachem / 1,8-fachem Tempo:

| Reaktionszeit | Fangquote |
|---|---|
| × 0,67 (vorher) | 78 % / 55 % / 44 % |
| × 0,62 | 83 % / 61 % / 50 % |
| × 0,58 | 94 % / 66 % / 50 % |
| × 0,55 | 100 % / 66 % / 55 % |

Zwischen 0,62 und 0,55 kippt es schnell, deshalb 0,6 und nicht weniger. In den höheren Levels fängt er bei
Grundtempo ohnehin alles (Level 3: 94 % schon mit 0,67), weil die Reaktionszeit dort von sich aus kürzer ist;
schlagbar bleibt er im schnellen Ballwechsel (51 bis 66 %).
