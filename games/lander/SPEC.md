# Sinkflug (Lunar-Lander-Prinzip)

**Status: umgesetzt und veröffentlicht.** Vom Entwickler gespielt und abgenommen am 19.12.2026 (Issue #21), ohne Änderungswünsche. Diese Spezifikation ist der Vertrag
(siehe „Arbeitsweise ab Spiel 3“ in `CLAUDE.md`).

Eine Landefähre sinkt auf einen Himmelskörper. Mit begrenztem Treibstoff muss sie auf einer Plattform
sanft aufsetzen. Der Ordnername `lander` bezeichnet das Genre, Name, Fähre und Gelände sind eigene.

## Regeln
- Die Fähre startet oben mit einer Anfangsgeschwindigkeit zur Seite. Der Spieler dreht sie und gibt Schub.
- Schub verbraucht Treibstoff. Ist er leer, wirkt nur noch die Schwerkraft.
- **Geglückte Landung:** Die Fähre berührt eine Plattform mit beiden Füßen, und zwar mit
  Sinkgeschwindigkeit ≤ 30 px/s, Seitengeschwindigkeit ≤ 15 px/s und Neigung ≤ 10°.
- **Absturz:** jede andere Berührung mit dem Gelände, auch eine zu harte Landung auf der Plattform.
- Verlässt die Fähre das Feld seitlich, erscheint sie auf der anderen Seite. Nach oben gibt es keine Grenze;
  die Fähre bleibt dann am oberen Rand sichtbar als Pfeil mit Höhenangabe.
- 3 Fähren. Ein Absturz kostet eine Fähre und wiederholt das Level mit vollem Tank. Bei 0 ist das Spiel vorbei.
- Geglückte Landung führt ins nächste Level. Nach Level 5 beginnen die Level von vorn mit 20 % weniger Treibstoff.
- Wertung: 100 × Levelnummer pro Landung, dazu 1 Punkt pro Einheit Resttreibstoff und 50 Punkte
  Bonus bei Sinkgeschwindigkeit ≤ 10 px/s.

## Physik
- **Schwerkraft** konstant nach unten, pro Level der echte Wert des Himmelskörpers, mit festem Maßstab
  12 px pro m (Mond: 1,62 m/s² → 19 px/s²).
- **Schub** wirkt in Richtung der Fährenachse mit 150 px/s². Drehen ändert nur die Richtung, nicht die
  Geschwindigkeit: Die Fähre fliegt träge weiter (Newton 1).
- **Luftwiderstand** in Levels mit Atmosphäre: bremst proportional zur Geschwindigkeit (`a = −k·v`).
  Dadurch gibt es eine Endgeschwindigkeit, die das HUD nicht eigens zeigt, die man aber spürt.
- **Seitenwind** in einzelnen Levels: konstante Beschleunigung zur Seite.
- Integration mit festem Zeitschritt, halb-implizites Euler-Verfahren (erst Geschwindigkeit, dann Ort).
- Das HUD zeigt Höhe über Grund, `vx`, `vy`, Treibstoff und `g` des Levels. `vx` und `vy` werden grün,
  wenn sie innerhalb der Landegrenzen liegen.

## Steuerung
| Aktion | Tastatur | Touch |
|---|---|---|
| Links / rechts drehen | ← → oder A D | Knöpfe ◄ ► links unter dem Spielfeld |
| Schub | ↑, W oder Leertaste | Knopf „Schub“ rechts unter dem Spielfeld |
| Start / weiter | Leertaste, Enter | Tippen |
| Pause | P, Esc | Knopf |
| Ton an/aus | M | Knopf |

Drehgeschwindigkeit 180°/s. Die Touch-Knöpfe erscheinen nur auf Geräten mit Touch-Bedienung.
Eine Maussteuerung gibt es nicht. Pause automatisch, wenn der Tab in den Hintergrund geht.

## Levels
Daten in `levels.js`: Parameter und Gelände. Werte sind Startwerte und werden beim Feinschliff abgestimmt.

| Level | Himmelskörper | g (m/s²) | Luftwiderstand k (1/s) | Seitenwind (px/s²) | Treibstoff | Plattformbreite (px) |
|---|---|---|---|---|---|---|
| 1 | Mond | 1,62 | 0 | 0 | 300 | 48 |
| 2 | Titan | 1,35 | 0,6 | 0 | 260 | 40 |
| 3 | Mars | 3,71 | 0,1 | 6 | 260 | 36 |
| 4 | Merkur | 3,70 | 0 | 0 | 200 | 28 |
| 5 | Venus | 8,87 | 0,9 | 4 | 240 | 28 |

Treibstoff sinkt bei Schub um 30 Einheiten pro Sekunde. Das Gelände ist pro Level eine Höhenlinie:
eine Liste von Höhen im Abstand von 8 px, dazu die Lage der Plattform. Fünf eigene Geländeformen:
flache Ebene, Krater, Tal zwischen zwei Bergen, Hochplateau, enge Schlucht.

## Technik
- Logische Auflösung 240 × 320 wie die anderen Spiele, oben 24 px HUD. Fähre etwa 12 × 12 px,
  gezeichnet als eigene Form aus Rumpf, zwei Beinen und Schubflamme.
- **Neu in `shared/`:** Touch-Knöpfe. `input.js` bekommt gehaltene Knöpfe (`held(name)`), die sowohl
  Tasten als auch eingeblendete Knöpfe bedienen. `arcade.css` bekommt eine Knopfleiste unter dem Spielfeld,
  sichtbar nur bei `pointer: coarse`. Gitterbrecher und Impulsduell bleiben unverändert spielbar.
- **Testbare Rechenlogik** in `physics.js`: ein Integrationsschritt (Schwerkraft, Schub, Widerstand, Wind),
  Geländehöhe an einer Stelle x, Beurteilung der Landung (geglückt, Absturz, noch in der Luft), Treibstoffverbrauch.
- Highscores unter `rag.lander.scores`.
- Ton: Rauschen oder tiefer Dauerton für Schub, Tonfolge für Landung, abfallender Ton für Absturz.

## Abnahmekriterien
Stand nach der Umsetzung. Abgehakt ist, was durch Tests oder im Browser (über `window.__step`) geprüft wurde.

- [x] Ohne Eingabe fällt die Fähre und stürzt ab; mit Schub nach oben lässt sie sich abbremsen.
- [x] Eine Landung innerhalb der drei Grenzwerte auf der Plattform gilt als geglückt, jede andere Berührung als Absturz.
- [x] Leerer Tank: Schub wirkt nicht mehr, die Anzeige steht auf 0.
- [x] Alle 5 Level sind erreichbar und unterscheiden sich in Gelände und Parametern.
      Geprüft: Level 1 bis 4 durch Landung erreicht, Level 5 geladen und gezeichnet.
      **Nicht geprüft:** ob Level 5 (Venus) mit Schub tatsächlich landbar ist.
- [x] Tastatur und Touch-Knöpfe steuern Drehen und Schub; mehrere Knöpfe gleichzeitig funktionieren.
      Touch nur mit simulierten Zeigerereignissen geprüft, nicht mit echten Fingern.
- [x] HUD zeigt Höhe, `vx`, `vy`, Treibstoff und `g`.
- [x] Start-, Pausen- und Endbildschirm, Ton abschaltbar, Bestenliste wird gespeichert.
- [x] Layout passt im Desktop- und im Handy-Viewport, keine Konsolenfehler.
- [x] `node --test` ist grün; die Tests decken Integration, Landebeurteilung und Geländehöhe ab.

## Plan
Jeder Schritt ist ein Ticket und ein Pull-Request.

1. **Gerüst und Touch-Knöpfe:** Seite, Fähre zeichnen und drehen; gehaltene Knöpfe in `shared/`.
2. **Flugphysik mit Tests:** Schwerkraft, Schub, Widerstand, Wind, Treibstoff.
3. **Gelände und Landung mit Tests:** Höhenlinie, Plattform, Beurteilung, Absturz.
4. **Spielablauf:** Level-Daten, Fähren, Wertung, Levelwechsel.
5. **Ausbau:** HUD, Ton, Bildschirme, Bestenliste.
6. **Einbinden:** Startseite, `README.md`, Projektplan.

## Entscheidungen
Vorschläge; mit der Abnahme gelten sie als entschieden.

1. **Name:** „Sinkflug“. Alternativen: „Aufsetzer“, „Mondstaub“.
2. **Level als echte Himmelskörper** mit realem g, statt frei gewählter Schwierigkeitsstufen.
   Das macht die Physik sichtbar und die Level erklärbar.
3. **Luftwiderstand und Seitenwind** als zusätzliche Level-Parameter. Alternative: nur g und Gelände.
   Dafür spricht, dass Titan (schwaches g, dichte Atmosphäre) sich deutlich anders anfühlt als der Mond.
4. **Kein Zoom, kein scrollendes Gelände:** das ganze Gelände passt auf einen Bildschirm.
   Das hält das Spiel klein und auf dem Handy übersichtlich.
5. **Drehung ohne Trägheit:** Die Fähre dreht mit fester Winkelgeschwindigkeit und stoppt sofort.
   Alternative: Drehimpuls, der gegengesteuert werden muss; realistischer, aber auf Touch kaum beherrschbar.

## Entscheidungen während der Umsetzung
Nicht in der abgenommenen Spezifikation enthalten oder abweichend davon, unterwegs entschieden:

1. **Knopfleiste auf allen Geräten mit Touch**, nicht nur bei `pointer: coarse`. `input.js` setzt die
   Klasse `touch` am `body`, wenn `pointer: coarse` zutrifft oder das Gerät Berührungspunkte meldet.
   Grund: Tablets und Laptops mit Touchscreen melden oft `pointer: fine` und bekämen sonst keine Knöpfe.
   Auf einem Touch-Laptop erscheint die Leiste damit auch; sie stört die Tastatur nicht.
2. **Höhenangabe am Pfeil als Text im Canvas.** Die Konvention verlangt Text als HTML; diese eine
   Angabe hängt an einer bewegten Marke und wäre als HTML nur umständlich mitzuführen.
3. **Anzeige in Metern und m/s** statt in Pixeln, umgerechnet mit dem Maßstab 12 px pro m.
   Die Landegrenzen aus der Spezifikation entsprechen damit 2,5 m/s (sinken) und 1,25 m/s (seitlich).
4. **`window.__step(n)` im Debug-Modus.** Spult Physikschritte vor, damit Browsertests nicht von der
   Bildrate abhängen (eine Vorschau im Hintergrund läuft gedrosselt).
5. **Tests für die Level-Daten** (`levels.test.js`): gültiger Linienzug, gleiche Höhe an beiden Rändern,
   waagerechte Plattform in der vorgegebenen Breite, freier Startpunkt, Schub stärker als die Schwerkraft.
6. **Pause endet nur mit P oder dem Knopf**, nicht mit der Leertaste, weil sie in diesem Spiel Schub ist.
7. **Nach Spielrunde 1 (Level 6 und weiter) sinkt der Treibstoff je Runde um 20 %**, gerundet auf ganze Einheiten.
8. **Triebwerkston als Folge kurzer Töne** statt eines Dauertons. `shared/audio.js` kennt nur einzelne
   Töne; ein Dauerton hätte dort eine neue Schnittstelle gebraucht.

### Für die Abnahme aufgefallen
- **Titan ist vermutlich zu leicht:** Mit g = 1,35 m/s² und k = 0,6 liegt die Endgeschwindigkeit bei etwa
  27 px/s und damit unter der Landegrenze von 30 px/s. Ohne Schub aufzusetzen reicht, wenn man die Plattform trifft.
- **Venus ist vermutlich sehr schwer:** Bei 8,87 m/s² bleibt vom Schub nur etwa ein Drittel als Bremswirkung übrig.
- Die Werte in der Level-Tabelle sind unverändert die Startwerte.
