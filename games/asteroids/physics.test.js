// Tests für physics.js. Ausführen im Projektordner mit: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  heading, wrap, wrapInto, stepShip, canFire, fireShot, stepShots,
  TURN_RATE, THRUST, MAX_SPEED, SHOT_SPEED, RECOIL, MAX_SHOTS, SHOT_LIFE, NOSE,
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
