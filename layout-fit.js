window.ACM = window.ACM || {};

/**
 * ACM.Fit: keeps the whole game on one screen on short displays (a Chromebook's browser window is often only
 * 600–660 px tall). It measures everything around the game canvas (HUD, hotbar, hint bar) and caps the canvas
 * height to what's left, so the hotbar never falls off the bottom. The D-pad is pinned to the canvas's corner.
 */
ACM.Fit = (function () {
  let raf = 0;
  function fit() {
    raf = 0;
    const shell = document.getElementById("app-shell"), cv = document.getElementById("game-canvas");
    if (!shell || !cv || document.body.classList.contains("fs")) return;
    const chrome = shell.offsetHeight - cv.offsetHeight;
    const room = window.innerHeight - chrome - 12;
    document.documentElement.style.setProperty("--canvas-max-h", Math.max(220, Math.min(500, room)) + "px");
    const pad = document.getElementById("dpad-controls");
    if (pad) { pad.style.top = cv.offsetTop + cv.offsetHeight - pad.offsetHeight - 12 + "px"; pad.style.left = cv.offsetLeft + 12 + "px"; pad.style.bottom = "auto"; }
  }
  const later = () => { if (!raf) raf = requestAnimationFrame(fit); };
  window.addEventListener("resize", later);
  window.addEventListener("orientationchange", later);
  if (window.ResizeObserver) window.addEventListener("DOMContentLoaded", () => {
    const ro = new ResizeObserver(later);
    ["app-shell", "top-hud", "hotbar-wrap", "interaction-banner", "objective-bar"].forEach((id) => { const el = document.getElementById(id); if (el) ro.observe(el); });
  });
  window.addEventListener("load", later);
  return { fit: later };
})();
