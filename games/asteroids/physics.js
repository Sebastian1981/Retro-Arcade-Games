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

// --- Brocken -----------------------------------------------------------------
// Drei Größen, Index 0 = groß. Massen im Verhältnis 4 : 2 : 1.
export const ROCK_SIZES = [
  { radius: 16, mass: 4, points: 20 },
  { radius: 9, mass: 2, points: 50 },
  { radius: 5, mass: 1, points: 100 },
];
export const SPLIT_KICK = { min: 15, max: 30 }; // px/s, Zusatzgeschwindigkeit der Bruchstücke
export const SPAWN_DISTANCE = 60; // px, Mindestabstand neuer Brocken zum Schiff

// Erzeugt einen Brocken. rng liefert Zufallszahlen in [0, 1) wie Math.random.
// Die Form ist ein unregelmäßiger Linienzug aus 8 bis 10 Eckpunkten um den Mittelpunkt.
export function makeRock(size, x, y, vx, vy, rng) {
  const { radius, mass } = ROCK_SIZES[size];
  const count = 8 + Math.floor(rng() * 3);
  const shape = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * 2 * Math.PI;
    const r = radius * (0.7 + rng() * 0.4);
    shape.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return { size, radius, mass, x, y, vx, vy, shape, angle: 0, spin: (rng() - 0.5) * 2 };
}

// Kürzester Abstand zweier Koordinaten auf einem Ring der Länge size (mit Vorzeichen).
export function ringDelta(a, b, size) {
  let d = (b - a) % size;
  if (d > size / 2) d -= size;
  if (d < -size / 2) d += size;
  return d;
}

// Abstand zweier Punkte im Feld mit Umlauf (Torus).
export function torusDistance(a, b, field) {
  return Math.hypot(
    ringDelta(a.x, b.x, field.x1 - field.x0),
    ringDelta(a.y, b.y, field.y1 - field.y0),
  );
}

// Kreis-Kollision: Abstand der Mittelpunkte gegen die Summe der Radien.
// Mit field zählt auch die Berührung über den Rand hinweg.
export function circlesHit(a, radiusA, b, radiusB, field) {
  const distance = field ? torusDistance(a, b, field) : Math.hypot(b.x - a.x, b.y - a.y);
  return distance < radiusA + radiusB;
}

// Teilt einen getroffenen Brocken. shotDir: Flugrichtung des Schusses (beliebige Länge).
// Ein kleiner Brocken verschwindet (leere Liste). Sonst entstehen zwei Bruchstücke der
// nächstkleineren Größe mit je halber Masse. Beide behalten die Geschwindigkeit v des
// Mutterbrockens und erhalten +k und −k quer zur Schussrichtung.
// Impuls: (m/2)(v + k) + (m/2)(v − k) = m·v. Der Gesamtimpuls bleibt erhalten.
export function splitRock(rock, shotDir, rng) {
  if (rock.size >= ROCK_SIZES.length - 1) return [];
  const len = Math.hypot(shotDir.x, shotDir.y) || 1;
  const across = { x: -shotDir.y / len, y: shotDir.x / len }; // senkrecht zur Schussrichtung
  const kick = SPLIT_KICK.min + rng() * (SPLIT_KICK.max - SPLIT_KICK.min);
  const size = rock.size + 1;
  const offset = ROCK_SIZES[size].radius * 0.6;
  return [1, -1].map((sign) => makeRock(
    size,
    rock.x + across.x * offset * sign,
    rock.y + across.y * offset * sign,
    rock.vx + across.x * kick * sign,
    rock.vy + across.y * kick * sign,
    rng,
  ));
}

// Gesamtimpuls Σ m·v einer Liste von Brocken.
export function totalMomentum(rocks) {
  let x = 0;
  let y = 0;
  for (const r of rocks) {
    x += r.mass * r.vx;
    y += r.mass * r.vy;
  }
  return { x, y, magnitude: Math.hypot(x, y) };
}

// Ein Zeitschritt für einen Brocken: geradlinig weiter, dabei drehen.
export function stepRock(rock, dt) {
  return { ...rock, x: rock.x + rock.vx * dt, y: rock.y + rock.vy * dt, angle: rock.angle + rock.spin * dt };
}

// Erzeugt einen großen Brocken am Rand des Felds, mindestens SPAWN_DISTANCE vom Schiff entfernt,
// mit zufälliger Richtung und einem Tempo zwischen speedMin und speedMax.
export function spawnRock(ship, field, speedMin, speedMax, rng) {
  const width = field.x1 - field.x0;
  const height = field.y1 - field.y0;
  let pos;
  for (let tries = 0; tries < 30; tries++) {
    const t = rng();
    pos = rng() < 0.5
      ? { x: field.x0 + t * width, y: field.y0 } // oberer Rand (gleich dem unteren, wegen Umlauf)
      : { x: field.x0, y: field.y0 + t * height }; // linker Rand (gleich dem rechten)
    if (torusDistance(pos, ship, field) >= SPAWN_DISTANCE) break;
  }
  const direction = rng() * 2 * Math.PI;
  const speed = speedMin + rng() * (speedMax - speedMin);
  return makeRock(0, pos.x, pos.y, Math.cos(direction) * speed, Math.sin(direction) * speed, rng);
}
