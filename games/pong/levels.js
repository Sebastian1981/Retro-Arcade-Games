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
