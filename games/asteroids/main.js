import { createLoop } from '../../shared/loop.js';
import { createInput } from '../../shared/input.js';
import { PAL } from '../../shared/palette.js';
import {
  stepShip, wrapInto, canFire, fireShot, stepShots, stepRock, spawnRock, splitRock, circlesHit,
  totalMomentum, FIRE_INTERVAL,
} from './physics.js';

// Stand: Schritt 3 des Plans in SPEC.md. Schiff, Schüsse und Brocken, die sich bei einem
// Treffer teilen. Noch ohne Kollision mit dem Schiff, Level und Wertung (Schritt 4).

// --- Konstanten (logische Pixel) ---------------------------------------------
const W = 240;
const H = 320;
const HUD_H = 24;
const FIELD = { x0: 0, y0: HUD_H, x1: W, y1: H }; // Spielfeld unterhalb des HUD
const SHIP_RADIUS = 6;

// Schiff als Linienzug in eigenen Koordinaten, Nase bei y = -7.
const SHIP_SHAPE = [[0, -7], [4, 2], [6, 6], [2, 4], [0, 6], [-2, 4], [-6, 6], [-4, 2]];

// --- DOM ---------------------------------------------------------------------
const canvas = document.getElementById('screen');
const ctx = canvas.getContext('2d');
const overlay = document.getElementById('overlay');

const input = createInput(canvas, W, {
  bindings: { thrust: ['ArrowUp', 'KeyW'], fire: ['Space'] },
});

// --- Zustand -----------------------------------------------------------------
const S = {
  ship: { x: W / 2, y: (HUD_H + H) / 2, vx: 0, vy: 0, angle: 0 },
  thrusting: false,
  shots: [],
  cooldown: 0, // Zeit bis zum nächsten Schuss
  rocks: [],
};

function spawnRocks(count, speedMin, speedMax) {
  S.rocks = [];
  for (let i = 0; i < count; i++) S.rocks.push(spawnRock(S.ship, FIELD, speedMin, speedMax, Math.random));
}

function update(dt) {
  S.thrusting = input.held('thrust');
  S.ship = wrapInto(stepShip(S.ship, { turn: input.axis(), thrusting: S.thrusting, dt }), FIELD);

  S.cooldown -= dt;
  if (input.held('fire') && canFire(S.shots, S.cooldown)) {
    const fired = fireShot(S.ship);
    S.ship = fired.ship; // mit Rückstoß
    S.shots.push(fired.shot);
    S.cooldown = FIRE_INTERVAL;
  }
  S.shots = stepShots(S.shots, dt).map((shot) => wrapInto(shot, FIELD));
  S.rocks = S.rocks.map((rock) => wrapInto(stepRock(rock, dt), FIELD));
  hitRocks();
}

// Prüft jeden Schuss gegen jeden Brocken. Ein Treffer verbraucht den Schuss und teilt den Brocken.
function hitRocks() {
  for (const shot of S.shots) {
    const i = S.rocks.findIndex((rock) => circlesHit(shot, 1, rock, rock.radius, FIELD));
    if (i < 0) continue;
    shot.life = 0; // wird im nächsten Schritt entfernt
    const [rock] = S.rocks.splice(i, 1);
    S.rocks.push(...splitRock(rock, { x: shot.vx, y: shot.vy }, Math.random));
  }
  S.shots = S.shots.filter((shot) => shot.life > 0);
}

// Zum Testen im Browser: ?debug legt den Zustand unter window.__state ab,
// window.__step(n) spult n Physikschritte vor.
if (new URLSearchParams(location.search).has('debug')) {
  window.__state = S;
  window.__step = (n = 1) => {
    for (let i = 0; i < n; i++) update(1 / 120);
    render();
  };
}

// --- Darstellung -------------------------------------------------------------
// Zeichnet draw(dx, dy) am Ort selbst und, wenn das Objekt einen Rand berührt, zusätzlich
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

function drawRock(rock) {
  drawWrapped(rock, rock.radius * 1.1, (x, y) => strokeShape(rock.shape, x, y, rock.angle, PAL.lightgrey));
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
  ctx.fillStyle = PAL.white;
  for (const shot of S.shots) ctx.fillRect(Math.round(shot.x) - 1, Math.round(shot.y) - 1, 2, 2);
  drawWrapped(S.ship, SHIP_RADIUS + 6, drawShip);
  ctx.restore();
}

// --- Start -------------------------------------------------------------------
spawnRocks(3, 20, 35);
if (window.__state) window.__momentum = () => totalMomentum(S.rocks);
overlay.innerHTML = '';
createLoop({ update, render }).start();
