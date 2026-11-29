window.ACM = window.ACM || {};

/**
 * ACM.PixelFont: a small hand-made 5x7 pixel font for signs, drawn as whole pixels with fillRect.
 * Browser text is smoothed, so once the pixel art is scaled up it turns blurry; these letters stay as crisp as
 * the rest of the art at any size. Signs are lettered in capitals, like painted or carved wooden signs.
 *   draw(ctx, text, x, y, { color, shadow, align: "left"|"center"|"right", scale })   y is the top of the letters
 *   width(text, scale) -> pixels
 */
ACM.PixelFont = (function () {
  // each glyph: 7 rows of 5 columns ("#" = ink). Narrow glyphs use fewer columns.
  const G = {
    A: [" ### ", "#   #", "#   #", "#####", "#   #", "#   #", "#   #"],
    B: ["#### ", "#   #", "#   #", "#### ", "#   #", "#   #", "#### "],
    C: [" ### ", "#   #", "#    ", "#    ", "#    ", "#   #", " ### "],
    D: ["#### ", "#   #", "#   #", "#   #", "#   #", "#   #", "#### "],
    E: ["#####", "#    ", "#    ", "#### ", "#    ", "#    ", "#####"],
    F: ["#####", "#    ", "#    ", "#### ", "#    ", "#    ", "#    "],
    G: [" ### ", "#   #", "#    ", "# ###", "#   #", "#   #", " ####"],
    H: ["#   #", "#   #", "#   #", "#####", "#   #", "#   #", "#   #"],
    I: ["###", " # ", " # ", " # ", " # ", " # ", "###"],
    J: ["  ###", "   # ", "   # ", "   # ", "   # ", "#  # ", " ##  "],
    K: ["#   #", "#  # ", "# #  ", "##   ", "# #  ", "#  # ", "#   #"],
    L: ["#    ", "#    ", "#    ", "#    ", "#    ", "#    ", "#####"],
    M: ["#   #", "## ##", "# # #", "# # #", "#   #", "#   #", "#   #"],
    N: ["#   #", "##  #", "# # #", "#  ##", "#   #", "#   #", "#   #"],
    O: [" ### ", "#   #", "#   #", "#   #", "#   #", "#   #", " ### "],
    P: ["#### ", "#   #", "#   #", "#### ", "#    ", "#    ", "#    "],
    Q: [" ### ", "#   #", "#   #", "#   #", "# # #", "#  # ", " ## #"],
    R: ["#### ", "#   #", "#   #", "#### ", "# #  ", "#  # ", "#   #"],
    S: [" ####", "#    ", "#    ", " ### ", "    #", "    #", "#### "],
    T: ["#####", "  #  ", "  #  ", "  #  ", "  #  ", "  #  ", "  #  "],
    U: ["#   #", "#   #", "#   #", "#   #", "#   #", "#   #", " ### "],
    V: ["#   #", "#   #", "#   #", "#   #", "#   #", " # # ", "  #  "],
    W: ["#   #", "#   #", "#   #", "# # #", "# # #", "## ##", "#   #"],
    X: ["#   #", "#   #", " # # ", "  #  ", " # # ", "#   #", "#   #"],
    Y: ["#   #", "#   #", " # # ", "  #  ", "  #  ", "  #  ", "  #  "],
    Z: ["#####", "    #", "   # ", "  #  ", " #   ", "#    ", "#####"],
    0: [" ### ", "#   #", "#  ##", "# # #", "##  #", "#   #", " ### "],
    1: [" # ", "## ", " # ", " # ", " # ", " # ", "###"],
    2: [" ### ", "#   #", "    #", "   # ", "  #  ", " #   ", "#####"],
    3: ["#### ", "    #", "    #", " ### ", "    #", "    #", "#### "],
    4: ["   # ", "  ## ", " # # ", "#  # ", "#####", "   # ", "   # "],
    5: ["#####", "#    ", "#### ", "    #", "    #", "#   #", " ### "],
    6: [" ### ", "#    ", "#    ", "#### ", "#   #", "#   #", " ### "],
    7: ["#####", "    #", "   # ", "  #  ", " #   ", " #   ", " #   "],
    8: [" ### ", "#   #", "#   #", " ### ", "#   #", "#   #", " ### "],
    9: [" ### ", "#   #", "#   #", " ####", "    #", "    #", " ### "],
    " ": ["   ", "   ", "   ", "   ", "   ", "   ", "   "],
    ".": [" ", " ", " ", " ", " ", " ", "#"],
    ",": ["  ", "  ", "  ", "  ", "  ", " #", "# "],
    ":": [" ", " ", "#", " ", " ", "#", " "],
    "'": ["#", "#", " ", " ", " ", " ", " "],
    "!": ["#", "#", "#", "#", "#", " ", "#"],
    "?": [" ### ", "#   #", "    #", "   # ", "  #  ", "     ", "  #  "],
    "-": ["    ", "    ", "    ", "####", "    ", "    ", "    "],
    "—": ["     ", "     ", "     ", "#####", "     ", "     ", "     "],
    "•": ["  ", "  ", "  ", "##", "##", "  ", "  "],
    "/": ["    #", "    #", "   # ", "  #  ", " #   ", "#    ", "#    "],
    "&": [" ##  ", "#  # ", "# #  ", " #   ", "# # #", "#  # ", " ## #"],
    "(": [" #", "# ", "# ", "# ", "# ", "# ", " #"],
    ")": ["# ", " #", " #", " #", " #", " #", "# "],
    "★": ["  #  ", "  #  ", "#####", " ### ", " # # ", "#   #", "     "]
  };
  const glyph = (ch) => G[ch] || G[ch.toUpperCase()] || G["?"];
  const norm = (t) => String(t == null ? "" : t).toUpperCase();
  function width(text, scale) {
    const s = scale || 1, t = norm(text);
    let w = 0;
    for (let i = 0; i < t.length; i++) w += glyph(t[i])[0].length + (i < t.length - 1 ? 1 : 0);
    return w * s;
  }
  function draw(ctx, text, x, y, o) {
    o = o || {};
    const s = o.scale || 1, t = norm(text), w = width(t, s);
    let cx = Math.round(o.align === "center" ? x - w / 2 : o.align === "right" ? x - w : x);
    const cy = Math.round(y);
    const ink = (col, dx, dy) => {
      ctx.fillStyle = col;
      let px = cx + dx;
      for (let i = 0; i < t.length; i++) {
        const g = glyph(t[i]);
        for (let r = 0; r < 7; r++) {
          const row = g[r];
          for (let k = 0; k < row.length; k++) if (row[k] === "#") ctx.fillRect(px + k * s, cy + dy + r * s, s, s);
        }
        px += (g[0].length + 1) * s;
      }
    };
    if (o.shadow) ink(o.shadow, 0, s);          // a one-pixel drop shadow reads like carved or painted letters
    ink(o.color || "#f6e7bf", 0, 0);
    return w;
  }
  return { draw, width, HEIGHT: 7 };
})();
