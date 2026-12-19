// Eingabe für Tastatur, Maus und Touch. Geteilt von allen Spielen, ohne Spielbezug.
// Liefert eine horizontale Achse (Tasten), eine absolute Zeigerposition (Maus),
// eine relative Ziehbewegung (Touch) und einmalige Aktionen (Start, Pause, Ton).
export function createInput(canvas, logicalWidth) {
  const keys = new Set();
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
    if (['ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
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

  const take = (get, reset) => () => {
    const v = get();
    reset();
    return v;
  };

  return {
    axis() {
      const left = keys.has('ArrowLeft') || keys.has('KeyA');
      const right = keys.has('ArrowRight') || keys.has('KeyD');
      return (right ? 1 : 0) - (left ? 1 : 0);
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
