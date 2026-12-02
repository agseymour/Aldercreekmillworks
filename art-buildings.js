window.ACM = window.ACM || {};

/* Shared little pixel helpers */
ACM.ArtUtil = (function () {
  function parse(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function shade(hex, amt) {
    const [r, g, b] = parse(hex);
    const f = (v) => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
    return "#" + [f(r), f(g), f(b)].map((v) => v.toString(16).padStart(2, "0")).join("");
  }
  function R(c, col, x, y, w, h) {
    c.fillStyle = col;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  // chunky pixel ellipse
  function blob(c, col, cx, cy, rx, ry, step) {
    step = step || 2;
    c.fillStyle = col;
    for (let dy = -ry; dy < ry; dy += step) {
      const t = (dy + step / 2) / ry;
      const half = Math.floor((rx * Math.sqrt(Math.max(0, 1 - t * t))) / step) * step;
      if (half > 0) c.fillRect(Math.round(cx - half), Math.round(cy + dy), half * 2, step);
    }
  }
  // thick pixel line
  function beam(c, col, x0, y0, x1, y1, th) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    c.fillStyle = col;
    for (let i = 0; i <= n; i++) {
      const t = n ? i / n : 0;
      c.fillRect(Math.round(x0 + (x1 - x0) * t - th / 2), Math.round(y0 + (y1 - y0) * t - th / 2), th, th);
    }
  }
  function mk(w, h) {
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    return cv;
  }
  return { parse, shade, R, blob, beam, mk };
})();

ACM.ArtBuildings = (function () {
  const U = ACM.ArtUtil;
  const { shade, R, blob, beam, mk } = U;
  const T = 32;
  const M = ACM.Map;
  const cache = {};

  /* ---------------------------------------------------------- wall surfaces */
  /* ---------------- per-pixel material helpers ----------------
     pix() runs fn(x, y) for every pixel of a rectangle in the context's current (translated) space and
     writes the [r,g,b] it returns; null keeps the pixel. Building sprites are cached, so this runs once. */
  function pix(c, x0, y0, w, h, fn) {
    const m = c.getTransform(), X = Math.round(x0 + m.e), Y = Math.round(y0 + m.f);
    const cx0 = Math.max(0, X), cy0 = Math.max(0, Y), cx1 = Math.min(c.canvas.width, X + Math.round(w)), cy1 = Math.min(c.canvas.height, Y + Math.round(h));
    if (cx1 <= cx0 || cy1 <= cy0) return;
    const img = c.getImageData(cx0, cy0, cx1 - cx0, cy1 - cy0), d = img.data, iw = cx1 - cx0;
    for (let yy = cy0; yy < cy1; yy++) for (let xx = cx0; xx < cx1; xx++) {
      const col = fn(xx - m.e, yy - m.f);
      if (!col) continue;
      const i = ((yy - cy0) * iw + (xx - cx0)) * 4;
      d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
    }
    c.putImageData(img, cx0, cy0);
  }
  const hexA = (h) => U.parse(h);
  const mixA = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  /* 6 tones, darkest drifting cool, lightest drifting warm: [d3, d2, d1, b, l1, l2] */
  function tones(hex) {
    const b = hexA(hex);
    const dk = (f) => mixA([b[0] * f, b[1] * f, b[2] * f], [24, 26, 52], (1 - f) * 0.45);
    const lt = (t) => mixA(b, [255, 246, 214], t);
    return [dk(0.45), dk(0.62), dk(0.8), b, lt(0.16), lt(0.34)];
  }
  const hh = (x, y, s) => M.hash(x, y, s);

  function wallRich(c, style, x0, y0, w, h, col) {
    const Tn = tones(col);
    if (style === "clapboard") {
      pix(c, x0, y0, w, h, (x, y) => {
        const ly = y - y0, k = Math.floor(ly / 6), by = ly % 6;
        let t = by === 0 ? 1 : by === 1 ? 2 : by === 5 ? 4 : 3;
        if (by >= 2 && by <= 4 && hh(Math.floor(x / 7) + k * 31, by + k, 401) > 0.94) t = 2;                  // grain streak
        if (by >= 1 && Math.floor(hh(k, Math.floor((x - x0) / 110), 402) * 110) === (x - x0) % 110) t = 1;   // butt joint
        if (by >= 2 && by <= 4 && hh(x, y, 403) > 0.985) t = Math.min(5, t + 1);                              // paint fleck
        return Tn[t];
      });
    } else if (style === "plank") {
      pix(c, x0, y0, w, h, (x, y) => {
        const lx = x - x0, k = Math.floor(lx / 8), bx = lx % 8, ly = y - y0;
        let t = bx === 0 ? 0 : bx === 1 ? 4 : bx === 7 ? 2 : 3;
        if (bx > 1 && bx < 7 && hh(x, Math.floor(y / 6), 404) > 0.82) t = 2;                                   // vertical grain
        const ky = 14 + Math.floor(hh(k, y0, 405) * Math.max(1, h - 28));                                       // a knot per board
        if (bx >= 3 && bx <= 5 && Math.abs(ly - ky) <= 1 && hh(k, 1, 406) < 0.5) t = (bx === 4 && ly === ky) ? 0 : 1;
        if ((ly === 4 || ly === h - 6) && bx === 4) return [200, 204, 210];                                     // nail heads
        return Tn[t];
      });
    } else if (style === "log") {
      const chink = mixA(hexA("#d8c8a4"), hexA(col), 0.25);
      pix(c, x0, y0, w, h, (x, y) => {
        const ly = y - y0, k = Math.floor(ly / 8), ry = ly % 8, lx = x - x0;
        const endL = lx < 6, endR = lx >= w - 6;
        if (endL || endR) {
          // round end grain with growth rings
          const cx = endL ? 2.5 : w - 3.5, d = Math.hypot(lx - cx, ry - 3.2);
          if (d > 3.9) return ry === 7 ? chink : Tn[1];
          const ring = Math.floor(d * 1.3) % 2;
          return mixA(hexA(shade(col, 0.35)), Tn[2], ring ? 0.45 : 0.1);
        }
        if (ry === 7) return hh(x >> 1, k, 407) > 0.9 ? mixA(chink, Tn[1], 0.4) : chink;
        let t = [3, 4, 5, 4, 3, 3, 2, 1][ry];
        if (ry >= 2 && ry <= 5 && hh(Math.floor(x / 6) + k * 17, ry, 408) > 0.8) t--;                         // bark streaks
        if (hh(Math.floor(x / 37) + k * 7, k, 409) > 0.93 && ry >= 2 && ry <= 4) t = Math.max(0, t - 2);       // knots/checks
        return Tn[t];
      });
    } else if (style === "stone") {
      pix(c, x0, y0, w, h, (x, y) => {
        const ly = y - y0, row = Math.floor(ly / 10), by = ly % 10;
        const off = row % 2 ? 11 : 0, lx = x - x0 + off;
        // variable-width blocks per row
        let bx0 = 0, bw = 0, id = 0;
        for (let s = 0, k = 0; s <= lx; k++) { bw = 16 + Math.floor(hh(k, row, 410) * 12); bx0 = s; id = k; s += bw; }
        const bx = lx - bx0;
        if (by === 0 || bx === 0) return Tn[1];                                                                 // mortar
        const v = (hh(id, row, 411) - 0.5) * 1.2;
        let t = 3 + Math.round(v * 0.8);
        if (by === 1 || bx === 1) t = 4 + (v > 0.2 ? 1 : 0);
        else if (by === 9 || bx === bw - 1) t = 2;
        if (hh(x, y, 412) > 0.93) t = Math.max(1, t - 1);
        return Tn[Math.max(0, Math.min(5, t))];
      });
    } else {
      R(c, col, x0, y0, w, h);
    }
  }

  function roofRich(c, w, roofH, col, season) {
    const Tn = tones(col), left = (y) => Math.round(18 - 26 * (y / roofH));
    pix(c, -8, 0, w + 16, roofH, (x, y) => {
      const l = left(y);
      if (x < l || x >= w - l) return null;
      if (y < 3) return Tn[y === 0 ? 5 : 4];                                                                    // ridge cap
      if (y >= roofH - 3) return Tn[y === roofH - 3 ? 2 : 1];                                                   // fascia / eave lip
      const row = Math.floor((y - 3) / 5), sy = (y - 3) % 5, sx = ((x - l) + (row % 2) * 4 + 64) % 8, sid = Math.floor(((x - l) + (row % 2) * 4) / 8);
      let t = sy === 0 ? 1 : sy === 1 ? 2 : sy === 4 ? 4 : 3;
      if (sx === 0 && sy > 0) t = 2;
      const v = hh(sid, row, 420);
      if (v > 0.93 && sy > 0) t = Math.min(5, t + 1); else if (v < 0.06 && sy > 0) t = Math.max(0, t - 1);    // weathered shingles
      // gentle light falloff: brighter toward the upper left of the roof
      const fx = (x - l) / Math.max(1, w - 2 * l);
      if (fx > 0.7 && t > 1 && (fx > 0.85 || sy !== 4)) t--;
      if (fx < 0.12 && sy >= 2 && t < 5) t++;
      return Tn[t];
    });
    R(c, "rgba(0,0,0,0.30)", -8, roofH, w + 16, 5);
    if (season === "Winter") {
      const S = tones("#e6eef6");
      pix(c, -8, 0, w + 16, roofH, (x, y) => {
        const l = left(y); if (x < l || x >= w - l) return null;
        const lim = roofH * 0.5 + (hh(x >> 2, 0, 423) * 8);
        if (y > lim) return null;
        return S[y > lim - 2 ? 2 : (x - l) / Math.max(1, w - 2 * l) > 0.7 ? 3 : 4];
      });
      // icicles at the eave
      for (let x = 0; x < w; x += 7) { const n = 2 + Math.floor(hh(x, roofH, 424) * 5); R(c, "#dbe8f2", x, roofH - 1, 2, n); R(c, "#ffffff", x, roofH - 1, 1, Math.max(1, n - 2)); }
    }
  }

  function windowRich(c, cx, y, wall, trim, season, shutters) {
    const w = 22, h = 26, x = Math.round(cx - w / 2), Tw = tones(wall), Tt = tones(trim);
    if (shutters) {
      [x - 7, x + w + 2].forEach((sx) => pix(c, sx, y + 1, 5, h - 2, (px, py) => {
        const ly = py - (y + 1), lx = px - sx;
        if (lx === 0 || lx === 4 || ly === 0 || ly === h - 3) return Tw[1];
        return Tw[ly % 3 === 0 ? 1 : ly % 3 === 1 ? 4 : 2];
      }));
    }
    // frame with depth: lit top/left, shaded bottom/right
    pix(c, x - 2, y - 3, w + 4, h + 5, (px, py) => {
      const lx = px - (x - 2), ly = py - (y - 3);
      if (lx === 0 || ly === 0) return Tt[5];
      if (lx === w + 3 || ly === h + 4) return Tt[1];
      return Tt[3];
    });
    // glass: sky reflection, diagonal glints, curtains at the sides, dark room toward the bottom
    const sky0 = hexA("#d6eef8"), sky1 = hexA("#6fa6c8"), room = hexA("#2c3a46"), cur = mixA(hexA(trim), [196, 80, 70], 0.55);
    pix(c, x, y, w, h, (px, py) => {
      const lx = px - x, ly = py - y;
      if (lx === Math.floor(w / 2) - 1 || lx === Math.floor(w / 2) || ly === Math.floor(h / 2) - 1 || ly === Math.floor(h / 2)) return lx === Math.floor(w / 2) - 1 || ly === Math.floor(h / 2) - 1 ? Tt[4] : Tt[2];   // muntins
      if (lx === 0 || ly === 0) return Tt[1];                                                                    // inner shadow
      const cw = 3 + (ly > h / 2 ? 1 : 0);
      if (lx <= cw || lx >= w - 1 - cw) return mixA(cur, [0, 0, 0], (lx <= cw ? cw - lx : lx - (w - 1 - cw)) * 0.08 + (ly % 4 === 0 ? 0.12 : 0));
      const t = ly / h;
      let col = mixA(sky0, sky1, t * 1.1);
      if (t > 0.55) col = mixA(col, room, (t - 0.55) * 1.6);
      const g = (lx + ly) % 11;
      if (g === 0 || (g === 1 && ly < h / 2)) col = mixA(col, [255, 255, 255], 0.55);
      return col;
    });
    // sill with a shadow under it
    pix(c, x - 4, y + h + 2, w + 8, 3, (px, py) => Tt[py === y + h + 2 ? 5 : py === y + h + 3 ? 3 : 1]);
    R(c, "rgba(0,0,0,0.22)", x - 3, y + h + 5, w + 6, 2);
    if (season === "Winter") { R(c, "#f2f7fb", x - 4, y + h, w + 8, 3); R(c, "#d6e3ee", x - 4, y + h + 2, w + 8, 1); }
    if (season === "Spring" || season === "Summer") {
      // flower box with leaves and blooms
      const B = tones("#6a4428");
      pix(c, x - 2, y + h + 6, w + 4, 5, (px, py) => B[py === y + h + 6 ? 4 : py === y + h + 10 ? 1 : (px % 6 === 0 ? 2 : 3)]);
      const flow = ["#e85d75", "#f2c94c", "#ffffff", "#c04bd9", "#ff8a5c"];
      for (let i = 0; i < 7; i++) {
        const fx = x - 1 + i * 3 + (i % 2), fy = y + h + 3 + (i % 2);
        R(c, "#3f7a35", fx, fy + 1, 2, 3); R(c, "#5fa04a", fx - 1, fy + 2, 1, 1);
        if (i % 2 === 0 || hh(i, x, 425) > 0.4) { R(c, flow[(i + Math.floor(x / 10)) % 5], fx, fy, 2, 2); R(c, "#fff6c8", fx, fy, 1, 1); }
      }
    }
  }

  function doorRich(c, cx, bottom, doorH, trim) {
    const w = 38, x = Math.round(cx - w / 2), y = bottom - doorH, Tt = tones(trim), Tw = tones("#6b4630");
    pix(c, x - 5, y - 5, w + 10, doorH + 5, (px, py) => {
      const lx = px - (x - 5), ly = py - (y - 5);
      if (ly < 3) return Tt[ly === 0 ? 5 : 4];
      if (lx === 0 || lx === 1) return Tt[4];
      if (lx >= w + 8) return Tt[1];
      if (lx < 5 || lx >= w + 5 || ly < 5) return Tt[3];
      // the door leaf: two raised panels below two glass lights
      const dx = px - x, dy = py - y;
      if (dx === 0 || dy === 0) return Tw[0];
      if (dx === Math.floor(w / 2) - 1 || dx === Math.floor(w / 2)) return dx === Math.floor(w / 2) - 1 ? Tw[1] : Tw[4];
      const inGlass = dy >= 4 && dy < 20 && ((dx >= 4 && dx < 17) || (dx >= 21 && dx < 34));
      if (inGlass) { const t = (dy - 4) / 16, g = (dx + dy) % 9 === 0; return g ? [230, 244, 250] : mixA([170, 210, 230], [60, 90, 110], t); }
      const inPanel = dy >= 24 && dy < doorH - 4 && ((dx >= 4 && dx < 17) || (dx >= 21 && dx < 34));
      if (inPanel) {
        const px0 = dx < 19 ? 4 : 21;
        if (dy === 24 || dx === px0) return Tw[1];
        if (dy === doorH - 5 || dx === px0 + 12) return Tw[4];
        return Tw[(dx + dy) % 7 === 0 ? 2 : 3];
      }
      return Tw[hh(dx, dy >> 2, 426) > 0.85 ? 2 : 3];
    });
    R(c, "#e0b64a", x + 15, y + Math.round(doorH / 2) + 4, 3, 3); R(c, "#fff0a8", x + 15, y + Math.round(doorH / 2) + 4, 1, 1);
    R(c, "#e0b64a", x + 21, y + Math.round(doorH / 2) + 4, 3, 3); R(c, "#fff0a8", x + 21, y + Math.round(doorH / 2) + 4, 1, 1);
    // stone step
    const S = tones("#8d8478");
    pix(c, x - 7, bottom - 3, w + 14, 5, (px, py) => S[py === bottom - 3 ? 5 : py === bottom + 1 ? 1 : (px % 13 === 0 ? 2 : 3)]);
  }

  function foundationRich(c, w, h) {
    const S = tones("#756d60");
    pix(c, 0, h - 8, w, 8, (x, y) => {
      const ly = y - (h - 8), row = ly < 4 ? 0 : 1, by = ly % 4, off = row ? 6 : 0;
      const k = Math.floor((x + off) / 12), bx = (x + off) % 12;
      if (by === 0 && ly === 0) return S[5];
      if (bx === 0 || (by === 0 && row === 1)) return S[1];
      const v = hh(k, row, 427);
      return S[by === 1 ? 4 : by === 3 ? 2 : (v > 0.6 ? 4 : v < 0.25 ? 2 : 3)];
    });
  }

  function chimneyRich(c, x, topY, bottomY, season) {
    const Bk = tones("#7e3f33");
    pix(c, x, topY, 16, bottomY - topY, (px, py) => {
      const ly = py - topY, row = Math.floor(ly / 5), by = ly % 5, bx = ((px - x) + (row % 2 ? 4 : 0)) % 8;
      if (by === 4 || bx === 0) return Bk[1];
      let t = by === 0 ? 4 : 3;
      if (hh(Math.floor(((px - x) + (row % 2 ? 4 : 0)) / 8), row, 428) > 0.7) t--;
      if (px - x >= 12) t--;
      return Bk[Math.max(0, t)];
    });
    const C = tones("#4a4a52");
    pix(c, x - 2, topY - 3, 20, 4, (px, py) => C[py === topY - 3 ? 5 : py === topY ? 1 : 3]);
    R(c, "#1b1410", x + 3, topY - 2, 10, 2);
    if (season === "Winter") { R(c, "#eef5fa", x - 2, topY - 6, 20, 3); R(c, "#d4e2ee", x - 2, topY - 4, 20, 1); }
  }

  function wallPattern(c, style, x0, y0, w, h, col) { return wallRich(c, style, x0, y0, w, h, col); }
  function drawWindow(c, cx, y, wall, trim, season, shutters) { return windowRich(c, cx, y, wall, trim, season, shutters); }
  function drawDoor(c, cx, bottom, doorH, trim) { return doorRich(c, cx, bottom, doorH, trim); }
  function drawAwning(c, cx, y, width, cols) {
    const x = Math.round(cx - width / 2);
    for (let i = 0; i < Math.ceil(width / 8); i++) {
      const col = cols[i % 2];
      R(c, col, x + i * 8, y, 8, 12);
      R(c, col, x + i * 8 + 1, y + 12, 6, 2);
    }
    R(c, "rgba(255,255,255,0.25)", x, y, width, 2);
    R(c, "rgba(0,0,0,0.22)", x, y + 15, width, 3);
  }

  // lettering is the pixel font (ACM.PixelFont): whole pixels, so it stays crisp when the art is scaled up
  function drawSign(c, text, cx, y) {
    cx = Math.round(cx);
    const tw = ACM.PixelFont.width(text);
    const bw = tw + 10 + ((tw + 10) % 2);
    R(c, "#2a1a0e", cx - bw / 2 - 1, y - 1, bw + 2, 13);
    R(c, "#6b4a2c", cx - bw / 2, y, bw, 11);
    R(c, "#7e5a37", cx - bw / 2, y, bw, 1);
    R(c, "#4e3420", cx - bw / 2, y + 10, bw, 1);
    ACM.PixelFont.draw(c, text, cx, y + 2, { align: "center", color: "#f6e7bf", shadow: "#2a1a0e" });
    R(c, "#2a1a0e", cx - bw / 2 + 5, y - 4, 1, 4);
    R(c, "#2a1a0e", cx + bw / 2 - 6, y - 4, 1, 4);
  }

  function drawRoof(c, w, roofH, col, season) { return roofRich(c, w, roofH, col, season); }
  function drawChimney(c, x, topY, bottomY, season) { return chimneyRich(c, x, topY, bottomY, season); }
  function windowSlots(w, doorCx, maxN) {
    const n = Math.max(1, Math.floor(w / 56));
    const slots = [];
    for (let i = 0; i < n; i++) {
      const cx = ((i + 0.5) * w) / n;
      if (Math.abs(cx - doorCx) >= 44) slots.push(cx);
    }
    slots.sort((a, b) => Math.abs(a - doorCx) - Math.abs(b - doorCx));
    return slots.slice(0, maxN);
  }

  /* ---------------------------------------------------------- standard building */
  function standardBuilding(c, b, w, h, season, opts) {
    opts = opts || {};
    const roofH = Math.round((h * 0.45) / 4) * 4;
    const doorCx = (b.doorX - b.x + 1) * T;
    const doorH = Math.min(54, h - roofH - 22);
    const trim = b.trim;

    R(c, "rgba(0,0,0,0.2)", 8, h - 3, w, 9);
    wallPattern(c, b.style, 0, roofH - 6, w, h - roofH + 6, b.wall);
    R(c, shade(b.wall, -0.32), 0, roofH - 6, 3, h - roofH + 6);
    R(c, shade(b.wall, -0.32), w - 3, roofH - 6, 3, h - roofH + 6);
    // stone foundation
    foundationRich(c, w, h);

    windowSlots(w, doorCx, b.windows || 4).forEach((cx) => drawWindow(c, cx, roofH + 24, b.wall, trim, season, b.style !== "stone"));
    drawDoor(c, doorCx, h - 6, doorH, trim);
    if (b.awning) drawAwning(c, doorCx, h - 8 - doorH - 12, 72, b.awning);

    if (b.columns) {
      R(c, shade(trim, -0.05), doorCx - 74, roofH + 2, 148, 12);
      R(c, shade(trim, -0.3), doorCx - 74, roofH + 13, 148, 2);
      [-58, -20, 20, 58].forEach((dx) => {
        R(c, trim, doorCx + dx - 5, roofH + 15, 10, h - roofH - 23);
        R(c, shade(trim, -0.2), doorCx + dx + 2, roofH + 15, 3, h - roofH - 23);
        R(c, shade(trim, 0.1), doorCx + dx - 7, roofH + 15, 14, 3);
        R(c, shade(trim, 0.1), doorCx + dx - 7, h - 11, 14, 3);
      });
      ACM.PixelFont.draw(c, "TOWN HALL", doorCx, roofH + 6, { align: "center", color: "#4a4030", shadow: "rgba(255,255,255,0.35)" });
    } else if (b.sign && !opts.noSign) {
      drawSign(c, b.sign, doorCx, roofH + 4);
    }

    if (b.sawblade) {
      const sx = w - 62, sy = roofH + 52;
      blob(c, "#8f99a3", sx, sy, 20, 20, 2);
      blob(c, "#b7c0c8", sx - 2, sy - 2, 16, 16, 2);
      for (let a = 0; a < 16; a++) {
        const ang = (a / 16) * Math.PI * 2;
        R(c, "#8f99a3", sx + Math.cos(ang) * 20 - 2, sy + Math.sin(ang) * 20 - 2, 4, 4);
      }
      blob(c, "#4a3626", sx, sy, 5, 5, 1);
      R(c, "#6f7a84", sx - 1, sy - 14, 2, 28);
      R(c, "#6f7a84", sx - 14, sy - 1, 28, 2);
    }

    drawRoof(c, w, roofH, opts.roofColor || b.roof, season);

    if (b.chimney) drawChimney(c, Math.round(w * 0.72), -24, Math.round(roofH * 0.55), season);

    if (b.tower) {
      const tx = Math.round(w / 2 - 20);
      R(c, shade(b.wall, 0.05), tx, -34, 40, 44);
      R(c, shade(b.wall, -0.28), tx, -34, 3, 44);
      R(c, trim, tx - 2, -36, 44, 4);
      R(c, "#2b1f1a", tx + 10, -22, 20, 26);
      R(c, "#e0b64a", tx + 15, -14, 10, 10);
      R(c, "#b98d2c", tx + 15, -8, 10, 3);
      R(c, "#e0b64a", tx + 18, -18, 4, 4);
      for (let i = 0; i < 26; i += 2) R(c, b.roof, tx - 4 + i, -36 - 26 + Math.abs(13 - i) * 0 + 0, 0, 0);
      for (let r = 0; r < 26; r++) {
        const half = Math.round(24 * (1 - r / 26));
        R(c, shade(b.roof, r % 4 === 0 ? -0.15 : 0), tx + 20 - half, -36 - r, half * 2, 1);
      }
      if (season === "Winter") for (let r = 8; r < 26; r++) R(c, "#eef5fa", tx + 20 - Math.round(24 * (1 - r / 26)), -36 - r, 3, 1);
    }

    if (b.flag) {
      R(c, "#6a5a4a", Math.round(w / 2) - 1, -56, 3, 64);
      R(c, "#2a4d8f", Math.round(w / 2) + 2, -54, 30, 20);
      for (let i = 0; i < 20; i++) {
        R(c, "#f4f4f4", Math.round(w / 2) + 2 + Math.round((i * 28) / 20), -54 + i, 3, 1);
        R(c, "#f4f4f4", Math.round(w / 2) + 2 + 27 - Math.round((i * 28) / 20), -54 + i, 3, 1);
      }
      R(c, "#e0b64a", Math.round(w / 2) - 2, -59, 5, 4);
    }
  }

  /* ---------------------------------------------------------- the burned legacy house */
  function drawLegacy(c, w, h, season) {
    const ASH = "#2a2420", CHAR = "#1c1714", BURN = "#38302a";
    R(c, "rgba(0,0,0,0.25)", 10, h - 6, w - 14, 10);
    // interior slab
    R(c, "#262220", 14, Math.round(h * 0.52), w - 28, Math.round(h * 0.48) - 18);
    // back wall remnants
    const back = (x0, x1, topBase, jag) => {
      for (let x = x0; x < x1; x += 4) {
        const top = Math.round(topBase + M.hash(x, 3, 41) * jag);
        R(c, CHAR, x, top, 4, h - 20 - top);
        if ((x / 4) % 2 === 0) R(c, BURN, x, top, 2, h - 20 - top);
      }
    };
    back(16, 130, 86, 34);
    back(232, 336, 140, 26);
    // window holes
    R(c, "#100d0b", 52, 118, 24, 30);
    R(c, "#4a3b30", 50, 116, 28, 3);
    R(c, "#4a3b30", 50, 116, 3, 34);
    R(c, "#4a3b30", 75, 116, 3, 34);
    R(c, "#100d0b", 286, 164, 22, 26);
    // charred rafters sticking up
    beam(c, CHAR, 24, 90, 96, 22, 6);
    beam(c, CHAR, 54, 94, 118, 40, 5);
    beam(c, CHAR, 120, 88, 150, 52, 5);
    beam(c, BURN, 26, 92, 70, 50, 2);
    beam(c, CHAR, 238, 144, 300, 98, 5);
    beam(c, CHAR, 330, 140, 288, 112, 4);
    // collapsed beams in the ruin
    beam(c, CHAR, 118, h - 40, 196, h - 62, 7);
    beam(c, BURN, 120, h - 42, 170, h - 56, 2);
    beam(c, CHAR, 80, h - 36, 140, h - 48, 6);
    // stone chimney / fireplace, still standing
    const cx = 196;
    R(c, "#6a5d54", cx, 16, 40, h - 36);
    for (let y = 16, row = 0; y < h - 20; y += 9, row++) {
      R(c, "#4a3f39", cx, y + 8, 40, 1);
      for (let x = cx + (row % 2 ? 8 : 0); x < cx + 40; x += 16) R(c, "#4a3f39", x, y, 1, 9);
    }
    R(c, "rgba(0,0,0,0.5)", cx, 16, 40, 60);
    R(c, "#4a4a52", cx - 3, 12, 46, 5);
    R(c, "#0e0b0a", cx + 8, h - 78, 24, 58);
    blob(c, "#0e0b0a", cx + 20, h - 78, 12, 10, 2);
    R(c, "#5a4a40", cx + 4, h - 80, 32, 4);
    // front wall segments with the doorway gap
    const front = (x0, x1, hgt) => {
      for (let x = x0; x < x1; x += 4) {
        const top = h - 20 - Math.round(hgt * (0.55 + M.hash(x, 5, 43) * 0.5));
        R(c, CHAR, x, top, 4, h - 20 - top);
        R(c, ((x / 4) | 0) % 3 === 0 ? BURN : ASH, x, top, 2, h - 20 - top);
      }
    };
    front(10, 118, 60);
    front(202, 250, 36);
    front(262, 344, 44);
    // door frame (still standing) at the gate
    const dc = (80 - 76 + 1) * T;
    R(c, CHAR, dc - 22, h - 78, 7, 60);
    R(c, CHAR, dc + 15, h - 78, 7, 60);
    R(c, CHAR, dc - 24, h - 82, 52, 7);
    R(c, BURN, dc - 22, h - 78, 2, 60);
    // heritage cabinet, scorched but intact
    R(c, "#2b211b", 248, h - 92, 52, 72);
    R(c, "#5b3b24", 250, h - 90, 4, 68);
    R(c, "#5b3b24", 294, h - 90, 4, 68);
    R(c, "#3b2a20", 255, h - 88, 18, 30);
    R(c, "#3b2a20", 275, h - 88, 18, 30);
    R(c, "#6a4a30", 256, h - 87, 2, 28);
    R(c, "#3b2a20", 255, h - 54, 38, 28);
    R(c, "#8a6a42", 270, h - 72, 3, 3);
    R(c, "#8a6a42", 276, h - 72, 3, 3);
    // foundation
    R(c, "#6b655a", 6, h - 18, w - 12, 14);
    for (let x = 6; x < w - 6; x += 14) R(c, "#4d483f", x, h - 18, 1, 14);
    R(c, "#807a6d", 6, h - 18, w - 12, 2);
    R(c, "#262220", dc - 22, h - 18, 44, 14);
    // soot streaks
    for (let i = 0; i < 40; i++) {
      const x = Math.floor(M.hash(i, 1, 61) * (w - 30)) + 10;
      R(c, "rgba(0,0,0,0.35)", x, h - 130 + Math.floor(M.hash(i, 2, 62) * 90), 2, 10 + Math.floor(M.hash(i, 3, 63) * 16));
    }
    // weeds and seasons
    const weed = season === "Winter" ? "#cfdbe6" : season === "Autumn" ? "#a8742a" : "#4f8a3c";
    for (let i = 0; i < 46; i++) {
      const x = 8 + Math.floor(M.hash(i, 8, 64) * (w - 20));
      const y = h - 8 - Math.floor(M.hash(i, 9, 65) * 18);
      R(c, weed, x, y - 4, 2, 6);
      if (season === "Spring" && i % 5 === 0) R(c, "#f2c94c", x - 1, y - 6, 3, 3);
    }
    if (season === "Winter") {
      R(c, "#eef5fa", 196, 12, 40, 5);
      for (let x = 16; x < 130; x += 4) R(c, "#eef5fa", x, Math.round(86 + M.hash(x, 3, 41) * 34) - 1, 4, 3);
      R(c, "#eef5fa", 10, h - 24, 108, 3);
    }
  }

  /* ---------------------------------------------------------- the player's homestead, built in stages */
  function drawHome(c, w, h, stage, season) {
    const doorCx = 160;
    R(c, "rgba(0,0,0,0.18)", 10, h - 4, w - 6, 9);
    if (stage <= 0) {
      R(c, "rgba(95,64,38,0.40)", 16, Math.round(h * 0.42), w - 32, Math.round(h * 0.58) - 14);
      const stakes = [[18, h * 0.42], [w - 22, h * 0.42], [18, h - 22], [w - 22, h - 22]];
      for (let i = 0; i < 2; i++) {
        c.fillStyle = "#efe4c8";
        c.fillRect(20, Math.round(stakes[0][1] + 6) + i * 0, w - 40, 1);
      }
      c.fillStyle = "#efe4c8";
      c.fillRect(20, Math.round(h * 0.42) + 6, w - 40, 1);
      c.fillRect(20, h - 18, w - 40, 1);
      c.fillRect(21, Math.round(h * 0.42) + 6, 1, Math.round(h * 0.58) - 24);
      c.fillRect(w - 21, Math.round(h * 0.42) + 6, 1, Math.round(h * 0.58) - 24);
      stakes.forEach(([x, y]) => {
        R(c, "#c9a25a", x, y, 4, 22);
        R(c, "#d94b3a", x + 4, y + 2, 7, 5);
      });
      for (let i = 0; i < 5; i++) {
        R(c, i % 2 ? "#c89a62" : "#d9ae74", w - 92, h - 46 + i * 5, 62, 4);
        R(c, "#8a6638", w - 92, h - 43 + i * 5, 62, 1);
      }
      R(c, "#6b4a2c", 46, h - 70, 4, 26);
      drawSign(c, "YOUR HOMESTEAD", 48, h - 86);
      return;
    }
    // stage 1+: stone foundation and timber sill
    const roofH = 116;
    const doorH = 54;
    const wall = "#a9825a", trim = "#f1e7cf";
    if (stage === 1) {
      R(c, "#756d60", 8, h - 70, w - 16, 62);
      for (let y = h - 70; y < h - 8; y += 8) {
        R(c, "#5b554b", 8, y + 7, w - 16, 1);
        for (let x = 8 + ((y / 8) % 2 ? 8 : 0); x < w - 8; x += 16) R(c, "#5b554b", x, y, 1, 8);
      }
      R(c, "#8c8475", 8, h - 70, w - 16, 2);
      R(c, "#a67c4e", 4, h - 76, w - 8, 8);
      R(c, "#c99a62", 4, h - 76, w - 8, 2);
      // sill beam joists
      for (let x = 24; x < w - 24; x += 28) R(c, "#8f6a3f", x, h - 68, 5, 56);
      return;
    }
    if (stage === 2) {
      // framed + sheathed walls, no roof yet
      wallPattern(c, "plank", 0, 70, w, h - 70, "#b99063");
      R(c, "#756d60", 0, h - 8, w, 8);
      [0, 64, 128, 192, 256, 312].forEach((x) => R(c, "#8f6a3f", x, 40, 8, h - 48));
      R(c, "#8f6a3f", 0, 64, w, 8);
      for (let i = 0; i < 6; i++) {
        beam(c, "#8f6a3f", 4 + i * 60, 66, 4 + i * 60 + 30, 8, 7);
        beam(c, "#8f6a3f", w - 4 - i * 60, 66, w - 4 - i * 60 - 30, 8, 7);
      }
      R(c, "#33241a", doorCx - 19, h - 8 - doorH, 38, doorH);
      R(c, "#c9a25a", doorCx - 24, h - 8 - doorH - 4, 48, 4);
      return;
    }
    // stage 3+: roof, porch, doors
    const b = Object.assign({}, M.home, { style: "clapboard", wall, trim, windows: 2 });
    standardBuilding(c, b, w, h, season, { roofColor: "#8a5a3a", noSign: true });
    if (stage >= 3) {
      R(c, "#a77a4a", doorCx - 62, h - 14, 124, 10);
      for (let x = doorCx - 62; x < doorCx + 62; x += 10) R(c, "#8a6038", x, h - 14, 1, 10);
      R(c, "#c99a62", doorCx - 62, h - 14, 124, 2);
      R(c, "#8f6a3f", doorCx - 60, h - 80, 6, 66);
      R(c, "#8f6a3f", doorCx + 54, h - 80, 6, 66);
      R(c, "#7a5230", doorCx - 68, h - 88, 136, 8);
      R(c, "#c99a62", doorCx - 68, h - 88, 136, 2);
      R(c, "rgba(0,0,0,0.22)", doorCx - 66, h - 80, 132, 4);
    }
    if (stage >= 4) {
      drawChimney(c, 250, -22, 70, season);
      R(c, "#c9a25a", 8, h - 30, 18, 4);
      if (season !== "Winter") for (let i = 0; i < 3; i++) R(c, ["#e85d75", "#f2c94c", "#ffffff"][i], 10 + i * 5, h - 34, 4, 4);
    }
    if (stage >= 5) {
      // glass conservatory on the right + veranda rail
      // (kept narrow enough to sit clear of the right-hand window and its shutters)
      const GW = 66, gx = w - GW - 4, gy = h - 112;
      R(c, "rgba(190,230,245,0.78)", gx, gy, GW, 100);
      R(c, "rgba(255,255,255,0.35)", gx + 6, gy + 6, 12, 60);
      for (let x = gx; x <= gx + GW; x += 22) R(c, "#f1ede2", x, gy, 3, 100);
      for (let y = gy; y <= gy + 100; y += 25) R(c, "#f1ede2", gx, y, GW, 3);
      for (let i = 0; i < GW; i += 4) R(c, "#e8edf2", gx + i, gy - 6 - Math.round(Math.sin((i / GW) * Math.PI) * 12), 4, 8);
      for (let i = 0; i < 6; i++) R(c, ["#e85d75", "#f2c94c", "#c04bd9", "#ffffff"][i % 4], gx + 6 + i * 10, gy + 84 - (i % 3) * 6, 5, 8);
      R(c, "#3f7a3a", gx + 4, gy + 90, GW - 8, 8);
      // railing
      for (let x = 6; x < doorCx - 70; x += 12) R(c, "#f1e7cf", x, h - 30, 3, 20);
      R(c, "#f1e7cf", 6, h - 32, doorCx - 76, 3);
      // lantern
      R(c, "#2a2a2e", doorCx + 32, h - 94, 8, 12);
      R(c, "#f6d060", doorCx + 34, h - 92, 4, 8);
    }
  }


  /* the family house after Nell's magic: whole again, a pale-yellow clapboard farmhouse with a blue roof, a porch,
     flower boxes, a picket fence and smoke from the chimney that never fell (stage 6 = restored) */
  function drawRestored(c, w, h, season, b) {
    const hb = Object.assign({}, b, { style: "clapboard", wall: "#ecd9a2", trim: "#fbf6ea", windows: 4, chimney: true, roof: "#4f6b8a" });
    standardBuilding(c, hb, w, h, season, { roofColor: "#4f6b8a", noSign: true });
    const roofH = Math.round((h * 0.45) / 4) * 4, doorCx = (b.doorX - b.x + 1) * T;
    // flower boxes under the windows (bare in winter)
    windowSlots(w, doorCx, 4).forEach((cx) => {
      const y = roofH + 52;
      R(c, "#7a5230", cx - 14, y, 28, 6); R(c, "#9a6a3a", cx - 14, y, 28, 2);
      if (season !== "Winter") for (let i = 0; i < 5; i++) R(c, ["#e85d75", "#f2c94c", "#ffffff", "#c04bd9", "#e85d75"][i], cx - 12 + i * 6, y - 4 - (i % 2) * 2, 4, 4);
    });
    // a porch across the front, like the one on your homestead
    R(c, "#a77a4a", doorCx - 74, h - 14, 148, 10);
    for (let x = doorCx - 74; x < doorCx + 74; x += 10) R(c, "#8a6038", x, h - 14, 1, 10);
    R(c, "#c99a62", doorCx - 74, h - 14, 148, 2);
    R(c, "#fbf6ea", doorCx - 70, h - 84, 6, 70); R(c, "#fbf6ea", doorCx + 64, h - 84, 6, 70);
    R(c, "#4f6b8a", doorCx - 80, h - 92, 160, 9); R(c, "#6a86a6", doorCx - 80, h - 92, 160, 2);
    R(c, "rgba(0,0,0,0.2)", doorCx - 78, h - 83, 156, 4);
    for (let x = doorCx - 64; x < doorCx - 34; x += 8) R(c, "#fbf6ea", x, h - 34, 3, 20);
    for (let x = doorCx + 36; x < doorCx + 64; x += 8) R(c, "#fbf6ea", x, h - 34, 3, 20);
    R(c, "#fbf6ea", doorCx - 64, h - 36, 30, 3); R(c, "#fbf6ea", doorCx + 36, h - 36, 28, 3);
    // a lantern by the door, always lit
    R(c, "#2a2a2e", doorCx + 30, h - 74, 8, 12); R(c, "#f6d060", doorCx + 32, h - 72, 4, 8);
    // climbing roses up the left corner (summer and autumn)
    if (season === "Summer" || season === "Autumn") for (let i = 0; i < 14; i++) {
      const y = h - 20 - i * 9, x = 6 + Math.round(Math.sin(i * 1.3) * 4);
      R(c, "#3f7a3a", x, y, 4, 9); if (i % 2 === 0) R(c, "#d9405a", x + 2, y + 1, 4, 4);
    }
    // the picket fence along the front, with the gate open
    for (let x = 0; x < w; x += 8) { if (Math.abs(x + 2 - doorCx) < 34) continue; R(c, "#fbf6ea", x, h + 2, 4, 12); R(c, "#d9d2c0", x, h + 2, 4, 2); }
    R(c, "#e8e2d2", 0, h + 6, doorCx - 34, 2); R(c, "#e8e2d2", doorCx + 34, h + 6, w - doorCx - 34, 2);
  }

  /* restoration shown on the burned house as Nell's pieces are finished (stage 1-5) */
  function drawRestoration(c, w, h, stage) {
    if (!stage) return;
    const dc = (80 - 76 + 1) * T;
    const WOOD = "#b98550", WOODL = "#d9a86a", WOODD = "#7a5230", GLOW = "#ffd877";
    // 1: the kitchen doorway, new frame + threshold, warm light inside
    R(c, "#3a2616", dc - 15, h - 78, 30, 60);
    R(c, GLOW, dc - 12, h - 74, 24, 54); R(c, "#fff0b8", dc - 6, h - 70, 12, 40);
    R(c, WOOD, dc - 22, h - 78, 7, 60); R(c, WOOD, dc + 15, h - 78, 7, 60); R(c, WOOD, dc - 24, h - 82, 52, 7);
    R(c, WOODL, dc - 22, h - 78, 2, 60); R(c, WOODL, dc - 24, h - 82, 52, 2); R(c, WOODD, dc - 22, h - 20, 44, 3);
    // soft glow in the window holes
    R(c, "#5a4528", 52, 118, 24, 30); R(c, GLOW, 54, 120, 20, 26); R(c, "#7a5a30", 63, 120, 2, 26); R(c, "#7a5a30", 54, 132, 20, 2);
    // 2: pantry shelves with jars, standing in the left room of the ruin under its window (clear of the doorway)
    if (stage >= 2) {
      const sx = 26, sw = 56;
      R(c, WOODD, sx - 2, h - 90, 4, 70); R(c, WOODD, sx + sw - 2, h - 90, 4, 70);            // uprights
      for (let i = 0; i < 3; i++) { const y = h - 86 + i * 20; R(c, WOOD, sx, y + 12, sw, 4); R(c, WOODD, sx, y + 15, sw, 1);
        ["#c0392b", "#7d3c98", "#2e86c1", "#e67e22"].forEach((col, j) => { R(c, col, sx + 4 + j * 13, y, 8, 12); R(c, "#f0e6d0", sx + 4 + j * 13, y, 8, 2); }); }
    }
    // 3: new face frames on the cabinet, 4: doors
    if (stage >= 3) { R(c, WOOD, 246, h - 94, 56, 4); R(c, WOOD, 246, h - 24, 56, 4); R(c, WOOD, 246, h - 94, 4, 74); R(c, WOOD, 298, h - 94, 4, 74); R(c, WOOD, 272, h - 94, 4, 74); R(c, WOODL, 246, h - 94, 56, 1); }
    if (stage >= 4) { R(c, WOODL, 251, h - 89, 20, 32); R(c, WOODL, 278, h - 89, 19, 32); R(c, WOODD, 251, h - 89, 20, 1); R(c, WOODD, 278, h - 89, 19, 1); R(c, "#e8c070", 267, h - 74, 3, 3); R(c, "#e8c070", 280, h - 74, 3, 3);
      R(c, WOODL, 251, h - 55, 20, 28); R(c, WOODL, 278, h - 55, 19, 28); }
    // 5: lantern at the gate, curl of chimney smoke, bright windows
    if (stage >= 5) {
      R(c, "#2a2a2e", dc + 30, h - 100, 8, 12); R(c, "#f6d060", dc + 32, h - 98, 4, 8);
      R(c, "rgba(255,216,119,0.25)", dc + 22, h - 108, 24, 28);
      for (let i = 0; i < 6; i++) R(c, "rgba(225,225,225,0.55)", 206 + Math.round(Math.sin(i) * 4) + i, 8 - i * 7, 6 - (i > 3 ? 2 : 0), 6);
    }
  }

  /* ---------------------------------------------------------- sprite cache access */
  function getSprite(b, season, stage) {
    const key = b.id + "|" + season + "|" + (stage || 0);
    if (cache[key]) return cache[key];
    const PADX = 16, PADT = 72;
    const w = b.w * T, h = b.h * T;
    const cv = mk(w + PADX * 2, h + PADT + 10);
    const c = cv.getContext("2d");
    c.imageSmoothingEnabled = false;
    c.translate(PADX, PADT);
    if (b.kind === "legacy" && stage >= 6) drawRestored(c, w, h, season, b);
    else if (b.kind === "legacy") { drawLegacy(c, w, h, season); drawRestoration(c, w, h, stage || 0); }
    else if (b.kind === "home") drawHome(c, w, h, stage || 0, season);
    else standardBuilding(c, b, w, h, season);
    cache[key] = { cv, ox: PADX, oy: PADT };
    return cache[key];
  }

  // world-space rectangles of window glass (and door panes) so the night lighting can make them glow
  const paneCache = {};
  function windowRects(b, stage) {
    if (b.kind === "legacy" && !b.restored) return [];
    if (b.kind === "home" && (stage || 0) < 3) return [];
    const key = b.id + "|" + (b.kind === "home" ? stage : b.kind === "legacy" ? "r" : 0);
    if (paneCache[key]) return paneCache[key];
    const w = b.w * T, h = b.h * T;
    const roofH = Math.round((h * 0.45) / 4) * 4;
    const doorCx = (b.doorX - b.x + 1) * T;
    const doorH = Math.min(54, h - roofH - 22);
    const out = [];
    windowSlots(w, doorCx, b.kind === "home" ? 2 : b.windows || 4).forEach((cx) =>
      out.push({ x: b.x * T + cx - 10, y: b.y * T + roofH + 25, w: 20, h: 24 })
    );
    const dy = b.y * T + h - 6 - doorH + 5;
    out.push({ x: b.x * T + doorCx - 14, y: dy, w: 12, h: 14 }, { x: b.x * T + doorCx + 2, y: dy, w: 12, h: 14 });
    paneCache[key] = out;
    return out;
  }

  function chimneyPoint(b, stage) {
    if (b.kind === "home") return stage >= 4 ? { x: b.x * T + 258, y: b.y * T - 26 } : null;
    if (b.kind === "legacy") return b.restored ? { x: b.x * T + Math.round(b.w * T * 0.72) + 8, y: b.y * T - 28 } : null;
    if (!b.chimney) return null;
    return { x: b.x * T + Math.round(b.w * T * 0.72) + 8, y: b.y * T - 28 };
  }

  /* ---------------------------------------------------------- workshop furniture & machines */
  function drawFurniture(c, f) {
    const x = f.x * T, y = f.y * T, w = f.w * T, h = f.h * T;
    R(c, "rgba(0,0,0,0.22)", x + 3, y + h - 6, w, 8);
    if (f.kind === "desk") {
      R(c, "#5d3b20", x + 4, y + h - 14, 8, 12);
      R(c, "#5d3b20", x + w - 12, y + h - 14, 8, 12);
      R(c, "#8a5a30", x, y + 12, w, h - 24);
      R(c, "#a8733f", x, y + 12, w, 3);
      R(c, "#6b4524", x, y + h - 22, w, 8);
      R(c, "#3f2916", x + 10, y + h - 20, 18, 4);
      R(c, "#3f2916", x + w - 28, y + h - 20, 18, 4);
      R(c, "#dcecf6", x + 12, y + 16, 40, 24);
      R(c, "#6a9bc6", x + 12, y + 16, 40, 2);
      for (let i = 0; i < 4; i++) R(c, "#9cbfdc", x + 16, y + 21 + i * 4, 32, 1);
      R(c, "#e9dfc6", x + 56, y + 20, 18, 14);
      R(c, "#2f2f2f", x + 74, y + 22, 8, 2);
      R(c, "#2b2b2b", x + w - 20, y + 4, 4, 14);
      R(c, "#e0b64a", x + w - 26, y + 2, 16, 4);
      R(c, "rgba(255,230,150,0.25)", x + w - 30, y + 4, 24, 26);
    } else if (f.kind === "bench") {
      R(c, "#4b3320", x + 6, y + 22, 8, h - 24);
      R(c, "#4b3320", x + w - 14, y + 22, 8, h - 24);
      R(c, "#6b4a2c", x + 6, y + h - 22, w - 12, 5);
      R(c, "#9a6e3e", x, y + 12, w, 16);
      R(c, "#bf8f55", x, y + 12, w, 3);
      R(c, "#7d5630", x, y + 26, w, 3);
      R(c, "#555a62", x + 4, y + 8, 10, 14);
      R(c, "#8a909a", x + 6, y + 6, 6, 4);
      R(c, "#e8c53a", x + 36, y + 14, 16, 10);
      R(c, "#222", x + 40, y + 17, 8, 3);
      R(c, "#d9b66c", x + 62, y + 15, 28, 8);
      R(c, "#c49a50", x + 62, y + 21, 28, 2);
      R(c, "#c93d2f", x + 100, y + 15, 3, 10);
      R(c, "#8a909a", x + 98, y + 22, 18, 3);
    } else if (f.kind === "assembly") {
      R(c, "#4b3320", x + 6, y + 22, 8, h - 24);
      R(c, "#4b3320", x + w - 14, y + 22, 8, h - 24);
      R(c, "#a07442", x, y + 12, w, 16);
      R(c, "#c49656", x, y + 12, w, 3);
      R(c, "#7d5630", x, y + 26, w, 3);
      R(c, "#c7894a", x + 16, y + 2, 22, 16);
      R(c, "#8a5a2a", x + 16, y + 2, 22, 2);
      R(c, "#2a1a0e", x + 24, y + 8, 6, 6);
      R(c, "#8a909a", x + 52, y + 8, 4, 14);
      R(c, "#d94b3a", x + 50, y + 6, 8, 3);
      R(c, "#8a909a", x + 70, y + 8, 4, 14);
      R(c, "#d94b3a", x + 68, y + 6, 8, 3);
      R(c, "#e9e4d3", x + 94, y + 8, 6, 14);
      R(c, "#c29256", x + 106, y + 14, 14, 6);
      R(c, "#5a3a22", x + 118, y + 10, 3, 10);
    } else if (f.kind === "rack") {
      R(c, "#4b3320", x + 2, y + 6, 6, h - 8);
      R(c, "#4b3320", x + w / 2 - 3, y + 6, 6, h - 8);
      R(c, "#4b3320", x + w - 8, y + 6, 6, h - 8);
      [0, 1, 2].forEach((row) => {
        const ry = y + 10 + row * 16;
        R(c, "#6b4a2c", x, ry + 12, w, 4);
        for (let i = 0; i < 8; i++) {
          const cols = ["#d9b680", "#c28a54", "#8f5a38", "#e6cf9b", "#b0794a"];
          R(c, cols[(i + row * 2) % 5], x + 6 + i * 10, ry, 9, 12);
          R(c, "rgba(0,0,0,0.2)", x + 6 + i * 10, ry + 9, 9, 3);
        }
      });
    } else if (f.kind === "drafting") {
      R(c, "#5d3b20", x + 6, y + 30, 6, h - 32);
      R(c, "#5d3b20", x + w - 12, y + 30, 6, h - 32);
      R(c, "#6b4524", x + 8, y + h - 18, w - 16, 3);
      R(c, "#8a5a30", x + 2, y + 24, w - 4, 8);
      R(c, "#a8733f", x + 2, y + 24, w - 4, 2);
      R(c, "#dcecf6", x + 5, y + 6, w - 10, 20);
      R(c, "#6a9bc6", x + 5, y + 6, w - 10, 2);
      for (let i = 0; i < 4; i++) R(c, "#9cbfdc", x + 7, y + 11 + i * 4, w - 14, 1);
      for (let i = 0; i < 6; i++) R(c, "#9cbfdc", x + 9 + i * 8, y + 8, 1, 16);
      R(c, "#b42b2b", x + 14, y + 12, 22, 2); R(c, "#2f5d8a", x + 14, y + 12, 2, 10); R(c, "#2f5d8a", x + 14, y + 20, 22, 2);
      R(c, "#e8c547", x + w - 16, y + 14, 10, 2);
      R(c, "#c9a46a", x + 3, y + 8, 3, 18);
    } else if (f.kind === "toolwall") {
      // a pegboard on the wall with the workshop's hand tools hanging on it
      const top = y - 30, ph = h + 22;
      R(c, "#3a2414", x - 1, top - 1, w + 2, ph + 2);
      R(c, "#b98a56", x, top, w, ph);
      R(c, "#cfa06a", x, top, w, 2);
      for (let yy = top + 4; yy < top + ph - 2; yy += 5) for (let xx = x + 3; xx < x + w - 2; xx += 5) R(c, "#7a5532", xx, yy, 1, 1);
      const st = ACM.Game && ACM.Game.state, owned = (st && st.ownedTools) || [];
      const hang = ["hammer", "crosscut_saw", "back_saw", "screwdriver", "cordless_drill", "japanese_back_saw", "jigsaw", "hand_router"].filter((t) => owned.includes(t)).slice(0, 6);
      hang.forEach((t, i) => { const ic = ACM.Icons && ACM.Icons.get("tool:" + t); if (ic) c.drawImage(ic, x + (i % 2) * 15 + 1, top + 3 + Math.floor(i / 2) * 15, 14, 14); });
      R(c, "#5d3b20", x - 2, y + h - 10, w + 4, 4);                                   // shelf
    } else if (f.kind === "sawhorses") {
      [x + 6, x + w - 18].forEach((px) => {
        R(c, "#7a5230", px, y + 8, 12, 4);
        beam(c, "#7a5230", px + 1, y + 10, px - 4, y + h, 4);
        beam(c, "#7a5230", px + 11, y + 10, px + 16, y + h, 4);
      });
      R(c, "#d2a86a", x + 2, y + 2, w - 4, 7);
      R(c, "#a9824a", x + 2, y + 8, w - 4, 1);
    }
  }

  function drawMachine(c, m) {
    const x = m.x * T, y = m.y * T, w = m.w * T, h = m.h * T;
    R(c, "rgba(0,0,0,0.25)", x + 3, y + h - 6, w, 8);
    const steel = "#9aa3ad", steelD = "#6d767f", red = "#b03a2e";
    if (m.tool === "table_saw") {
      R(c, "#4a4f57", x + 6, y + 30, 8, h - 32);
      R(c, "#4a4f57", x + w - 14, y + 30, 8, h - 32);
      R(c, red, x + 4, y + 22, w - 8, 14);
      R(c, steel, x, y + 10, w, 20);
      R(c, "#c9d1d9", x, y + 10, w, 3);
      R(c, steelD, x, y + 28, w, 2);
      R(c, "#1c1c1c", x + 38, y + 14, 3, 12);
      R(c, "#ddd", x + 36, y + 6, 8, 10);
      R(c, "#c2cad2", x + 10, y + 8, w - 24, 3);
      R(c, "#2a3036", x + 8, y + 5, w - 20, 3);
      R(c, "#e8d44a", x + w - 12, y + 24, 6, 6);
      R(c, "#d33", x + w - 18, y + 31, 6, 4);
    } else if (m.tool === "jointer") {
      R(c, "#4a4f57", x + 6, y + 36, w - 12, h - 38);
      R(c, "#2f7d5a", x + 8, y + 28, w - 16, 14);
      R(c, steel, x + 2, y + 14, w / 2 - 2, 16);
      R(c, "#b9c1c9", x + w / 2 + 2, y + 14, w / 2 - 4, 16);
      R(c, "#c9d1d9", x + 2, y + 14, w - 4, 2);
      R(c, steelD, x + 2, y + 6, w - 4, 7);
      R(c, "#1c1c1c", x + w / 2 - 2, y + 18, 4, 8);
      R(c, "#d33", x + w - 14, y + 34, 6, 6);
    } else if (m.tool === "planer") {
      R(c, "#4a4f57", x + 6, y + 40, w - 12, h - 42);
      R(c, "#2b5d8f", x + 2, y + 12, w - 4, 32);
      R(c, "#3b78b4", x + 2, y + 12, w - 4, 4);
      R(c, "#17314c", x + 8, y + 26, w - 16, 8);
      R(c, steel, x - 4, y + 30, 10, 6);
      R(c, steel, x + w - 6, y + 30, 10, 6);
      R(c, "#d94b3a", x + w / 2 - 6, y + 2, 12, 12);
      R(c, "#2a2a2a", x + w / 2 - 2, y + 6, 4, 4);
      R(c, "#e8d44a", x + w - 12, y + 18, 6, 6);
    } else if (m.tool === "band_saw") {
      R(c, "#4a4f57", x + 8, y + 40, w - 16, h - 42);
      R(c, "#3d4a3a", x + 12, y + 2, w - 24, 44);
      blob(c, "#2a3328", x + w / 2, y + 12, 12, 10, 2);
      blob(c, "#566853", x + w / 2, y + 36, 12, 10, 2);
      R(c, "#1c1c1c", x + w - 18, y + 6, 2, 38);
      R(c, steel, x + 2, y + 38, w - 4, 8);
      R(c, "#c9d1d9", x + 2, y + 38, w - 4, 2);
      R(c, "#d33", x + 10, y + 50, 6, 6);
    } else if (m.tool === "mitre_saw") {
      R(c, "#4a4f57", x + 4, y + 36, w - 8, 20);
      R(c, steel, x, y + 34, w, 8);
      R(c, "#c9d1d9", x, y + 34, w, 2);
      R(c, "#2a3036", x + 4, y + 26, w - 8, 8);
      R(c, "#c93d2f", x + 18, y + 6, 26, 24);
      R(c, "#e4e8ec", x + 20, y + 20, 22, 14);
      R(c, "#1c1c1c", x + 30, y + 20, 2, 14);
      R(c, "#2a2a2a", x + 40, y + 2, 6, 14);
    } else if (m.tool === "dust_collector") {
      R(c, "#4a4f57", x + 14, y + 44, w - 28, 12);
      R(c, "#d3b98a", x + 10, y + 4, w - 20, 44);
      R(c, "#b59a68", x + 10, y + 4, 5, 44);
      R(c, "#e6d1a4", x + w - 22, y + 4, 4, 44);
      for (let i = 0; i < 4; i++) R(c, "#a68a58", x + 10, y + 12 + i * 9, w - 20, 1);
      blob(c, "#c4a876", x + w / 2, y + 4, 22, 5, 2);
      R(c, "#2f2f35", x + w / 2 - 5, y - 8, 10, 12);
      R(c, "#d94b3a", x + w - 22, y + 50, 8, 4);
    } else if (m.tool === "drill_press") {        // 1x2: tall column, blue head, table and base
      R(c, "#4a4f57", x + 4, y + h - 10, w - 8, 8); R(c, "#5a6068", x + 4, y + h - 10, w - 8, 2);
      R(c, steel, x + 14, y + 10, 5, h - 20); R(c, "#c9d1d9", x + 14, y + 10, 1, h - 20);
      R(c, "#2b5d8f", x + 4, y - 6, w - 8, 18); R(c, "#3b78b4", x + 4, y - 6, w - 8, 3); R(c, "#17314c", x + 6, y + 8, w - 12, 2);
      R(c, steelD, x + 10, y + 12, 6, 6); R(c, "#e4e8ec", x + 12, y + 18, 2, 6);
      R(c, steel, x + 2, y + 30, w - 4, 4); R(c, "#c9d1d9", x + 2, y + 30, w - 4, 1);
      R(c, "#1c1c1c", x + w - 6, y + 10, 5, 1); R(c, red, x + w - 3, y + 9, 3, 3); R(c, "#d33", x + 5, y - 2, 4, 3);
    } else if (m.tool === "scroll_saw") {         // 2x1: low C-arm on a stand
      R(c, "#4a4f57", x + 10, y + 18, 6, h - 18); R(c, "#4a4f57", x + w - 16, y + 18, 6, h - 18);
      R(c, "#a8781e", x + 6, y + 10, w - 12, 10); R(c, "#c8962a", x + 6, y + 10, w - 12, 2);
      R(c, "#c8962a", x + 6, y - 8, w - 14, 5); R(c, "#c8962a", x + w - 14, y - 8, 6, 20); R(c, "#e6b850", x + 6, y - 8, w - 14, 1);
      R(c, "#e4e8ec", x + 12, y - 3, 1, 15); R(c, steel, x + 4, y + 8, 20, 3); R(c, "#c9d1d9", x + 4, y + 8, 20, 1); R(c, "#d33", x + w - 12, y + 14, 4, 3);
    } else if (m.tool === "belt_sander") {        // 2x2: upright belt plus a big disc on a cabinet
      R(c, "#4a4f57", x + 4, y + 34, w - 8, h - 36); R(c, "#5a6068", x + 4, y + 34, w - 8, 3);
      R(c, steelD, x + 6, y + 2, 18, 34); R(c, "#a0522d", x + 8, y + 4, 14, 30); for (let i = 6; i < 34; i += 3) R(c, "#7a3e22", x + 9, y + i, 12, 1);
      blob(c, steelD, x + 44, y + 20, 15, 15, 2); blob(c, "#b5653a", x + 44, y + 20, 13, 13, 2); R(c, "#1c1c1c", x + 43, y + 19, 3, 3);
      R(c, steel, x + 28, y + 34, 32, 4); R(c, "#c9d1d9", x + 28, y + 34, 32, 1); R(c, "#d33", x + 8, y + 44, 6, 5);
    } else if (m.tool === "router_table") {       // 2x1: cream top, fence, red cabinet
      R(c, "#4a4f57", x + 6, y + 18, 4, h - 18); R(c, "#4a4f57", x + w - 10, y + 18, 4, h - 18);
      R(c, "#7a5232", x + 8, y + 12, w - 16, 14); R(c, "#d33", x + w - 18, y + 16, 5, 5);
      R(c, "#d8c8a0", x, y + 4, w, 9); R(c, "#f0e6c8", x, y + 4, w, 2); R(c, steelD, x + 6, y - 4, w - 12, 8); R(c, steel, x + 6, y - 4, w - 12, 2);
      R(c, "#1c1c1c", x + w / 2 - 3, y - 4, 6, 8); R(c, "#e4e8ec", x + w / 2 - 1, y + 6, 3, 3);
    } else if (m.tool === "wood_lathe") {         // 3x1: long bed with head and tail stock and a blank between
      R(c, "#4a4f57", x + 8, y + 18, 8, h - 18); R(c, "#4a4f57", x + w - 16, y + 18, 8, h - 18);
      R(c, steelD, x + 2, y + 12, w - 4, 7); R(c, steel, x + 2, y + 12, w - 4, 2);
      R(c, "#3d4a42", x + 2, y - 10, 22, 22); R(c, "#566853", x + 2, y - 10, 22, 3); R(c, steel, x + 24, y - 2, 4, 6);
      R(c, "#3d4a42", x + w - 20, y - 4, 16, 16); R(c, steel, x + w - 26, y, 6, 4);
      R(c, "#c8a070", x + 28, y - 5, w - 56, 14); R(c, "#e0bf8a", x + 28, y - 5, w - 56, 3); R(c, "#9a6d3a", x + 44, y - 5, 2, 14); R(c, "#9a6d3a", x + 60, y - 5, 2, 14);
      R(c, "#2a2a2a", x + 40, y + 10, 18, 3); R(c, "#d33", x + 6, y - 6, 4, 4);
    }
  }

  return { getSprite, windowRects, chimneyPoint, drawFurniture, drawMachine, drawSign, drawChimney };
})();
