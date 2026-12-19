// Level-Daten für Trümmerfeld: steigende Parameter statt fester Layouts.
// rocks: Anzahl großer Brocken zu Beginn, speedMin/speedMax: Tempobereich der Brocken in px/s.
export const LEVELS = [
  { rocks: 3, speedMin: 20, speedMax: 35 },
  { rocks: 4, speedMin: 25, speedMax: 40 },
  { rocks: 5, speedMin: 30, speedMax: 45 },
  { rocks: 6, speedMin: 35, speedMax: 50 },
  { rocks: 7, speedMin: 40, speedMax: 55 },
];

export const START_SHIPS = 3;
export const MAX_SHIPS = 5;
export const EXTRA_SHIP_EVERY = 2000; // Punkte
export const INVULNERABLE = 2; // s Unverwundbarkeit nach einem Verlust

// Parameter für Level n (ab 1). Ab Level 6 bleibt es bei 7 Brocken,
// das Tempo steigt je Level um weitere 5 px/s.
export function levelParams(n) {
  if (n <= LEVELS.length) return LEVELS[n - 1];
  const last = LEVELS[LEVELS.length - 1];
  const extra = (n - LEVELS.length) * 5;
  return { rocks: last.rocks, speedMin: last.speedMin + extra, speedMax: last.speedMax + extra };
}

// Wie viele Zusatzschiffe bringt der Sprung von scoreBefore auf scoreAfter?
// Eines für jede überschrittene Schwelle von EXTRA_SHIP_EVERY Punkten.
export function extraShips(scoreBefore, scoreAfter) {
  return Math.floor(scoreAfter / EXTRA_SHIP_EVERY) - Math.floor(scoreBefore / EXTRA_SHIP_EVERY);
}
