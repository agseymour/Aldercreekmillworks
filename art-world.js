window.ACM = window.ACM || {};

/**
 * ACM.ArtWorld — everything that paints the Blomidon tile map:
 * seasonal ground cache, tree sprites, props, scenery, weather overlay, minimap.
 */
ACM.ArtWorld = (function () {
  const U = ACM.ArtUtil;
  const { shade, R, blob, beam, mk } = U;
  const M = ACM.Map;
  const T = M.T, W = M.W, H = M.H, TYPE = M.TYPE;
  const hash = M.hash;

  const PAL = {
    Spring: { grass: "#5b9a4c", alt: "#68ab58", dark: "#4a8640", path: "#c4a97c", pathD: "#a98f63", water: "#4a8fd6", waterD: "#3b7bc0", waterL: "#8cc4f0", sand: "#e0cf9c", cobble: "#9a9a96", flower: ["#f5e663", "#ffffff", "#f4a7c3", "#c8a2e8"] },
    Summer: { grass: "#4c8a3f", alt: "#589b49", dark: "#3d7634", path: "#c0a374", pathD: "#a48a5c", water: "#2f78d0", waterD: "#2663ac", waterL: "#7ab6ec", sand: "#e8d49a", cobble: "#9c9c97", flower: ["#f5e663", "#ffffff", "#ef6f6f", "#f4a7c3"] },
    Autumn: { grass: "#908442", alt: "#a2954c", dark: "#7a6f36", path: "#b08d57", pathD: "#957446", water: "#3d78a6", waterD: "#2f6590", waterL: "#7fb0d2", sand: "#d6c08a", cobble: "#8f8c86", flower: ["#d9742a", "#e8b030", "#b9472a", "#d9742a"] },
    Winter: { grass: "#e1ebf3", alt: "#d3e1ec", dark: "#bccfde", path: "#a9b4c0", pathD: "#8b97a5", water: "#9fd2ee", waterD: "#7fbbdc", waterL: "#e6f5fc", sand: "#d8d9d2", cobble: "#a5abb4", flower: ["#ffffff", "#e6f0f8", "#ffffff", "#ffffff"] }
  };

  Object.keys(PAL).forEach((k) => {
    const p = PAL[k], g = U.parse(p.grass), l = U.parse(p.alt);
    p.alt2 = "#" + g.map((v, i) => Math.round(v * 0.5 + l[i] * 0.5).toString(16).padStart(2, "0")).join("");
  });

  /* ------------------------------------------------------------------ ground */
  const groundCache = {};
  const miniCache = {};

  function tileT(tx, ty) {
    return M.inb(tx, ty) ? M.tiles[ty * W + tx] : TYPE.WATER;
  }

  function fringe(c, tx, ty, x, y, col, dark) {
    // jagged grass fringe on any edge of a non-grass tile that touches grass
    const nb = [[0, -1], [0, 1], [-1, 0], [1, 0]];
    nb.forEach(([dx, dy]) => {
      if (tileT(tx + dx, ty + dy) !== TYPE.GRASS) return;
      for (let i = 0; i < T; i += 2) {
        const d = 2 + Math.floor(hash(tx * 32 + i, ty * 3 + dx * 7 + dy, 90) * 4);
        if (dy === -1) { R(c, col, x + i, y, 2, d); R(c, dark, x + i, y + d, 2, 1); }
        else if (dy === 1) { R(c, col, x + i, y + T - d, 2, d); R(c, dark, x + i, y + T - d - 1, 2, 1); }
        else if (dx === -1) { R(c, col, x, y + i, d, 2); R(c, dark, x + d, y + i, 1, 2); }
        else { R(c, col, x + T - d, y + i, d, 2); R(c, dark, x + T - d - 1, y + i, 1, 2); }
      }
    });
  }

  function drawTile(c, tx, ty, season, p) {
    const t = tileT(tx, ty), x = tx * T, y = ty * T;
    if (t === TYPE.GRASS) {
      const patch = hash(tx >> 2, ty >> 2, 50) * 0.45 + hash(tx >> 1, ty >> 1, 51) * 0.3 + hash(tx, ty, 52) * 0.25 > 0.64;
      R(c, patch ? p.alt2 : p.grass, x, y, T, T);
      for (let k = 0; k < 6; k++) {
        const fx = x + Math.floor(hash(tx, ty, 10 + k) * 29), fy = y + Math.floor(hash(tx, ty, 20 + k) * 29);
        const r = hash(tx, ty, 30 + k);
        if (r < 0.4) { R(c, p.dark, fx, fy, 1, 3); R(c, p.dark, fx + 1, fy + 1, 1, 2); }
        else if (r < 0.7) R(c, p.alt, fx, fy, 3, 1);
        else R(c, p.dark, fx, fy + 2, 2, 1);
      }
      const r2 = hash(tx, ty, 99);
      if ((season === "Spring" || season === "Summer") && r2 < 0.09) {
        const col = p.flower[Math.floor(hash(tx, ty, 98) * 4)];
        const fx = x + 6 + Math.floor(hash(tx, ty, 97) * 18), fy = y + 6 + Math.floor(hash(tx, ty, 96) * 18);
        R(c, "#3c7a35", fx + 1, fy + 2, 1, 3);
        R(c, col, fx, fy, 3, 3);
        R(c, "#f7e08a", fx + 1, fy + 1, 1, 1);
      } else if (season === "Autumn" && r2 < 0.12) {
        const fx = x + 4 + Math.floor(hash(tx, ty, 95) * 22), fy = y + 4 + Math.floor(hash(tx, ty, 94) * 22);
        R(c, p.flower[Math.floor(hash(tx, ty, 93) * 4)], fx, fy, 3, 2);
      } else if (season === "Winter" && r2 < 0.18) {
        const fx = x + Math.floor(hash(tx, ty, 92) * 26), fy = y + Math.floor(hash(tx, ty, 91) * 26);
        R(c, "#ffffff", fx, fy, 4, 2);
        R(c, "#c3d6e5", fx + 1, fy + 2, 3, 1);
      }
      return;
    }
    if (t === TYPE.PATH) {
      R(c, p.path, x, y, T, T);
      for (let k = 0; k < 7; k++) {
        const fx = Math.floor(hash(tx, ty, 40 + k) * 28), fy = Math.floor(hash(tx, ty, 50 + k) * 28);
        R(c, hash(tx, ty, 60 + k) < 0.5 ? p.pathD : shade(p.path, 0.14), x + fx, y + fy, 3, 2);
      }
      fringe(c, tx, ty, x, y, p.grass, p.dark);
      return;
    }
    if (t === TYPE.SAND) {
      R(c, p.sand, x, y, T, T);
      for (let k = 0; k < 6; k++) R(c, shade(p.sand, hash(tx, ty, 70 + k) < 0.5 ? -0.1 : 0.12), x + Math.floor(hash(tx, ty, 80 + k) * 29), y + Math.floor(hash(tx, ty, 85 + k) * 29), 2, 1);
      fringe(c, tx, ty, x, y, p.grass, p.dark);
      return;
    }
    if (t === TYPE.WATER) {
      R(c, p.water, x, y, T, T);
      for (let k = 0; k < 3; k++) R(c, p.waterD, x + Math.floor(hash(tx, ty, 100 + k) * 22), y + 4 + k * 10 + Math.floor(hash(tx, ty, 103 + k) * 4), 8 + Math.floor(hash(tx, ty, 106 + k) * 8), 2);
      const edge = (dx, dy) => tileT(tx + dx, ty + dy) !== TYPE.WATER && tileT(tx + dx, ty + dy) !== TYPE.BRIDGE;
      if (edge(0, -1)) R(c, p.waterL, x, y, T, 2);
      if (edge(0, 1)) R(c, p.waterL, x, y + T - 2, T, 2);
      if (edge(-1, 0)) R(c, p.waterL, x, y, 2, T);
      if (edge(1, 0)) R(c, p.waterL, x + T - 2, y, 2, T);
      if (season === "Winter") {
        R(c, "rgba(255,255,255,0.5)", x + 4, y + 6, 10, 1);
        R(c, "rgba(120,170,200,0.6)", x + 14, y + 6, 1, 8);
        R(c, "rgba(120,170,200,0.6)", x + 6, y + 20, 12, 1);
      }
      return;
    }
    if (t === TYPE.BRIDGE) {
      // deck planks with gaps, grain and nails; heavy rails with posts on the open sides
      const D = ramp5("#6e4a2a", "#a8794a", "#c9a06a"), Rl = ramp5("#3a2414", "#5a3a22", "#7e5632");
      const top = tileT(tx, ty - 1) !== TYPE.BRIDGE, bot = tileT(tx, ty + 1) !== TYPE.BRIDGE;
      const px1 = (col, xx, yy) => { c.fillStyle = "rgb(" + (col[0] | 0) + "," + (col[1] | 0) + "," + (col[2] | 0) + ")"; c.fillRect(x + xx, y + yy, 1, 1); };
      for (let yy = 0; yy < T; yy++) for (let xx = 0; xx < T; xx++) {
        const bx = (x + xx) % 8, k = Math.floor((x + xx) / 8);
        let tn = bx === 0 ? 0 : bx === 1 ? 3 : bx === 7 ? 1 : 2;
        if (tn === 2 && hash(x + xx, (y + yy) >> 2, 520 + k) > 0.84) tn = 1;
        if (tn === 2 && hash(k, ty, 521) > 0.8) tn = 3;                 // a newer, paler plank here and there
        if ((yy === 9 || yy === 22) && bx === 4) { px1([196, 200, 206], xx, yy); continue; }
        px1(D[tn], xx, yy);
      }
      const rail = (ry) => {
        for (let yy = 0; yy < 7; yy++) for (let xx = 0; xx < T; xx++) px1(Rl[yy === 0 ? 4 : yy === 1 ? 3 : yy === 6 ? 0 : (hash(x + xx >> 2, yy, 522) > 0.85 ? 1 : 2)], xx, ry + yy);
        for (let yy = -2; yy < 9; yy++) for (let xx = 12; xx < 17; xx++) if (ry + yy >= 0 && ry + yy < T) px1(Rl[xx === 12 ? 3 : xx === 16 ? 0 : yy < 0 ? 4 : 1], xx, ry + yy);
      };
      if (top) rail(0);
      if (bot) { rail(T - 7); R(c, "rgba(0,0,0,0.25)", x, y + T - 1, T, 1); }
      if (season === "Winter") { R(c, "#f2f7fb", x, y + (top ? 7 : 0), T, 2); R(c, "#d6e3ee", x, y + (top ? 9 : 2), T, 1); if (top) R(c, "#f2f7fb", x, y, T, 1); }
      return;
    }
    if (t === TYPE.COBBLE) {
      R(c, p.cobble, x, y, T, T);
      for (let cy = 0; cy < T; cy += 8) {
        for (let cx = ((cy / 8) % 2) * 5; cx < T; cx += 10) {
          const v = hash(tx * 4 + cx, ty * 4 + cy, 110);
          R(c, shade(p.cobble, (v - 0.5) * 0.28), x + cx, y + cy, 9, 7);
          R(c, shade(p.cobble, 0.2), x + cx, y + cy, 9, 1);
        }
      }
      fringe(c, tx, ty, x, y, p.grass, p.dark);
      return;
    }
    if (t === TYPE.FLOOR) {
      R(c, "#a9784a", x, y, T, T);
      for (let i = 0; i < T; i += 8) {
        R(c, hash(tx, ty + i, 120) < 0.5 ? "#b88655" : "#a06f43", x, y + i, T, 7);
        R(c, "#7f5733", x, y + i + 7, T, 1);
        const sx = Math.floor(hash(tx, ty + i, 121) * 26);
        R(c, "#7f5733", x + sx, y + i, 1, 7);
        if (hash(tx, ty, 122 + i) < 0.12) R(c, "#e6d3a8", x + sx + 3, y + i + 3, 3, 1);
      }
      return;
    }
    if (t === TYPE.SCORCH) {
      R(c, "#3b342e", x, y, T, T);
      for (let k = 0; k < 8; k++) {
        const v = hash(tx, ty, 130 + k);
        R(c, v < 0.5 ? "#2b2622" : "#4a4139", x + Math.floor(hash(tx, ty, 140 + k) * 26), y + Math.floor(hash(tx, ty, 150 + k) * 26), 5, 3);
      }
      if (hash(tx, ty, 160) < 0.07) R(c, "#6a3a22", x + 8, y + 10, 4, 2);
      if (season === "Winter") for (let k = 0; k < 3; k++) R(c, "rgba(240,246,250,0.8)", x + Math.floor(hash(tx, ty, 170 + k) * 24), y + Math.floor(hash(tx, ty, 180 + k) * 24), 6, 3);
      if (season === "Spring" || season === "Summer") {
        if (hash(tx, ty, 190) < 0.14) { R(c, "#4f8a3c", x + 10, y + 10, 2, 5); R(c, "#6fae55", x + 13, y + 12, 2, 3); }
      }
      return;
    }
  }

  /* per-pixel helper for cached canvases: fn(x, y) -> [r,g,b] | null, in the context's translated space */
  function pixW(c, x0, y0, w, h, fn) {
    const m = c.getTransform(), X = Math.round(x0 + m.e), Y = Math.round(y0 + m.f);
    const cx0 = Math.max(0, X), cy0 = Math.max(0, Y), cx1 = Math.min(c.canvas.width, X + w), cy1 = Math.min(c.canvas.height, Y + h);
    if (cx1 <= cx0 || cy1 <= cy0) return;
    const img = c.getImageData(cx0, cy0, cx1 - cx0, cy1 - cy0), d = img.data, iw = cx1 - cx0;
    for (let yy = cy0; yy < cy1; yy++) for (let xx = cx0; xx < cx1; xx++) {
      const col = fn(xx - m.e, yy - m.f); if (!col) continue;
      const i = ((yy - cy0) * iw + (xx - cx0)) * 4; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
    }
    c.putImageData(img, cx0, cy0);
  }
  const PL = () => RMP("#8a5d37"), BM = () => RMP("#4d321d");
  // board-and-batten planks: gap, lit edge, grain, the odd knot
  const plankPx = (x, y, P) => {
    const bx = ((x % 8) + 8) % 8, k = Math.floor(x / 8);
    let t = bx === 0 ? 0 : bx === 1 ? 3 : bx === 7 ? 1 : 2;
    if (t === 2 && hash(x, y >> 2, 530) > 0.86) t = 1;
    if (t === 2 && hash(k, y >> 3, 531) > 0.97) t = 0;
    return P[t];
  };
  const beamPx = (x, y, y0, h, P) => { const r = y - y0; return P[r === 0 ? 4 : r === 1 ? 3 : r === h - 1 ? 0 : hash(x >> 2, r, 532) > 0.85 ? 1 : 2]; };
  function glassPx(lx, ly, w, h) {
    const t = ly / h, g = (lx + ly) % 9 === 0;
    return g ? [236, 246, 252] : [Math.round(200 - 110 * t), Math.round(228 - 90 * t), Math.round(240 - 70 * t)];
  }

  function drawWallTile(c, w, p) {
    const x = w.tx * T, y = w.ty * T, Pp = PL(), Pb = BM(), win = p === "Winter";
    if (w.kind === "north") {
      pixW(c, x, y, T, T, (px, py) => {
        const r = py - y;
        if (r < 10) return beamPx(px, py, y, 10, Pb);
        if (r < 13) return RMP("#2d1b0f")[r === 10 ? 1 : 0];
        return plankPx(px, py, RMP("#6b4a2c"));
      });
      if (win) { R(c, "#eef5fa", x, y, T, 3); R(c, "#d6e3ee", x, y + 3, T, 1); }
    } else if (w.kind === "north2") {
      const glass = [9, 10, 19, 20].includes(w.tx);
      pixW(c, x, y, T, T, (px, py) => {
        const r = py - y, lx = px - x;
        if (r >= T - 9) return beamPx(px, py, y + T - 9, 9, Pb);
        if (glass && lx >= 3 && lx < 29 && r >= 2 && r < 20) {
          const fr = RMP("#e6cf9b");
          if (lx === 3 || r === 2) return fr[4];
          if (lx === 28 || r === 19) return fr[1];
          if (lx < 5 || lx >= 27 || r < 4 || r >= 18 || lx === 15 || lx === 16 || r === 10 || r === 11) return fr[lx === 15 || r === 10 ? 3 : 2];
          return glassPx(lx - 5, r - 4, 22, 14);
        }
        const col = plankPx(px, py, Pp);
        return r < 3 ? col.map((v) => v * 0.8) : col;
      });
    } else if (w.kind === "south") {
      const glass = w.tx % 4 === 1 && !w.post && (w.tx < 12 || w.tx > 19);
      pixW(c, x, y, T, T, (px, py) => {
        const r = py - y, lx = px - x;
        if (r < 9) return beamPx(px, py, y, 9, Pb);
        if (r < 11) return RMP("#2d1b0f")[r === 9 ? 1 : 0];
        if (r >= T - 6) return beamPx(px, py, y + T - 6, 6, Pb);
        if (w.post && (w.tx === 14 ? lx >= T - 8 : lx < 8)) return RMP("#3d2616")[w.tx === 14 ? (lx === T - 8 ? 3 : 2) : (lx === 7 ? 0 : 2)];
        if (glass && lx >= 3 && lx < 29 && r >= 11 && r < 25) {
          const fr = RMP("#e6cf9b");
          if (lx < 5 || lx >= 27 || r < 13 || r >= 23 || lx === 15 || lx === 16) return fr[lx === 3 || r === 11 ? 4 : lx === 28 || r === 24 ? 1 : 2];
          return glassPx(lx - 5, r - 13, 22, 10);
        }
        return plankPx(px, py, Pp);
      });
      if (win) { R(c, "#eef5fa", x, y, T, 2); R(c, "#d6e3ee", x, y + 2, T, 1); }
    } else if (w.kind === "west" || w.kind === "east") {
      const west = w.kind === "west";
      pixW(c, x, y, T, T, (px, py) => {
        const lx = px - x;
        const inPost = west ? lx < 10 : lx >= T - 10;
        if (inPost) { const q = west ? lx : T - 1 - lx; return RMP("#3d2616")[q === 0 ? 0 : q === 9 ? (west ? 1 : 3) : q < 3 ? 1 : 2]; }
        // horizontal siding on the side walls, lit from above
        const r = (py - y) % 8;
        let t = r === 7 ? 0 : r === 0 ? 3 : 2;
        if (t === 2 && hash(px >> 2, py, 533) > 0.86) t = 1;
        const col = Pp[t];
        const sd = west ? lx - 10 : T - 10 - lx;
        return sd < 4 ? col.map((v) => v * (0.72 + sd * 0.06)) : col;
      });
    }
  }

  /* extra ground detail: light/dark meadow patches, grass tufts, flower clumps, pebbles, moss on cobbles, seasonal litter */
  function dressGround(c, season, p, tx0, ty0, tx1, ty1) {
    const hs = M.hash, Wd = M.W, G = TYPE.GRASS;
    const flowerCols = season === "Spring" ? ["#ff8fb3", "#fff3b0", "#ffffff", "#c7a6ff", "#ffd447"] : season === "Summer" ? ["#ffd447", "#ff7a6b", "#ffffff", "#7ec8ff"] : season === "Autumn" ? ["#e8a23a", "#c0562f", "#d9b36a"] : ["#dfeaf3"];
    for (let ty = ty0; ty < ty1; ty++) for (let tx = tx0; tx < tx1; tx++) {
      const t = M.tiles[ty * Wd + tx], x = tx * T, y = ty * T;
      if (t === G) {
        // grass tufts: three short blades
        for (let k = 0; k < 3; k++) {
          if (hs(tx, ty, 80 + k) > 0.34) continue;
          const bx = x + 3 + Math.floor(hs(tx, ty, 90 + k) * 24), by = y + 6 + Math.floor(hs(tx, ty, 100 + k) * 22);
          c.fillStyle = shade(p.grass, -0.22); c.fillRect(bx, by, 1, 4); c.fillRect(bx + 2, by + 1, 1, 3); c.fillRect(bx - 2, by + 1, 1, 3);
          c.fillStyle = shade(p.grass, 0.2); c.fillRect(bx, by, 1, 2);
        }
        // flower clumps (rarer, in groups of 2-4)
        if (hs(tx, ty, 120) < 0.05) {
          const base = Math.floor(hs(tx, ty, 121) * flowerCols.length), n = 2 + Math.floor(hs(tx, ty, 122) * 3);
          for (let k = 0; k < n; k++) {
            const fx = x + 6 + Math.floor(hs(tx, ty, 130 + k) * 20), fy = y + 8 + Math.floor(hs(tx, ty, 140 + k) * 18);
            if (season === "Winter") { c.fillStyle = "rgba(255,255,255,0.85)"; c.fillRect(fx, fy, 3, 2); continue; }
            c.fillStyle = season === "Autumn" ? flowerCols[(base + k) % flowerCols.length] : "#3a7a3a"; c.fillRect(fx, fy + 2, 1, 3);
            c.fillStyle = flowerCols[(base + k) % flowerCols.length]; c.fillRect(fx - 1, fy, 3, 3); c.fillStyle = "rgba(255,255,255,0.55)"; c.fillRect(fx, fy, 1, 1);
          }
        }
        // pebbles and twigs
        if (hs(tx, ty, 150) < 0.035) { const px = x + 5 + Math.floor(hs(tx, ty, 151) * 20), py = y + 10 + Math.floor(hs(tx, ty, 152) * 16); c.fillStyle = "rgba(0,0,0,0.25)"; c.fillRect(px, py + 2, 5, 1); c.fillStyle = "#9a9a92"; c.fillRect(px, py, 4, 3); c.fillStyle = "#c4c4bb"; c.fillRect(px, py, 2, 1); }
        if (season === "Autumn" && hs(tx, ty, 160) < 0.12) { const lx = x + Math.floor(hs(tx, ty, 161) * 26), ly = y + Math.floor(hs(tx, ty, 162) * 26); c.fillStyle = ["#d9531e", "#e8a23a", "#c0562f"][Math.floor(hs(tx, ty, 163) * 3)]; c.fillRect(lx, ly, 3, 2); }
      } else if (t === TYPE.COBBLE) {
        if (hs(tx, ty, 170) < 0.07) { c.fillStyle = "rgba(80,130,60,0.5)"; c.fillRect(x + 4 + Math.floor(hs(tx, ty, 171) * 16), y + 4 + Math.floor(hs(tx, ty, 172) * 16), 6, 3); c.fillRect(x + 8, y + 6, 4, 2); }
        if (hs(tx, ty, 173) < 0.05) { c.fillStyle = "rgba(0,0,0,0.18)"; c.fillRect(x + 6, y + 12, 12, 1); c.fillRect(x + 12, y + 13, 1, 6); }
      } else if (t === TYPE.PATH) {
        if (hs(tx, ty, 180) < 0.22) { c.fillStyle = shade(p.path, -0.2); c.fillRect(x + 4 + Math.floor(hs(tx, ty, 181) * 22), y + 4 + Math.floor(hs(tx, ty, 182) * 22), 3, 2); }
        if (hs(tx, ty, 183) < 0.12) { c.fillStyle = shade(p.path, 0.18); c.fillRect(x + 6 + Math.floor(hs(tx, ty, 184) * 18), y + 8 + Math.floor(hs(tx, ty, 185) * 18), 2, 2); }
      }
    }
  }

  /* ---------------- per-pixel ground ----------------
     Grass, path, sand, cobble and water are painted pixel by pixel from world-space noise, so patches
     flow across tile borders and the edges between materials are organic instead of tile-shaped.
     Bridges, the workshop floor and scorched ground keep their tile drawings on top. */
  function noiseField(cw, ch, seed) {
    const f = new Float32Array(cw * ch);
    for (let i = 0; i < f.length; i++) f[i] = hash(i % cw, (i / cw) | 0, seed);
    return f;
  }
  function sampler(field, cw, ch, cell) {
    return (px, py) => {
      const fx = px / cell, fy = py / cell, x0 = Math.floor(fx), y0 = Math.floor(fy);
      let u = fx - x0, v = fy - y0; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
      const xa = Math.min(cw - 1, x0), xb = Math.min(cw - 1, x0 + 1), ya = Math.min(ch - 1, y0), yb = Math.min(ch - 1, y0 + 1);
      const a = field[ya * cw + xa], b = field[ya * cw + xb], c = field[yb * cw + xa], d = field[yb * cw + xb];
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    };
  }

  let fields = null;
  function paintGroundPixels(c, season, p, tx0, ty0, tx1, ty1) {
    const PW = W * T, PH = H * T, RW0 = (tx1 - tx0) * T, RH0 = (ty1 - ty0) * T, OX = tx0 * T, OY = ty0 * T;
    const img = c.createImageData(RW0, RH0), D = img.data;
    if (!fields) fields = {
      big: sampler(noiseField(PW / 96 + 2, PH / 96 + 2, 301), PW / 96 + 2, PH / 96 + 2, 96),
      mid: sampler(noiseField(PW / 24 + 2, PH / 24 + 2, 302), PW / 24 + 2, PH / 24 + 2, 24),
      sml: sampler(noiseField(PW / 6 + 2, PH / 6 + 2, 303), PW / 6 + 2, PH / 6 + 2, 6)
    };
    const { big, mid, sml } = fields;
    const RG = season === "Winter" ? [hx("#a9bccd"), hx(p.dark), hx(p.grass), hx(p.alt), hx("#f6fafd")] : ramp5(p.dark, p.grass, p.alt), RP = ramp5(p.pathD, p.path, shade(p.path, 0.18));
    const RS = ramp5(shade(p.sand, -0.22), p.sand, shade(p.sand, 0.16)), RC = ramp5(shade(p.cobble, -0.32), p.cobble, shade(p.cobble, 0.22));
    const RW = ramp5(p.waterD, p.water, p.waterL), WET = hx(shade(p.sand, -0.28));
    const winter = season === "Winter";
    const put = (i, col) => { D[i] = col[0]; D[i + 1] = col[1]; D[i + 2] = col[2]; D[i + 3] = 255; };
    const q = (l, x, y) => { const b = (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.47) * 0.5; return Math.max(0, Math.min(4, Math.floor(l * 4.6 + b))); };
    const G = TYPE.GRASS, WA = TYPE.WATER, BR = TYPE.BRIDGE;
    // distance (px) from a pixel to the nearest neighbouring tile that matches pred
    const distTo = (tx, ty, lx, ly, pred) => {
      let d = 99;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        if (!pred(tileT(tx + dx, ty + dy))) continue;
        const ax = dx < 0 ? lx + 0.5 : dx > 0 ? T - lx - 0.5 : 0, ay = dy < 0 ? ly + 0.5 : dy > 0 ? T - ly - 0.5 : 0;
        const v = dx && dy ? Math.hypot(ax, ay) : dx ? ax : ay;
        if (v < d) d = v;
      }
      return d;
    };
    const isGrass = (t) => t === G, notWater = (t) => t !== WA && t !== BR, isWater = (t) => t === WA || t === BR;

    for (let ty = ty0; ty < ty1; ty++) for (let tx = tx0; tx < tx1; tx++) {
      const t = tileT(tx, ty);
      if (t === TYPE.FLOOR || t === TYPE.SCORCH || t === BR) continue;    // drawn by drawTile
      const nearGrass = t !== G && t !== WA && [[0, -1], [0, 1], [-1, 0], [1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([dx, dy]) => tileT(tx + dx, ty + dy) === G);
      const nearWater = t !== WA && [[0, -1], [0, 1], [-1, 0], [1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([dx, dy]) => isWater(tileT(tx + dx, ty + dy)));
      const nearBank = t === WA && [[0, -1], [0, 1], [-1, 0], [1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([dx, dy]) => notWater(tileT(tx + dx, ty + dy)));
      for (let ly = 0; ly < T; ly++) for (let lx = 0; lx < T; lx++) {
        const px = tx * T + lx, py = ty * T + ly, i = ((py - OY) * RW0 + (px - OX)) * 4;
        let mat = t;
        if (nearGrass) {
          // grass creeps over the edge along a ragged line
          const dg = distTo(tx, ty, lx, ly, isGrass), reach = 2 + sml(px, py) * 6 + (hash(px >> 1, py >> 1, 304) < 0.2 ? 2 : 0);
          if (dg < reach) mat = G;
        }
        if (mat === G) {
          const amp = winter ? 0.45 : 1;
          let l = 0.5 + ((big(px, py) - 0.5) * 0.5 + (mid(px, py) - 0.5) * 0.3 + (sml(px, py) - 0.5) * 0.12) * amp;
          // short grass blades: a light tip with a dark root under it (sparse, so the lawn stays calm)
          const bs = hash(px, (py + ((px * 7) & 3)) >> 2, 305);
          if (bs > 0.94) l += (((py + ((px * 7) & 3)) & 3) === 0 ? 0.2 : 0.07) * amp;
          else if (bs < 0.035) l -= 0.15 * amp;
          if (t !== G) l -= 0.08;                       // fringe a touch darker where it overhangs
          l = Math.max(0.2, Math.min(0.84, l));
          // organic (noise) rather than ordered dithering, so big patches don't show a checkerboard
          put(i, RG[Math.max(0, Math.min(4, Math.floor(l * 4.6 + (hash(px >> 1, py, 320) - 0.5) * 0.45)))]);
          continue;
        }
        if (mat === TYPE.PATH) {
          let l = 0.5 + (mid(px, py) - 0.5) * 0.5 + (hash(px, py, 306) - 0.5) * 0.18;
          const pb = hash(px >> 1, py >> 1, 307);
          if (pb > 0.975) l += 0.35; else if (pb > 0.955) l -= 0.3;        // pebbles and pits
          if (nearGrass && distTo(tx, ty, lx, ly, isGrass) < 9) l -= 0.12;   // packed edge
          put(i, RP[q(l, px, py)]);
          continue;
        }
        if (mat === TYPE.SAND) {
          let l = 0.52 + (mid(px, py) - 0.5) * 0.35 + (hash(px, py, 308) - 0.5) * 0.2;
          l += Math.sin(px * 0.12 + py * 0.55 + mid(px, py) * 7) * 0.08;      // wind ripples
          const dw = nearWater ? distTo(tx, ty, lx, ly, isWater) : 99;
          if (dw < 6 + sml(px, py) * 4 && !winter) { const k = Math.max(0, 1 - dw / 10); const col = RS[q(l - 0.2, px, py)]; put(i, [col[0] + (WET[0] - col[0]) * k, col[1] + (WET[1] - col[1]) * k, col[2] + (WET[2] - col[2]) * k]); continue; }
          put(i, RS[q(l, px, py)]);
          continue;
        }
        if (mat === TYPE.COBBLE) {
          // jittered-grid stones, lit from the upper left, with mortar lines
          const cs = 9, gx = Math.floor(px / cs), gy = Math.floor(py / cs);
          let d1 = 1e9, d2 = 1e9, bx = 0, by = 0, id = 0;
          for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
            const cx = (gx + ox) * cs + 1.5 + hash(gx + ox, gy + oy, 309) * (cs - 3), cy = (gy + oy) * cs + 1.5 + hash(gx + ox, gy + oy, 310) * (cs - 3);
            const d = (px - cx) * (px - cx) + (py - cy) * (py - cy);
            if (d < d1) { d2 = d1; d1 = d; bx = px - cx; by = py - cy; id = hash(gx + ox, gy + oy, 311); } else if (d < d2) d2 = d;
          }
          const edge = Math.sqrt(d2) - Math.sqrt(d1);
          if (edge < 1.3) { put(i, RC[0]); continue; }
          let l = 0.55 + (id - 0.5) * 0.3 - (bx + by) * 0.045 + (hash(px, py, 312) - 0.5) * 0.08;
          if (edge < 2.3 && (bx > 0 || by > 0)) l -= 0.18;
          put(i, RC[q(l, px, py)]);
          continue;
        }
        if (mat === WA) {
          const db = nearBank ? distTo(tx, ty, lx, ly, notWater) : 99;
          let l = 0.42 + (mid(px, py) - 0.5) * 0.18;
          if (db < 2) l = winter ? 0.75 : 0.95;                       // foam line / ice rim
          else if (db < 7 + sml(px, py) * 4) l += 0.22;               // shallows
          // ripple lines drifting across the current
          const rw = (py + Math.round(Math.sin(px * 0.07 + ty) * 2.2)) % 11;
          if (rw === 0 && hash(px >> 3, py, 313) > 0.35) l += 0.22;
          else if (rw === 1 && hash(px >> 3, py - 1, 313) > 0.35) l -= 0.1;
          if (winter && hash(px >> 2, py >> 2, 314) > 0.985) l -= 0.3;   // cracks in the ice
          put(i, RW[q(l, px, py)]);
        }
      }
    }
    c.putImageData(img, OX, OY);
  }

  /* The ground is painted lazily in 4x4-tile chunks: the ones in view first (ensureGround), the rest in the
     background (warmGround), nearest first, so there's no long pause at load or season change. Chunks are small
     (about 12 ms each on a slow Chromebook) and painted in the browser's idle time between frames where it can, so
     warming up never makes the game stutter. */
  const CH = 4, CW = Math.ceil(W / CH), CHH = Math.ceil(H / CH);
  function getGround(season) {
    let g = groundCache[season];
    if (!g) {
      // a new season: let go of the old seasons' ground (about 25 MB each). iPhones and iPads cap canvas memory,
      // and a year of play used to keep all four. Going back to a season just repaints it, a few chunks a frame.
      Object.keys(groundCache).forEach((k) => { if (k !== season) { groundCache[k].cv.width = 0; delete groundCache[k]; } });
      Object.keys(wsCache).forEach((k) => { if (k.split("|")[0] !== season) delete wsCache[k]; });
      g = groundCache[season] = { cv: mk(W * T, H * T), done: new Uint8Array(CW * CHH), left: CW * CHH };
    }
    return g.cv;
  }
  function paintChunk(season, cx, cy) {
    const g = groundCache[season], k = cy * CW + cx;
    if (g.done[k]) return;
    g.done[k] = 1; g.left--;
    const p = PAL[season] || PAL.Spring, c = g.cv.getContext("2d");
    c.imageSmoothingEnabled = false;
    const tx0 = cx * CH, ty0 = cy * CH, tx1 = Math.min(W, tx0 + CH), ty1 = Math.min(H, ty0 + CH);
    paintGroundPixels(c, season, p, tx0, ty0, tx1, ty1);
    for (let ty = ty0; ty < ty1; ty++) for (let tx = tx0; tx < tx1; tx++) {
      const t = M.tiles[ty * W + tx];
      if (t === TYPE.FLOOR || t === TYPE.SCORCH || t === TYPE.BRIDGE) drawTile(c, tx, ty, season, p);
    }
    dressGround(c, season, p, tx0, ty0, tx1, ty1);
  }
  function ensureGround(season, x, y, w, h) {
    getGround(season);
    const cx0 = Math.max(0, Math.floor(x / (CH * T))), cy0 = Math.max(0, Math.floor(y / (CH * T)));
    const cx1 = Math.min(CW - 1, Math.floor((x + w) / (CH * T))), cy1 = Math.min(CHH - 1, Math.floor((y + h) / (CH * T)));
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) paintChunk(season, cx, cy);
    return groundCache[season].cv;
  }
  // paint more chunks, nearest to (x, y) first: in idle time between frames where the browser offers it
  // (requestIdleCallback), otherwise one small chunk every other frame
  let warmTick = 0, warmAt = null, idleQueued = false;
  function paintNearest(g, season) {
    const ccx = warmAt.x / (CH * T), ccy = warmAt.y / (CH * T);
    let best = -1, bd = 1e9;
    for (let i = 0; i < g.done.length; i++) if (!g.done[i]) { const dx = (i % CW) + 0.5 - ccx, dy = ((i / CW) | 0) + 0.5 - ccy, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } }
    if (best >= 0) paintChunk(season, best % CW, (best / CW) | 0);
  }
  function idleWarm(deadline) {
    idleQueued = false;
    const season = warmAt && warmAt.season, g = season && groundCache[season];
    if (!g || !g.left) return;
    if (deadline.didTimeout) paintNearest(g, season);                          // a busy device: still make some progress
    while (g.left && deadline.timeRemaining() > 8) paintNearest(g, season);
    if (g.left) { idleQueued = true; window.requestIdleCallback(idleWarm, { timeout: 1000 }); }
  }
  function warmGround(season, x, y) {
    const g = groundCache[season]; if (!g || !g.left) return;
    warmAt = { season, x, y };
    if (window.requestIdleCallback) { if (!idleQueued) { idleQueued = true; window.requestIdleCallback(idleWarm, { timeout: 1000 }); } return; }
    if (++warmTick % 2) return;
    paintNearest(g, season);
  }


  /* A bay being built (2 days, see ACM.WORKSHOP_BUILD_DAYS). Day 1: a fresh concrete slab in its wooden forms, rebar
     poking up, the cement mixer turning. Day 2: the slab has cured and the stud walls are framed, half sheathed, with
     a ladder and scaffold plank. Both days: striped barricades, cones and an UNDER CONSTRUCTION sign out front. */
  function constructionSite(c, x0, x1, stage, side, season) {
    const L = x0 * T, Rr = (x1 + 1) * T, top = 4 * T, bot = 18 * T, winter = season === "Winter";
    const outerX = side === "w" ? L : Rr - T;                       // the outside wall of the new bay
    const box = (x, y, w, h, hex, f) => pixW(c, x, y, w, h, (px, py) => { const P = RMP(hex); return f ? f(px - x, py - y, P, px, py) : P[2]; });
    const shadow = (x, y, w, h) => R(c, "rgba(0,0,0,0.25)", x, y, w, h);

    // ---- the slab: inside the new walls, rows 6..16
    const sx = side === "w" ? L + T : L, sw = 5 * T, sy = 6 * T, sh = 11 * T;
    const SL = RMP(stage === 1 ? "#8d939a" : "#b4b8bc");
    pixW(c, sx, sy, sw, sh, (px, py) => {
      let l = 0.5 + (hash(px >> 2, py >> 2, 560) - 0.5) * 0.2 + (hash(px, py, 561) - 0.5) * 0.14;
      if (stage === 1) {
        // still wet toward the back: a glossy sheen where the crew is floating it
        const wet = (py - sy) < sh * 0.45 && hash(px >> 4, py >> 4, 562) > 0.25;
        if (wet) l -= 0.18;
        if (wet && ((px + py) % 23 === 0)) l += 0.5;                                 // light catching the wet surface
        if (!wet && Math.abs(Math.sin((px - sx) * 0.11 + (py - sy) * 0.05)) < 0.04) l -= 0.15;   // trowel swirls
      } else {
        if ((px - sx) % 64 === 0 || (py - sy) % 64 === 0) l -= 0.3;                  // saw-cut control joints
      }
      return SL[Math.max(0, Math.min(4, Math.floor(l * 4.6)))];
    });
    if (stage === 1) {
      // wooden forms around the pour, with stakes
      const F = "#9a6d3a";
      box(sx - 3, sy - 3, sw + 6, 3, F, (lx, ly, P) => P[ly === 0 ? 4 : 2]);
      box(sx - 3, sy + sh, sw + 6, 4, F, (lx, ly, P) => P[ly === 0 ? 3 : ly === 3 ? 0 : 2]);
      box(sx - 3, sy, 3, sh, F, (lx, ly, P) => P[lx === 0 ? 3 : 1]);
      box(sx + sw, sy, 3, sh, F, (lx, ly, P) => P[lx === 2 ? 0 : 2]);
      for (let y = sy + 20; y < sy + sh; y += 48) { box(sx - 6, y, 3, 6, "#7b5431"); box(sx + sw + 3, y, 3, 6, "#7b5431"); }
      // rebar dowels sticking up where the walls will stand
      for (let y = sy + 10; y < sy + sh - 4; y += 22) { const rx = side === "w" ? sx + 3 : sx + sw - 6; box(rx, y, 2, 5, "#8a4b2a", (lx, ly, P) => P[ly === 0 ? 4 : 2]); }
      for (let x = sx + 12; x < sx + sw - 4; x += 22) box(x, sy + 3, 2, 5, "#8a4b2a", (lx, ly, P) => P[ly === 0 ? 4 : 2]);
      // a bull float left lying on the wet concrete
      L2(sx + 40, sy + 60, sx + 90, sy + 30, "#c9a46a");
      box(sx + 32, sy + 58, 16, 6, "#a9b3be", (lx, ly, P) => P[ly === 0 ? 4 : ly === 5 ? 0 : 2]);
    } else {
      // ---- framed stud walls: the back (north) wall face, the outside wall and the front (south) wall face
      const Wd = "#d8b47c", plate = (x, y, w) => box(x, y, w, 4, Wd, (lx, ly, P) => P[ly === 0 ? 4 : ly === 3 ? 0 : 2]);
      const studs = (x, y, w, h) => { for (let k = x; k < x + w - 2; k += 12) box(k, y, 3, h, Wd, (lx, ly, P) => P[lx === 0 ? 3 : lx === 2 ? 0 : 2]); };
      const sheath = (x, y, w, h) => box(x, y, w, h, "#c8a060", (lx, ly, P, px, py) => {                 // OSB: speckled chips
        if (lx === 0 || ly === 0 || lx % 32 === 0) return P[4]; if (lx === w - 1 || ly === h - 1 || lx % 32 === 31) return P[0];
        if ((lx % 12 === 6) && ly % 6 === 3) return [90, 70, 50];                                          // nail lines on the studs
        const n = hash(px >> 1, py, 563); return P[n > 0.75 ? 3 : n < 0.25 ? 1 : 2];
      });
      // back wall (rows 4-5 are its face)
      plate(L, top, Rr - L); studs(L, top + 4, Rr - L, 2 * T - 8); plate(L, top + 2 * T - 4, Rr - L);
      const backSheath = side === "w" ? [L, top + 4, 2 * T + 16, 2 * T - 8] : [Rr - 2 * T - 16, top + 4, 2 * T + 16, 2 * T - 8];
      sheath(...backSheath);
      // outside wall seen from above: a doubled top plate with stud ends
      box(outerX + 10, sy, 12, sh, Wd, (lx, ly, P) => P[lx === 0 || lx === 6 ? 4 : lx === 5 || lx === 11 ? 0 : (ly % 12 < 3 ? 1 : 2)]);
      shadow(side === "w" ? outerX + 22 : outerX + 4, sy, 6, sh);
      // front wall face (row 17), shorter, with a gap for the future door/window opening
      const fy = 17 * T - 2;
      plate(L, fy, Rr - L); studs(L, fy + 4, Rr - L, T - 6);
      // a ladder against the back wall and a scaffold plank on two sawhorses
      const lx0 = side === "w" ? L + 4 * T : L + T + 8;
      for (let k = 0; k < 2; k++) box(lx0 + k * 12, top + 6, 3, 3 * T, "#d9a03a", (a, b, P) => P[a === 0 ? 4 : 2]);
      for (let y = top + 14; y < top + 3 * T; y += 10) box(lx0 + 3, y, 9, 2, "#d9a03a", (a, b, P) => P[b === 0 ? 3 : 1]);
      shadow(lx0 + 2, top + 3 * T + 6, 16, 3);
      const px0 = sx + 30, py0 = sy + 5 * T;
      [[px0, py0 + 8], [px0 + 70, py0 + 8]].forEach(([hx, hy]) => { box(hx, hy, 3, 14, "#7b5431"); box(hx + 10, hy, 3, 14, "#7b5431"); shadow(hx, hy + 14, 14, 3); });
      box(px0 - 6, py0 + 2, 96, 7, "#c49656", (a, b, P) => P[b === 0 ? 4 : b === 6 ? 0 : (hash(a >> 3, b, 564) > 0.8 ? 1 : 2)]);
      // a nail gun and a tool belt left on the plank
      box(px0 + 10, py0 - 3, 12, 5, "#c0392b"); box(px0 + 50, py0 - 2, 14, 4, "#8a5a2b");
    }

    // ---- dirt strip in front of the old wall line (row 4-5 on day 1 shows the cement mixer there)
    if (stage === 1) {
      const mx = side === "w" ? L + 2 * T : L + 2 * T, my = top + 4;
      shadow(mx + 2, my + 52, 46, 5);
      box(mx + 6, my + 44, 4, 10, "#3a3a3a"); box(mx + 38, my + 44, 4, 10, "#3a3a3a");      // legs/wheels
      box(mx + 2, my + 38, 44, 7, "#5a6470", (a, b, P) => P[b === 0 ? 4 : 2]);              // frame
      pixW(c, mx, my, 48, 40, (px, py) => {                                                   // the tilted orange drum
        const a = px - mx - 24, b = py - my - 20, r2 = (a * a) / (24 * 24) + (b * b) / (18 * 18);
        if (r2 > 1) return null;
        const O = RMP("#e07a1f"), band = Math.abs(a + b * 0.6) < 3;
        if (r2 > 0.86) return O[0];
        return band ? RMP("#f2c230")[2] : O[a + b < -10 ? 4 : a + b > 14 ? 1 : 2];
      });
      pixW(c, mx + 30, my + 2, 14, 10, (px, py) => { const a = px - mx - 37, b = py - my - 7; return a * a / 49 + b * b / 25 <= 1 ? (a * a / 49 + b * b / 25 > 0.5 ? [60, 60, 60] : [130, 134, 140]) : null; });
      // wheelbarrow with a load of wet mix
      const wx = side === "w" ? L + 4 * T + 4 : L + 8, wy = top + 20;
      shadow(wx, wy + 22, 34, 4);
      pixW(c, wx, wy, 30, 18, (px, py) => { const a = px - wx, b = py - wy; if (b > 14 - Math.abs(a - 15) * 0.3 || a < b * 0.4 || a > 30 - b * 0.4) return null; return b < 4 ? RMP("#8d939a")[3] : RMP("#3d6f9e")[b > 12 ? 1 : 2]; });
      box(wx + 12, wy + 18, 6, 6, "#2a2a2a"); box(wx + 28, wy + 6, 12, 2, "#7b5431"); box(wx + 28, wy + 12, 12, 2, "#7b5431");
    }

    // ---- lumber stack (day 1: full, day 2: mostly used) and a pallet of blocks
    const st = side === "w" ? [L + 2 * T, bot - 2 * T + 4] : [L + 2 * T + 8, bot - 2 * T + 4];
    const layers = stage === 1 ? 4 : 1;
    shadow(st[0], st[1] + 4, 52, 4);
    for (let k = 0; k < layers; k++) box(st[0] + (k % 2) * 2, st[1] - k * 5, 48, 5, ["#d8b47c", "#c9a46a"][k % 2], (a, b, P) => a === 47 ? RMP("#ecd29e")[(b + 1) % 2 ? 3 : 2] : P[b === 0 ? 3 : b === 4 ? 0 : hash(a >> 2, b + k, 565) > 0.8 ? 1 : 2]);

    // ---- out front: striped barricades and cones across the lot, plus the sign
    const by = bot - 10;
    const barricade = (x) => {
      shadow(x + 2, by + 14, 30, 3);
      box(x + 3, by + 2, 3, 13, "#5a5a5a"); box(x + 26, by + 2, 3, 13, "#5a5a5a");
      pixW(c, x, by - 6, 32, 8, (px, py) => { const a = px - x, b = py - by + 6; if (b === 0) return [250, 250, 250]; if (b === 7) return [120, 50, 20]; return ((a + b * 1) >> 2) % 2 ? [240, 240, 236] : [232, 110, 28]; });
      R(c, "#f2c230", x + 14, by - 9, 4, 3); R(c, "#fff6b0", x + 15, by - 9, 2, 1);           // little amber lamp
    };
    const cone = (x) => {
      shadow(x - 1, by + 12, 12, 3);
      pixW(c, x, by - 2, 10, 14, (px, py) => { const a = px - x, b = py - by + 2; if (b > 11) return RMP("#e8701c")[1]; const half = 1 + b * 0.32; if (Math.abs(a - 4.5) > half) return null; return b >= 5 && b <= 7 ? [245, 245, 240] : RMP("#e8701c")[a < 4 ? 3 : 2]; });
    };
    if (side === "w") { barricade(L + 6); cone(L + 46); barricade(L + 3 * T + 4); cone(Rr - 18); }
    else { cone(L + 8); barricade(L + T + 12); cone(L + 3 * T + 2); barricade(Rr - 40); }

    // the sign: hazard-striped frame, black letters on yellow, on two posts
    const sw2 = 84, sh2 = 30, sgx = Math.round((L + Rr) / 2 - sw2 / 2) + (side === "w" ? -8 : 8), sgy = 11 * T - 4;
    shadow(sgx + 10, sgy + sh2 + 18, sw2 - 20, 4);
    box(sgx + 12, sgy + sh2, 4, 20, "#5a3a1c"); box(sgx + sw2 - 16, sgy + sh2, 4, 20, "#5a3a1c");
    pixW(c, sgx, sgy, sw2, sh2, (px, py) => {
      const a = px - sgx, b = py - sgy;
      if (a < 3 || b < 3 || a >= sw2 - 3 || b >= sh2 - 3) return ((a + b) >> 2) % 2 ? [30, 26, 22] : [242, 194, 48];
      return b === 3 ? [255, 226, 120] : b === sh2 - 4 ? [200, 150, 30] : [242, 194, 48];
    });
    if (ACM.PixelFont) {
      ACM.PixelFont.draw(c, "UNDER", sgx + sw2 / 2, sgy + 6, { align: "center", color: "#1e1a16" });
      ACM.PixelFont.draw(c, "CONSTRUCTION", sgx + sw2 / 2, sgy + 16, { align: "center", color: "#1e1a16" });
    }
    if (winter) for (let k = 0; k < 14; k++) R(c, "rgba(240,246,250,0.85)", L + Math.floor(hash(k, x0, 566) * (Rr - L)), top + Math.floor(hash(k, x1, 567) * (bot - top)), 5, 2);

    function L2(xa, ya, xb, yb, col) {                     // a 2px handle line, drawn pixel by pixel
      const n = Math.max(Math.abs(xb - xa), Math.abs(yb - ya));
      for (let i = 0; i <= n; i++) R(c, col, Math.round(xa + (xb - xa) * i / n), Math.round(ya + (yb - ya) * i / n), 2, 2);
    }
  }

  /* the workshop: walls, un-built lots and the floor rug depend on which additions the student has built */
  const wsCache = {};
  function getWorkshop(season, z) {
    const k = season + "|" + (z.west ? "W" : "-") + (z.east ? "E" : "-") + (z.westBuild || 0) + (z.eastBuild || 0);
    if (wsCache[k]) return wsCache[k];
    const X0 = 3, Y0 = 3, cw = 26, ch = 16;
    const cv = mk(cw * T, ch * T), c = cv.getContext("2d");
    c.imageSmoothingEnabled = false;
    c.translate(-X0 * T, -Y0 * T);
    const hs = M.hash, bMin = z.west ? 4 : 10, bMax = z.east ? 27 : 21;
    // empty lots: packed dirt, stakes and a string line, so it is obvious a bay can go here
    for (let ty = 4; ty <= 17; ty++) for (let tx = 4; tx <= 27; tx++) {
      const inside = tx > bMin && tx < bMax && ty >= 6 && ty <= 16, wall = (tx === bMin || tx === bMax) || ty <= 5 || ty === 17;
      const inFoot = tx >= bMin && tx <= bMax;
      if (inFoot && (inside || wall)) continue;
      const x = tx * T, y = ty * T, D = RMP(season === "Winter" ? "#d4dae0" : "#8b7352");
      pixW(c, x, y, T, T, (px, py) => {
        let l = 0.5 + (hash(px >> 3, py >> 3, 534) - 0.5) * 0.25 + (hash(px, py, 535) - 0.5) * 0.2;
        const pb = hash(px >> 1, py >> 1, 536); if (pb > 0.975) l += 0.3; else if (pb > 0.955) l -= 0.28;
        if (((px + py * 2) % 13 === 0) && hash(px >> 4, py >> 4, 537) > 0.5) l -= 0.12;     // boot-scuffed lines
        return D[Math.max(0, Math.min(4, Math.floor(l * 4.6)))];
      });
    }
    const lots = [];
    if (!z.west) lots.push([4, 9, z.westBuild || 0, "w"]);
    if (!z.east) lots.push([22, 27, z.eastBuild || 0, "e"]);
    lots.forEach(([x0, x1, stage, side]) => {
      if (stage) { constructionSite(c, x0, x1, stage, side, season); return; }
      const a0 = x0 * T + 6, a1 = (x1 + 1) * T - 6;
      for (let x = a0; x < a1; x += 5) { R(c, "#e8d9ae", x, 6 * T + 10, 3, 1); R(c, "#e8d9ae", x, 16 * T + 6, 3, 1); }
      [[x0 * T + 8, 6 * T + 4], [(x1 + 1) * T - 10, 6 * T + 4], [x0 * T + 8, 16 * T], [(x1 + 1) * T - 10, 16 * T]].forEach(([sx, sy]) => {
        R(c, "rgba(0,0,0,0.25)", sx + 2, sy + 13, 4, 2);
        pixW(c, sx, sy, 3, 14, (px, py) => RMP("#7b5431")[px === sx ? 3 : px === sx + 2 ? 1 : 2]);
        pixW(c, sx, sy, 3, 3, (px, py) => RMP("#e2b04a")[py === sy ? 4 : 2]);
      });
      const cx = Math.round((x0 + x1 + 1) / 2 * T) - 28, cy = 10 * T;
      // "future bay" sign: post, framed board, chalked plan lines
      R(c, "rgba(0,0,0,0.25)", cx + 24, cy + 46, 10, 3);
      pixW(c, cx + 26, cy + 26, 4, 22, (px) => RMP("#5a3a1c")[px === cx + 26 ? 3 : px === cx + 29 ? 0 : 2]);
      pixW(c, cx, cy, 56, 30, (px, py) => {
        const lx = px - cx, ly = py - cy, F = RMP("#7b5431"), Bd = RMP("#a9824a");
        if (lx < 2 || ly < 2 || lx >= 54 || ly >= 28) return F[lx === 0 || ly === 0 ? 3 : lx === 55 || ly === 29 ? 0 : 2];
        if ((ly === 8 || ly === 9) && lx >= 8 && lx < 48) return [236, 228, 206];
        if ((ly === 14 || ly === 15) && lx >= 12 && lx < 44) return [236, 228, 206];
        if ((ly === 20 || ly === 21) && lx >= 16 && lx < 40) return [236, 228, 206];
        return Bd[(lx >> 3) % 2 ? 2 : (hash(px, py >> 2, 538) > 0.85 ? 1 : 3)];
      });
      // a little pile of lumber and cinder blocks waiting for the build
      [[cx - 8, cy + 36, "#c49656"], [cx - 6, cy + 41, "#a77a44"], [cx - 4, cy + 31, "#b88a4c"]].forEach(([bx, by, col]) => {
        pixW(c, bx, by, 24, 5, (px, py) => { const P = RMP(col), r = py - by; if (px === bx + 23) return RMP("#e6c890")[(r + 1) % 2 ? 3 : 2]; return P[r === 0 ? 3 : r === 4 ? 0 : hash(px >> 2, py, 539) > 0.8 ? 1 : 2]; });
      });
      [[cx + 66, cy + 40], [cx + 77, cy + 40], [cx + 71, cy + 32]].forEach(([bx, by]) => pixW(c, bx, by, 10, 8, (px, py) => {
        const lx = px - bx, ly = py - by, S = RMP("#8a8f98");
        if ((lx >= 2 && lx < 4 || lx >= 6 && lx < 8) && ly >= 3 && ly < 7) return S[0];
        return S[ly === 0 ? 4 : ly < 2 ? 3 : lx === 9 || ly === 7 ? 1 : 2];
      }));
    });
    // walls of the footprint
    M.wallsFor(z).forEach((w) => drawWallTile(c, w, season));
    // doormat and rug (the rug always sits in the core)
    // woven doormat and the braided rug
    const woven = (x0, y0, w, h, base, border, band) => pixW(c, x0, y0, w, h, (px, py) => {
      const lx = px - x0, ly = py - y0, edge = Math.min(lx, ly, w - 1 - lx, h - 1 - ly);
      const weave = ((px + (py >> 1)) & 1) ? 1 : 0;
      if (edge === 0) return RMP(border)[1];
      if (edge < 4) return RMP(border)[2 + weave];
      if (band && Math.abs(ly - h / 2) < 2 && ((lx >> 2) & 1)) return RMP(band)[3 + weave * 0];
      if (band && (Math.abs(ly - h / 2) === 3)) return RMP(base)[1];
      return RMP(base)[2 + (hash(px >> 1, py, 540) > 0.8 ? 1 : 0) - (weave && hash(px, py, 541) > 0.6 ? 1 : 0)];
    });
    woven(15 * T + 2, 16 * T + 8, T * 2 - 4, 16, "#a94a3d", "#7a2d2d", null);
    woven(13 * T, 13 * T + 8, 6 * T, 40, "#7a5a8c", "#5b3f6b", "#d9b36a");
    return (wsCache[k] = { cv, x: X0 * T, y: Y0 * T });
  }

  /* ------------------------------------------------------------------ minimap */
  /* The minimap, 2 pixels per tile: two-tone grass, shallows and deep water, plank bridges, roofed buildings
     with a door, fences, lamps and the natural forest as little canopies. The workshop and homestead follow
     what's been built (z = workshop zones, hs = homestead stage). Moving things are drawn on top each frame. */
  const MS = 2;
  function getMini(season, z, hs) {
    z = z || {}; hs = hs || 0;
    const key = season + "|" + (z.west ? "W" : "-") + (z.east ? "E" : "-") + "|" + hs;
    if (miniCache[key]) return miniCache[key];
    const p = PAL[season] || PAL.Spring, winter = season === "Winter";
    const cv = mk(W * MS, H * MS), c = cv.getContext("2d");
    const px = (x, y, col) => R(c, col, x, y, 1, 1);
    const isW = (tx, ty) => { const t = M.inb(tx, ty) ? M.tiles[ty * W + tx] : TYPE.WATER; return t === TYPE.WATER; };
    const g0 = shade(p.grass, -0.06), g1 = shade(p.grass, -0.14), gl = shade(p.grass, 0.04);
    for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
      const t = M.tiles[ty * W + tx], x = tx * MS, y = ty * MS;
      if (t === TYPE.GRASS) {
        const h = hash(tx, ty, 900);
        R(c, h > 0.5 ? g0 : g1, x, y, MS, MS); if (h > 0.86) px(x, y, gl);
      } else if (t === TYPE.WATER) {
        const shore = isW(tx - 1, ty) && isW(tx + 1, ty) && isW(tx, ty - 1) && isW(tx, ty + 1);
        R(c, shore ? shade(p.water, -0.08) : shade(p.water, 0.18), x, y, MS, MS);
        if (!shore) px(x + (hash(tx, ty, 901) > 0.5 ? 1 : 0), y, winter ? "#eef4f8" : shade(p.water, 0.4));
      } else if (t === TYPE.BRIDGE) { R(c, "#8a5d37", x, y, MS, MS); px(x, y, "#b07a4a"); }
      else if (t === TYPE.PATH) { R(c, p.path, x, y, MS, MS); if (hash(tx, ty, 902) > 0.8) px(x + 1, y + 1, shade(p.path, -0.12)); }
      else if (t === TYPE.SAND) R(c, p.sand, x, y, MS, MS);
      else if (t === TYPE.COBBLE) { R(c, p.cobble, x, y, MS, MS); px(x, y, shade(p.cobble, 0.12)); }
      else if (t === TYPE.SCORCH) R(c, "#3b342e", x, y, MS, MS);
      else R(c, "#a9784a", x, y, MS, MS);
    }
    // the natural forest: a dark canopy with a lit pixel at the top left
    const can = winter ? "#c9d9e4" : shade(p.grass, -0.38), lit = winter ? "#eef4f8" : shade(p.grass, -0.18);
    M.natureTrees.forEach((t) => { R(c, can, t.tx * MS, t.ty * MS, MS, MS); px(t.tx * MS, t.ty * MS, lit); });
    // fences, lamps and log piles
    M.props.forEach((pr) => {
      const x = pr.tx * MS, y = pr.ty * MS;
      if (pr.kind === "fence") R(c, "#6b4a2a", x, y + 1, MS, 1);
      else if (pr.kind === "lamp") px(x, y, "#ffd86a");
      else if (pr.kind === "logpile") R(c, "#8a5a30", x, y, MS, MS);
    });
    // buildings: roof over the top, wall at the front, a dark outline and a lit door
    const bld = (b, roof, wall, door) => {
      const x = b.x * MS, y = b.y * MS, w = b.w * MS, h = b.h * MS, front = Math.max(2, Math.round(h * 0.35));
      R(c, "#1e140c", x - 1, y - 1, w + 2, h + 2);
      R(c, roof, x, y, w, h - front); R(c, shade(roof, 0.18), x, y, w, 1);
      R(c, wall, x, y + h - front, w, front);
      if (door != null) R(c, "#f2d79a", door * MS, y + h - 2, MS, 2);
    };
    M.buildings.forEach((b) => {
      if (b.kind === "legacy") { bld(b, "#2a1d16", "#4a3626", null); px(b.x * MS + 4, b.y * MS + 3, "#e85d3a"); return; }
      bld(b, b.roof || "#5a3a22", b.wall || "#9a7a5a", b.doorX);
    });
    if (hs >= 1 && M.home) {
      const h = M.home;
      if (hs >= 3) bld(h, "#7a3a2a", "#c9955a", h.doorX);
      else { R(c, "#8a8f98", h.x * MS, h.y * MS, h.w * MS, h.h * MS); if (hs >= 2) for (let k = 0; k < h.w * MS; k += 3) R(c, "#c9955a", h.x * MS + k, h.y * MS, 1, h.h * MS); }
    }
    // the workshop as built: floor inside, walls around, bare lots for bays not yet added
    const bMin = z.west ? 4 : 10, bMax = z.east ? 27 : 21;
    R(c, "#8b7352", 4 * MS, 4 * MS, 24 * MS, 14 * MS);
    R(c, "#c9955a", (bMin + 1) * MS, 6 * MS, (bMax - bMin - 1) * MS, 11 * MS);
    M.wallsFor(z).forEach((w) => R(c, "#4d321d", w.tx * MS, w.ty * MS, MS, MS));
    R(c, "#f2d79a", 15 * MS, 17 * MS, 2 * MS, 1);                           // the door
    miniCache[key] = cv;
    return cv;
  }

  /* ------------------------------------------------------------------ trees */
  const treeCache = {};
  const SPECIES = {
    sapling_pine: "pine",
    sapling_cedar: "cedar",
    sapling_maple: "maple",
    sapling_cherry: "cherry",
    sapling_walnut: "walnut"
  };

  function leafColors(type, season, variant) {
    const v = variant % 3;
    const t = {
      maple: { Spring: ["#6dbb5a", "#4f9b45", "#8fd47a"], Summer: ["#3f9a45", "#2f7d37", "#5db25a"], Autumn: [["#d9531e", "#b53d16", "#f08a3a"], ["#e8912a", "#c46f18", "#f5b84a"], ["#c93d24", "#9c2c18", "#e8663a"]][v] },
      oak: { Spring: ["#6aa84f", "#528a3c", "#88c26a"], Summer: ["#4a8a3a", "#386f2d", "#62a550"], Autumn: [["#b9772a", "#935a1c", "#d9993e"], ["#a85f24", "#844518", "#c8802f"], ["#c18a30", "#9a6a1e", "#dca64a"]][v] },
      walnut: { Spring: ["#5f9a4a", "#497e38", "#7ab563"], Summer: ["#3e7d38", "#2f642b", "#559c4d"], Autumn: ["#9a7430", "#755520", "#bb9242"] },
      birch: { Spring: ["#8fc76a", "#74ad52", "#b0dc8c"], Summer: ["#6fae52", "#589440", "#8ac76c"], Autumn: [["#e6c23a", "#c59f22", "#f5dc6a"], ["#d9a02a", "#b68018", "#efc455"], ["#e8d04a", "#c4aa2c", "#f7e57c"]][v] },
      cherry: { Spring: ["#f4b6c8", "#e48fa8", "#fbd5e0"], Summer: ["#3f8f43", "#2f7335", "#5aae58"], Autumn: ["#c0562f", "#963f20", "#df7a46"] }
    };
    const set = t[type] && t[type][season];
    return set || null;
  }

  /* ---------------- per-pixel tree painter ----------------
     Trees are painted into a 64x96 buffer (anchor at 32,92) with lit-sphere leaf clumps or drooping
     conifer tiers, 5-tone hue-shifted ramps, ordered dithering between tones and a selective outline. */
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const hx = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  function ramp5(dark, mid, light) {
    const D = hx(dark), Mi = hx(mid), L = hx(light);
    return [mixc(D, [18, 28, 58], 0.5), D, Mi, L, mixc(L, [255, 246, 176], 0.42)];
  }
  function TreeBuf(s) {
    const w = 64, h = 96, tone = new Int8Array(w * h).fill(-1), pal = new Uint8Array(w * h), col = [];
    const idx = (x, y) => (y + 92) * w + (x + 32);
    const inb = (x, y) => x >= -32 && x < 32 && y >= -92 && y < 4;
    return {
      s, tone, pal, col,
      addRamp(r) { col.push(r); return col.length - 1; },
      get(x, y) { return inb(x, y) ? tone[idx(x, y)] : -1; },
      set(x, y, t, p) { if (!inb(x, y)) return; const i = idx(x, y); tone[i] = Math.max(0, Math.min(4, t)); pal[i] = p; },
      dim(x, y, k) { if (!inb(x, y)) return; const i = idx(x, y); if (tone[i] >= 0) tone[i] = Math.max(0, tone[i] - k); },
      q(l, x, y) { const b = (BAYER[((y + 96) & 3) * 4 + ((x + 64) & 3)] / 16 - 0.47) * 0.55; return Math.max(0, Math.min(4, Math.floor(l * 4.6 + b))); },
      outline(excludeTop) {
        // bottom/right silhouette pixels drop to the darkest tone; top-left edge keeps its light
        const t2 = tone.slice();
        for (let y = -92; y < 4; y++) for (let x = -32; x < 32; x++) {
          const i = idx(x, y); if (t2[i] < 0) continue;
          const e = (xx, yy) => !inb(xx, yy) || t2[idx(xx, yy)] < 0;
          if (e(x, y + 1) || e(x + 1, y)) tone[i] = 0;
          else if ((e(x - 1, y) || e(x, y - 1)) && !excludeTop) tone[i] = Math.min(4, t2[i] + 1);
        }
      },
      blit(c) {
        const cv = mk(w, h), x = cv.getContext("2d"), img = x.createImageData(w, h);
        for (let i = 0; i < w * h; i++) {
          if (tone[i] < 0) continue;
          const cc = col[pal[i]][tone[i]];
          img.data[i * 4] = cc[0]; img.data[i * 4 + 1] = cc[1]; img.data[i * 4 + 2] = cc[2]; img.data[i * 4 + 3] = 255;
        }
        x.putImageData(img, 0, 0);
        c.drawImage(cv, -32, -92);
      }
    };
  }
  const LX = -0.55, LY = -0.72, LZ = 0.42;   // light from the upper left, slightly in front

  function paintTrunk(B, type, s, top) {
    const birch = type === "birch";
    const P = B.addRamp(birch ? ramp5("#9c978a", "#d8d3c6", "#f4f1e8") : type === "walnut" ? ramp5("#2e1c12", "#4a3020", "#6b4630") : ramp5("#3a2414", "#5a3b22", "#7f5634"));
    const hw = Math.max(2, Math.round(4 * s)), y0 = Math.round(top * s);
    for (let y = y0; y <= 0; y++) {
      const flare = y > -4 * s ? Math.round((4 * s + y) * 1.2) : 0;
      for (let x = -hw - flare; x < hw + flare; x++) {
        const nx = (x + 0.5) / (hw + flare);
        let l = 0.62 - nx * 0.42;
        if (!birch && hash(x + 40, Math.floor(y / 3), 77) < 0.28) l -= 0.25;          // bark grooves
        if (!birch && hash(x, y, 78) < 0.08) l += 0.15;
        B.set(x, y, B.q(l, x, y), P);
      }
      if (birch && hash(0, y, 79) < 0.22 && y < -2) { const bx = -hw + Math.floor(hash(1, y, 80) * hw); B.set(bx, y, 0, P); B.set(bx + 1, y, 0, P); B.set(bx + 2, y, 1, P); }
    }
    // roots
    [[-1, 1], [1, 1]].forEach(([d]) => { for (let k = 0; k < Math.round(4 * s); k++) B.set(d * (hw + 2 + k), -1 + Math.floor(k / 2), k < 2 ? 1 : 2, P); });
    return P;
  }

  function paintBranches(B, s, P, spread) {
    const line = (x0, y0, x1, y1, th) => {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let i = 0; i <= n; i++) { const t = i / n, x = Math.round(x0 + (x1 - x0) * t), y = Math.round(y0 + (y1 - y0) * t); for (let k = 0; k < th; k++) B.set(x + k, y, k === 0 ? 3 : 1, P); }
    };
    line(0, Math.round(-26 * s), Math.round(-16 * spread * s), Math.round(-50 * s), 2);
    line(0, Math.round(-26 * s), Math.round(15 * spread * s), Math.round(-48 * s), 2);
    line(0, Math.round(-30 * s), Math.round(2 * s), Math.round(-66 * s), 2);
  }

  const SHAPES = {
    oak: { rx: 30, ry: 23, cy: -52, n: 13, cr: 0.42, top: -30 },
    maple: { rx: 27, ry: 25, cy: -54, n: 12, cr: 0.44, top: -30 },
    walnut: { rx: 30, ry: 20, cy: -50, n: 12, cr: 0.4, top: -30 },
    birch: { rx: 19, ry: 29, cy: -56, n: 11, cr: 0.42, top: -34 },
    cherry: { rx: 30, ry: 21, cy: -50, n: 13, cr: 0.42, top: -28 }
  };

  function drawLeafyRich(c, type, season, variant, s) {
    const B = TreeBuf(s), sh = SHAPES[type] || SHAPES.oak, seed = variant * 31 + type.length * 7;
    const tP = paintTrunk(B, type, s, sh.top + 4);
    const cols = season === "Winter" ? null : leafColors(type, season, variant);
    if (!cols) {
      const snowP = B.addRamp(ramp5("#9fb4c8", "#dfeaf3", "#ffffff"));
      const grow = (x, y, ang, len, th, depth) => {
        const x1 = x + Math.cos(ang) * len, y1 = y + Math.sin(ang) * len, n = Math.max(1, Math.round(len));
        for (let i = 0; i <= n; i++) {
          const t = i / n, px = Math.round(x + (x1 - x) * t), py = Math.round(y + (y1 - y) * t), w = Math.max(1, Math.round(th * (1 - t * 0.4)));
          for (let k = 0; k < w; k++) B.set(px + k, py, k === 0 ? 3 : k === w - 1 ? 1 : 2, tP);
          if (B.get(px, py - 1) < 0 && Math.cos(ang) !== 0 && Math.abs(Math.sin(ang)) < 0.85 && hash(px, py, 86) < 0.7) B.set(px, py - 1, 3, snowP);
        }
        if (depth <= 0) return;
        const sp = 0.42 + hash(Math.round(x1), Math.round(y1), 87) * 0.25;
        grow(x1, y1, ang - sp, len * 0.68, th * 0.62, depth - 1);
        grow(x1, y1, ang + sp, len * 0.66, th * 0.62, depth - 1);
      };
      const ty = Math.round((SHAPES[type] || SHAPES.oak).top * s) + 4;
      grow(0, ty, -Math.PI / 2 - 0.5, 14 * s, 3 * s, 3);
      grow(1, ty, -Math.PI / 2 + 0.5, 14 * s, 3 * s, 3);
      grow(0, ty - 2, -Math.PI / 2 + (hash(variant, 1, 88) - 0.5) * 0.3, 18 * s, 3 * s, 3);
      B.outline(true); B.blit(c);
      return;
    }
    paintBranches(B, s, tP, 1);
    const P = B.addRamp(ramp5(cols[1], cols[0], cols[2]));
    const ox = (variant - 1) * 2 * s, cx0 = ox, cy0 = sh.cy * s, RX = sh.rx * s, RY = sh.ry * s;
    // clumps: one core, then a ring placed around the canopy ellipse, back (high) to front (low)
    const clumps = [{ x: cx0, y: cy0, r: Math.min(RX, RY) * 0.82 }];
    for (let i = 0; i < sh.n; i++) {
      const a = (i / sh.n) * Math.PI * 2 + hash(i, seed, 90) * 0.6, d = 0.45 + hash(i, seed, 91) * 0.35;
      clumps.push({ x: cx0 + Math.cos(a) * RX * d * 0.92, y: cy0 + Math.sin(a) * RY * d * 0.86, r: Math.min(RX, RY) * (sh.cr + hash(i, seed, 92) * 0.18) });
    }
    clumps.sort((a, b) => a.y - b.y);
    clumps.forEach((k, ci) => {
      // occlusion: shade what's already painted just outside this clump's lower-right rim
      for (let y = Math.floor(k.y - k.r - 3); y <= k.y + k.r + 3; y++) for (let x = Math.floor(k.x - k.r - 3); x <= k.x + k.r + 3; x++) {
        const d = Math.hypot(x - k.x, y - k.y);
        if (d > k.r && y > k.y - k.r * 0.35) { if (d < k.r + 1.3) B.dim(x, y, 2); else if (d < k.r + 2.6) B.dim(x, y, 1); }
      }
      for (let y = Math.floor(k.y - k.r - 1); y <= k.y + k.r + 1; y++) for (let x = Math.floor(k.x - k.r - 1); x <= k.x + k.r + 1; x++) {
        const ang = Math.atan2(y - k.y, x - k.x), rr = k.r * (1 + 0.13 * Math.sin(ang * 5 + ci * 1.7) + 0.06 * Math.sin(ang * 11 + ci));
        const dx = (x + 0.5 - k.x) / rr, dy = (y + 0.5 - k.y) / rr, d2 = dx * dx + dy * dy;
        if (d2 > 1) continue;
        const nz = Math.sqrt(1 - d2);
        // blend the clump's own roundness with the whole canopy's form
        const gx = (x - cx0) / RX, gy = (y - cy0) / RY, gz = Math.sqrt(Math.max(0, 1 - Math.min(1, gx * gx + gy * gy)));
        let nx = dx * 0.75 + gx * 0.25, ny = dy * 0.75 + gy * 0.25, nzz = nz * 0.75 + gz * 0.25;
        const nl = Math.hypot(nx, ny, nzz) || 1; nx /= nl; ny /= nl; nzz /= nl;
        let l = (nx * LX + ny * LY + nzz * LZ) * 0.7 + 0.2;
        // leaf texture: sparse 2px leaf glints and pockets rather than noise
        const lh = hash((x + (y >> 1 & 1)) >> 1, y >> 1, seed + 93);
        if (lh > 0.84) l += 0.2; else if (lh < 0.12) l -= 0.2;
        if (y > cy0 + RY * 0.4) l -= ((y - (cy0 + RY * 0.4)) / (RY * 0.6)) * 0.16;          // underside in shade
        B.set(x, y, B.q(l, x, y), P);
      }
    });
    // stray leaves on the rim
    for (let i = 0; i < 26; i++) {
      const a = hash(i, seed, 95) * Math.PI * 2, x = Math.round(cx0 + Math.cos(a) * (RX + 1)), y = Math.round(cy0 + Math.sin(a) * (RY + 1));
      if (B.get(x, y) < 0 && (B.get(x - 1, y) >= 0 || B.get(x + 1, y) >= 0 || B.get(x, y - 1) >= 0 || B.get(x, y + 1) >= 0)) B.set(x, y, Math.sin(a) < 0 ? 3 : 1, P);
    }
    B.outline(false);
    // blossoms, fruit, autumn speckle
    if (type === "cherry" && season === "Spring") {
      const W2 = B.addRamp(ramp5("#d98aa4", "#fbd5e0", "#ffffff"));
      for (let i = 0; i < 34; i++) { const x = Math.round(cx0 - RX + hash(i, seed, 96) * RX * 2), y = Math.round(cy0 - RY + hash(i, seed, 97) * RY * 1.6); if (B.get(x, y) >= 2) B.set(x, y, 4, W2); }
    }
    if (type === "cherry" && season === "Summer") {
      const F = B.addRamp(ramp5("#5a0e18", "#a8202f", "#f06a6a"));
      for (let i = 0; i < 9; i++) { const x = Math.round(cx0 - RX * 0.8 + hash(i, seed, 98) * RX * 1.6), y = Math.round(cy0 - RY * 0.2 + hash(i, seed, 99) * RY * 0.9); if (B.get(x, y) >= 0) { B.set(x, y, 2, F); B.set(x, y + 1, 1, F); B.set(x - 1, y, 3, F); } }
    }
    B.blit(c);
  }

  function drawConiferRich(c, type, season, variant, s) {
    const B = TreeBuf(s), cedar = type === "cedar", seed = variant * 17 + (cedar ? 5 : 0);
    paintTrunk(B, "pine", s, -16);
    const base = cedar ? ["#2c5a49", "#1f4538", "#437a63"] : [["#2f7a4c", "#215c38", "#4ea56a"], ["#2a7046", "#1d5233", "#46996a"], ["#36824f", "#256340", "#58b074"]][variant % 3];
    const P = B.addRamp(ramp5(base[1], base[0], base[2]));
    const snowP = season === "Winter" ? B.addRamp(ramp5("#8fa6bc", "#d6e4ef", "#ffffff")) : -1;
    const tiers = cedar ? 5 : 4, hwMax = (cedar ? 17 : 24) * s, tierH = (cedar ? 20 : 23) * s, step = (cedar ? 15 : 16) * s;
    for (let i = 0; i < tiers; i++) {
      const bottom = Math.round(-12 * s - i * step), top = Math.round(bottom - tierH), hw = hwMax - i * (cedar ? 3 : 5) * s;
      // occlusion on the tier below, under this tier's hem
      for (let x = Math.floor(-hw - 1); x <= hw + 1; x++) for (let k = 1; k <= 2; k++) B.dim(x, bottom + k + (Math.abs(x) % 4 === 1 ? 1 : 0), 1);
      for (let y = top; y <= bottom + 2; y++) {
        const t = (y - top) / (bottom - top);
        const half = hw * Math.pow(Math.max(0, Math.min(1, t)), 0.85) + (hash(i * 31 + y, seed, 100) - 0.5) * 2;
        for (let x = Math.floor(-half); x <= Math.ceil(half); x++) {
          // drooping needle tufts along the hem
          if (y > bottom) { const tuft = ((x + i * 2 + 64) % 4); if (y - bottom > (tuft === 1 ? 2 : tuft === 0 || tuft === 2 ? 1 : 0)) continue; }
          const nx = x / Math.max(1, half);
          let l = 0.56 + (-nx) * 0.3 * (nx < 0 ? 1.15 : 1) + (1 - t) * 0.16 - Math.max(0, (t - 0.72) / 0.28) * 0.3;
          // needle strokes slanting down and outward
          const sx = x < 0 ? -x : x;
          if ((sx * 2 + (y - top) * 3 + i) % 7 === 0) l -= 0.18;
          else if ((sx * 2 + (y - top) * 3 + i) % 7 === 3) l += 0.1;
          l += (hash(x, y, seed + 101) - 0.5) * 0.06;
          if (snowP >= 0 && t < (i === tiers - 1 ? 0.4 : 0.58) + (hash(x, i, 102) - 0.5) * 0.16) { B.set(x, y, B.q(0.62 + (-nx) * 0.3 - t * 0.5, x, y), snowP); continue; }
          B.set(x, y, B.q(l, x, y), P);
        }
      }
      // small cones
      if (i < 2 && hash(i, variant, 243) < 0.7) {
        const C = B.addRamp(ramp5("#3a2414", "#6a4528", "#8a5e36")), cx = Math.round(hw * 0.4);
        B.set(cx, bottom - 4, 3, C); B.set(cx, bottom - 3, 2, C); B.set(cx + 1, bottom - 3, 1, C); B.set(cx, bottom - 2, 1, C);
      }
    }
    // leader at the top
    const topY = Math.round(-12 * s - (tiers - 1) * step - tierH);
    for (let y = topY - Math.round(4 * s); y < topY + 2; y++) B.set(0, y, y < topY - 1 ? 3 : 2, P);
    B.outline(false);
    B.blit(c);
  }

  function drawSprout(c, season) {
    R(c, "rgba(0,0,0,0.2)", -7, -2, 14, 4);
    R(c, season === "Winter" ? "#c9d6e0" : "#6a4a2a", -6, -4, 12, 3);
    R(c, "#4f9a3c", -1, -14, 2, 12);
    blob(c, "#5fb04a", -5, -12, 5, 3, 1);
    blob(c, "#74c65c", 5, -15, 5, 3, 1);
    R(c, "#3f7f2e", 0, -16, 1, 3);
  }

  function getTree(type, season, variant, stage) {
    const key = type + "|" + season + "|" + variant + "|" + stage;
    if (treeCache[key]) return treeCache[key];
    const cv = mk(64, 96);
    const c = cv.getContext("2d");
    c.imageSmoothingEnabled = false;
    c.translate(32, 92);
    if (stage === 0) {
      drawSprout(c, season);
    } else {
      const k = stage === 1 ? 0.52 : 1;
      R(c, "rgba(0,0,0,0.22)", Math.round(-16 * k), Math.round(-3 * k), Math.round(32 * k), Math.max(3, Math.round(6 * k)));
      if (type === "pine" || type === "cedar") drawConiferRich(c, type, season, variant, k);
      else drawLeafyRich(c, type, season, variant, k);
    }
    treeCache[key] = cv;
    return cv;
  }

  /* ------------------------------------------------------------------ props & scenery (direct draw) */
  /* ------------------------------------------------------------------ props & scenery
     Each prop is painted once into a cached sprite with a small per-pixel painter (shaded boxes, round
     posts, log ends, leafy clumps, faceted rocks; 5-tone ramps and a selective outline), then blitted. */
  const POX = 56, POY = 72, PW0 = 224, PH0 = 136;     // sprite canvas: local tile origin sits at (POX, POY)
  const rampCache5 = {};
  const RMP = (hex) => rampCache5[hex] || (rampCache5[hex] = ramp5(shade(hex, -0.32), hex, shade(hex, 0.24)));

  function PBuf() {
    const w = PW0, h = PH0, tone = new Int8Array(w * h).fill(-1), pal = new Uint8Array(w * h), cols = [], pmap = {};
    const inb = (x, y) => x >= -POX && y >= -POY && x < w - POX && y < h - POY;
    const id = (x, y) => (y + POY) * w + (x + POX);
    const B = {
      P(hex) { if (pmap[hex] == null) { cols.push(RMP(hex)); pmap[hex] = cols.length - 1; } return pmap[hex]; },
      set(x, y, t, p) { x = Math.round(x); y = Math.round(y); if (!inb(x, y)) return; const i = id(x, y); tone[i] = Math.max(0, Math.min(4, t)); pal[i] = p; },
      get(x, y) { return inb(x, y) ? tone[id(x, y)] : -1; },
      q(l, x, y) { const b = (BAYER[((y + 96) & 3) * 4 + ((x + 64) & 3)] / 16 - 0.47) * 0.5; return Math.max(0, Math.min(4, Math.floor(l * 4.6 + b))); },
      rect(x, y, w2, h2, p, t) { for (let yy = y; yy < y + h2; yy++) for (let xx = x; xx < x + w2; xx++) B.set(xx, yy, t, p); },
      /* a lit box: top face lighter, left edge lit, right/bottom shaded; grain "h" or "v" */
      box(x, y, w2, h2, hex, o) {
        o = o || {}; const p = B.P(hex), top = o.top || 0;
        for (let yy = 0; yy < h2; yy++) for (let xx = 0; xx < w2; xx++) {
          let t = yy < top ? (yy === 0 ? 4 : 3) + (o.topLit ? 0 : 0) : 2;
          if (yy >= top) {
            if (xx === 0) t = 3; else if (xx === w2 - 1) t = 1; else if (yy === h2 - 1) t = 1; else if (yy === top && top) t = 1;
            if (o.grain === "h" && t === 2 && hash(x + xx >> 2, y + yy, 501) > 0.86) t = 1;
            if (o.grain === "v" && t === 2 && hash(x + xx, y + yy >> 2, 502) > 0.86) t = 1;
            if (o.planks && t === 2 && (o.planks === "h" ? (yy - top) % o.pw === 0 : xx % o.pw === 0)) t = 1;
          }
          B.set(x + xx, y + yy, t, p);
        }
      },
      /* a vertical cylinder (post, barrel, pot): lit from the left */
      cylV(x, y, w2, h2, hex, o) {
        o = o || {}; const p = B.P(hex);
        for (let yy = 0; yy < h2; yy++) for (let xx = 0; xx < w2; xx++) {
          const u = (xx + 0.5) / w2 * 2 - 1;
          let l = 0.62 - u * 0.42 - Math.abs(u) * Math.abs(u) * 0.25;
          if (o.grain && hash(x + xx, y + yy >> 2, 503) > 0.85) l -= 0.15;
          B.set(x + xx, y + yy, B.q(l, x + xx, y + yy), p);
        }
      },
      /* a horizontal cylinder (rail, log side): lit from above */
      cylH(x, y, w2, h2, hex, o) {
        o = o || {}; const p = B.P(hex);
        for (let yy = 0; yy < h2; yy++) for (let xx = 0; xx < w2; xx++) {
          const u = (yy + 0.5) / h2 * 2 - 1;
          let l = 0.6 - u * 0.4;
          if (o.grain && hash(x + xx >> 2, y + yy, 504) > 0.84) l -= 0.15;
          B.set(x + xx, y + yy, B.q(l, x + xx, y + yy), p);
        }
      },
      /* a lit ellipsoid with optional leaf texture (bushes) or speckle (rocks) */
      ball(cx, cy, rx, ry, hex, o) {
        o = o || {}; const p = B.P(hex);
        for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
          const ang = Math.atan2(y - cy, x - cx), wob = o.wob ? 1 + o.wob * Math.sin(ang * 6 + (o.seed || 0)) : 1;
          const dx = (x + 0.5 - cx) / (rx * wob), dy = (y + 0.5 - cy) / (ry * wob), d2 = dx * dx + dy * dy;
          if (d2 > 1) continue;
          const nz = Math.sqrt(1 - d2);
          let l = (dx * LX + dy * LY + nz * LZ) * 0.72 + 0.28;
          if (o.leaf) { const lh = hash((x + (y >> 1 & 1)) >> 1, y >> 1, 505 + (o.seed || 0)); if (lh > 0.84) l += 0.2; else if (lh < 0.12) l -= 0.2; }
          if (o.facet) l += (hash(Math.floor((x - cx) / 4), Math.floor((y - cy) / 3), 506 + (o.seed || 0)) - 0.5) * 0.3;
          B.set(x, y, B.q(l, x, y), p);
        }
      },
      /* end grain: rings inside a bark rim */
      disc(cx, cy, r, hexEnd, hexBark) {
        const pe = B.P(hexEnd), pb = B.P(hexBark);
        for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
          if (d > r) continue;
          if (d > r - 1.2) { B.set(x, y, x < cx && y < cy ? 2 : 1, pb); continue; }
          const ring = Math.floor(d * 1.25) % 2;
          B.set(x, y, (ring ? 2 : 3) + (x < cx && y < cy ? 1 : 0), pe);
        }
      },
      line(x0, y0, x1, y1, hex, t, th) {
        const p = B.P(hex), n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
        for (let i = 0; i <= n; i++) { const k = i / n; for (let j = 0; j < (th || 1); j++) B.set(x0 + (x1 - x0) * k + j, y0 + (y1 - y0) * k, t, p); }
      },
      /* snow resting on whatever is the top surface of each column */
      snowCap(x0, x1, depth) {
        const p = B.P("#e6eef6");
        for (let x = x0; x < x1; x++) {
          let y = -POY; while (y < PH0 - POY && B.get(x, y) < 0) y++;
          if (y >= PH0 - POY) continue;
          const d = (depth || 2) + (hash(x, 0, 518) > 0.6 ? 1 : 0);
          for (let k = 0; k < d; k++) B.set(x, y - 1 + k, k === 0 ? 4 : 3, p);
        }
      },
      snow(x, y, w2) { const p = B.P("#e6eef6"); for (let xx = x; xx < x + w2; xx++) { B.set(xx, y, 4, p); B.set(xx, y + 1, 3, p); if (hash(xx, y, 507) > 0.7) B.set(xx, y + 2, 2, p); } },
      outline() {
        const t2 = tone.slice();
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const i = y * w + x; if (t2[i] < 0) continue;
          const e = (xx, yy) => xx < 0 || yy < 0 || xx >= w || yy >= h || t2[yy * w + xx] < 0;
          if (e(x, y + 1) || e(x + 1, y)) tone[i] = 0;
          else if (e(x - 1, y) || e(x, y - 1)) tone[i] = Math.min(4, t2[i] + 1);
        }
      },
      canvas(shadow) {
        const cv = mk(w, h), x = cv.getContext("2d");
        if (shadow) { x.fillStyle = "rgba(0,0,0,0.22)"; x.fillRect(shadow[0] + POX, shadow[1] + POY, shadow[2], shadow[3] || 4); }
        const img = x.getImageData(0, 0, w, h), d = img.data;
        for (let i = 0; i < w * h; i++) {
          if (tone[i] < 0) continue;
          const cc = cols[pal[i]][tone[i]];
          d[i * 4] = cc[0]; d[i * 4 + 1] = cc[1]; d[i * 4 + 2] = cc[2]; d[i * 4 + 3] = 255;
        }
        x.putImageData(img, 0, 0);
        return cv;
      }
    };
    return B;
  }

  const WOOD = "#9a7046", WOODD = "#6e4a2a", IRON = "#3a3a42", BARK = "#5a3b22", ENDG = "#d6b07a", STONE = "#8a8478";

  function paintProp(B, p, season, fx) {
    const k = p.kind, win = season === "Winter";
    let sh = [2, 27, 28, 4];
    if (k === "fence") {
      const right = M.fenceKeys.has(p.tx + 1 + "," + p.ty), down = M.fenceKeys.has(p.tx + "," + (p.ty + 1));
      if (down) { B.cylV(14, 14, 4, T, WOOD, { grain: 1 }); }
      if (right) { B.cylH(18, 10, T, 4, WOOD, { grain: 1 }); B.cylH(18, 19, T, 4, WOOD, { grain: 1 }); if (win) { B.snow(18, 9, T); B.snow(18, 18, T); } }
      B.cylV(12, 6, 8, 24, WOOD, { grain: 1 });
      B.rect(12, 5, 8, 2, B.P(WOOD), 4); B.set(13, 5, 4, B.P(WOOD));
      if (win) B.snow(11, 3, 10);
      sh = [11, 28, 10, 3];
    } else if (k === "lamp") {
      B.box(10, 25, 12, 5, IRON, { top: 2 });
      B.cylV(14, -14, 4, 40, IRON);
      B.rect(11, -18, 10, 1, B.P(IRON), 1);
      // lantern: cap, glowing panes in a cage, finial
      B.box(9, -25, 14, 4, IRON, { top: 2 }); B.rect(13, -28, 6, 3, B.P(IRON), 2); B.set(15, -30, 3, B.P(IRON)); B.set(16, -30, 2, B.P(IRON));
      const g = B.P("#f2c35a");
      for (let y = -21; y < -9; y++) for (let x = 11; x < 21; x++) {
        if (x === 11 || x === 20 || x === 15 || y === -21 || y === -10) { B.set(x, y, x === 11 ? 2 : 1, B.P(IRON)); continue; }
        B.set(x, y, y < -17 ? 4 : y < -13 ? 3 : 2, g);
      }
      B.box(10, -10, 12, 2, IRON);
      if (win) B.snow(9, -27, 14);
      sh = [10, 28, 12, 3];
    } else if (k === "bench") {
      const leg = IRON, seat = fx ? "#b08650" : "#8f6a3f";
      B.box(4, 18, 3, 10, leg); B.box(25, 18, 3, 10, leg);
      B.box(0, 4, T, 3, seat, { grain: "h" }); B.box(0, 7, T, 3, seat, { grain: "h" });      // back slats
      B.box(0, 12, T, 7, seat, { top: 3, planks: "h", pw: 3, grain: "h" });                   // seat
      if (!fx) { B.rect(10, 12, 8, 7, B.P("#1b120a"), 1); B.line(20, 4, 21, 9, "#1b120a", 1); B.box(22, 24, 8, 3, WOODD); }
      else { B.set(2, 15, 4, B.P("#e2b04a")); B.set(T - 3, 15, 4, B.P("#e2b04a")); }
      if (win) B.snow(0, 2, T);
      sh = [2, 26, 28, 4];
    } else if (k === "crate") {
      B.box(3, 8, 26, 21, "#a77a44", { top: 4, planks: "h", pw: 6, grain: "h" });
      const d = B.P("#6e4a26");
      for (let i = 0; i < 17; i++) { B.set(4 + Math.round(i * 22 / 16), 12 + i, 1, d); B.set(5 + Math.round(i * 22 / 16), 12 + i, 2, d); }  // diagonal brace
      [[5, 13], [26, 13], [5, 26], [26, 26]].forEach(([xx, yy]) => B.set(xx, yy, 4, B.P("#c8ccd2")));
      if (win) B.snow(3, 7, 26);
    } else if (k === "barrel") {
      const st = B.P("#8f6a3f");
      for (let y = 9; y < 29; y++) {
        const bulge = Math.round(2 * Math.sin(((y - 9) / 20) * Math.PI));
        for (let x = 6 - bulge; x < 26 + bulge; x++) {
          const u = (x - 16) / (10 + bulge);
          let l = 0.62 - u * 0.42 - u * u * 0.22;
          if ((x - 6 + 64) % 5 === 0) l -= 0.18;                                   // staves
          B.set(x, y, B.q(l, x, y), st);
        }
      }
      [12, 24].forEach((hy) => { for (let x = 4; x < 28; x++) if (B.get(x, hy) >= 0) { const u = (x - 16) / 12; B.set(x, hy, B.q(0.55 - u * 0.4, x, hy), B.P("#4a4a52")); B.set(x, hy + 1, 1, B.P("#4a4a52")); } });
      // lid
      const lid = B.P("#7a5230");
      for (let x = 7; x < 25; x++) for (let y = 6; y < 10; y++) { const dx = (x - 16) / 9, dy = (y - 8) / 2.2; if (dx * dx + dy * dy <= 1) B.set(x, y, y < 8 ? 3 : 2, lid); }
      if (win) B.snow(8, 5, 16);
      sh = [4, 27, 24, 4];
    } else if (k === "logpile") {
      for (let r = 0; r < 3; r++) for (let i = 0; i < 3 - (r === 2 ? 1 : 0); i++) {
        const lx = 2 + i * 10 + (r === 2 ? 5 : 0), ly = 16 - r * 8 + (p.v || 0) % 2;
        B.disc(lx + 5, ly + 5, 5, ENDG, BARK);
      }
      if (win) B.snowCap(2, 30, 2);
      sh = [0, 26, T, 5];
    } else if (k === "cart") {
      B.box(-2, 8, 36, 14, "#7a5230", { top: 3, planks: "h", pw: 4, grain: "h" });
      for (let i = 0; i < 4; i++) B.box(i * 8, 2, 6, 7, "#c49a62", { top: 2 });           // sacks / crates in the bed
      [4, 26].forEach((cx) => {
        const wp = B.P("#4a3626");
        for (let y = 18; y <= 30; y++) for (let x = cx - 6; x <= cx + 6; x++) {
          const d = Math.hypot(x - cx, y - 24);
          if (d > 6.2) continue;
          if (d > 4.8) B.set(x, y, x < cx && y < 24 ? 3 : 1, wp);                        // rim
          else if (d < 1.5) B.set(x, y, 3, B.P("#8a8a92"));                               // hub
          else if (Math.abs(x - cx) < 0.8 || Math.abs(y - 24) < 0.8 || Math.abs(Math.abs(x - cx) - Math.abs(y - 24)) < 0.8) B.set(x, y, 2, wp);
        }
      });
      sh = [-2, 28, 36, 4];
    } else if (k === "cafetable") {
      B.cylV(14, 14, 4, 14, "#4b3320");
      B.box(10, 26, 12, 2, "#4b3320");
      B.ball(16, 12, 13, 5, "#e6dfcc");
      B.cylV(8, 6, 6, 6, "#c93d2f"); B.rect(8, 6, 6, 1, B.P("#f2ead3"), 3);
      B.cylV(20, 6, 6, 6, "#2f7d6d"); B.rect(20, 6, 6, 1, B.P("#f2ead3"), 3);
    } else if (k === "dock") {
      const len = (p.len || 3) * 32 - 8, pl = B.P("#8a6439");
      for (let x = 0; x < len; x++) for (let y = 8; y < 22; y++) {
        const bx = x % 6;
        let t = bx === 5 ? 0 : bx === 0 ? 3 : 2;
        if (t === 2 && hash(x >> 2, y, 508 + Math.floor(x / 6)) > 0.85) t = 1;
        if (y === 8) t = Math.min(4, t + 1); if (y === 21) t = 0;
        B.set(4 + x, y, t, pl);
      }
      [6, len - 4].forEach((o) => { B.cylV(o, 3, 4, 22, "#3a2616"); B.rect(o, 2, 4, 1, B.P("#5a3d22"), 4); });
      const G = ACM.Game && ACM.Game.state;
      if (G && G.boat) {
        const bx = len - 30, by = 26, hull = B.P("#9b6b3a");
        for (let x = -3; x < 47; x++) for (let y = by; y < by + 12; y++) {
          const u = (x - 22) / 25, top = by + 1 + Math.round(u * u * 3);
          if (y < top || y > by + 11 - Math.round(u * u * 6)) continue;
          let t = y === top ? 4 : y < top + 3 ? 3 : y > by + 8 ? 1 : 2;
          if (x === 12 || x === 28) t = 1;
          B.set(bx + x, y, t, hull);
        }
        B.line(bx + 8, by - 6, bx + 8, by + 3, "#d9d2bf", 3, 2); B.line(bx + 6, by - 7, bx + 15, by - 7, "#4b3320", 2);
      }
      sh = [8, 22, len + 6, 6];
    } else if (k === "sign") {
      B.cylV(14, 8, 4, 22, "#4b3320", { grain: 1 });
      sh = [8, 28, 16, 3];
    } else if (k === "well") {
      const sp = B.P(STONE);
      for (let y = 12; y < 30; y++) for (let x = 3; x < 29; x++) {
        const row = Math.floor((y - 12) / 5), by = (y - 12) % 5, bx = (x - 3 + (row % 2) * 4) % 8;
        let t = by === 0 ? 4 : by === 4 || bx === 0 ? 1 : 2 + (hash(Math.floor((x - 3 + (row % 2) * 4) / 8), row, 509) > 0.55 ? 1 : 0);
        if (x === 28) t = Math.min(t, 1);
        B.set(x, y, t, sp);
      }
      const wa = B.P("#1d3550");
      for (let y = 13; y < 18; y++) for (let x = 6; x < 26; x++) B.set(x, y, y === 13 ? 1 : (x + y) % 9 === 0 ? 3 : 0, wa);
      B.cylV(3, -8, 3, 21, "#4b3320"); B.cylV(26, -8, 3, 21, "#4b3320");
      B.line(6, -4, 26, -4, "#6e502e", 2, 2);
      B.line(15, -4, 15, 8, "#c9b48a", 3); B.box(13, 6, 5, 5, "#7a5230", { top: 1 });
      // little shingled roof
      const rf = B.P("#7a2d2d");
      for (let y = -16; y < -6; y++) for (let x = -2; x < 34; x++) {
        const inset = Math.round((y + 16) * -0.2 + 2);
        if (x < -2 + inset - 2 || x > 33 - inset + 2) continue;
        const r2 = (y + 16) % 3, sx = (x + (Math.floor((y + 16) / 3) % 2) * 3) % 6;
        B.set(x, y, y === -16 ? 4 : r2 === 0 ? 1 : sx === 0 ? 2 : r2 === 2 ? 3 : 2, rf);
      }
      if (win) B.snow(-1, -18, 34);
    } else if (k === "flowerbed") {
      B.box(2, 14, 28, 12, "#6a4428", { top: 2 });
      const soil = B.P("#3f2a18");
      for (let y = 16; y < 22; y++) for (let x = 4; x < 28; x++) B.set(x, y, hash(x, y, 510) > 0.7 ? 2 : 1, soil);
      if (!win) {
        const cols = season === "Autumn" ? ["#d9742a", "#e8b030", "#b9472a"] : ["#e85d75", "#f2c94c", "#ffffff", "#c04bd9"];
        for (let i = 0; i < 7; i++) {
          const fx2 = 4 + i * 4, fy = 8 + (i % 2) * 3;
          B.line(fx2 + 1, fy + 3, fx2 + 1, fy + 9, "#3f8a3a", 2); B.set(fx2, fy + 6, 3, B.P("#3f8a3a")); B.set(fx2 + 2, fy + 5, 3, B.P("#3f8a3a"));
          B.ball(fx2 + 1.5, fy + 1.5, 2.2, 2, cols[i % cols.length]);
        }
      } else for (let x = 3; x < 29; x++) B.set(x, 15 + (hash(x, 0, 511) > 0.6 ? 0 : 1), 4, B.P("#e6eef6"));
      sh = null;   // sits flat in the ground: no drop shadow
    } else if (k === "haybale") {
      const hy = B.P("#d2b04a");
      for (let y = 10; y < 29; y++) for (let x = 2; x < 30; x++) {
        let t = y < 13 ? 4 : y === 28 || x === 29 ? 1 : 2 + (x === 2 ? 1 : 0);
        if (t === 2 && hash(x, y >> 1, 512) > 0.75) t = hash(x, y, 513) > 0.5 ? 3 : 1;          // straw strands
        B.set(x, y, t, hy);
      }
      [8, 21].forEach((tx) => B.rect(tx, 10, 2, 19, B.P("#7a5a2a"), 2));
      if (win) B.snow(2, 9, 28);
    } else if (k === "pots") {
      const pt = B.P("#b0653a");
      for (let y = 18; y < 28; y++) { const inset = Math.round((y - 18) * 0.25); for (let x = 10 + inset; x < 22 - inset; x++) { const u = (x - 16) / 6; B.set(x, y, B.q(0.6 - u * 0.4, x, y), pt); } }
      B.box(8, 15, 16, 4, "#b0653a", { top: 2 });
      if (!win) { B.ball(16, 10, 7, 5, "#4f9d48", { leaf: 1, wob: 0.15, seed: 3 }); B.line(16, 12, 16, 16, "#3f8a3a", 1); }
      else B.snow(8, 13, 16);
      sh = [8, 27, 16, 3];
    } else if (k === "board") {
      B.cylV(8, 10, 6, 52, "#4b3320", { grain: 1 }); B.cylV(82, 10, 6, 52, "#4b3320", { grain: 1 });
      B.box(2, -2, 92, 10, "#7a2d2d", { top: 3 });
      B.box(6, 8, 84, 40, "#3a2414");
      const cork = B.P("#c9b484");
      for (let y = 10; y < 46; y++) for (let x = 8; x < 88; x++) B.set(x, y, hash(x, y, 514) > 0.8 ? 3 : hash(x, y, 515) < 0.15 ? 1 : 2, cork);
      const notes = [[12, 14, "#fffbe8"], [30, 20, "#f6e9b8"], [54, 13, "#fffbe8"], [70, 22, "#dcecf6"], [20, 32, "#f6e9b8"], [58, 31, "#fffbe8"]];
      notes.forEach(([nx, ny, col]) => {
        B.box(nx, ny, 14, 12, col);
        for (let l = 0; l < 3; l++) B.rect(nx + 2, ny + 3 + l * 3, 9 - (l === 2 ? 3 : 0), 1, B.P("#8a7a5a"), 2);
        B.set(nx + 6, ny - 1, 3, B.P("#c0392b")); B.set(nx + 7, ny - 1, 2, B.P("#c0392b")); B.set(nx + 6, ny, 1, B.P("#c0392b"));
      });
      if (win) B.snow(2, -4, 92);
      sh = [2, 58, 92, 6];
    } else if (k === "charlog") {
      const v = p.v || 0, ch = "#2a2320";
      if (v === 0) { B.cylH(2, 16, 26, 9, ch, { grain: 1 }); B.disc(28, 20, 4.5, "#4a3a2e", "#1c1714"); }
      else if (v === 1) { for (let i = 0; i < 24; i++) B.cylH(4 + i, 22 - Math.round(i * 0.75), 2, 7, ch); }
      else { B.cylV(6, 8, 7, 20, ch, { grain: 1 }); B.cylV(16, 14, 12, 12, ch, { grain: 1 }); }
      for (let i = 0; i < 6; i++) { const xx = 6 + Math.floor(hash(i, v, 516) * 20), yy = 12 + Math.floor(hash(i, v, 517) * 12); if (B.get(xx, yy) >= 0) B.set(xx, yy, 3, B.P("#c2562a")); }   // embers in the cracks
      sh = [2, 24, 28, 5];
    } else if (k === "planter") {
      B.box(2, 14, 28, 14, fx ? "#8a5a30" : "#6a5a48", { top: 3, planks: "v", pw: 7 });
      if (fx) {
        for (let y = 12; y < 16; y++) for (let x = 4; x < 28; x++) B.set(x, y, 1, B.P("#3a2a18"));
        for (let i = 0; i < 5; i++) { B.line(6 + i * 5, 6, 6 + i * 5, 13, "#3f8c47", 2); B.ball(5.5 + i * 5, 4.5, 2.6, 2.4, ["#e8566a", "#f2c230", "#ffffff", "#c27ae0", "#e8566a"][i]); }
      } else { B.line(12, 14, 12, 27, "#1b120a", 0); B.line(20, 20, 27, 20, "#1b120a", 0); B.line(9, 11, 9, 14, "#6b5a3a", 2); B.line(22, 10, 24, 14, "#6b5a3a", 2); }
      sh = [1, 27, 30, 4];
    } else if (k === "kiosk") {
      const t = fx ? 0 : 3;
      B.cylV(5 + t, -6, 4, 34, "#5a3a1c"); B.cylV(23 + t, -6, 4, 34, "#5a3a1c");
      B.box(2 + t, -14, 28, 6, "#7b5431", { top: 2 });
      B.box(0, -18 + t, 32, 6, "#3d5a40", { top: 2 });
      B.box(9 + t, -6, 14, 16, "#e8d9ae");
      B.box(11 + t, -4, 10, 6, fx ? "#4e7a4a" : "#6b7a5a"); B.box(11 + t, 3, 10, 3, "#5a8ab0");
      if (!fx) { B.line(9 + t, -6, 9 + t, 2, "#1b120a", 0); B.box(20 + t, 12, 8, 6, "#e8d9ae"); B.box(22, 26, 10, 3, "#5a3a1c"); }
      sh = [2, 28, 28, 4];
    } else if (k === "birdhouse") {
      B.cylV(14, -4, 4, 32, "#5a3a1c", { grain: 1 });
      if (fx) {
        B.box(7, -14, 18, 14, "#c9744a", { planks: "v", pw: 4 });
        for (let i = 0; i < 8; i++) { B.line(4 + i, -20 + i * 0.75 * 0, 4 + i, -14, "#8a3b2e", i < 2 ? 3 : 2); }
        B.box(4, -20, 24, 7, "#8a3b2e", { top: 2 });
        B.ball(16, -7, 3, 3, "#2a1d12"); B.box(14, -3, 4, 2, "#e2b04a");
        B.ball(23.5, -22, 2.5, 2.2, "#f2c230"); B.set(25, -23, 0, B.P("#2a1d12"));
      } else { B.box(9, -8, 14, 10, "#8a6a45"); B.box(6, -12, 12, 5, "#6a4a2a"); B.rect(12, -4, 6, 5, B.P("#1b120a"), 1); B.box(20, 20, 8, 4, "#6a4a2a"); }
      sh = [8, 28, 16, 3];
    } else if (k === "rocker") {
      const wd = fx ? "#a8743f" : "#8a6a45";
      B.cylV(8, -8, 4, 24, wd, { grain: 1 }); B.box(6, -10, 8, 3, fx ? "#c49656" : "#9a7a50", { top: 1 });
      B.box(12, -2, 14, 4, wd, { top: 1, grain: "h" }); B.cylV(20, 2, 4, 14, wd);
      for (let x = 4; x < (fx ? 30 : 14); x++) B.set(x, 18 + Math.round(((x - 17) / 13) ** 2 * 2), 2, B.P("#6e502e"));
      B.line(6, 21, 28, 21, "#6e502e", 1, 1);
      if (!fx) { B.rect(14, -2, 2, 5, B.P("#1b120a"), 1); B.box(22, 22, 8, 3, "#6e502e"); B.box(18, 20, 5, 3, "#6a4a2a"); }
      else B.box(12, 4, 10, 4, "#d9a43a", { top: 1 });
    } else if (k === "totes") {
      B.cylV(4, -8, 4, 36, "#6e502e"); B.cylV(24, -8, 4, 36, "#6e502e"); B.box(2, -10, 28, 4, "#7b5431", { top: 1 });
      [[8, "#c0392b"], [16, "#2f7d6d"], [22, "#d9a43a"]].forEach(([dx, cc], i) => {
        const hang = fx || i !== 1, yy = -4 + (hang ? 0 : 6);
        B.box(dx, yy, 7, 12, cc, { grain: "v" }); B.rect(dx + 1, yy + 4, 5, 2, B.P("#f2ead3"), 3);
        if (!fx && i === 1) B.line(dx + 2, yy + 8, dx + 2, yy + 11, "#1b120a", 0);
      });
      if (!fx) B.box(2, 22, 8, 5, "#c0392b");
      else {
        B.box(8, 20, 16, 7, "#d9b47a", { grain: "h", top: 1 });                 // the pine tool tote
        B.box(8, 13, 2, 14, "#c9a46a"); B.box(22, 13, 2, 14, "#c9a46a");         // its end uprights
        B.rect(9, 13, 14, 2, B.P("#e6c590"), 2);                                   // the dowel handle
        B.line(12, 18, 12, 21, "#6b4423", 0); B.rect(11, 17, 3, 2, B.P("#8d97a0"), 1);   // a hammer
        B.line(18, 16, 18, 21, "#e2b04a", 0);                                       // a folding rule
      }
    } else {
      return false;   // unknown kind
    }
    return sh;
  }

  const propCache = {};
  function propSprite(p, season) {
    const fx = p.kind === "bench" ? (!p.fix || ACM.Repairs.fixed(p.fix)) : !!(p.fix && ACM.Repairs.fixed(p.fix));
    let extra = "";
    if (p.kind === "fence") extra = (M.fenceKeys.has(p.tx + 1 + "," + p.ty) ? "r" : "") + (M.fenceKeys.has(p.tx + "," + (p.ty + 1)) ? "d" : "");
    else if (p.kind === "dock") extra = (p.len || 3) + (ACM.Game && ACM.Game.state && ACM.Game.state.boat ? "b" : "");
    else if (p.kind === "sign") extra = p.text || "";
    else if (p.kind === "logpile" || p.kind === "charlog") extra = String(p.v || 0);
    const key = p.kind + "|" + season + "|" + (fx ? 1 : 0) + "|" + extra;
    if (propCache[key] !== undefined) return propCache[key];
    const B = PBuf(), sh = paintProp(B, p, season, fx);
    if (sh === false) return (propCache[key] = null);
    B.outline();
    const cv = B.canvas(sh), c = cv.getContext("2d");
    // lettering goes on after the pixels
    if (p.kind === "sign") {
      const lines = String(p.text || "").split("  ").map((l) => l.trim()).filter(Boolean);
      const bw = Math.max(...lines.map((l) => ACM.PixelFont.width(l))) + 8, bh = lines.length * 9 + 3, top = 10 - bh, ox = Math.round(POX + 16 - bw / 2);
      c.fillStyle = "#2a1a0e"; c.fillRect(ox - 1, top - 1 + POY, bw + 2, bh + 2);
      const g = c.createLinearGradient(0, top + POY, 0, top + POY + bh); g.addColorStop(0, "#8a6440"); g.addColorStop(1, "#5a3c22");
      c.fillStyle = g; c.fillRect(ox, top + POY, bw, bh);
      c.fillStyle = "#a07a50"; c.fillRect(ox, top + POY, bw, 1);
      c.fillStyle = "#3a2414"; c.fillRect(ox, top + POY + bh - 1, bw, 1);
      lines.forEach((ln, i) => ACM.PixelFont.draw(c, ln, POX + 16, top + POY + 2 + i * 9, { align: "center", color: "#f6e7bf", shadow: "#2a1a0e" }));
      if (season === "Winter") { c.fillStyle = "#eef5fa"; c.fillRect(ox - 1, top + POY - 3, bw + 2, 2); }
    } else if (p.kind === "board") {
      ACM.PixelFont.draw(c, "COMMISSIONS", POX + 48, POY, { align: "center", color: "#f6e7bf", shadow: "#2a1a0e" });
    }
    return (propCache[key] = { cv, ox: POX, oy: POY });
  }

  function drawProp(c, p, season, tick) {
    const sp = propSprite(p, season);
    if (sp) c.drawImage(sp.cv, p.tx * T - sp.ox, p.ty * T - sp.oy);
  }

  const scenCache = {};
  function scenerySprite(s, season) {
    const v = s.v || 0, key = s.kind + "|" + v + "|" + season;
    if (scenCache[key] !== undefined) return scenCache[key];
    const B = PBuf(), win = season === "Winter";
    let sh = [3, 25, 26, 5];
    if (s.kind === "bush") {
      const cols = win ? ["#a9bccc", "#cfdde8"] : season === "Autumn" ? ["#9a6420", "#c58428"] : ["#2f7a3a", "#4a9a4a"];
      B.ball(16, 20, 14, 8, cols[0], { leaf: 1, wob: 0.12, seed: v });
      B.ball(14, 17, 11, 7, cols[1], { leaf: 1, wob: 0.12, seed: v + 3 });
      if (v === 1 && (season === "Spring" || season === "Summer")) [[8, 15, "#e85d75"], [20, 19, "#e85d75"], [15, 12, "#f2c94c"], [11, 20, "#ffffff"]].forEach(([xx, yy, cc]) => B.ball(xx + 1.5, yy + 1.5, 1.8, 1.6, cc));
      if (v === 2 && !win) [[9, 18], [19, 15], [15, 21], [22, 20]].forEach(([xx, yy]) => B.ball(xx + 1.5, yy + 1.5, 1.7, 1.6, "#c0392b"));
      if (win) B.snowCap(3, 30, 3);
    } else if (s.kind === "rock") {
      B.ball(16, 21, 12 - v, 8, "#8a8f96", { facet: 1, seed: v });
      if (v === 1) B.ball(25, 24, 5, 4, "#7b7f86", { facet: 1, seed: 9 });
      // a crack and some moss
      for (let i = 0; i < 5; i++) if (B.get(14 + i, 18 + (i % 2)) >= 0) B.set(14 + i, 18 + (i % 2), 0, B.P("#8a8f96"));
      if (win) B.snowCap(4, 30, 2);
      else if (season !== "Autumn") for (let x = 6; x < 14; x++) if (B.get(x, 24) >= 0) B.set(x, 24 - (x % 3 === 0 ? 1 : 0), x % 2 ? 2 : 3, B.P("#5fa04e"));
    } else if (s.kind === "stump") {
      B.cylV(7, 14, 18, 14, BARK, { grain: 1 });
      [[5, 26], [25, 26]].forEach(([xx, yy]) => B.box(xx, yy, 3, 2, BARK));
      const top = B.P(ENDG);
      for (let y = 10; y < 18; y++) for (let x = 7; x < 25; x++) {
        const dx = (x + 0.5 - 16) / 9, dy = (y + 0.5 - 14) / 4;
        const d = Math.sqrt(dx * dx + dy * dy); if (d > 1) continue;
        B.set(x, y, d > 0.85 ? 1 : (Math.floor(d * 5) % 2 ? 2 : 3) + (dx < 0 && dy < 0 ? 1 : 0), d > 0.85 ? B.P(BARK) : top);
      }
      if (win) B.snow(8, 10, 16);
      sh = [4, 25, 24, 5];
    } else if (s.kind === "mushroom") {
      B.cylV(14, 20, 3, 6, "#efe8d4");
      B.ball(15.5, 19, 5, 3, v ? "#c0392b" : "#b0763c");
      if (v) { B.set(13, 18, 4, B.P("#ffffff")); B.set(17, 19, 4, B.P("#ffffff")); }
      sh = [12, 25, 8, 2];
    } else return (scenCache[key] = null);
    B.outline();
    return (scenCache[key] = { cv: B.canvas(sh), ox: POX, oy: POY });
  }

  function drawScenery(c, s, season) {
    const sp = scenerySprite(s, season);
    if (sp) c.drawImage(sp.cv, s.tx * T - sp.ox, s.ty * T - sp.oy);
  }

  const FORAGE_COL = { blueberry: "#3b4a9b", raspberry: "#d6405a", cranberry: "#b3202f", morel: "#a98a5a", chanterelle: "#e8a93a" };
  const forageCache = {};
  function forageSprite(kind, item) {
    const key = kind + "|" + (item || "");
    if (forageCache[key] !== undefined) return forageCache[key];
    const B = PBuf();
    let sh = [6, 24, 20, 4];
    if (kind === "bush") {
      B.ball(16, 21, 10, 6, "#2d6e36", { leaf: 1, wob: 0.12, seed: 2 });
      B.ball(14, 18, 8, 5, "#3f8c47", { leaf: 1, wob: 0.12, seed: 5 });
      if (item) [[9, 17], [19, 20], [14, 21], [21, 16], [12, 14]].forEach(([xx, yy]) => B.ball(xx + 1.5, yy + 1.5, 1.8, 1.7, FORAGE_COL[item]));
    } else if (item) {
      B.cylV(11, 20, 3, 5, "#efe8d4"); B.cylV(19, 21, 3, 4, "#efe8d4");
      B.ball(12.5, 19, 5, 3, FORAGE_COL[item]); B.ball(20.5, 20, 4, 3, FORAGE_COL[item]);
      sh = [8, 24, 16, 3];
    } else return (forageCache[key] = null);
    B.outline();
    return (forageCache[key] = { cv: B.canvas(sh), ox: POX, oy: POY });
  }
  // Wild forage. Bushes are always drawn (berries show when ripe); mushrooms appear only when there is something to pick.
  function drawForage(c, f, item, tick) {
    const sp = forageSprite(f.kind, item);
    if (!sp) return;
    const x = f.tx * T, y = f.ty * T;
    c.drawImage(sp.cv, x - sp.ox, y - sp.oy);
    if (f.kind === "bush" && item && 0.5 + 0.5 * Math.sin(tick / 16 + f.tx) > 0.9) { R(c, "#fff6c8", x + 22, y + 13, 2, 2); R(c, "rgba(255,246,200,0.5)", x + 21, y + 14, 4, 1); }
  }

  /* ------------------------------------------------------------------ misc world overlays */
  function drawWaterShimmer(c, camX, camY, tick, vw, vh) {
    const x0 = Math.max(0, Math.floor(camX / T)), x1 = Math.min(W - 1, Math.floor((camX + vw) / T));
    const y0 = Math.max(0, Math.floor(camY / T)), y1 = Math.min(H - 1, Math.floor((camY + vh) / T));
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (M.tiles[ty * W + tx] !== TYPE.WATER) continue;
      const ph = (tick / 70 + hash(tx, ty, 300)) % 1;
      if (ph < 0.45) {
        const w = Math.round(Math.sin((ph / 0.45) * Math.PI) * 10);
        c.fillStyle = "rgba(255,255,255,0.55)";
        c.fillRect(tx * T + Math.floor(hash(tx, ty, 301) * 16), ty * T + 6 + Math.floor(hash(tx, ty, 302) * 18), w, 2);
      }
    }
  }

  /* one smoke puff of radius r, drawn pixel by pixel once and cached (it used to be redrawn as ~100 single-pixel
     rectangles per puff per frame, several hundred per chimney) */
  const puffCache = {};
  function puffSprite(r) {
    if (puffCache[r]) return puffCache[r];
    const cv = mk(r * 2 + 1, r * 2 + 1), x = cv.getContext("2d");
    for (let dy = -r; dy <= r; dy++) {
      const half = Math.round(Math.sqrt(Math.max(0, r * r - dy * dy)));
      for (let dx = -half; dx <= half; dx++) {
        const lit = dx + dy < -r * 0.5, shd = dx + dy > r * 0.6;
        x.fillStyle = lit ? "rgb(250,250,252)" : shd ? "rgb(176,178,192)" : "rgb(226,226,232)";
        x.fillRect(r + dx, r + dy, 1, 1);
      }
    }
    return (puffCache[r] = cv);
  }
  function drawSmoke(c, px, py, tick, seed) {
    // round pixel puffs, lit on the upper left, growing and fading as they rise
    const a0 = c.globalAlpha;
    for (let i = 0; i < 6; i++) {
      const ph = ((tick + i * 20 + seed * 17) % 120) / 120;
      const cx = Math.round(px + Math.sin(ph * 6 + seed) * 4 + ph * 14), cy = Math.round(py - ph * 48);
      const r = Math.round(2 + ph * 5), a = 0.6 * (1 - ph) * (ph < 0.08 ? ph / 0.08 : 1);
      if (a < 0.03) continue;
      c.globalAlpha = a0 * a;
      c.drawImage(puffSprite(r), cx - r, cy - r);
    }
    c.globalAlpha = a0;
  }


  function drawRabbit(c, r, season) {
    const x = Math.round(r.x), y = Math.round(r.y - r.hopZ), d = r.dir >= 0 ? 1 : -1, air = r.hopZ > 1;
    const Rm = RMP(season === "Winter" ? "#eceff3" : "#a88a68");
    const P = (col, dx, dy, w, h) => { c.fillStyle = typeof col === "string" ? col : "rgb(" + (col[0] | 0) + "," + (col[1] | 0) + "," + (col[2] | 0) + ")"; c.fillRect(d > 0 ? x + dx : x - dx - w + 1, y + dy, w, h); };
    R(c, "rgba(0,0,0,0.25)", x - 6, Math.round(r.y) - 1, 12, 3);
    // tail puff
    P("#ffffff", -7, -6, 3, 3); P("#d8d8de", -7, -4, 3, 1);
    // haunch + body (lit on top, shaded under)
    P(Rm[0], -6, -7, 10, 7); P(Rm[2], -5, -7, 9, 6); P(Rm[3], -4, -7, 6, 2); P(Rm[1], -5, -2, 9, 2);
    P(Rm[1], -5, -5, 3, 3); P(Rm[2], -5, -5, 2, 2);                             // hind leg
    // hind foot stretches out mid-hop, tucks when landed
    if (air) P(Rm[1], -9, -2, 4, 2); else P(Rm[1], -5, -1, 4, 1);
    // head
    P(Rm[0], 2, -11, 6, 6); P(Rm[2], 3, -11, 5, 5); P(Rm[3], 3, -11, 3, 2);
    // ears: back ear darker, front ear with pink inside
    P(Rm[1], 3, -16, 2, 6); P(Rm[0], 6, -17, 2, 7); P(Rm[3], 6, -17, 1, 6); P("#e9a6a6", 7, -16, 1, 4);
    // eye, nose, front paw
    P("#1c1410", 6, -9, 1, 1); P("#ffffff", 6, -10, 1, 1); P("#e08a8a", 8, -8, 1, 1);
    P(Rm[1], 2, -2, 2, 2);
  }


  /* "You can use this": a cream keyboard key showing your interact key, floating gently over what you're next to.
     Deliberately nothing like the gold mission arrow (no arrow shape, no gold, no glow), so the two are never
     mistaken for each other: the arrow says where to go, the key says what you can use right here. */
  function drawStationMarker(c, st, tick) {
    let label = ACM.Settings && ACM.Settings.keyLabel ? ACM.Settings.keyLabel("interact") : "E";
    label = String(label).toUpperCase();
    const pixel = ACM.PixelFont && /^[A-Z0-9]{1,5}$/.test(label);
    if (!pixel && !/^[A-Z0-9]$/.test(label) && label.length !== 1) label = label.slice(0, 1);
    const tw = pixel ? label.length * 6 - 1 : 7, kw = Math.max(13, tw + 8), kh = 13;
    const x = Math.round(st.sx - kw / 2), y = Math.round(st.sy - 40 + Math.sin(tick / 14) * 1.5);
    R(c, "rgba(0,0,0,0.25)", x + 1, st.sy - 2, kw - 2, 3);                       // soft shadow on the floor
    R(c, "#3b2a1a", x - 1, y - 1, kw + 2, kh + 4);                                // outline
    R(c, "#b9ab90", x, y + kh - 1, kw, 4);                                        // the key's side (it looks pressable)
    R(c, "#fbf6e8", x, y, kw, kh);                                                // key top
    R(c, "#ffffff", x + 1, y + 1, kw - 2, 1);
    if (pixel) ACM.PixelFont.draw(c, label, x + kw / 2 + 0.5, y + 3, { align: "center", color: "#3b2a1a" });
    else { c.font = 'bold 10px "Trebuchet MS", sans-serif'; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#3b2a1a"; c.fillText(label, x + kw / 2, y + kh / 2 + 1); }
  }

  function drawTileCursor(c, tx, ty, ok) {
    const x = tx * T, y = ty * T;
    c.fillStyle = ok ? "rgba(120,230,120,0.28)" : "rgba(235,90,80,0.30)";
    c.fillRect(x, y, T, T);
    c.strokeStyle = ok ? "#9cf09c" : "#ff7a6e";
    c.lineWidth = 2;
    c.strokeRect(x + 1, y + 1, T - 2, T - 2);
  }

  function drawReadyMark(c, tx, ty, tick) {
    const x = tx * T + 16, y = ty * T - 66 + Math.sin(tick / 12 + tx) * 3;
    R(c, "#fff3b8", x - 2, y, 4, 4);
    R(c, "#f0be59", x - 5, y + 1, 10, 2);
    R(c, "#f0be59", x - 1, y - 3, 2, 10);
  }

  /* ------------------------------------------------------------------ screen-space overlay */
  /** a bouncing, glowing arrow over the goal; when it is off screen, a pointer on the screen edge shows the way */
  function drawGoalArrow(ctx, goal, cam, VIEW_W, VIEW_H, player) {
    const t = Date.now() / 1000, sx = goal.x * cam.wz - cam.x, sy = goal.y * cam.wz - cam.y;
    const pulse = 0.5 + 0.5 * Math.sin(t * 5);
    const shape = (x, y, rot, s) => {
      ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(rot);
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 34 * s);
      g.addColorStop(0, "rgba(255,224,110," + (0.55 + 0.3 * pulse) + ")"); g.addColorStop(1, "rgba(255,224,110,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 34 * s, 0, Math.PI * 2); ctx.fill();
      // pixel-style down arrow: shaft + head, dark outline, gold fill
      const P = (c, px, py, w, h) => { ctx.fillStyle = c; ctx.fillRect(px * 3 * s, py * 3 * s, w * 3 * s, h * 3 * s); };
      P("#3b2410", -3, -5, 6, 5); P("#3b2410", -5, -1, 10, 3); P("#3b2410", -3, 2, 6, 2); P("#3b2410", -1, 4, 2, 1);
      P("#ffd84a", -2, -4, 4, 4); P("#ffd84a", -4, -1, 8, 1); P("#ffd84a", -3, 0, 6, 1); P("#ffd84a", -2, 1, 4, 1); P("#ffd84a", -1, 2, 2, 1);
      P("#fff5b8", -1, -4, 1, 3);
      ctx.restore();
    };
    const m = 36;
    if (sx > m && sx < VIEW_W - m && sy > m && sy < VIEW_H - m) {
      shape(sx, sy - 22 - Math.abs(Math.sin(t * 4)) * 14, 0, 1);
    } else {
      const cx = VIEW_W / 2, cy = VIEW_H / 2, dx = sx - cx, dy = sy - cy, k = Math.min((VIEW_W / 2 - m) / Math.abs(dx || 1e-6), (VIEW_H / 2 - m) / Math.abs(dy || 1e-6));
      shape(cx + dx * k, cy + dy * k, Math.atan2(dy, dx) - Math.PI / 2, 0.8 + 0.1 * pulse);
    }
  }

  function drawOverlay(ctx, state, particles, birds, player, stations, VIEW_W, VIEW_H, plantInfo, cam, chaser, goal, gfx) {
    cam = cam || { x: 0, y: 0, wz: 1 };
    const wrap = (v, m) => ((v % m) + m) % m;
    // weather lives in the world: it scrolls with the ground instead of sticking to the screen.
    // All the drops go in one path and one stroke (a stroke per drop was dozens of GPU draws a frame);
    // Lite rain is plain straight streaks (rectangles, no anti-aliased lines at all).
    const kind = particles.length ? particles[0].kind : "none";
    // nothing falls through a roof: skip drops over the workshop (drawn roofless so you can see in)
    const zones = ACM.Workshop && ACM.Workshop.zones ? ACM.Workshop.zones(state) : null;
    const wz = cam.wz || 1;
    const roofed = (sx, sy) => !!(M.roofedAt && M.roofedAt(Math.floor((sx + cam.x) / wz / T), Math.floor((sy + cam.y) / wz / T), zones));
    if (kind !== "none" && M.roofedAt) particles = particles.filter((q) => {
      const x = wrap(q.x - cam.x, VIEW_W), y = wrap(q.y - cam.y, VIEW_H);
      return !roofed(x, y) && !roofed(x - 4, y + 12);
    });
    if (kind === "rain" && gfx === "lite") {
      ctx.fillStyle = "rgba(200, 236, 255, 0.6)";
      particles.forEach((q) => ctx.fillRect(Math.round(wrap(q.x - cam.x, VIEW_W)), Math.round(wrap(q.y - cam.y, VIEW_H)), 2, 12));
    } else if (kind === "rain") {
      ctx.strokeStyle = "rgba(186, 230, 253, 0.65)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      particles.forEach((q) => { const x = wrap(q.x - cam.x, VIEW_W), y = wrap(q.y - cam.y, VIEW_H); ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 12); });
      ctx.stroke();
    } else if (kind === "snow" || kind === "leaf") {
      ctx.fillStyle = kind === "snow" ? "rgba(255, 255, 255, 0.9)" : state.season === "Autumn" ? "#ea580c" : "#fbcfe8";
      const w = kind === "snow" ? 4 : 6;
      particles.forEach((q) => ctx.fillRect(Math.round(wrap(q.x - cam.x, VIEW_W)), Math.round(wrap(q.y - cam.y, VIEW_H)), w, 4));
    }
    const tm = state.timeMin == null ? 480 : state.timeMin;
    if (tm >= 360 && tm < 1170 && state.weather !== "Rain" && state.weather !== "Snow" && ACM.ArtCritters) {
      birds.forEach((b) => {
        const bx = b.x * cam.wz - cam.x, by = b.y * cam.wz - cam.y;
        if (bx < -30 || bx > VIEW_W + 30 || by < -30 || by > VIEW_H + 30) return;
        ACM.ArtCritters.drawBird(ctx, b, bx, by);
      });
    }

    if (chaser && ACM.ArtCritters) ACM.ArtCritters.drawSquirrelRun(ctx, chaser, chaser.x * cam.wz - cam.x, chaser.y * cam.wz - cam.y);

    const goals = [].concat(goal || []).filter(Boolean);
    goals.forEach((g) => drawGoalArrow(ctx, g, cam, VIEW_W, VIEW_H, player));

    // minimap
    const mw = W * MS, mh = H * MS, mx = VIEW_W - mw - 10, my = 10;
    ctx.fillStyle = "rgba(24, 15, 9, 0.88)";
    ctx.fillRect(mx - 3, my - 3, mw + 6, mh + 6);
    ctx.strokeStyle = "#d49b35";
    ctx.lineWidth = 2;
    ctx.strokeRect(mx - 3, my - 3, mw + 6, mh + 6);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(getMini(state.season || "Spring", ACM.Workshop ? ACM.Workshop.zones(state) : null, state.homeStage || 0), mx, my, mw, mh);
    const sx = mw / (W * T), sy = mh / (H * T);
    // things that change: your planted trees, the neighbours out and about, and the part of the map on screen
    (state.trees || []).forEach((t) => {
      if (!t || typeof t.tx !== "number") return;
      ctx.fillStyle = (t.stage || 0) >= 2 ? "#2f6a2a" : "#7ab85a";            // grown trees dark, saplings light
      ctx.fillRect(mx + t.tx * MS, my + t.ty * MS, MS, MS);
    });
    if (ACM.World && ACM.World.getNpcs) ACM.World.getNpcs().forEach((n) => {
      if (n.hidden || !n.def) return;
      ctx.fillStyle = "#1a120c"; ctx.fillRect(Math.round(mx + n.px * sx - 2), Math.round(my + n.py * sy - 2), 4, 4);
      ctx.fillStyle = (n.def.appearance && n.def.appearance.shirt) || "#e2d4b4"; ctx.fillRect(Math.round(mx + n.px * sx - 1), Math.round(my + n.py * sy - 1), 2, 2);
    });
    if (cam && cam.wz) {
      const vx = mx + (cam.x / cam.wz) * sx, vy = my + (cam.y / cam.wz) * sy, vw = (VIEW_W / cam.wz) * sx, vh = (VIEW_H / cam.wz) * sy;
      ctx.strokeStyle = "rgba(255,248,220,0.55)"; ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(vx) + 0.5, Math.round(vy) + 0.5, Math.round(vw), Math.round(vh));
    }
    stations.forEach((s) => {
      if (s.measure) return;
      if (s.id === "drying_stack") {                                 // a little stack of boards, flashing when today's check is due
        const due = ACM.Daily && ACM.Daily.stackDue && ACM.Daily.stackDue(), on = !due || Math.floor(Date.now() / 400) % 2 === 0;
        const bx = Math.round(mx + s.sx * sx - 3), by = Math.round(my + s.sy * sy - 4);
        ctx.fillStyle = "#1e140c"; ctx.fillRect(bx - 1, by - 1, 8, 6);
        ctx.fillStyle = on ? (due ? "#ffb347" : "#d9a35f") : "#7a5232"; ctx.fillRect(bx, by, 6, 1); ctx.fillRect(bx, by + 2, 6, 1);
        ctx.fillStyle = "#8a5a30"; ctx.fillRect(bx, by + 1, 6, 1); ctx.fillRect(bx, by + 3, 6, 1);
        return;
      }
      ctx.fillStyle = s.id === "legacy_house" ? "#e85d3a" : "#fff3b8";
      ctx.fillRect(Math.round(mx + s.sx * sx - 1), Math.round(my + s.sy * sy - 1), 3, 3);
    });
    goals.forEach((g) => {
      const on = Math.floor(Date.now() / 350) % 2 === 0, gx = mx + g.x * sx, gy = my + g.y * sy;
      ctx.strokeStyle = on ? "#ffd84a" : "rgba(255,216,74,0.35)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(gx, gy, on ? 6 : 4, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = on ? "#ffd84a" : "#c9962a"; ctx.fillRect(Math.round(gx - 2), Math.round(gy - 2), 4, 4);
    });
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(Math.round(mx + player.x * sx - 2), Math.round(my + player.y * sy - 2), 4, 4);
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 1;
    ctx.strokeRect(Math.round(mx + player.x * sx - 2) + 0.5, Math.round(my + player.y * sy - 2) + 0.5, 4, 4);

    drawClockAndEnergy(ctx, state, VIEW_W, VIEW_H);

    if (plantInfo) {
      ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      const label = plantInfo;
      const tw = Math.ceil(ctx.measureText(label).width) + 16;
      ctx.fillStyle = "rgba(24, 15, 9, 0.85)";
      ctx.fillRect(10, 70, tw, 24);
      ctx.strokeStyle = "#6fc46a";
      ctx.strokeRect(10.5, 70.5, tw - 1, 23);
      ctx.fillStyle = "#c9f2c4";
      ctx.fillText(label, 18, 82);
    }
  }


  /* ------------------------------------------------------------------ time of day */
  const SKY = [
    [360, 255, 150, 100, 0.30],
    [420, 255, 200, 150, 0.12],
    [480, 255, 232, 200, 0],
    [1020, 255, 232, 200, 0],
    [1110, 255, 140, 70, 0.30],
    [1200, 76, 52, 112, 0.50],
    [1290, 14, 20, 60, 0.66],
    [1440, 10, 14, 44, 0.72]
  ];

  function skyAt(min, weather) {
    const m = Math.max(360, Math.min(1440, min == null ? 600 : min));
    let r = SKY[0], g = SKY[0], i = 0;
    for (i = 0; i < SKY.length - 1; i++) if (m <= SKY[i + 1][0]) break;
    const A = SKY[Math.min(i, SKY.length - 2)], B = SKY[Math.min(i + 1, SKY.length - 1)];
    const t = B[0] === A[0] ? 0 : (m - A[0]) / (B[0] - A[0]);
    const lerp = (x, y) => x + (y - x) * t;
    let a = lerp(A[4], B[4]);
    if (weather === "Rain") a = Math.min(0.8, a + 0.1);
    return { r: Math.round(lerp(A[1], B[1])), g: Math.round(lerp(A[2], B[2])), b: Math.round(lerp(A[3], B[3])), a };
  }

  let lightCanvas = null;
  // lights: [{x,y,r,k,warm}] in world px. panes: [{x,y,w,h}] window glass that glows after dusk.
  function drawLighting(ctx, state, camX, camY, vw, vh, lights, panes, gfx) {
    const sky = skyAt(state.timeMin, state.weather);
    if (sky.a < 0.015) return sky;
    if (gfx === "off") {
      // No Effects: a flat tint for the hour (a little lighter, as there are no light pools to see by) and lit windows
      ctx.fillStyle = "rgba(" + sky.r + "," + sky.g + "," + sky.b + "," + Math.min(0.58, sky.a * 0.85).toFixed(3) + ")";
      ctx.fillRect(0, 0, vw, vh);
      const dark = Math.max(0, Math.min(1, (sky.a - 0.12) / 0.5));
      if (dark > 0.05) panes.forEach((p) => {
        const x = p.x - camX, y = p.y - camY;
        if (x < -40 || y < -40 || x > vw + 40 || y > vh + 40) return;
        ctx.fillStyle = "rgba(255,214,130," + Math.min(0.95, dark * 1.5).toFixed(2) + ")"; ctx.fillRect(x, y, p.w, p.h);
      });
      return sky;
    }
    // (re)made whenever the view changes size: the view widens with the window, and a layer kept at the old
    // size left a hard edge where the dusk/dawn/rain tint stopped
    const lw = Math.ceil(vw), lh = Math.ceil(vh);
    if (!lightCanvas || lightCanvas.width !== lw || lightCanvas.height !== lh) lightCanvas = mk(lw, lh);
    const o = lightCanvas.getContext("2d");
    o.globalCompositeOperation = "source-over";
    o.clearRect(0, 0, vw, vh);
    o.fillStyle = "rgba(" + sky.r + "," + sky.g + "," + sky.b + "," + sky.a.toFixed(3) + ")";
    o.fillRect(0, 0, vw, vh);
    const dark = Math.max(0, Math.min(1, (sky.a - 0.12) / 0.5));
    o.globalCompositeOperation = "destination-out";
    lights.forEach((l) => {
      const x = l.x - camX, y = l.y - camY;
      if (x < -l.r || y < -l.r || x > vw + l.r || y > vh + l.r) return;
      const gr = o.createRadialGradient(x, y, 2, x, y, l.r);
      const s = Math.min(1, dark * 1.6 * (l.k == null ? 1 : l.k));
      gr.addColorStop(0, "rgba(0,0,0," + s.toFixed(2) + ")");
      gr.addColorStop(0.55, "rgba(0,0,0," + (s * 0.55).toFixed(2) + ")");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      o.fillStyle = gr;
      o.fillRect(x - l.r, y - l.r, l.r * 2, l.r * 2);
    });
    o.globalCompositeOperation = "source-over";
    // the light layer is kept at view size (cheap) and smoothed as it's scaled up, so the pools stay soft
    // instead of turning into blocky steps on a big or high-DPI screen
    { const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = true; ctx.drawImage(lightCanvas, 0, 0); ctx.imageSmoothingEnabled = sm; }

    // warm glow where light sources are (Full only: a second gradient per light), and lit windows
    if (dark > 0.05) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      if (gfx !== "lite") lights.forEach((l) => {
        if (!l.warm) return;
        const x = l.x - camX, y = l.y - camY;
        if (x < -l.r || y < -l.r || x > vw + l.r || y > vh + l.r) return;
        const gr = ctx.createRadialGradient(x, y, 2, x, y, l.r * 0.9);
        gr.addColorStop(0, "rgba(255,170,70," + (0.26 * dark * (l.k == null ? 1 : l.k)).toFixed(3) + ")");
        gr.addColorStop(1, "rgba(255,170,70,0)");
        ctx.fillStyle = gr;
        ctx.fillRect(x - l.r, y - l.r, l.r * 2, l.r * 2);
      });
      ctx.restore();
      panes.forEach((p) => {
        const x = p.x - camX, y = p.y - camY;
        if (x < -40 || y < -40 || x > vw + 40 || y > vh + 40) return;
        ctx.fillStyle = "rgba(255,214,130," + Math.min(0.95, dark * 1.5).toFixed(2) + ")";
        ctx.fillRect(x, y, p.w, p.h);
        ctx.fillStyle = "rgba(255,244,205," + Math.min(0.9, dark * 1.3).toFixed(2) + ")";
        ctx.fillRect(x + 2, y + 2, Math.max(2, p.w - 4), 3);
      });
    }
    return sky;
  }

  function fmtTime(min) {
    const m = Math.floor(min == null ? 360 : min);
    const h24 = Math.floor(m / 60) % 24;
    const mm = Math.floor((m % 60) / 10) * 10;
    const h = h24 % 12 === 0 ? 12 : h24 % 12;
    return h + ":" + (mm === 0 ? "00" : mm);
  }

  function drawWeatherIcon(ctx, cx, cy, weather, night) {
    const R = (col, x, y, w, h) => { ctx.fillStyle = col; ctx.fillRect(Math.round(cx + x), Math.round(cy + y), w, h); };
    const sun = (dx, dy, r) => {
      ctx.fillStyle = "#ffd54a"; ctx.beginPath(); ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; R("#ffd54a", dx + Math.cos(a) * (r + 3) - 1, dy + Math.sin(a) * (r + 3) - 1, 2, 2); }
    };
    const moon = (dx, dy, r) => {
      ctx.fillStyle = "#dfe6ff"; ctx.beginPath(); ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(24,15,9,1)"; ctx.beginPath(); ctx.arc(cx + dx + 4, cy + dy - 2, r - 1, 0, Math.PI * 2); ctx.fill();
    };
    const cloud = (dx, dy, col, shade) => {
      R(col, dx - 9, dy - 2, 18, 6); R(col, dx - 6, dy - 5, 7, 4); R(col, dx, dy - 7, 7, 6); R(col, dx - 10, dy, 20, 4);
      R(shade, dx - 10, dy + 3, 20, 1);
    };
    if (weather === "Rain") {
      cloud(0, -3, "#9aa6b4", "#6e7886");
      for (let i = 0; i < 4; i++) R("#7cc4e8", -7 + i * 5, 4 + (i % 2) * 2, 1, 3);
    } else if (weather === "Snow") {
      cloud(0, -3, "#e6ecf2", "#aab6c2");
      for (let i = 0; i < 4; i++) { const x = -7 + i * 5, y = 5 + (i % 2) * 2; R("#ffffff", x, y, 1, 1); R("#ffffff", x - 1, y + 1, 3, 1); R("#ffffff", x, y + 2, 1, 1); }
    } else if (weather === "Breezy") {
      if (night) moon(-3, -3, 6); else sun(-3, -3, 5);
      cloud(3, 2, "#e6ecf2", "#aab6c2");
      R("#cfd8e2", -12, 7, 7, 1); R("#cfd8e2", -10, 9, 9, 1);
    } else if (night) {
      moon(0, 0, 8); R("#fff3d0", -10, -8, 1, 1); R("#fff3d0", 8, 6, 1, 1);
    } else sun(0, 0, 6);
  }

  function drawClockAndEnergy(ctx, state, VIEW_W, VIEW_H) {
    // clock panel (top-left)
    const px = 10, py = 10, pw = 150, ph = 52;
    ctx.fillStyle = "rgba(24, 15, 9, 0.88)";
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = "#d49b35";
    ctx.lineWidth = 2;
    ctx.strokeRect(px, py, pw, ph);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
    ctx.fillStyle = "#f0be59";
    ctx.fillText((state.season || "Spring") + " " + (state.dayCount || 1) + "  •  " + (state.weather || "Sunny"), px + 10, py + 15);
    ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
    ctx.fillStyle = "#fff3d0";
    const ap = ((state.timeMin || 360) / 60) % 24 >= 12 ? "PM" : "AM";
    ctx.fillText(fmtTime(state.timeMin) + " " + ap, px + 10, py + 37);
    // the weather icon: what the sky is actually doing (sun or moon, sun behind a cloud, rain, snow)
    const hr = ((state.timeMin || 360) / 60) % 24;
    drawWeatherIcon(ctx, px + pw - 20, py + 35, state.weather || "Sunny", hr >= 20.5 || hr < 5.5);

    // energy bar (bottom-right)
    const bw = 22, bh = 104, bx = VIEW_W - bw - 14, by = VIEW_H - bh - 26;
    const max = state.maxEnergy || 100;
    const ratio = Math.max(0, Math.min(1, (state.energy == null ? max : state.energy) / max));
    ctx.fillStyle = "rgba(24, 15, 9, 0.88)";
    ctx.fillRect(bx - 4, by - 4, bw + 8, bh + 8);
    ctx.strokeStyle = "#d49b35";
    ctx.lineWidth = 2;
    ctx.strokeRect(bx - 4, by - 4, bw + 8, bh + 8);
    ctx.fillStyle = "#3b2a1e";
    ctx.fillRect(bx, by, bw, bh);
    const col = ratio > 0.5 ? "#6fcf5a" : ratio > 0.2 ? "#f0be59" : "#e0553d";
    const fh = Math.round(bh * ratio);
    ctx.fillStyle = col;
    ctx.fillRect(bx, by + bh - fh, bw, fh);
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.fillRect(bx + 3, by + bh - fh, 4, fh);
    ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff3d0";
    ctx.fillText("E", bx + bw / 2, by - 14);
    ctx.font = 'bold 10px "Trebuchet MS", sans-serif';
    ctx.fillText(Math.round(ratio * max), bx + bw / 2, by + bh + 15);
  }

  /* friendly ghost (Nell): a little grandmotherly spirit in a pixel sheet: silver hair in a bun, a shawl knotted at
     the chest, rosy cheeks and a smile. The body is a cached sprite (left half drawn, mirrored, then shaded on the
     right); the wavy hem and the waving hand are drawn live each frame, with a soft blue glow behind. */
  const GHOST_HALF = [
    "........oooo", ".......obbbb", ".......obbbb", "......oowwww", ".....owwwwww", "....owwwwwww",
    "...owwwwwwww", "...owwweewww", "...owwweewww", "...owwcwwwww", "...owwwwwwwm", "..ohhhhhhhhh",
    "..owhhhhhhhh", "..owwwhhhhhh", "..owwwwwhhhh", "..owwwwwwwhH", "..owwwwwwwwH", "..owwwwwwwww",
    "..owwwwwwwww", ".owwwwwwwwww", ".owwwwwwwwww", ".owwwwwwwwww", "owwwwwwwwwww", "owwwwwwwwwww"
  ];
  const GHOST_COL = { o: "#7f93b8", w: "#f2f8ff", s: "#cad9ef", b: "#d6dbe6", e: "#2f3a55", c: "#f4a7b9", m: "#b86e82", h: "#a8749c", H: "#7f527a" };
  let ghostSprite = null;
  function ghostBody() {
    if (ghostSprite) return ghostSprite;
    const g = GHOST_HALF.map((r) => (r + r.split("").reverse().join("")).split(""));
    const out = (y, x) => !g[y] || g[y][x] == null || g[y][x] === "." || g[y][x] === "o";
    for (let y = 0; y < g.length; y++) for (let x = 12; x < 24; x++) if (g[y][x] === "w" && (out(y, x + 1) || out(y, x + 2))) g[y][x] = "s";
    const cv = document.createElement("canvas"); cv.width = 24; cv.height = g.length;
    const c = cv.getContext("2d");
    g.forEach((row, y) => row.forEach((ch, x) => { if (GHOST_COL[ch]) { c.fillStyle = GHOST_COL[ch]; c.fillRect(x, y, 1, 1); } }));
    c.fillStyle = "#ffffff"; c.fillRect(7, 7, 1, 1); c.fillRect(15, 7, 1, 1);           // a glint in each eye
    return (ghostSprite = cv);
  }
  function drawGhost(ctx, x, y, tick, fade) {
    const bob = Math.sin(tick / 22) * 2.5, al = Math.min(1, (0.72 + Math.sin(tick / 37) * 0.1) * (fade == null ? 1 : fade));
    if (al < 0.01) return;
    const body = ghostBody(), X = Math.round(x) - 12, Y = Math.round(y + bob) - body.height - 8;
    ctx.save();
    // soft glow
    ctx.globalAlpha = al * 0.55;
    const gl = ctx.createRadialGradient(X + 12, Y + 16, 2, X + 12, Y + 16, 26);
    gl.addColorStop(0, "rgba(190,225,255,0.55)"); gl.addColorStop(1, "rgba(190,225,255,0)");
    ctx.fillStyle = gl; ctx.fillRect(X - 16, Y - 12, 56, 56);
    ctx.globalAlpha = al;
    ctx.drawImage(body, X, Y);
    // wavy hem: scallops drift sideways as she floats
    const hy = Y + body.height, ph = tick / 9;
    for (let i = 0; i < 24; i++) {
      const d = 2 + Math.round(Math.sin(i * 0.9 + ph) * 2 + 1.2);
      ctx.fillStyle = i >= 16 ? GHOST_COL.s : GHOST_COL.w; ctx.fillRect(X + i, hy, 1, d);
      ctx.fillStyle = GHOST_COL.o; ctx.fillRect(X + i, hy + d, 1, 1);
    }
    // little hands: the left one rests, the right one waves now and then
    const wave = (tick % 300) < 90 ? Math.round(Math.abs(Math.sin(tick / 6)) * 3) : 0;
    ctx.fillStyle = GHOST_COL.o; ctx.fillRect(X - 1, Y + 17, 4, 4); ctx.fillRect(X + 21, Y + 15 - wave, 4, 4);
    ctx.fillStyle = GHOST_COL.w; ctx.fillRect(X, Y + 18, 3, 2); ctx.fillStyle = GHOST_COL.s; ctx.fillRect(X + 21, Y + 16 - wave, 3, 2);
    // drifting motes
    ctx.globalAlpha = al * 0.7; ctx.fillStyle = "#ffffff";
    ctx.fillRect(X + 2, Y - 4 + Math.round(Math.sin(tick / 15) * 2), 1, 1); ctx.fillRect(X + 21, Y - 9 + Math.round(Math.sin(tick / 12) * 2), 1, 1); ctx.fillRect(X + 26, Y + 4 + Math.round(Math.sin(tick / 18) * 2), 1, 1);
    ctx.restore();
  }

  /* Nell's portrait for the chapter screens: the same ghost, drawn bigger on a dusky little frame, as a data URL */
  let ghostThumb = null;
  function ghostThumbnail() {
    if (ghostThumb) return ghostThumb;
    const cv = document.createElement("canvas"); cv.width = 48; cv.height = 56;
    const c = cv.getContext("2d");
    const g = c.createLinearGradient(0, 0, 0, 56); g.addColorStop(0, "#2c3556"); g.addColorStop(1, "#5a4a6a");
    c.fillStyle = g; c.fillRect(0, 0, 48, 56);
    c.fillStyle = "rgba(255,255,255,0.7)"; [[6, 8], [38, 6], [42, 20], [8, 30]].forEach(([x, y]) => c.fillRect(x, y, 1, 1));
    c.fillStyle = "rgba(180,220,255,0.25)"; c.beginPath(); c.arc(24, 30, 20, 0, Math.PI * 2); c.fill();
    c.save(); c.scale(1.4, 1.4); drawGhost(c, 17, 40, 0, 1.4); c.restore();
    ghostThumb = cv.toDataURL();
    return ghostThumb;
  }

  /* a snowman someone built: three packed snowballs, coal eyes and buttons, a carrot nose, stick arms,
     and a scarf (and on one, an old hat). (x, y) is where it stands. */
  function drawSnowman(ctx, x, y, v) {
    const X = Math.round(x), Y = Math.round(y);
    const R = (col, a, b, w, h) => { ctx.fillStyle = col; ctx.fillRect(X + a, Y + b, w, h); };
    const ball = (cy, r) => {
      ctx.fillStyle = "#c9d6e2"; ctx.beginPath(); ctx.arc(X, Y + cy, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f7fafc"; ctx.beginPath(); ctx.arc(X - 1, Y + cy - 1, r - 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.fillRect(X - Math.round(r * 0.5), Y + cy - Math.round(r * 0.6), 3, 2);
    };
    R("rgba(90,110,140,0.25)", -11, -2, 22, 4);                                              // shadow on the snow
    ball(-9, 10); ball(-24, 7.5); ball(-36, 6);
    // stick arms
    ctx.strokeStyle = "#5a3a1e"; ctx.lineWidth = 1.5; ctx.beginPath();
    ctx.moveTo(X - 6, Y - 25); ctx.lineTo(X - 16, Y - 31 - (v % 2) * 3); ctx.moveTo(X - 13, Y - 29 - (v % 2) * 2); ctx.lineTo(X - 15, Y - 34);
    ctx.moveTo(X + 6, Y - 25); ctx.lineTo(X + 16, Y - 30 + (v % 2) * 2); ctx.stroke();
    [-27, -23, -19].forEach((b) => R("#2a2a30", -1, b, 2, 2));                              // coal buttons
    R("#2a2a30", -3, -39, 2, 2); R("#2a2a30", 2, -39, 2, 2);                                 // eyes
    R("#e8782a", 0, -36, 5, 2); R("#c85a1a", 4, -36, 2, 1);                                  // carrot nose
    [-4, -2, 0, 2].forEach((k, i) => R("#2a2a30", k, -33 + (i === 0 || i === 3 ? 0 : 1), 1, 1));   // a coal smile
    const SC = ["#c0392b", "#2f6f9f", "#3f8a4a"][v % 3];
    R(SC, -6, -31, 12, 3); R(SC, 3, -29, 3, 7); R("#f4f1ea", 3, -24, 3, 1);                   // scarf
    if (v === 1) { R("#2a2a30", -6, -43, 12, 2); R("#2a2a30", -4, -51, 8, 8); R("#8a2a2a", -4, -45, 8, 1); }   // an old top hat
    else { R("#2f6f9f", -5, -45, 10, 4); R("#f4f1ea", -5, -42, 10, 1); R("#ffffff", -1, -48, 3, 3); }          // a toque
  }

  /* Summer evenings in the square: strings of patio lights looped between four poles, paper lanterns on the
     crossing strings and pennant bunting along the sides. x0..x1, y0..y1 are the corners (world px). */
  function drawFestoon(ctx, tick, x0, y0, x1, y1, alpha, glowOnly) {
    ctx.save(); ctx.globalAlpha = alpha;
    if (glowOnly) ctx.globalCompositeOperation = "lighter";                // second pass after nightfall: only the lights, added on
    const POLE = 64, poles = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    const top = (p) => [p[0], p[1] - POLE];
    if (!glowOnly) poles.forEach(([x, y]) => { ctx.fillStyle = "#5a3a22"; ctx.fillRect(x - 2, y - POLE, 4, POLE); ctx.fillStyle = "#7a5232"; ctx.fillRect(x - 2, y - POLE, 1, POLE); ctx.fillStyle = "#3a2414"; ctx.fillRect(x - 4, y - 2, 8, 3); });
    const sagPt = (a, b, k, sag) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + Math.sin(k * Math.PI) * sag];
    const BULB = ["#ffd36a", "#ffb84d", "#fff0b0", "#ffcf7a"];
    const strand = (a, b, sag, bulbs, lanterns, bunting) => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (!glowOnly) {
        ctx.strokeStyle = "rgba(40,30,24,0.8)"; ctx.lineWidth = 1; ctx.beginPath();
        for (let k = 0; k <= 1.0001; k += 0.05) { const p = sagPt(a, b, k, sag); k === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); }
        ctx.stroke();
      }
      if (bunting && !glowOnly) {
        const n = Math.floor(len / 14), FL = ["#c0392b", "#f2c14e", "#2f8a8a", "#ffffff", "#3f6fb0"];
        for (let i = 1; i < n; i++) { const p = sagPt(a, b, i / n, sag), sw = Math.sin(tick / 30 + i) * 1.2; ctx.fillStyle = FL[i % FL.length]; ctx.beginPath(); ctx.moveTo(p[0] - 4, p[1]); ctx.lineTo(p[0] + 4, p[1]); ctx.lineTo(p[0] + sw, p[1] + 8); ctx.closePath(); ctx.fill(); }
      }
      if (bulbs) {
        const n = Math.floor(len / 11);
        for (let i = 1; i < n; i++) {
          const p = sagPt(a, b, i / n, sag), tw = 0.75 + 0.25 * Math.sin(tick / 20 + i * 1.7);
          ctx.fillStyle = `rgba(255,220,140,${(0.28 * tw).toFixed(2)})`; ctx.fillRect(Math.round(p[0]) - 3, Math.round(p[1]) - 1, 7, 7);
          ctx.fillStyle = BULB[i % BULB.length]; ctx.fillRect(Math.round(p[0]) - 1, Math.round(p[1]) + 1, 3, 3);
          ctx.fillStyle = "#fffbe6"; ctx.fillRect(Math.round(p[0]), Math.round(p[1]) + 1, 1, 1);
        }
      }
      if (lanterns) {
        const LC = [["#e0503a", "#ff8a6a"], ["#f2a93b", "#ffd27a"], ["#2f9a8a", "#7ad8c8"], ["#c84a8a", "#f08ac0"]];
        for (let i = 1; i <= lanterns; i++) {
          const p = sagPt(a, b, i / (lanterns + 1), sag), sw = Math.round(Math.sin(tick / 40 + i * 2) * 1.5), [d, l] = LC[i % LC.length];
          const lx = Math.round(p[0]) + sw, ly = Math.round(p[1]) + 4;
          if (glowOnly) { ctx.fillStyle = "rgba(255,190,110,0.30)"; ctx.beginPath(); ctx.arc(lx, ly + 6, 12, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = l; ctx.globalAlpha = alpha * 0.8; ctx.beginPath(); ctx.ellipse(lx, ly + 6, 5, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = alpha; continue; }
          ctx.fillStyle = "rgba(40,30,24,0.8)"; ctx.fillRect(lx, Math.round(p[1]), 1, 4);
          ctx.fillStyle = `rgba(255,200,120,0.22)`; ctx.beginPath(); ctx.arc(lx, ly + 6, 11, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = d; ctx.beginPath(); ctx.ellipse(lx, ly + 6, 6, 7, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = l; ctx.beginPath(); ctx.ellipse(lx - 1, ly + 5, 3, 5, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "rgba(0,0,0,0.18)"; for (let r = -3; r <= 3; r += 3) ctx.fillRect(lx - 6, ly + 6 + r, 12, 1);   // paper ribs
          ctx.fillStyle = "#2a2018"; ctx.fillRect(lx - 3, ly - 1, 6, 1); ctx.fillRect(lx - 3, ly + 13, 6, 1);
        }
      }
    };
    const [a, b2, c, d] = poles.map(top);
    strand(a, b2, 14, true, 0, true); strand(d, c, 14, true, 0, true);      // front and back: lights and bunting
    strand(a, d, 12, true, 0, false); strand(b2, c, 12, true, 0, false);     // the sides
    strand(a, c, 22, true, 3, false); strand(b2, d, 22, true, 3, false);    // crossing over the middle, with lanterns
    ctx.restore();
  }

  /* a small speech puff beside a neighbour's head while they chat with friends (three dots, growing) */
  function drawChatPuff(ctx, x, y, tick, dir) {
    const n = 1 + Math.floor(tick / 18) % 3;
    for (let i = 0; i < n; i++) {
      const px = Math.round(x + dir * i * 5), py = Math.round(y - i * 3);
      ctx.fillStyle = "rgba(60,40,24,0.55)"; ctx.fillRect(px - 2, py - 1, 5, 4);
      ctx.fillStyle = "#fffbe8"; ctx.fillRect(px - 1, py, 3, 2);
    }
  }
  function drawNpcBubble(ctx, x, y, tick, kind) {
    const bob = Math.sin(tick / 14) * 2;
    ctx.fillStyle = "#fffbe8";
    ctx.fillRect(x - 9, y - 12 + bob, 18, 14);
    ctx.fillRect(x - 2, y + 2 + bob, 5, 4);
    ctx.strokeStyle = "#6b4a2c";
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 8.5, y - 11.5 + bob, 17, 13);
    ctx.fillStyle = kind === "job" ? "#d9892b" : "#6b4a2c";
    if (kind === "job") { ctx.fillRect(x - 1, y - 9 + bob, 3, 6); ctx.fillRect(x - 1, y - 1 + bob, 3, 2); }
    else { ctx.fillRect(x - 5, y - 6 + bob, 3, 3); ctx.fillRect(x - 1, y - 6 + bob, 3, 3); ctx.fillRect(x + 3, y - 6 + bob, 3, 3); }
  }

  /* the ground changed under a cached picture (the family house's scorched yard grows back): repaint it */
  function forgetGround() {
    Object.keys(groundCache).forEach((k) => { groundCache[k].cv.width = 0; delete groundCache[k]; });
    Object.keys(miniCache).forEach((k) => delete miniCache[k]);
  }

  return {
    forgetGround,
    PAL,
    skyAt,
    drawLighting,
    drawGoalArrow,
    fmtTime,
    drawNpcBubble,
    drawChatPuff,
    drawGhost,
    drawSnowman,
    drawFestoon,
    ghostThumbnail,
    drawClockAndEnergy,
    SPECIES,
    getGround,
    propSprite,
    scenerySprite,
    ensureGround,
    warmGround,
    getWorkshop,
    getTree,
    drawProp,
    drawScenery,
    drawForage,
    drawWaterShimmer,
    drawSmoke,
    drawRabbit,
    drawStationMarker,
    drawTileCursor,
    drawReadyMark,
    drawOverlay
  };
})();
