import { createLoop } from '../../shared/loop.js';
import { createInput } from '../../shared/input.js';
import { PAL } from '../../shared/palette.js';
import {
  stepChain, queueTurn, startChain, freeCell, decayBonus, parsePattern, DIRS, COLS, ROWS,
} from './logic.js';
import { levelFor, neutronScore, levelScore, NEUTRONS_PER_LEVEL } from './levels.js';

// --- Konstanten (logische Pixel) ---------------------------------------------
const W = 240;
const H = 320;
const HUD_H = 24;
const CELL = 12; // Kantenlänge eines Felds; 20 × 24 Felder füllen 240 × 288 px unter dem HUD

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
  score: document.getElementById('score'),
  level: document.getElementById('level'),
  physics: document.getElementById('physics'),
  overlay: document.getElementById('overlay'),
};

const input = createInput(canvas, W);

// --- Zustand -----------------------------------------------------------------
const S = {
  mode: 'ready', // ready | play | cleared | dead | gameover
  n: 1, // Levelnummer ab 1
  level: null, // Daten des Levels: name, speed, halfLife
  score: 0,
  caught: 0, // eingefangene Neutronen in diesem Level
  chain: [],
  dir: DIRS.right,
  queue: [], // vorgemerkte Richtungswechsel
  walls: new Set(),
  neutron: null,
  age: 0, // Alter des Neutrons in s, für den Zerfall
  tick: 0, // angesammelte Zeit bis zum nächsten Schritt der Kette
  timer: 0,
};

function newGame() {
  S.score = 0;
  startLevel(1);
}

// Jedes Level beginnt mit kurzer Kette und wartet auf die erste Eingabe.
function startLevel(n) {
  S.n = n;
  S.level = levelFor(n);
  const { walls, start } = parsePattern(S.level.pattern);
  S.walls = walls;
  S.chain = startChain(start);
  S.dir = DIRS.right;
  S.queue = [];
  S.caught = 0;
  S.tick = 0;
  placeNeutron();
  setMode('ready');
}

function placeNeutron() {
  S.neutron = freeCell(S.chain, S.walls, Math.random);
  S.age = 0;
}

// --- Ablauf ------------------------------------------------------------------
// Richtungen aus Tastatur und Wischgesten in die Warteschlange legen.
// Liefert true, wenn eine Richtung eingegeben wurde.
function readTurns() {
  let any = false;
  const add = (dir) => {
    any = true;
    S.queue = queueTurn(S.queue, S.dir, dir);
  };
  for (const code of input.takePresses()) if (KEY_DIRS[code]) add(KEY_DIRS[code]);
  for (let swipe = input.takeSwipe(); swipe; swipe = input.takeSwipe()) add(DIRS[swipe]);
  return any;
}

// Ein Schritt der Kette im Spieltakt.
function advance() {
  const result = stepChain(S);
  S.dir = result.dir;
  S.queue = result.queue;
  if (result.status === 'dead') {
    S.timer = 1.2;
    setMode('dead');
    return;
  }
  S.chain = result.chain;
  if (result.status !== 'ate') return;

  S.score += neutronScore(S.n, decayBonus(S.age, S.level.halfLife));
  S.caught += 1;
  if (S.caught >= NEUTRONS_PER_LEVEL) {
    S.score += levelScore(S.n);
    S.neutron = null;
    S.timer = 1.5;
    setMode('cleared');
  } else {
    placeNeutron();
  }
}

// Die Schleife ruft update 120-mal pro Sekunde auf. Der Zerfall läuft in jedem Aufruf weiter,
// die Kette macht nur dann einen Schritt, wenn genug Zeit für das Tempo des Levels vergangen ist.
function update(dt) {
  const action = input.takeAction();
  const turned = readTurns();

  switch (S.mode) {
    case 'ready':
      S.queue = S.queue.slice(0, 1); // höchstens die erste Richtung gilt schon
      if (action || turned) setMode('play');
      break;
    case 'play': {
      S.age += dt;
      S.tick += dt;
      const interval = 1 / S.level.speed;
      while (S.tick >= interval && S.mode === 'play') {
        S.tick -= interval;
        advance();
      }
      break;
    }
    case 'cleared':
      S.timer -= dt;
      if (S.timer <= 0) startLevel(S.n + 1);
      break;
    case 'dead':
      S.timer -= dt;
      if (S.timer <= 0) setMode('gameover');
      break;
    case 'gameover':
      if (action) newGame();
      break;
  }
}

function setMode(mode) {
  S.mode = mode;
  renderOverlay();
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
const pad = (n, len) => String(n).padStart(len, '0');
const cellX = (x) => x * CELL;
const cellY = (y) => HUD_H + y * CELL;

function renderOverlay() {
  const o = el.overlay;
  o.className = 'hint';
  if (S.mode === 'ready') {
    o.innerHTML = `<h2>Level ${S.n}: ${S.level.name}</h2><p class="blink">Richtung wählen</p>`;
  } else if (S.mode === 'cleared') {
    o.innerHTML = `<h2>Level geschafft</h2><p>+${levelScore(S.n)} Punkte</p>`;
  } else if (S.mode === 'dead') {
    o.innerHTML = '<h2>Kette gerissen</h2>';
  } else if (S.mode === 'gameover') {
    o.className = 'dim';
    o.innerHTML = `<h2>Spiel vorbei</h2><p>Punkte ${pad(S.score, 6)}</p>
      <p class="blink">Leertaste oder Tippen</p>`;
  } else {
    o.innerHTML = '';
  }
}

function renderHud() {
  el.score.textContent = `Punkte ${pad(S.score, 6)}`;
  el.level.textContent = `${S.n} ${S.level.name} ${S.caught}/${NEUTRONS_PER_LEVEL}`;
  el.physics.textContent = S.neutron ? `Bonus ${decayBonus(S.age, S.level.halfLife)}` : '';
}

function render() {
  ctx.fillStyle = PAL.black;
  ctx.fillRect(0, 0, W, H);

  // Rand der Kammer: Er ist die Wand.
  ctx.strokeStyle = PAL.blue;
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, HUD_H + 0.5, COLS * CELL - 1, ROWS * CELL - 1);

  // Wände des Musters
  for (const key of S.walls) {
    const [x, y] = key.split(',').map(Number);
    ctx.fillStyle = PAL.blue;
    ctx.fillRect(cellX(x), cellY(y), CELL, CELL);
    ctx.fillStyle = PAL.lightblue;
    ctx.fillRect(cellX(x) + 2, cellY(y) + 2, CELL - 4, CELL - 4);
  }

  if (S.neutron) {
    ctx.fillStyle = PAL.white;
    ctx.fillRect(cellX(S.neutron.x) + 3, cellY(S.neutron.y) + 3, CELL - 6, CELL - 6);
  }

  // Kette: Glieder als Quadrate mit 1 px Abstand, der Kopf heller. Gerissen: rot.
  const broken = S.mode === 'dead' || S.mode === 'gameover';
  S.chain.forEach((c, i) => {
    ctx.fillStyle = broken ? PAL.red : i === 0 ? PAL.lightgreen : PAL.green;
    ctx.fillRect(cellX(c.x) + 1, cellY(c.y) + 1, CELL - 2, CELL - 2);
  });

  renderHud();
}

// --- Start -------------------------------------------------------------------
newGame();
createLoop({ update, render }).start();
