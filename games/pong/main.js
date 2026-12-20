import { createLoop } from '../../shared/loop.js';
import { createInput } from '../../shared/input.js';
import { createAudio } from '../../shared/audio.js';
import { createHighscores } from '../../shared/highscores.js';
import { PAL } from '../../shared/palette.js';
import {
  normalize, paddleBounce, reflectWalls, recordSample, delayedValue, opponentStep, opponentTarget, aimOffset, rallySpeed,
} from './physics.js';
import { levelParams, WIN_POINTS, OPPONENTS } from './levels.js';

// --- Konstanten (logische Pixel) ---------------------------------------------
const W = 240;
const H = 320;
const HUD_H = 24;
const PADDLE_W = 36;
const PADDLE_H = 8; // 50 % dicker als zuerst (5), damit er auf dem Handy über den Finger hinausragt
const PLAYER_Y = 297; // eigener Schläger unten (Oberkante; die Unterkante bleibt bei 305)
const OPPONENT_Y = 40; // Schläger des Computers oben
const PADDLE_SPEED = 230; // px/s mit Tasten
const BALL = 4;
const SERVE_DELAY = 1; // s Pause vor dem Aufschlag
const UP = -1; // Flugrichtung zum Gegner
const DOWN = 1; // Flugrichtung zum Spieler

// --- DOM ---------------------------------------------------------------------
const canvas = document.getElementById('screen');
const ctx = canvas.getContext('2d');
const el = {
  score: document.getElementById('score'),
  best: document.getElementById('best'),
  level: document.getElementById('level'),
  physics: document.getElementById('physics'),
  overlay: document.getElementById('overlay'),
  pause: document.getElementById('btn-pause'),
  mute: document.getElementById('btn-mute'),
};

const input = createInput(canvas, W);
const audio = createAudio();
// Eine Bestenliste je Gegner. Der Verfolger behält den alten Schlüssel, damit vorhandene Einträge gelten.
const scoreLists = ['rag.pong.scores', 'rag.pong.scores.2', 'rag.pong.scores.3'].map((key) => createHighscores(key));
const scores = () => scoreLists[S.opponentType];

// Die zuletzt gewählte Nummer des Gegners (1–3) bleibt über das Neuladen hinaus gemerkt.
const OPPONENT_KEY = 'rag.pong.opponent';
function loadOpponentType() {
  try {
    const n = Number(localStorage.getItem(OPPONENT_KEY));
    return Number.isInteger(n) && n >= 1 && n <= OPPONENTS.length ? n - 1 : 0;
  } catch {
    return 0;
  }
}

// --- Zustand -----------------------------------------------------------------
const centered = () => ({ x: (W - PADDLE_W) / 2, v: 0 });
const S = {
  mode: 'title', // title | play | paused | roundwon | gameover
  level: 0, // fortlaufend ab 0
  opponentType: loadOpponentType(), // Index in OPPONENTS: welcher Gegner oben spielt
  aim: null, // x-Wert, an dem der Vorausdenker das Teilchen erwartet; null = keine Marke
  aimOffset: 0, // sein Irrtum beim laufenden Schlag in px, einmal pro Schlag gewürfelt
  params: levelParams(0),
  score: 0, // Wertung für die Bestenliste
  points: { player: 0, opponent: 0 }, // Punktestand der laufenden Runde
  player: centered(),
  opponent: centered(),
  ball: { x: 0, y: 0, vx: 0, vy: 0, speed: 0 },
  serveTimer: 0,
  serveDir: DOWN,
  time: 0, // Spielzeit in s, Zeitstempel für die Beobachtungen des Gegners
  seen: [], // Verlauf dessen, was der Gegner beobachtet: { t, value: { x, y, vx, vy, approaching } }
  timer: 0,
  rank: 0, // Platz in der Bestenliste nach Spielende, 0 = nicht dabei
};
// Zum Testen im Browser: mit ?debug in der Adresse ist der Zustand unter window.__state lesbar.
if (new URLSearchParams(location.search).has('debug')) window.__state = S;

// --- Ablauf: Spiel, Runde, Aufschlag ------------------------------------------
// Wählt den Gegner (Index in OPPONENTS). Nur auf dem Startbildschirm möglich.
function chooseOpponent(index) {
  if (S.mode !== 'title' || !OPPONENTS[index]) return;
  S.opponentType = index;
  try {
    localStorage.setItem(OPPONENT_KEY, String(index + 1));
  } catch { /* nicht speicherbar */ }
  renderOverlay();
}

function newGame() {
  S.score = 0;
  S.rank = 0;
  startLevel(0);
}

function startLevel(level) {
  S.level = level;
  S.params = levelParams(level);
  S.points = { player: 0, opponent: 0 };
  prepareServe(DOWN); // der erste Aufschlag einer Runde geht zum Spieler
  setMode('play');
}

// Legt das Teilchen in die Feldmitte. Es startet nach SERVE_DELAY in Richtung dir.
function prepareServe(dir) {
  const ball = S.ball;
  ball.x = (W - BALL) / 2;
  ball.y = (OPPONENT_Y + PADDLE_H + PLAYER_Y - BALL) / 2;
  ball.vx = 0;
  ball.vy = 0;
  ball.speed = S.params.speed; // nach jedem Punkt gilt wieder das Grundtempo
  S.serveTimer = SERVE_DELAY;
  S.serveDir = dir;
  S.seen.length = 0; // neuer Ballwechsel: alte Beobachtungen gelten nicht mehr
  S.aim = null;
  S.aimOffset = 0;
}

function serve() {
  const angle = (Math.random() - 0.5) * 0.6;
  const v = normalize(Math.sin(angle), S.serveDir * Math.cos(angle), S.ball.speed);
  S.ball.vx = v.vx;
  S.ball.vy = v.vy;
  rollAimOffset();
  audio.beep(440, 0.05);
}

// Reaktionszeit des gewählten Gegners im laufenden Level.
const reactionTime = () => S.params.reaction * OPPONENTS[S.opponentType].reactionFactor;

// Würfelt den Irrtum des Gegners für den Schlag, der gerade begonnen hat. Er gilt, bis das
// Teilchen wieder geschlagen wird; der Gegner sieht ihn wie alles andere erst nach τ.
function rollAimOffset() {
  const { aimError } = OPPONENTS[S.opponentType];
  S.aimOffset = aimOffset({
    y: S.ball.y, vx: S.ball.vx, vy: S.ball.vy, lineY: OPPONENT_Y + PADDLE_H,
    error: (Math.random() * 2 - 1) * aimError,
  });
}

// winner: 'player' oder 'opponent'. Der nächste Aufschlag geht zu dem, der den Punkt abgegeben hat.
function scorePoint(winner) {
  S.points[winner] += 1;
  if (winner === 'player') {
    S.score += 10 * (S.level + 1);
    audio.beep(660, 0.08);
    audio.beep(880, 0.1, { delay: 0.08 });
  } else {
    audio.beep(200, 0.3, { slide: -120, type: 'sawtooth' });
  }

  if (S.points[winner] < WIN_POINTS) {
    prepareServe(winner === 'player' ? UP : DOWN);
    return;
  }
  if (winner === 'player') {
    S.score += 100 * (S.level + 1);
    S.timer = 2;
    [523, 659, 784, 1047].forEach((f, i) => audio.beep(f, 0.09, { delay: 0.2 + i * 0.09 }));
    setMode('roundwon');
  } else {
    S.rank = scores().add(S.score);
    S.timer = 0.8; // kurze Sperre, damit ein Tastendruck aus dem Spiel nicht sofort neu startet
    setMode('gameover');
  }
}

// --- Bewegung ----------------------------------------------------------------
// Drei Eingabewege wirken auf dieselbe Position: Tasten (Tempo), Touch (relative
// Ziehstrecke) und Maus (absolute Position). v wird für den Impulsübertrag gebraucht.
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

// Der Gegner beobachtet in jedem Schritt, wo das Teilchen ist und wohin es fliegt.
// Er handelt aber nach dem Stand von vor τ Sekunden: Fliegt es (nach diesem alten
// Stand) auf ihn zu, fährt er zu seinem Ziel, sonst zurück zur Mitte. Das Ziel hängt
// vom gewählten Gegner ab: die alte Position oder der daraus berechnete Auftreffpunkt.
function updateOpponent(dt) {
  const o = S.opponent;
  const ball = S.ball;
  const type = OPPONENTS[S.opponentType];
  const { opponentSpeed } = S.params;
  const reaction = reactionTime();
  if (S.serveTimer <= 0) {
    recordSample(S.seen, S.time, {
      x: ball.x + BALL / 2, y: ball.y, vx: ball.vx, vy: ball.vy, approaching: ball.vy < 0, offset: S.aimOffset,
    }, reaction);
  }
  const seen = delayedValue(S.seen, S.time, reaction);
  const targetCenter = opponentTarget({
    seen, predicts: type.predicts, maxBounces: type.maxBounces,
    lineY: OPPONENT_Y + PADDLE_H, min: BALL / 2, max: W - BALL / 2, center: W / 2,
    correctionY: OPPONENT_Y + PADDLE_H + (PLAYER_Y - OPPONENT_Y - PADDLE_H) * type.correctFrom,
  });
  S.aim = type.predicts && seen && seen.approaching ? targetCenter : null;
  const before = o.x;
  o.x = opponentStep({
    x: o.x, targetX: targetCenter - PADDLE_W / 2, maxSpeed: opponentSpeed * type.speedFactor, dt,
    min: 0, max: W - PADDLE_W,
  });
  o.v = o.v * 0.85 + ((o.x - before) / dt) * 0.15;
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
  if (wall.hit) audio.beep(220, 0.03);

  // Schläger treffen nur, wenn das Teilchen auf sie zufliegt und ihre Vorderkante gerade erreicht hat.
  const overlapsX = (paddle) => ball.x + BALL > paddle.x && ball.x < paddle.x + PADDLE_W;
  const bottom = ball.y + BALL;
  if (ball.vy > 0 && bottom >= PLAYER_Y && bottom <= PLAYER_Y + PADDLE_H + 3 && overlapsX(S.player)) {
    ball.y = PLAYER_Y - BALL;
    bounceOff(S.player, UP);
    audio.beep(300, 0.05);
  }
  const opponentFront = OPPONENT_Y + PADDLE_H;
  if (ball.vy < 0 && ball.y <= opponentFront && ball.y >= OPPONENT_Y - 3 && overlapsX(S.opponent)) {
    ball.y = opponentFront;
    bounceOff(S.opponent, DOWN);
    audio.beep(260, 0.05);
  }

  // An einem Schläger vorbei: Punkt für die andere Seite.
  if (ball.y > H) scorePoint('opponent');
  else if (ball.y + BALL < HUD_H) scorePoint('player');
}

// direction: UP = danach nach oben (eigener Schläger), DOWN = nach unten (Gegner).
// Jeder Schlägertreffer macht den Ballwechsel etwas schneller.
function bounceOff(paddle, direction) {
  const ball = S.ball;
  ball.speed = rallySpeed(ball.speed, S.params.speed);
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
  rollAimOffset();
}

function update(dt) {
  if (input.takeMute()) {
    audio.toggle();
    renderButtons();
  }
  const action = input.takeAction();
  const pause = input.takePause();
  const presses = input.takePresses(); // immer abholen, damit sich nichts aus dem Spiel aufstaut

  switch (S.mode) {
    case 'title':
      // Tasten 1–3 wählen den Gegner.
      for (const code of presses) {
        const digit = /^(?:Digit|Numpad)([1-9])$/.exec(code);
        if (digit) chooseOpponent(Number(digit[1]) - 1);
      }
      if (action) newGame();
      break;
    case 'play':
      S.time += dt; // die Spielzeit steht in der Pause still, damit der Gegner nichts "verschläft"
      updatePlayer(dt);
      updateOpponent(dt);
      updateBall(dt);
      if (pause && S.mode === 'play') setMode('paused');
      break;
    case 'paused':
      // Eingaben verwerfen, damit der Schläger beim Fortsetzen nicht springt.
      input.takeDragDX();
      input.takeAbsX();
      if (pause || action) setMode('play');
      break;
    case 'roundwon':
      updatePlayer(dt);
      S.timer -= dt;
      if (S.timer <= 0) startLevel(S.level + 1);
      break;
    case 'gameover':
      S.timer -= dt;
      if (action && S.timer <= 0) setMode('title'); // zurück zur Auswahl des Gegners
      break;
  }
}

function setMode(mode) {
  S.mode = mode;
  renderOverlay();
  renderButtons();
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && S.mode === 'play') setMode('paused');
});
el.pause.addEventListener('click', () => { input.pressPause(); el.pause.blur(); });
el.mute.addEventListener('click', () => { input.pressMute(); el.mute.blur(); });
// Knöpfe zur Wahl des Gegners auf dem Startbildschirm. Sie werden mit dem Overlay neu
// erzeugt, deshalb hört das Overlay selbst zu.
el.overlay.addEventListener('click', (e) => {
  const button = e.target.closest('button[data-opponent]');
  if (button) chooseOpponent(Number(button.dataset.opponent));
});

// --- Darstellung -------------------------------------------------------------
const pad = (n, len) => String(n).padStart(len, '0');

function scoreTable() {
  const list = scores().load();
  if (!list.length) return '';
  const rows = list.map((s, i) => {
    const mark = S.mode === 'gameover' && S.rank === i + 1 ? ' class="new"' : '';
    return `<li${mark}>${i + 1}. ${pad(s, 6)}</li>`;
  });
  return `<p class="small">Bestenliste ${OPPONENTS[S.opponentType].name}</p><ol>${rows.join('')}</ol>`;
}

function renderButtons() {
  el.pause.textContent = S.mode === 'paused' ? 'Weiter' : 'Pause';
  el.pause.disabled = !['play', 'paused'].includes(S.mode);
  el.mute.textContent = audio.muted ? 'Ton: aus' : 'Ton: an';
}

function opponentButtons() {
  return OPPONENTS.map((o, i) => {
    const sel = i === S.opponentType;
    return `<button type="button" data-opponent="${i}" aria-pressed="${sel}"${sel ? ' class="sel"' : ''}>${i + 1} ${o.name}</button>`;
  }).join('');
}

function renderOverlay() {
  const o = el.overlay;
  o.className = '';
  switch (S.mode) {
    case 'title':
      o.className = 'dim';
      o.innerHTML = `<h1>Impuls&shy;duell</h1>
        <p class="small">Gegner wählen (1–3)</p>
        <div class="choices">${opponentButtons()}</div>
        <p class="hint-line">${OPPONENTS[S.opponentType].hint}</p>
        <p class="blink">Leertaste oder Tippen</p>
        <p class="small">← → oder ziehen: Schläger<br>P: Pause &nbsp; M: Ton</p>
        ${scoreTable()}`;
      break;
    case 'paused':
      o.className = 'dim';
      o.innerHTML = '<h2>Pause</h2><p class="blink">Weiter mit P oder Tippen</p>';
      break;
    case 'roundwon':
      o.className = 'hint';
      o.innerHTML = `<h2>Runde gewonnen!</h2><p>Bonus ${100 * (S.level + 1)}</p>`;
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

const hudCache = {};
function setText(node, key, text) {
  if (hudCache[key] === text) return;
  hudCache[key] = text;
  node.textContent = text;
}

function renderHud() {
  setText(el.score, 'score', `Punkte ${pad(S.score, 6)}`);
  setText(el.best, 'best', `Rekord ${pad(Math.max(scores().best(), S.score), 6)}`);
  const name = OPPONENTS[S.opponentType].name;
  setText(el.level, 'level', `L${S.level + 1}  Du ${S.points.player} : ${S.points.opponent} ${name}`);
  // v: Betrag der Geschwindigkeit des Teilchens, τ: Reaktionszeit des Gegners
  const v = S.serveTimer > 0 || S.mode === 'title' ? 0 : Math.round(S.ball.speed);
  setText(el.physics, 'physics', `v ${v} px/s  τ ${Math.round(reactionTime() * 1000)} ms`);
}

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
  // Marke des Vorausdenkers: Hier erwartet er das Teilchen.
  if (S.aim !== null && (S.mode === 'play' || S.mode === 'paused')) {
    ctx.fillStyle = PAL.yellow;
    ctx.fillRect(Math.round(S.aim) - 2, OPPONENT_Y - 5, 4, 2);
  }
  drawPaddle(S.player, PLAYER_Y, PAL.cyan);

  if (S.mode === 'play' || S.mode === 'paused') {
    ctx.fillStyle = PAL.white;
    ctx.fillRect(Math.round(S.ball.x), Math.round(S.ball.y), BALL, BALL);
  }

  renderHud();
}

// --- Start -------------------------------------------------------------------
setMode('title');
createLoop({ update, render }).start();

// Zum Testen im Browser: __step(n) spult n Physikschritte (je 1/120 s) sofort vor.
if (window.__state) {
  window.__step = (n = 1) => {
    for (let i = 0; i < n; i += 1) update(1 / 120);
    render();
  };
}
