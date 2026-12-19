// Reine Rechenlogik für Trümmerfeld: keine Zugriffe auf Canvas, DOM oder Zeit.
// Koordinaten: x nach rechts, y nach unten.
// Winkel: 0 = Nase nach oben, positiv = im Uhrzeigersinn gedreht.

export const TURN_RATE = (240 * Math.PI) / 180; // rad/s
export const THRUST = 120; // px/s² in Blickrichtung
export const MAX_SPEED = 220; // px/s

// Einheitsvektor in Blickrichtung.
export function heading(angle) {
  return { x: Math.sin(angle), y: -Math.cos(angle) };
}

// Bildschirmumlauf einer Koordinate: Ergebnis liegt in [min, max).
// Das Feld ist dadurch ein Torus: links hinaus heißt rechts herein, oben hinaus unten herein.
export function wrap(value, min, max) {
  const size = max - min;
  return min + ((((value - min) % size) + size) % size);
}

// Umlauf eines Objekts mit x und y. field: { x0, y0, x1, y1 }.
export function wrapInto(obj, field) {
  return { ...obj, x: wrap(obj.x, field.x0, field.x1), y: wrap(obj.y, field.y0, field.y1) };
}

// Ein Zeitschritt des Schiffs. turn: -1, 0 oder 1.
// Drehen ändert nur die Blickrichtung. Ohne Schub bleibt die Geschwindigkeit unverändert:
// Es gibt keine Reibung (Trägheit). Schub beschleunigt in Blickrichtung bis MAX_SPEED.
export function stepShip(ship, { turn, thrusting, dt }) {
  const angle = ship.angle + turn * TURN_RATE * dt;
  let { vx, vy } = ship;
  if (thrusting) {
    const dir = heading(angle);
    vx += dir.x * THRUST * dt;
    vy += dir.y * THRUST * dt;
    const speed = Math.hypot(vx, vy);
    if (speed > MAX_SPEED) {
      vx *= MAX_SPEED / speed;
      vy *= MAX_SPEED / speed;
    }
  }
  return { ...ship, angle, vx, vy, x: ship.x + vx * dt, y: ship.y + vy * dt };
}

// --- Schüsse -----------------------------------------------------------------
export const SHOT_SPEED = 200; // px/s, zusätzlich zur Geschwindigkeit des Schiffs
export const RECOIL = 4; // px/s, die das Schiff pro Schuss entgegen der Schussrichtung erhält
export const MAX_SHOTS = 4; // gleichzeitig im Feld
export const SHOT_LIFE = 1.2; // s
export const FIRE_INTERVAL = 0.25; // s zwischen zwei Schüssen bei gehaltener Taste (4 pro Sekunde)
export const NOSE = 7; // Abstand der Schiffsnase vom Mittelpunkt

// Darf geschossen werden? shots: Schüsse im Feld, cooldown: Restzeit bis zum nächsten Schuss.
export function canFire(shots, cooldown) {
  return cooldown <= 0 && shots.length < MAX_SHOTS;
}

// Feuert einen Schuss ab. Liefert den Schuss und das Schiff nach dem Rückstoß.
// Der Schuss startet an der Nase und erbt die Geschwindigkeit des Schiffs (vor dem Rückstoß).
// Der Rückstoß ist Impulserhaltung im Kleinen: Der Schuss fliegt nach vorn, das Schiff
// bekommt einen kleinen Stoß nach hinten.
export function fireShot(ship) {
  const dir = heading(ship.angle);
  const shot = {
    x: ship.x + dir.x * NOSE,
    y: ship.y + dir.y * NOSE,
    vx: ship.vx + dir.x * SHOT_SPEED,
    vy: ship.vy + dir.y * SHOT_SPEED,
    life: SHOT_LIFE,
  };
  return { shot, ship: { ...ship, vx: ship.vx - dir.x * RECOIL, vy: ship.vy - dir.y * RECOIL } };
}

// Ein Zeitschritt für alle Schüsse: bewegen, altern, abgelaufene entfernen.
// Der Umlauf am Rand kommt vom Aufrufer (wrapInto), weil er das Feld kennt.
export function stepShots(shots, dt) {
  return shots
    .map((s) => ({ ...s, x: s.x + s.vx * dt, y: s.y + s.vy * dt, life: s.life - dt }))
    .filter((s) => s.life > 0);
}
