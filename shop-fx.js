window.ACM = window.ACM || {};

/**
 * ACM.ShopFX: close-ups of shop machines and tools, drawn in code with a little motion.
 *   inspect(id)          a Tech Ed card: animated close-up, what it does, stage of production, main dangers,
 *                        safe use and PPE (machines in your workshop, Routledge's headsaw, the shed's hand tools)
 *   use(toolId, done)    a short "in use" moment after a Layout Bench step: the tool working, the window rumbling
 *   fabricate(job, done) the build itself: a few seconds of assembly, longer for harder pieces
 *   mill(done)           logs going through the saw when you mill them into boards
 */
ACM.ShopFX = (function () {
  const W = 200, H = 112;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const R = (c, col, x, y, w, h) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const disc = (c, col, cx, cy, r) => { c.fillStyle = col; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill(); };
  const STEEL = "#b8c2cc", STEELD = "#6d7884", STEELDD = "#3e4650", RED = "#c0392b", YEL = "#f2c230", WOOD = "#d4a46a", WOODD = "#9a6d3a";

  /* ---------------------------------------------------------------- drawing pieces */
  function backdrop(c) {
    R(c, "#3a2c22", 0, 0, W, H);
    for (let x = 0; x < W; x += 16) R(c, "#33261d", x, 0, 1, 80);
    R(c, "#5a4430", 0, 80, W, H - 80); R(c, "#2a1e16", 0, 80, W, 2);
  }
  function board(c, x, y, w, h, kerf) {
    R(c, WOOD, x, y, w, h); R(c, "#e6bf86", x, y, w, 1); R(c, WOODD, x, y + h - 1, w, 1);
    for (let i = 3; i < w - 3; i += 9) R(c, "#b8864e", x + i, y + 2 + (i % 3), 5, 1);
    if (kerf) R(c, "#5a3a1c", kerf[0], y, 1, Math.min(h, kerf[1]));
  }
  function blade(c, cx, cy, r, ang, teeth) {
    disc(c, STEELD, cx, cy, r + 2); disc(c, STEEL, cx, cy, r);
    c.fillStyle = STEELD;
    for (let i = 0; i < teeth; i++) {
      const a = ang + (i / teeth) * Math.PI * 2;
      c.save(); c.translate(cx, cy); c.rotate(a); c.fillRect(r - 1, -1.5, 4, 3); c.restore();
    }
    // expansion slots show the spin
    c.strokeStyle = STEELDD; c.lineWidth = 1;
    for (let i = 0; i < 3; i++) { const a = ang + i * 2.094; c.beginPath(); c.moveTo(cx + Math.cos(a) * r * 0.45, cy + Math.sin(a) * r * 0.45); c.lineTo(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8); c.stroke(); }
    disc(c, STEELDD, cx, cy, Math.max(2, r * 0.16)); disc(c, "#e4eaf0", cx - 1, cy - 1, 1);
  }
  function dust(c, t, sx, sy, vx, vy, n, col) {
    c.fillStyle = col || "#e9d3a4";
    for (let i = 0; i < n; i++) {
      const ph = (t * 1.6 + i * 0.137) % 1, spread = ((i * 37) % 11 - 5) / 5;
      const x = sx + (vx + spread * 6) * ph * 30, y = sy + (vy + spread * 2) * ph * 30 + 30 * ph * ph;
      c.fillRect(Math.round(x), Math.round(y), 1 + (i % 2), 1);
    }
  }
  const sweep = (t, period) => (Math.sin(t * Math.PI * 2 / period) + 1) / 2;
  /* 0 -> 1 -> 0, starting at rest. While working (prog = 0..1 over the few seconds the window is open) it runs
     exactly `cycles` full strokes, so the saw always goes down AND comes back up; when just looking, it repeats every `period` s. */
  /* 0 -> 1 and start again: stock fed through a machine one way only (it never backs out through the cutter).
     While working it runs `passes` full passes over the few seconds; when just looking, one pass every `period` s. */
  const feed = (t, period, prog, passes) => (prog != null ? (prog * passes) % 1 : (t % period) / period);
  let mitreAng = 0, mitreLast = 0;                    // the mitre saw blade's angle, so it can spin down and stop
  const swing = (t, period, prog, cycles) => (1 - Math.cos((prog != null ? prog * cycles : t / period) * Math.PI * 2)) / 2;

  /* ---------------------------------------------------------------- scenes: (c, t, working) */
  const SCENES = {
    table_saw(c, t, w, p) {
      backdrop(c);
      R(c, "#4a4f57", 40, 72, 120, 30); R(c, "#5a6068", 40, 72, 120, 3); R(c, STEELDD, 46, 100, 8, 8); R(c, STEELDD, 146, 100, 8, 8);
      c.save(); c.beginPath(); c.rect(0, 0, W, 66); c.clip(); blade(c, 100, 80, 30, t * 14, 28); c.restore();
      R(c, STEEL, 20, 66, 160, 6); R(c, "#dfe6ec", 20, 66, 160, 1);
      R(c, STEELDD, 112, 52, 4, 15);                                              // riving knife
      c.fillStyle = "rgba(190,230,250,0.22)"; c.fillRect(80, 30, 40, 14); R(c, STEELD, 80, 28, 40, 2); R(c, STEELD, 99, 20, 2, 8);   // guard (raised to show the blade)
      R(c, "#2a6aa8", 140, 56, 30, 10); R(c, "#4a8ac8", 140, 56, 30, 2);         // fence
      if (w) { const bx = -70 + feed(t, 2.4, p, 1) * 280, on = bx < 100 && bx + 70 > 100; board(c, bx, 60, 70, 6, on ? [100, 6] : null); if (on) dust(c, t, 92, 62, -1.2, 0.2, 18); }   // left to right past the blade
    },
    mitre_saw(c, t, w, p) {
      backdrop(c);
      R(c, STEELDD, 30, 86, 140, 10); R(c, STEEL, 30, 80, 140, 7); R(c, "#dfe6ec", 30, 80, 140, 1); R(c, STEELD, 30, 66, 140, 4);  // base, table, fence
      /* one cut: the spinning blade comes down through the board, the operator lets go of the trigger and waits
         at the bottom while the blade spins down, then raises the head with the blade stopped */
      const k = w ? (p != null ? Math.min(1, p) : (t % 3.2) / 3.2) : 0;
      const ease = (u) => u * u * (3 - 2 * u);
      const pos = k < 0.4 ? ease(k / 0.4) : k < 0.62 ? 1 : 1 - ease((k - 0.62) / 0.38);
      const spin = !w ? 1 : k < 0.42 ? 1 : k < 0.6 ? 1 - (k - 0.42) / 0.18 : 0;     // full speed, coasting down, stopped
      const now = performance.now(), dt = mitreLast ? Math.min(0.1, (now - mitreLast) / 1000) : 0; mitreLast = now;
      if (k < 0.02) mitreAng = mitreAng % (Math.PI * 2);
      mitreAng += dt * 16 * spin;
      const drop = pos * 14, cx = 100, cy = 54 + drop;
      R(c, STEELDD, 150, 30, 8, 52);                                              // post
      c.strokeStyle = STEELD; c.lineWidth = 6; c.beginPath(); c.moveTo(154, 34); c.lineTo(cx, cy); c.stroke();
      blade(c, cx, cy, 20, mitreAng, 20);
      c.fillStyle = "rgba(120,130,140,0.7)"; c.beginPath(); c.arc(cx, cy, 24, Math.PI, Math.PI * 2); c.fill();   // upper guard
      R(c, RED, cx + 14, cy - 30, 18, 8); R(c, "#e05a4a", cx + 14, cy - 30, 18, 2);   // handle
      if (w) { const cut = k > 0.3; board(c, 40, 74, 120, 6, cut ? [100, 6] : null); if (drop > 10 && spin > 0.3) dust(c, t, 100, 78, 1, -0.3, 16); }   // once cut, the kerf stays
    },
    jointer(c, t, w, p) {
      backdrop(c);
      R(c, "#2f4f3d", 50, 76, 100, 28); R(c, STEEL, 20, 70, 76, 6); R(c, STEEL, 104, 68, 76, 6); R(c, "#dfe6ec", 20, 70, 76, 1); R(c, "#dfe6ec", 104, 68, 76, 1);
      R(c, STEELD, 20, 40, 160, 6);                                               // fence
      disc(c, STEELDD, 100, 74, 7);
      for (let i = 0; i < 3; i++) { const a = t * 20 + i * 2.094; R(c, "#e4eaf0", 100 + Math.cos(a) * 6 - 1, 74 + Math.sin(a) * 6 - 1, 2, 2); }
      c.fillStyle = YEL; c.beginPath(); c.moveTo(96, 62); c.lineTo(130, 62); c.lineTo(126, 68); c.lineTo(96, 68); c.fill();   // pork-chop guard
      if (w) { const bx = -80 + feed(t, 2.6, p, 1) * 290; board(c, bx, 62, 80, 6); if (bx < 100 && bx + 80 > 100) dust(c, t, 100, 70, 0.4, 1, 12); R(c, "#e8d070", bx + 10, 54, 14, 8); R(c, "#e8d070", bx + 54, 54, 14, 8); }   // push blocks, left to right over the cutterhead
    },
    planer(c, t, w, p) {
      backdrop(c);
      R(c, "#2a5a8a", 50, 36, 100, 40); R(c, "#4a8ac8", 50, 36, 100, 4); R(c, STEELDD, 56, 76, 88, 26); R(c, STEEL, 20, 74, 160, 4);
      [70, 130].forEach((rx) => { disc(c, STEELDD, rx, 72, 5); const a = t * 10; R(c, "#9aa4ae", rx + Math.cos(a) * 3 - 1, 72 + Math.sin(a) * 3 - 1, 2, 2); });
      R(c, STEELDD, 92, 24, 16, 12); R(c, "#7a6a5a", 94, 20, 12, 4);               // dust port
      disc(c, RED, 64, 50, 4);
      if (w) { const bx = 200 - feed(t, 3, p, 1) * 290; board(c, bx, 68, 80, 5); if (bx < 150 && bx + 80 > 50) dust(c, t, 100, 22, 0.2, -1.4, 14); }   // the rollers carry it through one way
    },
    band_saw(c, t, w) {
      backdrop(c);
      R(c, "#2f4f3d", 70, 8, 20, 92); R(c, "#2f4f3d", 70, 8, 60, 10); R(c, "#2f4f3d", 70, 90, 60, 12);
      [[100, 22], [100, 90]].forEach(([wx, wy]) => { disc(c, STEELD, wx, wy, 16); disc(c, "#4a5a52", wx, wy, 13); for (let i = 0; i < 4; i++) { const a = t * 6 + i * 1.571; R(c, STEELD, wx + Math.cos(a) * 9 - 1, wy + Math.sin(a) * 9 - 1, 3, 3); } disc(c, STEELDD, wx, wy, 3); });
      R(c, STEEL, 115, 22, 2, 68);
      for (let y = 0; y < 68; y += 4) R(c, STEELDD, 117, 22 + ((y + t * 60) % 68), 1, 2);   // teeth racing down
      R(c, STEEL, 80, 70, 70, 4); R(c, "#dfe6ec", 80, 70, 70, 1);                   // table
      R(c, YEL, 112, 50, 8, 14);                                                     // blade guard
      if (w) { board(c, 120 - sweep(t, 3) * 30, 64, 50, 6); dust(c, t, 116, 72, 0.2, 0.8, 10); }
    },
    dust_collector(c, t) {
      backdrop(c);
      // a two-stage cyclone: dust-laden air comes in from the machines, spins down the cone, chips drop into the
      // clear bin and the cleaned air goes up through the motor and out the pleated filter
      const cx = 92;
      R(c, STEELDD, 70, 104, 44, 4); R(c, STEELDD, 74, 96, 4, 8); R(c, STEELDD, 106, 96, 4, 8);           // stand feet
      // clear collection bin with the sawdust pile growing (empties and starts again every 14 s)
      const fill = ((t % 14) / 14);
      R(c, "rgba(200,225,240,0.25)", 72, 70, 40, 28); R(c, "#9fb4c2", 72, 70, 40, 2); R(c, "#9fb4c2", 72, 70, 1, 28); R(c, "#9fb4c2", 111, 70, 1, 28); R(c, "#7a8a96", 72, 97, 40, 2);
      const ph = Math.round(3 + fill * 20);
      for (let x = 73; x < 111; x++) {                                                                         // a mounded pile, higher in the middle
        const bump = Math.round(Math.sin((x - 73) / 38 * Math.PI) * (2 + fill * 6)), top = 97 - ph - bump + Math.round(Math.sin(x * 1.7) * 0.8);
        R(c, "#c9a46a", x, top, 1, 97 - top); R(c, "#e2c48e", x, top, 1, 1);
        if ((x * 7) % 5 === 0) R(c, "#a8844e", x, top + 3 + (x % 4), 1, 1);
        if ((x * 11) % 9 === 0) R(c, "#f0dcb0", x, top + 6 + (x % 3), 2, 1);
      }
      R(c, "rgba(255,255,255,0.18)", 74, 72, 3, 24);                                                          // glint on the bin
      R(c, STEELD, 84, 66, 16, 5);                                                                            // drop tube
      // the cyclone cone, with chips spiralling down it
      c.fillStyle = STEEL; c.beginPath(); c.moveTo(cx - 22, 30); c.lineTo(cx + 22, 30); c.lineTo(cx + 6, 66); c.lineTo(cx - 6, 66); c.closePath(); c.fill();
      c.fillStyle = "#dfe6ec"; c.beginPath(); c.moveTo(cx - 22, 30); c.lineTo(cx - 16, 30); c.lineTo(cx - 3, 66); c.lineTo(cx - 6, 66); c.closePath(); c.fill();
      c.fillStyle = STEELD; c.beginPath(); c.moveTo(cx + 22, 30); c.lineTo(cx + 18, 30); c.lineTo(cx + 4, 66); c.lineTo(cx + 6, 66); c.closePath(); c.fill();
      for (let i = 0; i < 16; i++) {
        const k = (t * 0.5 + i / 16) % 1, rr = 20 * (1 - k) + 4, y = 32 + k * 34, a = t * 9 + i * 1.3 + k * 12;
        if (Math.sin(a) > -0.2) R(c, i % 3 ? "#d8b47a" : "#a8844e", cx + Math.cos(a) * rr, y, 2, 1);
      }
      R(c, STEELDD, cx - 24, 26, 48, 6); R(c, STEEL, cx - 24, 26, 48, 1);                                     // cyclone top ring
      // motor and impeller housing on top
      R(c, "#2a5a8a", cx - 14, 8, 28, 18); R(c, "#4a8ac8", cx - 14, 8, 28, 2); for (let y = 12; y < 24; y += 3) R(c, "#1a3a5a", cx - 12, y, 24, 1);
      R(c, STEELDD, cx - 6, 2, 12, 6); disc(c, RED, cx + 9, 20, 2);
      // the motor's cooling fan spinning
      for (let i = 0; i < 3; i++) { const a = t * 20 + i * 2.094; R(c, "#9aa4ae", cx + Math.cos(a) * 3 - 1, 4 + Math.sin(a) * 2, 2, 1); }
      // intake hose from the shop, with chips racing in
      R(c, "#3a3f46", cx + 22, 36, 90, 8); for (let x = cx + 26; x < 200; x += 6) R(c, "#2a2e34", x, 36, 1, 8);
      c.fillStyle = "#e9d3a4"; for (let i = 0; i < 16; i++) { const x = 198 - ((t * 80 + i * 11) % 86); c.fillRect(Math.round(x), 38 + (i % 4), 1 + (i % 2), 1); }
      // exhaust to the pleated filter cartridge, which puffs gently
      R(c, STEELD, cx - 40, 12, 26, 6);
      const puff = Math.sin(t * 3) * 1.5;
      R(c, "#d8d2c0", 20 - puff, 14, 26 + puff * 2, 64); for (let y = 16; y < 76; y += 3) R(c, "#b0a890", 20 - puff, y, 26 + puff * 2, 1);
      R(c, STEELDD, 18, 10, 30, 5); R(c, STEELDD, 18, 78, 30, 5); R(c, "#8a8070", 22, 83, 22, 6);             // filter caps and fine-dust bag
      R(c, "rgba(255,255,255,0.25)", 24, 16, 2, 60);
      // label: when the bin is nearly full a red tag appears, a reminder to empty it before it overflows
      if (fill > 0.8 && Math.floor(t * 3) % 2) { R(c, RED, 114, 74, 26, 10); R(c, "#ffffff", 117, 77, 20, 1); R(c, "#ffffff", 117, 80, 14, 1); }
    },
    sawmachine(c, t, w) {
      backdrop(c);
      R(c, "#4a4f57", 0, 84, W, 6); for (let x = 0; x < W; x += 12) R(c, "#33373e", x, 84, 2, 6);   // carriage track
      blade(c, 110, 52, 36, t * 8, 36);
      R(c, STEELDD, 106, 10, 8, 10); c.fillStyle = "rgba(120,130,140,0.65)"; c.beginPath(); c.arc(110, 52, 40, Math.PI * 1.05, Math.PI * 1.95); c.fill();
      const lx = w !== false ? 8 + sweep(t, 4) * 60 : 30;
      R(c, "#6a4426", lx, 58, 70, 24); R(c, "#7a5232", lx, 58, 70, 4); disc(c, "#d8b07a", lx + 70, 70, 12); disc(c, "#c49a5e", lx + 70, 70, 8); disc(c, "#a8804a", lx + 70, 70, 3);   // log
      R(c, STEELD, lx + 8, 82, 54, 4);                                              // carriage
      if (lx > 50) dust(c, t, 92, 70, -1, 0.4, 20, "#e2c690");
    },
    toolrack(c, t) {
      R(c, "#5a3a22", 0, 0, W, H); for (let x = 0; x < W; x += 10) R(c, "#4a3018", x, 0, 1, H);
      // hand tools hanging on pegs, with a slow glint sliding across the steel
      const g = (t * 40) % 260 - 30, glint = (x) => Math.abs(x - g) < 8;
      R(c, STEEL, 12, 14, 46, 18); R(c, "#7a4a2a", 58, 12, 14, 22); for (let i = 0; i < 46; i += 3) R(c, STEELD, 12 + i, 32, 2, 2);   // crosscut saw
      R(c, STEEL, 82, 18, 40, 12); R(c, "#c8902a", 82, 14, 40, 4); R(c, "#7a4a2a", 122, 14, 12, 18);   // back saw
      R(c, "#c8a070", 146, 12, 6, 30); R(c, STEELD, 140, 10, 18, 8);                // hammer
      R(c, "#7a4a2a", 20, 52, 6, 20); R(c, STEEL, 21, 72, 4, 16);                    // chisels
      R(c, "#7a4a2a", 32, 52, 6, 20); R(c, STEEL, 33, 72, 4, 12);
      R(c, STEEL, 56, 54, 4, 40); R(c, STEEL, 56, 90, 30, 4);                         // framing square
      R(c, YEL, 100, 60, 22, 22); disc(c, "#3a3a3a", 111, 71, 6);                     // tape measure
      R(c, "#c0392b", 140, 56, 10, 30); R(c, STEEL, 143, 86, 4, 14);                 // screwdriver
      c.fillStyle = "rgba(255,255,255,0.55)"; [[12, 14, 46, 2], [82, 18, 40, 2], [56, 54, 4, 40], [140, 10, 18, 2]].forEach(([x, y, ww, hh]) => { if (glint(x + ww / 2)) c.fillRect(x, y, ww, hh); });
    },
    jigsaw(c, t, w) {
      backdrop(c); R(c, "#7a5232", 20, 72, 160, 8); R(c, "#5a3a22", 30, 80, 6, 26); R(c, "#5a3a22", 164, 80, 6, 26);
      const prog = w ? Math.min(1, (t % 4) / 3.4) : 0.45, x = 40 + prog * 110, y = 64 - Math.sin(prog * Math.PI) * 10;
      board(c, 30, 64, 140, 8);
      c.strokeStyle = "#5a3a1c"; c.lineWidth = 1; c.beginPath(); c.moveTo(40, 64); for (let k = 0; k <= prog; k += 0.02) c.lineTo(40 + k * 110, 64 - Math.sin(k * Math.PI) * 10 + 4); c.stroke();
      const stroke = Math.sin(t * 40) * 2;
      R(c, STEEL, x - 1, y + 4 + stroke, 2, 12);                                  // blade going up and down
      R(c, "#2a8a8a", x - 16, y - 22, 34, 18); R(c, "#3aaaaa", x - 16, y - 22, 34, 2); R(c, "#2a8a8a", x - 12, y - 34, 26, 6); R(c, "#2a8a8a", x - 12, y - 34, 5, 14); R(c, "#2a8a8a", x + 9, y - 34, 5, 14);
      R(c, STEEL, x - 18, y - 4, 38, 4); R(c, RED, x - 6, y - 28, 4, 4);
      dust(c, t, x, y + 12, -0.4, 0.6, 12);
    },
    drill_press(c, t, w) {
      backdrop(c);
      R(c, STEELDD, 56, 98, 90, 8); R(c, STEEL, 96, 22, 8, 78); R(c, "#dfe6ec", 96, 22, 2, 78);
      R(c, "#2a5a8a", 66, 6, 70, 24); R(c, "#4a8ac8", 66, 6, 70, 3); R(c, "#1a3a5a", 66, 28, 70, 2);
      const feed = w ? sweep(t, 2.2) * 10 : 0;
      for (let i = 0; i < 3; i++) { const a = t * 1.2 + i * 2.094; c.strokeStyle = STEELD; c.lineWidth = 2; c.beginPath(); c.moveTo(140, 22); c.lineTo(140 + Math.cos(a) * 14, 22 + Math.sin(a) * 6); c.stroke(); disc(c, RED, 140 + Math.cos(a) * 14, 22 + Math.sin(a) * 6, 2); }
      R(c, STEELD, 76, 30 + feed, 14, 10); const a = Math.floor(t * 24) % 2; R(c, a ? STEEL : "#dfe6ec", 81, 40 + feed, 4, 18);   // spinning bit
      R(c, STEEL, 50, 70, 70, 5); R(c, "#dfe6ec", 50, 70, 70, 1); board(c, 56, 62, 56, 8);
      R(c, STEELDD, 52, 56, 10, 14); R(c, STEELDD, 106, 56, 10, 14);           // clamps
      if (feed > 5) dust(c, t, 83, 62, 0.6, -0.4, 12);
    },
    scroll_saw(c, t, w) {
      backdrop(c);
      R(c, "#a8781e", 30, 74, 150, 14); R(c, STEELDD, 40, 88, 10, 18); R(c, STEELDD, 160, 88, 10, 18);
      R(c, "#c8962a", 40, 14, 140, 10); R(c, "#c8962a", 168, 14, 12, 62); R(c, "#e6b850", 40, 14, 140, 2);
      R(c, STEEL, 20, 66, 100, 6); R(c, "#dfe6ec", 20, 66, 100, 1);
      const st = Math.sin(t * 36) * 3; R(c, "#e4eaf0", 52, 24 + st, 1, 46);
      R(c, YEL, 46, 40, 14, 6);                                                    // hold-down foot
      const k = w ? (t % 4) / 4 : 0.3, bx = Math.round(6 + k * 44);                // board fed left to right through the blade
      R(c, "#e6bf86", bx, 56, 48, 6); R(c, "#f0d0a0", bx, 56, 48, 1); R(c, "#c8864e", bx + 18, 56, 8, 3);
      R(c, "#7a5232", 53, 59, bx + 48 - 53, 1);                                    // the kerf left behind, out to the leading edge
      dust(c, t, 52, 66, 0, 0.5, 8);
    },
    belt_sander(c, t, w) {
      backdrop(c);
      R(c, "#2a5a8a", 30, 80, 140, 24); R(c, "#4a8ac8", 30, 80, 140, 3);
      R(c, STEELDD, 36, 10, 30, 70); R(c, "#a0522d", 40, 14, 22, 62);
      for (let i = 0; i < 12; i++) R(c, "#7a3e22", 41, 14 + ((i * 6 + t * 120) % 62), 20, 2);   // belt grit racing down
      disc(c, STEELDD, 128, 44, 32); disc(c, "#b5653a", 128, 44, 29);
      for (let i = 0; i < 10; i++) { const a = -t * 12 + i * 0.628; R(c, "#8a4a2a", 128 + Math.cos(a) * 20, 44 + Math.sin(a) * 20, 2, 2); }
      disc(c, STEELDD, 128, 44, 3);
      R(c, STEEL, 92, 76, 70, 5); R(c, "#dfe6ec", 92, 76, 70, 1);
      if (w) { const bx = 112 + Math.sin(t * 2) * 6; R(c, "#e6bf86", bx - 18, 60, 22, 16); dust(c, t, 128, 76, -0.2, 0.8, 16, "#c89a6a"); }
    },
    circular_saw(c, t, w, p) {
      backdrop(c); R(c, "#5a3a22", 30, 80, 8, 26); R(c, "#5a3a22", 162, 80, 8, 26);
      const x = w ? 30 + swing(t, 3, p, 1) * 100 : 80;                         // across the board and back
      board(c, 20, 66, 160, 10, [x + 30, 10]);
      blade(c, x + 30, 72, 18, t * 18, 18);
      c.fillStyle = YEL; c.beginPath(); c.arc(x + 30, 66, 22, Math.PI, Math.PI * 2); c.fill(); R(c, "#d8a020", x + 8, 62, 44, 4);
      R(c, STEELD, x + 4, 62, 54, 4); R(c, "#3a3a3a", x + 40, 34, 26, 8); R(c, "#3a3a3a", x + 58, 34, 8, 20); R(c, RED, x + 54, 42, 4, 6);
      dust(c, t, x + 12, 70, -1.2, -0.2, 16);
    },
    recip_saw(c, t, w, p) {
      backdrop(c);
      R(c, "#8a6a48", 110, 10, 16, 100); R(c, "#6a4a30", 110, 10, 2, 100);         // an old stud in the wall
      for (let y = 30; y < 100; y += 22) R(c, "#5a3a20", 112, y, 12, 2);
      const st = Math.sin(t * 30) * 5, y0 = w ? 30 + swing(t, 4, p, 1) * 50 : 55;                  // down through the stud and back up
      R(c, "#d9732b", 30, y0 - 8, 54, 16); R(c, "#f08a40", 30, y0 - 8, 54, 2); R(c, "#3a3a3a", 14, y0 - 10, 18, 22); R(c, RED, 26, y0 + 4, 4, 6);
      R(c, STEELD, 84, y0 - 6, 6, 12); R(c, STEEL, 90 + st, y0 - 2, 40, 4);
      for (let i = 0; i < 40; i += 3) R(c, STEELD, 90 + st + i, y0 + 2, 2, 1);
      dust(c, t, 116, y0, 0.3, 0.6, 14, "#d0b080");
    },
    brad_nailer(c, t, w) {
      backdrop(c); R(c, "#7a5232", 20, 76, 160, 8); board(c, 30, 66, 140, 10);
      const ph = (t * 1.4) % 1, x = 50 + Math.floor(t * 1.4) % 5 * 22;
      for (let i = 0; i < Math.floor(t * 1.4) % 5; i++) R(c, STEELDD, 52 + i * 22, 70, 2, 2);   // nail heads already set
      const kick = ph < 0.08 ? -3 : 0;
      R(c, "#c0392b", x - 6, 34 + kick, 30, 16); R(c, "#e05a4a", x - 6, 34 + kick, 30, 2); R(c, STEELDD, x - 2, 50 + kick, 6, 16); R(c, STEEL, x + 4, 50 + kick, 20, 4);
      R(c, "#3a3a3a", x + 22, 36 + kick, 8, 24);
      c.strokeStyle = YEL; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 26, 60); c.quadraticCurveTo(x + 50, 100, 190, 96); c.stroke();   // air hose
      if (ph < 0.08) { R(c, "#fff6c8", x - 6, 64, 3, 1); R(c, "#fff6c8", x + 8, 64, 3, 1); }
    },
    hand_router(c, t, w) {
      backdrop(c); R(c, "#7a5232", 20, 76, 160, 8);
      board(c, 30, 64, 140, 12);
      const x = w ? 40 + sweep(t, 3.5) * 110 : 95;
      R(c, "#a07040", 30, 64, Math.max(0, x - 30), 3);                              // routed profile along the edge
      R(c, "rgba(200,230,250,0.6)", x - 24, 54, 48, 8); R(c, STEELD, x - 24, 60, 48, 3);
      R(c, "#3a6a9a", x - 12, 18, 24, 36); R(c, "#5a8aba", x - 12, 18, 24, 3); for (let y = 24; y < 50; y += 5) R(c, "#2a5a8a", x - 10, y, 20, 1);
      disc(c, "#d9892b", x - 22, 40, 7); disc(c, "#d9892b", x + 22, 40, 7);
      const a = Math.floor(t * 30) % 2; R(c, a ? STEEL : "#dfe6ec", x - 2, 62, 4, 6);
      dust(c, t, x - 4, 66, -0.8, 0.2, 14);
    },
    router_table(c, t, w) {
      backdrop(c);
      R(c, "#7a5232", 40, 80, 120, 26); R(c, "#d8c8a0", 20, 70, 160, 10); R(c, "#f0e6c8", 20, 70, 160, 2);
      R(c, STEELD, 20, 52, 160, 18); R(c, STEEL, 20, 52, 160, 2); R(c, "#1c1c1c", 92, 54, 16, 16);   // fence with bit opening
      const a = Math.floor(t * 30) % 3; R(c, ["#dfe6ec", STEEL, STEELD][a], 96, 64, 8, 6);
      R(c, YEL, 60, 60, 18, 10); R(c, YEL, 122, 60, 18, 10);                         // featherboards
      // the stock only ever feeds right to left (against the bit's rotation): each board comes in from the right,
      // passes the bit and leaves on the left, then the next one starts
      if (w) {
        const bx = Math.round(230 - ((t % 3.2) / 3.2) * 260);
        board(c, bx - 40, 62, 50, 8); R(c, "#e8d070", bx - 10, 50, 14, 10);
        if (bx - 40 < 104 && bx + 10 > 96) dust(c, t, 100, 66, 0.6, -0.6, 12);   // chips fly only while wood is at the bit
      }
    },
    wood_lathe(c, t, w) {
      backdrop(c);
      R(c, STEELD, 10, 70, 180, 10); R(c, STEEL, 10, 70, 180, 2); R(c, STEELDD, 20, 80, 10, 26); R(c, STEELDD, 170, 80, 10, 26);
      R(c, "#3d4a42", 12, 26, 36, 44); R(c, "#566853", 12, 26, 36, 4); R(c, "#3d4a42", 156, 38, 30, 32); R(c, STEEL, 146, 50, 10, 6);
      // spinning maple blank: the stripes slide to show it turning
      R(c, "#d8b07a", 50, 36, 96, 34);
      for (let i = 0; i < 6; i++) { const yy = 36 + ((i * 6 + t * 90) % 34); R(c, "#b8864e", 50, Math.round(yy), 96, 2); }
      const shaped = w ? Math.min(1, (t % 6) / 5) : 0.5;
      c.fillStyle = "#3a2c22";   // the backdrop colour carves the bowl curve into the blank
      c.beginPath(); c.moveTo(50, 36); for (let x = 0; x <= 96; x += 4) c.lineTo(50 + x, 36 + (1 - Math.sin(x / 96 * Math.PI)) * 10 * shaped); c.lineTo(146, 36); c.fill();
      c.beginPath(); c.moveTo(50, 70); for (let x = 0; x <= 96; x += 4) c.lineTo(50 + x, 70 - (1 - Math.sin(x / 96 * Math.PI)) * 10 * shaped); c.lineTo(146, 70); c.fill();
      R(c, STEELD, 70, 74, 60, 4);                                                   // tool rest
      R(c, STEEL, 96, 60, 4, 16); R(c, "#7a4a2a", 96, 76, 4, 22);                     // gouge
      dust(c, t, 98, 62, 0.8, -0.8, 18, "#f0d8a8");
    },
    // hand tools in use (Layout Bench steps)
    saw(c, t) {
      backdrop(c); R(c, "#7a5232", 30, 72, 140, 8); R(c, "#5a3a22", 40, 80, 6, 26); R(c, "#5a3a22", 154, 80, 6, 26);
      const prog = Math.min(1, (t % 3) / 2.4), s = Math.sin(t * 9) * 18;
      board(c, 40, 64, 120, 8, [100, prog * 8]);
      c.save(); c.translate(100 + s, 62 - prog * 4); c.rotate(-0.35);
      R(c, STEEL, -40, -6, 60, 10); for (let i = -40; i < 20; i += 3) R(c, STEELD, i, 3, 2, 2); R(c, "#7a4a2a", 20, -9, 14, 14);
      c.restore(); dust(c, t, 100, 72, 0, 0.6, 12);
    },
    hammer(c, t) {
      backdrop(c); R(c, "#7a5232", 30, 72, 140, 8); board(c, 50, 64, 100, 8);
      const ph = (t * 1.6) % 1, down = ph < 0.25 ? ph / 0.25 : 1 - (ph - 0.25) / 0.75, nail = 6 - Math.floor(t * 1.6) % 4 * 1.5;
      R(c, STEELD, 99, 64 - nail, 2, nail);
      c.save(); c.translate(130, 30); c.rotate(-0.9 + down * 0.9); R(c, "#c8a070", -3, 0, 6, 40); R(c, STEELD, -12, 36, 24, 9); c.restore();
      if (ph < 0.06) { R(c, "#fff6c8", 92, 58, 4, 1); R(c, "#fff6c8", 104, 58, 4, 1); }
    },
    drill(c, t) {
      backdrop(c); R(c, "#7a5232", 30, 72, 140, 8); board(c, 50, 64, 100, 8);
      R(c, "#2e9b6a", 86, 18, 34, 18); R(c, "#4ab88a", 86, 18, 34, 3); R(c, "#2a2a2a", 98, 36, 12, 18); R(c, STEELDD, 100, 54, 8, 6);
      R(c, STEELD, 92, 22, 4, 10);
      const a = Math.floor(t * 20) % 2; R(c, a ? STEEL : STEELD, 102, 50, 4, 4); R(c, STEEL, 103, 56 + Math.sin(t) * 1, 2, 10);
      dust(c, t, 104, 66, 0, -0.5, 8);
    },
    screwdriver(c, t) {
      backdrop(c); R(c, "#7a5232", 30, 72, 140, 8); board(c, 50, 64, 100, 8);
      const a = Math.floor(t * 8) % 3; R(c, "#c0392b", 96, 22, 12, 26); R(c, a === 0 ? "#e05a4a" : "#a02a1e", 98 + a * 3, 24, 2, 22); R(c, STEEL, 100, 48, 4, 14);
      R(c, STEELD, 100, 62, 4, 2);
    },
    measure(c, t) {
      backdrop(c); R(c, "#7a5232", 30, 72, 140, 8); board(c, 40, 64, 120, 8);
      const ext = Math.min(1, (t % 2.4) / 1.4);
      R(c, YEL, 30, 58, 16, 14); disc(c, "#3a3a3a", 38, 65, 4); R(c, "#f2e070", 46, 62, 90 * ext, 3);
      for (let i = 0; i < 90 * ext; i += 6) R(c, "#3a3a3a", 46 + i, 62, 1, i % 12 === 0 ? 3 : 2);
      if (ext >= 1) { R(c, "#3a3a3a", 136, 60, 1, 10); R(c, "#c0392b", 132, 46, 3, 14); }   // pencil mark
    },
    assemble(c, t, w, p) {
      backdrop(c); R(c, "#7a5232", 20, 74, 160, 8); R(c, "#5a3a22", 30, 82, 8, 24); R(c, "#5a3a22", 162, 82, 8, 24);
      const k = p == null ? (t % 5) / 5 : p, gap = Math.max(0, 14 * (1 - Math.min(1, k * 2.2)));
      board(c, 50 - gap, 54, 46, 20); board(c, 104 + gap, 54, 46, 20); board(c, 50, 46, 100, 8);
      if (k > 0.45) { R(c, STEELD, 44, 40, 4, 40); R(c, STEELD, 152, 40, 4, 40); R(c, STEELD, 44, 40, 112, 4); R(c, RED, 96, 34, 8, 8); }   // clamp
      const tap = Math.sin(t * 10) > 0.6; c.save(); c.translate(160, 30); c.rotate(tap ? 0.2 : -0.3); R(c, "#c8a070", -3, 0, 6, 26); R(c, "#7a4a2a", -10, 22, 20, 10); c.restore();
      if (k > 0.7) dust(c, t, 100, 50, 0, -0.4, 10, "#f2e0b8");
    }
  };
  const USE = { tape_measure: "measure", framing_square: "measure", crosscut_saw: "saw", back_saw: "saw", japanese_back_saw: "saw", hammer: "hammer", cordless_drill: "drill", screwdriver: "screwdriver" };
  const MACHINES = { table_saw: 1, mitre_saw: 1, jointer: 1, planer: 1, band_saw: 1, dust_collector: 1, sawmachine: 1,
    jigsaw: 1, drill_press: 1, scroll_saw: 1, belt_sander: 1, circular_saw: 1, recip_saw: 1, brad_nailer: 1, hand_router: 1, router_table: 1, wood_lathe: 1 };

  /* ---------------------------------------------------------------- the Tech Ed cards */
  const INFO = {
    table_saw: { title: "Table Saw", permit: "tablesaw", does: "A spinning blade rises through a flat table. Boards slide along the rip fence to be cut to width (ripping), or across the blade with a mitre gauge or sled (crosscutting). With a dado set it also cuts grooves and joints.",
      stage: "Dimensioning: after jointing and planing, the table saw rips boards to their final width. It is also used for joinery such as dadoes and rabbets.",
      dangers: ["Kickback: a board pinched between the blade and fence is thrown back at the operator.", "Blade contact, especially on narrow rips.", "Flying chips and loud noise."],
      safe: ["Riving knife and guard on for every through-cut.", "Blade about 6 mm (1/4\") above the stock.", "Push stick for any rip narrower than 15 cm (6\").", "Stand to the side of the blade's line, never reach over a spinning blade, never cut freehand."],
      ppe: "Safety glasses, hearing protection, no gloves, loose sleeves or dangling hair." },
    mitre_saw: { title: "Mitre & Chop Saw", permit: "mitre", does: "A circular blade on a hinged arm swings down to crosscut boards to length. The table turns for mitre angles and the head tilts for bevels: picture frames, trim and square ends.",
      stage: "Cutting to length: rough parts are crosscut first, and final lengths and angled cuts are made near the end of dimensioning.",
      dangers: ["Hands too close to the blade's path.", "Short pieces caught and thrown.", "Raising the head before the blade stops."],
      safe: ["Hands at least 15 cm (6\") from the blade.", "Hold the work firmly against the fence; clamp short pieces.", "Let the blade reach full speed before cutting and stop before raising.", "Support both ends of long boards."],
      ppe: "Safety glasses and hearing protection." },
    jointer: { title: "Jointer", permit: "jointer", does: "A spinning cutterhead sits between two flat tables. Passing a board over it flattens one face, then squares one edge to that face.",
      stage: "Milling, step one: rough lumber is face-jointed and edge-jointed first, giving a flat face and a square edge to reference everything else from.",
      dangers: ["Hands passing over the cutterhead.", "Kickback when feeding against the grain or taking too deep a cut.", "Short boards tipping into the cutterhead."],
      safe: ["Never joint boards shorter than 30 cm (12\") or with loose knots.", "Use push blocks and keep both hands on the work.", "Light passes (1–2 mm); the guard must cover the cutterhead.", "Feed with the grain; never adjust the machine without the teacher."],
      ppe: "Safety glasses and hearing protection." },
    planer: { title: "Thickness Planer", permit: "planer", does: "Rollers feed a board under a spinning cutterhead that shaves the top face parallel to the bottom, bringing it to an even thickness.",
      stage: "Milling, step two: after jointing one face flat, the planer makes the opposite face parallel and brings the board to final thickness.",
      dangers: ["Boards ejected from the infeed.", "Pinch points at the feed rollers.", "Heavy chips and loud noise; snipe at the board ends."],
      safe: ["Feed jointed face down, with the grain, in light passes.", "Never feed boards shorter than 30 cm (12\") or look into the infeed while it runs.", "Stand to one side, not directly behind the board.", "Run the dust collector."],
      ppe: "Safety glasses and hearing protection." },
    band_saw: { title: "Band Saw", permit: "band", does: "A thin, continuous blade loops around two wheels. It cuts curves and shapes, and can resaw thick boards into thinner ones.",
      stage: "Shaping: curved parts such as rocker runners are cut on the band saw after the stock is milled; it also resaws boards during stock preparation.",
      dangers: ["Blade contact, with fingers in line with the blade.", "Round stock rolling and grabbing.", "A broken or wandering blade."],
      safe: ["Guard just above the work.", "Fingers at least 5 cm (2\") from the blade, never in line with it.", "Relief cuts for tight curves; push stick near the blade.", "Stay until the blade has stopped."],
      ppe: "Safety glasses and hearing protection." },
    dust_collector: { title: "Dust Collector", permit: null, does: "A fan pulls air through hoses connected to each machine, catching chips and fine dust at the source. The filter bag lets air out and keeps dust in.",
      stage: "Every machining stage: it runs whenever the jointer, planer and saws are cutting.",
      dangers: ["Fine wood dust is a health hazard and some hardwood dusts are carcinogens.", "Sawdust build-up is a fire risk.", "Full bags and static in plastic hoses."],
      safe: ["Turn it on before the machine and off after.", "Empty the bag before it's full and keep filters clean.", "Sweep with a brush, never with your hands."],
      ppe: "A dust mask for fine sanding dust." },
    sawmachine: { title: "Routledge's Headsaw", permit: null, does: "A huge circular blade at the sawmill. Logs ride on a carriage past the blade, which slices them into cants and rough boards.",
      stage: "Primary breakdown: log to rough (green) lumber. The boards are then stacked and dried in air or a kiln before they're milled flat and square.",
      dangers: ["Kickback and flying debris.", "Rolling logs and the moving carriage.", "Extreme noise."],
      safe: ["Only trained sawyers run the headsaw.", "Logs are held tight by carriage dogs.", "Lockout before any blade change or repair."],
      ppe: "Hard hat, safety glasses, hearing protection and steel-toed boots." },
    jigsaw: { title: "Jigsaw", permit: "jigsaw", does: "A narrow blade moves up and down very fast, cutting curves, circles and cut-outs in boards and plywood. It is light enough to bring to the work.",
      stage: "Rough shaping: cutting curved outlines and openings after layout, before the edges are sanded or routed.",
      dangers: ["The blade sticking out below the work.", "The saw bucking if the blade touches the wood when it starts.", "Cutting into something hidden underneath."],
      safe: ["Remove the battery or unplug to change blades.", "Clamp the work; keep your free hand out of the blade's path.", "Shoe flat on the wood, blade clear at the start; check what's below."],
      ppe: "Safety glasses." },
    drill_press: { title: "Drill Press", permit: "drillpress", does: "A motor spins a drill bit on a quill that you lower with the feed handles. Holes come out perfectly square to the table and can stop at an exact depth.",
      stage: "Joinery and hardware: dowel holes, Forstner pockets, axle holes and hinge cups after the parts are cut to size.",
      dangers: ["Work spinning with the bit if it isn't clamped.", "A chuck key left in the chuck flying out.", "Long hair or sleeves caught by the spindle."],
      safe: ["Clamp or hold small work in a vise; never by hand.", "Chuck key out before the switch goes on; unplug to change bits.", "Feed gently and stop if the work spins or the bit screams."],
      ppe: "Safety glasses; tie back hair, no gloves." },
    scroll_saw: { title: "Scroll Saw", permit: "scroll", does: "A very fine blade moves up and down through a small table. You turn the wood to follow tight curves, and you can thread the blade through a hole for inside cuts.",
      stage: "Detail shaping: puzzles, toys, fretwork and lettering after the stock is cut and flattened.",
      dangers: ["Fingers led into the blade while turning the work.", "A snapped blade.", "Small parts chattering if the hold-down is high."],
      safe: ["Fingers at least 5 cm (2\") from the blade, wood flat on the table.", "Hold-down foot just touching the work.", "Unplug to change blades; let the blade cut at its own pace."],
      ppe: "Safety glasses." },
    belt_sander: { title: "Stationary Belt & Disc Sander", permit: "sander", does: "An abrasive belt and a spinning disc shape and smooth wood quickly: rounding corners, truing end grain and fairing curves.",
      stage: "Shaping and finishing: after sawing, to bring edges to the line and smooth them before the finish goes on.",
      dangers: ["Skin and fingertips against the abrasive.", "Small parts grabbed and thrown, especially on the up-running side of the disc.", "Fine dust and noise."],
      safe: ["Start with the work clear; let it reach full speed.", "Use the down-running side of the disc and keep the table gap small.", "Never sand with a torn belt or missing guards; hold small parts in a jig."],
      ppe: "Safety glasses, hearing protection and a dust mask." },
    circular_saw: { title: "Portable Circular Saw", permit: "circular", does: "A hand-held saw with a circular blade and a spring guard. It breaks down long boards and plywood sheets where a table saw can't reach.",
      stage: "Breaking down stock: cutting long boards and sheets to rough size before final cuts in the shop.",
      dangers: ["Kickback if the kerf closes on the blade.", "A sticking guard leaving the blade exposed.", "Cutting the support or the cord underneath."],
      safe: ["Support both sides so the offcut falls clear.", "Full speed before the cut; blade depth just below the board.", "Wait for the blade to stop before putting it down; never carry it by the cord."],
      ppe: "Safety glasses and hearing protection." },
    recip_saw: { title: "Reciprocating Saw", permit: "recip", does: "A long blade pushes and pulls through almost anything: old framing, nailed boards and pipe. It is the renovation and demolition saw.",
      stage: "Renovation and tear-out: removing damaged wood before new parts are fitted.",
      dangers: ["The saw jumping if the shoe isn't against the work.", "Hidden nails, wires and pipes.", "Falling pieces as the cut finishes."],
      safe: ["Two hands, shoe pressed firmly against the wood.", "Check for wires, pipes and nails before cutting.", "Use the right blade length; support the piece being cut off."],
      ppe: "Safety glasses, hearing protection and gloves for handling rough demolition wood." },
    brad_nailer: { title: "Pneumatic Brad Nailer", permit: "nailer", does: "Compressed air from a compressor drives thin brad nails flush in one shot. It fastens trim, panels and siding quickly without hammer marks.",
      stage: "Assembly: fastening parts together once they're cut and fitted, often while glue sets.",
      dangers: ["A nail fired into a hand or another person.", "Nails glancing off knots or blowing out the side of a board.", "Air hose trips."],
      safe: ["Never point it at anyone; finger off the trigger until you're ready.", "Free hand at least 30 cm (12\") from the nose; avoid knots.", "Disconnect the air hose to load, clear jams or when you're finished."],
      ppe: "Safety glasses and hearing protection." },
    hand_router: { title: "Plunge Router", permit: "router", does: "A motor spins a cutting bit at over 20,000 RPM. Guided by a bearing or fence, it cuts decorative edges, grooves, dadoes and roundovers.",
      stage: "Joinery and edge detail: grooves for panels, then profiles and roundovers near the end before sanding.",
      dangers: ["The bit grabbing if fed the wrong way (a climb cut).", "A loose bit coming out of the collet.", "Chips thrown at the face; noise."],
      safe: ["Two hands, base flat, work clamped.", "Feed against the bit's rotation: left to right on an outside edge.", "Unplug before changing or adjusting the bit; start it clear of the wood."],
      ppe: "Safety glasses and hearing protection." },
    router_table: { title: "Router Table", permit: "routertable", does: "A router mounted upside down under a flat table with a fence. You move the wood past the bit, which is safer and more accurate for repeat cuts.",
      stage: "Joinery: rail-and-stile joints, raised panels and moulding after the parts are milled square.",
      dangers: ["Hands passing over the bit.", "Small parts pulled into the opening.", "Feeding the wrong way and the work being thrown."],
      safe: ["Hands never over the bit; use featherboards and push blocks.", "Feed right to left against the fence.", "Unplug before adjusting; start with the wood clear of the bit."],
      ppe: "Safety glasses and hearing protection." },
    wood_lathe: { title: "Wood Lathe", permit: "lathe", does: "Spins a block of wood between centres or on a faceplate while you shape it with gouges resting on a tool rest. It makes bowls, spindles, legs and handles.",
      stage: "Shaping: turning round parts from blanks rough-cut on the band saw, then sanding and finishing on the lathe.",
      dangers: ["A blank coming loose and flying off.", "A catch: the gouge digging in and being pulled down.", "Clothing or hair caught by the spinning work."],
      safe: ["Spin the work by hand first; start at the slowest speed.", "Never adjust the tool rest while it turns; keep it close to the work.", "Stand out of the line of fire when you switch on."],
      ppe: "Face shield over safety glasses, hearing protection, sleeves rolled up and hair tied back." },
    toolrack: { title: "Hand Tools", permit: null, does: "The workshop basics: the crosscut saw cuts across the grain, the back saw's stiff spine makes fine joinery cuts, chisels pare and chop joints, the framing square marks 90° lines, and the tape measure lays everything out.",
      stage: "Layout and joinery: measuring and marking come first in every project, and hand tools fit and finish the joints at the end.",
      dangers: ["Cuts from sharp edges (a dull tool slips and is more dangerous).", "Chisels driven toward the body or hand.", "Loose work moving under the tool."],
      safe: ["Clamp the work; keep both hands behind the cutting edge.", "Keep tools sharp and store them hanging, edges protected.", "Carry chisels and saws pointing down."],
      ppe: "Safety glasses." }
  };

  function iconScene(c, t, id) {
    backdrop(c);
    const ic = ACM.Icons && ACM.Icons.get("tool:" + id); if (!ic) return;
    const bob = Math.round(Math.sin(t * 2) * 3);
    c.fillStyle = "rgba(0,0,0,0.3)"; c.beginPath(); c.ellipse(100, 98, 30 - bob, 5, 0, 0, Math.PI * 2); c.fill();
    c.drawImage(ic, 68, 22 + bob, 64, 64);
    const g = ((t * 50) % 140) - 20; c.fillStyle = "rgba(255,255,255,0.18)"; c.fillRect(68 + g * 0.45, 22 + bob, 6, 64);
  }

  /* ---------------------------------------------------------------- animation in a window */
  /* The scenes are drawn in a 200 x 112 space but onto a canvas 4x that size, so the blocky art stays crisp and
     the small labels (the fire triangle, the moisture meter) are sharp instead of stretched and blurry. */
  const SS = 4;
  function animate(cv, scene, opts) {
    if (cv.width === W) { cv.width = W * SS; cv.height = H * SS; }
    const c = cv.getContext("2d"); c.imageSmoothingEnabled = false;
    const t0 = performance.now();
    const frame = () => {
      const ov = document.getElementById("modal-overlay");
      if (!document.body.contains(cv) || (ov && ov.classList.contains("hidden"))) { if (opts && opts.onGone) opts.onGone(); return; }
      const t = (performance.now() - t0) / 1000;
      c.setTransform(SS, 0, 0, SS, 0, 0);
      if (scene.indexOf("icon:") === 0) iconScene(c, t, scene.slice(5));
      else SCENES[scene](c, t, opts ? opts.working : false, opts && opts.progress ? opts.progress(t) : null);
      if (opts && opts.onFrame && opts.onFrame(t) === false) return;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  // a simple machine hum (or hand-tool rasp) on the game's audio context
  function noise(kind, secs) {
    const A = ACM.Audio; if (!A || !A.context || A.isMuted()) return () => {};
    const ac = A.context(); if (!ac) return () => {};
    const out = ac.createGain(); out.gain.value = 0; out.connect(ac.destination);
    const t = ac.currentTime, nodes = [];
    if (MACHINES[kind]) {
      const o = ac.createOscillator(); o.type = "sawtooth"; o.frequency.value = kind === "sawmachine" ? 70 : 110;
      const f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 500; o.connect(f); f.connect(out); o.start(); nodes.push(o);
      const o2 = ac.createOscillator(); o2.type = "triangle"; o2.frequency.value = 880; const g2 = ac.createGain(); g2.gain.value = 0.25; o2.connect(g2); g2.connect(out); o2.start(); nodes.push(o2);
      out.gain.linearRampToValueAtTime(0.06, t + 0.4); out.gain.setValueAtTime(0.06, t + Math.max(0.5, secs - 0.4)); out.gain.linearRampToValueAtTime(0.0001, t + secs);
    }
    const stop = () => { try { out.gain.cancelScheduledValues(ac.currentTime); out.gain.setValueAtTime(out.gain.value, ac.currentTime); out.gain.linearRampToValueAtTime(0.0001, ac.currentTime + 0.2); setTimeout(() => { nodes.forEach((n) => { try { n.stop(); } catch (e) {} }); out.disconnect(); }, 300); } catch (e) {} };
    setTimeout(stop, secs * 1000 + 100);
    return stop;
  }

  // any other tool: a card from its own description, shown in use (hand tools) or as a slowly turning icon
  function toolCard(id) {
    const tl = (ACM.TOOLS || []).find((x) => x.id === id); if (!tl) return null;
    const permit = (ACM.SAFETY || []).find((p) => p.need.includes(id));
    const gear = (tl.requiresSafety || []).map((g) => ((ACM.TOOLS || []).find((x) => x.id === g) || { name: g }).name);
    return { title: tl.name, permit: permit ? permit.id : null, does: tl.desc,
      stage: tl.category === "safety" ? "Every stage: safety gear goes on before the work starts and stays on until the shop is quiet." : tl.category === "forestry" ? "Harvest: before milling, trees are felled and bucked into logs at your woodlot." : "Layout and assembly: measuring and marking at the start, fitting and fastening at the end.",
      dangers: [tl.category === "safety" ? "Gear that is damaged, missing or worn wrong doesn't protect you." : "Slips, pinched fingers and cuts when the work isn't held firmly."],
      safe: [tl.curriculumNote], ppe: gear.length ? gear.join(", ") + "." : "None needed beyond normal shop clothing.", scene: USE[id] || "icon:" + id };
  }
  function inspect(id, game, back) {
    const I = INFO[id] || toolCard(id); if (!I) return;
    const scene = I.scene || id;
    let permitLine = "";
    if (I.permit && ACM.Safety) {
      const ok = ACM.Safety.has(game, I.permit);
      permitLine = `<p class="insp-permit ${ok ? "ok" : ""}">${ok ? "✓ You hold the safety permit for this machine." : "You don't hold the permit yet: take the test at the Safety Permit Board in the schoolhouse."}</p>`;
    }
    const sec = (h, v) => `<h4>${esc(h)}</h4>` + (Array.isArray(v) ? `<ul>${v.map((d) => `<li>${esc(d)}</li>`).join("")}</ul>` : `<p>${esc(v)}</p>`);
    const body = I.sections ? I.sections.map(([h, v]) => sec(h, v)).join("") + (I.tag ? `<p class="insp-ppe">${esc(I.tag)}</p>` : "") : null;
    game.openModal(I.title, `<div class="inspect"><canvas class="insp-cv" width="${W}" height="${H}"></canvas>
      <div class="insp-info">${body != null ? body + "</div></div>" : `
        <h4>What it does</h4><p>${esc(I.does)}</p>
        <h4>Stage of production</h4><p>${esc(I.stage)}</p>
        <h4>Main dangers</h4><ul>${I.dangers.map((d) => `<li>${esc(d)}</li>`).join("")}</ul>
        <h4>Safe use</h4><ul>${I.safe.map((d) => `<li>${esc(d)}</li>`).join("")}</ul>
        <p class="insp-ppe"><strong>PPE:</strong> ${esc(I.ppe)}</p>${permitLine}
      </div></div>`}
      <div class="dialog-actions">${back ? `<button class="btn-wood btn-sm insp-back" data-space>← Back</button>` : `<button class="btn-wood btn-sm" data-act="close" data-space>Done looking</button>`}</div>`);
    const bk = document.querySelector("#modal-body .insp-back"); if (bk) bk.onclick = back;
    const cv = document.querySelector("#modal-body .insp-cv");
    if (cv) animate(cv, scene, { working: !INFO[id] });
  }

  /* a short moment of the tool in use, with the window rumbling; done() runs after (or if the window is closed) */
  function work(title, scene, secs, done, opts) {
    const game = ACM.Game;
    if (!game || !SCENES[scene]) { done(); return; }
    let finished = false;
    // the window can't be closed until the work is done (no skipping the build with Esc or the X)
    const finish = () => { if (finished) return; finished = true; api.locked = false; stopNoise(); const box = document.getElementById("modal-box"); if (box) box.classList.remove("rumble", "rumble-hard", "fx-locked"); done(); };
    game.openModal(title, `<div class="work-fx"><canvas class="insp-cv" width="${W}" height="${H}"></canvas>
      <div class="work-bar"><i></i></div><p class="work-step item-meta">${esc((opts && opts.steps && opts.steps[0]) || "")}</p></div>`);
    const box = document.getElementById("modal-box"); if (box) box.classList.add(MACHINES[opts && opts.sound || scene] ? "rumble-hard" : "rumble", "fx-locked");
    api.locked = true;
    const stopNoise = noise(opts && opts.sound || scene, secs);
    if (!(opts && opts.quiet) && !MACHINES[opts && opts.sound || scene] && ACM.Audio) ACM.Audio.sfx("chop");
    const cv = document.querySelector("#modal-body .insp-cv"), bar = document.querySelector("#modal-body .work-bar i"), step = document.querySelector("#modal-body .work-step");
    animate(cv, scene, {
      working: true,
      progress: (t) => Math.min(1, t / secs),
      onGone: finish,
      onFrame: (t) => {
        const k = Math.min(1, t / secs);
        if (bar) bar.style.width = (k * 100).toFixed(1) + "%";
        if (step && opts && opts.steps) step.textContent = opts.steps[Math.min(opts.steps.length - 1, Math.floor(k * opts.steps.length))];
        if (!MACHINES[scene] && ACM.Audio && Math.floor(t * 2.2) !== Math.floor((t - 0.017) * 2.2) && scene !== "measure") ACM.Audio.sfx("chop");
        if (t >= secs) { api.locked = false; game.closeModal(); finish(); return false; }
      }
    });
  }

  function use(toolId, done) {
    const scene = MACHINES[toolId] ? toolId : USE[toolId];
    if (!scene) { done(); return; }
    const t = (ACM.TOOLS || []).find((x) => x.id === toolId), name = t ? t.name : "tool";
    const secs = scene === "measure" ? 1.2 : MACHINES[toolId] ? 2.4 : 1.8;
    work(scene === "measure" ? "Marking out: " + name : "Using the " + name, scene, secs, done, { steps: [scene === "measure" ? "Measure twice..." : MACHINES[toolId] ? "Feeding the stock through..." : "Working..."] });
  }

  // building a piece takes a few seconds: 5 s for Tier 1, two more for each tier above
  function fabricate(job, done) {
    const secs = 3 + 2 * Math.max(1, Math.min(5, job.tier || 1));
    work("Building: " + job.title, "assemble", secs, done, { steps: ["Dry-fitting the parts...", "Gluing and clamping...", "Driving the fasteners...", "Sanding smooth...", "Final check..."] });
  }

  function mill(done) {
    work("Milling the log", "sawmachine", 3, done, { steps: ["Loading the log...", "Slicing off the slab...", "Sawing boards..."] });
  }

  // other modules (ACM.Nature) add their own close-ups: register(id, info, scene(c, t)) with info.sections
  function register(id, info, scene) { INFO[id] = info; if (scene) SCENES[id] = scene; }
  const draw = { W, H, R, disc, backdrop, board, dust, sweep, blade };
  const api = { register, draw, locked: false, inspect, use, fabricate, mill, has: (id) => !!INFO[id], canInspect: (id) => !!(INFO[id] || toolCard(id)), INFO };
  return api;
})();
