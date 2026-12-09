window.ACM = window.ACM || {};

/**
 * ACM.Trail: the last story, The Cape Split Trail Revitalization.
 *
 *   1. The morning after Nell's house is made whole, Ranger MacLeod texts: come and see him at the Parks Office.
 *   2. He shows you his plan for the washed-out Split trail. Sponsor it with a donation, cedar for the stairs and
 *      bridges, white oak for the stair rails, and the Frient badge (more trees planted than harvested).
 *   3. The crew works overnight. In the morning the barricade behind the Parks Office is gone: walk off the top of
 *      the village map into the trail (a long, narrow walk through the woods), and on to the Cape Split lookoff,
 *      a clearing on the cliff with the sea stacks of the voyage far below.
 *   4. MacLeod is waiting on the grass at the cliff's edge. He thanks you and, in honour of the donation, gives you the old ranger's
 *      log cabin halfway along the trail. Nell's glowing stone opens fast travel: rings by the workshop, the
 *      homestead and the cabin.
 *   5. Ten renovations make the cabin a cozy home (builds with materials and a trade question, three pieces built
 *      at the workshop like any commission, and a catalogue of things from the neighbours). The last one throws a
 *      housewarming, and earns the Trailblazer badge.
 *
 * Also the two areas themselves (map, art and the lookoff vista); world.js runs them as scrolling scenes.
 * Save data: state.trail = { st, day, reno: { id: day }, acc: { id: day }, quiz: { id: true }, bench, stove }.
 */
ACM.Trail = (function () {
  const T = 32;
  const G = () => ACM.Game, S = () => ACM.Game && ACM.Game.state;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const hash = (x, y, s) => ACM.Map.hash(x, y, s);
  const npcName = (id) => ((ACM.NPCS || []).find((n) => n.id === id) || {}).name || id;

  /* ================================================================== story state */
  const ORDER = ["", "asked", "plan", "sponsored", "open", "cabin", "done"];
  function st(s) {
    s = s || S();
    if (!s) return { st: "", reno: {}, acc: {}, quiz: {} };
    if (!s.trail) s.trail = { st: "" };
    const t = s.trail;
    t.reno = t.reno || {}; t.acc = t.acc || {}; t.quiz = t.quiz || {};
    return t;
  }
  const atLeast = (s, k) => ORDER.indexOf(st(s).st) >= ORDER.indexOf(k);
  const isOpen = (s) => !!s && atLeast(s, "open");
  const fastTravel = (s) => !!s && atLeast(s, "cabin");
  const restored = (s) => !!(s && s.story && s.story.restored);

  /* ================================================================== the sponsorship */
  const DONATION = 2500;
  const NEED = [
    { kind: "cash", n: DONATION, label: `A $${DONATION.toLocaleString()} donation to the Trail Fund`, why: "the crew's wages, the hardware, the hauling" },
    { kind: "lumber", id: "cedar_s4s", n: 12, label: "12 Eastern Red Cedar boards", why: "rot-proof treads for the new stairs and the decks of two footbridges" },
    { kind: "lumber", id: "white_oak_rough", n: 6, label: "6 Rough-Sawn White Oak boards", why: "posts and handrails for the steep stairs down into the gullies, strong enough to catch a slip" },
    { kind: "badge", id: "frient", label: "The Frient badge (Friend of the Ents): plant more trees than you've harvested", why: "MacLeod won't put the name of someone who clear-cuts on his trail" }
  ];
  function needState(s, n) {
    if (n.kind === "cash") return { ok: (s.cash || 0) >= n.n, have: `$${Math.floor(s.cash || 0).toLocaleString()}` };
    if (n.kind === "lumber") { const h = (s.lumberStock || {})[n.id] || 0; return { ok: h >= n.n, have: `${h} / ${n.n}` }; }
    if (n.kind === "badge") {
      const got = !!(s.ach && s.ach.got && s.ach.got[n.id] != null), x = s.stats || {};
      return { ok: got, have: got ? "earned" : `${x.planted || 0} planted · ${x.felled || 0} harvested` };
    }
    return { ok: false, have: "" };
  }
  const sponsorReady = (s) => NEED.every((n) => needState(s, n).ok);
  function needsHtml(s) {
    return `<ul class="trail-needs">${NEED.map((n) => { const q = needState(s, n); return `<li class="${q.ok ? "ok" : ""}">${q.ok ? "✔" : "✘"} <strong>${esc(n.label)}</strong> <span class="item-meta">(${esc(q.have)})</span><br><span class="item-meta">${esc(n.why)}</span></li>`; }).join("")}</ul>`;
  }

  /* ================================================================== the cabin renovations */
  const RENOS = [
    { id: "sills", icon: "🪓", name: "Clear the Brush & Level the Sills", kind: "build", needs: [], cash: 80, lumber: ["cedar_s4s", 4], tool: "framing_square", energy: 25, minutes: 120,
      desc: "Cut back thirty years of alder and raspberry cane, jack up the sagging corner and slide new cedar sills under the bottom logs.",
      quiz: { q: "You've staked out the cabin's 12 ft by 16 ft corners. What quick check tells you the layout is square?", options: ["Both diagonals measure the same (20 ft)", "All four sides are level", "The corners look like right angles"], a: 0,
        why: "A rectangle is square when its diagonals are equal. 12-16-20 is a 3-4-5 triangle times four, so each diagonal should be exactly 20 ft." },
      done: "The cabin sits level on fresh cedar sills, and you can see its front door again." },
    { id: "logs", icon: "🪵", name: "Revive the Old Logs", kind: "build", needs: ["sills"], cash: 180, logs: 4, energy: 30, minutes: 150,
      desc: "Swap the four rotten logs for sound ones you've felled yourself, scrape the grey off the rest, re-chink the gaps and oil the whole outside.",
      quiz: { q: "Which finish suits the outside of a log cabin?", options: ["A penetrating oil stain that lets the wood breathe", "Thick indoor polyurethane", "Nothing at all, ever"], a: 0,
        why: "Logs move and hold moisture. A penetrating oil soaks in and lets water vapour out; a hard film like polyurethane cracks, traps water and peels." },
      done: "Golden logs and fresh white chinking. The old cabin looks fifty years younger." },
    { id: "roof", icon: "🏠", name: "Cedar Shake Roof", kind: "build", needs: ["sills"], cash: 320, lumber: ["cedar_s4s", 10], tool: "mitre_saw", energy: 40, minutes: 210,
      desc: "Tear off the mossy old roof, set new rafters and lay hand-split cedar shakes, three courses to every foot.",
      quiz: { q: "Each rafter rises 6 ft over a run of 8 ft. How long is the rafter from the wall plate to the ridge?", options: ["10 ft", "14 ft", "12 ft"], a: 0,
        why: "Rise and run are the legs of a right triangle and the rafter is the hypotenuse: √(6² + 8²) = √100 = 10 ft." },
      done: "A tight cedar roof. The next rain drums on it and not a drop comes through." },
    { id: "chimney", icon: "🧱", name: "Fieldstone Chimney", kind: "build", needs: ["roof"], cash: 380, energy: 35, minutes: 180,
      desc: "Rebuild the fallen chimney from the beach stones around the clearing, with a clay flue liner inside.",
      quiz: { q: "How tall must a chimney be where it comes through the roof?", options: ["3 ft above the roof, and 2 ft above anything within 10 ft", "Just above the shingles", "As tall as the ridge, no more"], a: 0,
        why: "The 3-2-10 rule: at least 3 ft above where it passes through the roof and 2 ft higher than any part of the roof within 10 ft, so it draws well and sparks clear the shingles." },
      done: "A proud fieldstone chimney, every stone carried up from the shore." },
    { id: "door", icon: "🚪", name: "Door & Window Sashes", kind: "job", job: "cabin_door", needs: ["logs"],
      desc: "A new raised-panel door and window sashes, built at your workshop and carried up the trail.",
      done: "The boards come off the windows. Light pours in for the first time in decades." },
    { id: "porch", icon: "🪑", name: "Front Porch & Railings", kind: "build", needs: ["logs"], cash: 260, lumber: ["cedar_s4s", 6], tool: "cordless_drill", energy: 30, minutes: 180,
      desc: "A deep cedar porch across the front, with a railing to lean on and watch the trail.",
      quiz: { q: "Your porch deck stands 3 ft off the ground. How high must its guard (railing) be?", options: ["At least 900 mm (about 36 in)", "Any height, it's a porch", "At least 300 mm (about 12 in)"], a: 0,
        why: "Building codes require a guard on any deck more than about 600 mm (2 ft) above the ground, at least 900 mm high for a house, so nobody topples over it." },
      done: "A porch made for sitting. The trail goes by below like a slow river." },
    { id: "kitchen", icon: "🍳", name: "Cabin Kitchen", kind: "job", job: "cabin_kitchen", needs: ["door"],
      desc: "A hard-maple counter with a butcher-block top, built at the workshop. Cook here like at home.",
      done: "A little kitchen under the window. The first thing you make is tea, of course." },
    { id: "bed", icon: "🛏️", name: "Heritage King-Size Bed Frame", kind: "job", job: "cabin_bed", needs: ["roof"],
      desc: "A king-size bed with turned posts, the kind your grandfather would have made. Built at the workshop. Sleep at the cabin for free.",
      done: "The biggest thing you have ever built, and the finest. It barely fit through the door." },
    { id: "stove", icon: "🔥", name: "Wood Stove & Woodpile", kind: "build", needs: ["chimney"], cash: 450, logs: 6, energy: 30, minutes: 150,
      desc: "Buy a cast-iron wood stove from Seymour, set it on a stone hearth, and split a winter's woodpile from your own logs.",
      quiz: { q: "Without a heat shield, how far must a wood stove stand from a wall that can burn?", options: ["About 36 in (900 mm)", "About 6 in (150 mm)", "It can touch the wall if it's log"], a: 0,
        why: "An unshielded stove needs about 36 in of clearance to combustibles (check the stove's label). Shields can reduce it. Wood walls dry out over years and can catch fire at lower temperatures." },
      done: "The stove ticks as it warms. Smoke curls up from your chimney for the first time." },
    { id: "cozy", icon: "🧺", name: "Cozy Touches", kind: "shop", needs: ["door"], count: 8,
      desc: "Make it a home: order at least 8 things from the neighbours' catalogue (the quilt, the lanterns, a rag rug...).",
      done: "Quilts, lamps and books. It's the coziest place on the whole Split." }
  ];
  const ACCESSORIES = [
    { id: "quilt", name: "Hand-stitched quilt", from: "gable", cost: 120, desc: "Mrs. Gable's log-cabin pattern, of course." },
    { id: "rug", name: "Braided rag rug", from: "mateo", cost: 60, desc: "Braided from old flannel shirts at the market." },
    { id: "lanterns", name: "A pair of oil lanterns", from: "seymour", cost: 70, desc: "Brass and glass. One for the porch, one for the table." },
    { id: "kettle", name: "Cast-iron kettle & tea tin", from: "clara", cost: 55, desc: "Clara's own blend, 'Fundy Fog'." },
    { id: "books", name: "A shelf of field guides", from: "alverez", cost: 80, desc: "Birds, ferns, tide pools and the stars." },
    { id: "chart", name: "Framed chart of the Minas Basin", from: "doucet", cost: 90, desc: "With the Captain's pencil notes on the tides." },
    { id: "rockers", name: "Two porch rockers", from: "routledge", cost: 150, desc: "Routledge built them, and won't hear a word about it." },
    { id: "ferns", name: "Potted ferns", from: "mateo", cost: 35, desc: "Dug from the edge of the market garden." },
    { id: "blanket", name: "Wool point blanket", from: "gable", cost: 75, desc: "Striped red, gold and green." },
    { id: "painting", name: "Watercolour of Cape Split", from: "clara", cost: 110, desc: "Clara paints on her Mondays off." },
    { id: "spyglass", name: "Brass spyglass", from: "doucet", cost: 160, desc: "To watch the tide rip at the stacks." },
    { id: "snowshoes", name: "Ash snowshoes for the wall", from: "macleod", cost: 65, desc: "MacLeod's old pair. 'They need walking in.'" }
  ];
  const renoDone = (s, id) => st(s).reno[id] != null;
  const renoCount = (s) => RENOS.filter((r) => renoDone(s, r.id)).length;
  const accCount = (s) => Object.keys(st(s).acc).length;
  const renoAvail = (s, r) => !renoDone(s, r.id) && r.needs.every((n) => renoDone(s, n));

  /* the three workshop pieces: ordinary commissions cloned from tier projects, handed over at the cabin */
  const JOBS = [
    { id: "cabin_door", from: "side_3_pantry", title: "Cabin Door & Window Sashes", parts: ["Door Stile", "Sash Rail"], desc: "A raised-panel front door and two window sashes for your cabin on the Split. Your own work, for your own place." },
    { id: "cabin_kitchen", from: "side_3_butcher", title: "Cabin Kitchen Counter", parts: ["Counter Top Strip", "Counter Leg"], desc: "An edge-grain hard maple counter and butcher-block top for the cabin kitchen." },
    { id: "cabin_bed", from: "anchor_4_lighthouse", title: "Heritage King-Size Bed Frame", parts: ["Turned Bedpost", "Headboard Rail", "Side Rail"], desc: "A king-size bed with turned posts, built the old way: mortise and tenon, no metal brackets." }
  ];
  (function cloneJobs() {
    JOBS.forEach((j) => {
      const src = (ACM.PROJECTS || []).find((p) => p.id === j.from);
      if (!src || ACM.PROJECTS.some((p) => p.id === j.id)) return;
      const p = JSON.parse(JSON.stringify(src));
      p.id = j.id; p.title = j.title; p.client = "Your Cabin (Cape Split Trail)"; p.desc = j.desc;
      p.cabin = true;
      (p.cuts || []).forEach((c, i) => { if (j.parts[i]) c.part = j.parts[i]; });
      delete p.choice; delete p.permit;
      ACM.PROJECTS.push(p);
    });
  })();
  const renoForJob = (pid) => RENOS.find((r) => r.job === pid);

  /* ================================================================== the areas */
  const TW = 28, TH = 96;                             // the trail: long and narrow
  const S1 = 66, S2 = 31;                             // two gullies (streams), each two rows of water
  const CAB = { x: 19, y: 45, w: 6, h: 4, doorX: 21 };
  const RING_CABIN = { x: 25, y: 51 };
  /* near the cabin, raise the camera so its roof and chimney stay on screen; fades out over a few tiles */
  function cabinCamLift(px, py, VH) {
    const tx = px / T, ty = py / T;
    const dx = Math.max(0, CAB.x - 3 - tx, tx - (CAB.x + CAB.w + 3)), dy = Math.max(0, CAB.y - ty, ty - (CAB.y + CAB.h + 4));
    const wgt = Math.max(0, 1 - Math.max(dx, dy) / 5);
    if (!wgt) return 0;
    const top = CAB.y * T - 96 - 12;                   // the sprite's top (its chimney and smoke) plus a little sky
    const need = Math.max(0, Math.min(VH / 2 - 56, py - 20 - VH / 2 - top));
    return need * wgt;
  }
  function pathX(y) {
    const at = (yy) => 11 + Math.round(4 * Math.sin(yy / 13) + 1.2 * Math.sin(yy / 4.7));
    if (Math.abs(y - S1) <= 3) return at(S1);
    if (Math.abs(y - S2) <= 3) return at(S2);
    if (y <= 3) return at(3);                          // straight at both ends, so walking off the edge never snags
    if (y >= TH - 4) return at(TH - 4);
    return at(y);
  }
  const STAIRS = [[76, 81], [12, 17]];
  const LW = 40, LH = 30, EDGE = 13;                 // the lookoff: the cliff edge is row 13
  // tile kinds for the area maps
  const K = { FLOOR: 0, PATH: 1, WATER: 2, BRIDGE: 4, STAIR: 8, CLEAR: 9, BANK: 10, VOID: 11, DECK: 12 };

  const areaCache = {};
  function buildTrail() {
    const w = TW, h = TH, tiles = new Uint8Array(w * h), blocked = new Uint8Array(w * h), I = (x, y) => y * w + x;
    const inb = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
    for (let y = 0; y < h; y++) {
      const cx = pathX(y);
      for (let x = cx - 1; x <= cx + 1; x++) tiles[I(x, y)] = K.PATH;
      if (y > 0) { const px = pathX(y - 1); for (let x = Math.min(px, cx) - 1; x <= Math.max(px, cx) + 1; x++) tiles[I(x, y)] = K.PATH; }   // no diagonal gaps
    }
    STAIRS.forEach(([a, b]) => { for (let y = a; y <= b; y++) for (let x = 0; x < w; x++) if (tiles[I(x, y)] === K.PATH) tiles[I(x, y)] = K.STAIR; });
    // the cabin clearing and its side path
    for (let y = CAB.y - 3; y <= CAB.y + CAB.h + 5; y++) for (let x = 15; x <= 26; x++) if (tiles[I(x, y)] === K.FLOOR) tiles[I(x, y)] = K.CLEAR;
    for (let x = pathX(52) + 1; x <= CAB.doorX + 1; x++) tiles[I(x, 52)] = K.PATH;
    for (let y = CAB.y + CAB.h; y <= 52; y++) { tiles[I(CAB.doorX, y)] = K.PATH; tiles[I(CAB.doorX + 1, y)] = K.PATH; }
    // a resting spot with a bench, near the end
    for (let y = 21; y <= 24; y++) for (let x = pathX(22) + 2; x <= pathX(22) + 5; x++) if (inb(x, y) && tiles[I(x, y)] === K.FLOOR) tiles[I(x, y)] = K.CLEAR;
    // the gullies: water across the whole width, a footbridge where the path crosses
    [S1, S2].forEach((sy) => {
      for (let x = 0; x < w; x++) {
        [sy, sy + 1].forEach((y) => { tiles[I(x, y)] = tiles[I(x, y)] === K.PATH ? K.BRIDGE : K.WATER; });
        [sy - 1, sy + 2].forEach((y) => { if (tiles[I(x, y)] === K.FLOOR) tiles[I(x, y)] = K.BANK; });
      }
    });
    // distance from the walkway, for where trees may stand
    const walk = (t) => t === K.PATH || t === K.STAIR || t === K.BRIDGE || t === K.CLEAR;
    const dist = new Uint8Array(w * h).fill(9);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let d = 9;
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (inb(x + dx, y + dy) && walk(tiles[I(x + dx, y + dy)])) d = Math.min(d, Math.max(Math.abs(dx), Math.abs(dy)));
      dist[I(x, y)] = d;
    }
    const trees = [], props = [], scen = [];
    const TYPES = ["pine", "pine", "cedar", "cedar", "birch", "maple", "pine", "oak"];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = I(x, y), t = tiles[k];
      if (t === K.WATER) { blocked[k] = 1; continue; }
      if (t !== K.FLOOR && t !== K.BANK) continue;
      const d = dist[k];
      const p = x === 0 || x === w - 1 ? 1 : d >= 3 ? 0.86 : d === 2 ? 0.5 : 0;
      if (t === K.FLOOR && hash(x, y, 811) < p) {
        trees.push({ tx: x, ty: y, type: TYPES[Math.floor(hash(x, y, 812) * TYPES.length)], variant: Math.floor(hash(x, y, 813) * 3) });
        blocked[k] = 1;
      } else if (d >= 1) {
        blocked[k] = 1;                                // the deep woods are thick with brush: stay on the trail
        if (d === 1 && t === K.FLOOR && hash(x, y, 814) < 0.07) { scen.push({ kind: "rock", tx: x, ty: y, v: Math.floor(hash(x, y, 815) * 3) }); }
      }
    }
    // the clearing edge is a soft border of brush; the clearing itself and the trail stay open
    for (let x = 0; x < w; x++) { blocked[I(x, 0)] = blocked[I(x, 0)] || (tiles[I(x, 0)] === K.FLOOR ? 1 : 0); }
    for (let y = CAB.y; y < CAB.y + CAB.h; y++) for (let x = CAB.x; x < CAB.x + CAB.w; x++) blocked[I(x, y)] = 1;
    const prop = (kind, x, y, extra) => { props.push(Object.assign({ kind, tx: x, ty: y }, extra || {})); blocked[I(x, y)] = 1; };
    prop("sign", pathX(90) + 2, 90, { text: "Cape Split Trail  Lookoff 6.5 km" });
    prop("sign", pathX(70) + 2, 70, { text: "Footbridge" });
    prop("sign", pathX(54) + 2, 55, { text: "Old Ranger's Cabin" });
    prop("sign", pathX(37) - 2, 37, { text: "Lookoff 2 km" });
    prop("bench", pathX(22) + 4, 22);
    prop("sign", pathX(8) + 2, 8, { text: "Lookoff ahead  Stay back from the edge" });
    scen.forEach((q) => { blocked[I(q.tx, q.ty)] = 1; });
    const by = (tx, ty) => ty * T + 31;
    const entities = [];
    trees.forEach((t) => entities.push({ k: "ntree", by: t.ty * T + 30, x: t.tx * T + 16, t }));
    props.forEach((p) => entities.push({ k: "prop", by: by(p.tx, p.ty), x: p.tx * T + 16, p }));
    scen.forEach((s) => entities.push({ k: "scen", by: by(s.tx, s.ty), x: s.tx * T + 16, s }));
    // the footbridge rails (the deck is painted on the ground)
    [S1, S2].forEach((sy) => {
      const x0 = pathX(sy) - 1, x1 = pathX(sy) + 1;
      entities.push({ k: "custom", by: sy * T + 2, x: (x0 + 1.5) * T, draw: (c) => drawRail(c, x0 * T - 4, sy * T - 2, (x1 - x0 + 1) * T + 8) });
      entities.push({ k: "custom", by: (sy + 2) * T + 4, x: (x0 + 1.5) * T, draw: (c) => drawRail(c, x0 * T - 4, (sy + 2) * T - 4, (x1 - x0 + 1) * T + 8) });
    });
    const bench = props.find((p) => p.kind === "bench");
    const sx = pathX(TH - 2), nx = pathX(1);
    return {
      id: "trail", name: "Cape Split Trail", camLift: cabinCamLift, w, h, tiles, blocked, entities, trees,
      exits: [{ x0: 0, x1: w - 1, y0: h - 0.55, y1: h, to: "world" }, { x0: 0, x1: w - 1, y0: -1, y1: 0.45, to: "lookoff", entry: "south" }],
      entries: { south: { x: sx, y: TH - 2, face: "up" }, north: { x: nx, y: 1, face: "down" }, ring: { x: RING_CABIN.x, y: RING_CABIN.y + 1, face: "up" } },
      stationsBase: [
        { id: "cabin_door", shortLabel: "Old Cabin", prompt: "The old ranger's log cabin", ix: CAB.doorX + 1, iy: CAB.y + CAB.h + 0.6, hit: { x: CAB.x, y: CAB.y, w: CAB.w, h: CAB.h } },
        { id: "trail_bench", shortLabel: "Bench", prompt: "A bench under the spruces: sit and rest a while", ix: bench.tx + 0.5, iy: bench.ty + 1.5, hit: { x: bench.tx, y: bench.ty, w: 1, h: 1 } },
        { id: "ring_cabin", shortLabel: "Fast travel", prompt: "A glowing ring: travel to your other places", ix: RING_CABIN.x + 0.5, iy: RING_CABIN.y + 0.6, hit: { x: RING_CABIN.x, y: RING_CABIN.y, w: 1, h: 1 }, ring: true, when: (s) => fastTravel(s) }
      ]
    };
  }

  function buildLookoff() {
    const w = LW, h = LH, tiles = new Uint8Array(w * h), blocked = new Uint8Array(w * h), I = (x, y) => y * w + x;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = I(x, y);
      if (y <= EDGE) { tiles[k] = K.VOID; blocked[k] = 1; }
      else tiles[k] = K.CLEAR;
    }
    for (let y = EDGE + 1; y < h; y++) { const cx = 19 + Math.round(Math.sin(y / 3) * 0.6); for (let x = cx; x <= cx + 1; x++) tiles[I(x, y)] = K.PATH; }
    const trees = [], props = [], entities = [];
    const TYPES = ["pine", "cedar", "birch", "pine", "maple"];
    for (let y = EDGE + 1; y < h; y++) for (let x = 0; x < w; x++) {
      const k = I(x, y);
      if (tiles[k] === K.PATH) continue;
      const side = x <= 4 || x >= 35, south = y >= 25 && Math.abs(x - 19.5) > 3;
      const p = side ? 0.9 : south ? 0.55 : (y > EDGE + 2 && (x <= 7 || x >= 32) ? 0.3 : 0);
      if (hash(x, y, 821) < p) { trees.push({ tx: x, ty: y, type: TYPES[Math.floor(hash(x, y, 822) * TYPES.length)], variant: Math.floor(hash(x, y, 823) * 3) }); blocked[k] = 1; }
      else if (side || (south && y >= 27)) blocked[k] = 1;
    }
    for (let y = EDGE + 1; y < h; y++) { blocked[I(0, y)] = 1; blocked[I(w - 1, y)] = 1; }
    const prop = (kind, x, y, extra) => { props.push(Object.assign({ kind, tx: x, ty: y }, extra || {})); blocked[I(x, y)] = 1; };
    prop("bench", 12, 16); prop("bench", 27, 16);
    prop("sign", 14, 14, { text: "Cape Split  Minas Basin" });
    blocked[I(25, 14)] = 1;                         // the dedication plaque's post
    trees.forEach((t) => entities.push({ k: "ntree", by: t.ty * T + 30, x: t.tx * T + 16, t }));
    props.forEach((p) => entities.push({ k: "prop", by: p.ty * T + 31, x: p.tx * T + 16, p }));
    entities.push({ k: "custom", by: 14 * T + 28, x: 25 * T + 16, draw: (c) => drawPlaque(c, 25 * T + 16, 14 * T + 28) });
    return {
      id: "lookoff", name: "Cape Split Lookoff", camLift: 90, w, h, tiles, blocked, entities, trees,
      exits: [{ x0: 0, x1: w - 1, y0: h - 0.55, y1: h, to: "trail", entry: "north" }],
      entries: { south: { x: 19, y: h - 3, face: "up" } },
      stationsBase: [
        { id: "lookoff_view", shortLabel: "The view", prompt: "Sit in the grass at the cliff's edge and take in the view", ix: 19.9, iy: EDGE + 1.3, hit: { x: 16, y: EDGE, w: 8, h: 2 } },
        { id: "lookoff_plaque", shortLabel: "Plaque", prompt: "A bronze plaque on a cedar post", ix: 25.5, iy: 15.5, hit: { x: 25, y: 14, w: 1, h: 1 } }
      ]
    };
  }

  function baseArea(id) {
    if (!areaCache[id]) areaCache[id] = id === "trail" ? buildTrail() : id === "lookoff" ? buildLookoff() : null;
    return areaCache[id];
  }
  /* the area as world.js needs it, for the state of the story right now */
  function area(id, s) {
    s = s || S();
    if (!isOpen(s)) return null;
    const b = baseArea(id);
    if (!b) return null;
    const out = Object.assign({}, b, { stations: b.stationsBase.slice(), npc: null });
    if (id === "lookoff" && st(s).st === "open") out.npc = { id: "macleod", x: 21, y: 15, face: "down" };
    return out;
  }
  const worldReturn = () => ({ x: 92, y: 1, face: "down" });
  const MOUTH = { x: 92.5 * T, y: 1 * T, label: "the Split trail" };
  function exitToward(id, g) {
    if (id === "trail") {
      if (g && g.area === "lookoff") return { x: pathX(1) * T + 16, y: 1 * T, label: "north" };
      if (g && g.area === "trail") return { x: (CAB.doorX + 1) * T, y: (CAB.y + CAB.h) * T - 10, label: "cabin" };
      return { x: pathX(TH - 1) * T + 16, y: (TH - 1) * T, label: "south" };
    }
    return { x: 20 * T, y: (LH - 1) * T, label: "south" };
  }
  function stepSound(id, x, y) {
    const b = baseArea(id), tx = Math.floor(x / T), ty = Math.floor(y / T), t = b && b.tiles[ty * b.w + tx];
    return t === K.BRIDGE || t === K.DECK || t === K.STAIR ? "bridge" : t === K.PATH ? "path" : "grass";
  }
  function waterDist(id, x, y) {
    if (id === "lookoff") return Math.max(2, (y / T - EDGE) * 0.6);          // the surf far below
    const ty = y / T;
    return Math.min(Math.abs(ty - S1 - 1), Math.abs(ty - S2 - 1));
  }

  /* ================================================================== art */
  const mk = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  const hx = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const PAL = {
    Spring: { f: ["#3d6a32", "#4a7a3a", "#5a8c45", "#6c9e52"], lit: "#86b864", clear: ["#4e8a40", "#5b9a4c", "#68ab58"], path: ["#8a6e48", "#a68a5e", "#c0a476"], litter: "#7a5f3a", fern: "#5e9a48", flower: ["#f5e663", "#ffffff", "#c8a2e8"] },
    Summer: { f: ["#30592a", "#3c6a32", "#4a7a3c", "#5a8c48"], lit: "#7aa858", clear: ["#3d7634", "#4c8a3f", "#589b49"], path: ["#86683f", "#a48a5c", "#c0a374"], litter: "#6e5634", fern: "#4c8a3c", flower: ["#f5e663", "#ef6f6f", "#ffffff"] },
    Autumn: { f: ["#5e4a26", "#74602e", "#8a7036", "#a07a3a"], lit: "#c08a3a", clear: ["#7a6f36", "#908442", "#a2954c"], path: ["#7a5c38", "#957446", "#b08d57"], litter: "#c0602a", fern: "#a8742e", flower: ["#d9742a", "#e8b030", "#b9472a"] },
    Winter: { f: ["#b8c8d6", "#cfdbe6", "#e1ebf3", "#f2f6fa"], lit: "#ffffff", clear: ["#cfdbe6", "#e1ebf3", "#f6fafd"], path: ["#8b97a5", "#a9b4c0", "#c4ccd6"], litter: "#9aa6b2", fern: "#9fb2c0", flower: ["#ffffff", "#ffffff", "#e6f0f8"] }
  };
  function vnoise(x, y, sc, seed) {
    const fx = x / sc, fy = y / sc, x0 = Math.floor(fx), y0 = Math.floor(fy), u = fx - x0, v = fy - y0, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
    const a = hash(x0, y0, seed), b = hash(x0 + 1, y0, seed), c = hash(x0, y0 + 1, seed), d = hash(x0 + 1, y0 + 1, seed);
    return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv;
  }
  const groundCache = {};
  function ground(id, season) {
    const key = id + "|" + season;
    if (groundCache[key]) return groundCache[key];
    Object.keys(groundCache).forEach((k) => { if (k.split("|")[1] !== season) { groundCache[k].width = 0; delete groundCache[k]; } });
    const a = baseArea(id), W = a.w * T, H = a.h * T, cv = mk(W, H), c = cv.getContext("2d");
    const img = c.createImageData(W, H), D = img.data, P = PAL[season] || PAL.Spring, winter = season === "Winter";
    const F = P.f.map(hx), CL = P.clear.map(hx), PA = P.path.map(hx), LIT = hx(P.litter);
    const WA = winter ? ["#9fc6de", "#bfe0f2", "#e6f5fc"].map(hx) : ["#2f6a96", "#3d82b0", "#7ab6dc"].map(hx), BK = (winter ? ["#a9b4c0", "#c4ccd6"] : ["#5a4430", "#74583a"]).map(hx);
    const PL = ["#6a4a2a", "#8a6238", "#a87a48", "#c49660"].map(hx), LOG = ["#4a3220", "#6e4a2c", "#8e6438"].map(hx);
    const tileAt = (tx, ty) => (tx < 0 || ty < 0 || tx >= a.w || ty >= a.h ? K.FLOOR : a.tiles[ty * a.w + tx]);
    const put = (i, col) => { D[i] = col[0]; D[i + 1] = col[1]; D[i + 2] = col[2]; D[i + 3] = 255; };
    for (let py = 0; py < H; py++) {
      const ty = (py / T) | 0, ly = py % T;
      for (let px = 0; px < W; px++) {
        const tx = (px / T) | 0, lx = px % T, i = (py * W + px) * 4;
        let t = tileAt(tx, ty);
        if (t === K.VOID) {
          // the lookoff's cliff lip: grass brow, then a red sandstone face falling away (the bay is drawn behind)
          if (id === "lookoff") {
            const edge = (EDGE + 1) * T + Math.round((vnoise(px, 0, 22, 831) - 0.5) * 10);
            if (py >= edge - 16) { const l = (vnoise(px, py, 5, 832) * 3) | 0; put(i, winter ? hx(["#a8b4bf", "#c8d2dc", "#e6edf3"][l]) : hx(["#6a2e22", "#8e4430", "#b4623e"][l])); }
          }
          continue;
        }
        // grass and dirt creep over each other's edges along a ragged line
        if (t === K.PATH || t === K.STAIR) {
          const n = vnoise(px, py, 4, 833);
          const nb = (dx, dy) => { const q = tileAt(tx + dx, ty + dy); return q === K.FLOOR || q === K.CLEAR || q === K.BANK; };
          const reach = 3 + n * 6;
          if ((nb(-1, 0) && lx < reach) || (nb(1, 0) && T - lx < reach) || (nb(0, -1) && ly < reach) || (nb(0, 1) && T - ly < reach)) t = tileAt(tx, ty) === K.STAIR ? K.PATH : K.CLEAR;
        }
        if (id === "lookoff" && ty === EDGE + 1 && py < (EDGE + 1) * T + Math.round((vnoise(px, 0, 22, 831) - 0.5) * 10)) { const l = (vnoise(px, py, 5, 832) * 3) | 0; put(i, winter ? hx(["#a8b4bf", "#c8d2dc", "#e6edf3"][l]) : hx(["#6a2e22", "#8e4430", "#b4623e"][l])); continue; }
        const n1 = vnoise(px, py, 40, 834), n2 = vnoise(px, py, 9, 835), r = hash(px, py, 836);
        if (t === K.FLOOR || t === K.CLEAR) {
          const pal = t === K.FLOOR ? F : CL;
          let l = n1 * 0.55 + n2 * 0.35 + r * 0.25;
          const idx = Math.max(0, Math.min(pal.length - 1, Math.floor(l * pal.length * 0.92)));
          if (t === K.FLOOR && !winter && hash(px >> 1, py >> 1, 837) > 0.965) { put(i, LIT); continue; }   // needles and leaf litter
          put(i, pal[idx]);
        } else if (t === K.PATH || t === K.STAIR) {
          let l = 0.5 + (n2 - 0.5) * 0.6 + (r - 0.5) * 0.3;
          const pb = hash(px >> 1, py >> 1, 838);
          if (pb > 0.975) l = 0.95; else if (pb > 0.955) l = 0.05;
          put(i, PA[Math.max(0, Math.min(2, Math.floor(l * 3)))]);
          if (t === K.STAIR) {                       // log steps every 16 px, lit along their top
            const s = py % 16;
            if (s < 5 && Math.abs(lx - 16) < 18) put(i, s === 0 ? LOG[2] : s === 4 ? LOG[0] : LOG[1]);
          }
        } else if (t === K.BANK) {
          put(i, BK[r > 0.5 ? 1 : 0]);
        } else if (t === K.WATER || t === K.BRIDGE) {
          let l = 1 + (Math.sin(px * 0.09 + py * 0.6 + n2 * 4) > 0.75 ? 1 : 0) - (n1 < 0.3 ? 1 : 0);
          put(i, WA[Math.max(0, Math.min(2, l))]);
          if (t === K.BRIDGE) {                      // cedar deck planks across the gully
            const pl = py % 8;
            put(i, pl === 7 ? PL[0] : pl === 0 ? PL[3] : PL[hash((px + 7) >> 4, py >> 3, 839) > 0.7 ? 1 : 2]);
          }
        } else if (t === K.DECK) {
          const pl = px % 10;
          put(i, pl === 9 ? PL[0] : pl === 0 ? PL[3] : PL[hash(px / 10 | 0, py >> 4, 840) > 0.7 ? 1 : 2]);
        }
      }
    }
    c.putImageData(img, 0, 0);
    // dressing: ferns along the trail edges, a few flowers in the clearings, roots across the path
    for (let ty = 0; ty < a.h; ty++) for (let tx = 0; tx < a.w; tx++) {
      const t = a.tiles[ty * a.w + tx], x = tx * T, y = ty * T;
      if ((t === K.FLOOR || t === K.BANK) && !a.blocked[ty * a.w + tx] && hash(tx, ty, 841) < 0.5) fern(c, x + 6 + hash(tx, ty, 842) * 18, y + 18, P.fern, P.lit);
      else if (t === K.FLOOR && hash(tx, ty, 843) < 0.22) fern(c, x + 4 + hash(tx, ty, 844) * 22, y + 12 + hash(tx, ty, 845) * 14, P.fern, P.lit);
      if (t === K.CLEAR && !winter && hash(tx, ty, 846) < 0.12) { c.fillStyle = P.flower[Math.floor(hash(tx, ty, 847) * 3)]; const fx = x + 6 + hash(tx, ty, 848) * 20, fy = y + 6 + hash(tx, ty, 849) * 20; c.fillRect(fx, fy, 2, 2); c.fillRect(fx + 5, fy + 3, 2, 2); c.fillRect(fx + 2, fy + 7, 2, 2); }
      if (t === K.PATH && hash(tx, ty, 850) < 0.06 && !winter) { c.fillStyle = "#5a3e26"; const ry = y + 8 + hash(tx, ty, 851) * 16; c.fillRect(x, ry, 32, 2); c.fillStyle = "#7a5634"; c.fillRect(x, ry, 32, 1); }
    }
    groundCache[key] = cv;
    return cv;
  }
  function fern(c, x, y, col, lit) {
    x = Math.round(x); y = Math.round(y);
    c.fillStyle = col;
    for (let k = -2; k <= 2; k++) { c.fillRect(x + k * 3, y - 6 + Math.abs(k) * 2, 2, 6 - Math.abs(k)); }
    c.fillStyle = lit; c.fillRect(x, y - 7, 1, 3);
  }
  function drawRail(c, x, y, w) {
    c.fillStyle = "#3a2414"; c.fillRect(x, y + 2, w, 6);
    c.fillStyle = "#8a6238"; c.fillRect(x + 1, y + 3, w - 2, 3);
    c.fillStyle = "#b48650"; c.fillRect(x + 1, y + 3, w - 2, 1);
    for (let px = x; px <= x + w - 4; px += Math.max(16, (w - 4) / 3)) { c.fillStyle = "#3a2414"; c.fillRect(px, y + 2, 5, 12); c.fillStyle = "#7a5430"; c.fillRect(px + 1, y + 3, 3, 10); }
  }
  function drawPlaque(c, x, y) {
    c.fillStyle = "rgba(0,0,0,0.25)"; c.fillRect(x - 8, y - 2, 16, 4);
    c.fillStyle = "#3a2414"; c.fillRect(x - 3, y - 26, 6, 26);
    c.fillStyle = "#8a6238"; c.fillRect(x - 2, y - 25, 4, 24);
    c.fillStyle = "#2a1a0e"; c.fillRect(x - 12, y - 40, 24, 16);
    c.fillStyle = "#b8862e"; c.fillRect(x - 11, y - 39, 22, 14);
    c.fillStyle = "#e8c060"; c.fillRect(x - 11, y - 39, 22, 1);
    c.fillStyle = "#6a4a18"; for (let k = 0; k < 4; k++) c.fillRect(x - 8, y - 36 + k * 3, k === 0 ? 16 : 12 + (k % 2) * 4, 1);
  }
  function drawRing(c, x, y, tick, label) {
    const p = 0.5 + 0.5 * Math.sin(tick * 0.08);
    c.save();
    c.globalCompositeOperation = "lighter";
    const g = c.createRadialGradient(x, y, 2, x, y, 22);
    g.addColorStop(0, `rgba(140,255,230,${(0.18 + 0.12 * p).toFixed(3)})`); g.addColorStop(1, "rgba(140,255,230,0)");
    c.fillStyle = g; c.beginPath(); c.ellipse(x, y, 22, 10, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = `rgba(170,255,235,${(0.65 + 0.3 * p).toFixed(3)})`; c.lineWidth = 2;
    c.beginPath(); c.ellipse(x, y, 13 + p, 5.5 + p * 0.4, 0, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = "rgba(255,246,200,0.55)"; c.lineWidth = 1;
    c.beginPath(); c.ellipse(x, y, 9, 3.6, 0, 0, Math.PI * 2); c.stroke();
    // motes rising from the ring
    for (let k = 0; k < 5; k++) {
      const ph = ((tick * 0.012 + k * 0.2 + (x % 7) * 0.03) % 1), a = Math.sin(ph * Math.PI);
      c.fillStyle = `rgba(200,255,240,${(0.8 * a).toFixed(3)})`;
      c.fillRect(Math.round(x + Math.cos(k * 2.4 + tick * 0.02) * 10), Math.round(y - ph * 26), 2, 2);
    }
    c.restore();
  }

  /* --------------------------------------------------- the cabin: drawn in code, changing with each renovation */
  const cabinCache = {};
  function cabinSig(s) { const t = st(s); return RENOS.map((r) => (t.reno[r.id] != null ? 1 : 0)).join("") + "|" + ["rockers", "lanterns", "ferns"].map((k) => (t.acc[k] ? 1 : 0)).join(""); }
  function cabinSprite(s, season) {
    const key = cabinSig(s) + "|" + season;
    if (cabinCache[key]) return cabinCache[key];
    const t = st(s), R = (id) => t.reno[id] != null, A = (id) => !!t.acc[id];
    const PADX = 28, PADT = 96, PADB = 30, bw = CAB.w * T, bh = CAB.h * T;
    const cv = mk(bw + PADX * 2, bh + PADT + PADB), c = cv.getContext("2d");
    const X = PADX, Y = PADT, winter = season === "Winter";
    const rect = (col, x, y, w, h) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const wallTop = Y + 20, wallBot = Y + bh - 2, roofBot = wallTop + 8;
    rect("rgba(0,0,0,0.28)", X - 6, wallBot - 6, bw + 12, 14);
    // the chimney (right side): a tumbled pile, or the new fieldstone stack rising over the roof
    const chX = X + bw - 46;
    const stones = (x, y, w, h) => { for (let yy = y; yy < y + h; yy += 7) for (let xx = x + ((yy / 7) % 2 ? 3 : 0); xx < x + w; xx += 9) { const v = hash(xx, yy, 861); rect(v > 0.6 ? "#9a8e80" : v > 0.3 ? "#7e7468" : "#b4a898", xx, yy, Math.min(8, x + w - xx), 6); rect("rgba(0,0,0,0.25)", xx, yy + 5, Math.min(8, x + w - xx), 1); } };
    if (R("chimney")) { rect("#2a2420", chX - 1, Y - 70, 26, wallBot - (Y - 70)); stones(chX, Y - 69, 24, wallBot - (Y - 69)); rect("#5a524a", chX - 3, Y - 72, 30, 5); }
    // the roof: a long gable slab, old and mossy with holes, or new cedar shakes
    const rx0 = X - 12, rx1 = X + bw + 12, ry0 = Y - 50;
    for (let y = ry0; y < roofBot; y++) {
      const row = y - ry0, w = rx1 - rx0;
      if (R("roof")) {
        const course = Math.floor(row / 7), ly = row % 7;
        for (let x = rx0; x < rx1; x += 6) {
          const off = course % 2 ? 3 : 0, v = hash(Math.floor((x + off) / 6), course, 862);
          const col = ly === 6 ? "#5a2e18" : ly === 0 ? "#d08a52" : v > 0.66 ? "#a85e32" : v > 0.33 ? "#b86c3a" : "#9a5430";
          rect(winter && row < 30 ? (ly === 6 ? "#b8c4cf" : "#eef4f9") : col, x + off, y, 6, 1);
        }
      } else {
        for (let x = rx0; x < rx1; x += 4) {
          const v = vnoise(x, y, 9, 863), hole = vnoise(x, y, 14, 864) > 0.72 && row > 8 && row < 50;
          rect(hole ? "#1e1a16" : winter && v > 0.4 ? "#e1ebf3" : v > 0.7 ? "#5a7a3a" : v > 0.45 ? "#6e6a5e" : "#5a564c", x, y + Math.round(Math.sin(x / 30) * 2), 4, 1);
        }
      }
    }
    rect(R("roof") ? "#3a2010" : "#3a3630", rx0, ry0, rx1 - rx0, 3);
    rect(R("roof") ? "#7a3e1e" : "#46423a", rx0, roofBot - 3, rx1 - rx0, 3);
    if (R("chimney")) { stones(chX, Y - 69, 24, 30); rect("#5a524a", chX - 3, Y - 72, 30, 5); }
    else rect("#6e665c", chX, ry0 + 8, 20, 8), stones(chX + 2, ry0 + 4, 16, 8);
    // log walls
    const logH = 9, rows = Math.ceil((wallBot - roofBot) / logH);
    for (let i = 0; i < rows; i++) {
      const y = roofBot + i * logH, h = Math.min(logH, wallBot - y), old = !R("logs");
      const base = old ? ["#5e5a52", "#7a756a", "#948e80"] : ["#6e4422", "#9a6234", "#c08448"];
      for (let x = X - 6; x < X + bw + 6; x += 2) {
        const v = vnoise(x, y, 18, 865 + i);
        rect(base[1], x, y, 2, h);
        rect(base[2], x, y + 1, 2, 2);
        rect(base[0], x, y + h - 3, 2, 2);
        if (old && v > 0.8) rect("#3a362e", x, y + 3, 2, 3);                       // rot and splits
      }
      rect(old ? "#2a2620" : "#efe4cc", X - 6, y + h - 1, bw + 12, 1);             // chinking
      // round log ends at the corners
      [X - 10, X + bw + 2].forEach((ex) => { rect("#2a1a0e", ex, y, 8, h); rect(old ? "#8a8478" : "#d4a46a", ex + 1, y + 1, 6, h - 2); rect(old ? "#6e6a5e" : "#a87a48", ex + 3, y + 3, 2, Math.max(1, h - 6)); });
    }
    // windows and door
    const winW = 28, winH = 24, winY = roofBot + 18, wins = [X + 18, X + bw - 18 - winW];
    wins.forEach((wx) => {
      rect("#2a1a0e", wx - 3, winY - 3, winW + 6, winH + 6);
      if (R("door")) {
        rect("#b8e0f4", wx, winY, winW, winH); rect("#e6f6ff", wx + 2, winY + 2, 8, 3);
        rect("#7a4a24", wx + winW / 2 - 1, winY, 2, winH); rect("#7a4a24", wx, winY + winH / 2 - 1, winW, 2);
        rect("#c49660", wx - 3, winY + winH + 2, winW + 6, 3);
        if (A("ferns") || R("cozy")) { rect("#6a4424", wx - 2, winY + winH + 5, winW + 4, 6); for (let k = 0; k < 6; k++) rect(["#e85a6a", "#f5e663", "#ffffff"][k % 3], wx + k * 5, winY + winH + 2, 3, 3); }
      } else {
        rect("#1a1410", wx, winY, winW, winH);
        rect("#7a7266", wx - 2, winY + 6, winW + 4, 4); rect("#6a6458", wx - 2, winY + 15, winW + 4, 4);      // boarded up
      }
    });
    const dX = X + (CAB.doorX - CAB.x) * T + 6, dW = 30, dY = wallBot - 44;
    rect("#2a1a0e", dX - 3, dY - 3, dW + 6, 47);
    if (R("door")) {
      rect("#8a4a24", dX, dY, dW, 44); rect("#a85e30", dX + 4, dY + 4, dW - 8, 16); rect("#a85e30", dX + 4, dY + 24, dW - 8, 16);
      rect("#6a3418", dX + 4, dY + 19, dW - 8, 2); rect("#e8c060", dX + dW - 7, dY + 22, 3, 3);
    } else { rect("#14100c", dX, dY, dW, 44); rect("#7a7266", dX - 2, dY + 8, dW + 4, 4); rect("#6a6458", dX - 2, dY + 26, dW + 4, 4); rect("#6a6458", dX + dW / 2 - 2, dY, 4, 44); }
    // the porch: a cedar deck in front, posts and a railing
    if (R("porch")) {
      const py = wallBot - 4;
      rect("#5a3a20", X - 8, py, bw + 16, 22);
      for (let x = X - 6; x < X + bw + 8; x += 8) { rect("#b4804c", x, py + 1, 7, 18); rect("#d4a46a", x, py + 1, 7, 1); }
      rect("#3a2414", X - 8, py + 19, bw + 16, 3);
      [X - 8, X + bw + 4].forEach((px) => { rect("#3a2414", px, roofBot - 4, 6, py - roofBot + 22); rect("#a87a48", px + 1, roofBot - 3, 4, py - roofBot + 20); });
      // railing either side of the steps
      [[X - 8, dX - 10], [dX + dW + 10, X + bw + 8]].forEach(([a, b]) => { rect("#3a2414", a, py + 2, b - a, 3); rect("#c49660", a, py + 2, b - a, 1); for (let x = a; x < b; x += 10) rect("#7a5430", x, py + 2, 3, 16); });
      rect("#8a6238", dX - 4, py + 20, dW + 8, 5); rect("#6a4424", dX - 2, py + 25, dW + 4, 4);     // steps
      if (A("rockers")) [X + 26, X + bw - 50].forEach((rx) => { rect("#3a2414", rx, py - 14, 18, 18); rect("#8a5a30", rx + 2, py - 12, 14, 6); rect("#a87040", rx + 2, py - 4, 14, 4); rect("#3a2414", rx - 2, py + 2, 22, 2); });
    }
    if (A("lanterns") && R("door")) { rect("#2a1a0e", dX + dW + 6, dY + 4, 8, 12); rect("#ffd878", dX + dW + 7, dY + 6, 6, 8); }
    // the woodpile against the left wall
    if (R("stove")) {
      const wx = X - 26, wy = wallBot - 30;
      for (let r = 0; r < 4; r++) for (let k = 0; k < 4 - (r === 3 ? 1 : 0); k++) { const lx = wx + k * 8 + (r % 2) * 4, ly = wy + 24 - r * 7; rect("#3a2414", lx, ly, 8, 7); rect("#c49660", lx + 1, ly + 1, 6, 5); rect("#8a5a30", lx + 3, ly + 3, 2, 1); }
    }
    // brush and weeds before it's cleared
    if (!R("sills")) for (let k = 0; k < 26; k++) {
      const bx = X - 14 + hash(k, 1, 866) * (bw + 20), by = wallBot - 16 + hash(k, 2, 866) * 26, r = 6 + hash(k, 3, 866) * 8;
      c.fillStyle = winter ? "#8a8478" : hash(k, 4, 866) > 0.5 ? "#3e6a30" : "#557f3a";
      c.beginPath(); c.ellipse(bx, by, r, r * 0.7, 0, 0, Math.PI * 2); c.fill();
      if (!winter && hash(k, 5, 866) > 0.7) { rect("#c8304a", bx - 2, by - 3, 2, 2); rect("#c8304a", bx + 2, by, 2, 2); }   // raspberry canes
    }
    if (winter) rect("#f6fafd", rx0, ry0 - 2, rx1 - rx0, 4);
    const out = { cv, ox: PADX, oy: PADT, wins: wins.map((wx) => ({ x: wx, y: winY, w: winW, h: winH })), chimney: { x: chX + 12, y: Y - 74 } };
    cabinCache[key] = out;
    return out;
  }
  function drawCabin(c, s, season) {
    const sp = cabinSprite(s, season);
    c.drawImage(sp.cv, CAB.x * T - sp.ox, CAB.y * T - sp.oy);
  }

  /* --------------------------------------------------- the lookoff vista */
  let vbuf = null, vAt = -99;
  function todOf(s) {
    const h = ((s.timeMin || 600) / 60) % 24;
    if (h < 6) return 1;
    if (h < 16) return 0.12 + (h - 6) * 0.02;
    if (h < 20) return 0.32 + (h - 16) * 0.15;
    return 1;
  }
  function vistaCanvas(s, tick) {
    const CS = ACM.CapeSplit;
    if (!CS || !CS.vista) return null;
    if (!vbuf) { vbuf = mk(CS.W, CS.H); vAt = -99; }
    if (tick - vAt >= 3 || tick < vAt) { vAt = tick; CS.vista(vbuf.getContext("2d"), tick / 60, todOf(s)); }
    return vbuf;
  }

  /* --------------------------------------------------- what world.js calls to paint an area */
  function drawUnder(c, id, s, cam, VW, VH, tick) {
    const a = baseArea(id), season = s.season || "Spring";
    if (id === "lookoff") {
      const vb = vistaCanvas(s, tick);
      if (vb) {
        // wide enough to fill the view; the sea stacks' feet sit just above the cliff lip, with sky stretched above
        const sc = Math.max(2, (VW + 4) / vb.width), w = vb.width * sc, h = vb.height * sc, maxX = Math.max(1, a.w * T - VW);
        const x0 = Math.round(cam.x - (w - VW) * Math.max(0, Math.min(1, cam.x / maxX)));
        const y0 = Math.round((EDGE + 1) * T - 18 - vb.height * (150 / 216) * sc);
        if (y0 > cam.y) c.drawImage(vb, 0, 0, vb.width, 1, x0, cam.y, w, y0 - cam.y + 1);
        c.drawImage(vb, x0, y0, w, h);
      } else { c.fillStyle = "#3a82c0"; c.fillRect(cam.x, 0, VW, (EDGE + 1) * T); }
    }
    const g = ground(id, season);
    const sx = Math.max(0, Math.floor(cam.x)), sy = Math.max(0, Math.floor(cam.y)), sw = Math.min(g.width - sx, Math.ceil(VW) + 2), sh = Math.min(g.height - sy, Math.ceil(VH) + 2);
    if (sw > 0 && sh > 0) c.drawImage(g, sx, sy, sw, sh, sx, sy, sw, sh);
    if (id === "trail" && fastTravel(s)) drawRing(c, (RING_CABIN.x + 0.5) * T, (RING_CABIN.y + 0.6) * T, tick);
  }
  function entities(id, s, tick) {
    const a = baseArea(id), list = a.entities.slice();
    if (id === "trail") list.push({ k: "custom", by: (CAB.y + CAB.h) * T + (renoDone(s, "porch") ? 20 : 0), x: (CAB.x + CAB.w / 2) * T, draw: (c) => drawCabin(c, s, s.season || "Spring") });
    return list;
  }
  function drawOver(c, id, s, cam, VW, VH, tick) {
    if (id === "trail" && renoDone(s, "stove") && ACM.ArtWorld && ACM.ArtWorld.drawSmoke) {
      const sp = cabinSprite(s, s.season || "Spring");
      ACM.ArtWorld.drawSmoke(c, CAB.x * T - sp.ox + sp.chimney.x, CAB.y * T - sp.oy + sp.chimney.y, tick, 7);
    }
  }
  function lights(id, s) {
    const out = [];
    if (id === "trail") {
      if (renoDone(s, "door")) { const sp = cabinSprite(s, s.season || "Spring"); sp.wins.forEach((r) => out.push({ x: CAB.x * T - sp.ox + r.x + r.w / 2, y: CAB.y * T - sp.oy + r.y + r.h + 12, r: 80, k: 0.9, warm: true })); }
      if (st(s).acc.lanterns) out.push({ x: (CAB.doorX + 1.8) * T, y: (CAB.y + CAB.h) * T - 20, r: 110, k: 1, warm: true });
      if (fastTravel(s)) out.push({ x: (RING_CABIN.x + 0.5) * T, y: (RING_CABIN.y + 0.6) * T, r: 50, k: 0.8 });
    }
    return out;
  }
  function panes(id, s) {
    if (id !== "trail" || !renoDone(s, "door")) return [];
    const sp = cabinSprite(s, s.season || "Spring");
    return sp.wins.map((r) => ({ x: CAB.x * T - sp.ox + r.x, y: CAB.y * T - sp.oy + r.y, w: r.w, h: r.h }));
  }
  /* on the village map: the fast-travel rings, at ground level */
  function drawWorldGround(c, s, tick, stations) {
    if (!fastTravel(s)) return;
    stations.forEach((q) => { if (q.ring) drawRing(c, q.sx, q.sy, tick); });
  }
  /* the barricade across the closed trail; once open, an arch of two posts and a carved sign */
  function drawBarrier(c, s, x, y, n) {
    const w = n * T;
    if (isOpen(s)) {
      [x - 2, x + w - 6].forEach((px) => { c.fillStyle = "#3a2414"; c.fillRect(px, y - 34, 8, 60); c.fillStyle = "#8a6238"; c.fillRect(px + 1, y - 33, 6, 58); });
      c.fillStyle = "#2a1a0e"; c.fillRect(x - 6, y - 46, w + 12, 16);
      c.fillStyle = "#8a6440"; c.fillRect(x - 5, y - 45, w + 10, 14);
      if (ACM.PixelFont) ACM.PixelFont.draw(c, "CAPE SPLIT", x + w / 2, y - 42, { align: "center", color: "#f6e7bf", shadow: "#2a1a0e" });
      return;
    }
    for (let k = 0; k < 2; k++) {
      const yy = y + 4 + k * 10;
      c.fillStyle = "#2a1a0e"; c.fillRect(x - 4, yy, w + 8, 8);
      for (let px = x - 3; px < x + w + 3; px += 8) { c.fillStyle = ((px - x) / 8 | 0) % 2 ? "#f2f2ee" : "#d83a2a"; c.fillRect(px, yy + 1, Math.min(8, x + w + 3 - px), 6); }
    }
    [x - 2, x + w - 4].forEach((px) => { c.fillStyle = "#2a1a0e"; c.fillRect(px, y, 6, 28); c.fillStyle = "#7a5430"; c.fillRect(px + 1, y + 1, 4, 26); });
  }

  /* ================================================================== objectives and goals */
  const cabinGoal = () => ({ pt: MOUTH, area: "trail", inside: { scene: "cabin", station: "cabin_plans" } });
  function nextReno(s) {
    return RENOS.find((r) => renoAvail(s, r) && r.kind === "job" && (s.products || []).some((p) => p.pid === r.job))
      || RENOS.find((r) => renoAvail(s, r) && r.kind === "job" && (s.accepted || []).includes(r.job))
      || RENOS.find((r) => renoAvail(s, r));
  }
  /** the line for the mission bar, with where the arrow should point */
  function objective() {
    const s = S(); if (!s) return null;
    const t = st(s);
    if (t.st === "asked") return { html: "<strong>Ranger MacLeod</strong> wants to see you. Find him at the Parks Office (north-east of the village).", goal: { npc: "macleod" } };
    if (t.st === "plan") return sponsorReady(s)
      ? { html: "You have everything to <strong>sponsor the Cape Split trail</strong>. Tell Ranger MacLeod.", goal: { npc: "macleod" } }
      : { html: `Gather what the <strong>Cape Split trail</strong> needs: ${NEED.filter((n) => !needState(s, n).ok).map((n) => esc(n.label)).join("; ")}. Then see MacLeod.`, goal: null };
    if (t.st === "sponsored") return { html: "The trail crew is at work on the Split. <strong>Sleep</strong>, and the trail opens in the morning.", goal: null };
    if (t.st === "open") return { html: "<strong>The Cape Split trail is open!</strong> Walk it from behind the Parks Office to the lookoff. MacLeod is waiting at the end.", goal: { pt: MOUTH, area: "lookoff", npc: "macleod" } };
    if (t.st === "cabin") {
      const r = nextReno(s);
      if (!r) return null;
      if (r.kind === "job" && (s.accepted || []).includes(r.job)) return null;                 // the commission line takes over
      return { html: `Fix up <strong>your cabin</strong> on the Split trail: <strong>${esc(r.name)}</strong> (${renoCount(s)}/${RENOS.length} done). Open the plans on the cabin table.`, goal: cabinGoal() };
    }
    return null;
  }

  /* ================================================================== story beats */
  function show(title, lines, extra) {
    G().openModal(title, `<div class="trail-scene">${lines.map((l) => `<p style="margin-top:8px;${/^\(/.test(l) ? "font-style:italic;color:#6b5a45;" : ""}">${esc(l)}</p>`).join("")}</div>${extra || ""}`);
  }
  // the morning after Nell's magic, MacLeod gets in touch
  function check() {
    const s = S();
    if (!s || !s.tut) return;
    const t = st(s);
    if (!t.st && restored(s)) {
      const b5 = (s.story.built || {})[5];
      if (b5 != null && s.dayCount <= b5) return;
      t.st = "asked"; t.day = s.dayCount;
      G().logEvent("trail", { ev: "asked" });
      if (ACM.Guide && ACM.Guide.sendText) ACM.Guide.sendText({ from: "macleod", text: "Ranger MacLeod here. Half the village saw the lights up at your grandparents' place. Come by the Parks Office when you can. There's something I've been wanting to ask you for a long time." }, "trail_asked");
      if (G().updateObjectiveNow) G().updateObjectiveNow();
    }
  }
  function morning() {
    const s = S(); if (!s) return;
    const t = st(s);
    if (t.st === "sponsored" && s.dayCount > t.day) {
      t.st = "open"; t.day = s.dayCount;
      if (ACM.Map.trailSign) ACM.Map.trailSign.text = "Cape Split Trail: Open";
      G().logEvent("trail", { ev: "open" });
      setTimeout(() => { if (ACM.Guide && ACM.Guide.sendText) ACM.Guide.sendText({ from: "macleod", text: "MacLeod. The crew worked through the night. The Split trail is OPEN! Start behind the Parks Office and keep going north. I'll be waiting at the lookoff at the very end. Take your time. Look around." }, "trail_open"); }, 2500);
    }
    check();
  }
  // neighbour cards (the gold line at the top of a conversation)
  function card(id) {
    const s = S(); if (!s || id !== "macleod") return "";
    const t = st(s);
    if (ACM.World && ACM.World.inArea && ACM.World.inArea() === "lookoff") return "";
    if (t.st === "asked") return `<div class="npc-need"><span>📜 MacLeod wants to talk: <em>The Cape Split Trail</em>.</span><button class="btn-brass btn-sm" data-act="tr-plan" data-space>Listen</button></div>`;
    if (t.st === "plan") return `<div class="npc-need"><span>📜 <em>The Cape Split Trail</em>: ${sponsorReady(s) ? "you have everything the trail needs." : "MacLeod's plan is waiting for a sponsor."}</span><button class="btn-brass btn-sm" data-act="tr-sponsor" data-space>${sponsorReady(s) ? "Sponsor the trail" : "See the plan"}</button></div>`;
    if (t.st === "open") return `<div class="npc-need"><span>📜 "Well? Go and walk it! I'll meet you at the lookoff." (The trail starts behind the Parks Office.)</span></div>`;
    return "";
  }
  function openPlan() {
    const s = S(), t = st(s);
    if (t.st === "asked") { t.st = "plan"; G().logEvent("trail", { ev: "plan" }); }
    show("MacLeod: The Cape Split Trail", [
      "MacLeod spreads a hand-drawn map across the counter and weighs the corners down with his coffee mug.",
      "\"I heard what happened up at your grandparents' place. Half the village saw the lights. I won't pretend to understand it, but I know a good sign when I see one.\"",
      "\"So here's my question. The old Split trail is the finest walk in Nova Scotia, and it's been closed since the big storm. The stairs washed out. Both footbridges are rotten through. Half the old lookoff fence went over the cliff, and the brush has swallowed the rest.\"",
      "\"The Province won't pay for it. The Village can't. But a sponsor could. Somebody who builds things, and who plants more trees than they cut. I can't think of anybody else.\"",
      "\"Your grandparents walked to the end of the Split every Sunday, you know. Your grandfather carved the first trail markers. Dreadful lettering. I'd give a lot to see that trail open again.\""
    ], `<div class="item-card" style="margin-top:10px;"><div class="item-title">To sponsor the restoration</div>${needsHtml(s)}</div>
      <div class="dialog-actions"><button class="btn-brass" data-act="tr-sponsor" data-space>${sponsorReady(s) ? "Sponsor the trail" : "I'll get it together"}</button></div>`);
    if (G().updateObjectiveNow) G().updateObjectiveNow();
  }
  function openSponsor() {
    const s = S(), t = st(s);
    if (t.st === "asked") { openPlan(); return; }
    if (t.st !== "plan") { openFund(); return; }
    const ok = sponsorReady(s);
    G().openModal("Sponsor the Cape Split Trail", `<div class="tut-box">MacLeod's plan: rebuild the washed-out <strong>stairs</strong>, two new <strong>footbridges</strong> over the gullies, and a <strong>lookoff platform</strong> at the very end of the Split. His crew does the work; you give what it takes.</div>
      ${needsHtml(s)}
      <p class="item-meta">${ok ? "Everything's ready." : "Buy boards at Routledge's Sawmill (white oak comes rough-sawn). Plant saplings to earn the Frient badge."}</p>
      <div class="dialog-actions">${ok ? `<button class="btn-green" id="tr-do-sponsor" data-space>Donate and sponsor the trail</button>` : ""}<button class="btn-wood btn-sm" data-act="close">${ok ? "Not yet" : "Close"}</button></div>`);
    const b = document.getElementById("tr-do-sponsor");
    if (b) b.onclick = () => sponsor();
  }
  function sponsor() {
    const s = S(), t = st(s);
    if (t.st !== "plan" || !sponsorReady(s)) return;
    s.cash -= DONATION;
    NEED.filter((n) => n.kind === "lumber").forEach((n) => { s.lumberStock[n.id] -= n.n; });
    t.st = "sponsored"; t.day = s.dayCount;
    G().logEvent("trail", { ev: "sponsored", cash: DONATION });
    G().addFriend("macleod", 60, { bonus: true });
    G().updateHUD();
    if (ACM.Audio) ACM.Audio.sfx("coin");
    show("The Trail Fund", [
      "MacLeod reads the cheque twice, then once more with his glasses on.",
      "\"You're serious.\" He sets it down very carefully, as if it might blow away. \"You're actually serious.\"",
      "He's already reaching for the radio. \"Routledge? Load the cedar. Yes, tonight. Seymour, I need every lag bolt you've got. Doucet, wake the council, we're putting a crew on the Split.\"",
      "\"Go home and get some sleep. By morning, you'll have a trail.\""
    ], `<p class="tag" style="background:#bbf7d0;margin-top:8px;">You sponsored the Cape Split trail. −$${DONATION.toLocaleString()}, 12 cedar and 6 white oak boards.</p><div class="dialog-actions"><button class="btn-brass btn-sm" data-act="close" data-space>Good night</button></div>`);
    if (G().updateObjectiveNow) G().updateObjectiveNow();
    if (ACM.CloudSync) ACM.CloudSync.saveToCloud(s);
  }
  // the Trail Fund board in the Town Hall
  function openFund() {
    const s = S(), t = st(s), done = atLeast(s, "sponsored");
    const STAGES = [["Clear the washouts and rebuild the trail stairs", "cedar treads"], ["Two new footbridges over the gullies", "cedar decks"], ["Clear the lookoff: a grassy brow over the Minas Basin", "white oak stair rails"]];
    const body = done ? `<div class="tut-box"><strong>Captain Doucet:</strong> "Fully funded, by one very generous woodworker. The whole council signed the thank-you card. Twice."</div>`
      : t.st === "plan" ? `<div class="tut-box"><strong>Captain Doucet:</strong> "MacLeod's plan is costed and ready. All it needs is a sponsor. Talk to him at the Parks Office."</div>`
      : `<div class="tut-box"><strong>Captain Doucet:</strong> "The trailhead's ours now. The trail beyond it is another matter: the stairs washed out years ago and the bridges are rotten. MacLeod's still pricing it out."</div>`;
    G().openModal("Cape Split Trail Fund", `${body}
      <div class="pm-bar" style="width:100%;margin:10px 0 4px;"><b style="width:${done ? 100 : 0}%"></b></div>
      <p class="item-meta" style="margin:0 0 8px;">Raised: <strong>$${done ? DONATION.toLocaleString() : 0}</strong> of <strong>$${DONATION.toLocaleString()}</strong>, plus the cedar and oak.</p>
      <table class="shop-table"><tbody>${STAGES.map((q, i) => `<tr><td>${done ? "✔" : i + 1 + "."} ${esc(q[0])}</td><td class="item-meta">${esc(q[1])}</td></tr>`).join("")}</tbody></table>
      ${t.st === "plan" ? `<div class="dialog-actions"><button class="btn-brass btn-sm" data-act="tr-sponsor">See what the trail needs</button></div>` : isOpen(s) ? `<p class="tag" style="background:#bbf7d0;margin-top:6px;">The trail is open: it starts behind the Parks Office.</p>` : ""}`);
  }
  // at the lookoff, MacLeod
  function lookoffTalk() {
    const s = S(), t = st(s);
    if (t.st !== "open") return false;
    t.st = "cabin"; t.day = s.dayCount;
    G().logEvent("trail", { ev: "cabin" });
    G().addFriend("macleod", 120, { bonus: true });
    s.stars = Math.min(5, s.stars + (G().repGain ? G().repGain(0.15) : 0.1));
    G().updateHUD();
    if (ACM.Audio) ACM.Audio.sfx("heart");
    show("The Cape Split Lookoff", [
      "MacLeod is standing in the long grass at the very edge of the cliff, his hat in his hand. He doesn't turn around right away.",
      "\"Look at that. The Split. The Minas Basin. Twice a day more water pours past those rocks than flows down every river on Earth put together. And it's all ours to look at again.\"",
      "\"I've walked this trail since I was six. I honestly thought I'd never stand here again.\" He takes your hand in both of his and shakes it, and keeps shaking it. \"Thank you. From me, from the village, from every kid who's ever going to stand right here and say 'whoa'. Thank you.\"",
      "\"There's one more thing. You passed the old ranger's cabin on the way up. Hand-hewn spruce logs, a fieldstone hearth. It's falling down, but the bones are good.\"",
      "\"The Parks Board met this morning. In honour of your donation, it's yours. Fix it up however you like. A woodworker's cottage on the Split. Seems right to me.\"",
      "He presses an old iron key into your hand, and something else: a smooth beach stone, faintly glowing. \"This was sitting on your map kiosk at the trailhead this morning, with a note. 'For the one who opened the way. N.' Make of that what you will.\"",
      "(The stone is warm. Somewhere, very faintly, a kettle sings.)"
    ], `<p class="tag" style="background:#bbf7d0;margin-top:8px;">🏡 The old cabin on the trail is yours! ✨ Nell's stone: glowing rings by your workshop, your homestead and the cabin let you travel between them (press E on a ring).</p><div class="dialog-actions"><button class="btn-brass btn-sm" data-act="close" data-space>Thank you</button></div>`);
    setTimeout(() => { if (ACM.World && ACM.World.refreshArea) ACM.World.refreshArea(); }, 50);
    if (G().updateObjectiveNow) G().updateObjectiveNow();
    if (ACM.CloudSync) ACM.CloudSync.saveToCloud(s);
    return true;
  }

  /* ================================================================== the cabin */
  function cabinDoor() {
    const s = S();
    if (!fastTravel(s)) {
      G().openModal("The Old Ranger's Cabin", `<p>A log cabin, half swallowed by alder and raspberry canes. The roof is green with moss and the windows are boarded up. Someone has nailed a sign to the door: <em>"Property of the Parks Board. Keep out."</em></p><p class="item-meta" style="margin-top:8px;">The bones look good, though.</p><div class="dialog-actions"><button class="btn-wood btn-sm" data-act="close">Leave it</button></div>`);
      return;
    }
    G().enterBuilding("cabin");
  }
  const toolName = (id) => ((ACM.TOOLS || []).find((x) => x.id === id) || { name: id }).name;
  const lumberName = (id) => ((ACM.LUMBER || []).find((x) => x.id === id) || { name: id }).name;
  const logTotal = (s) => Object.values(s.logs || {}).reduce((a, n) => a + (n || 0), 0);
  function checks(s, r) {
    const out = [];
    if (r.cash) out.push([`$${r.cash} for supplies (you have $${Math.floor(s.cash || 0)})`, (s.cash || 0) >= r.cash]);
    if (r.lumber) { const h = (s.lumberStock || {})[r.lumber[0]] || 0; out.push([`${r.lumber[1]} ${lumberName(r.lumber[0])} (you have ${h})`, h >= r.lumber[1]]); }
    if (r.logs) out.push([`${r.logs} logs from trees you've felled, any kind (you have ${logTotal(s)})`, logTotal(s) >= r.logs]);
    if (r.tool) out.push([`Tool: ${toolName(r.tool)}`, (s.ownedTools || []).includes(r.tool)]);
    if (r.energy) out.push([`${r.energy}⚡ energy, about ${Math.round(r.minutes / 60 * 10) / 10} hours of work (you have ${Math.floor(s.energy || 0)})`, (s.energy || 0) >= r.energy]);
    if (r.quiz) out.push(["Answer the plans' trade question", !!st(s).quiz[r.id]]);
    return out;
  }
  const renoStatus = (s, r) => renoDone(s, r.id) ? "done" : renoAvail(s, r) ? "open" : "locked";
  function openPlans(focus) {
    const s = S(), t = st(s), n = renoCount(s);
    const ho = G().handOverButtons ? G().handOverButtons("cabin") : "";
    const cards = RENOS.map((r) => {
      const stt = renoStatus(s, r);
      const needTxt = stt === "locked" ? `Needs first: ${r.needs.filter((q) => !renoDone(s, q)).map((q) => esc(RENOS.find((x) => x.id === q).name)).join(", ")}` : "";
      return `<div class="item-card ${stt === "done" ? "owned" : ""}" style="${stt === "locked" ? "opacity:.6;" : ""}"><div class="item-title">${r.icon} ${esc(r.name)}</div>
        <p class="item-meta">${esc(r.desc)}</p>
        ${stt === "done" ? `<span class="tag">Done ✓ (day ${t.reno[r.id]})</span>` : stt === "locked" ? `<p class="item-meta">🔒 ${needTxt}</p>` : `<div class="dialog-actions"><button class="btn-brass btn-sm" data-act="tr-reno" data-id="${r.id}">${r.kind === "job" ? "See the piece" : r.kind === "shop" ? "Open the catalogue" : "Open the plans"}</button></div>`}</div>`;
    }).join("");
    G().openModal("Cabin Renovation Plans", `<div class="tut-box">📐 <strong>${n} of ${RENOS.length} renovations done.</strong> Pinned to the table: MacLeod's notes on the old place, and your own sketches for making it a home.</div>
      ${ho ? `<div class="dialog-actions" style="flex-wrap:wrap;">${ho}</div>` : ""}
      <div class="card-grid">${cards}</div>`);
    if (focus) openReno(focus);
  }
  function openReno(id, note) {
    const s = S(), r = RENOS.find((x) => x.id === id), t = st(s);
    if (!r) return;
    if (r.kind === "shop") { openCatalogue(); return; }
    let body = `<p>${esc(r.desc)}</p>`;
    if (r.kind === "job") {
      const pj = G().projectById(r.job), acc = (s.accepted || []).includes(r.job), prod = (s.products || []).find((p) => p.pid === r.job);
      body += `<div class="item-card" style="margin-top:8px;"><div class="item-title">Build it at your workshop</div>
        <p class="item-meta">${esc(pj ? pj.title : r.name)} · Tier ${pj ? pj.tier : "?"} · ${pj ? esc((pj.workflow || []).map(toolName).join(", ")) : ""}</p>
        <p class="item-meta">Like any commission: take it on, mill and cut it at the workshop, then bring it here and hand it over. Your own cabin pays nothing but pride.</p></div>
        <div class="dialog-actions" style="flex-wrap:wrap;">${prod ? G().handOverButtons("cabin") : acc ? `<span class="tag" style="background:#bbf7d0;">On your bench: build it at the workshop</span>` : `<button class="btn-green btn-sm" id="tr-accept">Start it at the workshop</button>`}
        ${ACM.Sheet ? ACM.Sheet.button(r.job, "Project sheet") : ""}<button class="btn-wood btn-sm" data-act="tr-plans">← All plans</button></div>`;
    } else {
      const cl = checks(s, r), ready = cl.every((c) => c[1]);
      body += `<ul class="trail-needs">${cl.map((c) => `<li class="${c[1] ? "ok" : ""}">${c[1] ? "✔" : "✘"} ${esc(c[0])}</li>`).join("")}</ul>`;
      if (r.quiz && !t.quiz[r.id]) body += `<div class="item-card" style="margin-top:8px;"><div class="item-title">📏 Trade question</div><p>${esc(r.quiz.q)}</p>
        <div class="dialog-actions" style="flex-direction:column;align-items:stretch;gap:6px;">${quizOrder(r).map((i) => `<button class="btn-wood btn-sm" data-act="tr-quiz" data-id="${r.id}" data-i="${i}">${esc(r.quiz.options[i])}</button>`).join("")}</div></div>`;
      if (note) body += note;
      body += `<div class="dialog-actions"><button class="btn-green" data-act="tr-build" data-id="${r.id}" ${ready ? "data-space" : "disabled"}>Build it</button><button class="btn-wood btn-sm" data-act="tr-plans">← All plans</button></div>`;
    }
    G().openModal(`${r.icon} ${r.name}`, body);
    const b = document.getElementById("tr-accept");
    if (b) b.onclick = () => {
      if (G()._t.acceptJob(r.job)) { G().toast(`Started: ${G().projectById(r.job).title}. Build it at the workshop, then bring it to the cabin.`, "good"); if (G().updateObjectiveNow) G().updateObjectiveNow(); openReno(r.id); }
    };
  }
  const quizOrder = (r) => { const d = (S().dayCount || 1) + r.id.length; return r.quiz.options.map((_, i) => i).sort((a, b) => hash(a, d, 871) - hash(b, d, 871)); };
  function answer(id, i) {
    const s = S(), r = RENOS.find((x) => x.id === id);
    if (!r || !r.quiz) return;
    G().logEvent("trail_quiz", { id, ok: i === r.quiz.a });
    if (i === r.quiz.a) { st(s).quiz[id] = true; if (ACM.Audio) ACM.Audio.sfx("good"); openReno(id, `<p class="tag" style="background:#bbf7d0;margin-top:8px;">✔ Right. ${esc(r.quiz.why)}</p>`); }
    else { G().spendTime(10, 0); if (ACM.Audio) ACM.Audio.sfx("bad"); openReno(id, `<p class="tag" style="background:#fecaca;margin-top:8px;">✘ Not quite. Think it through and try again.</p>`); }
  }
  function build(id) {
    const s = S(), r = RENOS.find((x) => x.id === id);
    if (!r || !renoAvail(s, r) || r.kind !== "build" || !checks(s, r).every((c) => c[1])) return;
    G().spendTime(r.minutes, r.energy);
    if (r.cash) s.cash -= r.cash;
    if (r.lumber) s.lumberStock[r.lumber[0]] -= r.lumber[1];
    if (r.logs) { let need = r.logs; Object.keys(s.logs).sort((a, b) => s.logs[b] - s.logs[a]).forEach((k) => { const take = Math.min(need, s.logs[k]); s.logs[k] -= take; need -= take; }); }
    finishReno(r);
  }
  function finishReno(r) {
    const s = S(), t = st(s);
    t.reno[r.id] = s.dayCount;
    G().logEvent("trail_reno", { id: r.id });
    s.stars = Math.min(5, s.stars + (G().repGain ? G().repGain(0.04) : 0.03));
    G().updateHUD();
    if (ACM.Audio) ACM.Audio.sfx("good");
    if (ACM.World && ACM.World.refreshArea) ACM.World.refreshArea();
    if (renoCount(s) >= RENOS.length) { setTimeout(finale, 200); }
    else G().openModal(`${r.icon} ${r.name}: done!`, `<p>${esc(r.done)}</p><p class="item-meta" style="margin-top:8px;">${renoCount(s)} of ${RENOS.length} renovations done.</p><div class="dialog-actions"><button class="btn-brass btn-sm" data-act="tr-plans" data-space>Back to the plans</button><button class="btn-wood btn-sm" data-act="close">Close</button></div>`);
    if (G().updateObjectiveNow) G().updateObjectiveNow();
    if (ACM.CloudSync) ACM.CloudSync.saveToCloud(s);
  }
  // a cabin piece handed over (main.js calls this)
  function onDelivered(job) {
    const r = renoForJob(job.id), s = S();
    if (!r || renoDone(s, r.id)) return;
    finishReno(r);
  }
  function openCatalogue(msg) {
    const s = S(), t = st(s), r = RENOS.find((x) => x.id === "cozy"), n = accCount(s);
    const rows = ACCESSORIES.map((a) => `<tr><td><strong>${esc(a.name)}</strong><br><span class="item-meta">${esc(a.desc)} From ${esc(npcName(a.from))}.</span></td><td>${t.acc[a.id] ? `<span class="tag">In the cabin ✓</span>` : `<button class="btn-brass btn-sm" data-act="tr-buy" data-id="${a.id}" ${(s.cash || 0) >= a.cost ? "" : "disabled"}>$${a.cost}</button>`}</td></tr>`).join("");
    G().openModal("The Neighbours' Catalogue", `<div class="tut-box">🧺 Everybody in Blomidon wants to help furnish the cabin. Order what you like; it comes up the trail the same day. <strong>${n} of ${ACCESSORIES.length}</strong> in the cabin${renoDone(s, "cozy") ? "" : ` (${r.count} make it cozy)`}.</div>
      ${msg ? `<p class="tag" style="background:#bbf7d0;margin:6px 0;">${esc(msg)}</p>` : ""}
      <table class="shop-table"><tbody>${rows}</tbody></table>
      <div class="dialog-actions"><button class="btn-wood btn-sm" data-act="tr-plans">← All plans</button></div>`);
  }
  function buy(id) {
    const s = S(), t = st(s), a = ACCESSORIES.find((x) => x.id === id);
    if (!a || t.acc[id] || (s.cash || 0) < a.cost) return;
    s.cash -= a.cost; t.acc[id] = s.dayCount;
    G().addFriend(a.from, 15);
    G().logEvent("trail_acc", { id });
    G().updateHUD();
    if (ACM.Audio) ACM.Audio.sfx("coin");
    if (ACM.World && ACM.World.refreshArea) ACM.World.refreshArea();
    const cozy = RENOS.find((x) => x.id === "cozy");
    if (!renoDone(s, "cozy") && renoAvail(s, cozy) && accCount(s) >= cozy.count) { finishReno(cozy); return; }
    openCatalogue(`${a.name}: delivered. ${npcName(a.from)} says hello.`);
  }
  function finale() {
    const s = S(), t = st(s);
    t.st = "done"; t.doneDay = s.dayCount;
    G().logEvent("trail", { ev: "done" });
    ["macleod", "gable", "doucet", "clara", "mateo", "seymour", "routledge", "alverez"].forEach((id) => G().addFriend(id, 30));
    s.legacyTitle = "Keeper of the Split";
    if (ACM.Achievements) ACM.Achievements.check();
    show("A Housewarming on the Split", [
      "That evening, lanterns come bobbing up the trail. Then more. Then the whole village.",
      "Mrs. Gable brings a pie, and leaves it on the porch out of habit. Clara brings chowder for forty. Mateo brings apples, lots of apples. Routledge says nothing at all and sits in one of his rockers, very pleased with it.",
      "Dr. Alverez has brought her students' thank-you cards from the spring field trip. Captain Doucet makes a speech that goes on a bit. Seymour fixes a squeaky hinge nobody else could hear.",
      "MacLeod stands on the porch and raises a mug. \"To the trail, and to the one who opened it.\"",
      "Late, when everyone has gone home, you find a note on the table in your grandmother's neat handwriting.",
      "\"A workshop, a house, a kitchen, a trail, and now a little cabin in the woods. You've been busy, dear. He would be so proud. So am I. Wood remembers. So do I. N.\"",
      "(The fire settles in the stove. Out past the trees, the tide turns at Cape Split.)"
    ], `<p class="tag" style="background:#bbf7d0;margin-top:8px;">🥾 The Cape Split Trail Revitalization is complete! Your title: Keeper of the Split. The dedication plaque at the lookoff now bears your name.</p><div class="dialog-actions"><button class="btn-brass btn-sm" data-act="close" data-space>Home sweet home</button></div>`);
    if (G().updateObjectiveNow) G().updateObjectiveNow();
    if (ACM.CloudSync) ACM.CloudSync.saveToCloud(s);
  }

  /* cabin interior, changing with the renovations and the catalogue: a log-walled hunting lodge, with the old
     ranger's bunk to sleep on from the first night, then the heritage bed */
  function cabinRoom(s) {
    s = s || S();
    const R = (id) => renoDone(s, id), A = (id) => !!st(s).acc[id];
    const objs = [];
    if (A("rug") || R("cozy")) objs.push({ t: "braided_rug", x: 3, y: 5, w: 6, h: 3 });
    // on the walls
    objs.push({ t: "antlers", x: 4, y: 0, w: 2, h: 2, wall: true });
    objs.push({ t: "paddles", x: 1, y: 0, w: 2, h: 2, wall: true });
    if (A("painting")) objs.push({ t: "picture", art: "painting", x: 6, y: 0, w: 1, h: 2, wall: true });
    if (A("chart")) objs.push({ t: "picture", art: "chart", x: 13, y: 0, w: 1, h: 2, wall: true });
    if (A("snowshoes")) objs.push({ t: "snowshoes", x: 0, y: 0, w: 1, h: 2, wall: true });
    // furniture
    if (R("bed")) { objs.push({ t: "lodge_bed", x: 1, y: 2, w: 2, h: 2, solid: true, quilt: A("quilt") }); objs.push({ t: "nightstand", x: 3, y: 2, w: 1, h: 1, solid: true }); }
    else objs.push({ t: "log_bunk", x: 1, y: 2, w: 2, h: 2, solid: true });
    if (R("kitchen")) { objs.push({ t: "lodge_kitchen", x: 7, y: 2, w: 3, h: 1, solid: true }); objs.push({ t: "butcher", x: 10, y: 2, w: 1, h: 1, solid: true }); }
    else objs.push({ t: "crate", x: 8, y: 2, w: 1, h: 1, solid: true }, { t: "barrel", x: 9, y: 2, w: 1, h: 1, solid: true });
    if (R("stove")) objs.push({ t: "hearth", x: 11, y: 2, w: 2, h: 1, solid: true });
    else objs.push({ t: "crate", x: 12, y: 3, w: 1, h: 1, solid: true });
    objs.push({ t: "lodge_table", x: 5, y: 5, w: 2, h: 1, solid: true });
    objs.push({ t: "camp_chest", x: 1, y: 6, w: 1, h: 1, solid: true, blanket: A("blanket") });
    if (A("books")) objs.push({ t: "bookcase", x: 11, y: 5, w: 2, h: 1, solid: true });
    if (A("kettle")) objs.push({ t: "shelf", x: 12, y: 7, w: 1, h: 1, items: "jars", solid: true });
    if (A("lanterns")) objs.push({ t: "lantern", x: 4, y: 3, w: 1, h: 1, solid: true }, { t: "lantern", x: 10, y: 6, w: 1, h: 1, solid: true });
    if (A("ferns")) objs.push({ t: "plant", x: 1, y: 8, w: 1, h: 1, solid: true }, { t: "plant", x: 12, y: 8, w: 1, h: 1, solid: true });
    if (A("spyglass")) objs.push({ t: "map_table", x: 8, y: 6, w: 2, h: 1, solid: true });
    if (!R("sills")) objs.push({ t: "logs", x: 9, y: 7, w: 2, h: 1, solid: true });
    const stations = [{ id: "cabin_plans", label: "Plans table", prompt: "The table: your renovation plans for the cabin", sx: 6, sy: 6, hit: { x: 5, y: 5, w: 2, h: 1 } }];
    if (R("bed")) stations.push({ id: "cabin_bed", label: "Bed", prompt: "Your heritage bed: sleep until morning, free", sx: 2, sy: 4, hit: { x: 1, y: 2, w: 2, h: 2 } });
    else stations.push({ id: "cabin_bunk", label: "Bunk", prompt: "The old ranger's bunk: sleep until morning, free", sx: 2, sy: 4, hit: { x: 1, y: 2, w: 2, h: 2 } });
    if (R("kitchen")) stations.push({ id: "cabin_kitchen", label: "Kitchen", prompt: "Your cabin kitchen: cook a hot meal from your pack", sx: 8, sy: 3, hit: { x: 7, y: 2, w: 4, h: 1 } });
    if (R("stove")) stations.push({ id: "cabin_stove", label: "Wood stove", prompt: "The wood stove: warm up by the fire (once a day)", sx: 12, sy: 3, hit: { x: 11, y: 2, w: 2, h: 1 } });
    const base = ACM.INTERIORS.cabin;
    return Object.assign({}, base, { wall: R("logs") ? "#a8743e" : "#6e6252", chink: R("logs") ? "#e8dcc0" : "#7a7062", floor: R("sills") ? "wideplank" : "dirt", objs, stations: stations.filter((q) => !q.hidden), bgKey: "cabin2" + cabinSig(s) + ACCESSORIES.map((q) => (st(s).acc[q.id] ? 1 : 0)).join("") });
  }
  if (ACM.INTERIORS) {
    ACM.INTERIORS.cabin = { name: "Your Cabin on the Split", w: 14, h: 10, exit: 7, floor: "wideplank", wall: "#a8743e", wallStyle: "log", chink: "#e8dcc0", wallTrim: "#8a6a44", open: [0, 1440], owner: null, windows: [3, 10], objs: [], npc: null, stations: [], variant: (s) => cabinRoom(s) };
  }

  /* ================================================================== small things to do */
  function bench() {
    const s = S(), t = st(s);
    if (t.bench === s.dayCount) { G().openModal("A Bench Under the Spruces", `<p>You sit a minute and listen to the woods. A red squirrel scolds you from a branch.</p><p class="item-meta" style="margin-top:8px;">You've rested here today.</p><div class="dialog-actions"><button class="btn-wood btn-sm" data-act="close">Get going</button></div>`); return; }
    t.bench = s.dayCount;
    G().spendTime(15, 0);
    s.energy = Math.min(s.maxEnergy, s.energy + 12);
    G().updateHUD();
    G().openModal("A Bench Under the Spruces", `<p>You sit and catch your breath. Through the trees you can hear the tide, still a long way off. A chickadee lands on the far end of the bench, decides you're harmless, and stays.</p><p style="margin-top:8px;color:#15803d;font-weight:bold;">+12 energy.</p><div class="dialog-actions"><button class="btn-wood btn-sm" data-act="close" data-space>Walk on</button></div>`);
  }
  function stove() {
    const s = S(), t = st(s);
    if (t.stove === s.dayCount) { G().openModal("The Wood Stove", `<p>The fire's banked and ticking. You've warmed up here today.</p><div class="dialog-actions"><button class="btn-wood btn-sm" data-act="close">Close</button></div>`); return; }
    t.stove = s.dayCount;
    G().spendTime(20, 0);
    s.energy = Math.min(s.maxEnergy, s.energy + 25);
    G().updateHUD();
    if (ACM.Audio) ACM.Audio.sfx("heart");
    G().openModal("The Wood Stove", `<p>You feed the stove a split of your own maple and sit close with your boots off. ${st(s).acc.kettle ? "The kettle starts to sing." : ""}</p><p style="margin-top:8px;color:#15803d;font-weight:bold;">+25 energy.</p><div class="dialog-actions"><button class="btn-wood btn-sm" data-act="close" data-space>Lovely</button></div>`);
  }
  function view() {
    const s = S();
    G().closeModal();
    const CS = ACM.CapeSplit;
    if (!CS || !CS.vista) return;
    const ov = document.createElement("div");
    ov.id = "lookoff-view";
    ov.style.cssText = "position:fixed;inset:0;z-index:9999;background:#000;display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity 0.8s;cursor:pointer;";
    const stage = document.createElement("div");
    stage.style.cssText = "position:relative;width:min(100vw,177.78vh);";
    const cv = mk(CS.W, CS.H);
    cv.style.cssText = "width:100%;display:block;image-rendering:pixelated;image-rendering:crisp-edges;";
    stage.appendChild(cv);
    const cap = document.createElement("div");
    cap.style.cssText = "position:absolute;left:0;right:0;bottom:4%;text-align:center;color:#fff6dc;font:italic clamp(15px,2.2vw,26px) Georgia,serif;text-shadow:0 2px 6px rgba(0,0,0,.85);padding:.4em 1em;background:rgba(12,8,26,.4);opacity:0;transition:opacity 1.2s;";
    const LINES = ["Cape Split. The red cliffs, the stacks, the whole Minas Basin.", "Twice a day the Fundy tide pours past these rocks.", "Your grandparents stood right here, every Sunday."];
    cap.textContent = LINES[(s.dayCount || 0) % LINES.length];
    stage.appendChild(cap);
    const hint = document.createElement("div");
    hint.textContent = "Click or press Esc to step back";
    hint.style.cssText = "position:absolute;right:14px;bottom:10px;color:rgba(255,255,255,.45);font:12px 'Trebuchet MS',sans-serif;";
    ov.appendChild(stage); ov.appendChild(hint);
    document.body.appendChild(ov);
    requestAnimationFrame(() => { ov.style.opacity = "1"; setTimeout(() => (cap.style.opacity = "1"), 900); });
    const c = cv.getContext("2d"), t0 = performance.now();
    let raf = 0, done = false;
    const frame = (now) => { CS.vista(c, (now - t0) / 1000 + 20, todOf(s)); raf = requestAnimationFrame(frame); };
    raf = requestAnimationFrame(frame);
    const close = () => { if (done) return; done = true; document.removeEventListener("keydown", onKey, true); ov.style.opacity = "0"; setTimeout(() => { cancelAnimationFrame(raf); ov.remove(); }, 850); };
    const onKey = (e) => { if (["Escape", " ", "Enter", "e", "E"].includes(e.key)) { e.preventDefault(); e.stopPropagation(); close(); } };
    document.addEventListener("keydown", onKey, true);
    ov.addEventListener("click", close);
    if (!st(s).viewed) { st(s).viewed = s.dayCount; G().logEvent("trail", { ev: "view" }); }
    if (ACM.Audio && ACM.Audio.sfx) ACM.Audio.sfx("heart");
  }
  function plaque() {
    const s = S(), t = st(s), name = esc(s.shopName || "a friend of the trail");
    const done = t.st === "done";
    G().openModal("The Dedication Plaque", `<div style="background:linear-gradient(#d8a640,#a8762a);border:3px solid #5a3a12;border-radius:6px;padding:14px;text-align:center;color:#3a2408;font-family:Georgia,serif;">
      <strong style="font-size:1.1em;letter-spacing:.05em;">CAPE SPLIT TRAIL</strong><br>
      Restored for everyone, forever,<br>through the generosity of<br><strong style="font-size:1.15em;">${name}</strong><br>
      ${done ? "<em>who also made the old ranger's cabin a home.</em><br>" : ""}
      <span style="font-size:.85em;">Blomidon Parks Board · Year ${Math.ceil((s.dayCount || 1) / 112)}</span></div>
      <p class="item-meta" style="margin-top:8px;">${done ? "Underneath, someone has scratched a tiny alder leaf into the bronze." : "The bronze is still bright and new."}</p>
      <div class="dialog-actions"><button class="btn-wood btn-sm" data-act="close" data-space>Close</button></div>`);
  }

  /* ================================================================== fast travel */
  const PLACES = [
    { id: "workshop", name: "Blomidon Workshop", desc: "Your grandparents' workshop, by the ring at its door.", dest: { x: 18, y: 18, face: "down" }, ring: "ring_workshop" },
    { id: "home", name: "Your Homestead", desc: "The ring in your front yard.", dest: { x: 61, y: 51, face: "down" }, ring: "ring_home" },
    { id: "cabin", name: "Your Cabin on the Split", desc: "Halfway along the Cape Split trail.", dest: { area: "trail", entry: "ring" }, ring: "ring_cabin" }
  ];
  function openTravel(from) {
    const s = S();
    if (!fastTravel(s)) return;
    const here = PLACES.find((p) => p.ring === from);
    G().openModal("✨ Nell's Stone", `<p>The stone in your pocket grows warm, and the ring at your feet brightens. Where to?</p>
      <div class="dialog-actions" style="flex-direction:column;align-items:stretch;gap:6px;margin-top:8px;">${PLACES.filter((p) => p !== here).map((p) => `<button class="btn-brass" data-act="tr-go" data-id="${p.id}">${esc(p.name)} <span class="item-meta" style="color:inherit;opacity:.8;">· ${esc(p.desc)}</span></button>`).join("")}</div>
      <p class="item-meta" style="margin-top:8px;">Traveling takes a few minutes and no energy.</p>
      <div class="dialog-actions"><button class="btn-wood btn-sm" data-act="close">Stay here</button></div>`);
  }
  function travel(id) {
    const p = PLACES.find((q) => q.id === id), s = S();
    if (!p || !fastTravel(s)) return;
    G().closeModal();
    G().spendTime(10, 0);
    G().logEvent("fast_travel", { to: id });
    if (ACM.Audio) ACM.Audio.sfx("heart");
    ACM.World.travelTo(p.dest);
    if (ACM.World.clearKeys) ACM.World.clearKeys();
    G().toast(`✨ You arrive at ${p.name}.`, "good");
  }

  /* ================================================================== dispatch from main.js */
  const IDS = ["cabin_door", "trail_bench", "ring_cabin", "ring_workshop", "ring_home", "lookoff_view", "lookoff_plaque", "cabin_plans", "cabin_bed", "cabin_bunk", "cabin_kitchen", "cabin_stove", "cabin_catalogue"];
  function handles(id) {
    if (id === "npc:macleod") return !!(ACM.World && ACM.World.inArea && ACM.World.inArea() === "lookoff" && st().st === "open");
    return IDS.includes(id);
  }
  function interact(id) {
    if (id === "npc:macleod") return lookoffTalk();
    if (id === "cabin_door") cabinDoor();
    else if (id === "trail_bench") bench();
    else if (id.indexOf("ring_") === 0) openTravel(id);
    else if (id === "lookoff_view") view();
    else if (id === "lookoff_plaque") plaque();
    else if (id === "cabin_plans") openPlans();
    else if (id === "cabin_catalogue") openCatalogue();
    else if (id === "cabin_stove") stove();
    else if (id === "cabin_kitchen") { if (G()._t.openHomeKitchen) G()._t.openHomeKitchen(); }
    else if (id === "cabin_bed" || id === "cabin_bunk") sleepHere(id === "cabin_bed");
    return true;
  }
  /* sleep at the cabin: the old ranger's bunk from the first night, the heritage bed once it's built */
  function sleepHere(bed) {
    const s = S(), hh = Math.floor((s.timeMin || 0) / 60), mm = String(Math.floor((s.timeMin || 0) % 60)).padStart(2, "0");
    const when = `It's ${((hh + 11) % 12) + 1}:${mm} ${hh < 12 ? "AM" : "PM"}.`;
    const what = bed ? `The king-size bed you built, under ${st(s).acc.quilt ? "Mrs. Gable's log-cabin quilt" : "a red-and-black wool blanket"}.`
      : `The old ranger's bunk: a pole frame, a thin mattress and a scratchy army blanket. ${renoDone(s, "roof") ? "At least the roof doesn't leak any more." : "You can see a star or two through the roof."}`;
    G().openModal(bed ? "Your Heritage Bed" : "The Ranger's Bunk", `<p>${when} ${what} Sleep here tonight?</p><p class="item-meta">You'll wake at 6:00 AM with full energy, right here on the Split. No charge.</p>
      <div class="dialog-actions"><button class="btn-brass" id="tr-sleep" data-space>Sleep</button><button class="btn-wood btn-sm" data-act="close">Not yet</button></div>`);
    document.getElementById("tr-sleep").onclick = () => G().sleepWithFade(null, { free: true });
  }
  function wire() {
    const body = document.getElementById("modal-body");
    if (!body || body.dataset.trWired) return;
    body.dataset.trWired = "1";
    body.addEventListener("click", (e) => {
      const el = e.target.closest("[data-act]");
      if (!el || el.disabled) return;
      const a = el.dataset.act;
      if (a === "tr-plan") openPlan();
      else if (a === "tr-sponsor") openSponsor();
      else if (a === "tr-plans") openPlans();
      else if (a === "tr-reno") openReno(el.dataset.id);
      else if (a === "tr-quiz") answer(el.dataset.id, Number(el.dataset.i));
      else if (a === "tr-build") build(el.dataset.id);
      else if (a === "tr-buy") buy(el.dataset.id);
      else if (a === "tr-go") travel(el.dataset.id);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire); else wire();
  setInterval(() => { try { check(); const s = S(); if (s && isOpen(s) && ACM.Map.trailSign) ACM.Map.trailSign.text = "Cape Split Trail: Open"; } catch (e) { console.error(e); } }, 2000);

  /** badge progress: the trail opened, plus each renovation */
  const progress = (s) => [(isOpen(s) ? 1 : 0) + renoCount(s), RENOS.length + 1];

  return {
    RENOS, ACCESSORIES, NEED, DONATION, st, isOpen, fastTravel, area, worldReturn, exitToward, stepSound, waterDist,
    drawUnder, entities, drawOver, lights, panes, drawWorldGround, drawBarrier,
    objective, cabinGoal, card, morning, check, handles, interact, onDelivered, openFund, openSponsor, openPlans, cabinRoom, progress,
    _t: { sponsor, lookoffTalk, finishReno, finale, build, answer, buy, travel, ground, cabinSprite, pathX, CAB }
  };
})();
