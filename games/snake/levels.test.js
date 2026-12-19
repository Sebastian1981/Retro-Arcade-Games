// Tests für die Level-Daten von Kettenreaktion. Ausführen im Projektordner mit: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, levelFor, neutronScore, levelScore } from './levels.js';
import {
  parsePattern, reachableCount, freeCount, startChain, cellKey, COLS, ROWS,
} from './logic.js';

const empty = () => Array.from({ length: ROWS }, () => '.'.repeat(COLS));
const withRow = (y, row) => empty().map((r, i) => (i === y ? row : r));

test('parsePattern: liest Wände und Startfeld', () => {
  const { walls, start } = parsePattern(withRow(3, '..S.#...............'));
  assert.deepEqual(start, { x: 2, y: 3 });
  assert.equal(walls.size, 1);
  assert.ok(walls.has(cellKey(4, 3)));
});

test('parsePattern: meldet falsche Maße, fehlendes Startfeld und fremde Zeichen', () => {
  assert.throws(() => parsePattern(empty().slice(1)), /Zeilen/);
  assert.throws(() => parsePattern(withRow(0, '..S')), /Zeichen/);
  assert.throws(() => parsePattern(empty()), /kein Startfeld/);
  assert.throws(() => parsePattern(withRow(0, 'S.................S.')), /mehr als ein/);
  assert.throws(() => parsePattern(withRow(0, 'S..x................')), /Unbekanntes/);
});

test('reachableCount: eine geschlossene Wand trennt das Feld', () => {
  const rows = withRow(10, '#'.repeat(COLS));
  rows[0] = `S${'.'.repeat(COLS - 1)}`;
  const { walls, start } = parsePattern(rows);
  assert.equal(reachableCount(walls, start), 10 * COLS);
  assert.ok(reachableCount(walls, start) < freeCount(walls));
});

test('levels: fünf Level mit Tempo und Halbwertszeit der Spezifikation', () => {
  assert.deepEqual(LEVELS.map((l) => l.name), ['Leere Kammer', 'Blenden', 'Kreuz', 'Gitter', 'Spirale']);
  assert.deepEqual(LEVELS.map((l) => l.speed), [6, 7, 8, 9, 10]);
  assert.deepEqual(LEVELS.map((l) => l.halfLife), [4, 3.5, 3, 2.5, 2]);
});

test('levels: Level 1 hat keine Wände, die übrigen schon', () => {
  assert.equal(parsePattern(LEVELS[0].pattern).walls.size, 0);
  for (const level of LEVELS.slice(1)) assert.ok(parsePattern(level.pattern).walls.size > 0);
});

for (const level of LEVELS) {
  test(`levels: in „${level.name}“ ist jedes freie Feld vom Start aus erreichbar`, () => {
    const { walls, start } = parsePattern(level.pattern);
    assert.equal(reachableCount(walls, start), freeCount(walls));
  });

  test(`levels: in „${level.name}“ hat die Kette am Start Platz und freie Bahn`, () => {
    const { walls, start } = parsePattern(level.pattern);
    for (const c of startChain(start)) {
      assert.ok(c.x >= 0 && !walls.has(cellKey(c.x, c.y)), 'Glieder liegen frei im Raster');
    }
    // Mindestens 5 freie Felder voraus: Zeit zum Reagieren nach dem Start.
    for (let i = 1; i <= 5; i++) {
      assert.ok(start.x + i < COLS && !walls.has(cellKey(start.x + i, start.y)), `Feld ${i} voraus frei`);
    }
  });
}

test('levelFor: nach Level 5 dieselben Muster mit weiter steigendem Tempo', () => {
  assert.equal(levelFor(1).speed, 6);
  assert.equal(levelFor(5).speed, 10);
  assert.equal(levelFor(6).name, 'Leere Kammer');
  assert.equal(levelFor(6).speed, 11);
  assert.equal(levelFor(10).speed, 15);
  assert.equal(levelFor(6).halfLife, 4);
});

test('Wertung: 10 × Level plus Bonus pro Neutron, 100 × Level pro Level', () => {
  assert.equal(neutronScore(1, 40), 50);
  assert.equal(neutronScore(3, 7), 37);
  assert.equal(levelScore(4), 400);
});
