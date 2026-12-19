// Spielschleife mit festem Physikschritt. Geteilt von allen Spielen, ohne Spielbezug.
export function createLoop({ update, render, step = 1 / 120 }) {
  let last = 0;
  let acc = 0;
  let raf = 0;

  function frame(now) {
    raf = requestAnimationFrame(frame);
    // Lange Pausen (Tab im Hintergrund) nicht nachholen.
    acc += Math.min((now - last) / 1000, 0.25);
    last = now;
    while (acc >= step) {
      update(step);
      acc -= step;
    }
    render();
  }

  return {
    start() {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    stop() {
      cancelAnimationFrame(raf);
    },
  };
}
