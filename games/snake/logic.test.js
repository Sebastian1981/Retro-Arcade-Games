// Tests für logic.js. Ausführen im Projektordner mit: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  stepChain, queueTurn, startChain, freeCell, decayBonus, cellKey,
  DIRS, COLS, ROWS, MAX_QUEUE, BONUS_START,
} from './logic.js';

const { up, down, left, right } = DIRS;
const NO_WALLS = new Set();
const state = (overrides = {}) => ({
  chain: startChain({ x: 5, y: 10 }),
  dir: right,
  queue: [],
  walls: NO_WALLS,
  neutron: null,
  ...overrides,
});

// --- Schritt -----------------------------------------------------------------

test('startChain: Kopf auf dem Startfeld, drei Glieder, Rest links davon', () => {
  assert.deepEqual(startChain({ x: 5, y: 10 }), [{ x: 5, y: 10 }, { x: 4, y: 10 }, { x: 3, y: 10 }]);
});

test('stepChain: rückt ein Feld vor und behält die Länge', () => {
  const r = stepChain(state());
  assert.equal(r.status, 'moved');
  assert.deepEqual(r.chain, [{ x: 6, y: 10 }, { x: 5, y: 10 }, { x: 4, y: 10 }]);
});

test('stepChain: ein Neutron verlängert die Kette um ein Glied', () => {
  const r = stepChain(state({ neutron: { x: 6, y: 10 } }));
  assert.equal(r.status, 'ate');
  assert.equal(r.chain.length, 4);
  assert.deepEqual(r.chain[0], { x: 6, y: 10 });
  assert.deepEqual(r.chain[3], { x: 3, y: 10 }); // das Ende bleibt stehen
});

test('stepChain: eine Wand beendet das Spiel', () => {
  const r = stepChain(state({ walls: new Set([cellKey(6, 10)]) }));
  assert.equal(r.status, 'dead');
});

test('stepChain: der Rand des Rasters ist Wand, an allen vier Seiten', () => {
  const at = (x, y, dir) => stepChain(state({ chain: [{ x, y }], dir })).status;
  assert.equal(at(COLS - 1, 5, right), 'dead');
  assert.equal(at(0, 5, left), 'dead');
  assert.equal(at(5, 0, up), 'dead');
  assert.equal(at(5, ROWS - 1, down), 'dead');
  assert.equal(at(COLS - 2, 5, right), 'moved');
});

test('stepChain: die eigene Kette beendet das Spiel', () => {
  // Kopf bei (5,5), die Kette liegt als Haken darum; ein Schritt nach unten trifft sie.
  const chain = [{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 4, y: 6 }, { x: 5, y: 6 }, { x: 6, y: 6 }];
  assert.equal(stepChain(state({ chain, dir: down })).status, 'dead');
});

test('stepChain: das Feld des letzten Glieds ist frei, weil es im selben Schritt wegrückt', () => {
  // Quadrat aus vier Gliedern: Der Kopf folgt dem Ende im Kreis.
  const chain = [{ x: 5, y: 5 }, { x: 6, y: 5 }, { x: 6, y: 6 }, { x: 5, y: 6 }];
  assert.equal(stepChain(state({ chain, dir: down })).status, 'moved');
});

// --- Richtungswechsel --------------------------------------------------------

test('queueTurn: keine Umkehr um 180° und keine Wiederholung der Richtung', () => {
  assert.deepEqual(queueTurn([], right, left), []);
  assert.deepEqual(queueTurn([], right, right), []);
  assert.deepEqual(queueTurn([], right, up), [up]);
});

test('queueTurn: zwei Wechsel werden vorgemerkt, der dritte verfällt', () => {
  let q = queueTurn([], right, up);
  q = queueTurn(q, right, left);
  assert.deepEqual(q, [up, left]);
  assert.equal(queueTurn(q, right, down).length, MAX_QUEUE);
});

test('queueTurn: geprüft wird gegen die zuletzt vorgemerkte Richtung', () => {
  // Läuft nach rechts, vorgemerkt ist „hoch“: „links“ ist jetzt erlaubt, „runter“ wäre eine Umkehr.
  assert.deepEqual(queueTurn([up], right, left), [up, left]);
  assert.deepEqual(queueTurn([up], right, down), [up]);
});

test('stepChain: zwei vorgemerkte Wechsel werden in zwei aufeinanderfolgenden Schritten ausgeführt', () => {
  let s = state({ queue: queueTurn(queueTurn([], right, up), right, left) });
  s = { ...s, ...stepChain(s) };
  assert.deepEqual(s.chain[0], { x: 5, y: 9 }); // hoch
  assert.deepEqual(s.dir, up);
  s = { ...s, ...stepChain(s) };
  assert.deepEqual(s.chain[0], { x: 4, y: 9 }); // links
  assert.deepEqual(s.dir, left);
  assert.deepEqual(s.queue, []);
});

// --- Neutron -----------------------------------------------------------------

test('freeCell: nie auf einer Wand oder der Kette', () => {
  const chain = startChain({ x: 5, y: 10 });
  const walls = new Set([cellKey(0, 0), cellKey(7, 7), cellKey(19, 23)]);
  const taken = new Set([...walls, ...chain.map((c) => cellKey(c.x, c.y))]);
  for (let i = 0; i < 1000; i++) {
    const cell = freeCell(chain, walls, () => i / 1000);
    assert.ok(!taken.has(cellKey(cell.x, cell.y)));
    assert.ok(cell.x >= 0 && cell.x < COLS && cell.y >= 0 && cell.y < ROWS);
  }
});

test('freeCell: feste Zufallswerte wählen das erste und das letzte freie Feld', () => {
  const chain = [{ x: 0, y: 0 }];
  assert.deepEqual(freeCell(chain, NO_WALLS, () => 0), { x: 1, y: 0 });
  assert.deepEqual(freeCell(chain, NO_WALLS, () => 0.999999), { x: COLS - 1, y: ROWS - 1 });
});

test('freeCell: ist nichts frei, kommt null zurück', () => {
  const walls = new Set();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) walls.add(cellKey(x, y));
  assert.equal(freeCell([], walls, () => 0.5), null);
});

// --- Zerfall -----------------------------------------------------------------

test('decayBonus: frisch 40, nach einer Halbwertszeit halbiert, nach zwei geviertelt', () => {
  assert.equal(decayBonus(0, 4), BONUS_START);
  assert.equal(decayBonus(4, 4), 20);
  assert.equal(decayBonus(8, 4), 10);
  assert.equal(decayBonus(2, 2), 20); // andere Halbwertszeit, gleiche Regel
});

test('decayBonus: abgerundet auf ganze Punkte und nie negativ', () => {
  assert.equal(decayBonus(1, 4), 33); // 40 · 2^(−0,25) = 33,6…
  assert.equal(decayBonus(12, 4), 5);
  assert.equal(decayBonus(100, 4), 0);
  assert.equal(decayBonus(-1, 4), BONUS_START);
});

test('decayBonus: fällt monoton', () => {
  let last = Infinity;
  for (let t = 0; t <= 20; t += 0.1) {
    const b = decayBonus(t, 3);
    assert.ok(b <= last);
    last = b;
  }
});
