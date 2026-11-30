window.ACM = window.ACM || {};

/**
 * ACM.Nature: Tech Ed close-ups of things outdoors, shown through ACM.ShopFX's inspect window.
 * Face a tree (with nothing in hand, or anything but the axe or a sapling), a stump, a log pile, the charred
 * logs at the old house, a fence rail or a boulder and press E. Each card is about wood and the shop:
 * softwood or hardwood, grain and properties, what it's used for, and a fact tied to Nova Scotia.
 */
ACM.Nature = (function () {
  const FX = ACM.ShopFX;
  if (!FX || !FX.register) return { has: () => false };
  const { W, H, R, disc } = FX.draw;
  const season = () => (ACM.Game && ACM.Game.state && ACM.Game.state.season) || "Summer";
  const ell = (c, col, cx, cy, rx, ry) => { c.fillStyle = col; c.beginPath(); c.ellipse(cx, cy, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2); c.fill(); };
  const hsh = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

  /* ---------------------------------------------------------------- outdoor backdrop */
  function outdoors(c, t) {
    const s = season(), sky = s === "Winter" ? ["#b8c8d8", "#d8e2ea"] : s === "Autumn" ? ["#9ab8d0", "#e8d8b8"] : ["#8ec0e4", "#cfe6f2"];
    R(c, sky[0], 0, 0, W, 40); R(c, sky[1], 0, 40, W, 30);
    // a drifting cloud and a far treeline
    const cx = ((t * 4) % 260) - 40; ell(c, "rgba(255,255,255,0.8)", cx, 18, 18, 5); ell(c, "rgba(255,255,255,0.8)", cx + 12, 15, 12, 5);
    for (let x = 0; x < W; x += 6) { const h = 8 + hsh(x, 1) * 10; R(c, s === "Winter" ? "#6a7a78" : "#3e6a48", x, 70 - h, 6, h); }
    const g = s === "Winter" ? "#e8eef2" : s === "Autumn" ? "#8a9a4a" : "#5a8a3a";
    R(c, g, 0, 70, W, H - 70); for (let i = 0; i < 40; i++) R(c, s === "Winter" ? "#d0dae2" : "#4a7a2e", hsh(i, 2) * W, 72 + hsh(i, 3) * 38, 2, 1);
  }

  /* a wooden placard showing the wood itself: a short board with its face grain and end grain */
  function sample(c, x, y, wood, dark, porous, label) {
    R(c, "#3a2c22", x - 2, y - 2, 56, 30); R(c, "#5a4430", x - 1, y - 1, 54, 28);
    R(c, wood, x + 2, y + 4, 38, 16); for (let i = 0; i < 6; i++) R(c, dark, x + 3 + ((i * 7) % 30), y + 6 + i * 2, 10 + (i % 3) * 4, 1);
    if (porous) for (let i = 0; i < 14; i++) R(c, dark, x + 3 + hsh(i, 5) * 34, y + 5 + hsh(i, 6) * 14, 1, 1);
    // end grain: rings as arcs
    R(c, wood, x + 40, y + 4, 10, 16); c.strokeStyle = dark; c.lineWidth = 1;
    for (let r = 3; r < 16; r += 3) { c.beginPath(); c.arc(x + 45, y + 24, r, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
    R(c, "#e8dcc0", x + 2, y + 21, 48, 4); c.fillStyle = "#3a2c22"; c.font = "4px monospace"; c.fillText(label, x + 4, y + 24.5);
  }

  /* ---------------------------------------------------------------- tree close-ups */
  const LEAF = {
    pine:   (s) => ["#2d6a3a", "#3e8a4a"], cedar: (s) => ["#3a7a4a", "#5a9a5a"],
    maple:  (s) => s === "Autumn" ? ["#c8401e", "#e88a2a"] : s === "Winter" ? null : ["#3e7a2a", "#5e9a3a"],
    oak:    (s) => s === "Autumn" ? ["#8a5a22", "#b07a32"] : s === "Winter" ? null : ["#3a6a28", "#5a8a36"],
    birch:  (s) => s === "Autumn" ? ["#d8b02a", "#f0d050"] : s === "Winter" ? null : ["#6a9a2e", "#8ab84c"],
    cherry: (s) => s === "Spring" ? ["#e8a0b8", "#fbd0dc"] : s === "Autumn" ? ["#b8502a", "#d8783a"] : s === "Winter" ? null : ["#3e7a2a", "#5e9a3a"],
    walnut: (s) => s === "Autumn" ? ["#c0a02a", "#d8c050"] : s === "Winter" ? null : ["#4a7a2a", "#6a9a3a"]
  };
  const BARK = {
    pine:   ["#5a3e28", "#3e2a1a", "plates"], cedar: ["#8a5a3a", "#5e3a24", "strips"], maple: ["#6a6058", "#4a423c", "furrows"],
    oak:    ["#5a4a3a", "#3a2e24", "ridges"], birch: ["#ece6da", "#2a2622", "lenticels"], cherry: ["#5a2e22", "#3a1a14", "bands"],
    walnut: ["#3a2c22", "#221a14", "diamonds"]
  };
  function bark(c, x, w, kind) {
    const [b, d, pat] = BARK[kind];
    c.save(); c.beginPath(); c.rect(x, 0, w, 96); c.clip();
    R(c, b, x, 0, w, 96); R(c, "rgba(0,0,0,0.25)", x + w - 6, 0, 6, 96); R(c, "rgba(255,255,255,0.12)", x, 0, 4, 96);
    for (let i = 0; i < 40; i++) {
      const px = x + 2 + hsh(i, 9) * (w - 6), py = hsh(i, 10) * 92;
      if (pat === "plates") { R(c, d, px, py, 8, 1); R(c, d, px, py, 1, 6); R(c, "#7a5a3e", px + 1, py + 1, 6, 1); }
      else if (pat === "strips") R(c, d, px, py, 1, 14 + (i % 3) * 6);
      else if (pat === "furrows") R(c, d, px, py, 1, 10);
      else if (pat === "ridges") { R(c, d, px, py, 2, 16); R(c, "#7a6a54", px + 2, py, 1, 16); }
      else if (pat === "lenticels") { R(c, d, px, py, 4 + (i % 3) * 2, 1); if (i % 5 === 0) R(c, d, px, py, 6, 3); }
      else if (pat === "bands") R(c, "#8a5a44", px, py, 7, 1);
      else if (pat === "diamonds") { R(c, d, px, py, 1, 8); R(c, d, px + 3, py + 4, 1, 8); R(c, d, px, py + 4, 4, 1); }
    }
    c.restore();
    R(c, "#4a3424", x - 4, 94, w + 8, 4);                                               // roots flare into the ground
  }
  function foliage(c, t, kind) {
    const L = LEAF[kind](season());
    const sway = Math.sin(t * 1.4) * 2;
    // the branch
    c.strokeStyle = BARK[kind][1]; c.lineWidth = 3; c.beginPath(); c.moveTo(56, 26); c.quadraticCurveTo(100, 18 + sway, 150, 14 + sway); c.stroke();
    if (!L) {   // winter: bare twigs, a little snow along the top
      c.lineWidth = 1; for (let i = 0; i < 7; i++) { const bx = 70 + i * 12, by = 22 - i + sway * 0.6; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + 6, by - 8); c.stroke(); }
      R(c, "#ffffff", 80, 15 + sway, 60, 2);
      return;
    }
    for (let i = 0; i < 9; i++) {
      const bx = 66 + i * 10, by = 22 - i * 0.8 + sway * (i / 9), w = Math.sin(t * 2 + i) * 1.2;
      if (kind === "pine") { for (let n = 0; n < 7; n++) { c.strokeStyle = n % 2 ? L[1] : L[0]; c.lineWidth = 1; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + (n - 3) * 3 + w, by + 12); c.stroke(); } }
      else if (kind === "cedar") { for (let n = 0; n < 4; n++) R(c, n % 2 ? L[1] : L[0], bx - 3 + n * 2 + w, by + n * 3, 5, 3); }
      else if (kind === "walnut") { for (let n = 0; n < 5; n++) ell(c, n % 2 ? L[1] : L[0], bx + n * 2 + w, by + 4 + n * 2, 3, 1.5); }
      else if (kind === "maple") { ell(c, L[0], bx + w, by + 8, 5, 4); ell(c, L[1], bx - 3 + w, by + 6, 2.5, 2.5); ell(c, L[1], bx + 3 + w, by + 6, 2.5, 2.5); R(c, L[0], bx + w, by + 12, 1, 3); }
      else if (kind === "oak") { ell(c, L[0], bx + w, by + 8, 3, 6); ell(c, L[1], bx - 2 + w, by + 6, 2, 2); ell(c, L[1], bx + 2 + w, by + 9, 2, 2); }
      else ell(c, i % 2 ? L[1] : L[0], bx + w, by + 7, 4, 3);
    }
    // a seed or cone hanging down
    const hang = { pine: ["#7a5232", 6, 10], cedar: ["#8a6a42", 3, 4], maple: ["#b0904a", 5, 2], oak: ["#8a6a32", 3, 4], birch: ["#8a7a4a", 2, 7], cherry: ["#a01e2a", 3, 3], walnut: ["#5a7a2a", 5, 5] }[kind];
    if (season() !== "Spring" || kind === "pine") ell(c, hang[0], 128, 30 + sway, hang[1] / 2 + 1, hang[2] / 2 + 1);
    // a few leaves or needles drifting down
    for (let i = 0; i < 5; i++) {
      const ph = (t * 0.25 + i * 0.21) % 1, x = 70 + i * 22 + Math.sin(t * 2 + i) * 6, y = 30 + ph * 70;
      R(c, L[i % 2], x, y, kind === "pine" ? 1 : 3, kind === "pine" ? 3 : 2);
    }
  }
  const WOOD = { pine: ["#e2c48a", "#c09a5e"], cedar: ["#c97a4c", "#9a5a34"], maple: ["#ecd6a8", "#cdb27e"], oak: ["#c8a068", "#9a7442"], birch: ["#eadcb4", "#cbb88a"], cherry: ["#b8664a", "#8a4632"], walnut: ["#5e3d28", "#3a2418"] };
  const treeScene = (kind) => (c, t) => {
    outdoors(c, t);
    bark(c, 16, 40, kind);
    foliage(c, t, kind);
    sample(c, 140, 78, WOOD[kind][0], WOOD[kind][1], kind === "oak" || kind === "walnut", (kind === "pine" || kind === "cedar" ? "SOFTWOOD" : "HARDWOOD"));
  };

  /* ---------------------------------------------------------------- other close-ups */
  function stumpScene(c, t) {
    outdoors(c, t);
    // looking down at a fresh-cut stump: a highlight sweeps outward counting the rings
    const cx = 100, cy = 70, N = 14;
    ell(c, "#4a3424", cx, cy + 6, 62, 30); ell(c, "#5a3e28", cx, cy + 3, 60, 28);
    ell(c, "#d8b884", cx, cy, 56, 26); ell(c, "#c09a5e", cx, cy, 52, 24);                // sapwood
    ell(c, "#a87a48", cx, cy, 40, 18);                                                    // heartwood
    c.strokeStyle = "#7a5432"; c.lineWidth = 1;
    for (let i = 1; i <= N; i++) { c.beginPath(); c.ellipse(cx + 2, cy, i * 3.7, i * 1.7, 0, 0, Math.PI * 2); c.stroke(); }
    ell(c, "#5a3a22", cx + 2, cy, 2, 1);                                                   // pith
    for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(cx + 2, cy); c.lineTo(cx + 2 + Math.cos(i * 1.7) * 50, cy + Math.sin(i * 1.7) * 22); c.stroke(); }   // checks
    const k = Math.floor((t * 2) % (N + 4));
    if (k >= 1 && k <= N) { c.strokeStyle = "#fff2a8"; c.lineWidth = 1; c.beginPath(); c.ellipse(cx + 2, cy, k * 3.7, k * 1.7, 0, 0, Math.PI * 2); c.stroke(); }
    R(c, "#3a2c22", 6, 6, 52, 14); c.fillStyle = "#f0e6c8"; c.font = "7px monospace"; c.fillText("RINGS: " + Math.min(N, Math.max(0, k)), 9, 16);
  }
  function logpileScene(c, t) {
    outdoors(c, t);
    // logs stacked on stickers with air flowing through, and a moisture meter slowly falling as they season
    for (let row = 0; row < 3; row++) {
      R(c, "#7a5a3a", 20, 98 - row * 22, 120, 3);                                           // stickers
      for (let i = 0; i < 5 - row; i++) {
        const x = 34 + i * 22 + row * 11, y = 86 - row * 22;
        ell(c, "#5a3e28", x, y, 10, 10); ell(c, "#d8b884", x, y, 8, 8); c.strokeStyle = "#a8844e"; c.lineWidth = 1;
        for (let r = 2; r < 8; r += 2) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke(); }
        R(c, "#8a3a2a", x - 8, y - 1, 2, 3);                                                  // sealed ends (wax) stop checking
      }
    }
    c.fillStyle = "rgba(255,255,255,0.6)";
    for (let i = 0; i < 6; i++) { const x = ((t * 30 + i * 30) % 140) + 10, y = 54 + (i % 3) * 22; c.fillRect(x, y, 6, 1); c.fillRect(x + 6, y - 1, 1, 3); }   // airflow
    const mc = Math.round(45 - ((t * 3) % 37));
    R(c, "#e2b04a", 152, 30, 40, 56); R(c, "#2a3a2a", 156, 36, 32, 16); c.fillStyle = "#7af07a"; c.font = "9px monospace"; c.fillText(mc + "%", 158, 48);
    R(c, "#3a3a3a", 160, 58, 24, 4); R(c, mc <= 12 ? "#2e9b6a" : mc <= 20 ? "#e2b04a" : "#c0392b", 160, 58, Math.min(24, mc / 45 * 24), 4);
    R(c, "#9aa4ae", 164, 86, 2, 10); R(c, "#9aa4ae", 178, 86, 2, 10);                       // meter pins
    c.fillStyle = "#3a2c22"; c.font = "5px monospace"; c.fillText("MOISTURE", 157, 74);
  }
  function charScene(c, t) {
    R(c, "#2a2420", 0, 0, W, H); R(c, "#3a3028", 0, 70, W, H - 70);
    // a charred beam: alligator-skin char on top, glowing embers flickering in the cracks
    R(c, "#1a1614", 20, 44, 160, 34); R(c, "#2a2420", 20, 44, 160, 3);
    for (let i = 0; i < 26; i++) { const x = 22 + (i % 13) * 12 + (i > 12 ? 6 : 0), y = i > 12 ? 62 : 48; R(c, "#0e0c0a", x, y, 1, 12); R(c, "#0e0c0a", x, y + 12, 11, 1); }
    for (let i = 0; i < 9; i++) { const f = 0.5 + 0.5 * Math.sin(t * 5 + i * 2.1); R(c, `rgba(255,${100 + f * 80 | 0},40,${0.4 + f * 0.6})`, 28 + i * 17, 56 + (i % 2) * 12, 3, 2); }
    // the unburned wood inside the char layer
    R(c, "#9a6a3a", 180, 50, 4, 22); R(c, "#5a3a22", 176, 44, 4, 34);
    // smoke wisps
    for (let i = 0; i < 4; i++) { const ph = (t * 0.3 + i * 0.25) % 1; ell(c, `rgba(160,160,160,${0.25 * (1 - ph)})`, 60 + i * 30 + Math.sin(t + i) * 6, 40 - ph * 36, 4 + ph * 8, 3 + ph * 4); }
    // the fire triangle
    c.strokeStyle = "#e2b04a"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(163, 8); c.lineTo(187, 32); c.lineTo(139, 32); c.closePath(); c.stroke();
    c.fillStyle = "#f0e6c8"; c.font = "bold 5px monospace"; c.textAlign = "right"; c.fillText("HEAT", 148, 20);
    c.textAlign = "left"; c.fillText("OXYGEN", 178, 20); c.textAlign = "center"; c.fillText("FUEL", 163, 39); c.textAlign = "left";
  }
  function fenceScene(c, t) {
    outdoors(c, t);
    R(c, "#5a4a3a", 0, 0, W, 0);
    // a cedar rail and post in the rain: water beads on the face and soaks into the end grain
    R(c, "#9a6a44", 40, 20, 18, 86); R(c, "#b07c52", 40, 20, 3, 86); R(c, "#6a4428", 56, 20, 2, 86);
    R(c, "#b8845a", 0, 44, 200, 12); R(c, "#d09a6c", 0, 44, 200, 2); for (let x = 0; x < 200; x += 9) R(c, "#8a5a3a", x, 48 + (x % 3), 6, 1);
    R(c, "#b8845a", 0, 74, 200, 12); R(c, "#d09a6c", 0, 74, 200, 2);
    // end grain of the rail on the right, darkened where it drinks water
    ell(c, "#8a5a3a", 186, 80, 8, 6); ell(c, "#6a4228", 186, 80, 6, 4);
    c.fillStyle = "rgba(170,200,230,0.7)";
    for (let i = 0; i < 30; i++) { const x = (i * 23) % 200, y = ((t * 120 + i * 37) % 120) - 10; c.fillRect(x, y, 1, 4); }
    for (let i = 0; i < 8; i++) { const x = 10 + i * 24, f = 0.6 + 0.4 * Math.sin(t * 2 + i); ell(c, `rgba(220,235,250,${f})`, x, 47, 1.5, 1); }   // beads on the oily cedar
    // a galvanized nail head
    disc(c, "#c0c8d0", 49, 50, 2); disc(c, "#c0c8d0", 49, 80, 2);
  }
  function rockScene(c, t) {
    outdoors(c, t);
    // Blomidon's red sandstone, and a sandstone grindstone turning against an axe edge
    c.fillStyle = "#a8523a"; c.beginPath(); c.moveTo(0, 110); c.lineTo(0, 46); c.lineTo(30, 38); c.lineTo(60, 50); c.lineTo(80, 110); c.fill();
    for (let y = 50; y < 110; y += 6) R(c, "#8a3e2a", 0, y, 70 - (y - 50) * 0.1, 1);
    R(c, "#3a3a40", 0, 36, 34, 6);                                                         // the dark basalt cap
    const cx = 132, cy = 62;
    R(c, "#5a3e28", 104, 96, 56, 6); R(c, "#5a3e28", 108, 66, 4, 32); R(c, "#5a3e28", 152, 66, 4, 32);   // frame
    disc(c, "#8a5a44", cx, cy, 28); disc(c, "#b07a5a", cx, cy, 26);
    for (let i = 0; i < 10; i++) { const a = t * 3 + i * 0.628; R(c, "#946048", cx + Math.cos(a) * 18, cy + Math.sin(a) * 18, 2, 2); }
    disc(c, "#3a3a3a", cx, cy, 3);
    R(c, "#4a90b0", 112, 84, 40, 10); R(c, "#6ab0d0", 112, 84, 40, 2);                     // water trough keeps the stone wet
    // axe held to the wheel, sparks of grit
    c.save(); c.translate(160, 40); c.rotate(0.5); R(c, "#9aa4ae", -10, -6, 14, 12); R(c, "#e4eaf0", -10, -6, 2, 12); R(c, "#a8743f", 4, -2, 30, 4); c.restore();
    for (let i = 0; i < 6; i++) { const ph = (t * 3 + i * 0.17) % 1; R(c, "#fff0b0", 152 + ph * 20, 46 - ph * 10 + i, 1, 1); }
  }

  /* ---------------------------------------------------------------- cards */
  const T = (title, sections, tag) => ({ title, sections, tag });
  const CARDS = {
    tree_pine: T("Eastern White Pine", [
      ["Softwood or hardwood?", "Softwood. Pine is a conifer: it keeps its needles all year (white pine's come in bundles of five) and makes its seeds in cones. \"Softwood\" describes the tree type, not always how soft the wood is."],
      ["The wood", "Light, soft and straight-grained, with a pale cream colour and knots where branches grew. It cuts, planes and nails easily and holds paint well."],
      ["Used for", ["Construction lumber and framing (sold as SPF: spruce, pine, fir)", "Trim, shelving and painted furniture", "Beginner projects like your birdhouse and tool tote"]],
      ["Did you know?", "The tallest, straightest white pines in colonial Nova Scotia were marked with the King's broad arrow and saved for Royal Navy ship masts."]
    ], "Softwood · Density about 400 kg/m³ · Easy to work"),
    tree_cedar: T("Eastern White Cedar", [
      ["Softwood or hardwood?", "Softwood. Cedar is a conifer with flat sprays of tiny overlapping scale leaves instead of needles."],
      ["The wood", "Very light, reddish to pale brown and fragrant. Natural oils make it resist rot and insects, but it's soft and dents easily."],
      ["Used for", ["Shingles and siding: much of Nova Scotia is clad in cedar shingles", "Fence posts, decks, planters and outdoor furniture", "Closets and chests (the smell keeps moths away)"]],
      ["Did you know?", "Cedar is a good choice for anything that lives outside, like the café planter and the trailhead kiosk, because it lasts without chemical treatment."]
    ], "Softwood · Rot resistant · Aromatic"),
    tree_maple: T("Sugar Maple (Hard Maple)", [
      ["Softwood or hardwood?", "Hardwood. Maple is a broadleaf, deciduous tree: it drops its leaves every autumn and its seeds spin down as winged samaras."],
      ["The wood", "Hard, heavy and dense, with a fine, even grain and a creamy white colour. It resists wear, but it can burn under a dull saw blade and is hard to plane where the grain is figured (curly or bird's-eye)."],
      ["Used for", ["Butcher blocks and cutting boards", "Hardwood flooring, bowling alleys and basketball courts", "Turned bowls, kitchen utensils and furniture"]],
      ["Did you know?", "This is the tree on Canada's flag, and its sap is boiled down into maple syrup: about 40 litres of sap make 1 litre of syrup."]
    ], "Hardwood · Density about 700 kg/m³ · Very wear resistant"),
    tree_oak: T("Red Oak", [
      ["Softwood or hardwood?", "Hardwood. Oaks are broadleaf trees that drop their leaves in autumn and grow acorns."],
      ["The wood", "Strong and heavy, with a coarse, open grain you can see and feel (it's \"ring-porous\"). Quarter-sawn boards show silvery flecks called rays."],
      ["Used for", ["Furniture, cabinets and stair treads", "Flooring and trim", "White oak, a cousin, is used for barrels and boats because its pores are plugged and it holds water"]],
      ["Did you know?", "Red oak's pores are so open you can blow air through a short piece end to end. White oak won't let air through, which is why it's used for rocker runners and ships."]
    ], "Hardwood · Open grain · Strong"),
    tree_birch: T("Yellow Birch", [
      ["Softwood or hardwood?", "Hardwood. Birch is a broadleaf tree with thin, papery bark marked by dark horizontal lines called lenticels, which let the bark breathe."],
      ["The wood", "Fine and even textured, light coloured, hard and strong. It's easy to glue and finish, and it's the wood in most cabinet-grade plywood."],
      ["Used for", ["Birch plywood for cabinets, toys and shelving", "Dowels, toothpicks and turned parts", "Furniture and flooring"]],
      ["Did you know?", "Birch bark is waterproof, light and flexible. The Mi'kmaq have built birchbark canoes and containers in this region for thousands of years."]
    ], "Hardwood · Fine texture · Plywood favourite"),
    tree_cherry: T("Black Cherry", [
      ["Softwood or hardwood?", "Hardwood. Cherry is a broadleaf tree with dark bark marked by short horizontal stripes, white blossoms in spring and small dark fruit."],
      ["The wood", "Smooth, fine grained and easy to work, with a pinkish brown colour that darkens to rich reddish brown as light hits it over months and years."],
      ["Used for", ["Fine furniture like your nightstand", "Cabinets, boxes and carvings", "Turned bowls and pens"]],
      ["Did you know?", "Cherry is photosensitive: leave a book on a new cherry tabletop for a week and you'll see a lighter outline where the light couldn't reach."]
    ], "Hardwood · Darkens with age · Fine furniture"),
    tree_walnut: T("Black Walnut", [
      ["Softwood or hardwood?", "Hardwood. Walnut is a broadleaf tree with long compound leaves (many leaflets on one stem) and round green-husked nuts."],
      ["The wood", "Dark chocolate-brown heartwood with pale sapwood, strong, stable and a pleasure to carve and finish. It's one of the most valuable North American woods."],
      ["Used for", ["Heirloom furniture and live-edge tables", "Gunstocks, boxes and carvings", "Accents and inlays against lighter woods"]],
      ["Did you know?", "Walnut roots release a chemical called juglone that stops many other plants from growing nearby, and walnut dust can irritate skin: wear a dust mask when sanding it."]
    ], "Hardwood · Dark heartwood · High value"),
    stump: T("Tree Stump: Reading the Rings", [
      ["Growth rings", "Each year a tree adds one ring: a light, fast-growing band in spring (earlywood) and a darker, denser band in late summer (latewood). Count the dark bands to find the tree's age."],
      ["Heartwood and sapwood", "The pale outer rings are sapwood, which carries water up the tree. The darker centre is heartwood: older, drier and usually more rot resistant. The dot in the very middle is the pith."],
      ["What rings tell a woodworker", ["Wide rings mean fast growth, narrow rings slow growth and denser wood", "How a log is sawn across the rings decides how a board looks and moves (flat-sawn vs quarter-sawn)", "Cracks from the pith outward are checks, caused by the wood drying and shrinking"]],
      ["Did you know?", "Scientists use ring patterns to date old buildings and to learn about past climates, a science called dendrochronology."]
    ]),
    logpile: T("Seasoning Logs", [
      ["Green wood", "A freshly cut log is full of water: its moisture content (MC) can be over 50%. Wood shrinks and moves as it dries, so it must be dried before it becomes furniture."],
      ["How it dries", ["Stack logs or boards on stickers (spacer strips) so air flows all around", "Seal the ends with wax or paint: water escapes fastest through end grain and the ends crack", "Air drying takes roughly a year per inch (25 mm) of thickness; a kiln takes days to weeks"]],
      ["How dry is dry?", "Indoor furniture wants wood at about 6–8% MC, close to the air in a heated house. A moisture meter's two pins measure it by how well the wood conducts electricity."],
      ["Did you know?", "Wood barely shrinks along its length, but it can shrink 5–10% across the grain. That's why tabletops are attached with clips that let them move."]
    ]),
    charlog: T("Charred Timbers", [
      ["The fire triangle", "A fire needs heat, fuel and oxygen. Take away any one and it goes out: water removes heat, an extinguisher smothers oxygen, and clearing sawdust removes fuel."],
      ["Why shops are careful", ["Fine sawdust is the easiest fuel to light; sweep up and use dust collection", "Oily finishing rags can heat up and catch fire on their own: lay them flat to dry or keep them in a sealed metal can", "Wood fires are Class A: an ABC extinguisher works on them"]],
      ["How wood burns", "The outside chars into a layer of charcoal that insulates the wood inside, so big timbers keep their strength for a surprisingly long time in a fire."],
      ["Did you know?", "Charring is also a finish: in Japan, shou sugi ban (yakisugi) cedar boards are burned on purpose to make them weather and insect resistant."]
    ], "This house burned long ago. Nobody in Blomidon likes to talk about it."),
    fence: T("Cedar Fence Rails", [
      ["Why wood rots", "Rot is caused by fungi, and fungi need four things: moisture, oxygen, a mild temperature and wood to eat. Keep wood dry and it can last for centuries."],
      ["Protecting outdoor wood", ["Choose rot-resistant species like cedar, or pressure-treated lumber", "Seal the end grain: it soaks up water like a bundle of straws", "Use hot-dip galvanized or stainless fasteners so they don't rust and stain the wood"]],
      ["Pressure-treated wood", "Pressure-treated lumber is forced full of copper-based preservatives. Wear a dust mask and gloves when cutting it, and never burn the offcuts."],
      ["Did you know?", "A fence post usually rots first right at ground level, where it's wet, airy and warm all at once."]
    ]),
    rock: T("Blomidon Sandstone", [
      ["The rock", "The red cliffs of Cape Blomidon are sandstone, formed from sand and mud about 200 million years ago, capped by dark basalt from ancient lava flows."],
      ["Stone and the shop", "Sandstone is made of hard grains of quartz, which makes it abrasive. For over a century Nova Scotia quarried sandstone grindstones and shipped them around the world to sharpen axes and tools."],
      ["Sharpening today", ["Water stones, diamond plates and grinders do the same job", "Chisels and plane irons are ground at about 25° and honed at about 30°", "A sharp tool is a safe tool: dull edges need more force and slip"]],
      ["Did you know?", "The Bay of Fundy's tides, the highest in the world, are still wearing these cliffs away, uncovering fossils of early dinosaurs."]
    ])
  };
  const SCENES = { stump: stumpScene, logpile: logpileScene, charlog: charScene, fence: fenceScene, rock: rockScene };
  Object.keys(CARDS).forEach((id) => FX.register(id, CARDS[id], id.indexOf("tree_") === 0 ? treeScene(id.slice(5)) : SCENES[id]));

  return { has: (id) => !!CARDS[id], CARDS };
})();
