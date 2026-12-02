window.ACM = window.ACM || {};

/**
 * Nell's magic: the short scene that plays when the fifth heritage piece is delivered. At dusk the five pieces you
 * built rise as glowing lights over the burned house, circle it, and pour into the chimney that never fell; the
 * ruin trembles, a white flash, and the house stands whole again. About 13 seconds; Esc, Space or a click skips.
 * ACM.Restoration.play({ onEnd }) — onEnd runs after the overlay fades out.
 */
ACM.Restoration = (function () {
  const PW = 480, PH = 270;
  const CAPTIONS = [
    [0.4, 3.6, "The last hinge settles. The old house goes very still."],
    [3.6, 7.4, "One by one, the pieces you built begin to glow."],
    [7.4, 9.6, "\"Wood remembers the hands that shaped it,\" Nell whispers."],
    [10.2, 13.5, "Nell's magic, and your work, make the old house whole again."]
  ];
  const PIECES = () => (ACM.STORY_CHAPTERS || []).map((c) => c.piece);
  const ease = (t) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));

  function play(opts) {
    opts = opts || {};
    const AB = ACM.ArtBuildings, b = ACM.Map && ACM.Map.legacy, season = (ACM.Game && ACM.Game.state.season) || "Summer";
    if (!AB || !b) { if (opts.onEnd) opts.onEnd(); return; }
    const ruin = AB.getSprite(b, season, 5), whole = AB.getSprite(b, season, 6);
    const ov = document.createElement("div");
    ov.id = "restoration";
    ov.style.cssText = "position:fixed;inset:0;z-index:9999;background:#000;display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity 0.8s;";
    const cv = document.createElement("canvas"); cv.width = PW; cv.height = PH;
    cv.style.cssText = "width:min(100vw,177.78vh);height:auto;max-height:100vh;image-rendering:pixelated;image-rendering:crisp-edges;";
    // the picture is drawn small and scaled up (pixel art); the words are real text on top, so they stay sharp
    const stage = document.createElement("div");
    stage.style.cssText = "position:relative;width:min(100vw,177.78vh);max-height:100vh;";
    cv.style.width = "100%"; cv.style.display = "block";
    stage.appendChild(cv);
    const textBar = (css) => { const d = document.createElement("div"); d.style.cssText = "position:absolute;left:0;right:0;text-align:center;opacity:0;pointer-events:none;color:#fff6dc;font-family:Georgia,'Times New Roman',serif;text-shadow:0 2px 6px rgba(0,0,0,0.85),0 0 2px #000;padding:0.5em 1em;" + css; stage.appendChild(d); return d; };
    const capEl = textBar("top:3%;font-size:clamp(16px,2.6vw,32px);font-weight:bold;letter-spacing:0.01em;background:linear-gradient(rgba(12,8,26,0.72),rgba(12,8,26,0.45));");
    const nameEl = textBar("bottom:4%;font-size:clamp(14px,2.1vw,26px);font-style:italic;color:#ffeeb0;background:rgba(12,8,26,0.5);");
    ov.appendChild(stage);
    const hint = document.createElement("div");
    hint.textContent = "Click or press Esc to skip";
    hint.style.cssText = "position:absolute;right:14px;bottom:10px;color:rgba(255,255,255,0.45);font:12px 'Trebuchet MS',sans-serif;transition:opacity 1s;";
    ov.appendChild(hint);
    document.body.appendChild(ov);
    requestAnimationFrame(() => (ov.style.opacity = "1"));
    setTimeout(() => (hint.style.opacity = "0"), 3500);
    const c = cv.getContext("2d");
    c.imageSmoothingEnabled = false;
    if (ACM.Audio && ACM.Audio.sfx) ACM.Audio.sfx("heart");

    // sparkles: [x, y, vx, vy, life, colour]
    const sparks = [];
    const spark = (x, y, n, spread, cols) => { for (let i = 0; i < n; i++) sparks.push([x + (Math.random() - 0.5) * spread, y + (Math.random() - 0.5) * spread, (Math.random() - 0.5) * 0.8, -0.3 - Math.random() * 0.9, 40 + Math.random() * 40, cols[i % cols.length]]); };
    const GOLD = ["#fff3b0", "#f6d060", "#ffffff", "#ffd27a"];
    const names = PIECES();
    // where the house sits in the frame
    const S = 0.62, hw = ruin.cv.width * S, hh = ruin.cv.height * S, hx = Math.round(PW / 2 - hw / 2), hy = Math.round(PH - hh - 26);
    const chimX = hx + (ruin.ox + b.w * 32 * 0.72 + 8) * S, chimY = hy + (ruin.oy - 30) * S;
    const centerX = PW / 2, centerY = hy + hh * 0.55;

    const t0 = performance.now();
    let done = false, raf = 0, flashed = false;
    const finish = () => {
      if (done) return; done = true;
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", onKey, true);
      ov.style.opacity = "0";
      setTimeout(() => { ov.remove(); if (opts.onEnd) opts.onEnd(); }, 850);
    };
    const onKey = (e) => { if (e.key === "Escape" || e.key === " " || e.key === "Enter") { e.preventDefault(); e.stopPropagation(); finish(); } };
    document.addEventListener("keydown", onKey, true);
    ov.addEventListener("click", finish);

    function sky(t) {
      // dusk deepening to a starry violet, warming a little after the flash
      const warm = t > 10 ? ease((t - 10) / 2) : 0;
      const g = c.createLinearGradient(0, 0, 0, PH);
      g.addColorStop(0, warm ? "#3a2f6a" : "#241a46");
      g.addColorStop(0.6, warm ? "#c9708a" : "#6a3a6a");
      g.addColorStop(1, warm ? "#f2b47a" : "#c46a4a");
      c.fillStyle = g; c.fillRect(0, 0, PW, PH);
      for (let i = 0; i < 40; i++) { const sx = (i * 97) % PW, sy = (i * 53) % 120, tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + i)); c.fillStyle = `rgba(255,255,240,${0.5 * tw})`; c.fillRect(sx, sy, 1, 1); }
      c.fillStyle = "#2f4a2a"; c.fillRect(0, PH - 30, PW, 30);
      c.fillStyle = "#3f5f35"; c.fillRect(0, PH - 30, PW, 3);
    }
    function caption(t) {
      const cap = CAPTIONS.find(([a, z]) => t >= a && t < z);
      if (!cap) { capEl.style.opacity = "0"; return; }
      const [a, z, text] = cap, al = Math.min(1, (t - a) / 0.5, (z - t) / 0.5);
      if (capEl.textContent !== text) capEl.textContent = text;
      capEl.style.opacity = String(Math.max(0, al));
    }

    function frame(now) {
      const t = (now - t0) / 1000;
      sky(t);
      // the house: the ruin until the flash, then the house made whole
      const shake = t > 7.4 && t < 9.8 ? Math.round(Math.sin(t * 60) * Math.min(2, (t - 7.4))) : 0;
      if (t < 9.8) c.drawImage(ruin.cv, hx + shake, hy, hw, hh);
      else {
        c.drawImage(whole.cv, hx, hy, hw, hh);
      }
      // the five lights: rise from the ground (3.6-7.4 s), circle, then pour into the chimney (7.4-9.6 s)
      names.forEach((nm, i) => {
        const start = 3.6 + i * 0.7;
        if (t < start || t > 9.8) return;
        const rise = ease((t - start) / 1.2);
        const ang = (t - start) * 1.6 + (i * Math.PI * 2) / 5;
        let x = centerX + Math.cos(ang) * 110 * rise, y = PH - 30 - (PH - 30 - centerY) * rise + Math.sin(ang) * 26 * rise;
        if (t > 7.4) { const k = ease((t - 7.4) / 2.2); x = x + (chimX - x) * k; y = y + (chimY - y) * k; }
        const r = 5 + Math.sin(t * 6 + i) * 1.5;
        const g = c.createRadialGradient(x, y, 0, x, y, r * 4);
        g.addColorStop(0, "rgba(255,246,200,0.95)"); g.addColorStop(0.3, "rgba(246,208,96,0.6)"); g.addColorStop(1, "rgba(246,208,96,0)");
        c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 4, 0, Math.PI * 2); c.fill();
        if (Math.random() < 0.4) spark(x, y, 1, 6, GOLD);
      });
      // the name of the newest light, along the bottom
      const li = Math.floor((t - 3.6) / 0.7);
      if (t > 3.6 && t < 7.4 && li >= 0 && li < names.length) {
        const lt = t - 3.6 - li * 0.7, label = "✦ " + names[li] + " ✦";
        if (nameEl.textContent !== label) nameEl.textContent = label;
        nameEl.style.opacity = String(Math.max(0, Math.min(1, lt / 0.2, (0.7 - lt) / 0.2 + (li === names.length - 1 ? 2 : 0))));
      } else nameEl.style.opacity = "0";
      // the gathering: sparkles swirl up the chimney and over the whole house
      if (t > 7.4 && t < 9.8) { spark(chimX, chimY, 3, 10, GOLD); spark(hx + Math.random() * hw, hy + hh * (0.3 + Math.random() * 0.6), 2, 4, GOLD); }
      if (t > 9.8 && t < 12) spark(hx + Math.random() * hw, hy + Math.random() * hh, 3, 4, GOLD);
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i]; p[0] += p[2]; p[1] += p[3]; p[4]--;
        if (p[4] <= 0) { sparks.splice(i, 1); continue; }
        c.globalAlpha = Math.min(1, p[4] / 30); c.fillStyle = p[5]; c.fillRect(Math.round(p[0]), Math.round(p[1]), p[4] % 9 < 2 ? 2 : 1, 1);
      }
      c.globalAlpha = 1;
      // the flash
      if (t > 9.4 && t < 10.6) { const f = t < 9.8 ? (t - 9.4) / 0.4 : 1 - (t - 9.8) / 0.8; c.fillStyle = `rgba(255,252,236,${Math.max(0, Math.min(1, f))})`; c.fillRect(0, 0, PW, PH); }
      if (t > 9.8 && !flashed) { flashed = true; if (ACM.Audio && ACM.Audio.sfx) ACM.Audio.sfx("good"); }
      caption(t);
      if (t > 13.8) { finish(); return; }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
  }
  return { play };
})();
