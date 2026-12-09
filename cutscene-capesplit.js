window.ACM = window.ACM || {};

/**
 * ACM.CapeSplit: the voyage cutscene. About a minute long, no captions, its own music.
 *   1. rowing down the river from the village at golden afternoon
 *   2. the river opening into the bay, mist on the water, gulls
 *   3. the Cape Split reveal: the wedge sea stack, the trailing stacks, the cliff, the tide rip
 *   4. sunset: banded magenta and gold sky, the boat rowing into the sun
 *   5. fade to black
 * Everything is drawn in code on a 384x216 pixel canvas (scenes are laid out in 256x144 design units, K = 1.5)
 * and scaled up with crisp pixels. Rocks, clouds and the
 * boat are pre-built as runs of tone indices, so the time-of-day palette can change every frame cheaply.
 *
 * play({ appearance, onEnd }) starts it; Esc skips. renderFrame(ctx, t) draws one frame (used for tests).
 */
ACM.CapeSplit = (function () {
  const W = 256, H = 144, LENGTH = 62;          // design units: every position in the shots below
  const MUSIC_GAIN = 2.2;                         // the soundtrack peaks around -3.5 dB
  const K = 1.5, PW = Math.round(W * K), PH = Math.round(H * K);   // the real pixel grid
  const px = (v) => Math.round(v * K);
  // a rectangle given in design units, snapped to whole pixels so nothing blurs
  const R = (c, x, y, w, h) => { const x0 = px(x), y0 = px(y); c.fillRect(x0, y0, Math.max(1, px(x + w) - x0), Math.max(1, px(y + h) - y0)); };
  const hs = (x, y, s) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
  const vnoise = (x, y, sc, seed) => {
    const fx = x / sc, fy = y / sc, x0 = Math.floor(fx), y0 = Math.floor(fy), u = fx - x0, v = fy - y0, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
    const a = hs(x0, y0, seed), b = hs(x0 + 1, y0, seed), c2 = hs(x0, y0 + 1, seed), d = hs(x0 + 1, y0 + 1, seed);
    return a + (b - a) * su + (c2 - a) * sv + (a - b - c2 + d) * su * sv;
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, t) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const lerpC = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const css = (c, a) => a == null ? "rgb(" + (c[0] | 0) + "," + (c[1] | 0) + "," + (c[2] | 0) + ")" : "rgba(" + (c[0] | 0) + "," + (c[1] | 0) + "," + (c[2] | 0) + "," + a + ")";

  /* ------------------------------------------------------------------ palettes through the evening
     tod 0 = bright afternoon (the reference image), 0.45 = golden hour, 0.78 = sunset (the hero image), 1 = dusk */
  const KEYS = [
    [0, { skyT: "#1d66bd", skyM: "#3a98df", skyH: "#a6d6f2", sun: "#fff6d0", cloudL: "#f6fafd", cloudM: "#d6e8f6", cloudD: "#a8c6e2",
      wD: "#0c4a92", wM: "#1b70c0", wL: "#58b2e8", fleck: "#dff4ff", shore: "#6c93bc", shoreD: "#4f7aa6",
      r4: "#f2b06a", r3: "#d98a4c", r2: "#a95a36", r1: "#6a3426", r0: "#3a1c1c", grass: "#78b04e", grassD: "#4f8a3a", tree: "#2e6a4a", treeD: "#1f4f38", reed: "#6a9a3e", reedD: "#4a7a2c", rim: "#f2b06a" }],
    [0.45, { skyT: "#3a64ad", skyM: "#d89a68", skyH: "#ffd690", sun: "#fff2b8", cloudL: "#fff2c6", cloudM: "#f2c08a", cloudD: "#c27c6a",
      wD: "#1a4676", wM: "#346b98", wL: "#efc274", fleck: "#fff2b8", shore: "#8f7690", shoreD: "#6e5a7a",
      r4: "#ffb062", r3: "#e08446", r2: "#a8503a", r1: "#62302e", r0: "#341a22", grass: "#9aaa4a", grassD: "#6a8238", tree: "#3a5a3a", treeD: "#2a3e30", reed: "#8a9a3e", reedD: "#5e6e2e", rim: "#ffd27a" }],
    [0.78, { skyT: "#3a2878", skyM: "#c8507e", skyH: "#ffb262", sun: "#fff0a0", cloudL: "#ffd862", cloudM: "#e6648e", cloudD: "#8c3c7c",
      wD: "#22184c", wM: "#4a2c7a", wL: "#e874a2", fleck: "#ffe48a", shore: "#6a3e8e", shoreD: "#4c2c72",
      r4: "#e8806a", r3: "#9a4a7a", r2: "#6a3a7a", r1: "#3e2660", r0: "#22163e", grass: "#7a5a6a", grassD: "#4e3a5a", tree: "#3a2a5a", treeD: "#261c44", reed: "#5a3a5a", reedD: "#3a2648", rim: "#ffc46a" }],
    [1, { skyT: "#120c30", skyM: "#3a1e5c", skyH: "#c25a5c", sun: "#ffc890", cloudL: "#d07a7a", cloudM: "#7a3a6a", cloudD: "#4a2a5a",
      wD: "#0c0a24", wM: "#1c1440", wL: "#a04a6a", fleck: "#e2a07a", shore: "#2e1e4e", shoreD: "#1e143a",
      r4: "#7a4a6a", r3: "#4a2e5a", r2: "#30204a", r1: "#201638", r0: "#140e28", grass: "#3a2a4a", grassD: "#261c3a", tree: "#1e1638", treeD: "#140e2a", reed: "#2e2240", reedD: "#1e1632", rim: "#e89a7a" }]
  ];
  const KEYC = KEYS.map(([t, o]) => [t, Object.fromEntries(Object.entries(o).map(([k, v]) => [k, hex(v)]))]);
  function palette(tod) {
    let i = 0; while (i < KEYC.length - 2 && tod > KEYC[i + 1][0]) i++;
    const [ta, A] = KEYC[i], [tb, B] = KEYC[i + 1], k = clamp((tod - ta) / (tb - ta), 0, 1);
    const o = {}; for (const key in A) o[key] = lerpC(A[key], B[key], k);
    return o;
  }

  /* ------------------------------------------------------------------ pixel shapes as runs per tone */
  function shape(w, h, toneAt) {
    const runs = [];
    for (let y = 0; y < h; y++) {
      let x = 0;
      while (x < w) {
        const t = toneAt(x, y);
        if (t < 0) { x++; continue; }
        let e = x + 1; while (e < w && toneAt(e, y) === t) e++;
        (runs[t] = runs[t] || []).push(x, y, e - x);
        x = e;
      }
    }
    return { w, h, runs };
  }
  function drawShape(c, s, ox, oy, cols, opt) {
    opt = opt || {};
    ox = px(ox); oy = px(oy);
    const base = opt.reflect ? px(opt.base) : 0;
    for (let t = 0; t < s.runs.length; t++) {
      const r = s.runs[t]; if (!r || !cols[t]) continue;
      c.fillStyle = css(cols[t], opt.alpha);
      for (let i = 0; i < r.length; i += 3) {
        let y = r[i + 1];
        if (opt.reflect) {
          const ry = Math.round(base + (base - (oy + y)) * opt.squash);
          if (ry < base || ry > PH) continue;
          const wob = Math.round(Math.sin(opt.time * 2.2 + ry * 0.6) * 1.6);
          c.fillRect(Math.round(ox + r[i] + wob), ry, r[i + 2], 1);
        } else c.fillRect(Math.round(ox + r[i]), Math.round(oy + y), r[i + 2], 1);
      }
    }
  }

  /* the main Cape Split stack: a wedge with a gentle back slope and a sheer face, layered rock, green cap.
     tones: 0 darkest .. 4 lit, 5 grass, 6 grass shade, 7 sun-side rim */
  function makeStack(w, h, peakAt, seed) {
    const tops = [];
    for (let x = 0; x < w; x++) {
      const u = x / (w - 1);
      const y = u < peakAt ? Math.pow(u / peakAt, 0.85) : Math.max(0, 1 - Math.pow((u - peakAt) / (1 - peakAt), 0.55));
      tops.push(Math.round(h - 1 - y * (h - 3) + (vnoise(x, 0, 3 * K, seed) - 0.5) * 4));
    }
    return shape(w, h, (x, y) => {
      const ty = tops[x]; if (y < ty) return -1;
      const d = y - ty, slope = (tops[Math.min(w - 1, x + 1)] - tops[Math.max(0, x - 1)]) / 2;
      if (d < 2 + Math.round(vnoise(x, 1, 4 * K, seed) * 2) && slope > -2 && y < h * 0.7) return d === 0 ? 5 : 6;   // grassy cap
      const face = slope > 0.9;                                                                     // the sheer seaward face
      let l = (face ? 0.32 : 0.62) + (vnoise(x, y, 7 * K, seed + 1) - 0.5) * 0.45 + (vnoise(x, y, 2.5 * K, seed + 2) - 0.5) * 0.18;
      const strata = (y + x * 0.28 + vnoise(x, y, 9 * K, seed + 3) * 4 * K) % (6 * K);                             // tilted sandstone layers
      if (strata < 1.1) l -= 0.24; else if (strata < 2.3) l += 0.08;
      if (hs(Math.floor(x / 3), 0, seed + 4) > 0.86 && y > ty + 4 && y < ty + 8 + hs(x, 1, seed) * h * 0.6) l -= 0.3;   // vertical fissures
      if (y > h - 6) l -= 0.28;                                                                     // dark wet waterline
      if ((x === w - 1 || y < tops[x + 1]) && y < h - 3) return 7;                                  // sun-side rim
      return clamp(Math.floor(l * 5), 0, 4);
    });
  }
  function makePillar(w, h, seed) {
    const lean = (hs(1, 1, seed) - 0.5) * 0.25;
    return shape(w, h, (x, y) => {
      const cx = (w - 1) / 2 + lean * (h - y), half = (w / 2) * (0.75 + 0.25 * (y / h)) + (vnoise(0, y, 3 * K, seed) - 0.5) * 1.6;
      const u = (x - cx) / Math.max(1, half);
      if (Math.abs(u) > 1) return -1;
      const cap = Math.round((1 - Math.cos(u * 1.4)) * 3 + vnoise(x, 0, 2 * K, seed) * 4 * K);
      if (y < cap) return -1;
      if (y < cap + 1 && Math.abs(u) < 0.7) return 6;
      let l = 0.62 - u * 0.4 + (vnoise(x, y, 4 * K, seed + 1) - 0.5) * 0.4;
      if ((y + x * 0.3 + vnoise(x, y, 6 * K, seed) * 3 * K) % (5 * K) < 1.1) l -= 0.22;
      if (y > h - 3) l -= 0.28;
      if (u > 0.82 && y < h - 3) return 7;
      return clamp(Math.floor(l * 5), 0, 4);
    });
  }
  // the headland cliff: basalt columns with a grassy brow
  function makeCliff(w, h, seed) {
    const edge = []; for (let y = 0; y < h; y++) edge.push(Math.round(18 - y * 0.1 + Math.sin(y * 0.075) * 6 + (vnoise(0, y, 6 * K, seed) - 0.5) * 9));
    // basalt columns of uneven width
    const colAt = []; let cx = 0, ci = 0;
    while (cx < w + 10) { const cw = Math.round((5 + Math.floor(hs(ci, 0, seed) * 6)) * K); for (let k = 0; k < cw; k++) colAt[cx + k] = [ci, k, cw]; cx += cw; ci++; }
    return shape(w, h, (x, y) => {
      if (x < edge[y]) return -1;
      const brow = 7 + Math.round(vnoise(x, 0, 5 * K, seed) * 3 * K);
      if (y < brow) return y < brow - 2 ? 5 : 6;
      const [id, k, cw] = colAt[x] || [0, 1, 6];
      let l = 0.42 + (hs(id, Math.floor((y + hs(id, 9, seed) * 30) / 33), seed) - 0.5) * 0.35 + (vnoise(x, y, 5 * K, seed + 1) - 0.5) * 0.25;
      if (k === 0) l -= 0.25; else if (k === 1) l += 0.15;                                         // column joints catch light on one side
      if (x - edge[y] < 3) l += 0.3; else if (x - edge[y] < 7) l += 0.12;                          // the lit outer edge
      if (hs(id, Math.floor(y / 19), seed + 2) > 0.85 && (y % 19) === 0) l -= 0.25;                 // cross cracks
      if (vnoise(x, y, 4 * K, seed + 5) > 0.8) l += 0.2;                                               // orange lichen
      return clamp(Math.floor(l * 5), 0, 4);
    });
  }
  // banded clouds like the hero image: long lumpy streaks with a lit top edge (tones 0 dark, 1 mid, 2 lit)
  function makeCloud(w, h, seed) {
    return shape(w, h, (x, y) => {
      const u = x / w, env = Math.sin(u * Math.PI);
      const thick = (h * 0.5) * env * (0.7 + 0.3 * Math.sin(x * 0.21 + seed) + 0.25 * Math.sin(x * 0.53 + seed * 2));
      const cy = h * 0.55 + Math.sin(x * 0.07 + seed) * 2;
      const d = y - (cy - thick * 0.6);
      if (d < 0 || y > cy + thick * 0.4) return -1;
      if (d < 1.5) return 2;
      if (y > cy + thick * 0.4 - 2) return 0;
      return hs(x >> 2, y >> 1, seed) > 0.8 ? 2 : 1;
    });
  }
  function makePine(w, h) {
    return shape(w, h, (x, y) => {
      const half = (y / h) * (w / 2) + ((y % 4) < 2 ? 0 : -1);
      if (Math.abs(x - w / 2 + 0.5) > half || y < 1) return x === Math.round(w / 2) && y < 2 ? 1 : -1;
      return x < w / 2 ? 1 : 0;
    });
  }

  /* Two figures in dark hooded cloaks (the player and the friend who brought them here), so no single
     neighbour has to be drawn. Tones for both boat sprites:
     0 hull dark, 1 hull, 2 hull light / rail, 3 cloak, 4 cloak shade, 5 shadow inside the hood, 6 cloak edge light, 7 oar */
  function cloakSide(x, y, bx, by, s, face) {
    // seated body, a little wider at the hem
    const top = by - s(7);
    if (y >= top && y < by) {
      const grow = Math.round((y - top) * 0.2), x0 = bx - grow, x1 = bx + s(5) + grow;
      if (x >= x0 && x < x1) return x === x0 ? 6 : x >= x1 - Math.max(1, s(1)) ? 4 : 3;
    }
    // the hood, peaked at the back, with a dark opening on the side the figure faces
    const hcx = bx + s(2.5), hcy = by - s(8.3), rx = s(2.4) + 0.6, ry = s(2.4) + 0.6;
    const dx = (x - hcx) / rx, dy = (y - hcy) / ry;
    if (dx * dx + dy * dy <= 1) {
      if (dx * face > 0.25 && dy > -0.2 && dy < 0.7) return 5;
      return dx < -0.55 ? 6 : dx > 0.55 ? 4 : 3;
    }
    const peakX = Math.round(hcx - face * rx * 0.8), peakY = Math.round(hcy - ry);
    if (x === peakX && (y === peakY || y === peakY - 1)) return 4;
    return -1;
  }

  /* side view: rower amidships facing the stern, passenger at the stern facing forward. frame 0-3 = stroke */
  function makeBoat(frame, scale) {
    const L = Math.max(5, Math.round(26 * scale)), Hh = Math.max(3, Math.round(16 * scale)), pose = [0, 1, 2, 1][frame];
    return shape(L + 8, Hh + 4, (x, y) => {
      const s = (v) => Math.round(v * scale);
      const lx = x - 4, u = lx / L;
      const sheer = s(10) - Math.round((Math.pow(Math.abs(u - 0.5) * 2, 2)) * s(2)), keel = s(15);
      const inHull = lx >= 0 && lx < L && y >= sheer && y <= keel - Math.round(Math.pow(Math.abs(u - 0.55) * 2, 3) * s(4));
      if (inHull) return y === sheer ? 2 : y < sheer + Math.max(1, s(2)) ? 1 : 0;
      if (scale < 0.35) return (lx > L * 0.15 && lx < L * 0.7 && y >= sheer - Math.max(1, s(5)) && y < sheer) ? 4 : -1;
      const by = s(10);
      const pas = cloakSide(x, y, 4 + s(3), by, s, 1);                  // passenger at the stern
      if (pas >= 0) return pas;
      const bx = 4 + s(13) - pose * s(1);
      const row = cloakSide(x, y, bx, by, s, -1);                       // rower, leaning with the stroke
      if (row >= 0) return row;
      // the oar runs from the rower's hands down into the water behind
      const ox0 = bx + s(1), oy0 = by - s(4), ang = [0.55, 0.9, 1.25, 0.9][frame], len = s(14);
      for (let k = 0; k < len; k++) { const qx = Math.round(ox0 + Math.cos(ang) * k), qy = Math.round(oy0 + Math.sin(ang) * k * 0.7); if (qx === x && qy === y) return 7; }
      return -1;
    });
  }

  /* stern view: the boat heading away from us. Flat transom nearest the camera, gunwales narrowing to the bow,
     the passenger's hooded back in front, the rower beyond facing us, oars sweeping out to both sides. */
  function makeBoatStern(frame, scale) {
    const S = (v) => v * scale, w = Math.max(6, Math.round(S(24))), h = Math.max(5, Math.round(S(20))), cx = (w - 1) / 2;
    const yB = S(18), yT = S(13), hb = S(5), ht = S(7.2), bowY = S(5);
    const sweep = [-1, 0, 1, 0][frame], dip = [0, 1, 1, 0][frame];
    const onLine = (x, y, x0, y0, x1, y1) => { const t = clamp(((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2), 0, 1); return Math.hypot(x - (x0 + (x1 - x0) * t), y - (y0 + (y1 - y0) * t)) < Math.max(0.6, S(0.55)); };
    return shape(w, h, (x, y) => {
      const small = scale < 0.4;
      // passenger nearest the camera: the back of a hood and a cloaked back above the transom
      if (!small) {
        const px0 = cx - S(1.9), pcy = S(9.4), prx = S(2.7) + 0.4, pry = S(2.4) + 0.4, pdx = (x - px0) / prx, pdy = (y - pcy) / pry;
        if (pdx * pdx + pdy * pdy <= 1) return pdx < -0.5 ? 6 : pdx > 0.55 ? 4 : 3;
        if (Math.abs(x - px0) < 0.6 && y >= pcy - pry - S(1) && y < pcy - pry) return 4;         // hood point
        const bTop = S(11.3), bBot = S(14.5);
        if (y >= bTop && y < bBot) { const half = S(3) + (y - bTop) * 0.35; if (Math.abs(x - px0) <= half) return x - px0 < -half + 1 ? 6 : x - px0 > half - 1.2 ? 4 : 3; }
        // rower beyond and to one side, facing us: a hood with a shadowed face, shoulders
        const rx0 = cx + S(2.2), rcy = S(4.4), rrx = S(2.2) + 0.4, rry = S(2) + 0.4, rdx = (x - rx0) / rrx, rdy = (y - rcy) / rry;
        if (rdx * rdx + rdy * rdy <= 1) return (Math.abs(rdx) < 0.5 && rdy > -0.3) ? 5 : rdx < -0.45 ? 6 : rdx > 0.5 ? 4 : 3;
        if (y >= S(6) && y < S(9.4) && Math.abs(x - rx0) <= S(2.6) + (y - S(6)) * 0.3) return x < rx0 - S(2) ? 6 : x > rx0 + S(1.8) ? 4 : 3;
        // oars: from the rower's hands out over the gunwales to blades dipping in the water
        for (const side of [-1, 1]) {
          const hx = rx0 + side * S(2.2), hy = S(7.6), bx2 = cx + side * S(11 - sweep), by2 = S(10 + dip);
          if (onLine(x, y, hx, hy, bx2, by2)) return 7;
          if (Math.abs(x - bx2) <= S(0.9) && y >= by2 && y < by2 + S(1.6)) return 7;
        }
      } else {
        if (Math.abs(x - cx) <= S(3) && y >= S(5) && y < S(13)) return 4;                     // two dark shapes, far away
      }
      // transom: a flat board, wider at the top, with plank seams
      if (y >= yT && y <= yB) {
        const half = hb + (ht - hb) * (yB - y) / (yB - yT);
        if (Math.abs(x - cx) <= half) {
          if (y - yT < 1) return 2;
          if (Math.abs(x - cx) > half - 1) return 0;
          return Math.floor((y - yT) / Math.max(1.5, S(1.8))) % 2 ? 1 : (x < cx ? 2 : 1);
        }
      }
      // gunwales running forward to the bow, the dark hull inside them
      if (y >= bowY && y < yT) {
        const k = (y - bowY) / (yT - bowY), half = ht * Math.pow(k, 0.8);
        if (Math.abs(x - cx) <= half + 0.5) {
          if (Math.abs(x - cx) > half - 1) return x < cx ? 2 : 1;
          return 0;
        }
      }
      return -1;
    });
  }

  /* built once */
  let ASSETS = null;
  function assets() {
    if (ASSETS) return ASSETS;
    ASSETS = {
      stack: makeStack(px(84), px(56), 0.8, 11),
      stackFar: makeStack(px(44), px(28), 0.76, 23),
      pillars: [makePillar(px(10), px(26), 3), makePillar(px(8), px(17), 5), makePillar(px(9), px(21), 7), makePillar(px(12), px(28), 9), makePillar(px(7), px(12), 13)],
      cliff: makeCliff(px(74), px(132), 17),
      clouds: [makeCloud(px(110), px(16), 1), makeCloud(px(64), px(11), 2), makeCloud(px(150), px(20), 3), makeCloud(px(80), px(13), 4), makeCloud(px(180), px(22), 5), makeCloud(px(52), px(9), 6)],
      pine: [makePine(px(9), px(18)), makePine(px(7), px(14)), makePine(px(11), px(22))],
      boats: {}
    };
    return ASSETS;
  }
  function boat(scale, frame) {
    const A = assets(), k = Math.round(scale * 20) + "_" + frame;
    return A.boats[k] || (A.boats[k] = makeBoat(frame, Math.round(scale * 20) / 20 * K));
  }
  function boatStern(scale, frame) {
    const A = assets(), k = "s" + Math.round(scale * 24) + "_" + frame;
    return A.boats[k] || (A.boats[k] = makeBoatStern(frame, Math.round(scale * 24) / 24 * K));
  }
  // the cloaks are dark, slightly purple wool; the hull is cedar. Both take on the evening light.
  function boatCols(P) {
    const shade = (c, k) => lerpC(c, P.r0, k);
    return [shade(hex("#6a4426"), 0.35), shade(hex("#a8743f"), 0.25), shade(hex("#d8a868"), 0.2), shade(hex("#2c2838"), 0.15), shade(hex("#1a1622"), 0.15), hex("#0c0a10"), lerpC(hex("#4a4460"), P.rim, 0.25), shade(hex("#c8a070"), 0.3)];
  }
  // a V of wake spreading toward the camera behind a boat heading away
  function wake(c, P, t, x, y, len, spread) {
    for (let i = 1; i <= len; i++) {
      const a = 1 - i / len;
      if (a <= 0 || Math.sin(t * 5 + i * 0.7) < -0.4) continue;
      c.fillStyle = css(P.fleck, (0.75 * a).toFixed(2));
      const dx = i * spread;
      R(c, x - dx - 1, y + i * 0.55, 2, 0.7); R(c, x + dx - 1, y + i * 0.55, 2, 0.7);
    }
  }

  /* ------------------------------------------------------------------ drawing helpers (horizon etc. in design units) */
  // sky in stepped bands with dithered seams (pixel-art gradient), one pass per real pixel row
  function sky(c, P, horizon) {
    const hp = px(horizon), bands = 12;
    const colAt = (bb) => { const v = clamp(bb / (bands - 1), 0, 1); return v < 0.55 ? lerpC(P.skyT, P.skyM, v / 0.55) : lerpC(P.skyM, P.skyH, (v - 0.55) / 0.45); };
    for (let y = 0; y < hp; y++) {
      const f = (y / hp) * bands, b = Math.floor(f), frac = f - b;
      c.fillStyle = css(colAt(b)); c.fillRect(0, y, PW, 1);
      if (frac > 0.55) { c.fillStyle = css(colAt(b + 1)); for (let x = (y & 1) + (frac > 0.8 ? 0 : (y & 2)); x < PW; x += frac > 0.8 ? 2 : 4) c.fillRect(x, y, 1, 1); }
    }
  }
  function sunDisc(c, P, x, y, r, horizon) {
    const X = px(x), Y = px(y), Rr = px(r), hp = px(horizon);
    for (let k = 3; k >= 0; k--) {
      const rr = Rr + k * 4, col = lerpC(P.sun, P.skyH, k / 4);
      c.fillStyle = css(col, k ? 0.32 : 1);
      for (let dy = -rr; dy <= rr; dy++) { if (Y + dy >= hp) break; const hw = Math.round(Math.sqrt(rr * rr - dy * dy)); c.fillRect(X - hw, Y + dy, hw * 2, 1); }
    }
    // a few hot bands across the sun's face, like the hero image
    c.fillStyle = css(lerpC(P.sun, P.skyH, 0.35));
    for (let dy = Math.round(Rr * 0.2); dy < Rr; dy += 4) { if (Y + dy >= hp) break; const hw = Math.round(Math.sqrt(Rr * Rr - dy * dy)); c.fillRect(X - hw, Y + dy, hw * 2, 1); }
  }
  function clouds(c, P, t, horizon, layout) {
    const A = assets(), cols = [P.cloudD, P.cloudM, P.cloudL];
    layout.forEach(([i, x0, y, speed]) => {
      const s = A.clouds[i], sw = s.w / K, span = W + sw;
      let x = ((x0 - t * speed) % span + span) % span - sw;
      if (y + s.h / K < horizon) drawShape(c, s, x, y, cols);
    });
  }
  function water(c, P, t, horizon, opts) {
    opts = opts || {};
    const hp = px(horizon);
    for (let y = hp; y < PH; y++) {
      const u = (y - hp) / (PH - hp);
      c.fillStyle = css(u < 0.15 ? lerpC(P.wL, P.wM, u / 0.15) : u < 0.55 ? P.wM : lerpC(P.wM, P.wD, (u - 0.55) / 0.45)); c.fillRect(0, y, PW, 1);
    }
    // soft swells: broken, gently curving darker lines that drift toward us
    c.fillStyle = css(lerpC(P.wM, P.wD, 0.3));
    for (let row = 0; row < 14; row++) {
      const yy = hp + 6 + ((row * 11 + t * 4) % (PH - hp - 6)), u = (yy - hp) / (PH - hp), seg = 6 + u * 30;
      for (let X = 0; X < PW; X += 2) {
        if (vnoise(X + t * 8 * K, row * 31, seg, 77) < 0.58) continue;
        c.fillRect(X, Math.round(yy + Math.sin(X * 0.04 + row) * (1 + u * 2)), 2, 1);
      }
    }
    // wave flecks drifting with the current, sparser and shorter near the horizon
    for (let i = 0; i < (opts.flecks || 140) * 1.6; i++) {
      const fy = hp + 2 + Math.floor(Math.pow(hs(i, 1, 9), 1.4) * (PH - hp - 2));
      const depth = (fy - hp) / (PH - hp), sp = (4 + depth * 14) * K;
      const fx = Math.floor(((hs(i, 2, 9) * PW * 1.5 - t * sp * (opts.flow || 1)) % (PW * 1.5) + PW * 1.5) % (PW * 1.5) - PW * 0.25);
      if (Math.sin(t * 2.4 + i) > -0.3) {
        const len = 1 + Math.round(depth * 5);
        c.fillStyle = css(P.fleck); c.fillRect(fx, fy, len, 1);
        if (depth > 0.5) { c.fillStyle = css(lerpC(P.fleck, P.wM, 0.5)); c.fillRect(fx + 1, fy + 1, Math.max(1, len - 2), 1); }
      }
    }
    c.fillStyle = css(P.wL); c.fillRect(0, hp, PW, 1);
  }
  function glitter(c, P, t, x, horizon, wTop, wBot) {
    const hp = px(horizon), X = px(x);
    for (let y = hp + 1; y < PH; y++) {
      const u = (y - hp) / (PH - hp), half = px(wTop + (wBot - wTop) * u);
      for (let k = 0; k < 3; k++) {
        const gx = X + (hs(y, k, Math.floor(t * 6)) - 0.5) * half * 2;
        if (hs(y, k + 7, Math.floor(t * 5)) > 0.5) { c.fillStyle = css(k ? P.fleck : P.sun); c.fillRect(Math.round(gx), y, 2 + Math.round(u * 8), 1); }
      }
    }
  }
  function gulls(c, P, t, n, area) {
    c.fillStyle = css(lerpC(P.cloudL, P.r0, 0.15));
    for (let i = 0; i < n; i++) {
      const a = t * (0.25 + i * 0.07) + i * 2.1, x = px(area.x + Math.cos(a) * area.rx * (0.6 + 0.4 * hs(i, 0, 3))), y = px(area.y + Math.sin(a * 1.3) * area.ry);
      const up = Math.floor(t * 6 + i) % 4 < 2;
      c.fillRect(x - 3, y + (up ? -1 : 1), 2, 1); c.fillRect(x - 1, y, 1, 1); c.fillRect(x, y, 1, 1); c.fillRect(x + 1, y, 1, 1); c.fillRect(x + 2, y + (up ? -1 : 1), 2, 1);
      if (!up) { c.fillRect(x - 4, y + 2, 1, 1); c.fillRect(x + 4, y + 2, 1, 1); }
    }
  }
  function rockCols(P) { return [P.r0, P.r1, P.r2, P.r3, P.r4, P.grass, P.grassD, P.rim]; }
  function foam(c, P, t, x, y, w) {
    // tide-rip foam swirling around a stack's base
    const X = px(x), Y = px(y), Wd = px(w);
    c.fillStyle = css(P.fleck);
    for (let i = 0; i < Wd; i += 2) { if (Math.sin(t * 3 + i * 0.27) > 0) c.fillRect(X + i, Y + Math.round(Math.sin(i * 0.33 + t * 2) * 1.5), 2, 1); }
    c.fillStyle = css(P.fleck, 0.6);
    for (let i = 0; i < 8; i++) { const a = t * 1.5 + i; c.fillRect(Math.round(X + Wd + 3 + Math.cos(a) * 9 + i * 4), Math.round(Y + 3 + Math.sin(a) * 2), 4, 1); }
  }
  function fadeRect(c, a) { if (a <= 0) return; c.fillStyle = "rgba(0,0,0," + clamp(a, 0, 1).toFixed(3) + ")"; c.fillRect(0, 0, PW, PH); }

  /* ------------------------------------------------------------------ the shots */
  function todAt(t) { return clamp(t < 20 ? 0.12 + t * 0.012 : t < 40 ? 0.36 + (t - 20) * 0.013 : 0.62 + (t - 40) * 0.016, 0, 1); }

  // 1. rowing down the river past the village
  function shotRiver(c, t, app) {
    const P = palette(todAt(t)), A = assets(), horizon = 70;
    sky(c, P, horizon);
    clouds(c, P, t, horizon, [[1, 40, 12, 2], [3, 170, 22, 1.5], [5, 110, 6, 2.5]]);
    // distant hills
    c.fillStyle = css(P.shore);
    for (let X = 0; X < PW; X++) { const x = X / K, hy = px(58 + Math.sin((x + t * 2) * 0.03) * 4 + Math.sin((x + t * 2) * 0.11) * 1.5); c.fillRect(X, hy, 1, px(horizon) - hy); }
    water(c, P, t, horizon, { flecks: 60, flow: 0.4 });
    // far bank: pine forest with the village roofs slipping past (parallax)
    const scrollF = t * 9;
    c.fillStyle = css(P.treeD); R(c, 0, horizon - 4, W, 6);
    for (let i = 0; i < 40; i++) {
      const s = A.pine[i % 3], x = ((i * 23 - scrollF) % (W + 40) + W + 40) % (W + 40) - 20;
      drawShape(c, s, Math.round(x), horizon - (s.h / K) + 2, [P.treeD, P.tree]);
      drawShape(c, s, Math.round(x), horizon - (s.h / K) + 2, [lerpC(P.treeD, P.wM, 0.5), lerpC(P.tree, P.wM, 0.5)], { reflect: true, base: horizon + 2, squash: 0.7, time: t });
    }
    // village: a red hardware shop and a chimney, early in the shot
    const vx = 190 - scrollF * 1.0;
    if (vx > -60) {
      c.fillStyle = css(lerpC(hex("#8f3b2e"), P.r0, 0.3)); R(c, Math.round(vx), horizon - 16, 34, 14);
      c.fillStyle = css(lerpC(hex("#3b4a5f"), P.r0, 0.3)); for (let k = 0; k < 8; k++) R(c, Math.round(vx) - 3 + k, horizon - 24 + k, 40 - k * 2, 1);
      c.fillStyle = css(lerpC(hex("#ffd27a"), P.sun, 0.3)); R(c, Math.round(vx) + 6, horizon - 12, 3, 3); R(c, Math.round(vx) + 24, horizon - 12, 3, 3);
      c.fillStyle = css(P.cloudM, 0.5); for (let k = 0; k < 4; k++) R(c, Math.round(vx) + 28 + Math.round(Math.sin(t + k) * 2) + k * 2, horizon - 30 - k * 4, 3 + k, 2);
    }
    // the boat, bobbing
    const fr = Math.floor(t * 1.6) % 4, b = boat(1, fr), bob = Math.round(Math.sin(t * 2) * 1);
    drawShape(c, b, 104, 92 + bob, boatCols(P));
    c.fillStyle = css(P.fleck, 0.7); R(c, 100, 108 + bob, 6, 1); R(c, 92 - (Math.floor(t * 4) % 6), 109, 4, 1);  // wake
    // near bank: reeds and cattails rushing past in the foreground
    const scrollN = t * 34;
    for (let i = 0; i < 110; i++) {
      const X = px(((i * 7 - scrollN) % (W + 30) + W + 30) % (W + 30) - 15), hgt = px(14 + Math.floor(hs(i, 0, 5) * 16)), lean = (hs(i, 1, 5) - 0.5) * 0.25;
      c.fillStyle = css(i % 3 ? P.reedD : P.reed);
      for (let y = 0; y < hgt; y++) c.fillRect(X + Math.round(lean * y), PH - y, 1, 1);
      // a curved leaf or two
      for (let y = 0; y < hgt * 0.5; y++) c.fillRect(X + 1 + Math.round(Math.pow(y / hgt, 2) * 10 * (i % 2 ? 1 : -1)), PH - Math.round(hgt * 0.3) - y, 1, 1);
      if (i % 5 === 0) { c.fillStyle = css(P.r1); c.fillRect(X + Math.round(lean * hgt) - 1, PH - hgt - 6, 3, 7); c.fillStyle = css(P.r2); c.fillRect(X + Math.round(lean * hgt) - 1, PH - hgt - 6, 1, 6); }
    }
    c.fillStyle = css(P.reedD); c.fillRect(0, PH - px(6), PW, px(6));
  }

  // 2. the river opens into the bay: banks drop away, mist, gulls
  function shotBay(c, t, app) {
    const lt = t - 11, P = palette(todAt(t)), A = assets(), horizon = 64;
    sky(c, P, horizon);
    clouds(c, P, t, horizon, [[0, 30, 14, 2], [2, 160, 26, 1.4], [4, 260, 4, 1]]);
    // the far shore of the bay, low and blue
    c.fillStyle = css(P.shore);
    for (let X = 0; X < PW; X++) { const x = X / K, hy = px(horizon - 4 - Math.max(0, Math.sin(x * 0.02 + 1.2)) * 5 - Math.sin(x * 0.09) * 1); c.fillRect(X, hy, 1, px(horizon) - hy); }
    water(c, P, t, horizon, { flecks: 120, flow: 0.7 });
    // first glimpse of Cape Split far ahead: the headland and the stacks, hazy blue
    const far = [lerpC(P.shoreD, P.skyH, 0.25), lerpC(P.shoreD, P.skyH, 0.2), lerpC(P.shore, P.skyH, 0.3), lerpC(P.shore, P.skyH, 0.35), lerpC(P.shore, P.skyH, 0.4), P.shore, P.shore, lerpC(P.shore, P.skyH, 0.4)];
    const gx = Math.round(200 - lt * 1.5);
    drawShape(c, A.stackFar, gx, horizon - (A.stackFar.h / K) + 6, far);
    drawShape(c, A.pillars[4], gx + 40, horizon - (A.pillars[4].h / K) + 2, far);
    c.fillStyle = css(far[2]); for (let X = px(gx + 52); X < PW; X++) { const x = X / K, hy = px(horizon - 12 - Math.sin((x - gx) * 0.05) * 3); c.fillRect(X, hy, 1, px(horizon) - hy); }
    // the last of the river banks slide away to the sides
    const open = smooth(0, 7, lt);
    const lx = Math.round(-20 - open * 120), rx = Math.round(170 + open * 120);
    for (let i = 0; i < 9; i++) { const s = A.pine[i % 3]; drawShape(c, s, lx + i * 10, horizon - (s.h / K) + 4 + Math.round(open * 10), [P.treeD, P.tree]); drawShape(c, s, rx + i * 10, horizon - (s.h / K) + 4 + Math.round(open * 10), [P.treeD, P.tree]); }
    // mist drifting low over the water
    for (let k = 0; k < 4; k++) {
      c.fillStyle = css(P.cloudL, 0.18 - k * 0.03);
      const my = horizon + 2 + k * 5, mx = ((t * (6 + k * 2) + k * 60) % (W + 120)) - 120;
      R(c, Math.round(mx), my, 110 - k * 10, 2); R(c, Math.round(mx) + 140, my + 1, 80, 2);
    }
    gulls(c, P, t, 3, { x: 150, y: 34, rx: 50, ry: 8 });
    // heading away from us toward the cape: seen from the stern, getting smaller, a wake spreading behind
    const fr = Math.floor(t * 1.6) % 4, sc = 1.05 - open * 0.35, b = boatStern(sc, fr), bob = Math.round(Math.sin(t * 2) * 1);
    const bcx = 122 + open * 26, bty = 104 - open * 14 + bob, bw = b.w / K, bh = b.h / K;
    wake(c, P, t, bcx, bty + bh * 0.9, 26, 0.55);
    drawShape(c, b, Math.round(bcx - bw / 2), Math.round(bty), boatCols(P));
  }

  // 3. Cape Split, laid out like the photo: wedge stack, trailing stacks, the headland cliff on the right
  function shotCape(c, t, app) {
    const lt = t - 20, P = palette(todAt(t)), A = assets(), horizon = 50;
    const pan = 18 - smooth(0, 21, lt) * 36;                        // slow pan to the right
    sky(c, P, horizon);
    clouds(c, P, t, horizon, [[4, 0, 2, 0.8], [2, 160, 12, 1.2], [0, 60, 22, 1.6], [3, 240, 30, 1], [5, 120, 36, 2]]);
    // far shore across the basin
    c.fillStyle = css(P.shoreD);
    for (let X = 0; X < PW; X++) { const wx = X / K - pan * 0.2, hy = px(horizon - 3 - Math.max(0, Math.sin(wx * 0.025)) * 4 - Math.sin(wx * 0.08) * 1); c.fillRect(X, hy, 1, px(horizon) - hy); }
    water(c, P, t, horizon, { flecks: 170, flow: 1 });
    const cols = rockCols(P), reflC = cols.map((cc) => lerpC(cc, P.wD, 0.55));
    const sx = Math.round(50 + pan * 0.6), sy = 92 - (A.stack.h / K);
    // reflections first, then the rocks
    drawShape(c, A.stack, sx, sy, reflC, { reflect: true, base: 92, squash: 0.45, time: t });
    const trail = [[136, 0], [148, 1], [158, 2], [169, 3], [183, 4]];
    trail.forEach(([x, i]) => { const s = A.pillars[i]; drawShape(c, s, Math.round(x + pan * 0.6), 92 - (s.h / K), reflC, { reflect: true, base: 92, squash: 0.45, time: t }); });
    drawShape(c, A.stack, sx, sy, cols);
    // a low ledge joins the stacks
    c.fillStyle = css(P.r1); R(c, Math.round(132 + pan * 0.6), 89, 58, 3); c.fillStyle = css(P.r2); R(c, Math.round(132 + pan * 0.6), 89, 58, 1);
    trail.forEach(([x, i]) => { const s = A.pillars[i]; drawShape(c, s, Math.round(x + pan * 0.6), 92 - (s.h / K), cols); });
    foam(c, P, t, sx - 4, 92, (A.stack.w / K) + 6);
    foam(c, P, t * 1.1, Math.round(132 + pan * 0.6), 92, 58);
    gulls(c, P, t, 5, { x: sx + 40, y: 34, rx: 30, ry: 6 });
    // the boat rows across in front of the stacks
    const bx = -20 + smooth(1, 20, lt) * 190, fr = Math.floor(t * 1.6) % 4, b = boat(0.62, fr), bob = Math.round(Math.sin(t * 2.2) * 1);
    drawShape(c, b, Math.round(bx), 104 + bob, boatCols(P));
    c.fillStyle = css(P.fleck, 0.6); R(c, Math.round(bx) - 3, 116 + bob, 5, 1);
    // the headland cliff, closest to us
    const cx = Math.round(194 + pan * 1.0);
    drawShape(c, A.cliff, cx, 14, rockCols(P));
    c.fillStyle = css(P.fleck, 0.7);
    for (let y = 100; y < H; y += 3) if (Math.sin(t * 3 + y) > 0) R(c, cx + 10 + Math.round(Math.sin(y * 0.2) * 2) - 2, y, 3, 1);   // surf at the cliff foot
  }

  // 4. sunset: banded clouds, the sun on the horizon, the boat rowing into it
  function shotSunset(c, t, app) {
    const lt = t - 40, P = palette(todAt(t)), A = assets(), horizon = 88;
    sky(c, P, horizon);
    const sunY = 66 + smooth(0, 18, lt) * 24, sunX = 158;
    sunDisc(c, P, sunX, sunY, 11, horizon);
    clouds(c, P, t * 0.6, horizon, [[4, 0, 4, 1], [2, 150, 14, 0.8], [0, 40, 26, 1.2], [3, 210, 36, 0.9], [4, 100, 44, 0.7], [1, 20, 56, 1.1], [5, 180, 62, 1.3], [3, 70, 70, 1]]);
    // far shore and the stacks in silhouette, warm rim on the sun side
    c.fillStyle = css(P.shoreD);
    for (let X = 0; X < PW; X++) { const x = X / K, hy = px(horizon - 2 - Math.max(0, Math.sin(x * 0.03 + 3)) * 3); c.fillRect(X, hy, 1, px(horizon) - hy); }
    water(c, P, t, horizon, { flecks: 110, flow: 0.8 });
    glitter(c, P, t, sunX, horizon, 4, 30);
    const sil = [P.r0, P.r0, P.r1, P.r1, P.r2, P.r1, P.r0, P.rim];
    drawShape(c, A.stackFar, 18, horizon - (A.stackFar.h / K) + 2, sil);
    drawShape(c, A.pillars[1], 62, horizon - (A.pillars[1].h / K) + 2, sil);
    drawShape(c, A.pillars[4], 72, horizon - (A.pillars[4].h / K) + 2, sil);
    drawShape(c, A.stackFar, 18, horizon - (A.stackFar.h / K) + 2, sil.map((cc) => lerpC(cc, P.wD, 0.5)), { reflect: true, base: horizon + 2, squash: 0.5, time: t });
    gulls(c, P, t, 2, { x: 90, y: 40, rx: 30, ry: 5 });
    // the boat shrinks toward the sun
    // the boat rows straight away from us into the sun: stern view, shrinking, its wake catching the light
    const k = smooth(0, 16, lt), bcx = 112 + k * (sunX - 112), by = 116 - k * 26, sc = 1.1 - k * 0.9;
    const fr = Math.floor(t * 1.4) % 4, b = boatStern(sc, fr), bw = b.w / K, bh = b.h / K;
    const dark = boatCols(P).map((cc) => lerpC(cc, P.r0, 0.5 + k * 0.45));
    wake(c, P, t, bcx, by + bh * 0.9, Math.round(34 * sc + 6), 0.6 * sc + 0.15);
    drawShape(c, b, Math.round(bcx - bw / 2), Math.round(by), dark);
  }

  /* The view from the Cape Split lookoff (the trail's end, in the game): the same wedge stack and trailing stacks as
     the voyage, seen from the cliff top across the bay. tod picks the light (0 afternoon .. 0.78 sunset .. 1 dusk).
     Draws one frame on a canvas the size of the cutscene's (W x H below). */
  function vista(c, t, tod) {
    const P = palette(clamp(tod, 0, 1)), A = assets(), horizon = 52, base = 100;
    c.imageSmoothingEnabled = false;
    sky(c, P, horizon);
    if (tod > 0.45) sunDisc(c, P, 196, horizon - 16 + smooth(0.45, 1, tod) * 22, 9, horizon);
    clouds(c, P, t * 0.5, horizon, [[4, 0, 2, 0.6], [2, 160, 10, 0.9], [0, 60, 20, 1.2], [3, 240, 28, 0.8], [5, 120, 34, 1.5]]);
    c.fillStyle = css(P.shoreD);
    for (let X = 0; X < PW; X++) { const wx = X / K, hy = px(horizon - 3 - Math.max(0, Math.sin(wx * 0.025 + 1)) * 4 - Math.sin(wx * 0.08) * 1); c.fillRect(X, hy, 1, px(horizon) - hy); }
    water(c, P, t, horizon, { flecks: 150, flow: 0.7 });
    if (tod > 0.45) glitter(c, P, t, 196, horizon, 3, 22);
    const cols = rockCols(P), reflC = cols.map((cc) => lerpC(cc, P.wD, 0.55));
    const sx = 54, sy = base - (A.stack.h / K);
    drawShape(c, A.stack, sx, sy, reflC, { reflect: true, base, squash: 0.45, time: t });
    const trail = [[140, 0], [152, 1], [162, 2], [173, 3], [187, 4]];
    trail.forEach(([x, i]) => { const s = A.pillars[i]; drawShape(c, s, x, base - (s.h / K), reflC, { reflect: true, base, squash: 0.45, time: t }); });
    drawShape(c, A.stack, sx, sy, cols);
    c.fillStyle = css(P.r1); R(c, 136, base - 3, 58, 3); c.fillStyle = css(P.r2); R(c, 136, base - 3, 58, 1);
    trail.forEach(([x, i]) => { const s = A.pillars[i]; drawShape(c, s, x, base - (s.h / K), cols); });
    foam(c, P, t, sx - 4, base, (A.stack.w / K) + 6);
    foam(c, P, t * 1.1, 136, base, 58);
    gulls(c, P, t, 6, { x: sx + 70, y: 36, rx: 50, ry: 8 });
  }

  /* ------------------------------------------------------------------ timeline */
  const SHOTS = [[0, 12, shotRiver], [11, 21, shotBay], [20, 41, shotCape], [40, 60, shotSunset]];
  let buf = null;
  function renderFrame(c, t, app) {
    if (!buf) { buf = document.createElement("canvas"); buf.width = PW; buf.height = PH; }
    c.imageSmoothingEnabled = false;
    const live = SHOTS.filter(([a, b]) => t >= a && t < b);
    if (!live.length) { c.fillStyle = "#000"; c.fillRect(0, 0, PW, PH); return; }
    live[0][2](c, t, app);
    if (live[1]) {                                                       // 1-second cross-dissolve between shots
      const bx = buf.getContext("2d"); bx.imageSmoothingEnabled = false;
      live[1][2](bx, t, app);
      c.globalAlpha = smooth(live[1][0], live[0][1], t); c.drawImage(buf, 0, 0); c.globalAlpha = 1;
    }
    fadeRect(c, 1 - smooth(0, 2.5, t));                                  // fade in
    fadeRect(c, smooth(55.5, 59.5, t));                                  // fade to black as the boat reaches the sun
  }

  /* ------------------------------------------------------------------ music: a slow maritime waltz in D */
  function music(ac, out, start) {
    const bpm = 84, beat = 60 / bpm, bar = beat * 3;
    const N = (n) => 440 * Math.pow(2, (n - 69) / 12);
    const nn = { D3: 50, E3: 52, Fs3: 54, G3: 55, A3: 57, B3: 59, C4: 60, D4: 62, E4: 64, Fs4: 66, G4: 67, A4: 69, B4: 71, D5: 74, E5: 76, Fs5: 78, G5: 79, A5: 81, B5: 83, D6: 86 };
    const chords = { D: [nn.D3, nn.Fs3, nn.A3], Bm: [nn.B3 - 12, nn.D3, nn.Fs3], G: [nn.G3 - 12, nn.B3 - 12, nn.D3], A: [nn.A3 - 12, nn.C4 - 11, nn.E3], Em: [nn.E3 - 12, nn.G3 - 12, nn.B3 - 12] };
    const prog = ["D", "D", "Bm", "G",  "D", "Bm", "G", "A",  "D", "Bm", "G", "A",  "G", "D", "Em", "A",  "G", "D", "A", "D",  "Bm", "G", "D", "A",  "Bm", "G", "D", "D"];
    // reverb: a short generated hall
    const rev = ac.createConvolver(), len = ac.sampleRate * 2.6, ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4); }
    rev.buffer = ir; const wet = ac.createGain(); wet.gain.value = 0.32; rev.connect(wet); wet.connect(out);
    const bus = ac.createGain(); bus.gain.value = 1; bus.connect(out); bus.connect(rev);
    const env = (g, t0, a, sus, rel, peak) => { g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(peak, t0 + a); g.gain.setValueAtTime(peak, t0 + a + sus); g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + sus + rel); };
    const pad = (notes, t0, dur, vol) => notes.forEach((n) => [-6, 0, 7].forEach((det) => {
      const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
      o.type = "sawtooth"; o.frequency.value = N(n + 12); o.detune.value = det; f.type = "lowpass"; f.frequency.value = 900;
      env(g, t0, 1.1, Math.max(0.1, dur - 1.1), 1.6, vol); o.connect(f); f.connect(g); g.connect(bus); o.start(t0); o.stop(t0 + dur + 1.8);
    }));
    const harp = (n, t0, vol) => {
      [1, 2].forEach((m, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = i ? "sine" : "triangle"; o.frequency.value = N(n) * m; env(g, t0, 0.005, 0, 1.8, vol * (i ? 0.3 : 1)); o.connect(g); g.connect(bus); o.start(t0); o.stop(t0 + 2); });
    };
    const whistle = (n, t0, dur, vol) => {
      const o = ac.createOscillator(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
      o.type = "sine"; o.frequency.value = N(n); lfo.frequency.value = 5.2; lg.gain.value = N(n) * 0.006; lfo.connect(lg); lg.connect(o.frequency);
      const o2 = ac.createOscillator(), g2 = ac.createGain(); o2.type = "triangle"; o2.frequency.value = N(n) * 2; g2.gain.value = 0.12; o2.connect(g2); g2.connect(g);
      env(g, t0, 0.06, Math.max(0.05, dur - 0.2), 0.35, vol); o.connect(g); g.connect(bus);
      [o, o2, lfo].forEach((x) => { x.start(t0); x.stop(t0 + dur + 0.5); });
    };
    const drone = (n, t0, dur, vol) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = "sine"; o.frequency.value = N(n); env(g, t0, 0.8, dur - 0.8, 1.2, vol); o.connect(g); g.connect(bus); o.start(t0); o.stop(t0 + dur + 1.3); };
    // chords, arpeggios and the drone
    prog.forEach((ch, i) => {
      const t0 = start + i * bar, notes = chords[ch];
      pad(notes, t0, bar, i < 4 ? 0.012 : i >= 12 && i < 20 ? 0.02 : 0.016);
      drone(notes[0] - 12, t0, bar, 0.05);
      const arp = [notes[0] + 12, notes[1] + 12, notes[2] + 12, notes[1] + 24, notes[2] + 12, notes[1] + 12];
      arp.forEach((n, k) => harp(n, t0 + k * beat / 2, i < 4 ? 0.035 : 0.05));
    });
    // melodies: [note, beats]
    const A1 = [["Fs4", 1], ["A4", 1], ["B4", 1], ["A4", 2], ["Fs4", 1], ["E4", 1], ["Fs4", 1], ["A4", 1], ["B4", 3], ["A4", 1], ["B4", 1], ["D5", 1], ["B4", 2], ["A4", 1], ["Fs4", 1], ["E4", 1], ["D4", 1], ["E4", 3]];
    const B1 = [["D5", 2], ["E5", 1], ["Fs5", 2], ["E5", 1], ["D5", 1], ["B4", 1], ["A4", 1], ["B4", 3], ["D5", 2], ["E5", 1], ["Fs5", 1], ["A5", 1], ["Fs5", 1], ["E5", 1], ["D5", 1], ["B4", 1], ["A4", 3]];
    const S1 = [["A5", 3], ["Fs5", 3], ["E5", 2], ["D5", 1], ["E5", 3], ["D5", 3], ["B4", 2], ["A4", 1], ["D5", 6]];
    // 28 bars: 4 bars of introduction, then the river theme, the Cape Split theme and the sunset theme, 8 bars each
    let t = start + 4 * bar;
    const playLine = (line, vol) => line.forEach(([n, b]) => { whistle(nn[n], t, b * beat * 0.95, vol); t += b * beat; });
    playLine(A1, 0.07); playLine(B1, 0.08); playLine(S1, 0.075);
    // the sea under everything, and gulls at the cape
    const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), nd = nb.getChannelData(0); let last = 0;
    for (let i = 0; i < nd.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; nd[i] = last * 3.5; }
    const sea = ac.createBufferSource(); sea.buffer = nb; sea.loop = true;
    const sf = ac.createBiquadFilter(); sf.type = "lowpass"; sf.frequency.value = 600;
    const sg = ac.createGain(); sg.gain.setValueAtTime(0.0001, start); sg.gain.linearRampToValueAtTime(0.16, start + 6);
    for (let k = 0; k < 14; k++) { sg.gain.linearRampToValueAtTime(0.1 + (k % 2) * 0.08, start + 8 + k * 3.5); }
    sg.gain.linearRampToValueAtTime(0.0001, start + LENGTH - 2);
    sea.connect(sf); sf.connect(sg); sg.connect(out); sea.start(start); sea.stop(start + LENGTH);
    [21, 24.5, 27, 31, 34.5, 42].forEach((s) => [0, 0.22].forEach((d) => {
      const o = ac.createOscillator(), g = ac.createGain(), t0 = start + s + d;
      o.type = "sine"; o.frequency.setValueAtTime(1900, t0); o.frequency.exponentialRampToValueAtTime(1150, t0 + 0.18);
      env(g, t0, 0.01, 0.08, 0.12, 0.018); o.connect(g); g.connect(bus); o.start(t0); o.stop(t0 + 0.3);
    }));
  }

  /* ------------------------------------------------------------------ playback */
  function play(opts) {
    opts = opts || {};
    const ov = document.createElement("div");
    ov.id = "capesplit";
    ov.style.cssText = "position:fixed;inset:0;z-index:9999;background:#000;display:flex;align-items:center;justify-content:center;cursor:none;";
    const cv = document.createElement("canvas"); cv.width = PW; cv.height = PH;
    cv.style.cssText = "width:min(100vw,177.78vh);height:auto;max-height:100vh;image-rendering:pixelated;image-rendering:crisp-edges;";
    ov.appendChild(cv);
    const hint = document.createElement("div");
    hint.textContent = "Esc to skip";
    hint.style.cssText = "position:absolute;right:14px;bottom:10px;color:rgba(255,255,255,0.45);font:12px 'Trebuchet MS',sans-serif;transition:opacity 1s;";
    ov.appendChild(hint);
    setTimeout(() => { hint.style.opacity = "0"; }, 3500);
    document.body.appendChild(ov);
    const c = cv.getContext("2d");

    // music on its own bus; the village ambience ducks underneath
    let mout = null, ac = null;
    const A = ACM.Audio;
    if (A && A.context && !A.isMuted()) {
      ac = A.context();
      if (ac) {
        mout = ac.createGain(); mout.gain.value = MUSIC_GAIN; mout.connect(ac.destination);
        try { music(ac, mout, ac.currentTime + 0.3); } catch (e) { /* no music, still play the pictures */ }
        if (A.duck) A.duck(0.08, 2);
      }
    }
    const t0 = performance.now();
    let done = false, raf = 0;
    const finish = () => {
      if (done) return; done = true;
      cancelAnimationFrame(raf); window.removeEventListener("keydown", onKey, true);
      if (mout && ac) { mout.gain.cancelScheduledValues(ac.currentTime); mout.gain.setValueAtTime(mout.gain.value, ac.currentTime); mout.gain.linearRampToValueAtTime(0.0001, ac.currentTime + 0.8); setTimeout(() => mout.disconnect(), 1000); }
      if (A && A.duck) A.duck(1, 3);
      c.fillStyle = "#000"; c.fillRect(0, 0, PW, PH);
      if (opts.onEnd) opts.onEnd(ov);
      else ov.remove();
    };
    const onKey = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); finish(); } };
    window.addEventListener("keydown", onKey, true);
    const frame = () => {
      const t = (performance.now() - t0) / 1000;
      if (t >= LENGTH) { finish(); return; }
      renderFrame(c, t, opts.appearance);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return { skip: finish };
  }

  /* the soundtrack rendered offline (for previews and recordings) */
  function renderMusic(sampleRate) {
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OAC) return Promise.reject(new Error("no offline audio"));
    const sr = sampleRate || 44100, ac = new OAC(2, Math.ceil(sr * LENGTH), sr), out = ac.createGain();
    out.gain.value = MUSIC_GAIN; out.connect(ac.destination);
    music(ac, out, 0.3);
    return ac.startRendering();
  }

  return { play, renderFrame, renderMusic, vista, LENGTH, W: PW, H: PH };
})();
