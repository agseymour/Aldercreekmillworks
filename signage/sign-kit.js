/*
 * SignKit: draws classroom signs in the Blomidon Millworks style.
 * Needs ../pixel-font.js, ../art-icons.js and ../art-critters.js (the game's own art) and the Patrick Hand font.
 *
 * Every sign is painted at low "art" resolution with whole pixels, scaled up with nearest-neighbour to 300 dpi,
 * then the handwritten notes (and any small icons) are drawn on top at full printer resolution.
 *
 *   SignKit.render(spec, canvas)   paints a design into the canvas (resizes it) and returns { inches: [w, h] }
 *   SignKit.TEMPLATES              door | poster | tag | meter  (each: label, defaults)
 *   SignKit.PICTURES, SignKit.ICONS, SignKit.PAINTS
 *
 * A spec is plain JSON, so designs can be saved, shared and reloaded. Set spec.ink = true for the ink-saver look
 * (white background, outlined boards, no dark wood).
 */
window.SignKit = (function () {
  const DPI = 300;
  const PF = ACM.PixelFont;
  const COL = {
    outline: "#2a1a0e", cream: "#f6e7bf", parchment: "#f5ebd6", parchDark: "#e3d2b0", ink: "#241811", title: "#4a2c18",
    wood: "#6b4a2c", woodHi: "#7e5a37", woodLo: "#4e3420", wall: "#3b2416", brass: "#d49b35", brassHi: "#f0be59", brassLo: "#8a5a14",
    green: "#3c7a47", red: "#b5382a"
  };
  const PAINTS = { green: "#3f7d48", red: "#9e3426", wood: "#6b4a2c", blue: "#3a5f86", brass: "#a8741f", teal: "#2f6f6a", plum: "#6a3f6e", charcoal: "#3c3a38" };

  /* ------------------------------------------------------------------ small helpers */
  function rng(seed) { return function () { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16), q = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
    return "#" + ((1 << 24) + (q((n >> 16) & 255) << 16) + (q((n >> 8) & 255) << 8) + q(n & 255)).toString(16).slice(1);
  }
  function mix(a, b, t) {
    const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
    const ch = (s) => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t);
    return "#" + ((1 << 24) + (ch(16) << 16) + (ch(8) << 8) + ch(0)).toString(16).slice(1);
  }
  const clean = (t) => String(t == null ? "" : t).replace(/[’‘]/g, "'").replace(/[“”]/g, "'").replace(/…/g, "...");

  // render state
  let c, out, PX, INK, jobs;
  const R = (col, x, y, w, h) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w || 1), Math.round(h || 1)); };
  function ellipse(cx, cy, rx, ry, col) {
    c.fillStyle = col;
    for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry)))); c.fillRect(cx - w, cy + y, w * 2 + 1, 1); }
  }
  function ring(cx, cy, r, t, col, inner) { ellipse(cx, cy, r, r, col); ellipse(cx, cy, r - t, r - t, inner); }
  function slash(cx, cy, r, t, col) { for (let i = -r; i <= r; i++) R(col, cx + i - t / 2, cy + i - t / 2, t, t); }

  /* ------------------------------------------------------------------ surfaces */
  function planks(x, y, w, h, base, opts) {
    opts = opts || {};
    const r = rng(opts.seed || 7), ph = opts.plank || 16;
    for (let py = y; py < y + h; py += ph) {
      const hh = Math.min(ph, y + h - py), col = shade(base, 0.9 + r() * 0.2);
      R(col, x, py, w, hh);
      for (let g = 0; g < hh / 3; g++) {
        const gy = py + 2 + Math.floor(r() * (hh - 3)), gx = x + Math.floor(r() * w), gl = 10 + Math.floor(r() * 50);
        R(shade(col, r() < 0.5 ? 0.86 : 1.08), gx, gy, Math.min(gl, x + w - gx), 1);
      }
      if (r() < 0.45 && hh > 8 && w > 30) {
        const kx = x + 12 + Math.floor(r() * (w - 24)), ky = py + Math.floor(hh / 2);
        ellipse(kx, ky, 3, 2, shade(col, 0.7)); ellipse(kx, ky, 1, 1, shade(col, 0.5));
      }
      R(shade(col, 1.15), x, py, w, 1);
      if (py + hh < y + h) R(shade(base, 0.55), x, py + hh - 1, w, 1);
      if (opts.nails) { R(shade(base, 0.45), x + 4, py + 4, 2, 2); R(shade(base, 0.45), x + w - 6, py + 4, 2, 2); }
      if (opts.joints && r() < 0.7 && w > 70) { const jx = x + 30 + Math.floor(r() * (w - 60)); R(shade(base, 0.55), jx, py, 1, hh); }
    }
  }
  /* the wall behind everything */
  function wall(W, H, seed) {
    if (!INK) { planks(0, 0, W, H, COL.wall, { plank: 18, seed: seed || 21, nails: true }); return; }
    R("#ffffff", 0, 0, W, H);
    R(COL.woodLo, 5, 5, W - 10, 1); R(COL.woodLo, 5, H - 6, W - 10, 1); R(COL.woodLo, 5, 5, 1, H - 10); R(COL.woodLo, W - 6, 5, 1, H - 10);
    for (const [x, y] of [[3, 3], [W - 7, 3], [3, H - 7], [W - 7, H - 7]]) { R(COL.brassLo, x, y, 4, 4); R(COL.brass, x + 1, y + 1, 2, 2); }
  }
  function chains(x1, x2, hookY, toY) {
    for (const hx of [x1, x2]) {
      R(COL.brassLo, hx - 2, hookY - 2, 6, 4); R(COL.brass, hx - 1, hookY - 1, 4, 2);
      for (let cy = hookY + 2, k = 0; cy < toY; cy += 4, k++) {
        if (k % 2) { R("#5a4a2a", hx, cy, 2, 4); R(COL.brassHi, hx, cy, 1, 3); }
        else { R("#5a4a2a", hx - 1, cy, 4, 4); R(INK ? "#ffffff" : COL.outline, hx, cy + 1, 2, 2); }
      }
    }
  }
  /* a painted board (optionally hanging from chains) */
  function board(x, y, w, h, paint, opts) {
    opts = opts || {};
    if (opts.hang !== false) chains(x + Math.min(18, w / 5), x + w - Math.min(20, w / 5), opts.hookY == null ? 4 : opts.hookY, y);
    if (INK) {
      R(shade(paint, 0.6), x - 2, y - 2, w + 4, h + 4); R(mix(paint, "#ffffff", 0.88), x, y, w, h);
      const ln = mix(paint, "#ffffff", 0.55);
      R(ln, x + 3, y + 3, w - 6, 1); R(ln, x + 3, y + h - 4, w - 6, 1); R(ln, x + 3, y + 3, 1, h - 6); R(ln, x + w - 4, y + 3, 1, h - 6);
    } else {
      R("rgba(0,0,0,0.35)", x + 4, y + 5, w, h);
      R(COL.outline, x - 2, y - 2, w + 4, h + 4);
      planks(x, y, w, h, paint, { plank: opts.plank || 14, seed: opts.seed || 5, joints: true });
      R(shade(paint, 1.25), x, y, w, 1); R(shade(paint, 0.6), x, y + h - 1, w, 1);
      const ln = shade(paint, 0.55);
      R(ln, x + 3, y + 3, w - 6, 1); R(ln, x + 3, y + h - 4, w - 6, 1); R(ln, x + 3, y + 3, 1, h - 6); R(ln, x + w - 4, y + 3, 1, h - 6);
    }
    if (h > 20 && w > 30) for (const [nx, ny] of [[x + 7, y + 7], [x + w - 9, y + 7], [x + 7, y + h - 9], [x + w - 9, y + h - 9]]) { R(COL.brassLo, nx, ny, 2, 2); R(COL.brassHi, nx, ny, 1, 1); }
  }
  function frame(x, y, w, h, t) {
    if (INK) {
      R(COL.woodLo, x - 3, y - 3, w + 6, h + 6); R("#ffffff", x - 1, y - 1, w + 2, h + 2);
      for (const [bx, by] of [[x - 5, y - 5], [x + w - 1, y - 5], [x - 5, y + h - 1], [x + w - 1, y + h - 1]]) { R(COL.brassLo, bx, by, 6, 6); R(COL.brass, bx + 1, by + 1, 4, 4); }
      return;
    }
    R(COL.outline, x - t - 1, y - t - 1, w + 2 * t + 2, h + 2 * t + 2);
    planks(x - t, y - t, w + 2 * t, t, COL.wood, { plank: t, seed: 11 });
    planks(x - t, y + h, w + 2 * t, t, COL.wood, { plank: t, seed: 12 });
    for (const fx of [x - t, x + w]) { R(COL.woodLo, fx, y, t, h); R(COL.woodHi, fx + 1, y, 1, h); R(shade(COL.wood, 0.95), fx + 2, y, t - 3, h); }
    for (const [bx, by] of [[x - t, y - t], [x + w + t - 8, y - t], [x - t, y + h + t - 8], [x + w + t - 8, y + h + t - 8]]) {
      R(COL.brassLo, bx, by, 8, 8); R(COL.brass, bx, by, 7, 7); R(COL.brassHi, bx, by, 7, 1); R(COL.brassLo, bx + 3, by + 3, 1, 1);
    }
    R(COL.outline, x - 1, y - 1, w + 2, h + 2);
  }
  const panelColour = () => (INK ? "#ffffff" : COL.parchment);
  function parchment(x, y, w, h, opts) {
    opts = opts || {};
    if (INK) { R("#b89b6a", x - 1, y - 1, w + 2, h + 2); R("#ffffff", x, y, w, h); }
    else {
      const r = rng(3);
      if (opts.outline !== false) R(COL.outline, x - 1, y - 1, w + 2, h + 2);
      R(COL.parchDark, x, y, w, h); R(COL.parchment, x + 2, y + 2, w - 4, h - 4);
      for (let i = 0; i < (w * h) / 60; i++) R(r() < 0.5 ? "#eadcbf" : "#fbf4e3", x + 2 + r() * (w - 4), y + 2 + r() * (h - 4), 1, 1);
    }
    if (opts.tack) R(COL.brass, x + w / 2 - 2, y - 3, 4, 4);
  }
  function shelf(x, y, w) {
    if (INK) { R(COL.woodLo, x, y, w, 2); return; }
    R(COL.outline, x - 1, y - 1, w + 2, 6); R(COL.woodHi, x, y, w, 1); R(COL.wood, x, y + 1, w, 3);
  }

  /* ------------------------------------------------------------------ lettering */
  // pixel lettering on a painted board: cream with an outline (or dark paint colour in ink-saver mode)
  function boardLetters(text, x, y, scale, paint, opts) {
    opts = opts || {};
    text = clean(text);
    const align = opts.align || "center";
    if (INK) {
      PF.draw(c, text, x, y + Math.max(1, Math.round(scale / 3)), { color: mix(paint, "#ffffff", 0.6), align, scale });
      PF.draw(c, text, x, y, { color: opts.accent ? COL.brassLo : shade(paint, paint === PAINTS.wood ? 0.8 : 0.62), align, scale });
      return;
    }
    const col = opts.accent ? COL.brassHi : COL.cream;
    for (let d = 1; d <= (opts.depth || Math.max(1, Math.round(scale / 2.5))); d++) PF.draw(c, text, x, y + d, { color: COL.outline, align, scale });
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) PF.draw(c, text, x + dx, y + dy, { color: COL.outline, align, scale });
    PF.draw(c, text, x, y, { color: col, align, scale });
  }
  // pixel lettering on parchment: dark wood ink with a soft brass shadow
  function panelLetters(text, x, y, scale, colour, opts) {
    opts = opts || {};
    text = clean(text);
    const col = colour || COL.title;
    PF.draw(c, text, x, y + Math.max(1, Math.round(scale / 1.5)), { color: INK ? mix(col, "#ffffff", 0.75) : mix(col, COL.parchDark, 0.7), align: opts.align || "center", scale });
    PF.draw(c, text, x, y, { color: col, align: opts.align || "center", scale });
  }
  function wrapPixel(text, maxW, scale) {
    const lines = [];
    for (const para of clean(text).toUpperCase().split("\n")) {
      let cur = "";
      for (const w of para.split(" ")) { const t = cur ? cur + " " + w : w; if (PF.width(t, scale) <= maxW || !cur) cur = t; else { lines.push(cur); cur = w; } }
      lines.push(cur);
    }
    return lines;
  }
  /* biggest pixel-font scale that fits the box; returns { scale, lines } */
  function fitPixel(text, maxW, maxH, maxScale, gap) {
    for (let s = maxScale; s >= 1; s--) {
      const lines = wrapPixel(text, maxW, s), h = lines.length * 7 * s + (lines.length - 1) * (gap == null ? s * 2 : gap);
      if (lines.every((l) => PF.width(l, s) <= maxW) && h <= maxH) return { scale: s, lines, h };
    }
    const lines = wrapPixel(text, maxW, 1);
    return { scale: 1, lines, h: lines.length * 9 };
  }

  /* handwritten notes: laid out now (so callers know the height), drawn later at full resolution */
  const measurer = document.createElement("canvas").getContext("2d");
  function fontFor(pt) { return `${Math.round((pt * DPI) / 72)}px "Patrick Hand", "Comic Sans MS", sans-serif`; }
  function note(text, x, y, pt, opts) {
    opts = opts || {};
    text = clean(text);
    if (!text.trim()) return y;
    measurer.font = fontFor(pt);
    const maxW = (opts.maxW || 200) * PX, lh = (pt * DPI) / 72 * (opts.lineHeight || 1.15), lines = [];
    for (const para of text.split("\n")) {
      let cur = "";
      for (const w of para.split(" ")) { const s = cur ? cur + " " + w : w; if (measurer.measureText(s).width <= maxW || !cur) cur = s; else { lines.push(cur); cur = w; } }
      lines.push(cur);
    }
    let top = y * PX;
    if (opts.valign === "middle" && opts.boxH) top = (y + opts.boxH / 2) * PX - (lines.length * lh) / 2 + lh * 0.06;
    jobs.push({ kind: "text", lines, x: x * PX, y: top, lh, font: fontFor(pt), align: opts.align || "center", color: opts.color || COL.ink });
    return (top + lines.length * lh) / PX;
  }
  function bulletList(items, x, y, pt, maxW, opts) {
    opts = opts || {};
    let yy = y;
    for (const it of items) {
      if (!clean(it).trim()) continue;
      measurer.font = fontFor(pt);
      const bw = measurer.measureText("• ").width / PX;
      jobs.push({ kind: "text", lines: ["•"], x: x * PX, y: yy * PX, lh: 0, font: fontFor(pt), align: "left", color: opts.bullet || COL.red });
      yy = note(it, x + bw, yy, pt, { maxW: maxW - bw, align: "left", lineHeight: 1.05 }) + (opts.gap || 1.5);
    }
    return yy;
  }

  /* ------------------------------------------------------------------ pictures */
  const ICONS = ["safety_glasses", "ear_muffs", "face_shield", "dust_mask", "push_blocks", "tape_measure", "framing_square", "pencil", "hammer", "screwdriver", "crosscut_saw", "back_saw", "japanese_back_saw", "cordless_drill", "brad_nailer", "jigsaw", "recip_saw", "circular_saw", "mitre_saw", "table_saw", "band_saw", "scroll_saw", "drill_press", "belt_sander", "jointer", "planer", "hand_router", "router_table", "wood_lathe", "dust_collector", "riving_knife", "fire_extinguisher", "broom", "felling_axe", "watering_can"];
  const ICON_LABELS = { face_shield: "face shield", dust_mask: "dust mask", pencil: "carpenter's pencil", broom: "broom" };
  const extraCache = {};
  /* a few extra 32x32 icons in the same style as the game's (finished by the game's own shading pass) */
  function extraIcon(id) {
    if (extraCache[id]) return extraCache[id];
    const raw = document.createElement("canvas"); raw.width = raw.height = 32;
    const x = raw.getContext("2d"), P = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w || 1, h || 1); };
    if (id === "face_shield") {
      P("#3a3a3a", 6, 4, 20, 4); P("#555", 4, 6, 3, 8); P("#555", 25, 6, 3, 8);            // headband
      P("#cfe9f5", 6, 8, 20, 18); P("#bfe0f0", 7, 24, 18, 3); P("#e9f6fb", 8, 10, 3, 12);   // visor
      P("#9cc7da", 6, 8, 20, 1); P("#9cc7da", 6, 26, 20, 1);
    } else if (id === "dust_mask") {
      P("#e8e8e0", 7, 10, 18, 14); P("#f4f4ee", 9, 12, 14, 9); P("#d6d6cc", 8, 22, 16, 2);
      P("#9aa0a6", 13, 15, 6, 4); P("#6e7780", 14, 16, 4, 2);
      P("#2e9b6a", 2, 12, 5, 1); P("#2e9b6a", 25, 12, 5, 1); P("#2e9b6a", 2, 20, 5, 1); P("#2e9b6a", 25, 20, 5, 1);
    } else if (id === "pencil") {
      for (let i = 0; i < 20; i++) { P("#e2b04a", 6 + i, 22 - i, 4, 3); P("#c99632", 6 + i, 24 - i, 4, 1); }
      P("#e8c79a", 3, 24, 4, 3); P("#2a2a2a", 2, 27, 2, 2); P("#e07a7a", 26, 2, 4, 3);
    } else if (id === "broom") {
      for (let i = 0; i < 18; i++) P("#a8743f", 20 - Math.round(i * 0.45), 2 + i, 2, 1);
      P("#c0392b", 9, 19, 10, 2); P("#d9b45a", 6, 21, 15, 9); P("#b8933e", 6, 28, 15, 2);
      for (let i = 7; i < 21; i += 2) P("#b8933e", i, 22, 1, 6);
    }
    return (extraCache[id] = ACM.Icons.finish(raw));
  }
  const iconCanvas = (id) => (["face_shield", "dust_mask", "pencil", "broom"].includes(id) ? extraIcon(id) : ACM.Icons.get("tool:" + id));
  // an icon in art pixels (whole multiples of 32)
  function icon(id, x, y, scale) { c.imageSmoothingEnabled = false; c.drawImage(iconCanvas(id), Math.round(x), Math.round(y), 32 * scale, 32 * scale); }
  // an icon drawn at full printer resolution, at any whole number of printer pixels per icon pixel (for small tags)
  function fineIcon(id, x, y, devScale) { jobs.push({ kind: "icon", id, x: Math.round(x * PX), y: Math.round(y * PX), s: devScale }); }

  function squirrel(x, y) { const sq = document.createElement("canvas"); ACM.ArtCritters.drawSquirrel(sq); c.imageSmoothingEnabled = false; c.drawImage(sq, Math.round(x), Math.round(y)); return sq; }

  function squintFace(lx, ry) {
    ellipse(lx, ry, 27, 27, COL.outline); ellipse(lx, ry, 26, 26, "#e9b98c"); ellipse(lx + 4, ry + 5, 20, 19, "#e2ad80");
    ellipse(lx, ry - 19, 22, 8, "#5a3a22"); R("#5a3a22", lx - 25, ry - 19, 50, 6);
    const eye = (ex, d) => { for (let i = 0; i < 4; i++) { R(COL.outline, ex + d * (i * 2) - 1, ry - 9 + i * 2, 3, 2); R(COL.outline, ex + d * (i * 2) - 1, ry + 3 - i * 2, 3, 2); } };
    eye(lx - 15, 1); eye(lx + 15, -1);
    R(COL.outline, lx - 6, ry + 13, 12, 2); R(COL.outline, lx - 8, ry + 11, 2, 2); R(COL.outline, lx + 6, ry + 11, 2, 2);
    R("#d98a6a", lx - 21, ry + 3, 5, 3); R("#d98a6a", lx + 16, ry + 3, 5, 3);
  }
  // "not this / this": a crossed-out picture beside a ticked one
  function noYes(cx, y, p) {
    const lx = cx - 54, rx = cx + 54, ry = y + 36, bg = panelColour();
    ring(lx, ry, 36, 5, COL.red, INK ? "#ffffff" : bg);
    if (p.no === "squint") squintFace(lx, ry); else icon(p.no || "hammer", lx - 32, ry - 32, 2);
    slash(lx, ry, 25, 5, COL.red);
    ring(rx, ry, 36, 5, COL.green, INK ? "#ffffff" : "#e2efdb");
    icon(p.yes || "safety_glasses", rx - 32, ry - 34, 2);
    ellipse(rx + 22, ry + 22, 9, 9, COL.outline); ellipse(rx + 22, ry + 22, 8, 8, COL.green);
    for (let i = 0; i < 3; i++) R("#fff", rx + 17 + i, ry + 21 + i, 2, 2);
    for (let i = 0; i < 6; i++) R("#fff", rx + 20 + i, ry + 23 - i, 2, 2);
    if (p.noLabel) PF.draw(c, clean(p.noLabel), lx, ry + 42, { color: COL.red, align: "center", scale: 2 });
    if (p.yesLabel) PF.draw(c, clean(p.yesLabel), rx, ry + 42, { color: COL.green, align: "center", scale: 2 });
    return ry + (p.noLabel || p.yesLabel ? 58 : 42);
  }
  // a pegboard "shadow board": painted outlines show where each tool lives, one tool heading home
  function shadowBoard(cx, y, p) {
    const w = 186, h = 96, x = cx - w / 2;
    R(COL.outline, x - 1, y - 1, w + 2, h + 2); R(INK ? "#fbf3e4" : "#c9a272", x, y, w, h);
    for (let py = y + 5; py < y + h; py += 8) for (let px = x + 5; px < x + w; px += 8) R(INK ? "#d9c7a6" : "#8f6a42", px, py, 2, 2);
    const tools = p.tools || ["hammer", "screwdriver", "tape_measure", "framing_square", "crosscut_saw"], gap = w / tools.length;
    tools.forEach((t, i) => {
      const ix = x + gap * i + gap / 2 - 16, iy = y + 10;
      if (i === (p.missing == null ? 0 : p.missing)) {
        // the painted outline of the missing tool
        const sil = document.createElement("canvas"); sil.width = sil.height = 32; const sc = sil.getContext("2d");
        sc.drawImage(iconCanvas(t), 0, 0); sc.globalCompositeOperation = "source-in"; sc.fillStyle = COL.red; sc.fillRect(0, 0, 32, 32);
        c.drawImage(sil, ix, iy);
        c.globalCompositeOperation = "source-over";
        const fill = document.createElement("canvas"); fill.width = fill.height = 32; const fc = fill.getContext("2d");
        fc.drawImage(iconCanvas(t), 2, 2, 28, 28); fc.globalCompositeOperation = "source-in"; fc.fillStyle = INK ? "#fbf3e4" : "#c9a272"; fc.fillRect(0, 0, 32, 32);
        c.drawImage(fill, ix, iy);
        icon(t, ix + 6, iy + 44, 1);                                     // ... and the tool on its way back
        R(COL.green, ix + 14, iy + 36, 4, 6); R(COL.green, ix + 12, iy + 34, 8, 2); R(COL.green, ix + 14, iy + 32, 4, 2);
      } else {
        R(COL.outline, ix + 15, iy - 4, 2, 4);                          // peg
        icon(t, ix, iy, 1);
      }
    });
    return y + h + 4;
  }
  // four little panels: tools, space, yourself, peers
  function fourPanels(cx, y, p) {
    const items = p.items || [["crosscut_saw", "TOOLS"], ["broom", "SPACE"], ["safety_glasses", "YOURSELF"], ["people", "PEERS"]];
    const pw = 50, gap = 4, x0 = cx - (items.length * pw + (items.length - 1) * gap) / 2;
    items.forEach(([id, label], i) => {
      const x = x0 + i * (pw + gap);
      R(COL.outline, x - 1, y - 1, pw + 2, 58); R(INK ? "#ffffff" : "#efe1c4", x, y, pw, 56);
      if (id === "people") people(x + pw / 2, y + 6); else icon(id, x + pw / 2 - 16, y + 6, 1);
      PF.draw(c, label, x + pw / 2, y + 44, { color: COL.title, align: "center", scale: 1 });
    });
    return y + 62;
  }
  // two small folks side by side
  function people(cx, y) {
    for (const [dx, shirt] of [[-8, "#3a5f86"], [8, "#3f7d48"]]) {
      const x = cx + dx;
      ellipse(x, y + 7, 5, 5, COL.outline); ellipse(x, y + 7, 4, 4, "#e9b98c");
      R(COL.outline, x - 7, y + 13, 14, 16); R(shirt, x - 6, y + 14, 12, 14); R(shade(shirt, 1.2), x - 6, y + 14, 12, 2);
      R(COL.outline, x - 2, y + 6, 1, 1); R(COL.outline, x + 1, y + 6, 1, 1); R("#b8705a", x - 1, y + 9, 3, 1);
    }
    R("#e9b98c", cx - 2, y + 18, 4, 3);                                  // handshake
  }
  // measure twice, cut once
  function measureTwice(cx, y) {
    icon("tape_measure", cx - 92, y + 4, 2); icon("pencil", cx - 24, y + 4, 2); icon("back_saw", cx + 44, y + 4, 2);
    PF.draw(c, "X2", cx - 60, y + 66, { color: COL.green, align: "center", scale: 2 });
    PF.draw(c, "X1", cx + 76, y + 66, { color: COL.red, align: "center", scale: 2 });
    return y + 84;
  }
  // a raised hand and a speech bubble
  function askHelp(cx, y, p) {
    const bx = cx - 20, bw = 100, bh = 40;
    R(COL.outline, bx - 1, y - 1, bw + 2, bh + 2); R("#ffffff", bx, y, bw, bh);
    for (let i = 0; i < 9; i++) { R(COL.outline, bx + 6 - i, y + bh + i, 1, 1); R(COL.outline, bx + 16 - i * 1.6, y + bh + i, 1, 1); R("#ffffff", bx + 7 - i, y + bh - 1 + i, Math.max(0, 9 - i * 0.6), 1); }
    PF.draw(c, clean(p.bubble || "CAN YOU"), bx + bw / 2, y + 9, { color: COL.title, align: "center", scale: 2 });
    PF.draw(c, clean(p.bubble2 == null ? "SHOW ME?" : p.bubble2), bx + bw / 2, y + 24, { color: COL.title, align: "center", scale: 2 });
    // hand
    const hx = cx - 70, hy = y + 4;
    R(COL.outline, hx - 1, hy + 14, 22, 26); R("#e9b98c", hx, hy + 15, 20, 24);
    for (let f = 0; f < 4; f++) { R(COL.outline, hx + f * 5 - 1, hy - 1 + (f === 0 || f === 3 ? 4 : 0), 6, 18); R("#e9b98c", hx + f * 5, hy + (f === 0 || f === 3 ? 4 : 0), 4, 17); }
    R(COL.outline, hx + 19, hy + 20, 8, 6); R("#e9b98c", hx + 20, hy + 21, 6, 4);
    R(COL.outline, hx + 3, hy + 40, 14, 14); R("#3a5f86", hx + 4, hy + 40, 12, 13);
    return y + 58;
  }
  // a pile of sawdust for the meter
  function sawdustPile(cx, y, w) {
    const r = rng(9);
    for (let i = 0; i < w * 3; i++) { const dx = (r() - 0.5) * w, hgt = (1 - Math.abs(dx) / (w / 2)) * (w / 4); R(["#dcb678", "#c9a062", "#eacb8e"][i % 3], cx + dx, y - r() * hgt, 2, 2); }
  }

  const PICTURES = {
    none: { label: "No picture", draw: (cx, y) => y },
    icon: { label: "One tool icon", draw: (cx, y, p) => { const s = p.scale || 3; icon(p.icon || "hammer", cx - 16 * s, y, s); return y + 32 * s + 2; } },
    icons: { label: "Row of tool icons", draw: (cx, y, p) => { const list = p.icons || ["hammer", "tape_measure", "framing_square"], s = list.length > 3 ? 1 : 2, gap = 8; const tw = list.length * 32 * s + (list.length - 1) * gap; list.forEach((k, i) => icon(k, cx - tw / 2 + i * (32 * s + gap), y, s)); return y + 32 * s + 4; } },
    noYes: { label: "Not this / This (crossed out vs ticked)", draw: noYes },
    squirrel: { label: "The giant squirrel", draw: (cx, y) => { squirrel(cx - 36, y); return y + 66; } },
    shadowBoard: { label: "Tool wall with outlines", draw: shadowBoard },
    fourPanels: { label: "Four panels: tools / space / yourself / peers", draw: fourPanels },
    measureTwice: { label: "Measure twice, cut once", draw: measureTwice },
    askHelp: { label: "Raised hand + speech bubble", draw: askHelp }
  };

  /* ------------------------------------------------------------------ templates */
  function doorSign(s) {
    const W = 330, H = 255, paint = PAINTS[s.paint] || s.paint || PAINTS.green;
    wall(W, H, 21);
    const bx = 22, by = 34, bw = W - 44, bh = 118;
    board(bx, by, bw, bh, paint, { seed: 4 });
    let ty = by + 12;
    if (s.kicker) { boardLetters(s.kicker, W / 2, ty, 1, paint, { accent: true, depth: 1 }); ty += 14; }
    if (s.heading) { boardLetters(s.heading, W / 2, ty, 3, paint); ty += 26; }
    const fit = fitPixel(s.title || "", bw - 28, by + bh - 10 - ty, 9, 6);
    let ly = ty + Math.max(0, (by + bh - 10 - ty - fit.h) / 2);
    fit.lines.forEach((l) => { boardLetters(l, W / 2, ly, fit.scale, paint); ly += 7 * fit.scale + 6; });
    const sq = !!s.squirrel, px = sq ? 24 : 46, pw = sq ? W - 112 : W - 92, py = by + bh + 12, ph = 22;
    if (s.note) { parchment(px, py, pw, ph, { tack: true }); note(s.note, px + pw / 2, py, s.noteSize || 26, { maxW: pw - 8, valign: "middle", boxH: ph }); }
    const kit = (s.shelf || []).slice(0, sq ? 5 : 6);
    const rw = sq ? W - 104 : W - 40;
    if (kit.length) {
      shelf(20, H - 24, rw);
      const gap = (rw - kit.length * 32) / (kit.length + 1);
      kit.forEach((k, i) => icon(k, 20 + gap + i * (32 + gap), H - 56, 1));
    }
    if (sq) squirrel(W - 74, H - 86);
    return [11, 8.5];
  }

  function poster(s) {
    const W = 255, H = 330, paint = PAINTS[s.paint] || s.paint || PAINTS.wood;
    wall(W, H, 30 + (s.seed || 0));
    let fy = 30;
    if (s.kicker) {
      const ks = PF.width(clean(s.kicker), 2) <= W - 76 ? 2 : 1, bh = ks === 2 ? 26 : 20;
      board(30, 16, W - 60, bh, paint, { hookY: 2, plank: 10, seed: 40 + (s.seed || 0) });
      boardLetters(s.kicker, W / 2, 16 + (bh - 7 * ks) / 2, ks, paint, { accent: true, depth: 1 });
      fy = 16 + bh + 18;
    }
    const fx = 22, fw = W - 44, fh = H - fy - 30;
    frame(fx, fy, fw, fh, 8); parchment(fx, fy, fw, fh, { outline: false });
    // lay the picture, title and note out once off-canvas to measure them, then draw them centred in the panel
    const ptype = (s.picture && PICTURES[s.picture.type]) ? s.picture.type : "none", pic = PICTURES[ptype];
    const content = (top) => {
      const artBottom = ptype === "none" ? top : pic.draw(W / 2, top, s.picture || {});
      const room = fy + fh - 10 - artBottom - (s.note ? 44 : 6);
      const fit = fitPixel(s.title || "", fw - 16, Math.max(30, room), s.titleMax || 5, null);
      let ty = artBottom + (ptype === "none" ? 0 : 10);
      fit.lines.forEach((l) => { panelLetters(l, W / 2, ty, fit.scale, s.titleColour); ty += 7 * fit.scale + fit.scale * 2; });
      return s.note ? note(s.note, W / 2, ty + 6, s.noteSize || 26, { maxW: fw - 24 }) : ty;
    };
    const real = c, realJobs = jobs;
    c = document.createElement("canvas").getContext("2d"); jobs = [];
    const used = content(fy + 10) - (fy + 10);
    c = real; jobs = realJobs;
    content(fy + 10 + Math.max(0, Math.floor((fh - 20 - used) / 2)));
    if (s.footer) boardLetters(s.footer, W / 2, H - 19, 1, COL.wood, { accent: true, depth: 1 });
    return [8.5, 11];
  }

  /* business-card machine tag, 3.5 x 2 in */
  function machineTag(s) {
    const W = 210, H = 120, paint = PAINTS[s.paint] || s.paint || PAINTS.wood;
    if (INK) { R("#ffffff", 0, 0, W, H); R(COL.woodLo, 2, 2, W - 4, 1); R(COL.woodLo, 2, H - 3, W - 4, 1); R(COL.woodLo, 2, 2, 1, H - 4); R(COL.woodLo, W - 3, 2, 1, H - 4); }
    else { parchment(0, 0, W, H, { outline: false }); R(COL.woodLo, 0, 0, W, 2); R(COL.woodLo, 0, H - 2, W, 2); R(COL.woodLo, 0, 0, 2, H); R(COL.woodLo, W - 2, 0, 2, H); }
    // header strip
    const hh = 24;
    if (INK) { R(shade(paint, 0.6), 2, 2, W - 4, hh); R(mix(paint, "#ffffff", 0.88), 3, 3, W - 6, hh - 2); }
    else { planks(2, 2, W - 4, hh, paint, { plank: 12, seed: 8 }); R(COL.outline, 2, hh + 2, W - 4, 1); }
    const name = clean(s.title || "MACHINE"), ns = PF.width(name, 2) <= W - 16 ? 2 : 1;
    boardLetters(name, W / 2, 2 + (hh - 7 * ns) / 2, ns, paint, { depth: 1 });
    // machine picture
    const ix = 8, iy = hh + 10;
    if (!INK) { R("#e9d9b6", ix - 2, iy - 2, 68, 68); }
    else { R("#d9c7a6", ix - 2, iy - 2, 68, 1); R("#d9c7a6", ix - 2, iy + 65, 68, 1); R("#d9c7a6", ix - 2, iy - 2, 1, 68); R("#d9c7a6", ix + 65, iy - 2, 1, 68); }
    if (s.icon) icon(s.icon, ix, iy, 2);
    // PPE row, drawn fine (each icon 0.27 in)
    const ppe = (s.ppe || []).slice(0, 4), rx = 82;
    if (ppe.length) {
      PF.draw(c, "WEAR:", rx, hh + 9, { color: COL.title, scale: 1 });
      ppe.forEach((p, i) => fineIcon(p, rx + 30 + i * 21, hh + 3, 3));
    }
    // rules
    bulletList(s.rules || [], rx, hh + (ppe.length ? 26 : 8), s.noteSize || 9, W - rx - 7, { gap: 0.8 });
    // footer
    if (s.footer) {
      R(INK ? "#ffffff" : COL.parchment, 3, H - 16, W - 6, 13);
      const fs = clean(s.footer);
      PF.draw(c, fs, W / 2, H - 13, { color: COL.red, align: "center", scale: 1 });
    }
    return [3.5, 2];
  }

  /* sawdust meter: a tall gauge with coloured zones, and a pointer to cut out and clip on */
  function meter(s) {
    const W = 255, H = 330, paint = PAINTS[s.paint] || s.paint || PAINTS.wood;
    wall(W, H, 33);
    board(30, 14, W - 60, 30, paint, { hookY: 2, plank: 10, seed: 41 });
    boardLetters(s.title || "SAWDUST METER", W / 2, 22, 2, paint, { depth: 1 });
    const fx = 18, fy = 58, fw = W - 36, fh = H - 82;
    frame(fx, fy, fw, fh, 7); parchment(fx, fy, fw, fh, { outline: false });
    const zones = s.zones || [];
    const gx = fx + 36, gw = 30, gy = fy + 14, gh = fh - 78;
    R(COL.outline, gx - 2, gy - 2, gw + 4, gh + 4);
    // each zone covers from% .. to% of the gauge
    zones.forEach((z) => {
      const y1 = gy + gh * (1 - z.to / 100), y2 = gy + gh * (1 - z.from / 100), col = z.colour;
      if (INK) { R(mix(col, "#ffffff", 0.75), gx, y1, gw, y2 - y1); R(col, gx, y1, gw, 1); }
      else { R(col, gx, y1, gw, y2 - y1); R(shade(col, 1.18), gx, y1, 3, y2 - y1); R(shade(col, 0.8), gx + gw - 3, y1, 3, y2 - y1); }
      const midY = (y1 + y2) / 2, lx = gx + gw + 28;
      R(col, gx + gw + 2, y1, 22, 1);                                     // zone boundary tick
      const lab = clean(z.label), ls = PF.width(lab, 2) <= fx + fw - lx - 6 ? 2 : 1;
      PF.draw(c, lab, lx, midY - (z.note ? 14 : 4) - (ls === 1 ? -4 : 0), { color: shade(col, 0.75), scale: ls });
      if (z.note) note(z.note, lx, midY - (ls === 2 ? 0 : 2), s.noteSize || 20, { maxW: fx + fw - lx - 6, align: "left" });
    });
    for (let p = 0; p <= 100; p += 10) {                                  // ticks and numbers
      const y = Math.round(gy + gh * (1 - p / 100));
      R(COL.outline, gx - 7, y, p % 50 ? 5 : 7, 1);
      if (p % 20 === 0) PF.draw(c, p + "%", gx - 9, y - 3, { color: COL.title, align: "right", scale: 1 });
    }
    sawdustPile(gx + gw / 2, gy + gh + 12, 46);
    // the pointer to cut out
    const py = fy + fh - 46, px = fx + 14;
    c.fillStyle = COL.outline;
    for (let x = px; x < px + 120; x += 4) c.fillRect(x, py, 2, 1), c.fillRect(x, py + 34, 2, 1);
    for (let y = py; y < py + 34; y += 4) c.fillRect(px, y, 1, 2), c.fillRect(px + 120, y, 1, 2);
    const ay = py + 17;
    R(COL.outline, px + 20, ay - 5, 70, 11); R(COL.red, px + 21, ay - 4, 68, 9);
    for (let i = 0; i < 12; i++) { R(COL.outline, px + 6 + i, ay - i - 1, 1, i * 2 + 3); R(COL.red, px + 8 + i, ay - i + 1, 1, Math.max(0, i * 2 - 1)); }
    PF.draw(c, "TODAY", px + 56, ay - 3, { color: "#ffffff", align: "center", scale: 1 });
    if (s.cutNote) note(s.cutNote, px + 126, py + 2, 17, { maxW: fx + fw - px - 132, align: "left" });
    if (s.footer) boardLetters(s.footer, W / 2, H - 15, 1, COL.wood, { accent: true, depth: 1 });
    return [8.5, 11];
  }

  const TEMPLATES = {
    door: { label: "Door sign (landscape letter)", art: [330, 255], px: 10, draw: doorSign,
      defaults: { kicker: "BLOMIDON MILLWORKS", heading: "SHOP", title: "OPEN", paint: "green", note: "Come on in!", shelf: ["safety_glasses", "tape_measure", "hammer", "framing_square", "crosscut_saw", "ear_muffs"], squirrel: false } },
    poster: { label: "Poster (portrait letter)", art: [255, 330], px: 10, draw: poster,
      defaults: { kicker: "SHOP EXPECTATION", title: "Your rule here", note: "One plain sentence explaining why.", footer: "BLOMIDON MILLWORKS", paint: "wood", picture: { type: "icon", icon: "hammer", scale: 3 } } },
    tag: { label: "Machine tag (business card 3.5 x 2 in)", art: [210, 120], px: 5, draw: machineTag,
      defaults: { title: "TABLE SAW", icon: "table_saw", paint: "wood", ppe: ["safety_glasses", "ear_muffs"], rules: ["Rule one", "Rule two", "Rule three"], footer: "PERMIT + TEACHER OK FIRST" } },
    meter: { label: "Sawdust meter (portrait letter)", art: [255, 330], px: 10, draw: meter,
      defaults: { title: "SAWDUST METER", paint: "wood", footer: "BLOMIDON MILLWORKS", cutNote: "Cut out the pointer and clip it beside the meter.",
        zones: [{ from: 0, to: 20, label: "CLEAN", note: "Nice work.", colour: "#3c7a47" }, { from: 20, to: 50, label: "DUSTY", note: "Sweep your area.", colour: "#c9a227" }, { from: 50, to: 75, label: "SWEEP NOW", note: "Everyone sweeps.", colour: "#d9772b" }, { from: 75, to: 100, label: "TAGGED OUT", note: "Machines off.", colour: "#b5382a" }] } }
  };

  /* ------------------------------------------------------------------ render */
  function render(spec, canvas) {
    const T = TEMPLATES[spec.template] || TEMPLATES.poster;
    const s = Object.assign({}, T.defaults, spec);
    PX = T.px; INK = !!s.ink; jobs = [];
    const art = document.createElement("canvas"); art.width = T.art[0]; art.height = T.art[1];
    c = art.getContext("2d"); c.imageSmoothingEnabled = false;
    const inches = T.draw(s);
    canvas.width = T.art[0] * PX; canvas.height = T.art[1] * PX;
    out = canvas.getContext("2d"); out.imageSmoothingEnabled = false;
    out.drawImage(art, 0, 0, canvas.width, canvas.height);
    for (const j of jobs) {
      if (j.kind === "icon") { out.imageSmoothingEnabled = false; out.drawImage(iconCanvas(j.id), j.x, j.y, Math.round(32 * j.s), Math.round(32 * j.s)); continue; }
      out.font = j.font; out.textAlign = j.align; out.textBaseline = "top"; out.fillStyle = j.color;
      j.lines.forEach((l, i) => out.fillText(l, j.x, j.y + i * j.lh));
    }
    return { inches };
  }
  const ready = () => document.fonts.load('40px "Patrick Hand"');

  /* characters the pixel font can letter (others print as "?") */
  function unsupported(text) {
    const bad = new Set();
    for (const ch of clean(text).toUpperCase()) if (ch !== "\n" && PF.width(ch) && !/[A-Z0-9 .,:'!?\-—•\/&()★%+#=]/.test(ch)) bad.add(ch);
    return [...bad];
  }
  const iconURL = (id) => iconCanvas(id).toDataURL();

  return { render, ready, TEMPLATES, PICTURES, ICONS, ICON_LABELS, PAINTS, unsupported, iconURL };
})();
