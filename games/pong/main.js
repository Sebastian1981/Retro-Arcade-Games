import { createLoop } from '../../shared/loop.js';
import { createInput } from '../../shared/input.js';
import { PAL } from '../../shared/palette.js';
import {
  normalize, paddleBounce, reflectWalls, recordSample, delayedValue, opponentStep,
} from './physics.js';

// Stand: Schritt 4 des Plans in SPEC.md. Beide Schläger spielen, der Gegner folgt
// dem Teilchen mit Reaktionszeit. Noch keine Punkte: Geht das Teilchen an einem
// Schläger vorbei, gibt es vorläufig nur einen neuen Aufschlag.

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
// Gegner, Werte von Level 1; werden in Schritt 5 durch die Level-Daten ersetzt.
const OPPONENT_SPEED = 90; // px/s Höchsttempo
const REACTION = 0.3; // s Reaktionszeit τ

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
  time: 0, // Spielzeit in s, Zeitstempel für die Beobachtungen des Gegners
  seen: [], // Verlauf dessen, was der Gegner beobachtet: { t, value: { x, approaching } }
};

// Legt das Teilchen in die Feldmitte. Es startet nach SERVE_DELAY in Richtung des Spielers.
function prepareServe() {
  S.ball.x = (W - BALL) / 2;
  S.ball.y = (OPPONENT_Y + PADDLE_H + PLAYER_Y - BALL) / 2;
  S.ball.vx = 0;
  S.ball.vy = 0;
  S.serveTimer = SERVE_DELAY;
  S.seen.length = 0; // neuer Ballwechsel: alte Beobachtungen gelten nicht mehr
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

  // Schläger treffen nur, wenn das Teilchen auf sie zufliegt und ihre Vorderkante gerade erreicht hat.
  const overlapsX = (paddle) => ball.x + BALL > paddle.x && ball.x < paddle.x + PADDLE_W;
  const bottom = ball.y + BALL;
  if (ball.vy > 0 && bottom >= PLAYER_Y && bottom <= PLAYER_Y + PADDLE_H + 3 && overlapsX(S.player)) {
    ball.y = PLAYER_Y - BALL;
    bounceOff(S.player, -1);
  }
  const opponentFront = OPPONENT_Y + PADDLE_H;
  if (ball.vy < 0 && ball.y <= opponentFront && ball.y >= OPPONENT_Y - 3 && overlapsX(S.opponent)) {
    ball.y = opponentFront;
    bounceOff(S.opponent, 1);
  }

  // An einem Schläger vorbei: vorläufig einfach neuer Aufschlag.
  if (ball.y > H || ball.y + BALL < HUD_H) prepareServe();
}

// direction: -1 = danach nach oben (eigener Schläger), +1 = nach unten (Gegner).
function bounceOff(paddle, direction) {
  const ball = S.ball;
  const v = paddleBounce({
    ballCenterX: ball.x + BALL / 2,
    paddleCenterX: paddle.x + PADDLE_W / 2,
    paddleHalfWidth: PADDLE_W / 2,
    paddleV: paddle.v,
    speed: ball.speed,
    direction,
  });
  ball.vx = v.vx;
  ball.vy = v.vy;
}

// Der Gegner beobachtet in jedem Schritt, wo das Teilchen ist und ob es auf ihn zufliegt.
// Er handelt aber nach dem Stand von vor REACTION Sekunden: Fliegt es (nach diesem alten
// Stand) auf ihn zu, fährt er zur alten Position, sonst zurück zur Mitte.
function updateOpponent(dt) {
  const o = S.opponent;
  const ball = S.ball;
  if (S.serveTimer <= 0) {
    recordSample(S.seen, S.time, { x: ball.x + BALL / 2, approaching: ball.vy < 0 }, REACTION);
  }
  const seen = delayedValue(S.seen, S.time, REACTION);
  const targetCenter = seen && seen.approaching ? seen.x : W / 2;
  const before = o.x;
  o.x = opponentStep({
    x: o.x, targetX: targetCenter - PADDLE_W / 2, maxSpeed: OPPONENT_SPEED, dt, min: 0, max: W - PADDLE_W,
  });
  o.v = o.v * 0.85 + ((o.x - before) / dt) * 0.15;
}

function update(dt) {
  S.time += dt;
  updatePlayer(dt);
  updateOpponent(dt);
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
overlay.innerHTML = '<p>Impulsduell: Gegner</p><p>← → oder ziehen</p>';
prepareServe();
createLoop({ update, render }).start();
