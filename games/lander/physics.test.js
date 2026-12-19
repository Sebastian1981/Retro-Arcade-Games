// Tests für physics.js. Ausführen im Projektordner mit: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  stepShip, burnFuel, wrapX, terrainHeightAt, padOf, toWorld, normalizeAngle, judgeLanding,
  SCALE, THRUST, FUEL_RATE, LIMITS,
} from './physics.js';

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

// --- Gelände und Landung -----------------------------------------------------

// Testgelände: Hang, dann Plattform von x = 96 bis 144 auf Höhe 26, dann Hang.
const POINTS = [[0, 30], [40, 36], [72, 30], [96, 26], [144, 26], [176, 34], [240, 30]];
const PAD = 3;
const FIELD_W = 240;
const FIELD_H = 320;
const PAD_Y = FIELD_H - 26; // Bildschirm-y der Plattform
// Fähre, deren Füße (8 px unter der Mitte) genau auf der Plattform stehen.
const onPad = (overrides = {}) => ({ x: 120, y: PAD_Y - 8, vx: 0, vy: 10, angle: 0, ...overrides });
const judge = (ship) => judgeLanding(ship, POINTS, PAD, FIELD_W, FIELD_H);

test('terrainHeightAt: an den Punkten und linear dazwischen', () => {
  near(terrainHeightAt(POINTS, 0), 30);
  near(terrainHeightAt(POINTS, 40), 36);
  near(terrainHeightAt(POINTS, 20), 33);
  near(terrainHeightAt(POINTS, 120), 26);
  near(terrainHeightAt(POINTS, 240), 30);
});

test('padOf: liefert Lage und Höhe der Plattform', () => {
  assert.deepEqual(padOf(POINTS, PAD), { from: 96, to: 144, h: 26 });
});

test('toWorld: Drehung um 90° im Uhrzeigersinn legt die Nase nach rechts', () => {
  const nose = toWorld({ x: 100, y: 100, angle: Math.PI / 2 }, { x: 0, y: -6 });
  near(nose.x, 106);
  near(nose.y, 100);
});

test('normalizeAngle: bringt Winkel nach (-π, π]', () => {
  near(normalizeAngle(2 * Math.PI + 0.1), 0.1);
  near(normalizeAngle(-2 * Math.PI - 0.1), -0.1);
  near(normalizeAngle(Math.PI + 0.1), -Math.PI + 0.1);
});

test('judgeLanding: über dem Gelände fliegt die Fähre', () => {
  assert.equal(judge(onPad({ y: 100 })), 'flying');
});

test('judgeLanding: sanft und aufrecht auf der Plattform ist geglückt', () => {
  assert.equal(judge(onPad()), 'landed');
  assert.equal(judge(onPad({ vy: LIMITS.sink, vx: LIMITS.side, angle: LIMITS.tilt })), 'landed');
});

test('judgeLanding: zu schnell gesunken ist ein Absturz', () => {
  assert.equal(judge(onPad({ vy: LIMITS.sink + 1 })), 'crashed');
});

test('judgeLanding: zu schnell zur Seite ist ein Absturz', () => {
  assert.equal(judge(onPad({ vx: LIMITS.side + 1 })), 'crashed');
  assert.equal(judge(onPad({ vx: -LIMITS.side - 1 })), 'crashed');
});

test('judgeLanding: zu schräg ist ein Absturz', () => {
  // Um 15° geneigt setzt zuerst ein Fuß auf; die Mitte liegt dann etwas höher.
  assert.equal(judge(onPad({ angle: (15 * Math.PI) / 180, y: PAD_Y - 6 })), 'crashed');
});

test('judgeLanding: neben der Plattform ist ein Absturz, auch sanft', () => {
  const y = FIELD_H - terrainHeightAt(POINTS, 30) - 5;
  assert.equal(judge({ x: 30, y, vx: 0, vy: 5, angle: 0 }), 'crashed');
});

test('judgeLanding: ein Fuß neben der Plattform ist ein Absturz', () => {
  assert.equal(judge(onPad({ x: 100 })), 'crashed'); // linker Fuß bei x = 94
});

test('judgeLanding: kopfüber auf der Plattform ist ein Absturz', () => {
  assert.equal(judge(onPad({ angle: Math.PI, y: PAD_Y - 6 })), 'crashed');
});

test('judgeLanding: gilt auch jenseits des Rands (Umlauf)', () => {
  const y = FIELD_H - terrainHeightAt(POINTS, 2) - 4;
  assert.equal(judge({ x: 242, y, vx: 0, vy: 5, angle: 0 }), 'crashed');
});
