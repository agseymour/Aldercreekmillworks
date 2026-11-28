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

  /* ---------------------------------------------------------------- scenes: (c, t, working) */
  const SCENES = {
    table_saw(c, t, w) {
      backdrop(c);
      R(c, "#4a4f57", 40, 72, 120, 30); R(c, "#5a6068", 40, 72, 120, 3); R(c, STEELDD, 46, 100, 8, 8); R(c, STEELDD, 146, 100, 8, 8);
      c.save(); c.beginPath(); c.rect(0, 0, W, 66); c.clip(); blade(c, 100, 80, 30, t * 14, 28); c.restore();
      R(c, STEEL, 20, 66, 160, 6); R(c, "#dfe6ec", 20, 66, 160, 1);
      R(c, STEELDD, 112, 52, 4, 15);                                              // riving knife
      c.fillStyle = "rgba(190,230,250,0.22)"; c.fillRect(80, 30, 40, 14); R(c, STEELD, 80, 28, 40, 2); R(c, STEELD, 99, 20, 2, 8);   // guard (raised to show the blade)
      R(c, "#2a6aa8", 140, 56, 30, 10); R(c, "#4a8ac8", 140, 56, 30, 2);         // fence
      if (w) { const bx = 10 + sweep(t, 2.4) * 70; board(c, bx, 60, 70, 6, [100, 6]); dust(c, t, 92, 62, -1.2, 0.2, 18); }
    },
    mitre_saw(c, t, w) {
      backdrop(c);
      R(c, STEELDD, 30, 86, 140, 10); R(c, STEEL, 30, 80, 140, 7); R(c, "#dfe6ec", 30, 80, 140, 1); R(c, STEELD, 30, 66, 140, 4);  // base, table, fence
      const drop = w ? sweep(t, 1.8) * 14 : 0, cx = 100, cy = 54 + drop;
      R(c, STEELDD, 150, 30, 8, 52);                                              // post
      c.strokeStyle = STEELD; c.lineWidth = 6; c.beginPath(); c.moveTo(154, 34); c.lineTo(cx, cy); c.stroke();
      blade(c, cx, cy, 20, t * 16, 20);
      c.fillStyle = "rgba(120,130,140,0.7)"; c.beginPath(); c.arc(cx, cy, 24, Math.PI, Math.PI * 2); c.fill();   // upper guard
      R(c, RED, cx + 14, cy - 30, 18, 8); R(c, "#e05a4a", cx + 14, cy - 30, 18, 2);   // handle
      if (w) { board(c, 40, 74, 120, 6, [100, drop > 10 ? 6 : 0]); if (drop > 10) dust(c, t, 100, 78, 1, -0.3, 16); }
    },
    jointer(c, t, w) {
      backdrop(c);
      R(c, "#2f4f3d", 50, 76, 100, 28); R(c, STEEL, 20, 70, 76, 6); R(c, STEEL, 104, 68, 76, 6); R(c, "#dfe6ec", 20, 70, 76, 1); R(c, "#dfe6ec", 104, 68, 76, 1);
      R(c, STEELD, 20, 40, 160, 6);                                               // fence
      disc(c, STEELDD, 100, 74, 7);
      for (let i = 0; i < 3; i++) { const a = t * 20 + i * 2.094; R(c, "#e4eaf0", 100 + Math.cos(a) * 6 - 1, 74 + Math.sin(a) * 6 - 1, 2, 2); }
      c.fillStyle = YEL; c.beginPath(); c.moveTo(96, 62); c.lineTo(130, 62); c.lineTo(126, 68); c.lineTo(96, 68); c.fill();   // pork-chop guard
      if (w) { const bx = 10 + sweep(t, 2.6) * 90; board(c, bx, 62, 80, 6); dust(c, t, 100, 70, 0.4, 1, 12); R(c, "#e8d070", bx + 10, 54, 14, 8); R(c, "#e8d070", bx + 54, 54, 14, 8); }   // push blocks
    },
    planer(c, t, w) {
      backdrop(c);
      R(c, "#2a5a8a", 50, 36, 100, 40); R(c, "#4a8ac8", 50, 36, 100, 4); R(c, STEELDD, 56, 76, 88, 26); R(c, STEEL, 20, 74, 160, 4);
      [70, 130].forEach((rx) => { disc(c, STEELDD, rx, 72, 5); const a = t * 10; R(c, "#9aa4ae", rx + Math.cos(a) * 3 - 1, 72 + Math.sin(a) * 3 - 1, 2, 2); });
      R(c, STEELDD, 92, 24, 16, 12); R(c, "#7a6a5a", 94, 20, 12, 4);               // dust port
      disc(c, RED, 64, 50, 4);
      if (w) { const bx = 170 - sweep(t, 3) * 160; board(c, bx, 68, 80, 5); dust(c, t, 100, 22, 0.2, -1.4, 14); }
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
      const pulse = 1 + Math.sin(t * 3) * 0.06;
      c.fillStyle = "#c8c0b0"; c.beginPath(); c.ellipse(70, 36, 22 * pulse, 26 * pulse, 0, 0, Math.PI * 2); c.fill();   // filter bag
      c.fillStyle = "#e0d8c8"; c.beginPath(); c.ellipse(64, 30, 8, 12, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#8a8070"; c.beginPath(); c.ellipse(70, 84, 22, 14, 0, 0, Math.PI * 2); c.fill();   // collection bag
      R(c, "#3a5a8a", 56, 56, 28, 16); disc(c, STEELDD, 70, 64, 6);
      for (let i = 0; i < 4; i++) { const a = t * 18 + i * 1.571; R(c, "#9aa4ae", 70 + Math.cos(a) * 5 - 1, 64 + Math.sin(a) * 5 - 1, 2, 2); }   // impeller
      R(c, "#4a4f57", 84, 62, 100, 6);                                              // hose
      c.fillStyle = "#e9d3a4"; for (let i = 0; i < 14; i++) { const x = 184 - ((t * 70 + i * 13) % 100); c.fillRect(Math.round(x), 63 + (i % 3), 1, 1); }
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
  const MACHINES = { table_saw: 1, mitre_saw: 1, jointer: 1, planer: 1, band_saw: 1, dust_collector: 1, sawmachine: 1 };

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
    toolrack: { title: "Hand Tools", permit: null, does: "The workshop basics: the crosscut saw cuts across the grain, the back saw's stiff spine makes fine joinery cuts, chisels pare and chop joints, the framing square marks 90° lines, and the tape measure lays everything out.",
      stage: "Layout and joinery: measuring and marking come first in every project, and hand tools fit and finish the joints at the end.",
      dangers: ["Cuts from sharp edges (a dull tool slips and is more dangerous).", "Chisels driven toward the body or hand.", "Loose work moving under the tool."],
      safe: ["Clamp the work; keep both hands behind the cutting edge.", "Keep tools sharp and store them hanging, edges protected.", "Carry chisels and saws pointing down."],
      ppe: "Safety glasses." }
  };

  /* ---------------------------------------------------------------- animation in a window */
  function animate(cv, scene, opts) {
    const c = cv.getContext("2d"); c.imageSmoothingEnabled = false;
    const t0 = performance.now();
    const frame = () => {
      const ov = document.getElementById("modal-overlay");
      if (!document.body.contains(cv) || (ov && ov.classList.contains("hidden"))) { if (opts && opts.onGone) opts.onGone(); return; }
      const t = (performance.now() - t0) / 1000;
      SCENES[scene](c, t, opts ? opts.working : false, opts && opts.progress ? opts.progress(t) : null);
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

  function inspect(id, game) {
    const I = INFO[id]; if (!I) return;
    let permitLine = "";
    if (I.permit && ACM.Safety) {
      const ok = ACM.Safety.has(game, I.permit);
      permitLine = `<p class="insp-permit ${ok ? "ok" : ""}">${ok ? "✓ You hold the safety permit for this machine." : "You don't hold the permit yet: take the test at the Safety Permit Board in the schoolhouse."}</p>`;
    }
    game.openModal(I.title, `<div class="inspect"><canvas class="insp-cv" width="${W}" height="${H}"></canvas>
      <div class="insp-info">
        <h4>What it does</h4><p>${esc(I.does)}</p>
        <h4>Stage of production</h4><p>${esc(I.stage)}</p>
        <h4>Main dangers</h4><ul>${I.dangers.map((d) => `<li>${esc(d)}</li>`).join("")}</ul>
        <h4>Safe use</h4><ul>${I.safe.map((d) => `<li>${esc(d)}</li>`).join("")}</ul>
        <p class="insp-ppe"><strong>PPE:</strong> ${esc(I.ppe)}</p>${permitLine}
      </div></div>
      <div class="dialog-actions"><button class="btn-wood btn-sm" data-act="close" data-space>Done looking</button></div>`);
    const cv = document.querySelector("#modal-body .insp-cv");
    if (cv) animate(cv, id, { working: false });
  }

  /* a short moment of the tool in use, with the window rumbling; done() runs after (or if the window is closed) */
  function work(title, scene, secs, done, opts) {
    const game = ACM.Game;
    if (!game || !SCENES[scene]) { done(); return; }
    let finished = false;
    const finish = () => { if (finished) return; finished = true; stopNoise(); const box = document.getElementById("modal-box"); if (box) box.classList.remove("rumble", "rumble-hard"); done(); };
    game.openModal(title, `<div class="work-fx"><canvas class="insp-cv" width="${W}" height="${H}"></canvas>
      <div class="work-bar"><i></i></div><p class="work-step item-meta">${esc((opts && opts.steps && opts.steps[0]) || "")}</p></div>`);
    const box = document.getElementById("modal-box"); if (box) box.classList.add(MACHINES[opts && opts.sound || scene] ? "rumble-hard" : "rumble");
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
        if (t >= secs) { game.closeModal(); finish(); return false; }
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

  return { inspect, use, fabricate, mill, has: (id) => !!INFO[id], INFO };
})();
