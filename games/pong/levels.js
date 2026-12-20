// Level-Daten für Impulsduell: steigende Parameter statt Layouts.
// speed: Grundtempo des Teilchens (px/s), opponentSpeed: Höchsttempo des Gegners (px/s),
// reaction: Reaktionszeit τ des Gegners (s).
export const WIN_POINTS = 5; // eine Runde geht bis 5 Punkte

export const LEVELS = [
  { speed: 130, opponentSpeed: 90, reaction: 0.30 },
  { speed: 145, opponentSpeed: 110, reaction: 0.25 },
  { speed: 160, opponentSpeed: 130, reaction: 0.20 },
  { speed: 175, opponentSpeed: 150, reaction: 0.16 },
  { speed: 190, opponentSpeed: 170, reaction: 0.12 },
];

// Parameter für das Level mit fortlaufender Nummer n (ab 0). Nach dem letzten
// Eintrag steigen Tempo und Gegnertempo je Level um 10 px/s, τ bleibt gleich.
export function levelParams(n) {
  const last = LEVELS[LEVELS.length - 1];
  if (n < LEVELS.length) return LEVELS[n];
  const extra = (n - LEVELS.length + 1) * 10;
  return { speed: last.speed + extra, opponentSpeed: last.opponentSpeed + extra, reaction: last.reaction };
}

// Die wählbaren Gegner. Alle haben die Reaktionszeit τ des Levels und fahren zur Mitte zurück,
// wenn das Teilchen von ihnen wegfliegt. Sie unterscheiden sich in zwei Punkten:
// speedFactor: Vielfaches des Höchsttempos aus der Level-Tabelle.
// predicts: false = fährt der gesehenen Position nach, true = fährt zum berechneten Auftreffpunkt.
// maxBounces: wie viele Banden die Vorhersage einrechnet (Stellschraube für die Stärke).
// hint: ein Satz für den Startbildschirm.
export const OPPONENTS = [
  { name: 'Verfolger', speedFactor: 1, predicts: false, maxBounces: 0, hint: 'Fährt dem Teilchen nach.' },
  { name: 'Sprinter', speedFactor: 1.5, predicts: false, maxBounces: 0, hint: 'Fährt dem Teilchen nach, aber schneller.' },
  {
    name: 'Vorausdenker', speedFactor: 1, predicts: true, maxBounces: Infinity,
    hint: 'Rechnet aus, wo das Teilchen ankommt.',
  },
];
