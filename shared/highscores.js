// Lokale Bestenliste in localStorage. Geteilt von allen Spielen, ohne Spielbezug.
// Hinweis: lokal gespeicherte Werte sind vom Besucher fälschbar.
export function createHighscores(key, max = 5) {
  function load() {
    try {
      const list = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(list) ? list.filter(Number.isFinite).slice(0, max) : [];
    } catch {
      return [];
    }
  }

  // Trägt den Wert ein und liefert den Rang (1 = bester) oder 0, wenn er nicht in die Liste kommt.
  function add(score) {
    if (score <= 0) return 0;
    const list = load();
    list.push(score);
    list.sort((a, b) => b - a);
    const top = list.slice(0, max);
    const rank = top.indexOf(score) + 1;
    try {
      localStorage.setItem(key, JSON.stringify(top));
    } catch { /* nicht speicherbar */ }
    return rank;
  }

  return { load, add, best: () => load()[0] || 0 };
}
