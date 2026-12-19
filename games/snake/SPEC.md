# Kettenreaktion (Snake-Prinzip)

**Status: Entwurf zur Abnahme.** Noch kein Code. Nach der Abnahme wird das Spiel am Stück umgesetzt
(siehe „Arbeitsweise ab Spiel 3“ in `CLAUDE.md`); diese Spezifikation ist dann der Vertrag.

Eine Kette aus Teilchen wandert durch eine Kammer und fängt Neutronen ein. Jedes eingefangene
Neutron verlängert die Kette. Der Ordnername `snake` bezeichnet das Genre, Name und Grafik sind eigene.

## Regeln
- Die Kette bewegt sich schrittweise auf einem Raster und läuft immer weiter. Der Spieler bestimmt nur die Richtung.
- Eine Umkehr um 180° ist nicht möglich.
- Fängt der Kopf ein Neutron ein, wächst die Kette um ein Glied, und an einer freien Stelle erscheint ein neues.
- Trifft der Kopf eine Wand oder die eigene Kette, ist das Spiel vorbei. Es gibt kein zweites Leben.
- Ein Level ist geschafft, wenn 8 Neutronen eingefangen sind. Das nächste Level hat ein anderes
  Wandmuster und ein höheres Tempo; die Kette beginnt wieder kurz.
- Nach Level 5 beginnen die Wandmuster von vorn, mit weiter steigendem Tempo.
- Wertung pro Neutron: Grundwert 10 × Levelnummer plus Zerfallsbonus (siehe Physik).
  Dazu 100 × Levelnummer pro geschafftem Level.

## Physik
Snake hat von sich aus keine Physik. Der eigene Dreh ist der **radioaktive Zerfall**:
- Jedes Neutron trägt einen Bonus, der exponentiell zerfällt: `Bonus = 40 · 2^(−t / T½)`,
  mit `t` als Zeit seit dem Erscheinen und der Halbwertszeit `T½` des Levels.
- Nach einer Halbwertszeit ist der Bonus halbiert, nach zwei geviertelt. Er wird nie ganz null,
  aber auf ganze Punkte abgerundet.
- Das Neutron wird mit schwindendem Bonus sichtbar blasser (vier Helligkeitsstufen aus der Palette).
- Das HUD zeigt `T½` des Levels und den aktuellen Bonus des Neutrons.

## Steuerung
| Aktion | Tastatur | Touch |
|---|---|---|
| Richtung | Pfeiltasten oder W A S D | Wischen in die Richtung, überall auf dem Bildschirm |
| Start / weiter | Leertaste, Enter | Tippen |
| Pause | P, Esc | Knopf |
| Ton an/aus | M | Knopf |

- Bis zu zwei Richtungswechsel werden vorgemerkt und in aufeinanderfolgenden Schritten ausgeführt.
  So gelingen schnelle Kurven (z. B. hoch, dann sofort links), ohne dass eine Eingabe verloren geht.
- Ein Wisch zählt ab 20 px Strecke; es gilt die größere der beiden Achsen.
- Eine Maussteuerung gibt es nicht. Pause automatisch, wenn der Tab in den Hintergrund geht.

## Levels
Daten in `levels.js`: Tempo, Halbwertszeit und Wandmuster. Werte sind Startwerte für den Feinschliff.

| Level | Name | Schritte pro Sekunde | T½ (s) | Wandmuster |
|---|---|---|---|---|
| 1 | Leere Kammer | 6 | 4,0 | nur der Rand |
| 2 | Blenden | 7 | 3,5 | zwei waagerechte Balken mit Lücken |
| 3 | Kreuz | 8 | 3,0 | Kreuz in der Mitte, vier offene Quadranten |
| 4 | Gitter | 9 | 2,5 | regelmäßig verteilte Einzelblöcke |
| 5 | Spirale | 10 | 2,0 | Spiralgang zur Mitte |

Raster 20 × 24 Felder. Ein Wandmuster ist eine Liste von 24 Zeilen mit je 20 Zeichen:
`.` frei, `#` Wand, `S` Startfeld des Kopfs. Der Rand ist immer Wand und steht nicht in den Daten.
Die Kette startet mit 3 Gliedern und läuft nach rechts.

## Technik
- Logische Auflösung 240 × 320 wie die anderen Spiele, oben 24 px HUD. Ein Feld ist 12 × 12 px,
  das Raster belegt 240 × 288 px darunter.
- **Spieltakt getrennt vom Physikschritt:** Die gemeinsame Schleife läuft weiter mit 120 Hz;
  die Kette macht einen Schritt, wenn genug Zeit für das Level-Tempo vergangen ist.
  Der Zerfall des Bonus läuft dagegen kontinuierlich.
- **Neu in `shared/`:** Wischgesten in `input.js` (`takeSwipe()` liefert eine Richtung).
  Die bestehende Schlägersteuerung bleibt unverändert.
- **Testbare Rechenlogik** in `logic.js`, ohne Canvas und DOM: ein Schritt der Kette (bewegen, wachsen,
  Kollision), Vormerken und Prüfen von Richtungswechseln, Wahl eines freien Felds für das Neutron,
  Zerfallsbonus, Einlesen eines Wandmusters.
- Zufall läuft über eine übergebene Zufallsfunktion, damit die Tests feste Werte einsetzen können.
- Highscores unter `rag.snake.scores`.
- Ton: kurzer Ton pro Neutron (höher bei höherem Bonus), Tonfolge für Level geschafft, abfallender Ton am Ende.

## Abnahmekriterien
- [ ] Die Kette läuft im Level-Tempo, folgt den Eingaben und kann nicht um 180° umkehren.
- [ ] Zwei schnell nacheinander gedrückte Richtungen werden beide ausgeführt.
- [ ] Ein Neutron verlängert die Kette um ein Glied; das neue erscheint nie auf Wand oder Kette.
- [ ] Wand und eigene Kette beenden das Spiel.
- [ ] Der Bonus halbiert sich nach einer Halbwertszeit; das Neutron wird blasser, das HUD zeigt den Wert.
- [ ] Nach 8 Neutronen beginnt das nächste Level; alle 5 Wandmuster sind erreichbar und lösbar
      (jedes freie Feld ist vom Start aus erreichbar).
- [ ] Tastatur und Wischen steuern die Richtung.
- [ ] Start-, Pausen- und Endbildschirm, Ton abschaltbar, Bestenliste wird gespeichert.
- [ ] Layout passt im Desktop- und im Handy-Viewport, keine Konsolenfehler.
- [ ] `node --test` ist grün; die Tests decken Schritt, Kollision, Richtungswechsel, Zerfallsbonus
      und die Erreichbarkeit aller freien Felder in jedem Wandmuster ab.

## Plan
Jeder Schritt ist ein Ticket und ein Pull-Request.

1. **Spiellogik mit Tests:** Schritt, Wachsen, Kollision, Richtungswechsel, Zerfallsbonus.
2. **Gerüst und Steuerung:** Seite, Raster zeichnen, Tastatur, Wischgesten in `shared/`.
3. **Levels und Spielablauf:** Wandmuster als Daten mit Erreichbarkeitstest, Levelwechsel, Wertung.
4. **Ausbau:** HUD, Ton, Bildschirme, Bestenliste.
5. **Einbinden:** Startseite, `README.md`, Projektplan.

## Entscheidungen
Vorschläge; mit der Abnahme gelten sie als entschieden.

1. **Name:** „Kettenreaktion“. Alternativen: „Halbwertszeit“, „Teilchenkette“.
2. **Zerfallsbonus als Physik-Zutat.** Alternative: reines Snake ohne Physik. Der Zerfall kostet wenig
   Aufwand, belohnt schnelles Spielen und macht ein Exponentialgesetz sichtbar.
3. **Der Rand ist Wand**, kein Umlauf. Alternative: Durchlaufen wie bei Trümmerfeld; das wäre
   verzeihender, nimmt den Wandmustern aber ihre Wirkung.
4. **Ein Leben.** Eine Partie ist kurz, ein Neustart sofort möglich.
   Alternative: 3 Leben wie in den anderen Spielen; das zöge die Partie über die 5 Minuten hinaus.
5. **Kette beginnt pro Level wieder kurz.** Alternative: Länge mitnehmen. Dann wären spätere Wandmuster
   kaum zu schaffen.
6. **Logik zuerst, Darstellung danach.** Snake ist fast reine Logik; sie lässt sich vollständig testen,
   bevor es etwas zu sehen gibt.
