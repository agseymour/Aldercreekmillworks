window.ACM = window.ACM || {};

/**
 * ACM.Fit: sizes the game screen to the window.
 *  - Height: it measures everything around the game canvas (HUD, hotbar, hint bars) and gives the canvas what's
 *    left, so the hotbar never falls off the bottom of a short Chromebook screen.
 *  - Width: the game view is always 500 px tall inside, but its width follows the room available, from the classic
 *    1.68:1 up to 2.8:1, so wide screens show more of the world instead of dark bars at the sides.
 * The D-pad is pinned to the canvas's corner.
 *  - Mini-games in a window: on a short screen (a Chromebook, or any laptop with display scaling) the picture
 *    of a mini-game shrinks just enough that the buttons and messages under it stay on screen without scrolling.
 */
ACM.Fit = (function () {
  const MIN_AR = 840 / 500, MAX_AR = 2.8, VIEW_H = 500, MAX_H = 640;
  let raf = 0;
  function fit() {
    raf = 0;
    const shell = document.getElementById("app-shell"), cv = document.getElementById("game-canvas");
    if (!shell || !cv) return;
    const fs = document.body.classList.contains("fs");
    const wrap = cv.parentElement;
    const availW = Math.max(200, (wrap ? wrap.clientWidth : shell.clientWidth));
    const chrome = shell.offsetHeight - cv.offsetHeight;
    const room = Math.max(200, window.innerHeight - chrome - (fs ? 4 : 12));
    // as tall as the room allows (capped on big monitors so the pixels don't get huge), but never so tall that
    // even the classic shape would overflow the width
    const h = Math.floor(Math.min(room, fs ? 1e9 : MAX_H, availW / MIN_AR));
    const ar = Math.max(MIN_AR, Math.min(MAX_AR, availW / h));
    const w = Math.floor(h * ar);
    if (ACM.World && ACM.World.setViewWidth) ACM.World.setViewWidth(VIEW_H * ar);
    cv.style.width = w + "px";
    cv.style.height = h + "px";
    document.documentElement.style.setProperty("--canvas-max-h", h + "px");
    const pad = document.getElementById("dpad-controls");
    if (pad) { pad.style.top = cv.offsetTop + cv.offsetHeight - pad.offsetHeight - 12 + "px"; pad.style.left = cv.offsetLeft + 12 + "px"; pad.style.bottom = "auto"; }
  }
  const later = () => { if (!raf) raf = requestAnimationFrame(fit); };

  /* ---- mini-game windows ---- */
  // the play areas of mini-games (not reading pictures like a machine's info card, which can scroll)
  const GAME_CV = "#sg-cv, #fx-canvas, #fg-cv, #edge-cv, #tape-canvas, #ms-cv, #dl-pad, #dl-meter-cv, #sf-art, .work-fx .insp-cv";
  const MIN_H = 90;               // never smaller than this (px tall), or the game gets hard to see
  let mraf = 0;
  function fitModal() {
    mraf = 0;
    const body = document.getElementById("modal-body");
    if (!body || !body.offsetParent) return;
    const cvs = Array.from(body.querySelectorAll(GAME_CV));
    if (!cvs.length) return;
    // back to full size first, then measure what doesn't fit
    cvs.forEach((cv) => {
      if (cv.dataset.fitMax == null) cv.dataset.fitMax = cv.style.maxWidth || "";
      cv.style.maxWidth = cv.dataset.fitMax;
    });
    let over = body.scrollHeight - body.clientHeight;
    if (over <= 1) return;
    // take the room from the tallest picture first
    cvs.sort((a, b) => b.offsetHeight - a.offsetHeight);
    for (const cv of cvs) {
      const h = cv.offsetHeight, w = cv.offsetWidth;
      if (!h || !w || h <= MIN_H) continue;
      const nh = Math.max(MIN_H, h - over - 2);
      cv.style.maxWidth = Math.floor((nh * w) / h) + "px";
      over = body.scrollHeight - body.clientHeight;
      if (over <= 1) break;
    }
  }
  const modalLater = () => { if (!mraf) mraf = requestAnimationFrame(fitModal); };
  window.addEventListener("resize", modalLater);
  document.addEventListener("fullscreenchange", modalLater);
  window.addEventListener("DOMContentLoaded", () => {
    const body = document.getElementById("modal-body"), overlay = document.getElementById("modal-overlay");
    if (!body || !window.MutationObserver) return;
    // a new window, a new step in the same window, or the window being shown
    new MutationObserver(modalLater).observe(body, { childList: true });
    if (overlay) new MutationObserver(modalLater).observe(overlay, { attributes: true, attributeFilter: ["class"] });
  });
  window.addEventListener("resize", later);
  window.addEventListener("orientationchange", later);
  document.addEventListener("fullscreenchange", later);
  document.addEventListener("webkitfullscreenchange", later);
  if (window.ResizeObserver) window.addEventListener("DOMContentLoaded", () => {
    const ro = new ResizeObserver(later);
    ["app-shell", "top-hud", "hotbar-wrap", "interaction-banner", "objective-bar"].forEach((id) => { const el = document.getElementById(id); if (el) ro.observe(el); });
  });
  window.addEventListener("load", later);
  return { fit: later, fitModal: modalLater };
})();
