// Reine Rechenlogik für Sinkflug: keine Zugriffe auf Canvas, DOM oder Zeit.
// Koordinaten: x nach rechts, y nach unten (vy > 0 heißt "sinkt").
// Winkel: 0 = Nase nach oben, positiv = im Uhrzeigersinn gedreht.

export const SCALE = 12; // px pro Meter: rechnet echte Werte (m/s²) in Spielwerte (px/s²) um
export const THRUST = 150; // px/s², Beschleunigung durch Schub entlang der Fährenachse
export const FUEL_RATE = 30; // Einheiten Treibstoff pro Sekunde Schub

// Ein Zeitschritt des Flugs. Kräfte: Schwerkraft nach unten, Schub entlang der Achse,
// Luftwiderstand proportional zur Geschwindigkeit (a = -k·v), Seitenwind.
// Halb-implizites Euler-Verfahren: erst die Geschwindigkeit, dann mit der neuen
// Geschwindigkeit den Ort. Das bleibt bei festem Zeitschritt stabiler als das einfache Verfahren.
export function stepShip(ship, { thrusting, gravity, drag = 0, wind = 0, dt }) {
  const push = thrusting ? THRUST : 0;
  const ax = wind - drag * ship.vx + push * Math.sin(ship.angle);
  const ay = gravity - drag * ship.vy - push * Math.cos(ship.angle);
  const vx = ship.vx + ax * dt;
  const vy = ship.vy + ay * dt;
  return { ...ship, vx, vy, x: ship.x + vx * dt, y: ship.y + vy * dt };
}

// Treibstoff nach einem Zeitschritt. Fällt nie unter 0.
export function burnFuel(fuel, thrusting, dt) {
  return thrusting ? Math.max(0, fuel - FUEL_RATE * dt) : fuel;
}

// Seitlicher Umlauf: x liegt danach in [0, width).
export function wrapX(x, width) {
  return ((x % width) + width) % width;
}
