// Tests für physics.js. Ausführen im Projektordner mit: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalize, paddleBounce, reflectWalls, recordSample, delayedValue, opponentStep,
  MAX_BOUNCE, MIN_VERTICAL,
} from './physics.js';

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

// --- Gegner ------------------------------------------------------------------

// Verlauf mit einer Beobachtung alle 0,1 s; der Wert ist das Zehnfache der Zeit.
const historyUntil = (end, keep = 1) => {
  const history = [];
  for (let i = 0; i <= Math.round(end * 10); i++) recordSample(history, i / 10, i, keep);
  return history;
};

test('delayedValue: ohne Beobachtungen gibt es nichts zu sehen', () => {
  assert.equal(delayedValue([], 1, 0.3), null);
});

test('delayedValue: vor Ablauf der Reaktionszeit sieht der Gegner noch nichts', () => {
  assert.equal(delayedValue(historyUntil(0.2), 0.2, 0.3), null);
});

test('delayedValue: liefert den Stand von vor der Reaktionszeit, nicht den aktuellen', () => {
  const history = historyUntil(1);
  assert.equal(delayedValue(history, 1, 0.3), 7);
  assert.equal(delayedValue(history, 1, 0), 10);
});

test('delayedValue: zwischen zwei Beobachtungen gilt die ältere', () => {
  assert.equal(delayedValue(historyUntil(1), 1, 0.25), 7);
});

test('recordSample: verwirft Altes, behält aber genug für die Reaktionszeit', () => {
  const history = historyUntil(10, 0.3);
  assert.ok(history.length <= 5, `Verlauf zu lang: ${history.length}`);
  assert.equal(delayedValue(history, 10, 0.3), 97);
});

test('opponentStep: fährt höchstens maxSpeed * dt auf das Ziel zu', () => {
  const step = { maxSpeed: 90, dt: 0.1, min: 0, max: 204 };
  near(opponentStep({ x: 100, targetX: 200, ...step }), 109);
  near(opponentStep({ x: 100, targetX: 0, ...step }), 91);
});

test('opponentStep: schießt nicht über das Ziel hinaus', () => {
  near(opponentStep({ x: 100, targetX: 103, maxSpeed: 90, dt: 0.1, min: 0, max: 204 }), 103);
  near(opponentStep({ x: 100, targetX: 100, maxSpeed: 90, dt: 0.1, min: 0, max: 204 }), 100);
});

test('opponentStep: bleibt innerhalb des Felds', () => {
  near(opponentStep({ x: 200, targetX: 300, maxSpeed: 90, dt: 0.1, min: 0, max: 204 }), 204);
  near(opponentStep({ x: 3, targetX: -50, maxSpeed: 90, dt: 0.1, min: 0, max: 204 }), 0);
});
