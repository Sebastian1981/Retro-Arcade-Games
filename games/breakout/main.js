import { LEVELS } from './levels.js';
import { createLoop } from '../../shared/loop.js';
import { createInput } from '../../shared/input.js';
import { createAudio } from '../../shared/audio.js';
import { createHighscores } from '../../shared/highscores.js';

// --- Konstanten (logische Pixel) ---------------------------------------------
const W = 240;
const H = 320;
const HUD_H = 24;
const BRICK_W = 22;
const BRICK_H = 8;
const GAP = 2;
const FIELD_LEFT = 1;
const FIELD_TOP = 40;
const PADDLE_W = 36;
const PADDLE_H = 5;
const PADDLE_Y = 300;
const PADDLE_SPEED = 230; // px/s mit Tasten
const BALL = 4;
const MAX_BOUNCE = (60 * Math.PI) / 180; // Abprallwinkel am Schlägerrand
const MOMENTUM = 0.18; // Anteil der Schlägergeschwindigkeit, der aufs Teilchen übergeht
const GRAVITY = 420; // px/s² für Trümmer
const START_LIVES = 3;

// 16-Farben-Palette im Stil der Heimcomputer der 80er.
const PAL = {
  black: '#000000', white: '#ffffff', red: '#9f4e44', cyan: '#6abfc6',
  purple: '#a057a3', green: '#5cab5e', blue: '#50459b', yellow: '#c9d487',
  orange: '#a1683c', brown: '#6d5412', lightred: '#cb7e75', darkgrey: '#626262',
  grey: '#898989', lightgreen: '#9ae29b', lightblue: '#887ecb', lightgrey: '#adadad',
};
const BRICK_COLORS = {
  1: PAL.cyan, 2: PAL.lightgreen, 3: PAL.yellow, 4: PAL.lightred, 5: PAL.purple, 6: PAL.lightblue,
};

// --- DOM ---------------------------------------------------------------------
const canvas = document.getElementById('screen');
const ctx = canvas.getContext('2d');
const el = {
  score: document.getElementById('score'),
  best: document.getElementById('best'),
  level: document.getElementById('level'),
  lives: document.getElementById('lives'),
  physics: document.getElementById('physics'),
  overlay: document.getElementById('overlay'),
  pause: document.getElementById('btn-pause'),
  mute: document.getElementById('btn-mute'),
};

const input = createInput(canvas, W);
const audio = createAudio();
const scores = createHighscores('rag.breakout.scores');

// --- Zustand -----------------------------------------------------------------
const S = {
  mode: 'title', // title | ready | play | paused | clear | gameover
  score: 0,
  lives: START_LIVES,
  level: 0, // fortlaufend ab 0, Layout = level % LEVELS.length
  bricks: [],
  particles: [],
  paddle: { x: (W - PADDLE_W) / 2, v: 0 },
  ball: { x: 0, y: 0, vx: 0, vy: 0, speed: 0 },
  baseSpeed: 0,
  timer: 0,
  rank: 0,
};

// --- Levelaufbau -------------------------------------------------------------
function buildBricks(level) {
  const bricks = [];
  LEVELS[level % LEVELS.length].rows.forEach((row, r) => {
    [...row].forEach((ch, c) => {
      if (ch === '.') return;
      const brick = {
        x: FIELD_LEFT + c * (BRICK_W + GAP),
        y: FIELD_TOP + r * (BRICK_H + GAP),
        hp: 1,
        solid: false,
        points: 10,
        color: BRICK_COLORS[ch] || PAL.white,
      };
      if (ch === 'H') Object.assign(brick, { hp: 2, points: 30, color: PAL.lightgrey });
      if (ch === 'X') Object.assign(brick, { solid: true, color: PAL.darkgrey });
      bricks.push(brick);
    });
  });
  return bricks;
}

function startLevel(level) {
  S.level = level;
  S.bricks = buildBricks(level);
  S.particles = [];
  S.baseSpeed = Math.min(135 + 12 * level, 230);
  resetBall();
  setMode('ready');
}

function resetBall() {
  S.ball.speed = S.baseSpeed;
  S.ball.vx = 0;
  S.ball.vy = 0;
  stickBall();
}

function stickBall() {
  S.ball.x = S.paddle.x + (PADDLE_W - BALL) / 2;
  S.ball.y = PADDLE_Y - BALL;
}

function newGame() {
  S.score = 0;
  S.lives = START_LIVES;
  S.rank = 0;
  startLevel(0);
}

// --- Physik ------------------------------------------------------------------
// Hält den Betrag der Geschwindigkeit auf ball.speed und verhindert zu flache
// oder exakt senkrechte Bahnen, auf denen das Teilchen endlos pendeln würde.
function normalize(ball) {
  const mag = Math.hypot(ball.vx, ball.vy) || 1;
  let vx = (ball.vx / mag) * ball.speed;
  let vy = (ball.vy / mag) * ball.speed;
  const minVy = ball.speed * 0.3;
  const minVx = ball.speed * 0.05;
  if (Math.abs(vy) < minVy) {
    vy = (vy < 0 ? -1 : 1) * minVy;
    vx = (vx < 0 ? -1 : 1) * Math.sqrt(ball.speed ** 2 - vy ** 2);
  } else if (Math.abs(vx) < minVx) {
    vx = (vx < 0 ? -1 : 1) * minVx;
    vy = (vy < 0 ? -1 : 1) * Math.sqrt(ball.speed ** 2 - vx ** 2);
  }
  ball.vx = vx;
  ball.vy = vy;
}

function launch() {
  const angle = (Math.random() - 0.5) * 0.5;
  S.ball.vx = S.ball.speed * Math.sin(angle) + S.paddle.v * MOMENTUM;
  S.ball.vy = -S.ball.speed * Math.cos(angle);
  normalize(S.ball);
  audio.beep(440, 0.05);
  setMode('play');
}

function brickAt(ball) {
  for (const b of S.bricks) {
    if (ball.x < b.x + BRICK_W && ball.x + BALL > b.x && ball.y < b.y + BRICK_H && ball.y + BALL > b.y) {
      return b;
    }
  }
  return null;
}

function hitBrick(brick) {
  if (brick.solid) {
    audio.beep(160, 0.04);
    return;
  }
  brick.hp -= 1;
  if (brick.hp > 0) {
    brick.color = PAL.grey;
    audio.beep(330, 0.04);
    return;
  }
  S.bricks.splice(S.bricks.indexOf(brick), 1);
  S.score += brick.points;
  S.ball.speed = Math.min(S.ball.speed + 1.5, S.baseSpeed * 1.5);
  spawnDebris(brick);
  audio.beep(520 + Math.random() * 240, 0.05);
  if (!S.bricks.some((b) => !b.solid)) levelCleared();
}

function spawnDebris(brick) {
  for (let i = 0; i < 6; i++) {
    S.particles.push({
      x: brick.x + Math.random() * BRICK_W,
      y: brick.y + Math.random() * BRICK_H,
      vx: (Math.random() - 0.5) * 90 + S.ball.vx * 0.2,
      vy: -Math.random() * 70,
      color: brick.color,
    });
  }
}

function updatePaddle(dt) {
  const p = S.paddle;
  const before = p.x;
  p.x += input.axis() * PADDLE_SPEED * dt;
  p.x += input.takeDragDX();
  const abs = input.takeAbsX();
  if (abs !== null) p.x = abs - PADDLE_W / 2;
  p.x = Math.max(0, Math.min(W - PADDLE_W, p.x));
  // Geglättete Geschwindigkeit, damit einzelne Zeigersprünge nicht dominieren.
  p.v = p.v * 0.85 + ((p.x - before) / dt) * 0.15;
}

function updateBall(dt) {
  const ball = S.ball;

  // Achsengetrennt bewegen: erst x, dann y. So ist klar, an welcher Seite reflektiert wird.
  ball.x += ball.vx * dt;
  let brick = brickAt(ball);
  if (brick) {
    ball.x = ball.vx > 0 ? brick.x - BALL : brick.x + BRICK_W;
    ball.vx = -ball.vx;
    hitBrick(brick);
  }
  if (ball.x < 0) {
    ball.x = 0;
    ball.vx = Math.abs(ball.vx);
    audio.beep(220, 0.03);
  } else if (ball.x > W - BALL) {
    ball.x = W - BALL;
    ball.vx = -Math.abs(ball.vx);
    audio.beep(220, 0.03);
  }

  ball.y += ball.vy * dt;
  brick = brickAt(ball);
  if (brick) {
    ball.y = ball.vy > 0 ? brick.y - BALL : brick.y + BRICK_H;
    ball.vy = -ball.vy;
    hitBrick(brick);
  }
  if (ball.y < HUD_H) {
    ball.y = HUD_H;
    ball.vy = Math.abs(ball.vy);
    audio.beep(220, 0.03);
  }

  // Schläger: Winkel aus dem Auftreffpunkt, dazu Impulsübertrag vom bewegten Schläger.
  const p = S.paddle;
  const bottom = ball.y + BALL;
  if (ball.vy > 0 && bottom >= PADDLE_Y && bottom <= PADDLE_Y + PADDLE_H + 3
      && ball.x + BALL > p.x && ball.x < p.x + PADDLE_W) {
    const offset = (ball.x + BALL / 2 - (p.x + PADDLE_W / 2)) / (PADDLE_W / 2);
    const angle = Math.max(-1, Math.min(1, offset)) * MAX_BOUNCE;
    ball.y = PADDLE_Y - BALL;
    ball.vx = ball.speed * Math.sin(angle) + p.v * MOMENTUM;
    ball.vy = -ball.speed * Math.cos(angle);
    audio.beep(300, 0.05);
  }

  if (S.mode !== 'play') return; // Level wurde in diesem Schritt geschafft
  normalize(ball);
  if (ball.y > H) loseLife();
}

function updateParticles(dt) {
  for (const q of S.particles) {
    q.vy += GRAVITY * dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
  }
  S.particles = S.particles.filter((q) => q.y < H);
}

function loseLife() {
  S.lives -= 1;
  audio.beep(200, 0.35, { slide: -150, type: 'sawtooth' });
  if (S.lives > 0) {
    resetBall();
    setMode('ready');
    return;
  }
  S.rank = scores.add(S.score);
  S.timer = 0.8; // kurze Sperre, damit ein Tastendruck aus dem Spiel nicht sofort neu startet
  setMode('gameover');
}

function levelCleared() {
  S.score += 100 * (S.level + 1);
  S.timer = 1.8;
  [523, 659, 784, 1047].forEach((f, i) => audio.beep(f, 0.09, { delay: i * 0.09 }));
  setMode('clear');
}

// --- Ablauf ------------------------------------------------------------------
function update(dt) {
  if (input.takeMute()) {
    audio.toggle();
    renderButtons();
  }
  const action = input.takeAction();
  const pause = input.takePause();

  switch (S.mode) {
    case 'title':
      if (action) newGame();
      break;
    case 'ready':
      updatePaddle(dt);
      stickBall();
      updateParticles(dt);
      if (action) launch();
      else if (pause) setMode('paused', 'ready');
      break;
    case 'play':
      updatePaddle(dt);
      updateBall(dt);
      updateParticles(dt);
      if (pause && S.mode === 'play') setMode('paused', 'play');
      break;
    case 'paused':
      // Eingaben verwerfen, damit der Schläger beim Fortsetzen nicht springt.
      input.takeDragDX();
      input.takeAbsX();
      if (pause || action) setMode(S.resume);
      break;
    case 'clear':
      updateParticles(dt);
      S.timer -= dt;
      if (S.timer <= 0) startLevel(S.level + 1);
      break;
    case 'gameover':
      updateParticles(dt);
      S.timer -= dt;
      if (action && S.timer <= 0) newGame();
      break;
  }
}

function setMode(mode, resume) {
  S.mode = mode;
  S.resume = resume;
  renderOverlay();
  renderButtons();
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && (S.mode === 'play' || S.mode === 'ready')) setMode('paused', S.mode);
});
el.pause.addEventListener('click', () => { input.pressPause(); el.pause.blur(); });
el.mute.addEventListener('click', () => { input.pressMute(); el.mute.blur(); });

// --- Darstellung -------------------------------------------------------------
const pad = (n, len) => String(n).padStart(len, '0');
const levelName = () => LEVELS[S.level % LEVELS.length].name;

function scoreTable() {
  const list = scores.load();
  if (!list.length) return '';
  const rows = list.map((s, i) => {
    const mark = S.mode === 'gameover' && S.rank === i + 1 ? ' class="new"' : '';
    return `<li${mark}>${i + 1}. ${pad(s, 6)}</li>`;
  });
  return `<p class="small">Bestenliste</p><ol>${rows.join('')}</ol>`;
}

function renderOverlay() {
  const o = el.overlay;
  o.className = '';
  switch (S.mode) {
    case 'title':
      o.className = 'dim';
      o.innerHTML = `<h1>Gitter&shy;brecher</h1>
        <p>Ein Teilchen. Ein Kristallgitter.</p>
        <p class="blink">Leertaste oder Tippen</p>
        <p class="small">← → oder ziehen: Schläger<br>P: Pause &nbsp; M: Ton</p>
        ${scoreTable()}`;
      break;
    case 'ready':
      o.className = 'hint';
      o.innerHTML = `<p>Level ${S.level + 1}: ${levelName()}</p><p class="blink">Leertaste oder Tippen</p>`;
      break;
    case 'paused':
      o.className = 'dim';
      o.innerHTML = '<h2>Pause</h2><p class="blink">Weiter mit P oder Tippen</p>';
      break;
    case 'clear':
      o.className = 'hint';
      o.innerHTML = `<h2>Gitter zerlegt!</h2><p>Bonus ${100 * (S.level + 1)}</p>`;
      break;
    case 'gameover':
      o.className = 'dim';
      o.innerHTML = `<h2>Spiel vorbei</h2>
        <p>Punkte ${pad(S.score, 6)}</p>
        ${S.rank === 1 ? '<p class="new">Neuer Rekord!</p>' : ''}
        ${scoreTable()}
        <p class="blink">Leertaste oder Tippen</p>`;
      break;
    default:
      o.innerHTML = '';
  }
}

function renderButtons() {
  el.pause.textContent = S.mode === 'paused' ? 'Weiter' : 'Pause';
  el.pause.disabled = !['play', 'ready', 'paused'].includes(S.mode);
  el.mute.textContent = audio.muted ? 'Ton: aus' : 'Ton: an';
}

const hudCache = {};
function setText(node, key, text) {
  if (hudCache[key] === text) return;
  hudCache[key] = text;
  node.textContent = text;
}

function renderHud() {
  const b = S.ball;
  setText(el.score, 'score', `Punkte ${pad(S.score, 6)}`);
  setText(el.best, 'best', `Rekord ${pad(Math.max(scores.best(), S.score), 6)}`);
  setText(el.level, 'level', `Level ${S.level + 1}  ${'●'.repeat(Math.max(0, S.lives))}`);
  const moving = S.mode === 'play' || (S.mode === 'paused' && S.resume === 'play');
  const theta = Math.round((Math.atan2(b.vx, -b.vy) * 180) / Math.PI);
  setText(el.physics, 'physics', moving ? `v ${Math.round(b.speed)} px/s  θ ${theta}°` : 'v 0 px/s');
}

function render() {
  ctx.fillStyle = PAL.black;
  ctx.fillRect(0, 0, W, H);

  // Trennlinie unter dem HUD
  ctx.fillStyle = PAL.blue;
  ctx.fillRect(0, HUD_H - 1, W, 1);

  if (S.mode !== 'title') {
    for (const b of S.bricks) {
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x, b.y, BRICK_W, BRICK_H);
      // Schattenkante unten und rechts
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(b.x, b.y + BRICK_H - 1, BRICK_W, 1);
      ctx.fillRect(b.x + BRICK_W - 1, b.y, 1, BRICK_H);
      if (b.solid) {
        ctx.fillStyle = PAL.black;
        for (let i = 3; i < BRICK_W - 2; i += 4) ctx.fillRect(b.x + i, b.y + 3, 2, 2);
      } else if (b.hp > 1) {
        ctx.fillStyle = PAL.white;
        ctx.fillRect(b.x + 2, b.y + 2, BRICK_W - 5, 1);
      }
    }

    for (const q of S.particles) {
      ctx.fillStyle = q.color;
      ctx.fillRect(Math.round(q.x), Math.round(q.y), 2, 2);
    }

    const px = Math.round(S.paddle.x);
    ctx.fillStyle = PAL.lightgrey;
    ctx.fillRect(px, PADDLE_Y, PADDLE_W, PADDLE_H);
    ctx.fillStyle = PAL.orange;
    ctx.fillRect(px, PADDLE_Y, 4, PADDLE_H);
    ctx.fillRect(px + PADDLE_W - 4, PADDLE_Y, 4, PADDLE_H);

    if (S.mode !== 'gameover' && S.mode !== 'clear') {
      ctx.fillStyle = PAL.white;
      ctx.fillRect(Math.round(S.ball.x), Math.round(S.ball.y), BALL, BALL);
    }
  }

  renderHud();
}

// --- Start -------------------------------------------------------------------
setMode('title');
createLoop({ update, render }).start();
