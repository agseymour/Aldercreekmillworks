window.ACM = window.ACM || {};

/**
 * ACM.SetupGames: getting the work set up before the tool runs.
 *
 *  - orient(game, tid, done): at the jointer, planer, table saw or mitre saw, set the board down the right way
 *    before feeding it. The player can flip the board over or turn it end for end, then feed it. Exactly one of
 *    the four ways is right, and the picture always follows the board (flipping turns a cupped face over AND
 *    reverses the grain slope / swaps edges; turning end for end only reverses the grain / swaps edges).
 *      jointer   : hollow (cupped) face down; grain lines climb toward the end that goes in first
 *      planer    : the flat, jointed face down; grain lines slope down toward the end that goes in first
 *      table saw : straight (jointed) edge against the fence; hollow face down
 *      mitre saw : straight edge against the fence; hollow face down
 *  - drill(game, lumber, done): before pilot holes, measure the screw's solid core on a magnified ruler and pick
 *    the bit from the drill index. Hardwood: the bit matches the core. Softwood: one size (1/64") smaller.
 *
 * done({ wrong }) runs once the player gets it right; wrong = how many wrong tries came first.
 * wantsOrient / wantsDrill: the first time at each machine (and the first pilot holes) always play; after that,
 * now and then, so it doesn't slow every build down.
 */
ACM.SetupGames = (function () {
  const W = 440, H = 200;
  const BG = "#d9c8a0", WOOD = "#c99a5e", WOOD_D = "#9c6f3c", WOOD_E = "#7a5230", STEEL = "#8b96a3", STEEL_D = "#5a6470", INK = "#3a2a1c";
  const rnd = (n) => Math.floor(Math.random() * n);
  const sfx = (n) => { if (ACM.Audio) ACM.Audio.sfx(n); };
  const S = () => ACM.Game && ACM.Game.state;

  function memo() {
    const s = S(); if (!s) return { orient: {}, drill: 0 };
    s.setupGames = s.setupGames || { orient: {}, drill: 0 };
    return s.setupGames;
  }

  /* ================================================================ 1. orient the board */
  const MACH = {
    jointer: {
      view: "side", title: "Set the board on the jointer", lead: "up",
      rules: ["Hollow (cupped) face <strong>down</strong>, so it rests steady on both edges.",
        "The jointer cuts the <strong>bottom</strong> face: the grain lines should <strong>climb toward the end that goes in first</strong>."],
      badFace: "Cupped face up, the board rocks on its hump: the jointer can't flatten it, and a rocking board can slip toward the knives. Hollow face down.",
      badSecond: "Against the grain! The knives would dig under the fibres and tear chunks out. On the jointer the grain lines should climb toward the end going in first."
    },
    planer: {
      view: "side", title: "Set the board in the planer", lead: "down",
      rules: ["The face you flattened on the jointer (pencil squiggle) goes <strong>down</strong> on the bed. The planer copies whatever is underneath.",
        "The planer cuts the <strong>top</strong> face: the grain lines should <strong>slope down toward the end that goes in first</strong>."],
      badFace: "The rough, cupped face is down, so the planer just copies the cup onto the top. Put the flat (jointed) face down on the bed.",
      badSecond: "Against the grain! The knives would lift the fibres and leave tear-out. In the planer the grain lines should slope down toward the end going in first."
    },
    table_saw: {
      view: "top", fence: "side", title: "Set the board at the table saw",
      rules: ["The straight, jointed edge rides <strong>against the fence</strong>.",
        "Hollow (cupped) face <strong>down</strong>, so the board can't rock onto the blade."],
      badFace: "Cupped face up, the board rocks on its hump and can close on the blade. Hollow face down.",
      badSecond: "The wavy edge is on the fence, so the board would wander and pinch the blade: that's how kickback starts. The straight edge rides the fence."
    },
    mitre_saw: {
      view: "top", fence: "back", title: "Set the board at the mitre saw",
      rules: ["The straight edge goes <strong>against the fence</strong>.",
        "Hollow (cupped) face <strong>down</strong>, so the board sits still while you cut."],
      badFace: "Cupped face up, the board rocks as the blade comes down and can pinch it. Hollow face down.",
      badSecond: "The bowed edge is on the fence, so the board touches it at one spot and pivots into the blade. Straight edge against the fence."
    }
  };

  function wantsOrient(game, tid) {
    if (!MACH[tid]) return false;
    return !memo().orient[tid] || Math.random() < 0.5;
  }

  /* a board in end view: w x h, cupped (sag px). hollowDown: the hollow faces down. flat: draw "flat" face instead
     of the hollow (the planer: one flat, pencil-marked face and one cupped face) */
  function endView(c, x, y, w, h, hollowDown, planer) {
    const sag = 6;
    c.fillStyle = "rgba(255,255,255,0.45)"; c.fillRect(x - 8, y - 22, w + 16, h + 40);
    c.fillStyle = INK; c.font = "bold 9px sans-serif"; c.textAlign = "center"; c.fillText("END VIEW", x + w / 2, y - 10);
    c.beginPath();
    if (planer) {
      // flat face on one side (pencil-marked), cupped face on the other
      const flatDown = hollowDown;
      if (flatDown) { c.moveTo(x, y + h); c.lineTo(x + w, y + h); c.lineTo(x + w, y + sag); c.quadraticCurveTo(x + w / 2, y + sag * 2.4, x, y + sag); }
      else { c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w, y + h - sag); c.quadraticCurveTo(x + w / 2, y + h - sag * 2.4, x, y + h - sag); }
    } else if (hollowDown) {   // ⌒ shape: edges down, middle up
      c.moveTo(x, y + sag); c.quadraticCurveTo(x + w / 2, y - sag, x + w, y + sag); c.lineTo(x + w, y + h + sag / 2); c.quadraticCurveTo(x + w / 2, y + h - sag * 1.5, x, y + h + sag / 2);
    } else {                   // ⌣ shape: middle down
      c.moveTo(x, y - sag / 2); c.quadraticCurveTo(x + w / 2, y + sag * 1.5, x + w, y - sag / 2); c.lineTo(x + w, y + h - sag); c.quadraticCurveTo(x + w / 2, y + h + sag, x, y + h - sag);
    }
    c.closePath(); c.fillStyle = WOOD; c.fill(); c.strokeStyle = WOOD_E; c.lineWidth = 2; c.stroke();
    // growth rings on the end grain
    c.save(); c.clip(); c.strokeStyle = "rgba(122,82,48,0.5)"; c.lineWidth = 1;
    // a board cups away from the tree's centre, so the rings curve around the rounded (not the hollow) face
    const pithAbove = hollowDown !== !!planer;
    for (let r = 14; r < 90; r += 9) { c.beginPath(); c.arc(x + w / 2, pithAbove ? y - 30 : y + h + 30, r + 20, 0, Math.PI * 2); c.stroke(); }
    c.restore();
    if (planer) {   // pencil "flat" squiggle on the flat face
      const fy = hollowDown ? y + h - 5 : y + 5;
      c.strokeStyle = "#333"; c.lineWidth = 1.5; c.beginPath();
      for (let i = 0; i <= 6; i++) c.lineTo(x + w / 2 - 15 + i * 5, fy + (i % 2 ? -3 : 3));
      c.stroke();
    }
    // the table it would sit on
    c.fillStyle = STEEL_D; c.fillRect(x - 6, y + h + (planer && hollowDown ? 0 : sag / 2) + 1, w + 12, 3);
    c.textAlign = "left";
  }

  /* the side of a board with slanted grain lines. rises: the lines climb toward the right (the end going in first) */
  function sideBoard(c, x, y, w, h, rises) {
    c.fillStyle = WOOD; c.fillRect(x, y, w, h);
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    c.strokeStyle = WOOD_D; c.lineWidth = 2;
    for (let i = -6; i < 16; i++) {
      const x0 = x + i * 18;
      c.beginPath();
      if (rises) { c.moveTo(x0, y + h); c.lineTo(x0 + 60, y); } else { c.moveTo(x0, y); c.lineTo(x0 + 60, y + h); }
      c.stroke();
    }
    c.restore();
    c.strokeStyle = WOOD_E; c.lineWidth = 2; c.strokeRect(x, y, w, h);
  }

  /* a board seen from above with one straight (pencil-ticked) edge and one wavy edge. straightLow: the straight
     edge is at the bottom of the picture (y + h); otherwise at the top */
  function topBoard(c, x, y, w, h, straightLow) {
    const wave = (yy, s) => { for (let i = 0; i <= 40; i++) { const xx = x + (w * i) / 40; c.lineTo(xx, yy + s * (3 + 3 * Math.sin(i * 0.5) + 4 * Math.sin((i / 40) * Math.PI))); } };
    c.beginPath();
    if (straightLow) { c.moveTo(x, y + 4); wave(y, 1); c.lineTo(x + w, y + h); c.lineTo(x, y + h); }
    else { c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w, y + h - 4); for (let i = 40; i >= 0; i--) { const xx = x + (w * i) / 40; c.lineTo(xx, y + h - (3 + 3 * Math.sin(i * 0.5) + 4 * Math.sin((i / 40) * Math.PI))); } }
    c.closePath(); c.fillStyle = WOOD; c.fill();
    c.save(); c.clip(); c.strokeStyle = WOOD_D; c.lineWidth = 1.5;
    for (let k = 1; k < 5; k++) { c.beginPath(); c.moveTo(x, y + (h * k) / 5); c.bezierCurveTo(x + w / 3, y + (h * k) / 5 - 4, x + (2 * w) / 3, y + (h * k) / 5 + 4, x + w, y + (h * k) / 5); c.stroke(); }
    c.restore();
    c.strokeStyle = WOOD_E; c.lineWidth = 2; c.stroke();
    // pencil ticks on the straight edge: "this edge is jointed"
    const sy = straightLow ? y + h - 7 : y + 7;
    c.strokeStyle = "#333"; c.lineWidth = 1.5;
    for (let k = 0; k < 4; k++) { const sx = x + 30 + k * (w - 60) / 3; c.beginPath(); c.moveTo(sx - 5, sy + (straightLow ? -4 : 4)); c.lineTo(sx, sy); c.lineTo(sx + 5, sy + (straightLow ? -4 : 4)); c.stroke(); }
  }

  function arrow(c, x, y, len, label) {
    c.strokeStyle = "#1f5e2e"; c.fillStyle = "#1f5e2e"; c.lineWidth = 3;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + len, y); c.stroke();
    c.beginPath(); c.moveTo(x + len + 8, y); c.lineTo(x + len - 2, y - 6); c.lineTo(x + len - 2, y + 6); c.closePath(); c.fill();
    if (label) { c.font = "bold 10px sans-serif"; c.textAlign = "left"; c.fillText(label, x, y - 7); }
  }

  function drawOrient(c, m, look, shake) {
    c.fillStyle = BG; c.fillRect(0, 0, W, H);
    c.save(); if (shake) c.translate(shake, 0);
    if (m.view === "side") {
      const planer = m === MACH.planer;
      if (planer) {
        c.fillStyle = STEEL; c.fillRect(20, 150, 300, 10);                            // bed
        c.fillStyle = STEEL_D; c.fillRect(200, 40, 110, 44);                          // head casting
        c.fillStyle = "#6c7682"; c.beginPath(); c.arc(250, 106, 17, 0, Math.PI * 2); c.fill();   // cutterhead
        c.fillStyle = "#454d57"; c.beginPath(); c.arc(214, 112, 9, 0, Math.PI * 2); c.fill();     // infeed roller
        c.fillStyle = INK; c.font = "9px sans-serif"; c.fillText("cutterhead (cuts the TOP)", 196, 34);
        sideBoard(c, 30, 124, 175, 26, look.rises);
      } else {
        c.fillStyle = STEEL; c.fillRect(20, 150, 180, 10); c.fillRect(240, 147, 80, 10);   // infeed / outfeed tables
        c.fillStyle = "#6c7682"; c.beginPath(); c.arc(220, 164, 15, 0, Math.PI * 2); c.fill();
        c.fillStyle = INK; c.font = "9px sans-serif"; c.fillText("cutterhead (cuts the BOTTOM)", 150, 192);
        sideBoard(c, 25, 124, 175, 26, look.rises);
      }
      arrow(c, 40, 100, 120, "FEED: this end goes in first");
      endView(c, 345, 40, 70, 18, look.faceDown, planer);
    } else if (m.fence === "side") {
      c.fillStyle = STEEL; c.fillRect(10, 30, 330, 160);                               // table
      c.fillStyle = "#3d444d"; c.fillRect(230, 92, 70, 4);                             // blade slot
      c.fillStyle = "#c33"; c.fillRect(240, 90, 50, 8);                                 // blade (from above)
      c.fillStyle = "#5c3b20"; c.fillRect(10, 140, 330, 12);                           // rip fence
      c.fillStyle = "#fff"; c.font = "bold 9px sans-serif"; c.fillText("RIP FENCE", 20, 149);
      c.fillStyle = INK; c.fillText("BLADE", 247, 85);
      topBoard(c, 30, 98, 190, 42, look.straightLow);
      arrow(c, 40, 20, 110, "");
      c.fillStyle = "#1f5e2e"; c.font = "bold 10px sans-serif"; c.fillText("FEED", 160, 24);
      endView(c, 355, 60, 70, 18, look.faceDown, false);
    } else {
      c.fillStyle = STEEL; c.fillRect(10, 40, 330, 130);
      c.fillStyle = "#5c3b20"; c.fillRect(10, 40, 330, 14);                            // fence at the back
      c.fillStyle = "#fff"; c.font = "bold 9px sans-serif"; c.fillText("FENCE", 20, 50);
      c.fillStyle = "#3d444d"; c.fillRect(214, 54, 6, 116);                            // kerf slot
      c.fillStyle = "#c33"; c.fillRect(212, 70, 10, 60);
      c.fillStyle = INK; c.fillText("BLADE", 226, 160);
      topBoard(c, 25, 54, 310, 44, !look.straightLow);    // here the fence is at the TOP of the board
      endView(c, 355, 70, 70, 18, look.faceDown, false);
    }
    c.restore();
  }

  function orient(game, tid, done) {
    const m = MACH[tid];
    if (!m) { done({ wrong: 0 }); return; }
    // start in one of the three wrong positions
    let st = { f: false, t: false };
    const pick = rnd(3);
    let ok0 = [{ a: false, b: true }, { a: true, b: false }, { a: false, b: false }][pick];   // a: face ok, b: second ok
    const faceOk = () => ok0.a !== st.f;
    const secondOk = () => ok0.b !== (st.f !== st.t);
    const look = () => {
      const a = faceOk(), b = secondOk();
      if (m.view === "side") return { faceDown: a, rises: m.lead === "up" ? b : !b };
      // table saw: fence below the board (straight edge low = ok). Mitre saw: fence above (drawn the other way round)
      return { faceDown: a, straightLow: b };
    };
    let wrong = 0, busy = false, shake = 0, raf = 0;
    game.openModal(m.title, `
      <p class="item-meta" style="margin:0 0 4px">Before the machine runs, set the board down the right way. <strong>Flip it over</strong> or <strong>turn it end for end</strong> until both rules are met, then feed it.</p>
      <ul class="sg-rules">${m.rules.map((r) => `<li>${r}</li>`).join("")}</ul>
      <canvas id="sg-cv" width="${W}" height="${H}" style="width:100%;max-width:${W}px;display:block;margin:6px auto;border:3px solid #8a5c3c;border-radius:8px;"></canvas>
      <p id="sg-msg" style="text-align:center;min-height:2.6em;font-weight:bold;margin:2px 0;"></p>
      <div class="dialog-actions" style="justify-content:center">
        <button class="btn-wood" id="sg-flip">⇅ Flip over</button>
        <button class="btn-wood" id="sg-turn">↔ Turn end for end</button>
        <button class="btn-brass" id="sg-go" data-space>Feed it ▶</button>
      </div>`);
    const cv = document.getElementById("sg-cv"), c = cv.getContext("2d"), msg = document.getElementById("sg-msg");
    const draw = () => drawOrient(c, m, look(), shake);
    const say = (t, good) => { msg.innerHTML = t; msg.style.color = good ? "#15803d" : good === false ? "#b91c1c" : INK; };
    const wobble = () => {
      let n = 0; cancelAnimationFrame(raf);
      const step = () => { if (!document.body.contains(cv)) return; n++; shake = n < 14 ? (n % 2 ? 4 : -4) : 0; draw(); if (n < 14) raf = requestAnimationFrame(step); };
      step();
    };
    draw();
    document.getElementById("sg-flip").onclick = () => { if (busy) return; st.f = !st.f; say(""); sfx("click"); draw(); };
    document.getElementById("sg-turn").onclick = () => { if (busy) return; st.t = !st.t; say(""); sfx("click"); draw(); };
    document.getElementById("sg-go").onclick = () => {
      if (busy) return;
      const a = faceOk(), b = secondOk();
      if (a && b) {
        busy = true; sfx("good");
        say(wrong ? "That's it. Set up right, the cut goes smoothly." : "Set up right the first time. Nicely done.", true);
        const mm = memo(); mm.orient[tid] = (mm.orient[tid] || 0) + 1;
        setTimeout(() => done({ wrong }), 900);
        return;
      }
      wrong++; sfx("bad"); wobble();
      say([!a ? m.badFace : "", !b ? m.badSecond : ""].filter(Boolean).join("<br>"), false);
    };
  }

  /* ================================================================ 2. pick the pilot-hole bit */
  const PX = 7;                                 // pixels per 1/64" in the magnified picture
  const SCREWS = [{ n: 6, core: 6, outer: 9 }, { n: 8, core: 8, outer: 11 }, { n: 10, core: 9, outer: 12 }];   // in 64ths of an inch
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const frac = (n) => { const g = gcd(n, 64); return `${n / g}/${64 / g}"`; };

  function wantsDrill() { return !memo().drill || Math.random() < 0.6; }

  function drawDrill(c, sc, bit) {
    c.fillStyle = BG; c.fillRect(0, 0, W, H);
    const cy = 100, x0 = 30, x1 = 300, core = sc.core * PX, outer = sc.outer * PX;
    // head
    c.fillStyle = "#b8a265"; c.fillRect(x0, cy - outer / 2 - 14, 18, outer + 28);
    c.fillStyle = "#8f7b45"; c.fillRect(x0 + 6, cy - 10, 6, 20);
    // threads: a zig-zag between the core and the outer diameter, top and bottom
    c.fillStyle = "#c9b67a";
    c.beginPath(); c.moveTo(x0 + 18, cy - core / 2);
    for (let x = x0 + 18, k = 0; x < x1 - 30; x += 9, k++) c.lineTo(x + 4.5, k % 2 ? cy - core / 2 : cy - outer / 2), c.lineTo(x + 9, cy - core / 2);
    c.lineTo(x1, cy); c.lineTo(x1 - 30, cy + core / 2);
    for (let x = x1 - 30, k = 0; x > x0 + 18; x -= 9, k++) c.lineTo(x - 4.5, k % 2 ? cy + core / 2 : cy + outer / 2), c.lineTo(x - 9, cy + core / 2);
    c.closePath(); c.fill(); c.strokeStyle = "#8f7b45"; c.lineWidth = 1; c.stroke();
    // the solid core, a little darker
    c.fillStyle = "#b8a265"; c.beginPath(); c.moveTo(x0 + 18, cy - core / 2); c.lineTo(x1 - 30, cy - core / 2); c.lineTo(x1, cy); c.lineTo(x1 - 30, cy + core / 2); c.lineTo(x0 + 18, cy + core / 2); c.closePath(); c.fill();
    // a bit held in front of the screw
    if (bit) {
      const bw = bit * PX;
      c.fillStyle = "rgba(90,100,112,0.92)"; c.fillRect(70, cy - bw / 2, 200, bw);
      c.strokeStyle = "rgba(200,210,220,0.8)"; c.lineWidth = 2;
      for (let x = 70; x < 270; x += 16) { c.beginPath(); c.moveTo(x, cy - bw / 2); c.lineTo(x + 12, cy + bw / 2); c.stroke(); }
      c.fillStyle = "#fff"; c.font = "bold 11px sans-serif"; c.textAlign = "center"; c.fillText(frac(bit), 170, cy + 4); c.textAlign = "left";
    }
    // guide lines from the core to the ruler
    c.strokeStyle = "#1d4ed8"; c.lineWidth = 1; c.setLineDash([4, 3]);
    [cy - core / 2, cy + core / 2].forEach((y) => { c.beginPath(); c.moveTo(x1 - 30, y); c.lineTo(372, y); c.stroke(); });
    c.setLineDash([]);
    c.fillStyle = "#1d4ed8"; c.font = "9px sans-serif"; c.fillText("core", x1 - 20, cy - core / 2 - 4);
    // the ruler, zero lined up with the top of the core, in 64ths
    const rx = 372, top = cy - core / 2 - 3 * PX, bot = cy + core / 2 + 3 * PX;
    c.fillStyle = "#f4e7b8"; c.fillRect(rx, top - 6, 60, bot - top + 12);
    c.strokeStyle = INK; c.strokeRect(rx, top - 6, 60, bot - top + 12);
    c.fillStyle = INK; c.font = "9px sans-serif";
    for (let k = -3; k <= sc.core + 3; k++) {
      const y = cy - core / 2 + k * PX, a = Math.abs(k);
      const len = a % 8 === 0 ? 22 : a % 4 === 0 ? 16 : a % 2 === 0 ? 11 : 6;
      c.fillRect(rx, Math.round(y), len, 1);
      if (k > 0 && k % 4 === 0) c.fillText(frac(k).replace('"', ""), rx + 26, y + 3);
      if (k === 0) c.fillText("0", rx + 26, y + 3);
    }
    c.font = "8px sans-serif"; c.fillText("1/64\" ticks", rx + 4, bot + 16);
    c.fillStyle = INK; c.font = "bold 10px sans-serif"; c.fillText(`#${sc.n} wood screw, magnified`, 30, 20);
  }

  function drill(game, lumber, done) {
    const sc = SCREWS[rnd(SCREWS.length)], hard = !!(lumber && lumber.hardwood);
    const answer = hard ? sc.core : sc.core - 1;
    const first = Math.max(4, answer - rnd(5)), sizes = [0, 1, 2, 3, 4].map((i) => first + i);
    const wood = lumber ? lumber.name.replace(/\s*\(.*\)$/, "") : "this wood";
    let bit = 0, wrong = 0, busy = false;
    game.openModal("Pick the pilot-hole bit", `
      <p class="item-meta" style="margin:0 0 4px">Pilot holes for <strong>#${sc.n} wood screws</strong> in <strong>${wood}</strong> (${hard ? "a hardwood" : "a softwood"}). Measure the screw's solid <strong>core</strong> on the ruler, then pick the bit from the drill index.</p>
      <ul class="sg-rules"><li><strong>Hardwood:</strong> the bit matches the core.</li><li><strong>Softwood:</strong> one size smaller (1/64" less), so the threads have more to grip.</li></ul>
      <canvas id="sg-cv" width="${W}" height="${H}" style="width:100%;max-width:${W}px;display:block;margin:6px auto;border:3px solid #8a5c3c;border-radius:8px;"></canvas>
      <p id="sg-msg" class="item-meta" style="text-align:center;min-height:2.6em;margin:2px 0;">Tap a bit to hold it in front of the screw: you should see the threads, but not the core.</p>
      <div class="sg-bits">${sizes.map((n) => `<button class="btn-wood btn-sm" data-bit="${n}">${frac(n)}</button>`).join("")}</div>
      <div class="dialog-actions" style="justify-content:center"><button class="btn-brass" id="sg-go" data-space disabled>Drill ▶</button></div>`);
    const cv = document.getElementById("sg-cv"), c = cv.getContext("2d"), msg = document.getElementById("sg-msg"), go = document.getElementById("sg-go");
    const say = (t, good) => { msg.innerHTML = t; msg.className = good == null ? "item-meta" : ""; msg.style.fontWeight = good == null ? "" : "bold"; msg.style.color = good ? "#15803d" : good === false ? "#b91c1c" : ""; };
    drawDrill(c, sc, 0);
    document.querySelectorAll("#modal-body [data-bit]").forEach((b) => (b.onclick = () => {
      if (busy) return;
      bit = Number(b.dataset.bit);
      document.querySelectorAll("#modal-body [data-bit]").forEach((x) => x.classList.toggle("sg-on", x === b));
      go.disabled = false; sfx("click"); say(`Holding the ${frac(bit)} bit in front of the screw.`);
      drawDrill(c, sc, bit);
    }));
    go.onclick = () => {
      if (busy || !bit) return;
      if (bit === answer) {
        busy = true; sfx("good");
        say(`${frac(bit)} it is. ${hard ? "It matches the core" : "One size under the core"}, so the screw bites without splitting the ${hard ? "hardwood" : "wood"}.`, true);
        memo().drill = (memo().drill || 0) + 1;
        setTimeout(() => done({ wrong, bit, answer }), 1100);
        return;
      }
      wrong++; sfx("bad");
      let why;
      if (!hard && bit === sc.core) why = "That matches the core, which is right for a hardwood. Softwood is soft enough to need one size smaller, or the screw won't hold tight.";
      else if (hard && bit === sc.core - 1) why = "That's the softwood size. Hardwood doesn't give: a hole smaller than the core makes the screw wedge the board apart, or snap.";
      else if (bit > answer) why = "Too big: the threads would have nothing to bite, and the screw would strip out and spin.";
      else why = "Too small: the screw would wedge the wood apart and could split the board (or snap the screw).";
      say(why + " Measure the core again and try another bit.", false);
    };
  }

  return { orient, wantsOrient, drill, wantsDrill, MACH, SCREWS };
})();
