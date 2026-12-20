window.ACM = window.ACM || {};

/**
 * ACM.Settings: per-device options, kept in localStorage (so a slow Chromebook keeps its own choice no matter
 * who signs in on it).
 *   Graphics:  "full" (everything), "lite" (simpler rain, fewer particles, no edge light / reflections /
 *              cloud shadows / colour-grade extras), "off" (no weather particles, pollen, shadows, smoke,
 *              colour grade or glow: only what you need to play).
 *   Sharp:     "HD" draws the game at the screen's real resolution (crisp on big, high-DPI or zoomed-in screens; it
 *              steps down by itself if the frame rate drops); off draws the classic 500-pixel-tall picture, stretched.
 *   Keys:      rebindable movement and action keys. Hotbar keys (1–0, -, =), Esc, Tab, Enter and Space stay fixed.
 * open(onBack) shows the settings window (from the pause menu's ⚙ button).
 */
ACM.Settings = (function () {
  const KEY = "acm_settings";
  const ACTIONS = [
    { id: "up", label: "Walk up", def: "w" },
    { id: "left", label: "Walk left", def: "a" },
    { id: "down", label: "Walk down", def: "s" },
    { id: "right", label: "Walk right", def: "d" },
    { id: "sprint", label: "Hurry (hold)", def: "shift" },
    { id: "interact", label: "Interact / chop", def: "e" },
    { id: "eat", label: "Eat", def: "f" },
    { id: "backpack", label: "Backpack", def: "i" },
    { id: "hands", label: "Empty hands", def: "x" },
    { id: "cycle", label: "Next sapling", def: "q" },
    { id: "phone", label: "Phone", def: "p" },
    { id: "guide", label: "Goal arrow on/off", def: "g" },
    { id: "help", label: "Controls help", def: "h" },
    { id: "mute", label: "Mute sound", def: "m" }
  ];
  const RESERVED = new Set(["escape", "tab", "enter", " ", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "=", "control", "alt", "meta", "capslock", "os"]);
  const GFX = [
    { id: "full", label: "Full", desc: "Everything on: rain and snow, drifting pollen and leaves, shadows, edge light, reflections and colour grading." },
    { id: "lite", label: "Lite", desc: "Lighter on Chromebooks: simpler rain, fewer particles, birds and rabbits, no edge light, reflections, cloud shadows or fog. Shadows stay." },
    { id: "off", label: "No Effects", desc: "Fastest: no rain, snow, pollen or blowing leaves, no birds or rabbits, no shadows, smoke or colour effects. Just the game." }
  ];

  const cros = /CrOS/.test((typeof navigator !== "undefined" && navigator.userAgent) || "");
  let data = { gfx: cros ? "lite" : "full", hd: true, keys: {} };
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "null");
    if (v && typeof v === "object") {
      if (GFX.some((g) => g.id === v.gfx)) data.gfx = v.gfx;
      if (typeof v.hd === "boolean") data.hd = v.hd;
      if (v.keys && typeof v.keys === "object") data.keys = v.keys;
    }
  } catch (e) { /* private mode or bad data: defaults */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {} };

  const listeners = [];
  const changed = () => listeners.forEach((f) => { try { f(); } catch (e) { console.error(e); } });

  const key = (id) => { const k = data.keys[id]; if (k) return k; const a = ACTIONS.find((x) => x.id === id); return a ? a.def : ""; };
  const actionFor = (k) => { k = String(k || "").toLowerCase(); const a = ACTIONS.find((x) => key(x.id) === k); return a ? a.id : null; };
  const is = (id, e) => !!e && typeof e.key === "string" && e.key.toLowerCase() === key(id);
  const NAMES = { " ": "Space", shift: "Shift", arrowup: "↑", arrowdown: "↓", arrowleft: "←", arrowright: "→", backspace: "Backspace", delete: "Del", home: "Home", end: "End", pageup: "PgUp", pagedown: "PgDn", insert: "Ins" };
  const label = (k) => NAMES[k] || (k.length === 1 ? k.toUpperCase() : k.charAt(0).toUpperCase() + k.slice(1));

  function setKey(id, k) {
    k = String(k || "").toLowerCase();
    if (!k || RESERVED.has(k)) return false;
    const other = actionFor(k);
    if (other && other !== id) data.keys[other] = key(id);       // swap, so no two actions share a key
    data.keys[id] = k;
    save(); changed();
    return true;
  }
  function resetKeys() { data.keys = {}; save(); changed(); }
  function setHd(on) { on = !!on; if (on === data.hd) return; data.hd = on; save(); changed(); }
  function setGfx(m) { if (!GFX.some((g) => g.id === m) || m === data.gfx) return; data.gfx = m; save(); changed(); }

  /* ------------------------------------------------------------------ the settings window */
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  let capture = null;   // { id, btn } while waiting for a key press
  function stopCapture() {
    if (!capture) return;
    window.removeEventListener("keydown", onCaptureKey, true);
    capture = null;
  }
  function onCaptureKey(e) {
    if (!capture) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const k = e.key.toLowerCase(), id = capture.id;
    stopCapture();
    const say = (t) => { const n = document.getElementById("set-note"); if (n) n.textContent = t; };
    if (k === "escape") { render(); return; }
    if (RESERVED.has(k)) { render(); say(`${label(k)} is kept for the hotbar or menus. Pick another key.`); return; }
    const other = actionFor(k);
    setKey(id, k);
    render();
    if (other && other !== id) say(`Swapped: "${ACTIONS.find((a) => a.id === other).label}" is now ${label(key(other))}.`);
  }

  let backFn = null;
  function html() {
    const g = GFX.map((o) => `<button type="button" class="gfx-opt ${data.gfx === o.id ? "btn-brass active" : "btn-wood"}" data-gfx="${o.id}" aria-pressed="${data.gfx === o.id}"><strong>${o.label}</strong><span>${esc(o.desc)}</span></button>`).join("");
    const rows = ACTIONS.map((a) => `<div class="bind-row"><span>${esc(a.label)}</span><button type="button" class="btn-wood btn-sm bind-btn" data-bind="${a.id}">${esc(label(key(a.id)))}</button></div>`).join("");
    return `<h3 class="set-h">🖥️ Graphics</h3>
      <div class="gfx-opts">${g}</div>
      <div class="gfx-opts gfx-opts-2">
        <button type="button" class="gfx-opt ${data.hd ? "btn-brass active" : "btn-wood"}" data-hd="1" aria-pressed="${data.hd}"><strong>Sharp (HD)</strong><span>Crisp on big screens, high-DPI screens and when zoomed in. Lowers itself if the game slows down.</span></button>
        <button type="button" class="gfx-opt ${!data.hd ? "btn-brass active" : "btn-wood"}" data-hd="0" aria-pressed="${!data.hd}"><strong>Classic</strong><span>The original low-resolution picture, stretched to fit. Lightest on old computers.</span></button>
      </div>
      <p class="item-meta">Saved on this computer. If the game feels slow or choppy, try Lite, then No Effects, then Classic.</p>
      <h3 class="set-h">⌨️ Keys</h3>
      <p class="item-meta">Click a key, then press the new key for it (Esc cancels). Hotbar keys 1–0, -, =, Esc, Tab, Enter and Space can't be changed.</p>
      <p class="item-meta set-note" id="set-note" aria-live="polite"></p>
      <div class="bind-grid">${rows}</div>
      <div class="dialog-actions" style="flex-wrap:wrap;gap:6px">
        <button type="button" class="btn-brass" id="set-back">${backFn ? "← Back" : "Done"}</button>
        <button type="button" class="btn-wood btn-sm" id="set-reset">Reset keys</button>
      </div>`;
  }
  function render() {
    const body = document.getElementById("modal-body");
    if (!body || !document.getElementById("set-back")) return;
    body.innerHTML = html();
    wire();
  }
  function wire() {
    const body = document.getElementById("modal-body");
    body.querySelectorAll("[data-gfx]").forEach((b) => { b.onclick = () => { setGfx(b.dataset.gfx); render(); }; });
    body.querySelectorAll("[data-hd]").forEach((b) => { b.onclick = () => { setHd(b.dataset.hd === "1"); render(); }; });
    body.querySelectorAll("[data-bind]").forEach((b) => {
      b.onclick = () => {
        stopCapture();
        body.querySelectorAll("[data-bind]").forEach((x) => x.classList.remove("listening"));
        capture = { id: b.dataset.bind };
        b.classList.add("listening"); b.textContent = "Press a key…";
        window.addEventListener("keydown", onCaptureKey, true);
      };
    });
    document.getElementById("set-reset").onclick = () => { stopCapture(); resetKeys(); render(); };
    document.getElementById("set-back").onclick = () => { stopCapture(); if (backFn) backFn(); else if (ACM.Game) ACM.Game.closeModal(); };
  }
  function open(onBack) {
    stopCapture();
    backFn = onBack || null;
    if (!ACM.Game || !ACM.Game.openModal) return;
    ACM.Game.openModal("⚙ Settings", html());
    wire();
  }
  // a capture left running when the window closes some other way
  document.addEventListener("click", (e) => { if (capture && !(e.target.closest && e.target.closest("[data-bind]"))) { stopCapture(); render(); } }, true);

  return {
    ACTIONS, GFX,
    gfx: () => data.gfx,
    full: () => data.gfx === "full",
    lite: () => data.gfx === "lite",
    off: () => data.gfx === "off",
    hd: () => data.hd,
    setHd, setGfx, key, setKey, resetKeys, is, actionFor, label,
    keyLabel: (id) => label(key(id)),
    onChange: (f) => listeners.push(f),
    open,
    isCapturing: () => !!capture
  };
})();
