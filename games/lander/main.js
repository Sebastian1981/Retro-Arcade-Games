import { createLoop } from '../../shared/loop.js';
import { createInput } from '../../shared/input.js';
import { PAL } from '../../shared/palette.js';
import { stepShip, burnFuel, wrapX, SCALE } from './physics.js';

// Stand: Schritt 2 des Plans in SPEC.md. Die Fähre fliegt unter Schwerkraft und Schub
// und verbraucht Treibstoff. Noch kein Gelände: Unterhalb des Felds beginnt der Flug neu.

// --- Konstanten (logische Pixel) ---------------------------------------------
const W = 240;
const H = 320;
const HUD_H = 24;
const TURN_RATE = Math.PI; // 180°/s
// Vorläufig feste Werte von Level 1 (Mond); werden in Schritt 4 durch die Level-Daten ersetzt.
const GRAVITY = 1.62 * SCALE;
const FUEL = 300;
const START = { x: 40, y: 50, vx: 25, vy: 0, angle: 0 };

// --- DOM ---------------------------------------------------------------------
const canvas = document.getElementById('screen');
const ctx = canvas.getContext('2d');
const overlay = document.getElementById('overlay');
const el = {
  fuel: document.getElementById('fuel'),
  physics: document.getElementById('physics'),
};

const input = createInput(canvas, W, {
  bindings: { thrust: ['ArrowUp', 'KeyW', 'Space'] },
});

// --- Zustand -----------------------------------------------------------------
// angle: 0 = Nase nach oben, positiv = im Uhrzeigersinn gedreht.
const S = {
  ship: { ...START },
  fuel: FUEL,
  thrusting: false,
};
if (new URLSearchParams(location.search).has('debug')) window.__state = S;

function resetFlight() {
  S.ship = { ...START };
  S.fuel = FUEL;
}

function update(dt) {
  S.ship.angle += input.axis() * TURN_RATE * dt;
  S.thrusting = input.held('thrust') && S.fuel > 0; // leerer Tank: kein Schub
  S.fuel = burnFuel(S.fuel, S.thrusting, dt);
  S.ship = stepShip(S.ship, { thrusting: S.thrusting, gravity: GRAVITY, dt });
  S.ship.x = wrapX(S.ship.x, W);
  if (S.ship.y > H + 10) resetFlight(); // vorläufig, bis es Gelände gibt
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
  if (S.ship.y < HUD_H + 8) {
    drawAltitudeMarker();
  } else {
    drawShip(S.ship, S.thrusting);
    // Nahe am Rand zusätzlich auf der anderen Seite zeichnen, damit der Umlauf nicht springt.
    if (S.ship.x < 10) drawShip({ ...S.ship, x: S.ship.x + W }, S.thrusting);
    if (S.ship.x > W - 10) drawShip({ ...S.ship, x: S.ship.x - W }, S.thrusting);
  }

  el.fuel.textContent = `Tank ${Math.ceil(S.fuel)}`;
  el.physics.textContent = `vx ${(S.ship.vx / SCALE).toFixed(1)} vy ${(S.ship.vy / SCALE).toFixed(1)}`;
}

// Fliegt die Fähre über den oberen Rand hinaus, zeigt ein Pfeil ihre Position
// und die Höhe über dem Rand in Metern.
function drawAltitudeMarker() {
  const x = Math.round(S.ship.x);
  const y = HUD_H + 2;
  ctx.fillStyle = PAL.yellow;
  for (let i = 0; i < 4; i++) ctx.fillRect(x - i, y + i, 2 * i + 1, 1);
  const metres = Math.round((HUD_H + 8 - S.ship.y) / SCALE);
  ctx.font = '8px monospace';
  ctx.textAlign = x > W - 40 ? 'right' : 'left';
  ctx.fillText(`+${metres} m`, x > W - 40 ? x - 6 : x + 6, y + 8);
}

// --- Start -------------------------------------------------------------------
overlay.className = 'hint';
overlay.innerHTML = '<p>Sinkflug: Flugphysik</p><p>← → drehen, ↑ Schub</p>';
createLoop({ update, render }).start();
