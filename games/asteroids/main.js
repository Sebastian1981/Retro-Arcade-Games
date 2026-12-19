import { createLoop } from '../../shared/loop.js';
import { createInput } from '../../shared/input.js';
import { PAL } from '../../shared/palette.js';
import {
  stepShip, wrapInto, canFire, fireShot, stepShots, stepRock, spawnRock, splitRock, circlesHit,
  totalMomentum, FIRE_INTERVAL, ROCK_SIZES,
} from './physics.js';
import { levelParams, extraShips, START_SHIPS, MAX_SHIPS, INVULNERABLE } from './levels.js';

// --- Konstanten (logische Pixel) ---------------------------------------------
const W = 240;
const H = 320;
const HUD_H = 24;
const FIELD = { x0: 0, y0: HUD_H, x1: W, y1: H }; // Spielfeld unterhalb des HUD
const CENTER = { x: W / 2, y: (HUD_H + H) / 2 };
const SHIP_RADIUS = 5; // Kollisionskreis des Schiffs, etwas kleiner als die Zeichnung

// Schiff als Linienzug in eigenen Koordinaten, Nase bei y = -7.
const SHIP_SHAPE = [[0, -7], [4, 2], [6, 6], [2, 4], [0, 6], [-2, 4], [-6, 6], [-4, 2]];

// --- DOM ---------------------------------------------------------------------
const canvas = document.getElementById('screen');
const ctx = canvas.getContext('2d');
const el = {
  score: document.getElementById('score'),
  level: document.getElementById('level'),
  overlay: document.getElementById('overlay'),
};

const input = createInput(canvas, W, {
  bindings: { thrust: ['ArrowUp', 'KeyW'], fire: ['Space'] },
});

// --- Zustand -----------------------------------------------------------------
const S = {
  mode: 'play', // play | dead | cleared | gameover
  level: 1,
  ships: START_SHIPS,
  score: 0,
  ship: { ...CENTER, vx: 0, vy: 0, angle: 0 },
  thrusting: false,
  invulnerable: 0, // Restzeit der Unverwundbarkeit
  shots: [],
  cooldown: 0, // Zeit bis zum nächsten Schuss
  rocks: [],
  sparks: [], // Funken und Trümmer, nur Darstellung
  timer: 0,
};

function newGame() {
  S.score = 0;
  S.ships = START_SHIPS;
  resetShip();
  S.invulnerable = 0;
  startLevel(1);
}

function startLevel(n) {
  const { rocks, speedMin, speedMax } = levelParams(n);
  S.level = n;
  S.shots = [];
  S.rocks = [];
  for (let i = 0; i < rocks; i++) S.rocks.push(spawnRock(S.ship, FIELD, speedMin, speedMax, Math.random));
  setMode('play');
}

function resetShip() {
  S.ship = { ...CENTER, vx: 0, vy: 0, angle: 0 };
  S.thrusting = false;
  S.invulnerable = INVULNERABLE;
}

// --- Ablauf ------------------------------------------------------------------
function updateShip(dt) {
  S.thrusting = input.held('thrust');
  S.ship = wrapInto(stepShip(S.ship, { turn: input.axis(), thrusting: S.thrusting, dt }), FIELD);
  S.invulnerable = Math.max(0, S.invulnerable - dt);

  S.cooldown -= dt;
  if (input.held('fire') && canFire(S.shots, S.cooldown)) {
    const fired = fireShot(S.ship);
    S.ship = fired.ship; // mit Rückstoß
    S.shots.push(fired.shot);
    S.cooldown = FIRE_INTERVAL;
  }
}

function updateWorld(dt) {
  S.shots = stepShots(S.shots, dt).map((shot) => wrapInto(shot, FIELD));
  S.rocks = S.rocks.map((rock) => wrapInto(stepRock(rock, dt), FIELD));
  for (const p of S.sparks) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  S.sparks = S.sparks.filter((p) => p.life > 0);
}

// Prüft jeden Schuss gegen jeden Brocken. Ein Treffer verbraucht den Schuss und teilt den Brocken.
function hitRocks() {
  for (const shot of S.shots) {
    const i = S.rocks.findIndex((rock) => circlesHit(shot, 1, rock, rock.radius, FIELD));
    if (i < 0) continue;
    shot.life = 0;
    const [rock] = S.rocks.splice(i, 1);
    S.rocks.push(...splitRock(rock, { x: shot.vx, y: shot.vy }, Math.random));
    addScore(ROCK_SIZES[rock.size].points);
    burst(rock, 4 + rock.radius / 2, PAL.lightgrey, 40);
  }
  S.shots = S.shots.filter((shot) => shot.life > 0);
}

function addScore(points) {
  const gained = extraShips(S.score, S.score + points);
  S.score += points;
  S.ships = Math.min(MAX_SHIPS, S.ships + gained);
}

function hitShip() {
  if (S.invulnerable > 0) return;
  if (!S.rocks.some((rock) => circlesHit(S.ship, SHIP_RADIUS, rock, rock.radius, FIELD))) return;
  burst(S.ship, 16, PAL.cyan, 70);
  S.ships -= 1;
  S.thrusting = false;
  S.timer = 1.5;
  setMode('dead');
}

function burst(at, count, color, speed) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * 2 * Math.PI;
    const v = speed * (0.3 + Math.random() * 0.7);
    S.sparks.push({
      x: at.x, y: at.y,
      vx: (at.vx || 0) * 0.5 + Math.cos(a) * v,
      vy: (at.vy || 0) * 0.5 + Math.sin(a) * v,
      life: 0.3 + Math.random() * 0.5,
      color,
    });
  }
}

function update(dt) {
  const action = input.takeAction();

  switch (S.mode) {
    case 'play':
      updateShip(dt);
      updateWorld(dt);
      hitRocks();
      hitShip();
      if (S.mode === 'play' && S.rocks.length === 0) {
        S.timer = 1.5;
        setMode('cleared');
      }
      break;
    case 'cleared': // kurze Atempause; das Schiff bleibt steuerbar
      updateShip(dt);
      updateWorld(dt);
      S.timer -= dt;
      if (S.timer <= 0) startLevel(S.level + 1);
      break;
    case 'dead':
      updateWorld(dt);
      hitRocks(); // Schüsse, die noch unterwegs sind, zählen weiter
      S.timer -= dt;
      if (S.timer > 0) break;
      if (S.ships > 0) {
        resetShip();
        setMode('play');
      } else {
        S.timer = 0.8; // kurze Sperre, damit Dauerfeuer nicht sofort neu startet
        setMode('gameover');
      }
      break;
    case 'gameover':
      updateWorld(dt);
      S.timer -= dt;
      if (action && S.timer <= 0) newGame();
      break;
  }
}

function setMode(mode) {
  S.mode = mode;
  renderOverlay();
}

// Zum Testen im Browser: ?debug legt den Zustand unter window.__state ab,
// window.__step(n) spult n Physikschritte vor.
if (new URLSearchParams(location.search).has('debug')) {
  window.__state = S;
  window.__momentum = () => totalMomentum(S.rocks);
  window.__step = (n = 1) => {
    for (let i = 0; i < n; i++) update(1 / 120);
    render();
  };
}

// --- Darstellung -------------------------------------------------------------
const pad = (n, len) => String(n).padStart(len, '0');

function renderOverlay() {
  const o = el.overlay;
  o.className = 'hint';
  if (S.mode === 'cleared') {
    o.innerHTML = `<h2>Feld geräumt</h2><p>Level ${S.level + 1}</p>`;
  } else if (S.mode === 'gameover') {
    o.className = 'dim';
    o.innerHTML = `<h2>Spiel vorbei</h2><p>Punkte ${pad(S.score, 6)}</p>
      <p class="blink">Leertaste oder Tippen</p>`;
  } else {
    o.innerHTML = '';
  }
}

function renderHud() {
  el.score.textContent = `Punkte ${pad(S.score, 6)} ${'▲'.repeat(Math.max(0, S.ships))}`;
  el.level.textContent = `Level ${S.level}`;
}

// Zeichnet draw(x, y) am Ort selbst und, wenn das Objekt einen Rand berührt, zusätzlich
// um eine Feldbreite oder -höhe versetzt. So ist es beim Umlauf auf beiden Seiten zu sehen.
function drawWrapped(obj, radius, draw) {
  const width = FIELD.x1 - FIELD.x0;
  const height = FIELD.y1 - FIELD.y0;
  const xs = [0];
  const ys = [0];
  if (obj.x - radius < FIELD.x0) xs.push(width);
  if (obj.x + radius > FIELD.x1) xs.push(-width);
  if (obj.y - radius < FIELD.y0) ys.push(height);
  if (obj.y + radius > FIELD.y1) ys.push(-height);
  for (const dx of xs) for (const dy of ys) draw(obj.x + dx, obj.y + dy);
}

function strokeShape(points, x, y, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  points.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawRock(rock) {
  drawWrapped(rock, rock.radius * 1.1, (x, y) => strokeShape(rock.shape, x, y, rock.angle, PAL.lightgrey));
}

function drawShip(x, y) {
  strokeShape(SHIP_SHAPE, x, y, S.ship.angle, PAL.cyan);
  if (S.thrusting) {
    strokeShape([[-2, 5], [0, 9 + Math.random() * 4], [2, 5]], x, y, S.ship.angle, PAL.yellow);
  }
}

function render() {
  ctx.fillStyle = PAL.black;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = PAL.blue;
  ctx.fillRect(0, HUD_H - 1, W, 1);

  // Nur im Feld zeichnen, damit umlaufende Objekte nicht ins HUD ragen.
  ctx.save();
  ctx.beginPath();
  ctx.rect(FIELD.x0, FIELD.y0, FIELD.x1 - FIELD.x0, FIELD.y1 - FIELD.y0);
  ctx.clip();

  for (const rock of S.rocks) drawRock(rock);
  for (const p of S.sparks) {
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
  }
  ctx.fillStyle = PAL.white;
  for (const shot of S.shots) ctx.fillRect(Math.round(shot.x) - 1, Math.round(shot.y) - 1, 2, 2);

  // Unverwundbar: Das Schiff blinkt (8-mal pro Sekunde).
  const blinkOff = S.invulnerable > 0 && Math.floor(S.invulnerable * 8) % 2 === 1;
  const shipVisible = (S.mode === 'play' || S.mode === 'cleared') && !blinkOff;
  if (shipVisible) drawWrapped(S.ship, 13, drawShip);
  ctx.restore();

  renderHud();
}

// --- Start -------------------------------------------------------------------
newGame();
createLoop({ update, render }).start();
