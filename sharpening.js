window.ACM = window.ACM || {};

/**
 * Edges: blades wear a little with every machine step and slowly lose their bite.
 *
 *   keen     75-100%  a fresh edge. A commission where EVERY machine step ran on a keen edge pays +5% ("crisp cuts").
 *   sharp    45-75%   normal work.
 *   dulling  20-45%   the tool labours: +30% energy, and a 20% chance of tear-out (a mistake).
 *   dull      1-20%   +50% energy and a 50% chance of tear-out.
 *   blunt       0%    every cut tears out.
 *
 * Wear per step: 2, +1 for hardwood, +1 for reclaimed boards (grit and old nails). Milling your own logs
 * at the Lumber Rack wears the band saw, jointer and planer by 1 per log.
 *
 * Two ways to sharpen:
 *   - at the workshop's Tool Wall, yourself (the sharpening mini-game): saws get FILED, knives, bits and gouges
 *     get HONED on a whetstone. Free, but it costs time and energy and rewards a steady hand.
 *   - at Seymour's counter, for a fee. Carbide and machine blades (table saw, mitre saw, band saw...), the jointer's
 *     helical carbide inserts (rotated to a fresh edge) and the
 *     Japanese saw's hardened teeth can only be done (or replaced) there.
 * state.toolDurability[tid] holds the edge, out of the tool's maxDurability.
 */
ACM.Edge = (function () {
  const KIND = {
    crosscut_saw: "file", back_saw: "file",
    planer: "hone", hand_router: "hone", router_table: "hone", wood_lathe: "hone", drill_press: "hone"
  };
  const HOW = {
    file: {
      verb: "File", noun: "saw file", target: 60, band: 6,
      lesson: "Saw teeth are sharpened one at a time with a triangular file. Every tooth gets the <strong>same angle</strong> and the <strong>same number of strokes</strong>, so they all cut evenly. A tooth filed at the wrong angle drags and wanders off the line."
    },
    hone: {
      verb: "Hone", noun: "whetstone", target: 25, band: 4,
      lesson: "Knives, bits and gouges are honed on a whetstone at a steady <strong>25° bevel</strong>. Rocking the blade rounds the edge over and makes it duller, not sharper. Keep the angle, keep the pressure light, and finish on the fine side of the stone."
    }
  };
  const LEVELS = [
    { id: "keen",    min: 0.75, label: "Keen",    color: "#15803d", energy: 1,   tear: 0 },
    { id: "sharp",   min: 0.45, label: "Sharp",   color: "#3f7a3a", energy: 1,   tear: 0 },
    { id: "dulling", min: 0.2,  label: "Dulling", color: "#b45309", energy: 1.3, tear: 0.2 },
    { id: "dull",    min: 0.01, label: "Dull",    color: "#b91c1c", energy: 1.5, tear: 0.5 },
    { id: "blunt",   min: -1,   label: "Blunt",   color: "#7f1d1d", energy: 1.5, tear: 1 }
  ];
  const STROKES = 8;

  const tool = (tid) => (ACM.TOOLS || []).find((t) => t.id === tid);
  const wears = (tid) => { const t = tool(tid); return !!t && t.maxDurability < 500; };
  function pct(state, tid) {
    const t = tool(tid);
    if (!t || t.maxDurability >= 500) return 1;
    const d = (state.toolDurability || {})[tid];
    return Math.max(0, Math.min(1, (d == null ? t.maxDurability : d) / t.maxDurability));
  }
  function level(state, tid) { const p = pct(state, tid); return LEVELS.find((l) => p >= l.min); }
  const kind = (tid) => KIND[tid] || "service";

  /** a small coloured readout for cards and lists */
  function badge(state, tid) {
    if (!wears(tid)) return "";
    const p = pct(state, tid), l = level(state, tid);
    return `<span class="edge-badge" title="Edge condition"><span class="edge-bar"><b style="width:${Math.round(p * 100)}%;background:${l.color}"></b></span><span style="color:${l.color};font-weight:bold">${l.label}</span> ${Math.round(p * 100)}%</span>`;
  }
  function advice(state, tid) {
    const l = level(state, tid);
    if (l.id === "keen" || l.id === "sharp") return "";
    return kind(tid) === "service" ? "Have it sharpened at Seymour's." : `${HOW[kind(tid)].verb} it at your Tool Wall, or have Seymour do it.`;
  }

  /** energy multiplier for the next step with this tool */
  function energyMult(state, tid) { return wears(tid) ? level(state, tid).energy : 1; }

  /** called after a machine step runs: wears the edge, may tear out, tracks the "crisp cuts" bonus */
  function afterStep(game, tid, lumber, prog) {
    if (!wears(tid)) return;
    const S = game.state, t = tool(tid);
    const before = level(S, tid);
    if (before.id === "keen") prog.keenOps = (prog.keenOps || 0) + 1; else prog.notKeen = true;
    if (Math.random() < before.tear) {
      prog.mistakes++;
      game.toast(`Tear-out! The ${before.label.toLowerCase()} ${t.name} ripped the fibres instead of cutting them. ${advice(S, tid)}`, "bad");
    }
    const w = 2 + (lumber && lumber.hardwood ? 1 : 0) + (lumber && lumber.nailRisk > 0 ? 1 : 0);
    if (S.toolDurability[tid] == null) S.toolDurability[tid] = t.maxDurability;
    S.toolDurability[tid] = Math.max(0, S.toolDurability[tid] - w);
    const after = level(S, tid);
    if (before.id === "keen" && after.id !== "keen" && !S.toldEdge) {
      S.toldEdge = true;
      const how = kind(tid) === "service" ? "Seymour can sharpen it for you" : `${kind(tid) === "file" ? "File" : "Hone"} it at your Tool Wall (free) or have Seymour do it`;
      setTimeout(() => game.toast(`Seymour's tip: your ${t.name} has lost its keen edge. Blades dull with every cut. ${how}: a job cut entirely with keen edges pays +5%.`, ""), 1200);
    }
    if (after.id !== before.id && after.id !== "sharp") {
      const msg = { dulling: `Your ${t.name} is starting to dull. Steps will take more effort and may tear out.`,
        dull: `Your ${t.name} is dull now. Expect tear-out until it's sharpened.`, blunt: `Your ${t.name} is completely blunt!` }[after.id];
      if (msg) setTimeout(() => game.toast(`${msg} ${advice(S, tid)}`, "bad"), 900);
    }
  }
  /** milling your own logs at the Lumber Rack */
  function wearMill(state, tids, logs) {
    (tids || []).forEach((tid) => {
      if (!wears(tid) || !(state.ownedTools || []).includes(tid)) return;
      const t = tool(tid);
      if (state.toolDurability[tid] == null) state.toolDurability[tid] = t.maxDurability;
      state.toolDurability[tid] = Math.max(0, state.toolDurability[tid] - (logs || 1));
    });
  }
  function keenBonus(prog) { return prog && prog.keenOps > 0 && !prog.notKeen ? 0.05 : 0; }

  /** the tools you could sharpen yourself right now, dullest first */
  function needing(state) {
    return (state.ownedTools || []).filter((tid) => wears(tid) && pct(state, tid) < 0.75).sort((a, b) => pct(state, a) - pct(state, b));
  }

  // ------------------------------------------------------------------ the sharpening mini-game
  /* The blade rocks gently on the stone (or the file sways in the gullet). Press SPACE or click to make a
     stroke: a stroke inside the green band at the right angle counts. Eight strokes. The steadier you are,
     the keener the edge. */
  function open(game, tid, back) {
    const t = tool(tid), k = kind(tid);
    if (k === "service") { game.toast(`${t.name}: carbide and machine blades go to Seymour's for sharpening.`, ""); return; }
    const how = HOW[k], S = game.state;
    const energy = Math.max(1, Math.round(4 * ((game.perkFx && game.perkFx().workEnergy) || 1)));
    const startP = pct(S, tid);
    game.openModal(`${how.verb} the ${t.name}`, `
      <div class="tut-box" style="margin-bottom:8px;">${how.lesson}</div>
      <p class="item-meta">Edge now: ${badge(S, tid)} · Takes 20 minutes and ${game.workEnergyCost ? game.workEnergyCost(energy) : energy}⚡. Press <span class="kbd">Space</span> or click <strong>Stroke</strong> when the angle is in the green band (target <strong>${how.target}°</strong>).</p>
      <canvas id="edge-cv" width="560" height="200" style="display:block;margin:6px auto;background:#2a1e16;border:3px solid #3a2a1c;border-radius:4px;max-width:100%;image-rendering:pixelated"></canvas>
      <p id="edge-msg" class="item-meta" style="text-align:center;min-height:1.4em;">Stroke 1 of ${STROKES}</p>
      <div class="dialog-actions"><button class="btn-brass" id="edge-go" data-space>${how.verb === "File" ? "🪚" : "🔪"} Stroke</button><button class="btn-wood btn-sm" id="edge-quit">Stop</button></div>`);
    if (game.canWork && !game.canWork(energy, how.verb.toLowerCase() + " the " + t.name)) { if (back) back(); return; }
    const cv = document.getElementById("edge-cv"), c = cv.getContext("2d"), msgEl = document.getElementById("edge-msg");
    let tm = 0, angle = how.target, n = 0, good = 0, perfect = 0, flash = 0, flashCol = "#fff", done = false, raf = 0, last = performance.now();
    // the sway gets a little quicker with each stroke, and drifts so it can't be timed by rhythm alone
    const speed = () => 1.5 + n * 0.12;
    const swing = 18;
    function draw() {
      c.fillStyle = "#2a1e16"; c.fillRect(0, 0, 560, 200);
      // angle gauge (an arc from 0 to 90 degrees)
      const gx = 120, gy = 170, r = 120;
      c.lineWidth = 14;
      c.strokeStyle = "#4a3a2c"; c.beginPath(); c.arc(gx, gy, r, -Math.PI / 2, 0); c.stroke();
      const toRad = (deg) => -deg * Math.PI / 180;
      c.strokeStyle = "#3f9a4a"; c.beginPath(); c.arc(gx, gy, r, toRad(how.target + how.band), toRad(how.target - how.band)); c.stroke();
      c.strokeStyle = "#9fe0a0"; c.lineWidth = 6; c.beginPath(); c.arc(gx, gy, r, toRad(how.target + 1.2), toRad(how.target - 1.2)); c.stroke();
      // the blade / file at the current angle
      c.save(); c.translate(gx, gy); c.rotate(toRad(angle));
      c.fillStyle = k === "file" ? "#9aa3ad" : "#c9d1d9"; c.fillRect(0, -5, r + 18, 10);
      c.fillStyle = "#6b4423"; c.fillRect(-36, -7, 40, 14);
      c.restore();
      c.fillStyle = "#f6e7bf"; c.font = "bold 18px monospace"; c.fillText(Math.round(angle) + "°", gx - 20, gy + 24);
      // the stone (or the saw plate) on the right, getting brighter with good strokes
      const sx = 290, sy = 60;
      if (k === "hone") {
        c.fillStyle = "#5b6470"; c.fillRect(sx, sy + 60, 240, 40);
        c.fillStyle = "#8a6a4a"; c.fillRect(sx, sy + 80, 240, 20);
      } else {
        c.fillStyle = "#8f979f"; c.fillRect(sx, sy + 50, 240, 30);
        for (let i = 0; i < 20; i++) { c.fillStyle = i < Math.round((good / STROKES) * 20) ? "#e8edf2" : "#6a7079"; c.beginPath(); c.moveTo(sx + i * 12, sy + 80); c.lineTo(sx + i * 12 + 6, sy + 92); c.lineTo(sx + i * 12 + 12, sy + 80); c.fill(); }
      }
      // edge meter
      const est = Math.min(1, Math.max(startP, 0.15 + (good / STROKES) * 0.85));
      c.fillStyle = "#4a3a2c"; c.fillRect(sx, sy, 240, 16);
      c.fillStyle = est >= 0.75 ? "#3f9a4a" : est >= 0.45 ? "#7aa04a" : "#c08a3a"; c.fillRect(sx, sy, Math.round(240 * est), 16);
      c.fillStyle = "#f6e7bf"; c.font = "12px monospace"; c.fillText("EDGE", sx, sy - 6);
      for (let i = 0; i < STROKES; i++) { c.fillStyle = i < n ? "#f2c94c" : "#4a3a2c"; c.fillRect(sx + i * 30, sy + 26, 24, 8); }
      if (flash > 0) { c.globalAlpha = flash / 20; c.fillStyle = flashCol; c.fillRect(0, 0, 560, 200); c.globalAlpha = 1; flash--; }
    }
    function loop(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!document.getElementById("edge-cv")) { cancelAnimationFrame(raf); return; }
      if (!done) { tm += dt * speed(); angle = how.target + Math.sin(tm) * swing + Math.sin(tm * 0.37 + n) * 6; }
      draw();
      raf = requestAnimationFrame(loop);
    }
    function stroke() {
      if (done) return;
      n++;
      const off = Math.abs(angle - how.target);
      if (off <= how.band) {
        good++; if (off <= 1.5) perfect++;
        flash = 8; flashCol = "#9fe0a0";
        if (ACM.Game.playTone) ACM.Game.playTone(off <= 1.5 ? 880 : 700, 0.06);
        msgEl.textContent = off <= 1.5 ? "Perfect stroke!" : "Good stroke.";
      } else {
        flash = 8; flashCol = "#e06060";
        if (ACM.Game.playTone) ACM.Game.playTone(200, 0.1);
        msgEl.textContent = angle > how.target ? "Too steep: that rounds the edge over." : "Too shallow: you're polishing the face, not the edge.";
      }
      if (n >= STROKES) finish();
      else setTimeout(() => { if (!done && document.getElementById("edge-msg")) msgEl.textContent = `Stroke ${n + 1} of ${STROKES}`; }, 650);
    }
    function finish() {
      done = true;
      const newP = Math.max(startP, Math.min(1, 0.15 + (good / STROKES) * 0.85 + (perfect >= 4 ? 0.05 : 0)));
      S.toolDurability[tid] = Math.round(newP * t.maxDurability);
      if (game.spendWork) game.spendWork(20, energy, "sharpening"); else if (game.spendTime) game.spendTime(20, energy);
      S.stats = S.stats || {}; S.stats.sharpened = (S.stats.sharpened || 0) + 1;
      if (game.logEvent) game.logEvent("sharpen", { tool: tid, good, perfect, pct: Math.round(newP * 100) });
      if (game.updateHUD) game.updateHUD();
      const l = level(S, tid);
      const verdict = good === STROKES ? "Every stroke at the right angle. That edge would split a hair." : good >= 6 ? "A steady hand. Nicely done." : good >= 3 ? "Better than it was, but a few strokes rounded the edge. Try again for a keener edge." : "The angle wandered all over. The edge barely improved.";
      msgEl.innerHTML = `<strong style="color:${l.color}">${l.label} (${Math.round(newP * 100)}%)</strong> · ${good}/${STROKES} good strokes. ${verdict}`;
      const go = document.getElementById("edge-go");
      go.textContent = "Done"; go.onclick = () => { cancelAnimationFrame(raf); back ? back() : game.closeModal(); };
      document.getElementById("edge-quit").style.display = "none";
    }
    document.getElementById("edge-go").onclick = stroke;
    cv.addEventListener("pointerdown", stroke);
    document.getElementById("edge-quit").onclick = () => { cancelAnimationFrame(raf); back ? back() : game.closeModal(); };
    raf = requestAnimationFrame(loop);
  }

  return { KIND, HOW, LEVELS, pct, level, kind, wears, badge, advice, energyMult, afterStep, wearMill, keenBonus, needing, open };
})();
