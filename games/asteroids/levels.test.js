// Tests für die Level-Daten von Trümmerfeld. Ausführen im Projektordner mit: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { levelParams, extraShips } from './levels.js';

test('levelParams: Werte der Spezifikation für Level 1 bis 5', () => {
  assert.deepEqual(levelParams(1), { rocks: 3, speedMin: 20, speedMax: 35 });
  assert.deepEqual(levelParams(3), { rocks: 5, speedMin: 30, speedMax: 45 });
  assert.deepEqual(levelParams(5), { rocks: 7, speedMin: 40, speedMax: 55 });
});

test('levelParams: ab Level 6 bleiben 7 Brocken, das Tempo steigt um 5 px/s je Level', () => {
  assert.deepEqual(levelParams(6), { rocks: 7, speedMin: 45, speedMax: 60 });
  assert.deepEqual(levelParams(8), { rocks: 7, speedMin: 55, speedMax: 70 });
});

test('extraShips: ein Zusatzschiff für jede überschrittene 2000er-Schwelle', () => {
  assert.equal(extraShips(0, 1980), 0);
  assert.equal(extraShips(1980, 2000), 1);
  assert.equal(extraShips(1980, 2080), 1);
  assert.equal(extraShips(2080, 3900), 0);
  assert.equal(extraShips(3900, 4000), 1);
});
