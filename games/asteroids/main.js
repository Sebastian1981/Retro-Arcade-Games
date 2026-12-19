import { createLoop } from '../../shared/loop.js';
import { createInput } from '../../shared/input.js';
import { createAudio } from '../../shared/audio.js';
import { createHighscores } from '../../shared/highscores.js';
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
  best: document.getElementById('best'),
  level: document.getElementById('level'),
  physics: document.getElementById('physics'),
  overlay: document.getElementById('overlay'),
  pause: document.getElementById('btn-pause'),
  mute: document.getElementById('btn-mute'),
};

const input = createInput(canvas, W, {
  bindings: { thrust: ['ArrowUp', 'KeyW'], fire: ['Space'] },
});
const audio = createAudio();
const scores = createHighscores('rag.asteroids.scores');
const ROCK_TONES = [110, 165, 247]; // Tonhöhe je Brockengröße: groß tief, klein hoch

// --- Zustand -----------------------------------------------------------------
const S = {
  mode: 'title', // title | play | paused | dead | cleared | gameover
  resume: 'play', // Zustand, in den die Pause zurückkehrt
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
  hum: 0, // Zeit bis zum nächsten Ton des Triebwerks
  rank: 0, // Platz in der Bestenliste nach Spielende, 0 = nicht dabei
};

function newGame() {
  S.rank = 0;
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

  // Triebwerk: solange Schub anliegt, alle 70 ms ein kurzer tiefer Ton.
  S.hum -= dt;
  if (S.thrusting && S.hum <= 0) {
    audio.beep(70 + Math.random() * 20, 0.09, { type: 'sawtooth', volume: 0.04 });
    S.hum = 0.07;
  }

  S.cooldown -= dt;
  if (input.held('fire') && canFire(S.shots, S.cooldown)) {
    const fired = fireShot(S.ship);
    S.ship = fired.ship; // mit Rückstoß
    S.shots.push(fired.shot);
    S.cooldown = FIRE_INTERVAL;
    audio.beep(880, 0.06, { type: 'square', volume: 0.05, slide: -300 });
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
    audio.beep(ROCK_TONES[rock.size], 0.12, { type: 'triangle', volume: 0.12 });
  }
  S.shots = S.shots.filter((shot) => shot.life > 0);
}

function addScore(points) {
  const gained = extraShips(S.score, S.score + points);
  S.score += points;
  if (gained > 0 && S.ships < MAX_SHIPS) {
    [660, 880, 1320].forEach((f, i) => audio.beep(f, 0.08, { delay: i * 0.08 }));
  }
  S.ships = Math.min(MAX_SHIPS, S.ships + gained);
}

function hitShip() {
  if (S.invulnerable > 0) return;
  if (!S.rocks.some((rock) => circlesHit(S.ship, SHIP_RADIUS, rock, rock.radius, FIELD))) return;
  burst(S.ship, 16, PAL.cyan, 70);
  audio.beep(200, 0.6, { type: 'sawtooth', slide: -160, volume: 0.1 });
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
  if (input.takeMute()) {
    audio.toggle();
    renderButtons();
  }
  const action = input.takeAction();
  const pause = input.takePause();

  if (pause && (S.mode === 'play' || S.mode === 'cleared')) {
    S.resume = S.mode;
    setMode('paused');
    return;
  }

  switch (S.mode) {
    case 'title':
      if (action) newGame();
      break;
    case 'paused':
      if (pause) setMode(S.resume); // nur P oder der Knopf: Die Leertaste ist hier Feuer
      break;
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
        S.rank = scores.add(S.score);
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
  renderButtons();
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && (S.mode === 'play' || S.mode === 'cleared')) {
    S.resume = S.mode;
    setMode('paused');
  }
});
el.pause.addEventListener('click', () => { input.pressPause(); el.pause.blur(); });
el.mute.addEventListener('click', () => { input.pressMute(); el.mute.blur(); });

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

function scoreTable() {
  const list = scores.load();
  if (!list.length) return '';
  const rows = list.map((v, i) => {
    const mark = S.mode === 'gameover' && S.rank === i + 1 ? ' class="new"' : '';
    return `<li${mark}>${i + 1}. ${pad(v, 6)}</li>`;
  });
  return `<p class="small">Bestenliste</p><ol>${rows.join('')}</ol>`;
}

function renderButtons() {
  el.pause.textContent = S.mode === 'paused' ? 'Weiter' : 'Pause';
  el.pause.disabled = !['play', 'cleared', 'paused'].includes(S.mode);
  el.mute.textContent = audio.muted ? 'Ton: aus' : 'Ton: an';
}

function renderOverlay() {
  const o = el.overlay;
  o.className = 'hint';
  if (S.mode === 'title') {
    o.className = 'dim';
    o.innerHTML = `<h1>Trümmerfeld</h1>
      <p>Zerschieße alle Brocken. Nichts bremst dich außer Gegenschub.</p>
      <p class="blink">Leertaste oder Tippen</p>
      <p class="small">← → drehen &nbsp; Pfeil hoch: Schub<br>Leertaste: Feuer<br>
      P: Pause &nbsp; M: Ton</p>
      ${scoreTable()}`;
  } else if (S.mode === 'paused') {
    o.className = 'dim';
    o.innerHTML = '<h2>Pause</h2><p class="blink">Weiter mit P</p>';
  } else if (S.mode === 'cleared') {
    o.innerHTML = `<h2>Feld geräumt</h2><p>Level ${S.level + 1}</p>`;
  } else if (S.mode === 'gameover') {
    o.className = 'dim';
    o.innerHTML = `<h2>Spiel vorbei</h2>
      <p>Punkte ${pad(S.score, 6)}</p>
      ${S.rank === 1 ? '<p class="new">Neuer Rekord!</p>' : ''}
      ${scoreTable()}
      <p class="blink">Leertaste oder Tippen</p>`;
  } else {
    o.innerHTML = '';
  }
}

// Schreibt nur ins DOM, wenn sich der Text geändert hat.
const hudCache = {};
function setHud(node, key, text) {
  if (hudCache[key] === text) return;
  hudCache[key] = text;
  node.textContent = text;
}

// |v|: Tempo des Schiffs in px/s. Σp: Betrag des Gesamtimpulses aller Brocken (Masse mal px/s).
// Σp bleibt beim Teilen gleich und ändert sich nur, wenn ein kleiner Brocken verschwindet.
function renderHud() {
  setHud(el.score, 'score', `Punkte ${pad(S.score, 6)} ${'▲'.repeat(Math.max(0, S.ships))}`);
  setHud(el.best, 'best', `Rekord ${pad(Math.max(scores.best(), S.score), 6)}`);
  setHud(el.level, 'level', `Level ${S.level}`);
  const speed = Math.round(Math.hypot(S.ship.vx, S.ship.vy));
  setHud(el.physics, 'physics', `|v| ${speed} Σp ${Math.round(totalMomentum(S.rocks).magnitude)}`);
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
  const alive = ['play', 'cleared', 'paused'].includes(S.mode);
  const shipVisible = alive && !blinkOff;
  if (shipVisible) drawWrapped(S.ship, 13, drawShip);
  ctx.restore();

  renderHud();
}

// --- Start -------------------------------------------------------------------
setMode('title');
createLoop({ update, render }).start();
