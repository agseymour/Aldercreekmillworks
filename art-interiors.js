window.ACM = window.ACM || {};

/** ACM.ArtInteriors: paints the inside of buildings (floor, walls, furniture) in the same pixel style as the village. */
ACM.ArtInteriors = (function () {
  const T = 32;
  const R = (c, col, x, y, w, h) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const WOOD = "#a9774a", WOOD_D = "#6b4423", WOOD_L = "#c9a06a", WOOD_DD = "#4a2f18";
  const hsh = (x, y, s) => (ACM.Map ? ACM.Map.hash(x, y, s) : ((Math.sin(x * 12.9898 + y * 78.233 + s) * 43758.5453) % 1 + 1) % 1);
  const hexA = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const mixA = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  /* 6 tones, cool darks and warm lights */
  const toneCache = {};
  function tones(hex) {
    if (toneCache[hex]) return toneCache[hex];
    const b = hexA(hex), dk = (f) => mixA([b[0] * f, b[1] * f, b[2] * f], [24, 26, 52], (1 - f) * 0.45), lt = (t) => mixA(b, [255, 246, 214], t);
    return (toneCache[hex] = [dk(0.45), dk(0.62), dk(0.8), b, lt(0.16), lt(0.34)]);
  }
  /* per-pixel paint of a rectangle on an untransformed canvas */
  function pixI(c, x0, y0, w, h, fn) {
    x0 = Math.round(x0); y0 = Math.round(y0); w = Math.round(w); h = Math.round(h);
    const cx0 = Math.max(0, x0), cy0 = Math.max(0, y0), cx1 = Math.min(c.canvas.width, x0 + w), cy1 = Math.min(c.canvas.height, y0 + h);
    if (cx1 <= cx0 || cy1 <= cy0) return;
    const img = c.getImageData(cx0, cy0, cx1 - cx0, cy1 - cy0), d = img.data, iw = cx1 - cx0;
    for (let y = cy0; y < cy1; y++) for (let x = cx0; x < cx1; x++) {
      const col = fn(x, y); if (!col) continue;
      const i = ((y - cy0) * iw + (x - cx0)) * 4; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
    }
    c.putImageData(img, cx0, cy0);
  }

  /* per-pixel paint that honours the canvas transform (for furniture painted into its cached, translated sprite) */
  function pixT(c, x0, y0, w, h, fn) {
    x0 = Math.round(x0); y0 = Math.round(y0);
    for (let y = y0; y < y0 + Math.round(h); y++) for (let x = x0; x < x0 + Math.round(w); x++) {
      const col = fn(x, y); if (!col) continue;
      c.fillStyle = "rgb(" + (col[0] | 0) + "," + (col[1] | 0) + "," + (col[2] | 0) + ")"; c.fillRect(x, y, 1, 1);
    }
  }

  function windowColors(hour) {
    if (hour >= 7.5 && hour < 17.5) return ["#a9d6f2", "#d8eefb"];
    if (hour >= 17.5 && hour < 20) return ["#f2a65a", "#f9d49a"];
    if (hour >= 5.5 && hour < 7.5) return ["#f6c1a0", "#fbe3cf"];
    return ["#1b2745", "#2c3a63"];
  }

  function drawFloor(c, def, w, h) {
    const W = w * T, H = h * T;
    if (def.floor === "tile") {
      const A = tones("#e4d9c0"), B = tones("#d2c4a2");
      pixI(c, 0, 2 * T, W, H - 2 * T, (x, y) => {
        const lx = x % 16, ly = y % 16, P = ((x >> 4) + (y >> 4)) % 2 ? A : B;
        if (lx === 0 || ly === 0) return tones("#b8aa8a")[2];                                   // grout
        if (lx === 1 || ly === 1) return P[4];
        if (lx === 15 || ly === 15) return P[2];
        return (lx + ly) % 13 === 0 && lx < 9 ? P[5] : P[hsh(x, y, 601) > 0.92 ? 2 : 3];      // glaze sheen
      });
    } else if (def.floor === "dirt") {
      const D = tones("#8b6b45");
      pixI(c, 0, 2 * T, W, H - 2 * T, (x, y) => {
        let t = 3 + (hsh(x >> 3, y >> 3, 602) > 0.6 ? 1 : 0) - (hsh(x >> 2, y >> 2, 603) < 0.25 ? 1 : 0);
        const pb = hsh(x >> 1, y >> 1, 604); if (pb > 0.975) t = 5; else if (pb > 0.955) t = 1;
        return D[t];
      });
    } else if (def.floor === "wideplank") {
      // a cabin floor: wide, rough-sawn pine boards, darker with age, held down with square wooden pegs
      const P = tones("#9a6a3e");
      pixI(c, 0, 2 * T, W, H - 2 * T, (x, y) => {
        const row = Math.floor(y / 12), by = y % 12, off = Math.floor(hsh(row, 0, 620) * 96), bx = (x + off) % 96;
        if (by === 11 || bx === 0) return P[0];
        if ((bx === 5 || bx === 90) && (by === 4 || by === 5) && (x & 1)) return P[1];                 // pegs
        let t = by === 0 ? 4 : 3;
        const b = hsh(Math.floor((x + off) / 96), row, 621);
        if (b > 0.66) t = by === 0 ? 3 : 2; else if (b < 0.18) t = by === 0 ? 5 : 4;
        if (hsh(x >> 3, y, 622 + row) > 0.9) t = Math.max(1, t - 1);                                 // long grain streaks
        if (hsh(x, y, 623) > 0.985) t = 1;                                                            // knots and nicks
        return P[t];
      });
    } else {
      // planks, 8px wide boards running across the room with staggered butt joints, grain, nail heads
      const P = tones("#bb8c5a");
      pixI(c, 0, 2 * T, W, H - 2 * T, (x, y) => {
        const row = Math.floor(y / 8), by = y % 8, off = Math.floor(hsh(row, 0, 605) * 48), bx = (x + off) % 48;
        if (by === 7) return P[1];
        if (bx === 0) return P[1];
        if ((bx === 3 || bx === 44) && by === 3) return P[1];                                  // nails
        let t = by === 0 ? 4 : 3;
        if (hsh(Math.floor((x + off) / 48), row, 606) > 0.7) t = by === 0 ? 4 : 2;             // a darker board here and there
        if (t >= 2 && hsh(x >> 2, y, 607 + row) > 0.92) t--;
        return P[t];
      });
    }
  }

  function drawWalls(c, def, w, h, hour) {
    const W = w * T, H = h * T, Wl = tones(def.wall), Tr = tones(def.wallTrim), Wd = tones("#7a5232"), Dk = tones(WOOD_DD);
    const LOG = def.wallStyle === "log", Ch = tones(def.chink || "#e2d6b8");
    /* a log wall: round logs stacked 13 px apart, lit from above, with chinking in the seams and a few checks */
    const logPix = (x, y, seed) => {
      const ly = y % 13, row = Math.floor(y / 13);
      if (ly >= 11) return Ch[ly === 11 ? 4 : 2];
      const f = ly / 10, t = f < 0.15 ? 5 : f < 0.4 ? 4 : f < 0.75 ? 3 : f < 0.92 ? 2 : 1;
      if (hsh(x >> 4, row, seed) > 0.93 && ly > 3 && ly < 8 && hsh(x, row, seed + 1) > 0.5) return Wl[1];   // a check (crack) in the log
      if (hsh(x >> 1, y, seed + 2) > 0.94) return Wl[Math.max(0, t - 1)];
      return Wl[t];
    };
    if (LOG) pixI(c, 0, 0, W, 2 * T, (x, y) => (y >= 2 * T - 3 ? Dk[1] : logPix(x, y + 4, 630)));
    else pixI(c, 0, 0, W, 2 * T, (x, y) => {
      if (y >= 2 * T - 4) return Dk[y === 2 * T - 4 ? 2 : 1];                                  // baseboard shadow
      if (y >= 2 * T - 8) return Tr[y === 2 * T - 8 ? 5 : 3];                                   // baseboard
      if (y >= 2 * T - 26) {                                                                     // wainscot
        const bx = x % 10;
        if (y === 2 * T - 26) return Tr[4];
        if (y === 2 * T - 25) return Tr[2];
        return Wd[bx === 0 ? 1 : bx === 1 ? 4 : hsh(x, y >> 2, 610) > 0.86 ? 2 : 3];
      }
      let t = 3 + (hsh(x >> 3, y >> 2, 611) > 0.9 ? 1 : 0) - (hsh(x, y, 612) < 0.025 ? 1 : 0);
      if (y < 3) t = 4;
      return Wl[t];
    });
    // windows, coloured by the time of day
    const [g1, g2] = windowColors(hour), G1 = hexA(g1), G2 = hexA(g2);
    (def.windows || []).forEach((wx) => {
      const x = wx * T + 4, y = 10;
      pixI(c, x - 3, y - 3, 30, 38, (px, py) => {
        const lx = px - x, ly = py - y;
        if (lx < 0 || ly < 0 || lx >= 24 || ly >= 32) return Dk[lx < 0 && ly >= 0 ? 4 : ly < 0 ? 5 : 1];   // frame
        if (lx === 11 || lx === 12 || ly === 15 || ly === 16) return Dk[lx === 11 || ly === 15 ? 4 : 2];
        let col = mixA(G2, G1, Math.min(1, ly / 26));
        if ((lx + ly) % 10 === 0 || ((lx + ly) % 10 === 1 && ly < 16)) col = mixA(col, [255, 255, 255], 0.5);
        if (lx === 0 || ly === 0 || ly === 17 || lx === 13) col = mixA(col, [0, 0, 0], 0.15);
        return col;
      });
      pixI(c, x - 4, y + 34, 32, 3, (px, py) => Tr[py === y + 34 ? 5 : py === y + 35 ? 3 : 1]);
    });
    // side walls (plank posts, or the round ends of the logs) and the soft shadow they cast on the floor
    if (LOG) {
      pixI(c, 0, 2 * T, 8, H - 2 * T, (x, y) => { const ly = y % 13; return ly >= 11 ? Ch[2] : Wl[x === 7 ? 1 : ly < 3 ? 4 : ly > 8 ? 2 : 3]; });
      pixI(c, W - 8, 2 * T, 8, H - 2 * T, (x, y) => { const ly = y % 13; return ly >= 11 ? Ch[2] : Wl[x === W - 8 ? 1 : ly < 3 ? 4 : ly > 8 ? 2 : 3]; });
    } else {
      pixI(c, 0, 2 * T, 6, H - 2 * T, (x) => Dk[x === 5 ? 4 : x === 0 ? 0 : 2]);
      pixI(c, W - 6, 2 * T, 6, H - 2 * T, (x) => Dk[x === W - 6 ? 1 : x === W - 1 ? 0 : 2]);
    }
    const gL = c.createLinearGradient(6, 0, 22, 0); gL.addColorStop(0, "rgba(20,12,30,0.32)"); gL.addColorStop(1, "rgba(20,12,30,0)");
    c.fillStyle = gL; c.fillRect(6, 2 * T, 16, H - 2 * T);
    const gR = c.createLinearGradient(W - 6, 0, W - 22, 0); gR.addColorStop(0, "rgba(20,12,30,0.32)"); gR.addColorStop(1, "rgba(20,12,30,0)");
    c.fillStyle = gR; c.fillRect(W - 22, 2 * T, 16, H - 2 * T);
    const gT = c.createLinearGradient(0, 2 * T, 0, 2 * T + 18); gT.addColorStop(0, "rgba(20,12,30,0.3)"); gT.addColorStop(1, "rgba(20,12,30,0)");
    c.fillStyle = gT; c.fillRect(6, 2 * T, W - 12, 18);
    // front wall
    const fy = (h - 1) * T;
    for (let x = 0; x < w; x++) {
      if (x === def.exit) continue;
      pixI(c, x * T, fy + 8, T, T - 8, (px, py) => {
        const ly = py - (fy + 8);
        if (ly < 3) return Tr[ly === 0 ? 5 : ly === 1 ? 4 : 2];
        if (ly < 6) return Dk[1];
        if (LOG) return logPix(px, ly - 6, 640);
        return Wl[hsh(px >> 2, py >> 2, 613) > 0.8 ? 2 : 3];
      });
    }
    // door: daylight spilling in, framed
    const dx = def.exit * T;
    R(c, "#e8d49a", dx + 2, fy + 8, T - 4, T - 8);
    R(c, "rgba(255,240,170,0.5)", dx + 4, fy + 6, T - 8, T - 6);
    pixI(c, dx - 2, fy + 2, T + 4, 4, (px, py) => Dk[py === fy + 2 ? 4 : 2]);
    pixI(c, dx - 2, fy + 4, 4, T - 4, (px) => Dk[px === dx - 2 ? 4 : 1]);
    pixI(c, dx + T - 2, fy + 4, 4, T - 4, (px) => Dk[px === dx + T - 2 ? 3 : 0]);
  }

  /* sunlight falling through each window onto the floor: warm white by day, amber in the evening, pink at dawn */
  function windowLight(c, def, hour) {
    const col = hour >= 7.5 && hour < 17.5 ? "255,246,214" : hour >= 17.5 && hour < 20 ? "255,176,96" : hour >= 5.5 && hour < 7.5 ? "255,196,176" : null;
    if (!col) return;
    const slant = hour < 12 ? 10 : -10;
    c.save(); c.globalCompositeOperation = "lighter";
    (def.windows || []).forEach((wx) => {
      const x = wx * T + 4, y0 = 2 * T, len = 2.2 * T;
      const g = c.createLinearGradient(0, y0, 0, y0 + len); g.addColorStop(0, "rgba(" + col + ",0.22)"); g.addColorStop(1, "rgba(" + col + ",0)");
      c.fillStyle = g;
      c.beginPath(); c.moveTo(x, y0); c.lineTo(x + 24, y0); c.lineTo(x + 24 + slant * 2.2, y0 + len); c.lineTo(x + slant * 2.2, y0 + len); c.closePath(); c.fill();
      // the muntin cross shows as darker bars in the patch
      c.globalCompositeOperation = "source-over"; c.fillStyle = "rgba(40,24,10,0.08)";
      c.beginPath(); c.moveTo(x + 11, y0); c.lineTo(x + 13, y0); c.lineTo(x + 13 + slant * 2.2, y0 + len); c.lineTo(x + 11 + slant * 2.2, y0 + len); c.closePath(); c.fill();
      c.globalCompositeOperation = "lighter";
    });
    c.restore();
  }

  function shelfItems(c, o, kind) {
    const w = o.w * T;
    for (let row = 0; row < 2; row++) {
      R(c, WOOD_DD, o.x * T, o.y * T + 6 + row * 16, w, 3);
      for (let i = 0; i < o.w * 3; i++) {
        const x = o.x * T + 5 + i * 10.5, y = o.y * T + 8 + row * 16 - 10 + (row ? 0 : 2);
        if (kind === "tools") { R(c, ["#8d97a0", "#c0392b", "#d9892b", "#555e66"][(i + row) % 4], x, y, 4, 10); R(c, WOOD_D, x + 1, y + 7, 2, 4); }
        else if (kind === "jars") { R(c, ["#c0392b", "#e8a93a", "#6b8e4e", "#8a5a30"][(i + row * 2) % 4], x, y + 2, 7, 9); R(c, "#e8e8e8", x, y + 1, 7, 2); }
        else { R(c, "#6b8e4e", x, y + 2, 7, 8); }
      }
    }
  }


  /* damage before, fresh wood after, for furniture that already has a normal drawing */
  function overlayRepair(c, o, x, y, w, h) {
    const fixed = ACM.Repairs && ACM.Repairs.fixed(o.fix);
    if (o.t === "bookcase") {
      if (!fixed) {
        R(c, "#1b120a", x + w - 36, y - 8, 30, 3); R(c, "#1b120a", x + w - 36, y + 12, 26, 14);                    // collapsed shelf boards
        R(c, WOOD_DD, x + w - 30, y + 20, 26, 4); R(c, "#8a2f2f", x + w - 28, y + 24, 12, 4); R(c, "#2f5d8a", x + w - 14, y + 25, 10, 3);   // books slid to the bottom
        R(c, "#1b120a", x + 8, y - 6, 1, 14); R(c, "#1b120a", x + 9, y + 8, 3, 1);
        R(c, "#6a3d7a", x + w + 1, y + 24, 8, 3); R(c, "#d9a43a", x + w + 6, y + 27, 7, 3);                          // books on the floor
      } else {
        R(c, "#e6bf86", x + 2, y - 8, w - 4, 2); R(c, "#e6bf86", x + 2, y + 9, w - 4, 2); R(c, "#e2b04a", x + w / 2 - 6, y - 2, 12, 4); R(c, "#fff6d8", x + 2, y - 8, 1, 30);
      }
    } else if (o.t === "shelf") {
      if (!fixed) { R(c, "#2a1d12", x + 3, y + 3, w - 6, T - 8); R(c, WOOD_DD, x + 4, y + 14, w - 8, 3); R(c, "#6a5a40", x + 6, y + 8, 10, 3); }
      else { R(c, "#e6bf86", x + 2, y + 2, w - 4, 1); for (let i = 0; i < o.w * 3; i++) { R(c, i % 2 ? "#d9a96a" : "#f0d9a8", x + 6 + i * 10, y + 8, 8, 5); R(c, "#a8743f", x + 6 + i * 10, y + 11, 8, 2); } }
    } else if (o.t === "trophy") {
      if (!fixed) { R(c, "rgba(20,20,20,0.35)", x + 3, y + 9, w - 6, T - 12); R(c, "#e8eef3", x + 16, y + 9, 1, 14); R(c, "#e8eef3", x + 17, y + 14, 12, 1); R(c, "#e8eef3", x + w - 30, y + 9, 1, 18); R(c, "#e8eef3", x + w - 29, y + 18, 9, 1); R(c, "#3b2813", x + 40, y + 12, 18, 18); }
      else { R(c, "rgba(190,230,250,0.35)", x + 3, y + 9, w - 6, T - 12); R(c, "rgba(255,255,255,0.6)", x + 6, y + 10, 2, 14); R(c, "rgba(255,255,255,0.4)", x + 12, y + 10, 8, 1); R(c, "#e2b04a", x + w / 2 - 8, y + T - 4, 16, 3); }
    } else if (o.t === "long_table") {
      if (!fixed) { R(c, "#1b120a", x + w / 2 - 2, y + 6, 3, 14); R(c, "#1b120a", x + w / 2, y + 12, 22, 2); R(c, "#3b2813", x + w - 16, y + h - 14, 8, 10); R(c, "#8a2f2f", x + w - 24, y + h - 12, 10, 8); R(c, "#2f5d8a", x + w - 24, y + h - 20, 10, 8); }
      else { R(c, "#e6bf86", x + 2, y + 5, w - 4, 2); R(c, "#e2b04a", x + 2, y + 18, 6, 3); R(c, "#e2b04a", x + w - 8, y + 18, 6, 3); }
    }
  }

  /* Furniture is painted once into a sprite, run through the shared finishing pass (light falloff, bevels,
     hue-shifted shading, tinted outline) and reused; the saw machine keeps drawing live because its blade spins. */
  const objCache = new WeakMap(), PADX = 20, PADT = 28, PADB = 14;
  function drawObject(c, o, tick) {
    if (o.t === "sawmachine" || o.t === "rug" || o.t === "braided_rug" || !ACM.Icons || !ACM.Icons.finish) return paintObject(c, o, tick);
    const sig = (o.fix && ACM.Repairs ? (ACM.Repairs.fixed(o.fix) ? "f" : "b") : "-");
    let e = objCache.get(o);
    if (!e || e.sig !== sig) {
      const cv = document.createElement("canvas"); cv.width = o.w * T + PADX * 2; cv.height = o.h * T + PADT + PADB;
      const cx = cv.getContext("2d"); cx.imageSmoothingEnabled = false;
      cx.translate(PADX - o.x * T, PADT - o.y * T);
      paintObject(cx, o, 0);
      e = { sig, cv: ACM.Icons.finish(cv) };
      objCache.set(o, e);
    }
    c.drawImage(e.cv, o.x * T - PADX, o.y * T - PADT);
  }

  function paintObject(c, o, tick) {
    const x = o.x * T, y = o.y * T, w = o.w * T, h = o.h * T;
    switch (o.t) {
      case "rug": {
        // woven rug: border, inner band, weave texture and fringe
        const Rg = tones(o.c || "#8a2f2f");
        pixI(c, x, y, w, h, (px, py) => {
          const lx = px - x, ly = py - y, edge = Math.min(lx, ly, w - 1 - lx, h - 1 - ly), weave = ((px + (py >> 1)) & 1);
          if ((ly === 0 || ly === h - 1) && lx % 3 === 0) return Rg[5];                            // fringe
          if (edge < 3) return Rg[1 + weave];
          if (edge === 6 || edge === 7) return Rg[4 + (((lx + ly) >> 2) & 1) * 0];
          if (edge < 10) return Rg[2];
          return Rg[3 - (weave && hsh(px, py, 614) > 0.6 ? 1 : 0) + (hsh(px >> 2, py >> 2, 615) > 0.9 ? 1 : 0)];
        });
        break; }
      case "counter":
        R(c, "rgba(0,0,0,0.2)", x + 2, y + h - 2, w, 5);
        R(c, WOOD_D, x, y + 6, w, h - 6); R(c, WOOD, x, y + 6, w, 4);
        for (let i = 0; i < o.w; i++) { R(c, WOOD_DD, x + i * T + 3, y + 16, T - 6, h - 20); R(c, WOOD, x + i * T + 5, y + 18, T - 10, h - 24); }
        R(c, WOOD_L, x - 2, y + 2, w + 4, 6); R(c, "rgba(255,255,255,0.25)", x - 2, y + 2, w + 4, 1);
        break;
      case "shelf": R(c, WOOD_D, x, y, w, T); R(c, "#3b2813", x + 2, y + 2, w - 4, T - 4); shelfItems(c, o, o.items); break;
      case "bookcase": R(c, WOOD_D, x, y - 10, w, T + 10); R(c, "#3b2813", x + 2, y - 8, w - 4, T + 6);
        for (let r = 0; r < 2; r++) { R(c, WOOD_D, x + 2, y - 8 + r * 20 + 17, w - 4, 3); for (let i = 0; i < o.w * 5; i++) R(c, ["#8a2f2f", "#2f5d8a", "#d9a43a", "#4e7a4a", "#6a3d7a"][(i + r) % 5], x + 5 + i * 6, y - 5 + r * 20, 5, 15 - (i % 3)); } break;
      case "barrel": R(c, "rgba(0,0,0,0.2)", x + 4, y + 26, 24, 5); R(c, WOOD_D, x + 5, y + 6, 22, 22); R(c, WOOD, x + 7, y + 6, 6, 22); R(c, "#555e66", x + 5, y + 11, 22, 2); R(c, "#555e66", x + 5, y + 22, 22, 2); R(c, WOOD_L, x + 6, y + 4, 20, 4); break;
      case "crate": R(c, "rgba(0,0,0,0.2)", x + 3, y + 26, 26, 5); R(c, WOOD, x + 4, y + 8, 24, 20); R(c, WOOD_D, x + 4, y + 8, 24, 3); R(c, WOOD_D, x + 4, y + 25, 24, 3); R(c, WOOD_D, x + 14, y + 8, 3, 20); R(c, WOOD_L, x + 6, y + 12, 6, 2); break;
      case "plant": R(c, "#8a4a2a", x + 10, y + 18, 12, 10); R(c, "#6b3820", x + 10, y + 18, 12, 2); R(c, "#3f8c47", x + 8, y + 6, 6, 14); R(c, "#5bb25d", x + 14, y + 2, 6, 18); R(c, "#2d6e36", x + 18, y + 8, 6, 12); break;
      case "lamp": R(c, "#3b2813", x + 14, y + 12, 4, 16); R(c, "#3b2813", x + 10, y + 26, 12, 3); R(c, "#f6d98a", x + 9, y + 4, 14, 10); R(c, "#fff1b8", x + 11, y + 6, 10, 5); R(c, "rgba(255,225,140,0.18)", x - 8, y - 6, 48, 40); break;
      case "logs": for (let i = 0; i < o.w; i++) for (let j = 0; j < o.h; j++) { R(c, "#6b4423", x + i * T + 2, y + j * T + 8, T - 4, T - 6); R(c, "#c8a068", x + i * T + 4, y + j * T + 10, T - 8, T - 10); R(c, "#a98048", x + i * T + 10, y + j * T + 16, 10, 8); } break;
      case "saplings": R(c, WOOD_D, x, y + 12, w, 20); R(c, "#3b2813", x + 2, y + 14, w - 4, 16); for (let i = 0; i < o.w * 2; i++) { R(c, "#8a4a2a", x + 6 + i * 14, y + 20, 10, 9); R(c, "#4f9a3c", x + 8 + i * 14, y + 8, 6, 14); R(c, "#6fbf55", x + 6 + i * 14, y + 12, 4, 6); } break;
      case "sawmachine": R(c, "rgba(0,0,0,0.2)", x + 4, y + h - 4, w, 6); R(c, "#555e66", x + 4, y + 22, w - 8, h - 22); R(c, "#7b8590", x + 4, y + 22, w - 8, 6); R(c, "#c3ccd4", x + w / 2 - 18, y + 4, 36, 36); R(c, "#555e66", x + w / 2 - 6, y + 16, 12, 12); R(c, WOOD, x + 8, y + h - 20, w - 16, 8); for (let a = 0; a < 12; a++) R(c, "#e8eef3", x + w / 2 - 20 + Math.cos(a / 12 * 6.28 + tick / 12) * 20 + 18, y + 22 + Math.sin(a / 12 * 6.28 + tick / 12) * 18, 3, 3); break;
      case "stove": R(c, "rgba(0,0,0,0.2)", x + 2, y + 26, w, 6); R(c, "#3a3f46", x + 2, y + 2, w - 4, 28); R(c, "#555e66", x + 2, y + 2, w - 4, 5); R(c, "#1b1d21", x + 8, y + 12, 16, 12); R(c, "#e8742a", x + 11, y + 16, 10, 6); R(c, "#f6c04a", x + 14, y + 18, 4, 4); R(c, "#3a3f46", x + w - 16, y - 12, 10, 16); break;
      case "round_table": R(c, "rgba(0,0,0,0.2)", x + 6, y + h - 6, w - 8, 6); R(c, WOOD_D, x + w / 2 - 4, y + 22, 8, h - 24); R(c, "#f1e6c8", x + 6, y + 8, w - 12, h - 28); R(c, "#2f7d6d", x + 10, y + 12, w - 20, 4); R(c, "#d9a43a", x + w / 2 - 3, y + 8, 6, 5); R(c, WOOD, x - 4, y + h - 14, 10, 10); R(c, WOOD, x + w - 6, y + h - 14, 10, 10); break;
      case "table": R(c, "rgba(0,0,0,0.2)", x + 4, y + h - 3, w - 4, 6); R(c, WOOD_D, x + 6, y + 14, 6, h - 14); R(c, WOOD_D, x + w - 12, y + 14, 6, h - 14); R(c, WOOD_L, x, y + 6, w, 12); R(c, WOOD, x, y + 14, w, 5); R(c, "#e8d49a", x + w / 2 - 8, y + 8, 16, 7); break;
      case "long_table": R(c, "rgba(0,0,0,0.2)", x + 4, y + h - 3, w, 6); R(c, WOOD_D, x + 8, y + 16, 8, h - 16); R(c, WOOD_D, x + w - 16, y + 16, 8, h - 16); R(c, "#5a2d2d", x, y + 6, w, 14); R(c, "#6e3a3a", x, y + 6, w, 4); for (let i = 0; i < o.w; i++) R(c, "#f2ead3", x + i * T + 8, y + 9, 14, 8); break;
      case "drafting": R(c, "rgba(0,0,0,0.2)", x + 3, y + h - 3, w - 2, 6); R(c, WOOD_D, x + 4, y + 22, 6, h - 22); R(c, WOOD_D, x + w - 10, y + 22, 6, h - 22); R(c, WOOD_L, x, y + 8, w, 6); R(c, "#dfe9f3", x + 3, y + 3, w - 6, 16); R(c, "#9fb9d4", x + 3, y + 3, w - 6, 1); for (let gx = 9; gx < w - 6; gx += 6) R(c, "#b7cde2", x + gx, y + 4, 1, 14); for (let gy = 8; gy < 18; gy += 5) R(c, "#b7cde2", x + 4, y + gy, w - 8, 1); R(c, "#b42b2b", x + 12, y + 9, 16, 2); R(c, "#2f5d8a", x + 12, y + 9, 2, 8); R(c, "#2f5d8a", x + 12, y + 15, 16, 2); R(c, "#e8c547", x + w - 12, y + 12, 8, 2); break;
      case "desk": R(c, "rgba(0,0,0,0.2)", x + 4, y + h - 3, w, 6); R(c, WOOD_D, x, y + 8, w, h - 8); R(c, WOOD_L, x, y + 4, w, 8); R(c, "#f2ead3", x + 14, y + 4, 18, 6); R(c, "#8a2f2f", x + w - 20, y + 3, 10, 7); R(c, "#2f5d8a", x + w - 30, y + 4, 8, 6); break;
      case "pupil_desk": R(c, "rgba(0,0,0,0.2)", x + 2, y + 26, w, 5); R(c, WOOD_L, x + 2, y + 8, w - 4, 10); R(c, WOOD_D, x + 4, y + 18, 4, 10); R(c, WOOD_D, x + w - 8, y + 18, 4, 10); R(c, "#f2ead3", x + 10, y + 9, 12, 6); R(c, WOOD, x + 6, y + 26, w - 12, 5); break;
      case "menu":
        // a small chalk menu board in a wooden frame, hung on the café wall
        R(c, WOOD_D, x + 4, y + 10, w - 8, h - 16); R(c, "#2a3a32", x + 7, y + 13, w - 14, h - 22);
        R(c, "#e8eef3", x + 18, y + 17, w - 36, 2);
        for (let i = 0; i < 4; i++) { R(c, "#dfe6e8", x + 12, y + 24 + i * 7, 14 + (i * 7) % 12, 1); R(c, "#f2d27a", x + w - 22, y + 24 + i * 7, 6, 1); }
        R(c, "#c9a06a", x + 4, y + 10, w - 8, 2); R(c, WOOD_DD, x + w / 2 - 6, y + 5, 12, 2); R(c, WOOD_DD, x + w / 2 - 1, y + 5, 2, 6);
        break;
      case "chalkboard": R(c, WOOD_D, x, y + 12, w, h - 14); R(c, "#2a3d34", x + 4, y + 16, w - 8, h - 22); R(c, "#e8eef3", x + 12, y + 24, 30, 2); R(c, "#e8eef3", x + 12, y + 32, 52, 2); R(c, "#e8eef3", x + 12, y + 40, 22, 2); R(c, "#e8eef3", x + w - 54, y + 26, 8, 8); break;
      case "board": R(c, WOOD_D, x, y + 8, w, h - 10); R(c, "#c9a06a", x + 4, y + 12, w - 8, h - 18); [[10, 16, "#f6ecd0"], [40, 20, "#f2dca0"], [72, 16, "#f6ecd0"], [100, 22, "#e8d4a8"]].forEach(([dx, dy, col]) => { if (dx < w - 20) { R(c, col, x + dx, y + dy, 18, 20); R(c, "#c0392b", x + dx + 8, y + dy - 1, 3, 3); } }); break;
      case "flag": R(c, WOOD_DD, x + 14, y + 6, 3, h); R(c, "#2f5d8a", x + 17, y + 8, 16, 22); R(c, "#f2ead3", x + 21, y + 14, 8, 8); break;
      case "trophy": R(c, WOOD_D, x, y + 6, w, T - 6); R(c, "#3b2813", x + 3, y + 9, w - 6, T - 12); for (let i = 0; i < o.w; i++) { R(c, "#e2b04a", x + i * T + 12, y + 14, 8, 10); R(c, "#e2b04a", x + i * T + 9, y + 12, 14, 3); R(c, "#e2b04a", x + i * T + 14, y + 24, 4, 3); } break;
      case "map_table": R(c, "rgba(0,0,0,0.2)", x + 4, y + T - 3, w, 6); R(c, WOOD_D, x, y + 10, w, T - 10); R(c, "#e8d9ae", x + 2, y + 4, w - 4, 14); R(c, "#4e7a4a", x + 8, y + 7, 22, 8); R(c, "#5a8ab0", x + 36, y + 8, 14, 6); R(c, "#c0392b", x + 28, y + 6, 3, 3); break;
      case "bunk": R(c, "rgba(0,0,0,0.2)", x + 2, y + h - 4, w, 6); R(c, WOOD_D, x, y + 6, w, h - 6); R(c, "#4e6a4a", x + 4, y + 10, w - 8, 14); R(c, "#e8e8e0", x + 4, y + 10, 14, 14); R(c, "#4e6a4a", x + 4, y + 36, w - 8, 18); R(c, "#e8e8e0", x + 4, y + 36, 14, 14); break;
      case "bed": R(c, "rgba(0,0,0,0.2)", x + 2, y + h - 4, w, 6); R(c, WOOD_D, x, y + 4, w, h - 4); R(c, "#e8e0cc", x + 4, y + 8, w - 8, 22); R(c, "#f6f2e6", x + 6, y + 10, w - 12, 12); R(c, "#2f5d8a", x + 4, y + 30, w - 8, h - 36); R(c, "#2a4d78", x + 4, y + 30, w - 8, 3); break;
      case "kitchen": R(c, "rgba(0,0,0,0.2)", x + 2, y + T - 4, w, 6); R(c, WOOD_D, x, y - 6, w, T + 6); for (let i = 0; i < o.w; i++) { R(c, WOOD, x + i * T + 2, y - 4, T - 4, 18); R(c, WOOD_L, x + i * T + 4, y - 2, T - 8, 14); R(c, "#e2b04a", x + i * T + 22, y + 4, 3, 3); } R(c, "#c8c1ae", x, y + 14, w, 6); R(c, WOOD, x + 2, y + 20, w - 4, 10); break;
      case "toolrack": R(c, WOOD_D, x, y + 6, w, h - 8); R(c, "#3b2813", x + 3, y + 9, w - 6, h - 14); for (let i = 0; i < o.w * 2; i++) { R(c, "#8d97a0", x + 8 + i * 15, y + 14, 3, 22); R(c, WOOD, x + 7 + i * 15, y + 34, 5, 10); } break;
      case "workbench": R(c, "rgba(0,0,0,0.2)", x + 4, y + T - 3, w, 6); R(c, WOOD_D, x + 4, y + 14, 6, T - 14); R(c, WOOD_D, x + w - 10, y + 14, 6, T - 14); R(c, WOOD_L, x, y + 4, w, 12); R(c, WOOD, x, y + 14, w, 4); R(c, "#8d97a0", x + 10, y + 2, 14, 4); R(c, "#c0392b", x + 40, y + 1, 10, 6); break;
      case "frames": {
        const fixed = !o.fix || (ACM.Repairs && ACM.Repairs.fixed(o.fix));
        for (let i = 0; i < 4; i++) {
          const fx = x + 6 + i * 30, fy = y + 14 + (i % 2) * 6, tilt = fixed ? 0 : [3, -4, 5, -2][i];
          if (!fixed && i === 2) { R(c, "#2a1d12", fx - 1, fy + 28, 24, 4); R(c, WOOD_D, fx + 2, fy + 28, 8, 2); continue; }   // one frame has fallen
          R(c, WOOD_DD, fx, fy + tilt, 22, 26); R(c, fixed ? "#c9a06a" : "#a98048", fx + 2, fy + 2 + tilt, 18, 22); R(c, ["#5a8ab0", "#7aa84c", "#c9744a", "#8a6ab0"][i], fx + 4, fy + 5 + tilt, 14, 10); R(c, "#f2ead3", fx + 4, fy + 17 + tilt, 14, 3);
          if (!fixed) { R(c, "#1b120a", fx + 6, fy + 3 + tilt, 1, 12); R(c, "#e8e8e8", fx + 5, fy + 8 + tilt, 4, 1); } else { R(c, "#e2b04a", fx + 8, fy + 24, 6, 2); }
        }
        break; }
      case "butcher": { const fixed = !o.fix || ACM.Repairs.fixed(o.fix);
        /* a hard-maple edge-grain chopping block on four stout legs: the thick top shows its glued-up strips
           (light and dark maple) on the front edge, with a cleaver and a little herb bundle on top */
        const MP = ["#dcae6c", "#a8743e", "#d09c58", "#8e6034"];
        R(c, "rgba(0,0,0,0.22)", x + 2, y + 27, 28, 5);
        R(c, "#8a5a2e", x + 4, y + 16, 3, 12); R(c, "#8a5a2e", x + 25, y + 16, 3, 12);          // front legs
        R(c, "#6b4423", x + 6, y + 15, 2, 11); R(c, "#6b4423", x + 24, y + 15, 2, 11);         // back legs (in shadow)
        R(c, "#7a5230", x + 5, y + 23, 22, 2);                                                  // stretcher / lower rail
        R(c, "#5a3a1e", x + 1, y + 3, 30, 14);                                                    // a dark outline round the block
        R(c, fixed ? "#e2bb7c" : "#b48a58", x + 2, y + 4, 28, 5);                               // the top surface
        if (fixed) for (let i = 0; i < 4; i++) R(c, "#c99a5c", x + 4 + i * 7, y + 5, 4, 3);       // end-grain checks on top
        R(c, "rgba(255,255,255,0.25)", x + 3, y + 4, 26, 1);
        for (let i = 0; i < 7; i++) R(c, fixed ? MP[i % 4] : ["#a07a48", "#8a6a3a"][i % 2], x + 2 + i * 4, y + 9, 4, 7);   // edge-grain strips
        R(c, "rgba(0,0,0,0.25)", x + 2, y + 15, 28, 1);
        if (fixed) { R(c, "#8d97a0", x + 18, y + 2, 8, 3); R(c, "#e8eef3", x + 18, y + 2, 8, 1); R(c, "#3b2416", x + 14, y + 3, 4, 2); R(c, "#4f8a3c", x + 5, y + 2, 5, 3); R(c, "#6fae55", x + 6, y + 1, 2, 2); }
        else { R(c, "#1b120a", x + 14, y + 4, 2, 12); R(c, "#1b120a", x + 16, y + 9, 4, 2); }   // the old crack
        break; }
      case "nightstand": { const fixed = !o.fix || ACM.Repairs.fixed(o.fix);
        /* a Shaker bedside table in black cherry: tapered legs, two drawers with turned knobs, a lamp on top */
        const CH = fixed ? ["#9c4a2a", "#7a3720", "#b8613a", "#5c2a18"] : [WOOD, WOOD_D, WOOD_L, WOOD_DD];
        R(c, "rgba(0,0,0,0.2)", x + 4, y + 27, 24, 5);
        R(c, CH[3], x + 6, y + 22, 3, 7); R(c, CH[3], x + 23, y + 22, 3, 7); R(c, CH[3], x + 7, y + 28, 2, 1); R(c, CH[3], x + 23, y + 28, 2, 1);   // tapered legs
        R(c, CH[1], x + 5, y + 8, 22, 15);
        R(c, CH[2], x + 3, y + 6, 26, 3); R(c, "rgba(255,255,255,0.2)", x + 4, y + 6, 24, 1);
        if (fixed) { R(c, CH[0], x + 7, y + 10, 18, 5); R(c, "#e2b04a", x + 15, y + 12, 2, 2); R(c, CH[0], x + 7, y + 16, 18, 5); R(c, "#e2b04a", x + 15, y + 18, 2, 2); R(c, "#f6d98a", x + 19, y + 0, 6, 6); R(c, "#7a5230", x + 21, y + 4, 2, 2); }
        else { R(c, "#1b120a", x + 7, y + 10, 18, 5); R(c, CH[0], x + 7, y + 16, 18, 5); R(c, "#555e66", x + 12, y + 11, 2, 2); R(c, "#1b120a", x + 10, y + 6, 1, 5); R(c, WOOD_DD, x + 22, y + 22, 6, 7); }
        break; }
      case "coffeetable": { const fixed = !o.fix || ACM.Repairs.fixed(o.fix);
        /* a black walnut live-edge slab: dark wood, a wavy natural edge along the back, an arched stretcher below */
        const WN = fixed ? ["#5a3a24", "#3f2818", "#7a5236", "#2a1a10"] : [WOOD, WOOD_D, WOOD_L, WOOD_DD];
        R(c, "rgba(0,0,0,0.2)", x + 4, y + 26, w - 4, 6);
        R(c, WN[1], x + 6, y + 16, 5, 13); R(c, WN[1], x + w - 12, y + 16, 5, fixed ? 13 : 7);
        if (fixed) for (let i = 0; i < w - 20; i++) { const ay = Math.round(Math.sin((i / (w - 20)) * Math.PI) * 4); R(c, WN[1], x + 10 + i, y + 23 - ay, 1, 2); }   // the arched stretcher
        R(c, WN[0], x + 2, y + 9, w - 4, 8);
        // the live edge: a wavy back edge with a pale strip of sapwood, and a few grain lines
        for (let i = 0; i < w - 4; i++) { const e = Math.round(Math.sin(i * 0.35) * 1.5 + Math.sin(i * 0.13) * 1.5); R(c, fixed ? "#c9a06a" : WN[2], x + 2 + i, y + 7 + e, 1, 2); R(c, WN[0], x + 2 + i, y + 9 + e, 1, 1); }
        if (fixed) { R(c, WN[2], x + 6, y + 12, 14, 1); R(c, WN[2], x + 24, y + 14, 18, 1); R(c, WN[2], x + 12, y + 15, 10, 1); }
        R(c, WN[3], x + 2, y + 16, w - 4, 2);
        if (fixed) { R(c, "#2f7d6d", x + w - 22, y + 5, 10, 5); R(c, "#f2ead3", x + w - 20, y + 6, 6, 2); } else { R(c, "#1b120a", x + 20, y + 9, 2, 8); R(c, WOOD_DD, x + w - 14, y + 22, 8, 6); R(c, "#555e66", x + w - 16, y + 18, 2, 6); }
        break; }
      /* ---------------- the cabin on the Split: hunting-lodge furniture ---------------- */
      case "lodge_bed": {
        /* a king bed of peeled spruce logs: four posts with rounded tops, a log headboard, a wool plaid blanket
           (or Mrs. Gable's log-cabin quilt) and a fur throw folded across the foot */
        const LG = ["#5a3a1e", "#8a5a30", "#b98a52", "#d9b17a"];
        const log = (lx, ly, lw, lh, vert) => {
          R(c, LG[0], lx, ly, lw, lh);
          if (vert) { R(c, LG[1], lx + 1, ly, lw - 2, lh); R(c, LG[2], lx + 2, ly, Math.max(1, (lw - 4) / 2), lh); R(c, LG[3], lx + 2, ly, 1, lh); }
          else { R(c, LG[1], lx, ly + 1, lw, lh - 2); R(c, LG[2], lx, ly + 2, lw, Math.max(1, (lh - 4) / 2)); R(c, LG[3], lx, ly + 2, lw, 1); }
        };
        R(c, "rgba(0,0,0,0.22)", x + 2, y + h - 3, w, 7);
        log(x + 2, y - 10, w - 4, 7); log(x + 2, y - 2, w - 4, 7);                           // headboard rails
        for (let i = 0; i < 5; i++) R(c, LG[0], x + 10 + i * 10, y - 3, 1, 2);                // the joints show between the rails
        log(x, y - 18, 8, h + 14, true); log(x + w - 8, y - 18, 8, h + 14, true);             // posts
        R(c, LG[3], x + 1, y - 21, 6, 4); R(c, LG[3], x + w - 7, y - 21, 6, 4);              // rounded tops
        R(c, LG[2], x + 2, y - 22, 4, 1); R(c, LG[2], x + w - 6, y - 22, 4, 1);
        R(c, "#efe7d2", x + 8, y + 5, w - 16, 14); R(c, "#fffaf0", x + 10, y + 6, 20, 9); R(c, "#fffaf0", x + w - 30, y + 6, 20, 9);   // pillows
        R(c, "#d8ccb0", x + 10, y + 14, 20, 2); R(c, "#d8ccb0", x + w - 30, y + 14, 20, 2);
        const by = y + 19, bh = h - 30;
        if (o.quilt) {
          const QC = ["#b8302a", "#e2b04a", "#4e7a4a", "#2f5d8a", "#f2ead3", "#8a5a30"];
          pixT(c, x + 8, by, w - 16, bh, (px, py) => { const lx = px - x - 8, ly = py - by, cx = Math.floor(lx / 8), cy = Math.floor(ly / 8), mx = lx % 8, my = ly % 8;
            if (mx === 0 || my === 0) return [242, 234, 211];
            const ring = Math.min(mx, my, 7 - mx, 7 - my);
            return hexA(ring >= 3 ? "#b8302a" : QC[(cx * 3 + cy * 5 + ring) % 6]); });
        } else {
          // red and black buffalo check
          pixT(c, x + 8, by, w - 16, bh, (px, py) => { const a = ((px - x) >> 3) & 1, b = ((py - by) >> 3) & 1;
            return a && b ? [28, 22, 26] : a || b ? [118, 26, 24] : [178, 38, 32]; });
        }
        R(c, "rgba(0,0,0,0.18)", x + 8, by, w - 16, 2);
        // the fur throw at the foot
        pixT(c, x + 6, y + h - 16, w - 12, 9, (px, py) => { const f = hsh(px, py >> 1, 650); return hexA(f > 0.7 ? "#a88a62" : f > 0.3 ? "#8a6a44" : "#6e5232"); });
        R(c, "#5a4026", x + 6, y + h - 8, w - 12, 1);
        log(x, y + h - 10, w, 6);                                                             // footboard rail
        break; }
      case "log_bunk": {
        /* the old ranger's bunk: a rough pole frame, a thin ticking mattress and a grey army blanket */
        const P = ["#3f2a16", "#6b4a2a", "#8a6a44"];
        R(c, "rgba(0,0,0,0.22)", x + 2, y + h - 3, w, 6);
        R(c, P[0], x + 4, y - 6, 5, h + 4); R(c, P[1], x + 5, y - 6, 2, h + 4); R(c, P[0], x + w - 9, y - 6, 5, h + 4); R(c, P[1], x + w - 8, y - 6, 2, h + 4);
        R(c, P[0], x + 2, y - 2, w - 4, 5); R(c, P[2], x + 2, y - 1, w - 4, 1);
        R(c, "#cfc6ad", x + 7, y + 4, w - 14, h - 14);                                        // mattress ticking
        for (let i = 0; i < (w - 14) / 4; i++) R(c, "#a9a088", x + 8 + i * 4, y + 4, 1, h - 14);
        R(c, "#e2dccb", x + 10, y + 6, 18, 8);
        R(c, "#6a6e64", x + 7, y + 20, w - 14, h - 32); R(c, "#7c8074", x + 7, y + 20, w - 14, 2); R(c, "#2e302a", x + 7, y + 26, w - 14, 2); R(c, "#2e302a", x + 7, y + h - 18, w - 14, 2);
        R(c, P[0], x + 2, y + h - 12, w - 4, 5); R(c, P[2], x + 2, y + h - 11, w - 4, 1);
        break; }
      case "hearth": {
        /* a fieldstone hearth with a cast-iron box stove on it, its pipe up the wall, a log in the fire */
        R(c, "rgba(0,0,0,0.22)", x, y + h - 3, w + 2, 6);
        pixT(c, x, y + 14, w, h - 14, (px, py) => { const sx = Math.floor((px - x + (Math.floor((py - y) / 6) % 2) * 5) / 10), sy = Math.floor((py - y) / 6), lx = (px - x + (sy % 2) * 5) % 10, ly = (py - y) % 6;
          if (lx === 0 || ly === 0) return [92, 84, 76];
          const v = hsh(sx, sy, 655); return hexA(v > 0.66 ? "#a89a8a" : v > 0.33 ? "#8e8274" : "#b6a48c"); });
        const sx = x + w / 2 - 16;
        R(c, "#2a2c30", sx + 4, y + 22, 3, 6); R(c, "#2a2c30", sx + 25, y + 22, 3, 6);           // legs
        R(c, "#2a2c30", sx, y + 2, 32, 22); R(c, "#3e4248", sx + 1, y + 3, 30, 3);
        R(c, "#1a1b1e", sx + 6, y + 9, 20, 11); R(c, "#e8742a", sx + 8, y + 13, 16, 6); R(c, "#f6c04a", sx + 11, y + 15, 8, 3); R(c, "#fff1b8", sx + 14, y + 16, 3, 1);
        R(c, "#55595f", sx + 15, y + 9, 2, 11);                                                    // the door's middle bar
        R(c, "#2a2c30", sx + 20, y - 26, 7, 30); R(c, "#3e4248", sx + 21, y - 26, 2, 30); R(c, "#55595f", sx + 18, y - 10, 11, 2);   // stove pipe and damper
        R(c, "#8d97a0", sx - 6, y + 4, 5, 5); R(c, "#555e66", sx - 4, y + 2, 1, 3);              // a kettle on the side
        // woodbox of split maple beside it
        const wx = x + w - 13;
        R(c, "#5a3a1e", wx, y + 10, 12, 16); for (let i = 0; i < 3; i++) { R(c, "#c99a5c", wx + 1 + i * 4, y + 6, 3, 6); R(c, "#e6c48e", wx + 1 + i * 4, y + 6, 3, 1); }
        break; }
      case "lodge_table": {
        /* a thick slab table on log legs, with stump stools tucked round it and a candle in a tin */
        R(c, "rgba(0,0,0,0.22)", x + 2, y + h - 3, w, 6);
        R(c, "#5a3a1e", x + 6, y + 14, 6, h - 12); R(c, "#5a3a1e", x + w - 12, y + 14, 6, h - 12);
        R(c, "#8a5a30", x + 7, y + 14, 2, h - 12); R(c, "#8a5a30", x + w - 11, y + 14, 2, h - 12);
        R(c, "#6b4423", x - 2, y + 4, w + 4, 12); R(c, "#b98a52", x - 2, y + 4, w + 4, 6); R(c, "#d9b17a", x - 2, y + 4, w + 4, 1);
        R(c, "#9a6a3e", x + 10, y + 6, 18, 1); R(c, "#9a6a3e", x + 30, y + 8, 22, 1);
        R(c, "#8d97a0", x + w / 2 - 4, y + 2, 8, 4); R(c, "#f2ead3", x + w / 2 - 1, y - 4, 3, 6); R(c, "#f6c04a", x + w / 2 - 1, y - 7, 3, 3);
        R(c, "#e8d49a", x + 8, y + 6, 12, 6); R(c, "#c9a06a", x + 9, y + 7, 10, 1);            // the renovation plans
        const stump = (sx2, sy2) => { R(c, "rgba(0,0,0,0.2)", sx2 + 1, sy2 + 12, 14, 4); R(c, "#5a3a1e", sx2 + 1, sy2 + 4, 12, 10); R(c, "#6b4423", sx2 + 3, sy2 + 4, 2, 10); R(c, "#d9b17a", sx2, sy2, 14, 5); R(c, "#b98a52", sx2 + 3, sy2 + 1, 8, 3); R(c, "#9a6a3e", sx2 + 5, sy2 + 2, 4, 1); };
        stump(x - 16, y + 12); stump(x + w + 2, y + 12);
        break; }
      case "lodge_kitchen": {
        /* a hard-maple counter with a butcher-block top, open shelf of enamel mugs, a skillet on a nail */
        R(c, "rgba(0,0,0,0.22)", x + 2, y + T - 4, w, 6);
        R(c, "#6b4423", x, y - 19, w - 24, 3); for (let i = 0; i < 4; i++) { R(c, ["#2f5d8a", "#f2ead3", "#b8302a", "#4e7a4a"][i % 4], x + 4 + i * 16, y - 27, 8, 8); R(c, "#1b1d21", x + 5 + i * 16, y - 26, 6, 1); }
        R(c, "#1b1d21", x + w - 20, y - 16, 14, 12); R(c, "#33363b", x + w - 18, y - 14, 10, 8); R(c, "#1b1d21", x + w - 14, y - 26, 2, 11);   // cast-iron skillet
        R(c, "#5a3a1e", x, y - 2, w, T + 2);
        for (let i = 0; i < o.w; i++) { R(c, "#8a5a30", x + i * T + 3, y + 8, T - 6, 18); R(c, "#9a6a3e", x + i * T + 5, y + 10, T - 10, 14); R(c, "#2a2c30", x + i * T + T / 2 - 2, y + 12, 4, 2); }
        for (let i = 0; i < w / 4; i++) R(c, ["#dcae6c", "#a8743e", "#d09c58", "#c48e4e"][i % 4], x + i * 4, y - 2, 4, 8);
        R(c, "rgba(255,255,255,0.25)", x, y - 2, w, 1);
        R(c, "#8d97a0", x + 10, y - 6, 10, 4); R(c, "#e8eef3", x + 10, y - 6, 10, 1);             // an enamel basin
        break; }
      case "lantern": {
        /* a brass oil lantern on a peg stand */
        R(c, "rgba(0,0,0,0.2)", x + 8, y + 27, 16, 4);
        R(c, "#3b2813", x + 14, y + 8, 4, 20); R(c, "#3b2813", x + 9, y + 26, 14, 3);
        R(c, "#a8862a", x + 9, y - 2, 14, 3); R(c, "#e2b04a", x + 10, y + 1, 12, 2);
        R(c, "#fff1b8", x + 11, y + 3, 10, 9); R(c, "#f6c04a", x + 14, y + 6, 4, 5); R(c, "#a8862a", x + 10, y + 3, 1, 9); R(c, "#a8862a", x + 21, y + 3, 1, 9);
        R(c, "#a8862a", x + 9, y + 12, 14, 3); R(c, "#7a5a1a", x + 15, y - 6, 2, 4);
        R(c, "rgba(255,225,140,0.18)", x - 8, y - 6, 48, 40);
        break; }
      case "braided_rug": {
        /* an oval rag rug braided from old flannel: rings of red, cream, blue and green */
        const RC = ["#7a2a22", "#e2d6b8", "#2f5d8a", "#4e7a4a", "#b8302a", "#8a6a44"];
        pixI(c, x, y, w, h, (px, py) => { const dx = (px - x - w / 2) / (w / 2), dy = (py - y - h / 2) / (h / 2), r = Math.sqrt(dx * dx + dy * dy);
          if (r > 1) return null;
          const ring = Math.floor(r * 9), col = hexA(RC[ring % RC.length]);
          return ((px + py) & 1) ? mixA(col, [0, 0, 0], 0.12) : col; });
        break; }
      case "antlers": {
        /* a deer rack on a shield-shaped plaque, high on the log wall: two curving beams, each with tines rising off it */
        const px = x + w / 2, py = y + 24;
        R(c, "#3f2a16", px - 7, py - 2, 14, 18); R(c, "#6b4423", px - 5, py, 10, 14); R(c, "#8a5a30", px - 3, py + 1, 2, 12); R(c, "#3f2a16", px - 4, py + 15, 8, 3);
        R(c, "#7a6a54", px - 4, py - 3, 8, 4);                                                    // the skull cap
        const A = "#efe4c8", AD = "#b8aa8a";
        [-1, 1].forEach((sd) => {
          for (let i = 0; i <= 22; i++) {                                                      // the main beam: out, then up and forward
            const bx = px + sd * (3 + i), by = py - 2 - Math.round((i / 22) * (i / 22) * 18) + (i < 6 ? -Math.round(i / 3) : 0);
            R(c, A, sd > 0 ? bx : bx - 1, by, 2, 2); R(c, AD, sd > 0 ? bx : bx - 1, by + 2, 2, 1);
          }
          [[7, 9], [13, 11], [18, 8]].forEach(([at, len]) => {                                  // tines
            const bx = px + sd * (3 + at), by = py - 2 - Math.round((at / 22) * (at / 22) * 18) - (at < 6 ? 2 : 0);
            for (let k = 1; k <= len; k++) R(c, k > len - 2 ? "#fff8e6" : A, (sd > 0 ? bx : bx - 1) - sd * Math.floor(k / 4), by - k, 2, 1);
          });
        });
        break; }
      case "paddles": {
        /* two canoe paddles crossed on the wall, with a wicker fishing creel hung between */
        const pad = (flip) => { for (let i = 0; i < 40; i++) { const px = flip ? x + w - 10 - i : x + 10 + i, py = y + 6 + i * 0.75; R(c, "#c9a06a", px, py, 2, 2); }
          const bx = flip ? x + 8 : x + w - 18; R(c, "#a8743e", bx, y + 32, 10, 18); R(c, "#c99a5c", bx + 2, y + 34, 6, 14); R(c, flip ? "#2f5d8a" : "#b8302a", bx, y + 30, 10, 3); };
        pad(false); pad(true);
        R(c, "#8a6a44", x + w / 2 - 8, y + 26, 16, 14); for (let i = 0; i < 4; i++) R(c, "#a88a62", x + w / 2 - 8, y + 28 + i * 3, 16, 1); R(c, "#5a3a1e", x + w / 2 - 9, y + 25, 18, 2);
        break; }
      case "picture": {
        /* one framed picture in a rough barnwood frame: Clara's watercolour of the Split, or the Captain's chart */
        const fx = x + 3, fy = y + 10, fw = w - 6, fh = 24;
        R(c, "#3b2813", fx + 12, fy - 5, 2, 5);
        R(c, "#5a3a1e", fx, fy, fw, fh); R(c, "#8a6a44", fx + 1, fy + 1, fw - 2, 1);
        if (o.art === "chart") { R(c, "#e8d9ae", fx + 3, fy + 3, fw - 6, fh - 6); R(c, "#5a8ab0", fx + 3, fy + 3, fw - 12, 8); R(c, "#4e7a4a", fx + fw - 12, fy + 6, 8, 12); R(c, "#8a5a30", fx + 6, fy + 14, 10, 1); R(c, "#c0392b", fx + 12, fy + 9, 2, 2); }
        else { R(c, "#a9d6f2", fx + 3, fy + 3, fw - 6, 8); R(c, "#5a8ab0", fx + 3, fy + 11, fw - 6, fh - 14); R(c, "#b8452a", fx + 3, fy + 8, 9, 10); R(c, "#4e7a4a", fx + 3, fy + 7, 9, 2); R(c, "#b8452a", fx + 14, fy + 10, 3, 6); }
        break; }
      case "snowshoes": {
        /* MacLeod's old ash snowshoes, crossed on the wall */
        [-1, 1].forEach((sd) => { const cx = x + w / 2 + sd * 5;
          pixT(c, cx - 7, y + 8, 14, 34, (px, py) => { const dx = (px - cx) / 7, dy = (py - y - 22) / 16; const r = dx * dx + dy * dy; if (r > 1 || py > y + 40) return null; if (r > 0.7) return [201, 160, 106]; return ((px + py) % 3 === 0) ? [138, 106, 68] : null; });
          R(c, "#a8743e", cx - 1, y + 36, 2, 8); });
        R(c, "#3b2813", x + w / 2 - 1, y + 6, 2, 3);
        break; }
      case "camp_chest": {
        /* a pine blanket chest with iron straps, the striped wool point blanket folded on top */
        R(c, "rgba(0,0,0,0.2)", x + 2, y + 27, w, 5);
        R(c, "#5a3a1e", x + 2, y + 10, w - 4, 18); R(c, "#8a5a30", x + 3, y + 12, w - 6, 14);
        R(c, "#2a2c30", x + 7, y + 10, 3, 18); R(c, "#2a2c30", x + w - 10, y + 10, 3, 18); R(c, "#e2b04a", x + w / 2 - 2, y + 15, 4, 4);
        if (o.blanket) { R(c, "#f2ead3", x + 3, y + 3, w - 6, 9); R(c, "#4e7a4a", x + 3, y + 4, w - 6, 2); R(c, "#e2b04a", x + 3, y + 6, w - 6, 1); R(c, "#b8302a", x + 3, y + 7, w - 6, 2); R(c, "#1b1d21", x + 3, y + 9, w - 6, 1); }
        else { R(c, "#6b4423", x + 2, y + 7, w - 4, 4); R(c, "#9a6a3e", x + 2, y + 7, w - 4, 1); }
        break; }
      default: R(c, WOOD, x, y, w, h);
    }
    if (o.fix && o.t !== "frames" && o.t !== "butcher" && o.t !== "nightstand" && o.t !== "coffeetable") overlayRepair(c, o, x, y, w, h);
  }

  function drawBackground(c, def, hour) {
    c.imageSmoothingEnabled = false;
    drawFloor(c, def, def.w, def.h);
    drawWalls(c, def, def.w, def.h, hour);
    windowLight(c, def, hour);
    // flat decor first (rugs); wall-mounted items too
    def.objs.forEach((o) => { if (o.t === "rug" || o.t === "braided_rug") drawObject(c, o, 0); });
  }

  const cache = {};
  function getBackground(def, hourKey) {
    const k = (def.bgKey || def.name) + "|" + hourKey + "|" + (ACM.Repairs ? ACM.Repairs.sig() : "");
    if (cache[k]) return cache[k];
    const cv = document.createElement("canvas");
    cv.width = def.w * T; cv.height = def.h * T;
    const c = cv.getContext("2d");
    drawBackground(c, def, hourKey === "d" ? 12 : hourKey === "e" ? 18 : hourKey === "m" ? 6.5 : 23);
    def.objs.forEach((o) => { if (o.wall) drawObject(c, o, 0); });
    return (cache[k] = cv);
  }
  const hourKey = (hour) => (hour >= 7.5 && hour < 17.5 ? "d" : hour >= 17.5 && hour < 20 ? "e" : hour >= 5.5 && hour < 7.5 ? "m" : "n");

  return { drawObject, getBackground, hourKey };
})();
