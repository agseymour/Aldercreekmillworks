window.ACM = window.ACM || {};

/**
 * ACM.FinishGames: the hands-on part of finishing a piece at the Assembly & Finishing Table.
 * Finishing has several steps (dry-fit, glue, set the fasteners, sand, final check). Each has a short minigame,
 * but a build only asks for half of them, picked at random, so building the same birdhouse twice feels a
 * little different each time. The rest happen in the usual "building" animation.
 *
 * run(game, { glue }, onDone(faults)): faults is a list of { step, n } where n = 0 (clean) .. 2 (sloppy).
 * If the window is closed partway, onDone is never called and nothing is spent.
 */
ACM.FinishGames = (function () {
  const W = 440, H = 190;
  const rnd = (n) => Math.floor(Math.random() * n);
  const WOOD = "#b98a54", WOOD_D = "#a47745", WOOD_E = "#8a5c3c", BG = "#d9c8a0";

  function board(c, x, y, w, h) {
    c.fillStyle = WOOD; c.fillRect(x, y, w, h);
    c.fillStyle = WOOD_D; for (let i = 8; i < h - 2; i += 12) c.fillRect(x, y + i, w, 2);
    c.fillStyle = WOOD_E; c.fillRect(x, y, w, 3);
  }

  /* shared frame: title, help, canvas, message line and one big button that also answers to Space */
  function frame(game, title, help, btnText) {
    const body = document.getElementById("modal-body");
    body.innerHTML = `
      <p><strong>${title}</strong> <span class="item-meta" id="fg-count"></span></p>
      <p class="item-meta">${help}</p>
      <canvas id="fg-cv" width="${W}" height="${H}" style="width:100%;max-width:${W}px;display:block;margin:8px auto;border:3px solid #8a5c3c;border-radius:8px;image-rendering:pixelated;touch-action:none;"></canvas>
      <p id="fg-msg" style="text-align:center;min-height:1.4em;font-weight:bold;"></p>
      <div style="text-align:center;"><button class="btn-brass btn-lg" id="fg-act">${btnText}</button></div>`;
    const cv = document.getElementById("fg-cv"), c = cv.getContext("2d"), btn = document.getElementById("fg-act");
    const h = { down: null, up: null, move: null, keys: {} };
    const kd = (e) => { if (e.code === "Space" && !e.repeat) { e.preventDefault(); h.down && h.down(); } else if (h.keys[e.code]) { e.preventDefault(); h.keys[e.code](); } };
    const ku = (e) => { if (e.code === "Space") h.up && h.up(); };
    window.addEventListener("keydown", kd); window.addEventListener("keyup", ku);
    btn.addEventListener("pointerdown", (e) => { e.preventDefault(); h.down && h.down(); });
    btn.addEventListener("pointerup", () => h.up && h.up());
    btn.addEventListener("pointerleave", () => h.up && h.up());
    const pos = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) }; };
    let drag = false;
    cv.addEventListener("pointerdown", (e) => { drag = true; try { cv.setPointerCapture(e.pointerId); } catch (_) {} h.tap && h.tap(pos(e)); h.move && h.move(pos(e), true); });
    cv.addEventListener("pointermove", (e) => { h.move && h.move(pos(e), drag || e.pointerType === "mouse"); });
    cv.addEventListener("pointerup", () => { drag = false; });
    const msg = (t, good) => { const m = document.getElementById("fg-msg"); if (m) { m.textContent = t; m.style.color = good ? "#15803d" : good === false ? "#b91c1c" : "#3a2a1c"; } };
    const count = (t) => { const m = document.getElementById("fg-count"); if (m) m.textContent = t; };
    const cleanup = () => { window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); };
    const alive = () => document.body.contains(cv);
    return { c, cv, btn, h, msg, count, cleanup, alive };
  }
  const loop = (f, step) => { let last = performance.now(); const tick = (now) => { if (!f.alive()) { f.cleanup(); return; } const dt = Math.min(0.05, (now - last) / 1000); last = now; if (step(dt) !== false) requestAnimationFrame(tick); else f.cleanup(); }; requestAnimationFrame(tick); };
  const sfx = (n) => { if (ACM.Audio) ACM.Audio.sfx(n); };

  // ---------------------------------------------------------------- 1. dry-fit: drop each part into its slot
  function dryfit(game, done) {
    const f = frame(game, "Dry-fit the parts", "Before any glue, check that the parts go together. Press <strong>Fit</strong> (or Space) when the part is lined up over its joint.", "Fit!");
    const N = 3; let i = 0, t = 0, bad = 0, drop = 0, landed = null, cool = 0;
    const slot = () => 120 + ((i * 97) % 200);
    // slow, gentle sway (a little quicker for each part) and a forgiving zone: anywhere within ZONE px of the joint fits
    const ZONE = 24, posAt = () => 220 + Math.sin(t * (0.9 + i * 0.2)) * 170;
    f.count(`(${i + 1} of ${N})`);
    f.h.down = () => {
      if (cool > 0 || i >= N) return;
      const x = posAt(), off = Math.abs(x - slot());
      const ok = off <= ZONE; if (!ok) bad++;
      landed = { x, ok }; drop = 1; cool = 0.7;
      f.msg(ok ? "Snug fit." : "It binds: that joint needs a little paring.", ok); sfx(ok ? "good" : "bad");
    };
    loop(f, (dt) => {
      t += dt; if (cool > 0) { cool -= dt; if (cool <= 0 && landed) { landed = null; i++; if (i >= N) { setTimeout(() => done(bad >= 2 ? 2 : bad), 500); return false; } f.count(`(${i + 1} of ${N})`); } }
      const c = f.c; c.fillStyle = BG; c.fillRect(0, 0, W, H);
      board(c, 30, 120, 380, 50);
      const sx = slot(); c.fillStyle = "#5a3a1e"; c.fillRect(sx - 14, 120, 28, 16);
      const px = landed ? landed.x : posAt(), py = landed ? 100 + Math.min(1, 1 - cool / 0.7) * 20 : 40;
      const lined = !landed && Math.abs(px - sx) <= ZONE;
      c.fillStyle = lined ? "#2f9a3a" : "#59b25c"; c.fillRect(sx - ZONE, 110, ZONE * 2, lined ? 5 : 3);   // the fit zone lights up when you're over it
      c.fillStyle = WOOD; c.fillRect(px - 30, py, 60, 22); c.fillStyle = WOOD_E; c.fillRect(px - 30, py, 60, 2);
      c.fillStyle = WOOD_D; c.fillRect(px - 12, py + 22, 24, 14);                                  // the tenon
      if (landed && !landed.ok) { c.fillStyle = "#b91c1c"; c.fillRect(px - 2, py - 10, 4, 6); }
    });
  }

  // ---------------------------------------------------------------- 2. glue: an even bead along the joint
  function glue(game, done) {
    const f = frame(game, "Spread the glue", "Hold <strong>Squeeze</strong> (or Space) to lay a bead of glue along the joint. Keep the bead in the green band: too thin starves the joint, too thick oozes out.", "Hold to squeeze");
    let held = false, flow = 0, x = 40, good = 0, total = 0, over = 0, under = 0;
    const bead = [];
    f.h.down = () => { held = true; }; f.h.up = () => { held = false; };
    loop(f, (dt) => {
      flow += ((held ? 1 : 0) - flow) * Math.min(1, dt * 2.4);
      if (x < 400) {
        x += dt * 90; total++;
        if (flow >= 0.35 && flow <= 0.75) good++; else if (flow > 0.75) over++; else under++;
        bead.push({ x, f: flow });
      } else {
        const k = good / Math.max(1, total);
        f.msg(k >= 0.75 ? "A nice even bead." : over > under ? "Too much glue: you'll be scraping squeeze-out." : "Too thin in places: a starved joint is a weak joint.", k >= 0.75);
        setTimeout(() => done(k >= 0.75 ? 0 : k >= 0.5 ? 1 : 2), 700); return false;
      }
      const c = f.c; c.fillStyle = BG; c.fillRect(0, 0, W, H);
      board(c, 20, 110, 400, 60);
      c.fillStyle = "#7a6a52"; c.fillRect(20, 108, 400, 2);
      bead.forEach((b) => { const r = Math.round(1 + b.f * 9); if (b.f < 0.05) return; c.fillStyle = "#c9b98a"; c.fillRect(b.x, 109 - r, 3, r + 1); c.fillStyle = b.f > 0.75 ? "#ffffff" : "#fff8dc"; c.fillRect(b.x, 109 - r, 3, r); });
      // meter
      c.fillStyle = "#3b2a12"; c.fillRect(17, 15, 406, 24); c.fillStyle = "#7a6a52"; c.fillRect(20, 18, 400, 18);
      c.fillStyle = "#59b25c"; c.fillRect(20 + 0.35 * 400, 18, 0.4 * 400, 18); c.fillStyle = "#f0be59"; c.fillRect(20, 18, flow * 400, 18);
      // bottle
      c.fillStyle = "#f2f2ea"; c.fillRect(x - 8, 60, 16, 34); c.fillStyle = "#e6a23c"; c.fillRect(x - 8, 70, 16, 10); c.fillStyle = "#d96a2a"; c.fillRect(x - 2, 94, 4, 10);
    });
  }

  // ---------------------------------------------------------------- 3. set the fasteners: tap when the ring meets the head
  function setfast(game, done) {
    const f = frame(game, "Set the fasteners", "Sink each nail head just below the surface with a nail set. Press <strong>Tap</strong> (or Space) when the shrinking ring meets the head.", "Tap!");
    const N = 4; let i = 0, r = 40, bad = 0, cool = 0;
    f.count(`(${i + 1} of ${N})`);
    const hx = (k) => 90 + k * 87;
    const sunk = [];
    f.h.down = () => {
      if (cool > 0 || i >= N) return;
      const ok = Math.abs(r - 7) < 4; if (!ok) bad++;
      sunk.push(ok); f.msg(ok ? "Set clean." : r > 7 ? "Too early: the head still stands proud." : "Too hard: you dented the wood around it.", ok); sfx(ok ? "chop" : "bad");
      cool = 0.45; i++; r = 40;
      if (i >= N) { setTimeout(() => done(bad >= 3 ? 2 : bad >= 1 ? 1 : 0), 600); }
      else f.count(`(${i + 1} of ${N})`);
    };
    loop(f, (dt) => {
      if (cool > 0) cool -= dt; else if (i < N) { r -= dt * (34 + i * 6); if (r < 1) { r = 40; } }
      const c = f.c; c.fillStyle = BG; c.fillRect(0, 0, W, H);
      board(c, 40, 70, 360, 80);
      for (let k = 0; k < N; k++) {
        const x = hx(k), y = 110;
        c.fillStyle = k < sunk.length ? (sunk[k] ? "#6a4a2a" : "#7a3a2a") : "#8d97a0"; c.fillRect(x - 4, y - 4, 8, 8);
        if (k < sunk.length && !sunk[k]) { c.fillStyle = "#5a2a1a"; c.fillRect(x - 8, y - 1, 16, 2); }
      }
      if (i < N && cool <= 0) {
        const x = hx(i); c.strokeStyle = Math.abs(r - 7) < 4 ? "#15803d" : "#3b2a12"; c.lineWidth = 2;
        c.beginPath(); c.arc(x, 110, r, 0, Math.PI * 2); c.stroke();
        c.fillStyle = "#555e66"; c.fillRect(x - 2, 40, 4, 60);                                       // the nail set
      }
      if (i >= N) return false;
    });
  }

  // ---------------------------------------------------------------- 4. sand: scrub the rough patches away
  function sand(game, done) {
    const f = frame(game, "Sand it smooth", "Scrub the rough patches: move over them with the mouse or your finger, or press <strong>Scrub</strong> / Space (and ← →) to work along the board. You have a few seconds.", "Scrub");
    const P = []; for (let k = 0; k < 6; k++) P.push({ x: 50 + k * 62 + rnd(18), y: 80 + rnd(60), r: 1 });
    let t = 10, cur = 0, block = { x: P[0].x, y: P[0].y };
    const rub = (x, y, amt) => { P.forEach((p) => { if (p.r > 0 && Math.abs(p.x - x) < 26 && Math.abs(p.y - y) < 22) p.r = Math.max(0, p.r - amt); }); };
    f.h.move = (p, on) => { if (on) { const d = Math.hypot(p.x - block.x, p.y - block.y); block = p; rub(p.x, p.y, d * 0.006); } };
    const scrubKey = () => { const p = P[cur] || P.find((q) => q.r > 0); if (!p) return; block = { x: p.x + (rnd(2) ? 8 : -8), y: p.y }; rub(p.x, p.y, 0.25); if (p.r <= 0) cur = P.findIndex((q) => q.r > 0); };
    f.h.down = scrubKey; f.h.keys.ArrowLeft = scrubKey; f.h.keys.ArrowRight = scrubKey;
    loop(f, (dt) => {
      t -= dt; const left = P.filter((p) => p.r > 0).length;
      f.count(`(${Math.max(0, Math.ceil(t))} s)`);
      if (!left || t <= 0) {
        f.msg(!left ? "Smooth as glass." : `${left} rough spot${left > 1 ? "s" : ""} left: the finish will show ${left > 1 ? "them" : "it"}.`, !left);
        setTimeout(() => done(left >= 3 ? 2 : left >= 1 ? 1 : 0), 700); return false;
      }
      const c = f.c; c.fillStyle = BG; c.fillRect(0, 0, W, H);
      board(c, 20, 60, 400, 100);
      P.forEach((p) => { if (p.r <= 0) return; for (let k = 0; k < 26 * p.r; k++) { c.fillStyle = k % 2 ? "#7a5530" : "#c9a070"; c.fillRect(p.x - 16 + ((k * 37) % 32), p.y - 12 + ((k * 23) % 24), 2, 2); } });
      c.fillStyle = "#3f6fb0"; c.fillRect(block.x - 18, block.y - 12, 36, 18); c.fillStyle = "#c9b080"; c.fillRect(block.x - 18, block.y + 6, 36, 3);   // sanding block
    });
  }

  // ---------------------------------------------------------------- 5. final check: catch the flaws as the light passes
  function inspect(game, done) {
    const f = frame(game, "Final check", "Rake a light across the piece. Press <strong>Fix it</strong> (or Space, or tap the flaw) while the light is over a flaw: a glue drip, a pencil mark or a splinter.", "Fix it!");
    const kinds = ["glue drip", "pencil mark", "splinter"];
    const D = kinds.map((k, n) => ({ k, x: 80 + n * 120 + rnd(50), y: 80 + rnd(60), fixed: false }));
    let lx = 10, missed = 0;
    const at = () => D.find((d) => !d.fixed && Math.abs(d.x - lx) < 22);
    const fix = (d) => { d.fixed = true; f.msg(`Caught the ${d.k}.`, true); sfx("good"); };
    f.h.down = () => { const d = at(); if (d) fix(d); else f.msg("Nothing there.", null); };
    f.h.tap = (p) => { const d = D.find((q) => !q.fixed && Math.hypot(q.x - p.x, q.y - p.y) < 18 && Math.abs(q.x - lx) < 60); if (d) fix(d); };
    loop(f, (dt) => {
      lx += dt * 62;
      D.forEach((d) => { if (!d.fixed && !d.passed && lx > d.x + 22) { d.passed = true; missed++; f.msg(`Missed the ${d.k}. The client will spot it.`, false); } });
      if (lx > W + 10) { setTimeout(() => done(missed >= 2 ? 2 : missed), 600); return false; }
      const c = f.c; c.fillStyle = "#6a5a48"; c.fillRect(0, 0, W, H);
      board(c, 20, 50, 400, 110);
      c.fillStyle = "rgba(40,24,10,0.35)"; c.fillRect(20, 50, 400, 110);                                 // the shop is dim...
      const g = c.createRadialGradient(lx, 105, 4, lx, 105, 60); g.addColorStop(0, "rgba(255,240,200,0.55)"); g.addColorStop(1, "rgba(255,240,200,0)");
      c.fillStyle = g; c.fillRect(lx - 60, 45, 120, 120);                                              // ...except under the light
      D.forEach((d) => {
        if (d.fixed) return;
        const vis = Math.max(0.15, 1 - Math.abs(d.x - lx) / 60);
        c.globalAlpha = vis;
        if (d.k === "glue drip") { c.fillStyle = "#fff6d0"; c.fillRect(d.x - 4, d.y - 3, 8, 6); c.fillRect(d.x - 1, d.y + 3, 3, 5); }
        else if (d.k === "pencil mark") { c.fillStyle = "#3a3a44"; c.fillRect(d.x - 10, d.y, 20, 2); c.fillRect(d.x + 6, d.y - 3, 2, 8); }
        else { c.fillStyle = "#e6c08a"; c.fillRect(d.x - 8, d.y - 1, 16, 3); c.fillStyle = "#6a4422"; c.fillRect(d.x - 8, d.y + 2, 16, 1); }
        c.globalAlpha = 1;
      });
    });
  }

  const GAMES = { dryfit, glue, setfast, sand, inspect };
  const NAMES = { dryfit: "Dry-fit", glue: "Glue", setfast: "Set fasteners", sand: "Sand", inspect: "Final check" };

  /** the finishing steps for this build; half of them (rounded down, at least 1) are played, chosen at random */
  function pick(opts) {
    const steps = ["dryfit"].concat(opts && opts.glue ? ["glue"] : [], ["setfast", "sand", "inspect"]);
    const n = Math.max(1, Math.floor(steps.length / 2));
    const pool = steps.slice(), out = [];
    while (out.length < n) out.push(pool.splice(rnd(pool.length), 1)[0]);
    return steps.filter((s) => out.includes(s));                                                          // keep the shop order
  }
  function run(game, opts, onDone) {
    const list = pick(opts), faults = [];
    const next = (k) => {
      if (k >= list.length) { onDone(faults); return; }
      const id = list[k];
      GAMES[id](game, (n) => { faults.push({ step: id, name: NAMES[id], n }); next(k + 1); });
    };
    next(0);
  }
  return { run, pick, GAMES };
})();
