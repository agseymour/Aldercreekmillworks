window.ACM = window.ACM || {};

/**
 * ACM.Fit: sizes the game screen to the window.
 *  - Height: it measures everything around the game canvas (HUD, hotbar, hint bars) and gives the canvas what's
 *    left, so the hotbar never falls off the bottom of a short Chromebook screen.
 *  - Width: the game view is always 500 px tall inside, but its width follows the room available, from the classic
 *    1.68:1 up to 2.8:1, so wide screens show more of the world instead of dark bars at the sides.
 * The D-pad is pinned to the canvas's corner.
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
  window.addEventListener("resize", later);
  window.addEventListener("orientationchange", later);
  document.addEventListener("fullscreenchange", later);
  document.addEventListener("webkitfullscreenchange", later);
  if (window.ResizeObserver) window.addEventListener("DOMContentLoaded", () => {
    const ro = new ResizeObserver(later);
    ["app-shell", "top-hud", "hotbar-wrap", "interaction-banner", "objective-bar"].forEach((id) => { const el = document.getElementById(id); if (el) ro.observe(el); });
  });
  window.addEventListener("load", later);
  return { fit: later };
})();
