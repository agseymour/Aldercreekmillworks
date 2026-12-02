window.ACM = window.ACM || {};

ACM.ArtSprites = (function () {
  const SEASON_PALETTES = {
    Spring: {
      grass: "#568c4a",
      grassAlt: "#67a159",
      path: "#c2a87d",
      foliage: "#40916c",
      roofTint: null,
      water: "#3b82f6"
    },
    Summer: {
      grass: "#467a3c",
      grassAlt: "#558f49",
      path: "#bfa274",
      foliage: "#2d6a4f",
      roofTint: null,
      water: "#2563eb"
    },
    Autumn: {
      grass: "#8c7a3e",
      grassAlt: "#a38c46",
      path: "#b08d57",
      foliage: "#d97706",
      roofTint: null,
      water: "#3b76a8"
    },
    Winter: {
      grass: "#dce8f2",
      grassAlt: "#cbdbe8",
      path: "#9aa8b8",
      foliage: "#264d3b",
      roofTint: "rgba(241, 245, 249, 0.72)",
      water: "#7dd3fc"
    }
  };

  const spriteCache = {};
  const hexShade = (hex, f) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
    if (!m) return hex;
    const n = parseInt(m[1], 16);
    const q = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
    return "rgb(" + q((n >> 16) & 255) + "," + q((n >> 8) & 255) + "," + q(n & 255) + ")";
  };

  /* 5-step colour ramp: shadows drift slightly cool, highlights blend toward warm white */
  const rampCache = {};
  function ramp(hex) {
    if (rampCache[hex]) return rampCache[hex];
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
    const n = m ? parseInt(m[1], 16) : 0x888888;
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const cl = (v) => Math.max(0, Math.min(255, Math.round(v)));
    const rgb = (R, G, B) => "rgb(" + cl(R) + "," + cl(G) + "," + cl(B) + ")";
    const dk = (f) => rgb(r * f * 0.96, g * f * 0.98, b * Math.min(1.05, f * 1.12) + 6 * (1 - f));
    const lt = (t) => rgb(r + (255 - r) * t, g + (250 - g) * t, b + (225 - b) * t * 0.9);
    return (rampCache[hex] = { d3: dk(0.42), d2: dk(0.62), d1: dk(0.8), b: rgb(r, g, b), l1: lt(0.2), l2: lt(0.42) });
  }

  const DENIM = ramp("#30496a"), BOOT = ramp("#5a3822"), BELT = ramp("#3e2719"), BRASS = ramp("#d4a93a"), POUCH = ramp("#c08532");
  const STEEL = ramp("#9aa3ad"), HANDLE = ramp("#b07a42"), MUFF = ramp("#e11d48");
  const IRIS = "#3b2a1f", PUPIL = "#150d09", WHITE = "#f8f4ee", LIP = "#9a4636", LENS = "rgba(190,232,255,0.55)", FRAME = "#0f5f8a";

  /* Outfits. The player is a carpenter (flannel, jeans, a bib apron full of tools). Neighbours dress for their work.
       top:  plaid | solid | knit (cardigan ribs) | coat (with buttons)
       pants / skirt colours, apron: tools | plain | none, vest, suspenders, hat, glasses, beard, patch, nametag */
  const OUTFITS = {
    carpenter: { top: "plaid", apron: "tools" },
    hardware:  { top: "solid", apron: "none", pants: "#6b5a44", vest: "#b0302a", nametag: true, glasses: true, tape: true },
    sawmill:   { top: "plaid", apron: "none", pants: "#4a3a2a", suspenders: "#3a2418", hat: "hardhat", hatCol: "#f2b630" },
    cafe:      { top: "solid", apron: "plain", pants: "#2e2a34" },
    grocer:    { top: "solid", apron: "plain", pants: "#4a4a52", hat: "flatcap", hatCol: "#6b5a44" },
    ranger:    { top: "solid", apron: "none", pants: "#3e5a3a", hat: "ranger", hatCol: "#8a6a3a", patch: true, belt: "#2a2a24" },
    teacher:   { top: "knit", apron: "none", pants: "#55555f", glasses: true, collar: "#f2ead8" },
    captain:   { top: "coat", apron: "none", pants: "#22283a", hat: "captain", hatCol: "#1e2a44", beard: true },
    orchard:   { top: "solid", apron: "none", skirt: "#7a4a6a", hat: "sunhat", hatCol: "#e2c47a", dots: true }
  };

  /* The walk. Frame 0 is standing still; frames 1..8 are an 8-step walk cycle (k = frame - 1):
       k=0 and k=4  passing: legs together, the swinging foot lifted highest, body at its highest
       k=2 and k=6  contact: legs furthest apart, both feet down, body dipped
     sep (-1..1) is how far the left/near leg is ahead; arms swing the other way. */
  const STEPS = 8;
  function gait(frame) {
    if (!frame) return { sep: 0, liftL: 0, liftR: 0, bob: 0, contact: true };
    const k = (frame - 1) % STEPS, u = (k / STEPS) * Math.PI * 2, sep = Math.sin(u), cs = Math.cos(u);
    return {
      sep,
      liftL: cs > 0.1 ? Math.round(2 * cs * cs) : 0,          // the left/near foot swings through while cos > 0
      liftR: cs < -0.1 ? Math.round(2 * cs * cs) : 0,
      bob: Math.abs(sep) < 0.8 ? -1 : 0,                      // up while the legs pass, down at each footfall
      contact: Math.abs(sep) > 0.9
    };
  }

  /* paints the character facing down / up / right at the origin (feet ~y=14) onto a 40x50 sprite canvas.
     "left" is drawn as "right" and mirrored by getCharacterSprite. */
  function paintCharacter(c, app, frame, facing, gear) {
    const R = (col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    const P = (col, x, y) => R(col, x, y, 1, 1);
    const G = gait(frame), b = G.bob;
    const S = ramp(app.skin || "#f3c69f"), H = ramp(app.hair || "#3b2618");
    const F = ramp(app.shirt || "#a83232"), A = ramp(app.apron || "#6b4423");
    const liftL = G.liftL, liftR = G.liftR;
    const O = OUTFITS[app.outfit] || OUTFITS.carpenter;
    const PANTS = O.pants ? ramp(O.pants) : DENIM, BLT = O.belt ? ramp(O.belt) : BELT;

    /* tartan flannel: dark bands every 4px, crossing points darkest, a thin light over-check */
    const plaid = (x0, y0, w, h, light) => {
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
        const vx = ((x % 4) + 4) % 4, hy = (((y - b) % 4) + 4) % 4;
        let k = vx === 0 && hy === 0 ? 0 : vx === 0 || hy === 0 ? 1 : vx === 2 && hy === 2 ? 3 : 2;
        if (x === x0 && light !== "r") k++;
        if (x === x0 + w - 1 && light !== "l") k--;
        if (y === y0 + h - 1) k--;
        P([F.d3, F.d2, F.d1, F.b, F.l1, F.l2][Math.max(0, Math.min(5, k + 1))], x, y);
      }
    };
    /* any top: plaid flannel, or a plain / knit / coat fabric shaded at the edges */
    const top = (x0, y0, w, h, light) => {
      if (O.top === "plaid") return plaid(x0, y0, w, h, light);
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
        let col = F.b;
        if (O.top === "knit" && (((y - b) % 2) + 2) % 2 === 1) col = F.d1;               // cardigan ribs
        if (O.dots && ((x + y * 2) % 5 === 0)) col = F.l2;                                  // a little print on the dress
        if (x === x0 && light !== "r") col = F.l1;
        if (x === x0 + w - 1 && light !== "l") col = F.d1;
        if (y === y0 + h - 1) col = F.d2;
        P(col, x, y);
      }
    };
    const boot = (x, lift, w, toeRight, dy) => {
      const y = 9 - lift + (dy || 0);
      R(BOOT.d2, x, y, w, 5); R(BOOT.b, x, y, w, 3); R(BOOT.d1, x, y + 2, w, 1);
      P(BOOT.l1, x + 1, y); P(BOOT.l1, x + 1, y + 1);
      R(BOOT.b, toeRight ? x + w - 3 : x, y + 3, 3, 1); P(BOOT.l2, toeRight ? x + w - 2 : x + 1, y + 3);
      R("#1a0f08", x, y + 4, w, 1); R(BOOT.d3, x, y + 4, w, 1); P("#120a05", x, y + 4); P("#120a05", x + w - 1, y + 4);
    };
    const leg = (x, lift, inner, D, dy) => {
      dy = dy || 0;
      const y0 = 2 + b, h = 8 - b - lift + dy;
      R(D.b, x, y0, 6, h);
      R(D.l1, inner === "r" ? x : x + 5, y0 + 1, 1, h - 2);           // outer edge catches light
      R(D.d1, inner === "r" ? x + 5 : x, y0 + 2, 1, h - 2);           // inseam in shadow
      R(D.l1, x + 1, y0 + 3, 3, 1); P(D.l2, x + 2, y0 + 3);           // knee wear
      for (let yy = y0 + 1; yy < y0 + h - 2; yy += 2) P(D.d1, inner === "r" ? x + 1 : x + 4, yy); // stitched seam
      R(D.l1, x, 8 - lift + dy, 6, 1); R(D.d1, x, 9 - lift + dy, 6, 1);         // rolled cuff
    };
    const WN = gear.winter ? ramp(gear.winter) : null;                       // winter: a knit colour for toque, scarf and mittens
    const hand = (x, y, thumbDx) => {
      if (WN) { R(WN.b, x, y, 3, 3); P(WN.l1, x, y); R(WN.d1, x, y + 2, 3, 1); if (thumbDx) P(WN.d1, x + thumbDx, y); return; }
      R(S.b, x, y, 3, 3); P(S.l1, x, y); R(S.d1, x, y + 2, 3, 1); P(S.d2, x + 2, y + 2);
      if (thumbDx) P(S.d1, x + thumbDx, y);
    };
    const sleeveArm = (x, y, light, thumbDx) => {
      top(x, y, 3, 5, light);
      R(F.l1, x, y + 5, 3, 1); R(F.d1, x, y + 6, 3, 1); P(F.l2, x + 1, y + 5);  // rolled cuff
      R(S.b, x, y + 7, 3, 1); P(S.d1, light === "l" ? x + 2 : x, y + 7);         // forearm
      hand(x, y + 8, thumbDx);
    };
    /* both hands up over the head, holding a load (gear.carry: boards on the way to the next machine) */
    const raisedArm = (x, light) => {
      hand(x, -28 + b, 0);
      R(S.b, x, -25 + b, 3, 7); P(S.d1, light === "l" ? x + 2 : x, -24 + b);          // forearm
      R(F.l1, x, -18 + b, 3, 1); R(F.d1, x, -17 + b, 3, 1);                            // rolled cuff
      top(x, -16 + b, 3, 9, light);                                                    // sleeve down to the shoulder
    };
    /* hats sit on top of the hair: a ranger's campaign hat, a captain's cap, a hard hat, a flat cap or a straw sun hat */
    const hat = (view) => {
      if (!O.hat || (WN && O.hat === "sunhat")) return;                  // no straw hat in the snow
      const C = ramp(O.hatCol || "#6b5a44"), side = view === "right";
      const cx = side ? -1 : 0;
      if (O.hat === "ranger") {
        R(C.d1, cx - 11, -21 + b, 22, 2); R(C.b, cx - 11, -21 + b, 22, 1);                         // wide flat brim
        R(C.b, cx - 5, -27 + b, 10, 6); R(C.l1, cx - 5, -27 + b, 2, 6); R(C.d1, cx + 4, -26 + b, 1, 5);
        P(C.d2, cx - 1, -27 + b); P(C.d2, cx + 1, -27 + b); R(C.d2, cx, -27 + b, 1, 2);             // pinched crown
        R("#5a3a1e", cx - 5, -23 + b, 10, 1);                                                        // hat band
      } else if (O.hat === "captain") {
        R("#f2f0ea", cx - 7, -26 + b, 14, 3); R("#d8d4ca", cx - 7, -24 + b, 14, 1);                 // white top
        R(C.b, cx - 7, -23 + b, 14, 2); R(C.d1, cx - 7, -22 + b, 14, 1);                            // navy band
        if (view === "down") { R("#141414", cx - 6, -21 + b, 12, 1); R(BRASS.l1, cx - 1, -24 + b, 3, 2); }
        if (side) { R("#141414", cx + 4, -21 + b, 5, 1); P(BRASS.l1, cx + 4, -23 + b); }
      } else if (O.hat === "hardhat") {
        R(C.b, cx - 7, -26 + b, 14, 5); R(C.l1, cx - 5, -26 + b, 6, 1); R(C.l2, cx - 4, -25 + b, 2, 1); R(C.d1, cx + 5, -25 + b, 2, 4);
        R(C.d1, cx - 1, -26 + b, 2, 5);                                                              // the ridge
        R(C.d1, cx - 8, -21 + b, 16, 1); if (side) R(C.d1, cx + 6, -21 + b, 4, 1);
      } else if (O.hat === "flatcap") {
        R(C.b, cx - 7, -24 + b, 14, 3); R(C.l1, cx - 6, -24 + b, 10, 1); R(C.d1, cx - 7, -22 + b, 14, 1);
        if (view === "down") R(C.d2, cx - 6, -21 + b, 12, 1);
        if (side) R(C.d2, cx + 5, -22 + b, 4, 1);
      } else if (O.hat === "sunhat") {
        R(C.d1, cx - 12, -21 + b, 24, 2); R(C.b, cx - 12, -21 + b, 24, 1);                          // broad straw brim
        R(C.b, cx - 6, -26 + b, 12, 5); R(C.l1, cx - 6, -26 + b, 3, 5); for (let x = cx - 5; x < cx + 6; x += 2) P(C.d1, x, -24 + b);
        R("#c0506a", cx - 6, -22 + b, 12, 1); if (view !== "up") { P("#e07a92", cx + 4, -23 + b); P("#e07a92", cx + 5, -22 + b); }   // ribbon and a flower
      }
    };
    /* winter: a striped knit toque with a pom-pom (unless they wear a proper hat) and a scarf with a hanging tail */
    const winterWear = (view) => {
      if (!WN) return;
      const side = view === "right", cx = side ? -1 : 0;
      if (!O.hat || O.hat === "sunhat") {
        R(WN.b, cx - 4, -27 + b, 8, 1); R(WN.b, cx - 6, -26 + b, 12, 1); R(WN.b, cx - 7, -25 + b, 14, 3);
        for (let x = cx - 6; x < cx + 7; x += 3) R(WN.d1, x, -26 + b, 1, 3);                          // knit ribs
        R(WN.l1, cx - 5, -26 + b, 3, 1);
        R("#f4f1ea", cx - 7, -22 + b, 14, 2); R("#d8d4ca", cx - 7, -21 + b, 14, 1);                   // turned-up cuff
        R("#ffffff", cx - 1, -30 + b, 3, 3); P("#d8d4ca", cx + 1, -28 + b);                            // pom-pom
      }
      if (side) {
        R(WN.b, -4, -10 + b, 8, 3); R(WN.d1, -4, -8 + b, 8, 1); R("#f4f1ea", -1, -10 + b, 1, 3);
        R(WN.b, -7, -8 + b, 3, 6); R(WN.d1, -7, -3 + b, 3, 1); P("#f4f1ea", -7, -5 + b);               // tail streaming back
      } else {
        R(WN.b, -6, -10 + b, 12, 3); R(WN.l1, -6, -10 + b, 12, 1); R(WN.d1, -6, -8 + b, 12, 1);
        R("#f4f1ea", -3, -10 + b, 1, 3); R("#f4f1ea", 2, -10 + b, 1, 3);                               // stripes
        const tx = view === "up" ? -4 : 2;
        R(WN.b, tx, -7 + b, 3, 7); R(WN.d1, tx + 2, -7 + b, 1, 7); R("#f4f1ea", tx, -3 + b, 3, 1);
        for (let x = tx; x < tx + 3; x++) P(WN.d1, x, 0 + b);                                         // fringe
      }
    };
    const hammer = (x, y) => {
      R(HANDLE.b, x, y + 1, 1, 6); P(HANDLE.l1, x, y + 2); P(HANDLE.d2, x, y + 6);
      R(STEEL.b, x - 1, y, 3, 1); P(STEEL.l2, x - 1, y); P(STEEL.d2, x + 1, y); P(STEEL.d1, x - 1, y + 1);
    };

    if (facing === "right") {
      /* ---------------- profile, facing +x ---------------- */
      const s = Math.round(3 * G.sep), ln = liftL, lf = liftR;    // near leg ahead by s; each foot lifts as it swings
      // far leg + boot (in shade), angled toward its foot
      R(PANTS.d2, -3 - s, 2 + b, 5, 8 - b - lf); R(PANTS.d1, -3 - s, 8 - lf, 5, 1);
      if (s) R(PANTS.d2, -3 - Math.round(s / 2), 2 + b, 5, 3);                       // hip: the thigh leans toward the foot
      boot(-3 - s, lf, 6, true); R("rgba(20,12,8,0.35)", -3 - s, 9 - lf, 6, 4);
      // near leg + boot
      if (s) R(PANTS.b, -3 + Math.round(s / 2), 2 + b, 5, 3);
      R(PANTS.b, -3 + s, 2 + b, 5, 8 - b - ln); R(PANTS.l1, -3 + s, 3 + b, 1, 5 - ln);
      R(PANTS.l1, -2 + s, 5 + b, 2, 1); P(PANTS.d1, 1 + s, 4 + b); P(PANTS.d1, 1 + s, 6 + b);
      R(PANTS.l1, -3 + s, 8 - ln, 5, 1);
      boot(-3 + s, ln, 6, true);
      if (O.skirt) { const K = ramp(O.skirt); R(K.b, -6, 2 + b, 12, 6); R(K.l1, -6, 2 + b, 1, 6); R(K.d1, 5, 3 + b, 1, 5); R(K.d2, -6, 7 + b, 12, 1); for (let x = -4; x < 5; x += 3) P(K.d1, x, 4 + b); }
      // torso
      top(-5, -8 + b, 10, 11);
      if (!O.skirt) { R(BLT.b, -5, 2 + b, 10, 2); R(BLT.l1, -5, 2 + b, 10, 1); P(BRASS.b, 3, 2 + b); }
      if (O.apron !== "none") {
        // apron front panel (and the carpenter's pouch and pencil)
        R(A.b, 2, -6 + b, 4, 11); R(A.l1, 2, -6 + b, 1, 11); R(A.d1, 5, -5 + b, 1, 10); R(A.d1, 2, 4 + b, 4, 1);
        R(A.d1, 0, -8 + b, 2, 1); R(A.d1, 1, -7 + b, 2, 1); P(BRASS.l1, 2, -6 + b);    // strap over shoulder
        if (O.apron === "tools") {
          R(POUCH.b, 3, 1 + b, 3, 3); R(POUCH.l1, 3, 1 + b, 3, 1); R(POUCH.d1, 3, 3 + b, 3, 1); P(STEEL.l1, 4, 0 + b);
          P("#e8b830", 3, -7 + b); P("#e8b830", 3, -6 + b); P("#f2a0a0", 3, -8 + b);    // pencil in bib
          hammer(-3, 2 + b);
        }
      }
      if (O.vest) { const V = ramp(O.vest); R(V.b, -5, -8 + b, 9, 10); R(V.l1, -5, -8 + b, 1, 10); R(V.d1, -5, 1 + b, 9, 1); R(F.l1, 3, -8 + b, 2, 9); }
      if (O.suspenders) { const U = ramp(O.suspenders); R(U.b, 1, -8 + b, 1, 10); P(BRASS.l1, 1, -2 + b); }
      if (O.top === "coat") { [-6, -3, 0].forEach((y) => P(BRASS.l1, 3, y + b)); R(F.d2, 4, -8 + b, 1, 10); }
      if (O.patch) { R("#c8a24a", -3, -6 + b, 3, 3); P("#3e5a3a", -2, -5 + b); }
      if (O.tape) { R("#e8c830", 2, 1 + b, 3, 3); P("#2a2a2a", 3, 2 + b); }
      // collar + neck
      R(S.d1, -1, -9 + b, 4, 2); R(S.d2, 1, -9 + b, 2, 1); R(F.l1, -2, -9 + b, 2, 2); P(F.l2, 2, -8 + b);
      // head
      R(S.b, -5, -20 + b, 10, 11); R(S.d1, -2, -9 + b, 6, 1); c.clearRect(-5, -11 + b, 3, 2);
      R(S.l1, 2, -19 + b, 2, 2); P(S.d1, 4, -10 + b);
      P(S.b, 5, -15 + b); P(S.b, 5, -14 + b); P(S.d1, 5, -13 + b);                         // nose
      P(S.d2, 4, -12 + b);
      R(WHITE, 2, -15 + b, 1, 3); R(IRIS, 3, -15 + b, 1, 3); P(PUPIL, 3, -14 + b); P("#ffffff", 3, -15 + b);          // eye
      R(H.d2, 2, -17 + b, 3, 1); P(S.d1, 2, -16 + b);
      R(LIP, 3, -11 + b, 2, 1); P(S.l1, 3, -10 + b);
      P("rgba(230,110,100,0.4)", 1, -12 + b); P("rgba(230,110,100,0.4)", 2, -12 + b);
      // hair: back of head, crown, fringe
      R(H.b, -6, -21 + b, 6, 10); R(H.d1, -6, -12 + b, 5, 1); P(H.d2, -6, -12 + b); P(H.b, -5, -11 + b); P(H.d1, -3, -11 + b); R(H.d1, -6, -20 + b, 1, 7);
      R(H.b, -5, -23 + b, 9, 1); R(H.b, -6, -22 + b, 11, 4); R(H.b, 0, -18 + b, 5, 1);
      P(H.b, 5, -21 + b); P(H.b, 5, -20 + b); P(H.b, 4, -18 + b);
      [1, 3].forEach((x) => P(H.d1, x, -18 + b)); P(H.b, 0, -17 + b); P(H.b, 0, -16 + b);
      R(H.l1, -3, -22 + b, 5, 1); P(H.l2, -1, -22 + b); P(H.l1, -4, -21 + b); P(H.l1, 3, -21 + b);
      [[-4, -19], [-2, -20], [-5, -16], [-3, -14], [1, -20]].forEach(([x, y]) => P(H.d1, x, y + b));
      // ear over hair
      R(S.b, -2, -16 + b, 2, 3); P(S.d2, -2, -15 + b); P(S.d1, -1, -14 + b); P(S.l1, -1, -16 + b);
      if (O.beard) { const BD = ramp("#e8e4dc"); R(BD.b, 0, -13 + b, 6, 4); R(BD.d1, 0, -10 + b, 5, 1); R(BD.b, -1, -15 + b, 2, 3); P(LIP, 4, -12 + b); }
      if (O.glasses) { R("#5a4636", 1, -16 + b, 4, 1); R("#5a4636", 1, -12 + b, 4, 1); P("#5a4636", 1, -15 + b); P("#5a4636", 1, -14 + b); P("#5a4636", 1, -13 + b); P("#5a4636", 4, -14 + b); R("#5a4636", -2, -15 + b, 3, 1); }
      hat("right"); winterWear("right");
      // near arm, swinging opposite to the near leg
      const a = -Math.round(2 * G.sep);
      if (gear.carry) raisedArm(-1, null); else sleeveArm(-2 + a, -7 + b, null, 0);
      if (gear.safety_glasses) {
        R(LENS, 2, -16 + b, 4, 3); R(FRAME, 2, -16 + b, 4, 1); R(FRAME, -1, -16 + b, 3, 1); P("#e0f4ff", 4, -15 + b);
      }
      if (gear.ear_muffs) {
        R("#1e293b", -3, -24 + b, 4, 1); P("#334155", -3, -23 + b); R("#1e293b", -3, -22 + b, 1, 4);
        R(MUFF.b, -3, -18 + b, 4, 5); R(MUFF.l1, -3, -18 + b, 4, 1); P(MUFF.l2, -2, -18 + b); R(MUFF.d1, -3, -14 + b, 4, 1); R(MUFF.d2, 0, -17 + b, 1, 3);
      }
      return;
    }

    const back = facing === "up";
    // legs + boots
    const fwd = Math.round(1.5 * G.sep) * (back ? -1 : 1), dyL = fwd, dyR = -fwd;   // left foot forward when sep > 0
    leg(-6, liftL, "l", PANTS, dyL); leg(0, liftR, "r", PANTS, dyR);
    if (back) { R(PANTS.d1, -5, 4 + b, 3, 2); R(PANTS.d1, 1, 4 + b, 3, 2); P(PANTS.l1, -4, 4 + b); P(PANTS.l1, 2, 4 + b); }
    else R(PANTS.d2, -1, 5 + b, 2, 4 - Math.max(liftL, liftR));
    boot(-6, liftL, 5, false, dyL); boot(1, liftR, 5, true, dyR);
    if (back) { R(BOOT.d2, -6, 12 - liftL + dyL, 5, 1); R(BOOT.d2, 1, 12 - liftR + dyR, 5, 1); }
    else { P("#d8b57e", -4, 9 - liftL + dyL); P("#d8b57e", 3, 9 - liftR + dyR); P("#d8b57e", -4, 10 - liftL + dyL); P("#d8b57e", 3, 10 - liftR + dyR); }
    // a skirt (over the legs, the boots show below)
    if (O.skirt) {
      const K = ramp(O.skirt);
      for (let y = 0; y < 7; y++) { const w = 14 + Math.floor(y / 2) * 2; R(y === 6 ? K.d2 : K.b, -w / 2, 2 + b + y, w, 1); P(K.l1, -w / 2, 2 + b + y); P(K.d1, w / 2 - 1, 2 + b + y); }
      for (let x = -5; x < 6; x += 3) R(K.d1, x, 4 + b, 1, 4);
    }
    // torso
    top(-7, -8 + b, 14, 11);
    if (!O.skirt) { R(BLT.b, -7, 2 + b, 14, 2); R(BLT.l1, -7, 2 + b, 14, 1); R(BLT.d1, -7, 3 + b, 14, 1); }
    if (O.apron === "none") {
      // no apron: the outfit's own details
      if (O.vest) {
        const V = ramp(O.vest);
        if (back) { R(V.b, -7, -8 + b, 14, 10); R(V.l1, -7, -8 + b, 1, 10); R(V.d1, 6, -8 + b, 1, 10); R(V.d2, -7, 1 + b, 14, 1); }
        else { R(V.b, -7, -8 + b, 5, 10); R(V.b, 2, -8 + b, 5, 10); R(V.l1, -7, -8 + b, 1, 10); R(V.d1, 6, -8 + b, 1, 10); R(V.d1, -3, -6 + b, 1, 8); R(V.d1, 2, -6 + b, 1, 8); R(V.d2, -7, 1 + b, 5, 1); R(V.d2, 2, 1 + b, 5, 1); }
      }
      if (O.suspenders) { const U = ramp(O.suspenders); if (back) { for (let i = 0; i < 10; i++) { P(U.b, -4 + Math.floor(i / 3), -8 + i + b); P(U.b, 3 - Math.floor(i / 3), -8 + i + b); } } else { R(U.b, -4, -8 + b, 1, 10); R(U.b, 3, -8 + b, 1, 10); P(BRASS.l1, -4, -1 + b); P(BRASS.l1, 3, -1 + b); } }
      if (!back) {
        if (O.top === "coat") { R(F.d2, 0, -8 + b, 1, 10); [-6, -3, 0].forEach((y) => { P(BRASS.l1, -2, y + b); P(BRASS.l1, 2, y + b); }); R(F.l1, -4, -8 + b, 3, 2); R(F.l1, 1, -8 + b, 3, 2); }
        if (O.top === "knit") { R(F.d2, 0, -8 + b, 1, 10); [-6, -3, 0].forEach((y) => P(F.l2, -1, y + b)); }
        if (O.collar) { R(O.collar, -3, -8 + b, 6, 3); P(F.d1, 0, -6 + b); }
        if (O.patch) { R("#c8a24a", -6, -6 + b, 3, 3); P("#3e5a3a", -5, -5 + b); R(F.d1, 2, -6 + b, 3, 2); P("#d0c8a8", 3, -6 + b); }   // shoulder patch, pocket and badge
        if (O.nametag) { R("#f2ead8", 3, -5 + b, 3, 2); P("#3a2c22", 4, -4 + b); }
        if (O.tape) { R("#e8c830", 3, 1 + b, 3, 3); P("#2a2a2a", 4, 2 + b); }
        if (!O.skirt) { R(BRASS.b, -1, 2 + b, 3, 2); P(BLT.d2, 0, 3 + b); P(BRASS.l2, -1, 2 + b); }
      }
    } else if (back) {
      // cross-back apron straps and the waist tie
      for (let i = 0; i < 10; i++) { P(A.d1, -5 + i, -8 + i + b); P(A.d1, 4 - i, -8 + i + b); }
      P(A.b, -5, -8 + b); P(A.b, 4, -8 + b);
      R(A.b, -2, 2 + b, 4, 2); P(A.d1, 0, 2 + b); P(A.l1, -2, 2 + b);
      R(A.b, -2, 4 + b, 1, 2); R(A.d1, 1, 4 + b, 1, 3); P(A.l1, -2, 4 + b);
    } else {
      R(BRASS.b, -1, 2 + b, 3, 2); P(BLT.d2, 0, 3 + b); P(BRASS.l2, -1, 2 + b);
      // apron bib with stitched hem and straps (a carpenter's adds a pencil, a folding rule, a pouch and a hammer)
      const long = O.apron === "plain" ? 3 : 0;                                       // shop aprons hang longer
      R(A.b, -5, -6 + b, 10, 12 + long); R(A.l1, -5, -6 + b, 1, 12 + long); R(A.d1, 4, -6 + b, 1, 12 + long);
      R(A.d1, -5, 5 + b + long, 10, 1); R(A.l1, -4, -6 + b, 8, 1);
      for (let x = -3; x < 4; x += 2) P(A.l1, x, 4 + b + long);
      R(A.d1, -5, -8 + b, 2, 2); R(A.d1, 3, -8 + b, 2, 2); P(A.d2, -4, -8 + b); P(A.d2, 4, -8 + b);
      P(BRASS.l1, -4, -6 + b); P(BRASS.l1, 3, -6 + b);
      R(A.d1, -3, -3 + b, 6, 1);                                                      // bib pocket seam
      if (O.apron === "tools") {
        R("#e8b830", -2, -6 + b, 1, 3); P("#f2a0a0", -2, -7 + b); P("#b8861c", -2, -4 + b); // pencil
        R(STEEL.b, 1, -5 + b, 2, 2); P(STEEL.l2, 1, -5 + b); P(STEEL.d1, 2, -4 + b);      // folding rule
        R(POUCH.b, -4, 1 + b, 8, 4); R(POUCH.l1, -4, 1 + b, 8, 1); R(POUCH.d1, -4, 4 + b, 8, 1);
        R(POUCH.d1, 0, 2 + b, 1, 2); P(POUCH.l2, -3, 1 + b); P(STEEL.l2, -2, 0 + b); P(STEEL.b, 2, 0 + b);
        hammer(6, 2 + b);
      } else { R(A.d1, -3, 1 + b, 6, 3); R(A.b, -3, 1 + b, 6, 1); }                   // a wide front pocket

    }
    // arms (swing when walking)
    const sw = Math.round(2 * G.sep);                                            // arms swing opposite the legs
    if (gear.carry) { raisedArm(-9, "l"); raisedArm(6, "r"); }
    else {
      sleeveArm(-10, -7 + b + sw, "l", back ? 0 : 3);
      sleeveArm(7, -7 + b - sw, "r", back ? 0 : -1);
    }
    // neck + collar
    R(S.d1, -2, -9 + b, 4, 2); R(S.d2, -2, -9 + b, 4, 1);
    if (back) { R(F.l1, -4, -9 + b, 8, 1); R(F.b, -4, -8 + b, 8, 1); }
    else { R(F.l1, -4, -9 + b, 3, 2); R(F.l1, 1, -9 + b, 3, 2); P(F.l2, -4, -9 + b); P(F.l2, 3, -9 + b); P(F.d1, -2, -8 + b); P(F.d1, 1, -8 + b); }
    // head
    R(S.b, -6, -20 + b, 12, 10); R(S.b, -5, -10 + b, 10, 1); R(S.b, -4, -9 + b, 8, 1);
    R(S.d1, 5, -18 + b, 1, 8); R(S.d1, -4, -9 + b, 8, 1); R(S.d1, -5, -10 + b, 1, 1); R(S.d1, 4, -10 + b, 1, 1);
    R(S.l1, -5, -18 + b, 2, 3); P(S.l2, -5, -18 + b);
    // ears
    R(S.b, -7, -16 + b, 1, 3); P(S.d1, -7, -15 + b); R(S.d1, 6, -16 + b, 1, 3); P(S.d2, 6, -15 + b);
    if (!back) {
      // eyes with whites, iris, catchlight; brows; nose; mouth; cheeks
      [-4, 1].forEach((x) => {
        R(WHITE, x, -15 + b, 3, 3); R(IRIS, x + 1, -15 + b, 2, 3); R(PUPIL, x + 2, -14 + b, 1, 2); P("#ffffff", x + 1, -15 + b); P(S.d1, x, -12 + b);
        R(H.d1, x, -17 + b, 3, 1);
      });
      P(PUPIL, -4, -15 + b); P(PUPIL, 3, -15 + b);
      P(S.d1, 0, -13 + b); P(S.l1, -1, -13 + b);
      R(LIP, -1, -11 + b, 3, 1); P(S.d1, 0, -10 + b);
      R("rgba(230,110,100,0.38)", -5, -12 + b, 2, 1); R("rgba(230,110,100,0.38)", 3, -12 + b, 2, 1);
    }
    // hair
    R(H.b, -6, -23 + b, 12, 1); R(H.b, -7, -22 + b, 14, 4);
    if (back) {
      R(H.b, -6, -18 + b, 12, 8); R(H.d1, -6, -11 + b, 12, 1);
      for (let x = -6; x < 6; x += 2) P(H.d2, x, -10 + b);
      for (let x = -5; x < 6; x++) if (x % 2) P(H.b, x, -10 + b);
      [[-4, -17], [-2, -14], [0, -18], [2, -15], [4, -17], [-5, -13], [3, -12], [-1, -12]].forEach(([x, y]) => P(H.d1, x, y + b));
      R(H.d1, 4, -18 + b, 2, 7); P(H.d2, 1, -21 + b); P(H.d2, 0, -20 + b);             // crown whorl
      R(H.l1, -4, -22 + b, 6, 1); P(H.l2, -3, -22 + b); R(H.l1, -5, -19 + b, 1, 3);
      R(S.b, -7, -16 + b, 1, 3); P(S.d1, -7, -15 + b); R(S.d1, 6, -16 + b, 1, 3);       // ears over hair
    } else {
      for (let x = -6; x < 6; x++) if ((x + 6) % 3 !== 2) P(H.b, x, -18 + b);
      [-5, -2, 1, 4].forEach((x) => P(H.d1, x, -18 + b));
      R(H.b, -6, -18 + b, 1, 3); R(H.b, 5, -18 + b, 1, 3); R(H.b, -7, -18 + b, 1, 2); R(H.b, 6, -18 + b, 1, 2);
      P(H.d1, -6, -16 + b); P(H.d2, 5, -16 + b);
      R(H.d1, 4, -22 + b, 3, 4); P(H.d2, 6, -19 + b);
      R(H.l1, -4, -22 + b, 6, 1); P(H.l2, -3, -22 + b); P(H.l1, -6, -21 + b); P(H.l1, -5, -20 + b);
      [[-2, -20], [1, -21], [3, -19], [-5, -19], [0, -19]].forEach(([x, y]) => P(H.d1, x, y + b));
    }
    if (O.beard && !back) {
      const BD = ramp("#e8e4dc");
      R(BD.b, -5, -13 + b, 10, 3); R(BD.b, -4, -10 + b, 8, 2); R(BD.d1, -3, -9 + b, 6, 1); R(BD.b, -6, -15 + b, 1, 3); R(BD.b, 5, -15 + b, 1, 3);
      R(BD.l1, -2, -12 + b, 4, 1); R(LIP, -1, -11 + b, 3, 1);                              // moustache and a glimpse of mouth
    }
    if (O.glasses && !back) {
      // thin frames drawn around the eyes (not over them)
      [-4, 1].forEach((x) => { R("#5a4636", x - 1, -16 + b, 5, 1); R("#5a4636", x - 1, -12 + b, 5, 1); R("#5a4636", x - 1, -15 + b, 1, 3); R("#5a4636", x + 3, -15 + b, 1, 3); P("rgba(220,240,255,0.5)", x + 2, -15 + b); });
    }
    hat(back ? "up" : "down"); winterWear(back ? "up" : "down");
    if (gear.safety_glasses && !back) {
      R(LENS, -5, -16 + b, 4, 3); R(LENS, 1, -16 + b, 4, 3);
      R(FRAME, -6, -16 + b, 12, 1); R(FRAME, -1, -15 + b, 2, 1);
      P("#e0f4ff", -4, -15 + b); P("#e0f4ff", 2, -15 + b);
    }
    if (gear.ear_muffs) {
      R("#1e293b", -6, -24 + b, 12, 1); P("#475569", -3, -24 + b); R("#1e293b", -8, -23 + b, 2, 1); R("#1e293b", 6, -23 + b, 2, 1);
      R("#1e293b", -9, -22 + b, 1, 4); R("#1e293b", 8, -22 + b, 1, 4);
      [-10, 7].forEach((x) => {
        R(MUFF.b, x, -18 + b, 3, 6); R(MUFF.l1, x, -18 + b, 3, 1); P(MUFF.l2, x + 1, -18 + b);
        R(MUFF.d1, x, -13 + b, 3, 1); R(MUFF.d2, x === -10 ? x + 2 : x, -17 + b, 1, 4);
      });
    }
  }

  /* cached sprite + 1px outline tinted from the neighbouring colour (selective outlining) */
  function getCharacterSprite(app, frame, facing, gear) {
    const key = [app.skin, app.hair, app.shirt, app.apron, app.outfit || "", frame % (STEPS + 1), facing, gear.safety_glasses ? 1 : 0, gear.ear_muffs ? 1 : 0, gear.winter || "", gear.carry ? 1 : 0].join("|");
    if (spriteCache[key]) return spriteCache[key];
    const W = 40, H = 54, OX = 20, OY = 36;
    const raw = document.createElement("canvas"); raw.width = W; raw.height = H;
    const rc = raw.getContext("2d"); rc.imageSmoothingEnabled = false;
    if (facing === "left") { rc.translate(W - OX, OY); rc.scale(-1, 1); }
    else rc.translate(OX, OY);
    paintCharacter(rc, app, frame % (STEPS + 1), facing === "left" ? "right" : facing, gear);
    const out = document.createElement("canvas"); out.width = W; out.height = H;
    const oc = out.getContext("2d"); oc.imageSmoothingEnabled = false;
    oc.drawImage(raw, 0, 0);
    try {
      const src = rc.getImageData(0, 0, W, H), img = oc.getImageData(0, 0, W, H);
      const s = src.data, d = img.data;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        if (s[i + 3] > 40) continue;
        let n = -1;
        // prefer the pixel above/below so outlines pick up hair, shirt, boot colours
        for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const j = (yy * W + xx) * 4;
          if (s[j + 3] > 160) { n = j; break; }
        }
        if (n < 0) continue;
        const f = y > OY + 8 ? 0.22 : 0.32;
        d[i] = Math.round(s[n] * f + 22 * (1 - f) * 0.6);
        d[i + 1] = Math.round(s[n + 1] * f + 12 * (1 - f) * 0.6);
        d[i + 2] = Math.round(s[n + 2] * f + 10 * (1 - f) * 0.6);
        d[i + 3] = 240;
      }
      oc.putImageData(img, 0, 0);
    } catch (e) {
      // tainted canvas fallback: flat outline as before
      const sil = document.createElement("canvas"); sil.width = W; sil.height = H;
      const sc = sil.getContext("2d");
      [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dx, dy]) => sc.drawImage(raw, dx, dy));
      sc.globalCompositeOperation = "source-in"; sc.fillStyle = "rgba(28,16,8,0.9)"; sc.fillRect(0, 0, W, H);
      oc.clearRect(0, 0, W, H); oc.drawImage(sil, 0, 0); oc.drawImage(raw, 0, 0);
    }
    return (spriteCache[key] = { cv: out, ox: OX, oy: OY });
  }

  function drawCharacter(ctx, x, y, appearance, scale = 1, frame = 0, facing = "down", gear = {}) {
    if (!ctx) return;
    const app = appearance || {};
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(scale, scale);
    // the shadow tightens a little when the body rises between steps
    const up = gait(frame).bob ? 1 : 0;
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.fillRect(-8 + up, 12, 16 - up * 2, 4);
    ctx.fillStyle = "rgba(0,0,0,0.12)";
    ctx.fillRect(-10 + up, 13, 20 - up * 2, 3);
    const sp = getCharacterSprite(app, frame, facing, gear || {});
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sp.cv, -sp.ox, -sp.oy);
    ctx.restore();
  }

  return {
    STEPS,
    gait,
    drawCharacter,
    sprite: (appearance, frame, facing, gear) => getCharacterSprite(appearance || {}, frame || 0, facing || "down", gear || {})
  };
})();
