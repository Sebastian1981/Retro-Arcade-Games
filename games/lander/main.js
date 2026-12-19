import { createLoop } from '../../shared/loop.js';
import { createInput } from '../../shared/input.js';
import { PAL } from '../../shared/palette.js';

// Stand: Schritt 1 des Plans in SPEC.md. Die Fähre steht in der Feldmitte und
// lässt sich drehen; Schub zeigt nur die Flamme. Noch keine Physik.

// --- Konstanten (logische Pixel) ---------------------------------------------
const W = 240;
const H = 320;
const HUD_H = 24;
const TURN_RATE = Math.PI; // 180°/s

// --- DOM ---------------------------------------------------------------------
const canvas = document.getElementById('screen');
const ctx = canvas.getContext('2d');
const overlay = document.getElementById('overlay');

const input = createInput(canvas, W, {
  bindings: { thrust: ['ArrowUp', 'KeyW', 'Space'] },
});

// --- Zustand -----------------------------------------------------------------
// angle: 0 = Nase nach oben, positiv = im Uhrzeigersinn gedreht.
const S = {
  ship: { x: W / 2, y: (HUD_H + H) / 2, angle: 0 },
  thrusting: false,
};
if (new URLSearchParams(location.search).has('debug')) window.__state = S;

function update(dt) {
  S.ship.angle += input.axis() * TURN_RATE * dt;
  S.thrusting = input.held('thrust');
}

// --- Darstellung -------------------------------------------------------------
// Die Fähre in ihren eigenen Koordinaten: Ursprung in der Mitte, Nase bei y = -6,
// Füße bei (±6, 8). Gezeichnet wird sie verschoben und um angle gedreht.
function drawShip(ship, thrusting) {
  ctx.save();
  ctx.translate(Math.round(ship.x), Math.round(ship.y));
  ctx.rotate(ship.angle);
  ctx.lineWidth = 1;

  if (thrusting) {
    ctx.strokeStyle = PAL.yellow;
    ctx.beginPath();
    ctx.moveTo(-2, 4);
    ctx.lineTo(0, 9 + Math.random() * 4);
    ctx.lineTo(2, 4);
    ctx.stroke();
  }

  // Rumpf
  ctx.strokeStyle = PAL.lightgrey;
  ctx.beginPath();
  ctx.moveTo(-4, -6);
  ctx.lineTo(4, -6);
  ctx.lineTo(6, 0);
  ctx.lineTo(4, 4);
  ctx.lineTo(-4, 4);
  ctx.lineTo(-6, 0);
  ctx.closePath();
  ctx.stroke();

  // Beine mit Fußtellern
  ctx.strokeStyle = PAL.orange;
  ctx.beginPath();
  ctx.moveTo(-4, 4);
  ctx.lineTo(-6, 8);
  ctx.moveTo(4, 4);
  ctx.lineTo(6, 8);
  ctx.moveTo(-8, 8);
  ctx.lineTo(-4, 8);
  ctx.moveTo(4, 8);
  ctx.lineTo(8, 8);
  ctx.stroke();

  // Fenster
  ctx.fillStyle = PAL.cyan;
  ctx.fillRect(-1, -3, 3, 3);
  ctx.restore();
}

function render() {
  ctx.fillStyle = PAL.black;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = PAL.blue;
  ctx.fillRect(0, HUD_H - 1, W, 1);
  drawShip(S.ship, S.thrusting);
}

// --- Start -------------------------------------------------------------------
overlay.className = 'hint';
overlay.innerHTML = '<p>Sinkflug: Gerüst</p><p>← → drehen, ↑ Schub</p>';
createLoop({ update, render }).start();
