import { createLoop } from '../../shared/loop.js';
import { createInput } from '../../shared/input.js';
import { PAL } from '../../shared/palette.js';

// Stand: Schritt 2 des Plans in SPEC.md. Spielfeld und eigener Schläger,
// noch kein Teilchen, kein Gegnerverhalten, keine Punkte.

// --- Konstanten (logische Pixel) ---------------------------------------------
const W = 240;
const H = 320;
const HUD_H = 24;
const PADDLE_W = 36;
const PADDLE_H = 5;
const PLAYER_Y = 300; // eigener Schläger unten
const OPPONENT_Y = 40; // Schläger des Computers oben
const PADDLE_SPEED = 230; // px/s mit Tasten

// --- DOM ---------------------------------------------------------------------
const canvas = document.getElementById('screen');
const ctx = canvas.getContext('2d');
const overlay = document.getElementById('overlay');

const input = createInput(canvas, W);

// --- Zustand -----------------------------------------------------------------
const centered = () => ({ x: (W - PADDLE_W) / 2, v: 0 });
const S = {
  player: centered(),
  opponent: centered(),
};

// --- Bewegung ----------------------------------------------------------------
// Drei Eingabewege wirken auf dieselbe Position: Tasten (Tempo), Touch (relative
// Ziehstrecke) und Maus (absolute Position). v wird für den späteren Impulsübertrag gebraucht.
function updatePlayer(dt) {
  const p = S.player;
  const before = p.x;
  p.x += input.axis() * PADDLE_SPEED * dt;
  p.x += input.takeDragDX();
  const abs = input.takeAbsX();
  if (abs !== null) p.x = abs - PADDLE_W / 2;
  p.x = Math.max(0, Math.min(W - PADDLE_W, p.x));
  // Geglättet, damit einzelne Zeigersprünge nicht dominieren.
  p.v = p.v * 0.85 + ((p.x - before) / dt) * 0.15;
}

function update(dt) {
  updatePlayer(dt);
}

// --- Darstellung -------------------------------------------------------------
function drawPaddle(paddle, y, tip) {
  const x = Math.round(paddle.x);
  ctx.fillStyle = PAL.lightgrey;
  ctx.fillRect(x, y, PADDLE_W, PADDLE_H);
  ctx.fillStyle = tip;
  ctx.fillRect(x, y, 4, PADDLE_H);
  ctx.fillRect(x + PADDLE_W - 4, y, 4, PADDLE_H);
}

function render() {
  ctx.fillStyle = PAL.black;
  ctx.fillRect(0, 0, W, H);

  // Trennlinie unter dem HUD
  ctx.fillStyle = PAL.blue;
  ctx.fillRect(0, HUD_H - 1, W, 1);

  // Gestrichelte Mittellinie zwischen den Schlägern
  const midY = Math.round((OPPONENT_Y + PADDLE_H + PLAYER_Y) / 2);
  for (let x = 2; x < W; x += 8) ctx.fillRect(x, midY, 4, 1);

  drawPaddle(S.opponent, OPPONENT_Y, PAL.lightred);
  drawPaddle(S.player, PLAYER_Y, PAL.cyan);
}

// --- Start -------------------------------------------------------------------
overlay.className = 'hint';
overlay.innerHTML = '<p>Impulsduell: Gerüst</p><p>← → oder ziehen</p>';
createLoop({ update, render }).start();
