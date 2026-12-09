// Browser-side helpers that play the timing minigames by reading their canvases.
window.BOT = (function () {
  const key = (type) => window.dispatchEvent(new KeyboardEvent(type, { code: 'Space', key: ' ', bubbles: true }));
  const tap = () => { key('keydown'); setTimeout(() => key('keyup'), 60); };
  const px = (cv, x, y) => cv.getContext('2d').getImageData(x, y, 1, 1).data;
  const row = (cv, y) => cv.getContext('2d').getImageData(0, y, cv.width, 1).data;
  const near = (d, i, r, g, b, tol = 8) => Math.abs(d[i] - r) <= tol && Math.abs(d[i + 1] - g) <= tol && Math.abs(d[i + 2] - b) <= tol;
  const findX = (d, r, g, b, tol) => { const out = []; for (let i = 0; i < d.length; i += 4) if (near(d, i, r, g, b, tol)) out.push(i / 4); return out; };
  let stopAll = false;
  function every(fn, ms = 16) { const id = setInterval(() => { if (stopAll) return clearInterval(id); try { if (fn() === false) clearInterval(id); } catch (e) { clearInterval(id); } }, ms); return id; }
  const cv = (id) => document.getElementById(id);

  // nail/screw fastening (fx-canvas)
  function fasten() {
    let cool = 0, holdingSince = 0;
    every(() => {
      const c = cv('fx-canvas'); if (!c) return;
      if (cool > 0) { cool--; return; }
      const title = (document.getElementById('fx-title') || {}).textContent || '';
      if (/nail/i.test(title)) {
        const green = findX(row(c, 27), 0x59, 0xb2, 0x5c, 10);
        const white = findX(row(c, 14), 255, 255, 255, 4);
        if (green.length && white.length) {
          const g0 = Math.min(...green), g1 = Math.max(...green), m = (white[0] + white[white.length - 1]) / 2;
          const pad = (g1 - g0) * 0.2;
          if (m > g0 + pad && m < g1 - pad) { tap(); cool = 12; }
        }
      } else if (/screw/i.test(title)) {
        if (!holdingSince) { key('keydown'); holdingSince = performance.now(); return; }
        const green = findX(row(c, 27), 0x59, 0xb2, 0x5c, 10);
        const white = findX(row(c, 14), 255, 255, 255, 4);
        if (green.length && white.length) {
          const g0 = Math.min(...green), g1 = Math.max(...green), m = (white[0] + white[white.length - 1]) / 2;
          if (m > (g0 + g1) / 2) { key('keyup'); holdingSince = 0; cool = 50; }
        }
      }
    });
  }
  // finishing games (fg-cv)
  function finish() {
    let cool = 0, glueHeld = false, lastScrub = 0;
    every(() => {
      const c = cv('fg-cv'); if (!c) return;               // keep waiting: the next finishing game reuses the id
      const title = (c.parentElement.querySelector('strong') || {}).textContent || '';
      if (cool > 0) { cool--; return; }
      if (/Dry-fit/.test(title)) {
        if (findX(row(c, 113), 0x2f, 0x9a, 0x3a, 6).length) { tap(); cool = 50; }
      } else if (/glue/i.test(title)) {
        const y = findX(row(c, 27), 0xf0, 0xbe, 0x59, 8);
        const flow = y.length ? (Math.max(...y) - 20) / 400 : 0;
        if (!glueHeld && flow < 0.5) { key('keydown'); glueHeld = true; }
        else if (glueHeld && flow > 0.6) { key('keyup'); glueHeld = false; }
      } else if (/fasteners/.test(title)) {
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let hit = 0; for (let i = 0; i < d.length; i += 16) if (near(d, i, 0x15, 0x80, 0x3d, 6)) { hit++; if (hit > 3) break; }
        if (hit > 3) { tap(); cool = 30; }
      } else if (/Sand/.test(title)) {
        if (performance.now() - lastScrub > 170) { tap(); lastScrub = performance.now(); }
      } else if (/Final check/.test(title)) {
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        // light centre: brightest column on row 105; flaws near it get fixed on Space
        if (performance.now() - lastScrub > 140) { tap(); lastScrub = performance.now(); }
      }
    });
  }
  return { tap, key, fasten, finish, every, stop: () => { stopAll = true; } };
})();
