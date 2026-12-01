window.ACM = window.ACM || {};

/**
 * ACM.DailyArt: pictures for the daily chores (see daily.js), drawn in code in the game's pixel style.
 *   picture(canvas, kind, opts)  small illustrations for windows: dust, cupped, stack, clamped, dented, water
 *   meterScene(canvas, reads, n) the moisture-meter check: three boards, pin marks and readings
 *   drawStack / drawBroom / drawDust / drawHaze / drawTag / drawThirsty / drawWet   world drawing (world px)
 */
ACM.DailyArt = (function () {
  const hash = (x, y, s) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
  let c;
  const R = (x, y, w, h, f) => { c.fillStyle = f; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const E = (cx, cy, rx, ry, f) => { c.fillStyle = f; c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); c.fill(); };
  const WOOD = ["#7a5232", "#a8743f", "#c9955a", "#e2b77c"], STEEL = ["#4a525c", "#7c8692", "#aeb8c2", "#e4eaf0"];
  // a board seen from the side: lit top edge, shaded bottom, grain lines and an end-grain face at the right
  function board(x, y, w, h, wood, sealed) {
    R(x, y, w, h, wood[1]); R(x, y, w, 1, wood[3]); R(x, y + h - 1, w, 1, wood[0]);
    for (let i = 4; i < w - 6; i += 9) R(x + i, y + 1 + ((i >> 2) % Math.max(1, h - 2)), 5, 1, wood[0]);
    R(x + w - 3, y, 3, h, sealed ? "#b83a2e" : wood[2]); R(x + w - 3, y, 1, h, sealed ? "#d9604b" : wood[3]);
  }
  const sticker = (x, y, h) => { R(x, y, 3, h, "#d8c49a"); R(x, y, 1, h, "#f0e2bc"); };

  /* A sawdust pile: a little cone at the angle of repose, built pixel by pixel. Lit from the upper left, with a
     jagged outline, darker chips and pale shavings as single pixels, and loose bits scattered round the base.
     Each size/variant is drawn once and cached; drawPile(ctx, x, baseY, r, seed) puts it down with its base at baseY. */
  const DUST = [[104, 74, 38], [150, 112, 62], [198, 160, 98], [230, 200, 140], [252, 238, 196]];
  const pileCache = {};
  function pileSprite(r, v) {
    const k = r + "_" + v;
    if (pileCache[k]) return pileCache[k];
    const h = Math.max(3, Math.round(r * 0.95)), pad = 4, W2 = r * 2 + pad * 2 + 4, H2 = h + pad * 2 + 3;
    const cv = document.createElement("canvas"); cv.width = W2; cv.height = H2;
    const g = cv.getContext("2d"), img = g.createImageData(W2, H2), d = img.data;
    const put = (x, y, col, a) => { if (x < 0 || y < 0 || x >= W2 || y >= H2) return; const i = (y * W2 + x) * 4; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = a == null ? 255 : a; };
    const cx = pad + r + 2, top = pad, base = pad + h;
    // soft contact shadow under the base, leaning right (away from the light)
    for (let x = -r - 1; x <= r + 3; x++) for (let y = 0; y < 3; y++) { const f = 1 - Math.abs(x - 1) / (r + 3); if (f > 0 && hash(x, y, v + 70) < f * 0.95) put(cx + x, base + y - 1 + (y === 0 ? 1 : 0), [40, 26, 12], Math.round(110 * f)); }
    for (let y = 0; y <= h; y++) {
      const t = y / h;
      // concave-ish flanks like a real heap, with a ragged edge row by row; the bottom rows spill a little wider
      let half = r * Math.pow(t, 0.8) + (y > 1 ? (hash(y, v, 71) - 0.5) * 1.6 : 0) + (y >= h - 1 ? 1 : 0);
      half = Math.max(y === 0 ? 0.5 : 1, half);
      for (let x = Math.round(-half); x <= Math.round(half); x++) {
        const side = x / Math.max(1, half), n = hash(x + 50, y + 50, v + 72);
        let l = 0.6 - side * 0.42 + (1 - t) * 0.16 + (n - 0.5) * 0.45;
        if (Math.abs(x) >= Math.round(half)) l -= 0.25;              // outline pixels darker, so the cone reads on a light floor
        if (y === h) l -= 0.2;                                        // and a darker foot where it meets the floor
        let col = DUST[Math.max(0, Math.min(4, Math.floor(l * 5)))];
        if (n > 0.94) col = [110, 74, 38];                            // a dark wood chip
        else if (n < 0.05) col = [255, 246, 220];                     // a pale curl of shaving
        put(cx + x, top + y, col);
      }
    }
    // loose sawdust scattered round the foot of the pile
    const loose = 4 + r;
    for (let i = 0; i < loose; i++) {
      const a = hash(i, v, 73) * Math.PI * 2, dist = r + 1 + hash(i, v, 74) * 4;
      const x = Math.round(Math.cos(a) * dist), y = Math.round(Math.sin(a) * dist * 0.35);
      put(cx + x, base + y, hash(i, v, 75) > 0.6 ? DUST[3] : hash(i, v, 75) > 0.25 ? DUST[2] : [110, 74, 38]);
    }
    g.putImageData(img, 0, 0);
    return (pileCache[k] = { cv, ox: cx, oy: base });
  }
  function drawPile(ctx, x, baseY, r, seed) {
    const sp = pileSprite(Math.max(2, Math.min(18, Math.round(r))), (seed | 0) % 6);
    ctx.drawImage(sp.cv, Math.round(x - sp.ox), Math.round(baseY - sp.oy));
  }

  // ------------------------------------------------------------------ window pictures (drawn at 1x into a 96x72 canvas)
  function picture(cv, kind, o) {
    o = o || {};
    cv.width = 96; cv.height = 72;
    c = cv.getContext("2d"); c.imageSmoothingEnabled = false;
    (P[kind] || P.stack)(o);
  }
  const P = {};
  P.dust = (o) => {
    const lvl = Math.max(0, Math.min(100, o.level || 0));
    // plank floor
    for (let y = 0; y < 72; y += 8) for (let x = 0; x < 96; x += 1) { const off = ((y >> 3) % 2) * 20, seam = (x + off) % 40 === 0; c.fillStyle = seam ? "#6b4a2a" : y % 8 === 0 ? "#8a6038" : hash(x >> 2, y, 3) > 0.9 ? "#b8885a" : "#a87a4c"; c.fillRect(x, y, 1, 8); }
    // a film of dust, then heaps that grow with the level
    if (lvl > 10) { c.fillStyle = `rgba(232,214,170,${Math.min(0.55, lvl / 160)})`; c.fillRect(0, 0, 96, 72); }
    const n = Math.round(lvl / 9);
    const heaps = [];
    for (let i = 0; i < n; i++) heaps.push({ x: 8 + hash(i, 1, 7) * 80, y: 12 + hash(i, 2, 7) * 54, r: 3 + hash(i, 3, 7) * (2 + lvl / 16), i });
    heaps.sort((a, b) => a.y - b.y).forEach((hp) => drawPile(c, hp.x, hp.y, hp.r, hp.i));
    // the broom, resting on the floor
    c.save(); c.translate(70, 6); c.rotate(0.5);
    R(0, 0, 3, 46, "#c9955a"); R(0, 0, 1, 46, "#e2b77c"); R(-6, 44, 15, 5, "#b83a2e"); R(-8, 49, 19, 10, "#d9b45a");
    for (let k = -7; k < 11; k += 2) R(k, 50, 1, 9, "#a8873a");
    c.restore();
    if (lvl >= 75) { R(4, 4, 30, 14, "#b83a2e"); R(5, 5, 28, 12, "#d9443a"); if (ACM.PixelFont) ACM.PixelFont.draw(c, "TAGGED", 19, 7, { align: "center", color: "#fff" }); }
  };
  P.cupped = () => {
    R(0, 0, 96, 72, "#e9dcc0");
    R(0, 56, 96, 16, "#8a6a44"); R(0, 56, 96, 2, "#a8865a");
    // end view of a cupped board: a curved slab with growth rings, and a check (split) running in from the end
    c.save(); c.translate(48, 42);
    c.fillStyle = "#c9955a"; c.beginPath(); c.moveTo(-34, -14); c.quadraticCurveTo(0, 6, 34, -14); c.lineTo(34, -6); c.quadraticCurveTo(0, 14, -34, -6); c.closePath(); c.fill();
    c.strokeStyle = "#8a5d37"; c.lineWidth = 1;
    for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(0, 40 + k * 4, 44 + k * 4, Math.PI * 1.22, Math.PI * 1.78); c.stroke(); }
    c.strokeStyle = "#3a2414"; c.lineWidth = 2; c.beginPath(); c.moveTo(-6, -4); c.lineTo(-2, 2); c.lineTo(-5, 7); c.stroke();
    c.restore();
    // a flat board for comparison
    board(14, 14, 68, 7, WOOD, false);
    if (ACM.PixelFont) { ACM.PixelFont.draw(c, "FLAT", 48, 4, { align: "center", color: "#3a2a18" }); ACM.PixelFont.draw(c, "CUPPED", 48, 60, { align: "center", color: "#fff6e0" }); }
  };
  P.stack = (o) => {
    R(0, 0, 96, 72, "#cfe3ea"); R(0, 50, 96, 22, "#6f9a4f"); R(0, 50, 96, 2, "#8ab866");
    drawStackAt(10, 12, 76, o.stack, 0, true);
  };
  P.clamped = () => {
    R(0, 0, 96, 72, "#efe4cc"); R(0, 52, 96, 20, "#a8743f"); R(0, 52, 96, 2, "#c9955a");
    box(22, 22, 52, 30);
    // glue squeeze-out along the joint
    for (let k = 0; k < 7; k++) R(28 + k * 6, 36 + (k % 2), 3, 2, "#f6f0d8");
    clampBar(14, 28); clampBar(14, 44);
  };
  P.dented = () => {
    R(0, 0, 96, 72, "#efe4cc"); R(0, 52, 96, 20, "#a8743f"); R(0, 52, 96, 2, "#c9955a");
    box(22, 22, 52, 30);
    // half-moon dents where the steel jaws pressed in, circled
    [[23, 30], [23, 46], [72, 30], [72, 46]].forEach(([x, y]) => {
      E(x, y, 3, 4, "#7a5232"); E(x + (x < 48 ? 1 : -1), y - 1, 2, 2, "#5a3a20");
      c.strokeStyle = "#d9302a"; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2); c.stroke();
    });
    if (ACM.PixelFont) ACM.PixelFont.draw(c, "DENTS!", 48, 8, { align: "center", color: "#b83a2e" });
  };
  P.water = () => {
    R(0, 0, 96, 72, "#d8ecf2"); R(0, 52, 96, 20, "#7a5a3a"); E(30, 54, 18, 4, "#5a3e24");
    // a little sapling, a bit droopy
    R(29, 30, 2, 22, "#7a5232");
    [[22, 32, -1], [36, 30, 1], [24, 40, -1], [35, 39, 1]].forEach(([x, y, s]) => { E(x, y, 6, 3, "#7aa84a"); E(x + s, y - 1, 3, 1.5, "#a6c86a"); });
    // the watering can, tipped, with a stream of water
    can(56, 18, 1.4, true);
    for (let k = 0; k < 9; k++) R(44 - k * 1.6, 30 + k * 2.4, 2, 2, k % 2 ? "#7cc4e8" : "#b8e2f6");
  };
  function box(x, y, w, h) {
    R(x, y, w, h, WOOD[1]); R(x, y, w, 2, WOOD[3]); R(x, y + h - 2, w, 2, WOOD[0]);
    R(x + w / 2 - 1, y, 2, h, WOOD[0]);                       // the glue joint
    for (let i = 4; i < w - 4; i += 7) R(x + i, y + 6 + (i % 5), 4, 1, WOOD[0]);
  }
  function clampBar(x, y) {
    R(x, y, 68, 3, STEEL[2]); R(x, y, 68, 1, STEEL[3]);
    R(x, y - 6, 5, 15, "#2f6fb0"); R(x, y - 6, 1, 15, "#5a9ad8");          // fixed jaw
    R(x + 62, y - 6, 5, 15, "#2f6fb0"); R(x + 66, y - 2, 6, 7, "#d9b45a"); // sliding jaw + screw handle
  }
  function can(x, y, s, tipped) {
    c.save(); c.translate(x, y); c.scale(s, s); if (tipped) c.rotate(-0.45);
    R(-10, -6, 20, 14, "#3f8a5a"); R(-10, -6, 20, 2, "#6fbf85"); R(-10, 6, 20, 2, "#2a5e3c");
    R(-14, -10, 3, 12, "#2a5e3c"); R(-14, -10, 10, 2, "#2a5e3c");          // handle
    R(10, -2, 10, 3, "#3f8a5a"); R(19, -4, 3, 7, "#aeb8c2");                // spout + rose
    c.restore();
  }

  // ------------------------------------------------------------------ the moisture meter check
  function meterScene(cv, reads, n) {
    c = cv.getContext("2d"); c.imageSmoothingEnabled = false;
    R(0, 0, 320, 150, "#efe4cc"); R(0, 0, 320, 30, "#e2d4b4");
    for (let i = 0; i < 3; i++) {
      const y = 40 + i * 30;
      board(30, y, 260, 22, WOOD, true);
      sticker(60, y + 22, 8); sticker(160, y + 22, 8); sticker(260, y + 22, 8);
      if (i < n) {
        R(140, y + 8, 2, 4, "#2a1a0e"); R(150, y + 8, 2, 4, "#2a1a0e");            // pin holes
        R(112, y + 2, 58, 16, "rgba(255,255,255,0.85)");
        if (ACM.PixelFont) ACM.PixelFont.draw(c, reads[i] + "%", 141, y + 6, { align: "center", color: reads[i] <= 12 ? "#15803d" : reads[i] <= 16 ? "#a16207" : "#b83a2e" });
      } else if (i === n) {
        c.strokeStyle = "#f2c230"; c.lineWidth = 2; c.strokeRect(29, y - 1, 262, 24);
      }
    }
    // the meter itself, top right
    R(236, 4, 76, 24, "#2a2a2a"); R(240, 8, 46, 16, "#a6d0a0"); R(290, 8, 18, 16, "#e2b04a");
    if (ACM.PixelFont) {
      ACM.PixelFont.draw(c, n ? reads[n - 1] + "%" : "--", 263, 12, { align: "center", color: "#1e3a1e" });
      ACM.PixelFont.draw(c, "MOISTURE METER", 120, 10, { align: "center", color: "#5a3d24" });
    }
  }

  // ------------------------------------------------------------------ world drawing
  /* the drying stack beside the workshop: concrete blocks, layers of boards on stickers, a tin roof with
     stones on top. Empty, it's just the base and a bundle of stickers. */
  function drawStackAt(x, y, w, st, tick, big) {
    const prev = c;
    const base = y + 40;
    // blocks
    [x + 2, x + w / 2 - 6, x + w - 14].forEach((bx) => { R(bx, base, 12, 8, "#8a8f98"); R(bx, base, 12, 2, "#b0b5bc"); R(bx + 3, base + 3, 2, 3, "#5a5e64"); R(bx + 7, base + 3, 2, 3, "#5a5e64"); });
    R(x, base - 3, w, 3, "#7a5232");                                          // skids
    if (!st) {
      // a bundle of stickers and a sign
      for (let k = 0; k < 5; k++) sticker(x + 10 + k * 4, base - 13, 10);
      R(x + w - 20, base - 24, 2, 21, "#5a3a1c"); R(x + w - 30, base - 30, 24, 10, "#e8d9ae"); R(x + w - 30, base - 30, 24, 1, "#fff6dc");
      if (ACM.PixelFont) ACM.PixelFont.draw(c, "DRY", x + w - 18, base - 28, { align: "center", color: "#5a3d24" });
      return;
    }
    const layers = Math.max(3, Math.min(7, Math.ceil(st.n / 2)));
    const wood = ((ACM.LUMBER || []).find((l) => l.id === st.lid) || {}).id;
    const tone = /walnut/.test(wood || "") ? ["#3e281a", "#5e3d28", "#7a5236", "#9a6d4a"] : /cherry/.test(wood || "") ? ["#6a3424", "#a85a3c", "#c27a58", "#dc9a78"] : /oak/.test(wood || "") ? ["#6a4c28", "#b38b52", "#c9a26a", "#e0c08a"] : WOOD;
    let yy = base - 3;
    for (let k = 0; k < layers; k++) {
      [x + 6, x + w / 2 - 1, x + w - 9].forEach((sx) => sticker(sx, yy - 3, 3));
      yy -= 3;
      const cup = st.culled && k === layers - 1;
      board(x, yy - 5, w, 5, tone, true);
      if (cup) { R(x + 6, yy - 6, w - 12, 1, tone[0]); }
      yy -= 5;
    }
    // tin roof with stones
    R(x - 3, yy - 4, w + 6, 4, "#aeb8c2"); for (let k = 0; k < w + 6; k += 4) R(x - 3 + k, yy - 4, 1, 4, "#7c8692");
    E(x + 14, yy - 6, 4, 3, "#8a8f98"); E(x + w - 16, yy - 6, 5, 3, "#7a7f88");
    // a cupped board left on the ground if any were lost
    if (st.culled) { c.fillStyle = tone[1]; c.beginPath(); c.moveTo(x - 4, base + 10); c.quadraticCurveTo(x + 14, base + 2, x + 32, base + 10); c.lineTo(x + 32, base + 12); c.quadraticCurveTo(x + 14, base + 5, x - 4, base + 12); c.fill(); }
    // status tag: green when dry
    if (st.mc <= 12) { R(x + w - 10, yy + 2, 8, 10, "#3f9a4a"); R(x + w - 8, yy + 4, 4, 2, "#d0f0c0"); }
    c = prev;
  }
  function bubble(ctx, x, y, tick, icon) {
    const bob = Math.round(Math.sin(tick / 12) * 2);
    ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.fillRect(x - 8, y + 12 + bob, 16, 3);
    ctx.fillStyle = "#fff8e6"; ctx.fillRect(x - 9, y - 9 + bob, 18, 18); ctx.fillStyle = "#3a2616";
    ctx.fillRect(x - 9, y - 9 + bob, 18, 1); ctx.fillRect(x - 9, y + 8 + bob, 18, 1); ctx.fillRect(x - 9, y - 9 + bob, 1, 18); ctx.fillRect(x + 8, y - 9 + bob, 1, 18);
    ctx.fillStyle = "#fff8e6"; ctx.fillRect(x - 2, y + 9 + bob, 4, 3);
    if (icon === "drop") { ctx.fillStyle = "#3d8fd0"; ctx.beginPath(); ctx.moveTo(x, y - 6 + bob); ctx.quadraticCurveTo(x + 6, y + 1 + bob, x, y + 5 + bob); ctx.quadraticCurveTo(x - 6, y + 1 + bob, x, y - 6 + bob); ctx.fill(); ctx.fillStyle = "#cfeaff"; ctx.fillRect(x - 2, y - 1 + bob, 2, 2); }
    else { ctx.fillStyle = "#d9302a"; ctx.fillRect(x - 1, y - 6 + bob, 3, 8); ctx.fillRect(x - 1, y + 4 + bob, 3, 3); }
  }
  function drawStack(ctx, x, y, st, tick) {
    c = ctx;
    ctx.fillStyle = "rgba(20,12,6,0.25)"; ctx.beginPath(); ctx.ellipse(x + 48, y + 56, 52, 8, 0, 0, Math.PI * 2); ctx.fill();
    drawStackAt(x + 8, y + 8, 80, st, tick, false);
    const D = ACM.Daily;
    if (st && st.mc > 12 && D && D.keyOf(st.lastCheck || 0) !== D.today()) bubble(ctx, x + 48, y - 14, tick, "!");
  }
  function drawBroom(ctx, x, y, lvl, tick) {
    c = ctx;
    // leaning against the north wall
    ctx.save(); ctx.translate(x + 18, y - 26); ctx.rotate(0.22);
    R(0, 0, 3, 40, "#c9955a"); R(0, 0, 1, 40, "#e2b77c"); R(-5, 38, 13, 4, "#b83a2e"); R(-7, 42, 17, 12, "#d9b45a");
    for (let k = -6; k < 10; k += 2) R(k, 43, 1, 11, "#a8873a");
    ctx.restore();
    // dustpan
    R(x + 2, y + 18, 12, 8, "#3d6f9e"); R(x + 2, y + 18, 12, 2, "#6a9ac8"); R(x + 6, y + 13, 3, 6, "#2a4e72");
    if (lvl >= 45) bubble(ctx, x + 16, y - 40, tick, "!");
  }
  /* sawdust heaps on the workshop floor: more and bigger as the meter climbs, never on benches or machines.
     None of it moves, so it is drawn once into a layer and only redrawn when the level (rounded), the shop's bays
     or its machines change; drawing it fresh was several hundred rectangles every frame. */
  let dustLayer = null;
  function drawDust(ctx, state, lvl, tick) {
    const T = 32, z = ACM.Workshop ? ACM.Workshop.zones(state) : { west: true, east: true };
    const x0 = (z.west ? 4 : 10) + 1, x1 = (z.east ? 27 : 21) - 1, PAD = 40;
    const fx = x0 * T - PAD, fy = 6 * T - PAD, fw = (x1 - x0 + 1) * T + PAD * 2, fh = 11 * T + PAD * 2;
    const key = [Math.round(lvl), x0, x1, (ACM.Map.machines || []).filter((m) => (state.ownedTools || []).includes(m.tool)).map((m) => m.tool).join(",")].join("|");
    if (!dustLayer || dustLayer.key !== key) {
      const cv = dustLayer && dustLayer.cv.width === fw && dustLayer.cv.height === fh ? dustLayer.cv : document.createElement("canvas");
      cv.width = fw; cv.height = fh;
      const x = cv.getContext("2d"); x.imageSmoothingEnabled = false; x.clearRect(0, 0, fw, fh);
      x.translate(-fx, -fy);
      paintDust(x, state, Math.round(lvl));
      dustLayer = { cv, key };
    }
    ctx.drawImage(dustLayer.cv, fx, fy);
  }
  function paintDust(ctx, state, lvl) {
    c = ctx;
    const T = 32, z = ACM.Workshop ? ACM.Workshop.zones(state) : { west: true, east: true };
    const x0 = (z.west ? 4 : 10) + 1, x1 = (z.east ? 27 : 21) - 1;
    const M = ACM.Map, solid = new Set();
    (M.furniture || []).forEach((f) => { for (let yy = f.y; yy < f.y + f.h; yy++) for (let xx = f.x; xx < f.x + f.w; xx++) solid.add(xx + "," + yy); });
    (M.machines || []).forEach((m) => { if ((state.ownedTools || []).includes(m.tool)) for (let yy = m.y; yy < m.y + m.h; yy++) for (let xx = m.x; xx < m.x + m.w; xx++) solid.add(xx + "," + yy); });
    // a fine film across the floor, speckled so it reads as dust rather than a tint
    const a = Math.min(0.3, (lvl - 15) / 180), fx = x0 * T, fy = 6 * T, fw = (x1 - x0 + 1) * T, fh = 11 * T;
    if (a > 0) {
      ctx.fillStyle = `rgba(230,212,168,${a})`; ctx.fillRect(fx, fy, fw, fh);
      ctx.fillStyle = `rgba(250,238,206,${Math.min(0.8, a * 2)})`;
      const specks = Math.round(fw * fh / 900 * (lvl / 50));
      for (let i = 0; i < specks; i++) ctx.fillRect(fx + Math.floor(hash(i, 41, 5) * fw), fy + Math.floor(hash(i, 42, 5) * fh), 2, 1);
    }
    // drifts piled against the walls and under the benches, where a broom never quite reaches
    const drift = (x, y, w) => { for (let k = 0; k < w; k += 5) drawPile(ctx, x + k + hash(k, y, 45) * 3, y + 2 + hash(k, y, 46) * 2, 2 + hash(k, y, 44) * (1.5 + lvl / 22), k + y); };
    if (lvl >= 30) {
      drift(fx + 4, fy + 6, fw - 8);                                                   // along the north wall
      drift(fx + 4, fy + fh - 6, fw - 8);                                              // along the south wall
      (M.furniture || []).forEach((f) => { if (f.y >= 6 && f.x >= x0 - 1 && f.x <= x1) drift(f.x * T + 4, (f.y + f.h) * T + 3, f.w * T - 8); });
    }
    const n = Math.round(6 + (lvl - 20) * 0.75), heaps = [];
    for (let i = 0; i < n; i++) {
      const tx = x0 + Math.floor(hash(i, 11, 5) * (x1 - x0 + 1)), ty = 6 + Math.floor(hash(i, 12, 5) * 11);
      if (solid.has(tx + "," + ty)) continue;
      heaps.push({ x: tx * T + 6 + hash(i, 13, 5) * 20, y: ty * T + 12 + hash(i, 14, 5) * 16, r: 4 + hash(i, 15, 5) * (3 + lvl / 9), i });
    }
    heaps.sort((a, b) => a.y - b.y).forEach((hp) => drawPile(ctx, hp.x, hp.y, hp.r, hp.i));    // back to front, so nearer piles overlap
  }
  /* dust hanging in the air: a light haze and drifting motes over the workshop */
  function drawHaze(ctx, state, lvl, tick) {
    const gfx = ACM.Settings ? ACM.Settings.gfx() : "full";
    const T = 32, z = ACM.Workshop ? ACM.Workshop.zones(state) : { west: true, east: true };
    const x0 = (z.west ? 4 : 10) * T + T, x1 = (z.east ? 27 : 21) * T, y0 = 6 * T, y1 = 17 * T;
    ctx.fillStyle = `rgba(232,216,180,${Math.min(0.28, (lvl - 40) / 140)})`; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    const n = gfx === "off" ? 0 : Math.round((lvl - 40) * (gfx === "lite" ? 0.6 : 1.6));   // the drifting motes
    for (let i = 0; i < n; i++) {
      const px = x0 + ((hash(i, 1, 33) * (x1 - x0) + tick * (0.15 + hash(i, 2, 33) * 0.3)) % (x1 - x0));
      const py = y0 + ((hash(i, 3, 33) * (y1 - y0) + Math.sin(tick / 40 + i) * 6 + (y1 - y0)) % (y1 - y0));
      ctx.fillStyle = hash(i, 4, 33) > 0.5 ? "rgba(255,244,214,0.7)" : "rgba(214,190,140,0.6)";
      ctx.fillRect(Math.round(px), Math.round(py), hash(i, 5, 33) > 0.7 ? 3 : 2, 2);
    }
  }
  /* a red DO NOT OPERATE tag hung on a tagged-out machine */
  function drawTag(ctx, x, y, tick) {
    const sw = Math.round(Math.sin(tick / 20 + x) * 1.5);
    ctx.fillStyle = "#f2f2f2"; ctx.fillRect(x + 4, y, 1, 6);
    ctx.fillStyle = "#7a1f16"; ctx.fillRect(x + sw - 1, y + 5, 12, 15);
    ctx.fillStyle = "#d9302a"; ctx.fillRect(x + sw, y + 6, 10, 13);
    ctx.fillStyle = "#fff"; ctx.fillRect(x + sw + 2, y + 9, 6, 2); ctx.fillRect(x + sw + 2, y + 13, 6, 1); ctx.fillRect(x + sw + 2, y + 15, 4, 1);
    ctx.fillStyle = "#f2c230"; ctx.fillRect(x + sw + 4, y + 6, 2, 2);
  }
  /* a sapling that hasn't been watered in a while: dry soil, brown leaf tips and a water-drop bubble */
  function drawThirsty(ctx, t, tick) {
    const T = 32, x = t.tx * T, y = t.ty * T;
    ctx.fillStyle = "rgba(196,160,100,0.55)"; ctx.beginPath(); ctx.ellipse(x + 16, y + 26, 13, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#8a6a30"; [[6, 22], [24, 23], [13, 25]].forEach(([dx, dy]) => ctx.fillRect(x + dx, y + dy, 3, 1));       // cracks in dry soil
    ctx.fillStyle = "#a8803a"; ctx.fillRect(x + 9, y + 10, 2, 2); ctx.fillRect(x + 21, y + 8, 2, 2);                      // browning leaf tips
    bubble(ctx, x + 16, y - 26, tick, "drop");
  }
  /* watered today: dark damp soil and a glint or two */
  function drawWet(ctx, t, tick) {
    const T = 32, x = t.tx * T, y = t.ty * T;
    ctx.fillStyle = "rgba(60,40,24,0.4)"; ctx.beginPath(); ctx.ellipse(x + 16, y + 26, 12, 4, 0, 0, Math.PI * 2); ctx.fill();
    if ((tick >> 4) % 3 === 0) { ctx.fillStyle = "#cfeaff"; ctx.fillRect(x + 10, y + 24, 2, 1); ctx.fillRect(x + 20, y + 26, 1, 1); }
  }

  return { picture, meterScene, drawStack, drawBroom, drawDust, drawHaze, drawTag, drawThirsty, drawWet, can };
})();
