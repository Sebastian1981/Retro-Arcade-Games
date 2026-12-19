// Eingabe für Tastatur, Maus und Touch. Geteilt von allen Spielen, ohne Spielbezug.
// Liefert eine horizontale Achse (Tasten), eine absolute Zeigerposition (Maus),
// eine relative Ziehbewegung (Touch), einmalige Aktionen (Start, Pause, Ton) und
// gehaltene Knöpfe (held), die von Tasten und von eingeblendeten Knöpfen bedient werden.
//
// bindings ordnet einem Knopfnamen Tasten zu, z. B. { thrust: ['ArrowUp', 'KeyW'] }.
// Eingeblendete Knöpfe sind Elemente mit data-hold="<name>" im Dokument.
const DEFAULT_BINDINGS = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
};

export function createInput(canvas, logicalWidth, { bindings = {} } = {}) {
  const keys = new Set();
  const holds = { ...DEFAULT_BINDINGS, ...bindings };
  const virtual = new Set(); // Namen der gerade gedrückten eingeblendeten Knöpfe
  let absX = null;
  let dragDX = 0;
  let action = false;
  let pause = false;
  let mute = false;
  let touch = null; // { id, lastX, startX, startT, moved }

  const scale = () => canvas.getBoundingClientRect().width / logicalWidth;
  const toLogicalX = (clientX) => (clientX - canvas.getBoundingClientRect().left) / scale();
  const onButton = (e) => e.target instanceof Element && e.target.closest('button, a');

  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    keys.add(e.code);
    if (e.repeat) return;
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
      touch = { id: e.pointerId, lastX: e.clientX, startT: e.timeStamp, moved: 0 };
    }
  });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') {
      absX = toLogicalX(e.clientX);
    } else if (touch && e.pointerId === touch.id) {
      const d = e.clientX - touch.lastX;
      touch.lastX = e.clientX;
      touch.moved += Math.abs(d);
      dragDX += d / scale();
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
    takePause: take(() => pause, () => { pause = false; }),
    takeMute: take(() => mute, () => { mute = false; }),
    pressPause() { pause = true; },
    pressMute() { mute = true; },
  };
}
