// Reine Spiellogik für Kettenreaktion: keine Zugriffe auf Canvas, DOM oder Zeit.
// Das Raster hat COLS × ROWS Felder, (0, 0) ist oben links. Der Rand des Rasters ist Wand:
// Ein Schritt aus dem Raster hinaus endet wie ein Schritt in eine Wand.

export const COLS = 20;
export const ROWS = 24;
export const START_LENGTH = 3;
export const MAX_QUEUE = 2; // so viele Richtungswechsel werden vorgemerkt
export const BONUS_START = 40; // Zerfallsbonus eines frischen Neutrons

export const DIRS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

// Schlüssel eines Felds für Mengen (Set), z. B. "3,7".
export const cellKey = (x, y) => `${x},${y}`;

const isOpposite = (a, b) => a.x === -b.x && a.y === -b.y;
const isSame = (a, b) => a.x === b.x && a.y === b.y;

// Merkt einen Richtungswechsel vor und liefert die neue Warteschlange.
// Verglichen wird mit der zuletzt vorgemerkten Richtung (oder der aktuellen, wenn nichts
// vorgemerkt ist): Dieselbe Richtung und die Umkehr um 180° werden verworfen.
// Mehr als MAX_QUEUE Einträge gibt es nicht; weitere Eingaben verfallen.
export function queueTurn(queue, current, dir) {
  if (queue.length >= MAX_QUEUE) return queue;
  const last = queue.length ? queue[queue.length - 1] : current;
  if (isSame(dir, last) || isOpposite(dir, last)) return queue;
  return [...queue, dir];
}

// Die Kette zu Beginn: Kopf auf dem Startfeld, die übrigen Glieder links davon.
// chain[0] ist der Kopf.
export function startChain(start, length = START_LENGTH) {
  return Array.from({ length }, (_, i) => ({ x: start.x - i, y: start.y }));
}

// Ein Schritt der Kette. state: { chain, dir, queue, walls, neutron }
//   walls: Set aus cellKey, neutron: { x, y } oder null.
// Liefert { chain, dir, queue, status } mit status 'moved', 'ate' oder 'dead'.
// Bei 'ate' ist die Kette um ein Glied gewachsen; das neue Neutron setzt der Aufrufer.
export function stepChain({ chain, dir, queue, walls, neutron }) {
  const [next, ...rest] = queue;
  const heading = next || dir;
  const head = { x: chain[0].x + heading.x, y: chain[0].y + heading.y };

  const outside = head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS;
  const ate = !!neutron && head.x === neutron.x && head.y === neutron.y;
  // Ohne Wachsen rückt das letzte Glied in diesem Schritt weg; sein Feld ist also frei.
  const body = ate ? chain : chain.slice(0, -1);
  const hitsSelf = body.some((c) => c.x === head.x && c.y === head.y);

  if (outside || walls.has(cellKey(head.x, head.y)) || hitsSelf) {
    return { chain, dir: heading, queue: rest, status: 'dead' };
  }
  return { chain: [head, ...body], dir: heading, queue: rest, status: ate ? 'ate' : 'moved' };
}

// Wählt ein freies Feld (keine Wand, kein Kettenglied) für das nächste Neutron.
// rng liefert Zufallszahlen in [0, 1) wie Math.random. Ist nichts frei: null.
export function freeCell(chain, walls, rng) {
  const taken = new Set(chain.map((c) => cellKey(c.x, c.y)));
  const free = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const k = cellKey(x, y);
      if (!walls.has(k) && !taken.has(k)) free.push({ x, y });
    }
  }
  if (!free.length) return null;
  return free[Math.min(free.length - 1, Math.floor(rng() * free.length))];
}

// Radioaktiver Zerfall: Bonus = 40 · 2^(−t / T½), abgerundet auf ganze Punkte.
// t: Zeit seit dem Erscheinen des Neutrons in s, halfLife: Halbwertszeit T½ in s.
export function decayBonus(t, halfLife) {
  return Math.floor(BONUS_START * 2 ** (-Math.max(0, t) / halfLife));
}

// --- Wandmuster --------------------------------------------------------------

// Liest ein Wandmuster ein: ROWS Zeilen zu COLS Zeichen, '.' frei, '#' Wand, 'S' Startfeld.
// Liefert { walls, start }. Fehlerhafte Muster lösen einen Fehler aus, damit ein Tippfehler
// in den Daten sofort auffällt und nicht erst im Spiel.
export function parsePattern(rows) {
  if (rows.length !== ROWS) throw new Error(`Muster hat ${rows.length} Zeilen statt ${ROWS}`);
  const walls = new Set();
  let start = null;
  rows.forEach((row, y) => {
    if (row.length !== COLS) throw new Error(`Zeile ${y} hat ${row.length} Zeichen statt ${COLS}`);
    [...row].forEach((ch, x) => {
      if (ch === '#') walls.add(cellKey(x, y));
      else if (ch === 'S') {
        if (start) throw new Error('Muster hat mehr als ein Startfeld');
        start = { x, y };
      } else if (ch !== '.') throw new Error(`Unbekanntes Zeichen "${ch}" in Zeile ${y}`);
    });
  });
  if (!start) throw new Error('Muster hat kein Startfeld');
  return { walls, start };
}

// Anzahl der Felder, die vom Startfeld aus über freie Nachbarfelder erreichbar sind
// (Breitensuche, das Startfeld zählt mit).
export function reachableCount(walls, start) {
  const seen = new Set([cellKey(start.x, start.y)]);
  const todo = [start];
  while (todo.length) {
    const cell = todo.pop();
    for (const d of Object.values(DIRS)) {
      const x = cell.x + d.x;
      const y = cell.y + d.y;
      const k = cellKey(x, y);
      if (x < 0 || x >= COLS || y < 0 || y >= ROWS || walls.has(k) || seen.has(k)) continue;
      seen.add(k);
      todo.push({ x, y });
    }
  }
  return seen.size;
}

// Anzahl aller freien Felder eines Musters.
export const freeCount = (walls) => COLS * ROWS - walls.size;
