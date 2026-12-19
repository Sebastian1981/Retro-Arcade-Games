// Tests für physics.js. Ausführen im Projektordner mit: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stepShip, burnFuel, wrapX, SCALE, THRUST, FUEL_RATE } from './physics.js';

const near = (actual, expected, eps = 1e-9) =>
  assert.ok(Math.abs(actual - expected) < eps, `${actual} sollte ${expected} sein`);

const DT = 1 / 120;
const MOON = 1.62 * SCALE;
const rest = (overrides = {}) => ({ x: 100, y: 50, vx: 0, vy: 0, angle: 0, ...overrides });

// Lässt die Fähre `seconds` lang mit gleichbleibenden Bedingungen fliegen.
function fly(ship, seconds, conditions) {
  let s = ship;
  for (let i = 0; i < Math.round(seconds / DT); i++) s = stepShip(s, { dt: DT, thrusting: false, ...conditions });
  return s;
}

test('stepShip: freier Fall, v = g·t und s ≈ g·t²/2', () => {
  const s = fly(rest(), 2, { gravity: MOON });
  near(s.vy, MOON * 2, 1e-6);
  near(s.y - 50, 0.5 * MOON * 4, 0.5); // kleiner Fehler des Verfahrens
  near(s.vx, 0);
});

test('stepShip: ohne Kräfte bleibt die Geschwindigkeit erhalten (Trägheit)', () => {
  const s = fly(rest({ vx: 25, vy: -10 }), 1, { gravity: 0 });
  near(s.vx, 25);
  near(s.vy, -10);
  near(s.x, 125, 1e-6);
});

test('stepShip: Schub nach oben bremst den Fall', () => {
  const s = fly(rest(), 1, { gravity: MOON, thrusting: true });
  near(s.vy, MOON - THRUST, 1e-6);
  assert.ok(s.vy < 0, 'steigt');
});

test('stepShip: Schub wirkt entlang der Achse', () => {
  const right = fly(rest({ angle: Math.PI / 2 }), 1, { gravity: 0, thrusting: true });
  near(right.vx, THRUST, 1e-6);
  near(right.vy, 0, 1e-6);
  const left = fly(rest({ angle: -Math.PI / 2 }), 1, { gravity: 0, thrusting: true });
  near(left.vx, -THRUST, 1e-6);
});

test('stepShip: mit Luftwiderstand stellt sich die Endgeschwindigkeit g/k ein', () => {
  const k = 0.6;
  const s = fly(rest(), 30, { gravity: MOON, drag: k });
  near(s.vy, MOON / k, 0.01);
});

test('stepShip: Luftwiderstand bremst auch die Seitenbewegung', () => {
  const s = fly(rest({ vx: 25 }), 5, { gravity: 0, drag: 0.6 });
  assert.ok(s.vx > 0 && s.vx < 2, `vx = ${s.vx}`);
});

test('stepShip: Seitenwind beschleunigt zur Seite', () => {
  const s = fly(rest(), 2, { gravity: 0, wind: 6 });
  near(s.vx, 12, 1e-6);
});

test('burnFuel: Schub verbraucht FUEL_RATE pro Sekunde', () => {
  near(burnFuel(300, true, 1), 300 - FUEL_RATE);
  near(burnFuel(300, false, 1), 300);
});

test('burnFuel: fällt nie unter 0', () => {
  assert.equal(burnFuel(0.1, true, 1), 0);
  assert.equal(burnFuel(0, true, 1), 0);
});

test('wrapX: Umlauf an beiden Rändern', () => {
  near(wrapX(245, 240), 5);
  near(wrapX(-5, 240), 235);
  near(wrapX(120, 240), 120);
});
