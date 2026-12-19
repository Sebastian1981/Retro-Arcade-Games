import { createLoop } from '../../shared/loop.js';
import { createInput } from '../../shared/input.js';
import { PAL } from '../../shared/palette.js';
import { normalize, paddleBounce, reflectWalls } from './physics.js';

// Stand: Schritt 3 des Plans in SPEC.md. Das Teilchen fliegt und prallt an den
// Seitenwänden und am eigenen Schläger ab. Noch kein Gegnerverhalten, keine Punkte:
// Vorläufig reflektiert auch der obere Rand, und nach einem Fehler gibt es einen neuen Aufschlag.

// --- Konstanten (logische Pixel) ---------------------------------------------
const W = 240;
const H = 320;
const HUD_H = 24;
const PADDLE_W = 36;
const PADDLE_H = 5;
const PLAYER_Y = 300; // eigener Schläger unten
const OPPONENT_Y = 40; // Schläger des Computers oben
const PADDLE_SPEED = 230; // px/s mit Tasten
const BALL = 4;
const BASE_SPEED = 130; // px/s, wird in Schritt 5 durch die Level-Daten ersetzt
const SERVE_DELAY = 1; // s Pause vor dem Aufschlag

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
  ball: { x: 0, y: 0, vx: 0, vy: 0, speed: BASE_SPEED },
  serveTimer: 0,
};

// Legt das Teilchen in die Feldmitte. Es startet nach SERVE_DELAY in Richtung des Spielers.
function prepareServe() {
  S.ball.x = (W - BALL) / 2;
  S.ball.y = (OPPONENT_Y + PADDLE_H + PLAYER_Y - BALL) / 2;
  S.ball.vx = 0;
  S.ball.vy = 0;
  S.serveTimer = SERVE_DELAY;
}

function serve() {
  const angle = (Math.random() - 0.5) * 0.6;
  const v = normalize(Math.sin(angle), Math.cos(angle), S.ball.speed);
  S.ball.vx = v.vx;
  S.ball.vy = v.vy;
}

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

function updateBall(dt) {
  const ball = S.ball;

  if (S.serveTimer > 0) {
    S.serveTimer -= dt;
    if (S.serveTimer <= 0) serve();
    return;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  const wall = reflectWalls(ball.x, ball.vx, 0, W - BALL);
  ball.x = wall.x;
  ball.vx = wall.vx;

  // Vorläufig bis zum Gegner in Schritt 4: der obere Rand reflektiert.
  if (ball.y < HUD_H) {
    ball.y = HUD_H;
    ball.vy = Math.abs(ball.vy);
  }

  // Eigener Schläger: nur wenn das Teilchen von oben kommt und die Oberkante gerade erreicht hat.
  const p = S.player;
  const bottom = ball.y + BALL;
  if (ball.vy > 0 && bottom >= PLAYER_Y && bottom <= PLAYER_Y + PADDLE_H + 3
      && ball.x + BALL > p.x && ball.x < p.x + PADDLE_W) {
    ball.y = PLAYER_Y - BALL;
    const v = paddleBounce({
      ballCenterX: ball.x + BALL / 2,
      paddleCenterX: p.x + PADDLE_W / 2,
      paddleHalfWidth: PADDLE_W / 2,
      paddleV: p.v,
      speed: ball.speed,
      direction: -1,
    });
    ball.vx = v.vx;
    ball.vy = v.vy;
  }

  // Am Schläger vorbei: vorläufig einfach neuer Aufschlag.
  if (ball.y > H) prepareServe();
}

function update(dt) {
  updatePlayer(dt);
  updateBall(dt);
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

  ctx.fillStyle = PAL.white;
  ctx.fillRect(Math.round(S.ball.x), Math.round(S.ball.y), BALL, BALL);
}

// --- Start -------------------------------------------------------------------
overlay.className = 'hint';
overlay.innerHTML = '<p>Impulsduell: Physik</p><p>← → oder ziehen</p>';
prepareServe();
createLoop({ update, render }).start();
