// Tests für physics.js. Ausführen im Projektordner mit: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  heading, wrap, wrapInto, stepShip, canFire, fireShot, stepShots,
  makeRock, ringDelta, torusDistance, circlesHit, splitRock, totalMomentum, stepRock, spawnRock,
  TURN_RATE, THRUST, MAX_SPEED, SHOT_SPEED, RECOIL, MAX_SHOTS, SHOT_LIFE, NOSE,
  ROCK_SIZES, SPLIT_KICK, SPAWN_DISTANCE,
} from './physics.js';

const near = (actual, expected, eps = 1e-9) =>
  assert.ok(Math.abs(actual - expected) < eps, `${actual} sollte ${expected} sein`);

const DT = 1 / 120;
const FIELD = { x0: 0, y0: 24, x1: 240, y1: 320 };
const ship = (overrides = {}) => ({ x: 120, y: 170, vx: 0, vy: 0, angle: 0, ...overrides });

function fly(s, seconds, controls) {
  let cur = s;
  for (let i = 0; i < Math.round(seconds / DT); i++) cur = stepShip(cur, { turn: 0, thrusting: false, dt: DT, ...controls });
  return cur;
}

test('heading: 0 zeigt nach oben, 90° nach rechts', () => {
  near(heading(0).x, 0);
  near(heading(0).y, -1);
  near(heading(Math.PI / 2).x, 1);
  near(heading(Math.PI / 2).y, 0);
});

test('wrap: Umlauf an beiden Enden des Bereichs', () => {
  near(wrap(245, 0, 240), 5);
  near(wrap(-5, 0, 240), 235);
  near(wrap(20, 24, 320), 316); // 4 unter der oberen Grenze erscheint 4 über der unteren
  near(wrap(322, 24, 320), 26);
  near(wrap(100, 24, 320), 100);
});

test('wrapInto: Umlauf an allen vier Rändern des Felds', () => {
  assert.deepEqual(wrapInto({ x: -2, y: 100 }, FIELD), { x: 238, y: 100 });
  assert.deepEqual(wrapInto({ x: 241, y: 100 }, FIELD), { x: 1, y: 100 });
  assert.deepEqual(wrapInto({ x: 50, y: 22 }, FIELD), { x: 50, y: 318 });
  assert.deepEqual(wrapInto({ x: 50, y: 321 }, FIELD), { x: 50, y: 25 });
});

test('stepShip: ohne Schub bleibt die Geschwindigkeit erhalten (Trägheit)', () => {
  const s = fly(ship({ vx: 30, vy: -40 }), 3, {});
  near(s.vx, 30);
  near(s.vy, -40);
  near(s.x, 120 + 90, 1e-6);
});

test('stepShip: Drehen ändert die Blickrichtung, nicht die Flugrichtung', () => {
  const s = fly(ship({ vx: 30, vy: 0 }), 0.5, { turn: 1 });
  near(s.angle, TURN_RATE * 0.5, 1e-9);
  near(s.vx, 30);
  near(s.vy, 0);
});

test('stepShip: Schub beschleunigt in Blickrichtung', () => {
  const up = fly(ship(), 1, { thrusting: true });
  near(up.vx, 0, 1e-9);
  near(up.vy, -THRUST, 1e-6);
  const right = fly(ship({ angle: Math.PI / 2 }), 1, { thrusting: true });
  near(right.vx, THRUST, 1e-6);
});

test('stepShip: Gegenschub bremst bis zum Stillstand', () => {
  const moving = ship({ vy: -60 }); // fliegt nach oben
  const s = fly({ ...moving, angle: Math.PI }, 0.5, { thrusting: true }); // Nase nach unten
  near(s.vy, 0, 1e-6);
});

test('stepShip: die Geschwindigkeit übersteigt MAX_SPEED nicht', () => {
  const s = fly(ship(), 10, { thrusting: true });
  near(Math.hypot(s.vx, s.vy), MAX_SPEED, 1e-6);
});

// --- Schüsse -----------------------------------------------------------------

test('fireShot: ruhendes Schiff schießt mit SHOT_SPEED in Blickrichtung, ab der Nase', () => {
  const { shot } = fireShot(ship({ angle: Math.PI / 2 }));
  near(shot.vx, SHOT_SPEED);
  near(shot.vy, 0);
  near(shot.x, 120 + NOSE);
  near(shot.y, 170);
  near(shot.life, SHOT_LIFE);
});

test('fireShot: der Schuss erbt die Geschwindigkeit des Schiffs', () => {
  const { shot } = fireShot(ship({ vx: 30, vy: 50, angle: 0 }));
  near(shot.vx, 30);
  near(shot.vy, 50 - SHOT_SPEED);
});

test('fireShot: Rückstoß von RECOIL entgegen der Schussrichtung', () => {
  const up = fireShot(ship()).ship;
  near(up.vx, 0);
  near(up.vy, RECOIL); // Schuss nach oben, Stoß nach unten
  const right = fireShot(ship({ vx: 10, angle: Math.PI / 2 })).ship;
  near(right.vx, 10 - RECOIL);
});

test('fireShot: vier Schüsse in Folge summieren den Rückstoß', () => {
  let s = ship();
  for (let i = 0; i < 4; i++) s = fireShot(s).ship;
  near(s.vy, 4 * RECOIL);
});

test('canFire: höchstens MAX_SHOTS gleichzeitig und nur nach Ablauf der Wartezeit', () => {
  const shots = (n) => Array.from({ length: n }, () => ({}));
  assert.equal(canFire(shots(0), 0), true);
  assert.equal(canFire(shots(MAX_SHOTS - 1), 0), true);
  assert.equal(canFire(shots(MAX_SHOTS), 0), false);
  assert.equal(canFire(shots(0), 0.1), false);
});

test('stepShots: Schüsse fliegen geradeaus und verschwinden nach SHOT_LIFE', () => {
  let shots = [fireShot(ship()).shot];
  for (let i = 0; i < 60; i++) shots = stepShots(shots, DT);
  assert.equal(shots.length, 1);
  near(shots[0].y, 170 - NOSE - SHOT_SPEED * 0.5, 1e-6);
  for (let i = 0; i < Math.round(SHOT_LIFE / DT); i++) shots = stepShots(shots, DT);
  assert.equal(shots.length, 0);
});

// --- Brocken -----------------------------------------------------------------

// Zufallsfunktion mit festem Startwert, damit die Tests wiederholbar sind (Mulberry32).
function seeded(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('makeRock: Radius und Masse nach Größe, Form aus 8 bis 10 Eckpunkten', () => {
  const rng = seeded(1);
  for (let i = 0; i < 50; i++) {
    const size = i % 3;
    const rock = makeRock(size, 0, 0, 0, 0, rng);
    assert.equal(rock.radius, ROCK_SIZES[size].radius);
    assert.equal(rock.mass, ROCK_SIZES[size].mass);
    assert.ok(rock.shape.length >= 8 && rock.shape.length <= 10);
    for (const [x, y] of rock.shape) {
      const r = Math.hypot(x, y);
      assert.ok(r >= rock.radius * 0.7 - 1e-9 && r <= rock.radius * 1.1 + 1e-9);
    }
  }
});

test('makeRock: Massen im Verhältnis 4 : 2 : 1', () => {
  assert.deepEqual(ROCK_SIZES.map((s) => s.mass), [4, 2, 1]);
  assert.deepEqual(ROCK_SIZES.map((s) => s.radius), [16, 9, 5]);
});

test('ringDelta und torusDistance: der kürzeste Weg führt über den Rand', () => {
  near(ringDelta(10, 230, 240), -20);
  near(ringDelta(230, 10, 240), 20);
  near(torusDistance({ x: 5, y: 30 }, { x: 235, y: 314 }, FIELD), Math.hypot(10, 12));
});

test('circlesHit: Abstand der Mittelpunkte gegen Summe der Radien', () => {
  assert.equal(circlesHit({ x: 0, y: 0 }, 16, { x: 20, y: 0 }, 5), true);
  assert.equal(circlesHit({ x: 0, y: 0 }, 16, { x: 21, y: 0 }, 5), false); // Berührung zählt nicht
  assert.equal(circlesHit({ x: 0, y: 0 }, 16, { x: 30, y: 0 }, 5), false);
});

test('circlesHit: mit Feld auch über den Rand hinweg', () => {
  const a = { x: 3, y: 100 };
  const b = { x: 236, y: 100 };
  assert.equal(circlesHit(a, 5, b, 5), false);
  assert.equal(circlesHit(a, 5, b, 5, FIELD), true);
});

test('splitRock: Kette groß → zwei mittlere → je zwei kleine → weg', () => {
  const rng = seeded(2);
  const big = makeRock(0, 100, 100, 10, -5, rng);
  const mids = splitRock(big, { x: 0, y: -1 }, rng);
  assert.deepEqual(mids.map((r) => r.size), [1, 1]);
  const smalls = mids.flatMap((r) => splitRock(r, { x: 1, y: 0 }, rng));
  assert.deepEqual(smalls.map((r) => r.size), [2, 2, 2, 2]);
  assert.deepEqual(splitRock(smalls[0], { x: 1, y: 0 }, rng), []);
});

test('splitRock: Bruchstücke haben je die halbe Masse', () => {
  const rng = seeded(3);
  const big = makeRock(0, 0, 0, 0, 0, rng);
  for (const piece of splitRock(big, { x: 1, y: 0 }, rng)) assert.equal(piece.mass, big.mass / 2);
});

test('splitRock: Zusatzgeschwindigkeiten quer zum Schuss, entgegengesetzt gleich', () => {
  const rng = seeded(4);
  const big = makeRock(0, 0, 0, 12, 7, rng);
  const [a, b] = splitRock(big, { x: 0, y: -200 }, rng); // Schuss nach oben
  near(a.vy, 7); // quer zu „oben“ heißt: nur vx ändert sich
  near(b.vy, 7);
  near(a.vx - 12, -(b.vx - 12));
  const kick = Math.abs(a.vx - 12);
  assert.ok(kick >= SPLIT_KICK.min && kick <= SPLIT_KICK.max);
});

test('splitRock: Summe der Impulse vor und nach der Teilung gleich', () => {
  const rng = seeded(5);
  for (let i = 0; i < 200; i++) {
    const size = i % 2; // groß und mittel
    const rock = makeRock(size, 0, 0, (rng() - 0.5) * 100, (rng() - 0.5) * 100, rng);
    const before = totalMomentum([rock]);
    const after = totalMomentum(splitRock(rock, { x: rng() - 0.5, y: rng() - 0.5 }, rng));
    near(after.x, before.x, 1e-9);
    near(after.y, before.y, 1e-9);
  }
});

test('splitRock: Gesamtimpuls eines Felds bleibt über eine ganze Teilungskette erhalten', () => {
  const rng = seeded(6);
  let rocks = [0, 1, 2].map(() => makeRock(0, 0, 0, (rng() - 0.5) * 60, (rng() - 0.5) * 60, rng));
  const start = totalMomentum(rocks);
  // Groß und mittel teilen, bis nur noch kleine übrig sind.
  while (rocks.some((r) => r.size < 2)) {
    const i = rocks.findIndex((r) => r.size < 2);
    rocks = [...rocks.slice(0, i), ...rocks.slice(i + 1), ...splitRock(rocks[i], { x: rng() - 0.5, y: 1 }, rng)];
    const now = totalMomentum(rocks);
    near(now.x, start.x, 1e-9);
    near(now.y, start.y, 1e-9);
  }
  assert.equal(rocks.length, 12);
});

test('totalMomentum: Σ m·v', () => {
  const p = totalMomentum([{ mass: 4, vx: 10, vy: 0 }, { mass: 2, vx: -5, vy: 15 }]);
  near(p.x, 30);
  near(p.y, 30);
  near(p.magnitude, Math.hypot(30, 30));
});

test('stepRock: geradlinig und gleichförmig', () => {
  let rock = makeRock(0, 50, 60, 20, -10, seeded(7));
  for (let i = 0; i < 120; i++) rock = stepRock(rock, DT);
  near(rock.x, 70, 1e-6);
  near(rock.y, 50, 1e-6);
});

test('spawnRock: am Rand, weit genug vom Schiff, Tempo im Bereich', () => {
  const rng = seeded(8);
  const center = { x: 120, y: 172 };
  for (let i = 0; i < 200; i++) {
    const rock = spawnRock(center, FIELD, 20, 35, rng);
    assert.equal(rock.size, 0);
    assert.ok(rock.x === FIELD.x0 || rock.y === FIELD.y0, 'liegt auf einem Rand');
    assert.ok(torusDistance(rock, center, FIELD) >= SPAWN_DISTANCE);
    const speed = Math.hypot(rock.vx, rock.vy);
    assert.ok(speed >= 20 - 1e-9 && speed <= 35 + 1e-9);
  }
});
