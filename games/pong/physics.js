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

// --- Gegner mit Reaktionszeit (Totzeit) --------------------------------------
// Der Gegner sieht das Teilchen nicht dort, wo es ist, sondern dort, wo es vor
// der Zeit `delay` war. Dazu merken wir uns einen Verlauf von Beobachtungen
// { t, value } in zeitlicher Reihenfolge und lesen daraus den alten Stand.

// Hängt eine Beobachtung an und verwirft, was älter als `keep` Sekunden ist.
// Die jüngste Beobachtung vor dieser Grenze bleibt erhalten, damit delayedValue
// für delay <= keep immer einen Wert findet.
export function recordSample(history, t, value, keep) {
  history.push({ t, value });
  while (history.length > 1 && history[1].t <= t - keep) history.shift();
  return history;
}

// Liefert die jüngste Beobachtung, die mindestens `delay` Sekunden alt ist.
// null, wenn es noch keine so alte gibt: Der Gegner hat dann noch nichts gesehen.
export function delayedValue(history, t, delay) {
  let found = null;
  for (const sample of history) {
    if (sample.t > t - delay) break;
    found = sample.value;
  }
  return found;
}

// Ein Zeitschritt der Gegnerbewegung: fährt von x auf targetX zu, höchstens
// maxSpeed * dt weit und ohne über das Ziel hinauszuschießen. Ergebnis liegt in [min, max].
export function opponentStep({ x, targetX, maxSpeed, dt, min, max }) {
  const maxMove = maxSpeed * dt;
  const move = Math.max(-maxMove, Math.min(maxMove, targetX - x));
  return Math.max(min, Math.min(max, x + move));
}

// --- Ballwechsel -------------------------------------------------------------
export const RALLY_GAIN = 1.04; // Tempozuwachs pro Schlägertreffer
export const RALLY_MAX = 1.8; // Obergrenze als Vielfaches des Grundtempos

// Tempo nach einem Schlägertreffer: 4 % schneller, höchstens das 1,8-Fache des Grundtempos.
export function rallySpeed(speed, baseSpeed) {
  return Math.min(speed * RALLY_GAIN, baseSpeed * RALLY_MAX);
}

// --- Vorhersage des Auftreffpunkts --------------------------------------------
// Wo kreuzt das Teilchen die waagerechte Linie lineY? Gerade Flugbahn ab (x, y) mit
// Geschwindigkeit (vx, vy); an den Seitenwänden min und max wird sie gespiegelt.
// maxBounces begrenzt, wie viele Banden eingerechnet werden: Danach wird die Bahn
// gerade weitergedacht und das Ergebnis auf [min, max] begrenzt.
// Liefert null, wenn das Teilchen die Linie nicht erreicht (fliegt weg oder waagerecht).
export function predictImpactX({ x, y, vx, vy, lineY, min, max, maxBounces = Infinity }) {
  let remaining = (lineY - y) / vy; // Flugzeit bis zur Linie
  if (!(remaining > 0) || !Number.isFinite(remaining)) return null;
  let px = Math.max(min, Math.min(max, x));
  let pvx = vx;
  for (let bounces = 0; pvx !== 0 && bounces < maxBounces; bounces += 1) {
    const wall = pvx > 0 ? max : min;
    const timeToWall = (wall - px) / pvx;
    if (timeToWall >= remaining) break; // die Linie kommt vor der nächsten Wand
    px = wall;
    pvx = -pvx;
    remaining -= timeToWall;
  }
  return Math.max(min, Math.min(max, px + pvx * remaining));
}

// Ziel (x-Wert der Schlägermitte), auf das ein Gegner zufährt.
// seen: was er vor der Reaktionszeit beobachtet hat, { x, y, vx, vy, approaching, offset }, oder null.
// Fliegt das Teilchen nach diesem Stand nicht auf ihn zu, ist das Ziel die Mitte (center).
// Sonst die gesehene Position oder, wenn der Gegner vorausrechnet, der Auftreffpunkt auf lineY,
// verschoben um seinen Irrtum bei diesem Schlag (seen.offset) und begrenzt auf [min, max].
// correctionY: Hat das gesehene Teilchen diese Höhe passiert, schrumpft der Irrtum gleichmäßig,
// bis er an der Linie null ist (Nachjustieren). Fehlt der Wert, bleibt der Irrtum bis zum Schluss.
export function opponentTarget({ seen, predicts, maxBounces, lineY, min, max, center, correctionY = lineY }) {
  if (!seen || !seen.approaching) return center;
  if (!predicts) return seen.x;
  const impact = predictImpactX({ ...seen, lineY, min, max, maxBounces });
  if (impact === null) return seen.x;
  // Anteil des Wegs von correctionY bis zur Linie, der noch vor dem Teilchen liegt: 1 davor, 0 an der Linie.
  const span = correctionY - lineY;
  const left = span === 0 ? 1 : Math.max(0, Math.min(1, (seen.y - lineY) / span));
  return Math.max(min, Math.min(max, impact + (seen.offset || 0) * left));
}

// Irrtum der Vorhersage für einen Schlag, in Pixeln. Er ist ein Anteil (error, mit Vorzeichen)
// der Strecke, die das Teilchen bis zur Linie lineY seitlich zurücklegt: |vx| mal Flugzeit.
// Gerade Bälle werden also genau gesehen, steile Bälle über die Bande ungenau.
// 0, wenn das Teilchen die Linie nicht erreicht.
export function aimOffset({ y, vx, vy, lineY, error }) {
  const time = (lineY - y) / vy;
  if (!(time > 0) || !Number.isFinite(time)) return 0;
  return error * Math.abs(vx) * time;
}
