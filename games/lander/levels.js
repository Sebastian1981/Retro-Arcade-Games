// Level-Daten für Sinkflug: echte Himmelskörper mit ihrem g, dazu Gelände.
// g:       Fallbeschleunigung in m/s² (im Spiel mal SCALE aus physics.js)
// drag:    Luftwiderstand k in 1/s (a = -k·v), 0 = keine Atmosphäre
// wind:    Seitenwind in px/s², positiv = nach rechts
// fuel:    Treibstoff zu Beginn
// terrain: Linienzug aus Punkten [x, h], h = Höhe über dem unteren Feldrand.
//          Erster und letzter Punkt haben dieselbe Höhe, damit der seitliche Umlauf passt.
// pad:     Index des linken Punkts der Plattform; sie reicht bis zum nächsten Punkt.
export const LEVELS = [
  {
    name: 'Mond', // flache Ebene
    g: 1.62, drag: 0, wind: 0, fuel: 300,
    terrain: [[0, 30], [40, 36], [72, 30], [96, 26], [144, 26], [176, 34], [210, 38], [240, 30]],
    pad: 3,
  },
  {
    name: 'Titan', // Krater; schwaches g, dichte Atmosphäre
    g: 1.35, drag: 0.6, wind: 0, fuel: 260,
    terrain: [[0, 70], [30, 74], [60, 60], [80, 36], [100, 28], [140, 28], [160, 38], [180, 62], [210, 72], [240, 70]],
    pad: 4,
  },
  {
    name: 'Mars', // Tal zwischen zwei Bergen; dünne Atmosphäre, Seitenwind
    g: 3.71, drag: 0.1, wind: 6, fuel: 260,
    terrain: [[0, 60], [25, 110], [50, 130], [75, 90], [100, 44], [136, 44], [160, 84], [185, 140], [210, 120], [240, 60]],
    pad: 4,
  },
  {
    name: 'Merkur', // Hochplateau; keine Atmosphäre
    g: 3.70, drag: 0, wind: 0, fuel: 200,
    terrain: [[0, 40], [40, 48], [70, 90], [95, 150], [110, 160], [138, 160], [155, 148], [180, 80], [210, 50], [240, 40]],
    pad: 4,
  },
  {
    name: 'Venus', // enge Schlucht; starkes g, sehr dichte Atmosphäre, Seitenwind
    g: 8.87, drag: 0.9, wind: 4, fuel: 240,
    terrain: [[0, 150], [40, 160], [80, 170], [96, 120], [104, 50], [132, 50], [142, 120], [160, 175], [200, 165], [240, 150]],
    pad: 4,
  },
];

export const START_SHIPS = 3;

// Das Level mit fortlaufender Nummer n (ab 0). Nach dem letzten Himmelskörper beginnt die
// Reihe von vorn; in jeder weiteren Runde gibt es 20 % weniger Treibstoff.
export function levelFor(n) {
  const base = LEVELS[n % LEVELS.length];
  const round = Math.floor(n / LEVELS.length);
  return { ...base, fuel: Math.round(base.fuel * 0.8 ** round) };
}

// Wertung einer geglückten Landung: 100 pro Levelnummer, 1 Punkt pro Einheit Resttreibstoff,
// 50 Bonus für besonders sanftes Aufsetzen (Sinkgeschwindigkeit höchstens 10 px/s).
export const SOFT_LANDING = 10;
export function landingScore(n, fuel, sinkSpeed) {
  return 100 * (n + 1) + Math.floor(fuel) + (Math.abs(sinkSpeed) <= SOFT_LANDING ? 50 : 0);
}
