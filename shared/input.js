// Eingabe für Tastatur, Maus und Touch. Geteilt von allen Spielen, ohne Spielbezug.
// Liefert eine horizontale Achse (Tasten), eine absolute Zeigerposition (Maus),
// eine relative Ziehbewegung (Touch), einmalige Aktionen (Start, Pause, Ton),
// gehaltene Knöpfe (held), die von Tasten und von eingeblendeten Knöpfen bedient werden,
// einzelne Tastendrücke in ihrer Reihenfolge (takePresses) und Wischgesten (takeSwipe).
//
// bindings ordnet einem Knopfnamen Tasten zu, z. B. { thrust: ['ArrowUp', 'KeyW'] }.
// Eingeblendete Knöpfe sind Elemente mit data-hold="<name>" im Dokument.
const DEFAULT_BINDINGS = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
};
const SWIPE_DISTANCE = 20; // CSS-Pixel, ab denen eine Bewegung als Wisch zählt
const QUEUE_LIMIT = 8; // mehr Tastendrücke oder Wische werden nicht aufgehoben

export function createInput(canvas, logicalWidth, { bindings = {} } = {}) {
  const keys = new Set();
  const holds = { ...DEFAULT_BINDINGS, ...bindings };
  const virtual = new Set(); // Namen der gerade gedrückten eingeblendeten Knöpfe
  let absX = null;
  let dragDX = 0;
  let action = false;
  let pause = false;
  let mute = false;
  let touch = null; // { id, lastX, lastY, swipeX, swipeY, startT, moved }
  let presses = []; // Tasten-Codes in der Reihenfolge, in der sie gedrückt wurden
  let swipes = []; // Richtungen 'up' | 'down' | 'left' | 'right'

  const scale = () => canvas.getBoundingClientRect().width / logicalWidth;
  const toLogicalX = (clientX) => (clientX - canvas.getBoundingClientRect().left) / scale();
  const onButton = (e) => e.target instanceof Element && e.target.closest('button, a');

  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    keys.add(e.code);
    if (e.repeat) return;
    if (presses.length < QUEUE_LIMIT) presses.push(e.code);
    if (e.code === 'Space' || e.code === 'Enter') action = true;
    if (e.code === 'KeyP' || e.code === 'Escape') pause = true;
    if (e.code === 'KeyM') mute = true;
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  window.addEventListener('pointerdown', (e) => {
    if (onButton(e)) return;
    if (e.pointerType === 'mouse') {
      absX = toLogicalX(e.clientX);
      action = true;
    } else if (!touch) {
      touch = {
        id: e.pointerId, lastX: e.clientX, lastY: e.clientY,
        swipeX: e.clientX, swipeY: e.clientY, startT: e.timeStamp, moved: 0,
      };
    }
  });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') {
      absX = toLogicalX(e.clientX);
    } else if (touch && e.pointerId === touch.id) {
      const d = e.clientX - touch.lastX;
      touch.moved += Math.abs(d) + Math.abs(e.clientY - touch.lastY);
      touch.lastX = e.clientX;
      touch.lastY = e.clientY;
      dragDX += d / scale();

      // Wisch: ab SWIPE_DISTANCE gilt die größere der beiden Achsen. Danach zählt die Strecke
      // neu ab der aktuellen Stelle, sodass ein Finger ohne Absetzen mehrere Wische machen kann.
      const sx = e.clientX - touch.swipeX;
      const sy = e.clientY - touch.swipeY;
      if (Math.max(Math.abs(sx), Math.abs(sy)) >= SWIPE_DISTANCE) {
        const dir = Math.abs(sx) > Math.abs(sy) ? (sx > 0 ? 'right' : 'left') : (sy > 0 ? 'down' : 'up');
        if (swipes.length < QUEUE_LIMIT) swipes.push(dir);
        touch.swipeX = e.clientX;
        touch.swipeY = e.clientY;
      }
    }
  });
  const endTouch = (e) => {
    if (!touch || e.pointerId !== touch.id) return;
    // Kurzes Antippen ohne Ziehen zählt als Aktion.
    if (e.type === 'pointerup' && touch.moved < 10 && e.timeStamp - touch.startT < 400) action = true;
    touch = null;
  };
  window.addEventListener('pointerup', endTouch);
  window.addEventListener('pointercancel', endTouch);

  // Eingeblendete Knöpfe: Jeder fängt seinen eigenen Zeiger, dadurch funktionieren
  // mehrere Finger gleichzeitig (Multi-Touch) und ein Abrutschen lässt den Knopf los.
  for (const button of document.querySelectorAll('[data-hold]')) {
    const name = button.dataset.hold;
    const press = (e) => {
      e.preventDefault();
      // Kann fehlschlagen, wenn der Zeiger schon wieder weg ist; der Knopf funktioniert trotzdem.
      try { button.setPointerCapture(e.pointerId); } catch { /* ohne Zeigerfang weiter */ }
      virtual.add(name);
      button.classList.add('held');
    };
    const release = () => {
      virtual.delete(name);
      button.classList.remove('held');
    };
    button.addEventListener('pointerdown', press);
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
    button.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  // Die Knopfleiste zeigt sich nur auf Geräten mit Touch-Bedienung (siehe arcade.css).
  if (window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0) {
    document.body.classList.add('touch');
  }

  const held = (name) => virtual.has(name) || (holds[name] || []).some((code) => keys.has(code));

  const take = (get, reset) => () => {
    const v = get();
    reset();
    return v;
  };

  return {
    held,
    axis() {
      return (held('right') ? 1 : 0) - (held('left') ? 1 : 0);
    },
    takeAbsX: take(() => absX, () => { absX = null; }),
    takeDragDX: take(() => dragDX, () => { dragDX = 0; }),
    takeAction: take(() => action, () => { action = false; }),
    // Alle Tastendrücke seit dem letzten Aufruf, als Liste von Codes (z. B. 'ArrowUp').
    takePresses: take(() => presses, () => { presses = []; }),
    // Der älteste noch nicht abgeholte Wisch oder null.
    takeSwipe() {
      return swipes.shift() || null;
    },
    takePause: take(() => pause, () => { pause = false; }),
    takeMute: take(() => mute, () => { mute = false; }),
    pressPause() { pause = true; },
    pressMute() { mute = true; },
  };
}
