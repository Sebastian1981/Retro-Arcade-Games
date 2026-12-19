# Trümmerfeld (Asteroids-Prinzip)

**Status: umgesetzt und veröffentlicht.** Vom Entwickler gespielt und abgenommen am 19.12.2026 (Issue #28), ohne Änderungswünsche. Diese Spezifikation ist der Vertrag
(siehe „Arbeitsweise ab Spiel 3“ in `CLAUDE.md`).

Ein Schiff treibt schwerelos durch ein Feld aus Gesteinsbrocken und zerschießt sie. Jeder Treffer
teilt einen Brocken in kleinere. Der Ordnername `asteroids` bezeichnet das Genre, Name, Schiff und
Brockenformen sind eigene.

## Regeln
- Das Schiff dreht sich, gibt Schub nach vorn und schießt nach vorn.
- Brocken gibt es in drei Größen. Ein Treffer teilt einen großen in zwei mittlere, einen mittleren in
  zwei kleine; ein kleiner verschwindet.
- Punkte: großer Brocken 20, mittlerer 50, kleiner 100.
- Berührt das Schiff einen Brocken, ist es zerstört. 3 Schiffe; bei 0 ist das Spiel vorbei.
- Nach einem Verlust erscheint das Schiff in der Feldmitte und ist 2 s lang unverwundbar (blinkt).
- Sind alle Brocken zerstört, beginnt das nächste Level mit mehr und schnelleren Brocken.
- Höchstens 4 eigene Schüsse gleichzeitig; ein Schuss lebt 1,2 s.
- Alle 2000 Punkte gibt es ein zusätzliches Schiff, höchstens 5.

## Physik
- **Trägheit:** Ohne Schub fliegt das Schiff mit unveränderter Geschwindigkeit weiter. Drehen ändert nur
  die Blickrichtung. Es gibt keine Reibung; bremsen heißt umdrehen und Gegenschub geben.
- **Schub** 120 px/s² in Blickrichtung, Höchstgeschwindigkeit 220 px/s.
- **Rückstoß:** Jeder Schuss gibt dem Schiff einen kleinen Impuls entgegen der Schussrichtung
  (Impulserhaltung, 4 px/s pro Schuss). Der Schuss erbt die Geschwindigkeit des Schiffs und kommt 200 px/s dazu.
- **Teilung mit Impulserhaltung:** Die beiden Bruchstücke haben je die halbe Masse. Sie fliegen
  mit der Geschwindigkeit des Mutterbrockens weiter und erhalten zusätzlich entgegengesetzt gleiche
  Geschwindigkeiten quer zur Schussrichtung. Der Gesamtimpuls bleibt dadurch erhalten.
- **Bildschirmumlauf:** Was das Feld an einer Seite verlässt, erscheint an der gegenüberliegenden.
  Das Feld ist topologisch ein Torus.
- Kollisionen werden über Kreise geprüft (Abstand der Mittelpunkte gegen Summe der Radien).
  Brocken stoßen nicht miteinander zusammen.
- Das HUD zeigt `|v|` des Schiffs und den Gesamtimpuls `Σp` aller Brocken. Beim Teilen bleibt
  `Σp` sichtbar gleich; er ändert sich nur, wenn ein kleiner Brocken verschwindet.

## Steuerung
| Aktion | Tastatur | Touch |
|---|---|---|
| Links / rechts drehen | ← → oder A D | Knöpfe ◄ ► links unter dem Spielfeld |
| Schub | ↑ oder W | Knopf „Schub“ rechts unter dem Spielfeld |
| Schießen | Leertaste | Knopf „Feuer“ rechts unter dem Spielfeld |
| Start / weiter | Leertaste, Enter | Tippen |
| Pause | P, Esc | Knopf |
| Ton an/aus | M | Knopf |

Drehgeschwindigkeit 240°/s. Halten der Feuertaste schießt mit 4 Schüssen pro Sekunde.
Die Touch-Knöpfe stammen aus `shared/` (eingeführt mit Sinkflug). Eine Maussteuerung gibt es nicht.
Pause automatisch, wenn der Tab in den Hintergrund geht.

## Levels
Steigende Parameter als Daten in `levels.js`. Werte sind Startwerte für den Feinschliff.

| Level | Große Brocken | Tempo der Brocken (px/s) |
|---|---|---|
| 1 | 3 | 20–35 |
| 2 | 4 | 25–40 |
| 3 | 5 | 30–45 |
| 4 | 6 | 35–50 |
| 5 | 7 | 40–55 |

Ab Level 6 bleibt es bei 7 Brocken, das Tempo steigt je Level um 5 px/s.
Brocken erscheinen am Rand des Felds, mindestens 60 px vom Schiff entfernt.
Radien: groß 16, mittel 9, klein 5 px. Massen im Verhältnis 4 : 2 : 1.

## Technik
- Logische Auflösung 240 × 320 wie die anderen Spiele, oben 24 px HUD. Das HUD liegt über dem Feld;
  der Umlauf gilt für die volle Höhe unterhalb des HUD.
- Schiff und Brocken sind Linienzüge (Vektoroptik) in den Palettenfarben. Jeder Brocken bekommt beim
  Entstehen eine zufällige unregelmäßige Form aus 8 bis 10 Eckpunkten. Objekte am Rand werden auf
  beiden Seiten gezeichnet.
- **Testbare Rechenlogik** in `physics.js`: Umlauf einer Koordinate, Schiffsschritt (Drehen, Schub,
  Tempolimit), Rückstoß, Teilung eines Brockens, Kreis-Kollision.
  Der wichtigste Test: Bei jeder Teilung ist die Summe der Impulse vorher und nachher gleich.
- Zufall läuft über eine übergebene Zufallsfunktion, damit die Tests feste Werte einsetzen können.
- Highscores unter `rag.asteroids.scores`.
- Ton: kurzer hoher Ton für Schuss, drei Tonhöhen für die Brockengrößen, Dauerton für Schub.

## Abnahmekriterien
Stand nach der Umsetzung. Abgehakt ist, was durch Tests oder im Browser (über `window.__step`) geprüft wurde.

- [x] Das Schiff behält seine Geschwindigkeit ohne Schub und lässt sich nur durch Gegenschub bremsen.
- [x] Schiff, Schüsse und Brocken laufen an allen vier Rändern um.
      Schiff und Schüsse im Browser geprüft, Brocken über denselben, getesteten Umlauf (`wrapInto`).
- [x] Große Brocken teilen sich in zwei mittlere, mittlere in zwei kleine, kleine verschwinden.
- [x] Schießen gibt einen sichtbaren Rückstoß; `Σp` im HUD ändert sich beim Teilen nicht.
      Rückstoß gemessen (4 px/s je Schuss). **Nicht beurteilbar:** ob er sich beim Spielen „sichtbar“ anfühlt.
- [x] Kollision mit einem Brocken kostet ein Schiff; danach 2 s Unverwundbarkeit.
- [x] Ist das Feld leer, beginnt das nächste Level mit den Werten aus `levels.js`.
      Geprüft für den Wechsel von Level 1 nach 2; die übrigen Level über die Tests von `levelParams`.
- [x] Tastatur und Touch-Knöpfe steuern Drehen, Schub und Feuer, auch gleichzeitig.
      Touch nur mit simulierten Zeigerereignissen geprüft, nicht mit echten Fingern.
- [x] Start-, Pausen- und Endbildschirm, Ton abschaltbar, Bestenliste wird gespeichert.
- [x] Layout passt im Desktop- und im Handy-Viewport, keine Konsolenfehler.
- [x] `node --test` ist grün; die Tests decken Umlauf, Teilung mit Impulserhaltung, Rückstoß und Kollision ab.

## Plan
Jeder Schritt ist ein Ticket und ein Pull-Request.

1. **Schiff mit Trägheit und Umlauf, mit Tests:** Seite, Schiff zeichnen, drehen, Schub, Tempolimit.
2. **Schüsse und Rückstoß, mit Tests:** Lebensdauer, Höchstzahl, Dauerfeuer.
3. **Brocken, Kollision und Teilung, mit Tests:** Formen, Kreis-Kollision, Impulserhaltung.
4. **Spielablauf:** Level-Daten, Schiffe, Unverwundbarkeit, Wertung, Zusatzschiff.
5. **Ausbau:** HUD, Ton, Bildschirme, Bestenliste.
6. **Einbinden:** Startseite, `README.md`, Projektplan.

## Entscheidungen
Vorschläge; mit der Abnahme gelten sie als entschieden.

1. **Name:** „Trümmerfeld“. Alternativen: „Trägheit“, „Driftzone“.
2. **Hochformat 240 × 320** wie die anderen Spiele, statt eines breiten Felds. Das Feld ist enger als
   üblich; ausgeglichen wird das durch weniger und langsamere Brocken.
3. **Keine Reibung.** Alternative: leichte Dämpfung, die das Schiff von selbst ausrollen lässt.
   Ohne Reibung ist das Spiel schwerer, zeigt aber die Trägheit unverfälscht.
4. **Rückstoß beim Schießen** als eigene Zutat. Alternative: kein Rückstoß wie in den meisten Spielen
   des Genres. Mit 4 px/s pro Schuss bleibt er spürbar, ohne die Steuerung zu dominieren.
5. **Keine gegnerischen Schiffe und kein Notsprung.** Das hält den Umfang klein.
6. **Brocken stoßen nicht untereinander.** Alternative: elastische Stöße zwischen Brocken;
   physikalisch reizvoll, aber deutlich mehr Aufwand und schwerer abzustimmen.

## Entscheidungen während der Umsetzung
1. **Rückstoß ohne Tempolimit.** Der Rückstoß wird nicht auf die Höchstgeschwindigkeit begrenzt; er ist klein,
   und die Grenze greift beim nächsten Schub wieder.
2. **Kollisionen über den Rand hinweg.** Der Abstand wird auf dem Torus gemessen (`torusDistance`), damit ein
   Brocken, der halb auf der anderen Seite erscheint, dort auch trifft und getroffen wird.
3. **Zusatzgeschwindigkeit beim Teilen: zufällig 15 bis 30 px/s.** Die Spezifikation nennt keinen Wert.
4. **Brocken drehen sich langsam.** Reine Darstellung, geht nicht in die Physik ein.
5. **Kollisionskreis des Schiffs: 5 px**, etwas kleiner als die Zeichnung, damit Streifer an den Flügelspitzen nicht zählen.
6. **Schüsse, die beim Verlust schon unterwegs sind, treffen und zählen weiter.**
7. **1,5 s Pause zwischen zwei Levels**, in der das Schiff steuerbar bleibt.
8. **Pause endet nur mit P oder dem Knopf**, nicht mit der Leertaste, weil sie Feuer ist.
9. **Triebwerkston als Folge kurzer Töne** statt eines Dauertons, wie bei Sinkflug.
10. **`Σp` als Betrag** des Gesamtimpulses in Masse mal px/s (Massen 4, 2, 1), `|v|` in px/s.
11. **Tests für die Level-Daten** (`levels.test.js`) und die Zusatzschiff-Regel (`extraShips`).
12. **„Pfeil hoch“ ausgeschrieben** im Startbildschirm: Die Schrift der Overlays hat kein Zeichen für „↑“.

### Für die Abnahme aufgefallen
- **Neustart in der Mitte:** Liegt dort gerade ein Brocken, schützen die 2 s Unverwundbarkeit; ist er danach
  noch da, geht das nächste Schiff verloren. Eine Alternative wäre, mit dem Neustart zu warten, bis die Mitte frei ist.
- **Vier Knöpfe in einer Reihe** passen bei 375 px Breite gerade so. Auf schmaleren Handys ungeprüft.
- Tempo, Brockenzahl und Rückstoß sind unverändert die Startwerte der Spezifikation.
