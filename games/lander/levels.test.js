// Tests für die Level-Daten von Sinkflug. Ausführen im Projektordner mit: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, levelFor, landingScore } from './levels.js';
import { padOf, terrainHeightAt, FEET, SCALE, THRUST } from './physics.js';

const FIELD_W = 240;
const FIELD_H = 320;
const HUD_H = 24;
const START = { x: 40, y: 50 };

test('levels: fünf Himmelskörper mit den Plattformbreiten der Spezifikation', () => {
  assert.deepEqual(LEVELS.map((l) => l.name), ['Mond', 'Titan', 'Mars', 'Merkur', 'Venus']);
  const widths = LEVELS.map((l) => { const p = padOf(l.terrain, l.pad); return p.to - p.from; });
  assert.deepEqual(widths, [48, 40, 36, 28, 28]);
});

for (const level of LEVELS) {
  test(`levels: Gelände von ${level.name} ist ein gültiger Linienzug`, () => {
    const t = level.terrain;
    assert.equal(t[0][0], 0, 'beginnt am linken Rand');
    assert.equal(t[t.length - 1][0], FIELD_W, 'endet am rechten Rand');
    assert.equal(t[0][1], t[t.length - 1][1], 'gleiche Höhe an beiden Rändern (Umlauf)');
    for (let i = 1; i < t.length; i++) assert.ok(t[i][0] > t[i - 1][0], 'x steigt');
    for (const [, h] of t) assert.ok(h > 0 && h < FIELD_H - HUD_H - 60, `Höhe ${h} im Feld`);
  });

  test(`levels: Plattform von ${level.name} ist waagerecht und breit genug für die Fähre`, () => {
    const t = level.terrain;
    assert.equal(t[level.pad][1], t[level.pad + 1][1], 'waagerecht');
    const pad = padOf(t, level.pad);
    assert.ok(pad.to - pad.from > FEET[1].x - FEET[0].x + 8, 'Füße passen mit Spielraum');
  });

  test(`levels: Start von ${level.name} liegt frei über dem Gelände`, () => {
    const ground = FIELD_H - terrainHeightAt(level.terrain, START.x);
    assert.ok(ground - START.y > 40, `nur ${ground - START.y} px Abstand`);
  });

  test(`levels: Schub ist auf ${level.name} stärker als die Schwerkraft`, () => {
    assert.ok(THRUST > level.g * SCALE * 1.2);
  });
}

test('levelFor: nach dem letzten Level von vorn mit 20 % weniger Treibstoff', () => {
  assert.equal(levelFor(0).fuel, 300);
  assert.equal(levelFor(5).name, 'Mond');
  assert.equal(levelFor(5).fuel, 240);
  assert.equal(levelFor(10).fuel, 192);
});

test('landingScore: Level, Resttreibstoff und Bonus für sanftes Aufsetzen', () => {
  assert.equal(landingScore(0, 120.7, 25), 100 + 120);
  assert.equal(landingScore(0, 120.7, 10), 100 + 120 + 50);
  assert.equal(landingScore(2, 0, 30), 300);
});
