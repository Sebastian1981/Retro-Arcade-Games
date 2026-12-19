import { createLoop } from '../../shared/loop.js';
import { createInput } from '../../shared/input.js';
import { PAL } from '../../shared/palette.js';
import {
  stepShip, burnFuel, wrapX, judgeLanding, terrainHeightAt, padOf, SCALE, FEET,
} from './physics.js';
import { levelFor, landingScore, START_SHIPS } from './levels.js';

// Stand: Schritt 4 des Plans in SPEC.md. Fünf Level, drei Fähren und Wertung.
// Noch ohne Startbildschirm, Pause, Ton und Bestenliste (Schritt 5).

// --- Konstanten (logische Pixel) ---------------------------------------------
const W = 240;
const H = 320;
const HUD_H = 24;
const TURN_RATE = Math.PI; // 180°/s
const START = { x: 40, y: 50, vx: 25, vy: 0, angle: 0 };
const FOOT_Y = FEET[0].y; // Abstand der Füße unter der Fährenmitte

// --- DOM ---------------------------------------------------------------------
const canvas = document.getElementById('screen');
const ctx = canvas.getContext('2d');
const el = {
  score: document.getElementById('score'),
  level: document.getElementById('level'),
  fuel: document.getElementById('fuel'),
  physics: document.getElementById('physics'),
  overlay: document.getElementById('overlay'),
};

const input = createInput(canvas, W, {
  bindings: { thrust: ['ArrowUp', 'KeyW', 'Space'] },
});

// --- Zustand -----------------------------------------------------------------
// angle: 0 = Nase nach oben, positiv = im Uhrzeigersinn gedreht.
const S = {
  mode: 'fly', // fly | landed | crashed | gameover
  n: 0, // fortlaufende Levelnummer ab 0
  level: levelFor(0),
  ships: START_SHIPS,
  score: 0,
  gained: 0, // Punkte der letzten Landung, für die Anzeige
  ship: { ...START },
  fuel: 0,
  thrusting: false,
  debris: [],
  timer: 0,
};
// Zum Testen im Browser: mit ?debug in der Adresse ist der Zustand unter window.__state lesbar,
// und window.__step(n) spult n Physikschritte vor, unabhängig von der Bildrate.
if (new URLSearchParams(location.search).has('debug')) {
  window.__state = S;
  window.__step = (n = 1) => {
    for (let i = 0; i < n; i++) update(1 / 120);
    render();
  };
}

function newGame() {
  S.score = 0;
  S.ships = START_SHIPS;
  startLevel(0);
}

function startLevel(n) {
  S.n = n;
  S.level = levelFor(n);
  startFlight();
}

// Beginnt den Flug im aktuellen Level neu, mit vollem Tank.
function startFlight() {
  S.ship = { ...START };
  S.fuel = S.level.fuel;
  S.thrusting = false;
  S.debris = [];
  setMode('fly');
}

// --- Ablauf ------------------------------------------------------------------
function updateFlight(dt) {
  const { g, drag, wind, terrain, pad } = S.level;
  S.ship.angle += input.axis() * TURN_RATE * dt;
  S.thrusting = input.held('thrust') && S.fuel > 0; // leerer Tank: kein Schub
  S.fuel = burnFuel(S.fuel, S.thrusting, dt);
  S.ship = stepShip(S.ship, { thrusting: S.thrusting, gravity: g * SCALE, drag, wind, dt });
  S.ship.x = wrapX(S.ship.x, W);

  const verdict = judgeLanding(S.ship, terrain, pad, W, H);
  if (verdict === 'landed') land();
  else if (verdict === 'crashed') crash();
}

function land() {
  S.gained = landingScore(S.n, S.fuel, S.ship.vy);
  S.score += S.gained;
  // Sauber auf die Plattform stellen.
  S.ship.y = H - padOf(S.level.terrain, S.level.pad).h - FOOT_Y;
  S.ship.angle = 0;
  S.ship.vx = 0;
  S.ship.vy = 0;
  S.thrusting = false;
  S.timer = 2;
  setMode('landed');
}

function crash() {
  // Trümmer erben einen Teil der Fluggeschwindigkeit und fallen mit der Schwerkraft des Levels.
  for (let i = 0; i < 14; i++) {
    S.debris.push({
      x: S.ship.x + (Math.random() - 0.5) * 10,
      y: S.ship.y + (Math.random() - 0.5) * 10,
      vx: S.ship.vx * 0.4 + (Math.random() - 0.5) * 80,
      vy: -Math.abs(S.ship.vy) * 0.3 - Math.random() * 50,
      color: i % 3 ? PAL.lightgrey : PAL.orange,
    });
  }
  S.thrusting = false;
  S.ships -= 1;
  S.timer = 2;
  setMode('crashed');
}

function updateDebris(dt) {
  const gravity = S.level.g * SCALE;
  for (const d of S.debris) {
    d.vy += gravity * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    const ground = H - terrainHeightAt(S.level.terrain, wrapX(d.x, W));
    if (d.y > ground) { // bleibt liegen
      d.y = ground;
      d.vx = 0;
      d.vy = 0;
    }
  }
}

function update(dt) {
  const action = input.takeAction();

  switch (S.mode) {
    case 'fly':
      updateFlight(dt);
      break;
    case 'landed':
      S.timer -= dt;
      if (S.timer <= 0) startLevel(S.n + 1);
      break;
    case 'crashed':
      updateDebris(dt);
      S.timer -= dt;
      if (S.timer > 0) break;
      if (S.ships > 0) {
        startFlight(); // dasselbe Level noch einmal
      } else {
        S.timer = 0.8; // kurze Sperre, damit ein Tastendruck aus dem Flug nicht sofort neu startet
        setMode('gameover');
      }
      break;
    case 'gameover':
      updateDebris(dt);
      S.timer -= dt;
      if (action && S.timer <= 0) newGame();
      break;
  }
}

function setMode(mode) {
  S.mode = mode;
  renderOverlay();
}

// --- Darstellung -------------------------------------------------------------
const pad = (n, len) => String(n).padStart(len, '0');

function renderOverlay() {
  const o = el.overlay;
  o.className = 'hint';
  if (S.mode === 'landed') {
    o.innerHTML = `<h2>Gelandet!</h2><p>+${S.gained} Punkte</p>`;
  } else if (S.mode === 'crashed') {
    o.innerHTML = '<h2>Absturz</h2>';
  } else if (S.mode === 'gameover') {
    o.className = 'dim';
    o.innerHTML = `<h2>Spiel vorbei</h2><p>Punkte ${pad(S.score, 6)}</p>
      <p class="blink">Leertaste oder Tippen</p>`;
  } else {
    o.innerHTML = '';
  }
}

// Höhe der Füße über dem Boden direkt unter der Fähre, in px.
function altitude() {
  const ground = H - terrainHeightAt(S.level.terrain, wrapX(S.ship.x, W));
  return Math.max(0, ground - (S.ship.y + FOOT_Y));
}

function renderHud() {
  el.score.textContent = `Punkte ${pad(S.score, 6)} ${'▲'.repeat(Math.max(0, S.ships))}`;
  el.level.textContent = `${S.n + 1} ${S.level.name}`;
  el.fuel.textContent = `Tank ${Math.ceil(S.fuel)}`;
  const m = (px) => (px / SCALE).toFixed(1);
  el.physics.textContent = `h ${Math.round(altitude() / SCALE)} vx ${m(S.ship.vx)} vy ${m(S.ship.vy)}`;
}

function drawTerrain() {
  const { terrain, pad } = S.level;
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (const [x, h] of terrain) ctx.lineTo(x, H - h);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fillStyle = PAL.darkgrey;
  ctx.fill();

  ctx.strokeStyle = PAL.grey;
  ctx.lineWidth = 1;
  ctx.beginPath();
  terrain.forEach(([x, h], i) => (i ? ctx.lineTo(x, H - h) : ctx.moveTo(x, H - h)));
  ctx.stroke();

  const p = padOf(terrain, pad);
  ctx.fillStyle = PAL.lightgreen;
  ctx.fillRect(p.from, H - p.h - 1, p.to - p.from, 2);
}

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

function render() {
  ctx.fillStyle = PAL.black;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = PAL.blue;
  ctx.fillRect(0, HUD_H - 1, W, 1);

  drawTerrain();

  for (const d of S.debris) {
    ctx.fillStyle = d.color;
    ctx.fillRect(Math.round(d.x), Math.round(d.y) - 1, 2, 2);
  }

  if (S.mode === 'fly' || S.mode === 'landed') {
    if (S.ship.y < HUD_H + 8) {
      drawAltitudeMarker();
    } else {
      drawShip(S.ship, S.thrusting);
      // Nahe am Rand zusätzlich auf der anderen Seite zeichnen, damit der Umlauf nicht springt.
      if (S.ship.x < 10) drawShip({ ...S.ship, x: S.ship.x + W }, S.thrusting);
      if (S.ship.x > W - 10) drawShip({ ...S.ship, x: S.ship.x - W }, S.thrusting);
    }
  }

  renderHud();
}

// --- Start -------------------------------------------------------------------
newGame();
createLoop({ update, render }).start();
