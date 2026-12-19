// Tests für physics.js. Ausführen im Projektordner mit: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalize, paddleBounce, reflectWalls, MAX_BOUNCE, MIN_VERTICAL } from './physics.js';

const near = (actual, expected, eps = 1e-9) =>
  assert.ok(Math.abs(actual - expected) < eps, `${actual} sollte ${expected} sein`);
const speedOf = (v) => Math.hypot(v.vx, v.vy);

// Ein Schlägertreffer mit sinnvollen Standardwerten; einzelne Werte lassen sich überschreiben.
const bounce = (overrides = {}) => paddleBounce({
  ballCenterX: 100, paddleCenterX: 100, paddleHalfWidth: 18, paddleV: 0, speed: 130, direction: -1,
  ...overrides,
});

test('normalize: setzt den Betrag auf speed und behält die Richtung', () => {
  const v = normalize(3, -4, 100);
  near(v.vx, 60);
  near(v.vy, -80);
});

test('normalize: hebt zu flache Bahnen auf den Mindestanteil an', () => {
  const v = normalize(100, -1, 100);
  near(v.vy, -100 * MIN_VERTICAL);
  assert.ok(v.vx > 0, 'x-Richtung bleibt erhalten');
  near(speedOf(v), 100);
});

test('normalize: lässt steile Bahnen unverändert', () => {
  const v = normalize(0, 50, 100);
  near(v.vx, 0);
  near(v.vy, 100);
});

test('paddleBounce: Treffer in der Mitte geht senkrecht nach oben', () => {
  const v = bounce();
  near(v.vx, 0);
  near(v.vy, -130);
});

test('paddleBounce: Treffer am Rand geht im Maximalwinkel ab', () => {
  const right = bounce({ ballCenterX: 118 });
  near(Math.atan2(right.vx, -right.vy), MAX_BOUNCE);
  const left = bounce({ ballCenterX: 82 });
  near(Math.atan2(left.vx, -left.vy), -MAX_BOUNCE);
});

test('paddleBounce: Treffer jenseits des Rands wird auf den Maximalwinkel begrenzt', () => {
  const v = bounce({ ballCenterX: 140 });
  near(Math.atan2(v.vx, -v.vy), MAX_BOUNCE);
});

test('paddleBounce: bewegter Schläger lenkt das Teilchen in seine Richtung', () => {
  assert.ok(bounce({ paddleV: 200 }).vx > 0);
  assert.ok(bounce({ paddleV: -200 }).vx < 0);
});

test('paddleBounce: der Betrag der Geschwindigkeit bleibt speed', () => {
  for (const ballCenterX of [82, 91, 100, 109, 118]) {
    for (const paddleV of [-400, 0, 400]) {
      near(speedOf(bounce({ ballCenterX, paddleV })), 130);
    }
  }
});

test('paddleBounce: oberer Schläger schickt das Teilchen nach unten', () => {
  assert.ok(bounce({ direction: 1 }).vy > 0);
});

test('reflectWalls: innerhalb des Felds passiert nichts', () => {
  assert.deepEqual(reflectWalls(50, -20, 0, 236), { x: 50, vx: -20, hit: false });
});

test('reflectWalls: linke Wand kehrt vx nach rechts um', () => {
  assert.deepEqual(reflectWalls(-2, -20, 0, 236), { x: 0, vx: 20, hit: true });
});

test('reflectWalls: rechte Wand kehrt vx nach links um', () => {
  assert.deepEqual(reflectWalls(238, 20, 0, 236), { x: 236, vx: -20, hit: true });
});
