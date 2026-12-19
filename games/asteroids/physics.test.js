// Tests für physics.js. Ausführen im Projektordner mit: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { heading, wrap, wrapInto, stepShip, TURN_RATE, THRUST, MAX_SPEED } from './physics.js';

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
