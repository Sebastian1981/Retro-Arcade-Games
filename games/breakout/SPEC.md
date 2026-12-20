# Gitterbrecher (Breakout-Prinzip)

Ein Teilchen zertrümmert ein Kristallgitter. Ordnername `breakout` bezeichnet das Genre,
der Spielname und alle Grafiken und Levels sind eigene.

## Regeln
- Der Schläger unten lenkt das Teilchen zurück ins Gitter. Jeder getroffene Baustein verliert einen Treffer.
- Bausteine: normal (1 Treffer, 10 Punkte), hart (2 Treffer, 30 Punkte), unzerstörbar.
- Level geschafft, wenn alle zerstörbaren Bausteine weg sind. Bonus: 100 × Levelnummer.
- 3 Leben. Fällt das Teilchen unten heraus, kostet das ein Leben. Bei 0 ist das Spiel vorbei.
- Nach dem letzten Level beginnen die Layouts von vorn, mit höherem Grundtempo.

## Physik
- Elastische Stöße an Wänden und Bausteinen (Betrag der Geschwindigkeit bleibt erhalten).
- Schläger: Abprallwinkel hängt vom Auftreffpunkt ab (Mitte senkrecht, Rand bis 60°).
  Dazu Impulsübertrag: ein bewegter Schläger gibt dem Teilchen einen Teil seiner Geschwindigkeit mit.
- Tempo steigt mit jedem zerstörten Baustein leicht, höchstens auf das 1,5-Fache des Level-Grundtempos.
- Trümmer zerstörter Bausteine fallen unter Schwerkraft.
- Das HUD zeigt Betrag `v` und Winkel `θ` der Geschwindigkeit.

## Steuerung
| Aktion | Tastatur | Maus | Touch |
|---|---|---|---|
| Schläger | ← → oder A D | Zeiger folgt | Finger ziehen (relativ, überall auf dem Bildschirm) |
| Start / Abschuss | Leertaste, Enter | Klick | Tippen |
| Pause | P, Esc | Knopf | Knopf |
| Ton an/aus | M | Knopf | Knopf |

Pause automatisch, wenn der Tab in den Hintergrund geht.

## Levels
Daten in `levels.js`: je Level ein Name und Zeilen aus 10 Zeichen.
`.` leer, `1`–`6` normaler Baustein (Farbe), `H` hart, `X` unzerstörbar.
Aktuell 5 Levels: Kubisch, Schachbrett, Pyramide, Doppelspalt, Diamant.

## Technik
- Logische Auflösung 240 × 320 (Hochformat, passt auf Handy und Desktop), oben 24 px HUD.
- Schläger 36 × 8. Zuerst 5 px dick; dicker gemacht, weil der Finger ihn auf dem Handy verdeckte.
  Die Breite bleibt, damit das Spiel nicht leichter wird. Er wächst nach oben, die Unterkante bleibt.
- Fester Physikschritt 1/120 s; Kollision achsengetrennt (erst x, dann y) gegen Rechtecke.
- Highscores: die besten 5 in `localStorage` unter `rag.breakout.scores`.
- Ton: kurze Rechteckwellen über Web Audio.
