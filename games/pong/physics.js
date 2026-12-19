// Reine Rechenlogik für Impulsduell: keine Zugriffe auf Canvas, DOM oder Zeit.
// Jede Funktion bekommt Zahlen und gibt Zahlen zurück. Dadurch lässt sie sich
// ohne Browser testen (physics.test.js).
// Koordinaten: x nach rechts, y nach unten. vy < 0 heißt also "fliegt nach oben".

export const MAX_BOUNCE = (60 * Math.PI) / 180; // Abprallwinkel am Schlägerrand
export const MOMENTUM = 0.18; // Anteil der Schlägergeschwindigkeit, der aufs Teilchen übergeht
export const MIN_VERTICAL = 0.3; // Mindestanteil der Geschwindigkeit in y-Richtung

// Bringt den Betrag der Geschwindigkeit auf `speed` und behält die Richtung bei.
// Zu flache Bahnen werden angehoben: Sonst pendelt das Teilchen fast waagerecht
// zwischen den Seitenwänden und der Ballwechsel kommt nicht voran.
export function normalize(vx, vy, speed) {
  const mag = Math.hypot(vx, vy) || 1;
  let nx = (vx / mag) * speed;
  let ny = (vy / mag) * speed;
  const minVy = speed * MIN_VERTICAL;
  if (Math.abs(ny) < minVy) {
    ny = (ny < 0 ? -1 : 1) * minVy;
    nx = (nx < 0 ? -1 : 1) * Math.sqrt(speed ** 2 - ny ** 2);
  }
  return { vx: nx, vy: ny };
}

// Abprall an einem Schläger.
// - Der Winkel hängt vom Auftreffpunkt ab: Mitte senkrecht, Rand MAX_BOUNCE.
// - Ein bewegter Schläger gibt einen Teil seiner Geschwindigkeit mit (Impulsübertrag).
// - direction: -1 = Teilchen fliegt danach nach oben (unterer Schläger), +1 = nach unten.
// Der Betrag der Geschwindigkeit ist danach wieder genau `speed`.
export function paddleBounce({ ballCenterX, paddleCenterX, paddleHalfWidth, paddleV, speed, direction }) {
  const offset = Math.max(-1, Math.min(1, (ballCenterX - paddleCenterX) / paddleHalfWidth));
  const angle = offset * MAX_BOUNCE;
  const vx = speed * Math.sin(angle) + paddleV * MOMENTUM;
  const vy = direction * speed * Math.cos(angle);
  return normalize(vx, vy, speed);
}

// Elastischer Stoß an den Seitenwänden: x liegt danach in [min, max],
// vx zeigt von der getroffenen Wand weg, der Betrag bleibt gleich.
export function reflectWalls(x, vx, min, max) {
  if (x < min) return { x: min, vx: Math.abs(vx), hit: true };
  if (x > max) return { x: max, vx: -Math.abs(vx), hit: true };
  return { x, vx, hit: false };
}
