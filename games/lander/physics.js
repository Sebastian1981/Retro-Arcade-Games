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

// --- Gelände und Landung -----------------------------------------------------
// Das Gelände ist ein Linienzug aus Punkten [x, h], h = Höhe über dem unteren Feldrand.
// Die Plattform ist der waagerechte Abschnitt zwischen zwei aufeinanderfolgenden Punkten.

export const LIMITS = {
  sink: 30, // px/s, höchste Sinkgeschwindigkeit für eine geglückte Landung
  side: 15, // px/s, höchste Seitengeschwindigkeit
  tilt: (10 * Math.PI) / 180, // höchste Neigung
};

// Prüfpunkte der Fähre in ihren eigenen Koordinaten (Ursprung in der Mitte, y nach unten).
export const FEET = [{ x: -6, y: 8 }, { x: 6, y: 8 }];
export const HULL = [{ x: 0, y: -6 }, { x: -6, y: 0 }, { x: 6, y: 0 }];

// Geländehöhe an der Stelle x, linear zwischen den Punkten interpoliert.
export function terrainHeightAt(points, x) {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [x1, h1] = points[i];
    if (x <= x1) {
      const [x0, h0] = points[i - 1];
      return h0 + ((h1 - h0) * (x - x0)) / (x1 - x0);
    }
  }
  return points[points.length - 1][1];
}

// Die Plattform eines Geländes: { from, to, h }. padIndex ist der Index ihres linken Punkts.
export function padOf(points, padIndex) {
  return { from: points[padIndex][0], to: points[padIndex + 1][0], h: points[padIndex][1] };
}

// Rechnet einen Punkt aus den Koordinaten der Fähre in Feldkoordinaten um (Drehung, dann Verschiebung).
export function toWorld(ship, local) {
  const cos = Math.cos(ship.angle);
  const sin = Math.sin(ship.angle);
  return { x: ship.x + local.x * cos - local.y * sin, y: ship.y + local.x * sin + local.y * cos };
}

// Bringt einen Winkel in den Bereich (-π, π].
export function normalizeAngle(angle) {
  const a = angle % (2 * Math.PI);
  if (a > Math.PI) return a - 2 * Math.PI;
  if (a <= -Math.PI) return a + 2 * Math.PI;
  return a;
}

// Beurteilt die Lage der Fähre: 'flying', 'landed' oder 'crashed'.
// Geglückt ist die Landung nur, wenn ein Fuß den Boden berührt, beide Füße über der
// Plattform stehen, kein Rumpfpunkt den Boden berührt und alle drei Grenzwerte eingehalten sind.
// fieldWidth und fieldHeight: Größe des Felds, für den seitlichen Umlauf und die Umrechnung h → y.
export function judgeLanding(ship, points, padIndex, fieldWidth, fieldHeight) {
  const below = (p) => p.y >= fieldHeight - terrainHeightAt(points, wrapX(p.x, fieldWidth));
  const feet = FEET.map((f) => toWorld(ship, f));
  const hullTouches = HULL.some((h) => below(toWorld(ship, h)));
  const footTouches = feet.some(below);
  if (!hullTouches && !footTouches) return 'flying';

  const pad = padOf(points, padIndex);
  const onPad = feet.every((f) => f.x >= pad.from && f.x <= pad.to);
  const gentle = Math.abs(ship.vy) <= LIMITS.sink
    && Math.abs(ship.vx) <= LIMITS.side
    && Math.abs(normalizeAngle(ship.angle)) <= LIMITS.tilt;
  return !hullTouches && onPad && gentle ? 'landed' : 'crashed';
}
