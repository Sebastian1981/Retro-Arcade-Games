import { createLoop } from '../../shared/loop.js';
import { createInput } from '../../shared/input.js';
import { PAL } from '../../shared/palette.js';
import {
  stepChain, queueTurn, startChain, freeCell, decayBonus, DIRS, COLS, ROWS,
} from './logic.js';

// Stand: Schritt 2 des Plans in SPEC.md. Die Kette läuft durch eine leere Kammer, fängt
// Neutronen ein und wächst. Noch ohne Level, Wandmuster und Wertung (Schritt 3).

// --- Konstanten (logische Pixel) ---------------------------------------------
const W = 240;
const H = 320;
const HUD_H = 24;
const CELL = 12; // Kantenlänge eines Felds; 20 × 24 Felder füllen 240 × 288 px unter dem HUD
const SPEED = 6; // Schritte pro Sekunde (vorläufig, kommt in Schritt 3 aus den Level-Daten)
const HALF_LIFE = 4; // s (vorläufig)
const START = { x: 5, y: 12 };

// Tasten, die eine Richtung bedeuten.
const KEY_DIRS = {
  ArrowUp: DIRS.up, KeyW: DIRS.up,
  ArrowDown: DIRS.down, KeyS: DIRS.down,
  ArrowLeft: DIRS.left, KeyA: DIRS.left,
  ArrowRight: DIRS.right, KeyD: DIRS.right,
};

// --- DOM ---------------------------------------------------------------------
const canvas = document.getElementById('screen');
const ctx = canvas.getContext('2d');
const el = {
  physics: document.getElementById('physics'),
  overlay: document.getElementById('overlay'),
};

const input = createInput(canvas, W);

// --- Zustand -----------------------------------------------------------------
const S = {
  mode: 'play', // play | dead
  chain: [],
  dir: DIRS.right,
  queue: [], // vorgemerkte Richtungswechsel
  walls: new Set(),
  neutron: null,
  age: 0, // Alter des Neutrons in s, für den Zerfall
  tick: 0, // angesammelte Zeit bis zum nächsten Schritt der Kette
  timer: 0,
};

function start() {
  S.chain = startChain(START);
  S.dir = DIRS.right;
  S.queue = [];
  S.tick = 0;
  placeNeutron();
  S.mode = 'play';
  el.overlay.innerHTML = '';
}

function placeNeutron() {
  S.neutron = freeCell(S.chain, S.walls, Math.random);
  S.age = 0;
}

// --- Ablauf ------------------------------------------------------------------
// Richtungen aus Tastatur und Wischgesten in die Warteschlange legen.
function readTurns() {
  for (const code of input.takePresses()) {
    if (KEY_DIRS[code]) S.queue = queueTurn(S.queue, S.dir, KEY_DIRS[code]);
  }
  for (let swipe = input.takeSwipe(); swipe; swipe = input.takeSwipe()) {
    S.queue = queueTurn(S.queue, S.dir, DIRS[swipe]);
  }
}

// Ein Schritt der Kette im Spieltakt.
function advance() {
  const result = stepChain(S);
  S.dir = result.dir;
  S.queue = result.queue;
  if (result.status === 'dead') {
    S.mode = 'dead';
    S.timer = 1.5;
    el.overlay.className = 'hint';
    el.overlay.innerHTML = '<h2>Kette gerissen</h2>';
    return;
  }
  S.chain = result.chain;
  if (result.status === 'ate') placeNeutron();
}

// Die Schleife ruft update 120-mal pro Sekunde auf. Der Zerfall läuft in jedem Aufruf weiter,
// die Kette macht nur dann einen Schritt, wenn genug Zeit für das Tempo vergangen ist.
function update(dt) {
  readTurns();
  if (S.mode === 'dead') {
    S.timer -= dt;
    if (S.timer <= 0) start();
    return;
  }
  S.age += dt;
  S.tick += dt;
  const interval = 1 / SPEED;
  while (S.tick >= interval && S.mode === 'play') {
    S.tick -= interval;
    advance();
  }
}

// Zum Testen im Browser: ?debug legt den Zustand unter window.__state ab,
// window.__step(n) spult n Schleifenschritte (je 1/120 s) vor.
if (new URLSearchParams(location.search).has('debug')) {
  window.__state = S;
  window.__step = (n = 1) => {
    for (let i = 0; i < n; i++) update(1 / 120);
    render();
  };
}

// --- Darstellung -------------------------------------------------------------
const cellX = (x) => x * CELL;
const cellY = (y) => HUD_H + y * CELL;

function render() {
  ctx.fillStyle = PAL.black;
  ctx.fillRect(0, 0, W, H);

  // Rand der Kammer: Er ist die Wand.
  ctx.strokeStyle = PAL.blue;
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, HUD_H + 0.5, COLS * CELL - 1, ROWS * CELL - 1);

  if (S.neutron) {
    ctx.fillStyle = PAL.white;
    ctx.fillRect(cellX(S.neutron.x) + 3, cellY(S.neutron.y) + 3, CELL - 6, CELL - 6);
  }

  // Kette: Glieder als Quadrate mit 1 px Abstand, der Kopf heller.
  S.chain.forEach((c, i) => {
    ctx.fillStyle = i === 0 ? PAL.lightgreen : PAL.green;
    ctx.fillRect(cellX(c.x) + 1, cellY(c.y) + 1, CELL - 2, CELL - 2);
  });

  el.physics.textContent = `Bonus ${decayBonus(S.age, HALF_LIFE)}`;
}

// --- Start -------------------------------------------------------------------
start();
createLoop({ update, render }).start();
