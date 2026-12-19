// Level-Daten für Sinkflug. Vorläufig nur Level 1; die übrigen folgen in Schritt 4.
// terrain: Linienzug aus Punkten [x, h], h = Höhe über dem unteren Feldrand.
//          Erster und letzter Punkt haben dieselbe Höhe, damit der seitliche Umlauf passt.
// pad:     Index des linken Punkts der Plattform; sie reicht bis zum nächsten Punkt.
export const LEVELS = [
  {
    name: 'Mond',
    g: 1.62, // m/s²
    drag: 0, // 1/s
    wind: 0, // px/s²
    fuel: 300,
    terrain: [[0, 30], [40, 36], [72, 30], [96, 26], [144, 26], [176, 34], [210, 38], [240, 30]],
    pad: 3,
  },
];
