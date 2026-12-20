// Tests für physics.js. Ausführen im Projektordner mit: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalize, paddleBounce, reflectWalls, recordSample, delayedValue, opponentStep, rallySpeed,
  predictImpactX, opponentTarget, aimOffset, MAX_BOUNCE, MIN_VERTICAL,
} from './physics.js';
import { LEVELS, OPPONENTS, levelParams } from './levels.js';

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

// --- Ballwechsel und Levels --------------------------------------------------

test('rallySpeed: jeder Treffer macht das Teilchen 4 % schneller', () => {
  near(rallySpeed(100, 100), 104);
});

test('rallySpeed: höchstens das 1,8-Fache des Grundtempos', () => {
  let speed = 130;
  for (let i = 0; i < 100; i++) speed = rallySpeed(speed, 130);
  near(speed, 234);
});

test('levelParams: die ersten Level kommen aus der Tabelle', () => {
  assert.deepEqual(levelParams(0), LEVELS[0]);
  assert.deepEqual(levelParams(4), LEVELS[4]);
});

test('levelParams: danach steigen Tempo und Gegnertempo um 10 px/s, τ bleibt', () => {
  assert.deepEqual(levelParams(5), { speed: 200, opponentSpeed: 180, reaction: 0.12 });
  assert.deepEqual(levelParams(7), { speed: 220, opponentSpeed: 200, reaction: 0.12 });
});

test('levels: jedes Level ist schwerer als das vorige', () => {
  for (let i = 1; i < LEVELS.length; i++) {
    assert.ok(LEVELS[i].speed > LEVELS[i - 1].speed);
    assert.ok(LEVELS[i].opponentSpeed > LEVELS[i - 1].opponentSpeed);
    assert.ok(LEVELS[i].reaction < LEVELS[i - 1].reaction);
  }
});

// --- Vorhersage des Auftreffpunkts --------------------------------------------
// Feld von x = 0 bis 100, das Teilchen fliegt nach oben (vy < 0) zur Linie y = 0.
const predict = (overrides = {}) => predictImpactX({
  x: 50, y: 100, vx: 0, vy: -100, lineY: 0, min: 0, max: 100, ...overrides,
});

test('predictImpactX: gerader Flug ohne Bande', () => {
  near(predict(), 50);
  near(predict({ vx: 30 }), 80); // 1 s Flugzeit, 30 nach rechts
  near(predict({ vx: -30 }), 20);
});

test('predictImpactX: eine Bande wird gespiegelt', () => {
  // 80 nach rechts in 1 s: nach 50 an der Wand, die restlichen 30 zurück
  near(predict({ vx: 80 }), 70);
  near(predict({ vx: -80 }), 30);
});

test('predictImpactX: mehrere Banden', () => {
  // 230 nach rechts: 50 bis zur rechten Wand, 100 bis zur linken, 80 wieder nach rechts
  near(predict({ vx: 230 }), 80);
});

test('predictImpactX: stimmt mit der schrittweisen Simulation überein', () => {
  let x = 37;
  let y = 100;
  let vx = 173;
  const vy = -61;
  const expected = predictImpactX({ x, y, vx, vy, lineY: 0, min: 0, max: 100 });
  const dt = 1 / 12000;
  while (y > 0) {
    x += vx * dt;
    y += vy * dt;
    const wall = reflectWalls(x, vx, 0, 100);
    x = wall.x;
    vx = wall.vx;
  }
  near(x, expected, 0.1);
});

test('predictImpactX: begrenzte Zahl der Banden denkt die Bahn danach gerade weiter', () => {
  // Ohne Bande gerechnet läge der Punkt bei 50 + 230 = 280, begrenzt auf die Wand.
  near(predict({ vx: 230, maxBounces: 0 }), 100);
  // Mit einer Bande: 50 bis zur rechten Wand, dann 180 nach links, begrenzt auf die linke Wand.
  near(predict({ vx: 230, maxBounces: 1 }), 0);
  // Reicht die erlaubte Zahl aus, ändert die Grenze nichts.
  near(predict({ vx: 80, maxBounces: 1 }), 70);
});

test('predictImpactX: null, wenn das Teilchen die Linie nicht erreicht', () => {
  assert.equal(predict({ vy: 100 }), null); // fliegt weg
  assert.equal(predict({ vy: 0 }), null); // fliegt waagerecht
  assert.equal(predict({ y: -5 }), null); // ist schon vorbei
});

test('predictImpactX: funktioniert auch für eine Linie unterhalb (vy > 0)', () => {
  near(predict({ y: 0, vy: 100, lineY: 100, vx: 80 }), 70);
});

// --- Zielwahl der Gegner -------------------------------------------------------
const target = (overrides = {}) => opponentTarget({
  seen: { x: 50, y: 100, vx: 80, vy: -100, approaching: true },
  predicts: false, maxBounces: Infinity, lineY: 0, min: 0, max: 100, center: 50, ...overrides,
});

test('opponentTarget: ohne Beobachtung oder bei wegfliegendem Teilchen die Mitte', () => {
  near(target({ seen: null }), 50);
  near(target({ seen: { x: 10, y: 100, vx: 0, vy: 100, approaching: false } }), 50);
  near(target({ seen: { x: 10, y: 100, vx: 0, vy: 100, approaching: false }, predicts: true }), 50);
});

test('opponentTarget: ohne Vorhersage die gesehene Position', () => {
  near(target({ seen: { x: 20, y: 100, vx: 80, vy: -100, approaching: true } }), 20);
});

test('opponentTarget: mit Vorhersage der Auftreffpunkt samt Bande', () => {
  near(target({ predicts: true }), 70);
  near(target({ predicts: true, maxBounces: 0 }), 100);
});

test('Gegner: Verfolger und Sprinter fahren nach, nur der Vorausdenker rechnet voraus', () => {
  assert.deepEqual(OPPONENTS.map((o) => o.name), ['Verfolger', 'Sprinter', 'Vorausdenker']);
  assert.deepEqual(OPPONENTS.map((o) => o.predicts), [false, false, true]);
  assert.deepEqual(OPPONENTS.map((o) => o.speedFactor), [1, 1.95, 1]);
});

test('Gegner: nur der Sprinter reagiert schneller, nur der Vorausdenker irrt sich', () => {
  assert.ok(OPPONENTS[1].reactionFactor < 1);
  assert.deepEqual([OPPONENTS[0].reactionFactor, OPPONENTS[2].reactionFactor], [1, 1]);
  assert.deepEqual([OPPONENTS[0].aimError, OPPONENTS[1].aimError], [0, 0]);
  assert.ok(OPPONENTS[2].aimError > 0);
  assert.ok(OPPONENTS[2].correctFrom > 0 && OPPONENTS[2].correctFrom < 1);
});

test('opponentTarget: der Irrtum verschiebt nur das vorausgerechnete Ziel', () => {
  const seen = { x: 50, y: 100, vx: 80, vy: -100, approaching: true, offset: 12 };
  near(target({ seen, predicts: true }), 82); // 70 + 12
  near(target({ seen }), 50); // ohne Vorhersage bleibt es die gesehene Position
  near(target({ seen: { ...seen, offset: 500 }, predicts: true }), 100); // an der Wand begrenzt
  near(target({ seen: { ...seen, offset: -500 }, predicts: true }), 0);
});

test('opponentTarget: ab correctionY schrumpft der Irrtum bis zur Linie auf null', () => {
  // Gerader Flug nach oben bei x = 50, Irrtum 20, Nachjustieren ab y = 40 (Linie bei 0).
  const at = (y) => target({
    seen: { x: 50, y, vx: 0, vy: -100, approaching: true, offset: 20 }, predicts: true, correctionY: 40,
  });
  near(at(100), 70); // noch weit weg: voller Irrtum
  near(at(40), 70); // genau an der Grenze: noch voll
  near(at(20), 60); // halber Weg: halber Irrtum
  near(at(4), 52);
  near(at(0.001), 50, 0.01); // kurz vor der Linie: fast genau
});

test('aimOffset: Anteil der seitlichen Strecke bis zur Linie', () => {
  // 1 s Flugzeit, 80 seitlich: 15 % davon sind 12
  near(aimOffset({ y: 100, vx: 80, vy: -100, lineY: 0, error: 0.15 }), 12);
  near(aimOffset({ y: 100, vx: -80, vy: -100, lineY: 0, error: 0.15 }), 12); // Richtung von vx egal
  near(aimOffset({ y: 100, vx: 80, vy: -100, lineY: 0, error: -0.15 }), -12);
});

test('aimOffset: gerade Bälle und wegfliegende Teilchen haben keinen Irrtum', () => {
  near(aimOffset({ y: 100, vx: 0, vy: -100, lineY: 0, error: 0.15 }), 0);
  near(aimOffset({ y: 100, vx: 80, vy: 100, lineY: 0, error: 0.15 }), 0);
  near(aimOffset({ y: 100, vx: 80, vy: 0, lineY: 0, error: 0.15 }), 0);
});
