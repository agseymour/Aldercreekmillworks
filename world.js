window.ACM = window.ACM || {};

/**
 * ACM.World — the playable engine: tile collision, click-to-walk pathfinding (A*),
 * plant-anywhere trees, y-sorted rendering and ambient life.
 */
ACM.World = (function () {
  const M = ACM.Map;
  const AW = ACM.ArtWorld;
  const AB = ACM.ArtBuildings;
  const T = M.T, W = M.W, H = M.H;
  const WORLD_W = W * T, WORLD_H = H * T;
  /* The view is always 500 px tall; its width follows the screen (840 px at the classic 1.68:1, wider on wide
     screens, see layout-fit.js), so a wide monitor shows more of the world left and right at the same zoom. */
  let VIEW_W = 840;
  const VIEW_H = 500;
  const WZ = 1.5;                         // outdoor zoom: tighter on the player
  let VW = VIEW_W / WZ;
  const VH = VIEW_H / WZ;
  let gameCanvas = null;
  /* Render scale (RS): the canvas's real pixels per view pixel. All game code draws in the 500-tall view space;
     render() starts each frame with a scale(RS) transform, so on a big, high-DPI or zoomed-in screen the canvas
     holds as many pixels as the screen shows (crisp text, edges and light) instead of being stretched. layout-fit.js
     picks RS from the canvas's on-screen size and lowers it if the frame rate drops. */
  let RS = 1;
  function sizeCanvas() {
    if (!gameCanvas) return;
    const cw = Math.round(VIEW_W * RS), ch = Math.round(VIEW_H * RS);
    if (gameCanvas.width !== cw) gameCanvas.width = cw;      // (setting a size clears the canvas, so only on change)
    if (gameCanvas.height !== ch) gameCanvas.height = ch;
    gameCanvas.rs = RS;                                       // read by art code that resets the transform
  }
  function setViewWidth(w) {
    w = Math.max(840, Math.min(1400, Math.round(w / 2) * 2));
    if (w === VIEW_W && (!gameCanvas || gameCanvas.width === Math.round(w * RS))) return;
    VIEW_W = w; VW = VIEW_W / WZ;
    sizeCanvas();
  }
  function setRenderScale(s) {
    s = Math.max(1, Math.min(4, Math.round((Number(s) || 1) * 8) / 8));
    if (s === RS) return;
    RS = s;
    sizeCanvas();
  }
  const HALF_W = 8, BOX_UP = 4, BOX_DOWN = 3;
  const REACH = 76;       // how far (px) the player can plant / chop
  const STATION_RANGE = 58;

  const MACHINE_TOOLS = M.machines.map((m) => m.tool);
  const NPC_DEFS = ACM.NPCS || [];
  const NPC_RANGE = 46;
  const TIME_PER_TICK = 1 / 45;          // one in-game minute every 0.75 real seconds (a day is ~13 real minutes)
  const LAMPS = M.props.filter((p) => p.kind === "lamp");

  const player = {
    x: M.spawn.x,
    y: M.spawn.y,
    speed: 3.2,
    facing: "down",
    frame: 0,
    stepTimer: 0,
    path: [],
    dest: null,
    pendingStationId: null,
    pendingTile: null,
    stuck: 0
  };

  const camera = { x: 0, y: 0 };
  // bound keys (see settings.js); keys[] holds e.key lower-cased
  const KB = (id) => (ACM.Settings ? ACM.Settings.key(id) : ({ up: "w", down: "s", left: "a", right: "d", sprint: "shift", interact: "e", cycle: "q" })[id]);
  const GFX = () => (ACM.Settings ? ACM.Settings.gfx() : "full");
  const keys = {};
  const dpad = { up: false, down: false, left: false, right: false };
  const hover = { tx: -1, ty: -1, active: false };
  let handlers = {};
  let activeStation = null;     // nearest thing you can interact with (station or villager)
  let midnightFired = false;
  let waterDist = 99;
  let lastWaterScan = -999;
  let tick = 0;
  let scene = null;             // set while the player is inside a building
  let fade = 0;
  let curState = { season: "Spring", trees: [], ownedTools: [], homeStage: 0 };

  /* ----------------------------------------------------------- dynamic blockers */
  const treeAt = new Map();      // planted + wild-grown trees, by tile index
  const dyn = new Uint8Array(W * H);
  let dynKey = "";
  let felled = {};               // natural trees that have been cut: { tileIndex: dayFelled }
  /* Money-mushroom clearings: once the tree over a cache is felled, every stump within 2 tiles of it is cleared away
     (not drawn, not in the way, not inspected), so the sparkling mushrooms stand alone and are easy to reach. */
  const SCEN_STUMP = new Set((M.scenery || []).filter((s) => s.kind === "stump").map((s) => s.ty * W + s.tx));
  let clearSet = new Set(), clearKey = "";
  const cacheUncovered = (state, q) => felled[q.i] != null || !!(state.treasure && state.treasure[q.id]);
  function updateClearings(state) {
    const open = (M.treasure || []).filter((q) => cacheUncovered(state, q));
    const key = open.map((q) => q.id).join(",");
    if (key === clearKey) return;
    clearKey = key;
    clearSet = new Set();
    open.forEach((q) => (q.zone || [q.i]).forEach((k) => clearSet.add(k)));
    // While its mushrooms are still waiting, the woods trees right around a cache fall away too: the 8 around it and
    // the two rows in front (tree sprites stand almost two tiles tall, so the trees south of it hide the spot
    // completely). Young trees that sprang up in the clearing go as well.
    const waiting = new Set();
    open.forEach((q) => {
      if (state.treasure && state.treasure[q.id]) return;
      (q.zone || [q.i]).forEach((k) => waiting.add(k));
      if (!state.felled) state.felled = {};
      for (let dy = -1; dy <= 2; dy++) for (let dx = -1; dx <= 1; dx++) {
        const k = (q.ty + dy) * W + (q.tx + dx);
        if (M.natureIndex.has(k) && state.felled[k] == null) state.felled[k] = state.dayCount || 1;
      }
    });
    felled = state.felled || felled;
    const before = (state.wild || []).length;
    if (before && waiting.size) state.wild = state.wild.filter((t) => !waiting.has(t.ty * W + t.tx));
    if ((state.wild || []).length !== before) refreshDynamic(state);
  }
  const clearedStump = (k) => clearSet.has(k);

  function refreshDynamic(state) {
    trailShut = !(ACM.Trail && ACM.Trail.isOpen(state));
    treeAt.clear();
    felled = state.felled || {};
    (state.trees || []).forEach((t) => {
      if (t && typeof t.tx === "number") treeAt.set(t.ty * W + t.tx, t);
    });
    (state.wild || []).forEach((t) => {
      if (t && typeof t.tx === "number") treeAt.set(t.ty * W + t.tx, t);
    });
    const wz = ACM.Workshop ? ACM.Workshop.zones(state) : { west: true, east: true };
    const key = (state.ownedTools || []).filter((t) => MACHINE_TOOLS.includes(t)).join(",") + "|" + (state.homeStage || 0) + "|" + wz.west + wz.east;
    if (key === dynKey) return;
    dynKey = key;
    if (M.layoutMachines) M.layoutMachines(wz);              // machines rearrange as the shop grows
    dyn.fill(0);
    M.lotTiles(wz).forEach((i) => { dyn[i] = 1; });          // walls and the empty lots of the workshop
    M.machines.forEach((m) => {
      if (!(state.ownedTools || []).includes(m.tool)) return;
      for (let y = m.y; y < m.y + m.h; y++) for (let x = m.x; x < m.x + m.w; x++) dyn[y * W + x] = 1;
    });
    if ((state.homeStage || 0) >= 3) {                       // a plot, foundation or open frame can be walked across; walls can't
      const h = M.home;
      for (let y = h.y; y < h.y + h.h; y++) for (let x = h.x; x < h.x + h.w; x++) dyn[y * W + x] = 1;
    }
  }

  function sceneBlocked(tx, ty) {
    const d = scene.def;
    if (tx < 0 || ty < 0 || tx >= d.w || ty >= d.h) return true;
    if (scene.area) return scene.grid[ty * d.w + tx] === 1;
    if (ty < 2 || tx === 0 || tx === d.w - 1) return true;
    if (ty === d.h - 1) return tx !== d.exit;
    return scene.grid[ty * d.w + tx] === 1;
  }

  function shopOpen(def, min) {
    if (!def.open) return true;
    if (def.needsStage != null && (curState.homeStage || 0) < def.needsStage) return false;
    return min >= def.open[0] && min < def.open[1];
  }

  function enterBuilding(id) {
    const base = ACM.INTERIORS && ACM.INTERIORS[id];
    if (!base) return false;
    const def = base.variant ? base.variant(curState) : base;          // e.g. the homestead furnishes itself stage by stage
    const grid = new Uint8Array(def.w * def.h);
    def.objs.forEach((o) => { if (o.solid) for (let y = o.y; y < o.y + o.h; y++) for (let x = o.x; x < o.x + o.w; x++) grid[y * def.w + x] = 1; });
    let npc = null;
    if (def.npc) {
      grid[def.npc.y * def.w + def.npc.x] = 1;
      npc = { def: NPC_DEFS.find((n) => n.id === def.npc.id), id: def.npc.id, tx: def.npc.x, ty: def.npc.y, px: def.npc.x * T + 16, py: def.npc.y * T + 24, face: "down", walking: false, hidden: false };
      if (!npc.def) npc = null;
    }
    const stations = def.stations.map((s) => ({ id: s.id, shortLabel: s.label, prompt: s.prompt, ix: s.sx, iy: s.sy, sx: s.sx * T + 16, sy: s.sy * T + 16, hit: s.hit, measure: !!s.measure }));
    stations.push({ id: "exit", shortLabel: "Leave", prompt: "Leave " + def.name, ix: def.exit, iy: def.h - 1, sx: def.exit * T + 16, sy: (def.h - 1) * T + 16, hit: { x: def.exit, y: def.h - 1, w: 1, h: 1 } });
    const parent = scene && scene.area ? scene : null;        // a building inside an area (the cabin on the trail)
    scene = { id, def, grid, npc, stations, parent, ret: { x: player.x, y: player.y }, ticks: 0, seed: Math.floor(Math.random() * 1e9) };
    cancelWalk();
    player.x = def.exit * T + 16;
    player.y = (def.h - 2) * T + 16;
    player.facing = "up";
    fade = 1;
    if (ACM.Audio) ACM.Audio.sfx("door");
    return true;
  }

  /* where the player stands, for the save file. Inside a building this is the spot just outside its door,
     since a reload always starts outdoors. */
  function getSavePos() {
    const ar = scene && scene.area ? scene : scene && scene.parent ? scene.parent : null;
    if (ar) {                                                   // out on the trail: come back to the same spot in the area
      const p = scene.area ? player : scene.ret;
      return { x: Math.round(p.x), y: Math.round(p.y), facing: scene.area ? player.facing : "down", area: ar.id };
    }
    const p = scene && scene.ret ? scene.ret : player;
    return { x: Math.round(p.x), y: Math.round(p.y), facing: scene ? "down" : player.facing };
  }
  /* put the player back where they were saved; falls back to the usual start spot if that place is no longer
     standable (a tree grew there, a machine was moved, the map changed) */
  function restorePos(state, pos) {
    if (!pos || typeof pos.x !== "number" || typeof pos.y !== "number") return false;
    if (scene) { scene = null; fade = 0; }
    if (state) { curState = state; refreshDynamic(state); }
    if (pos.area) {
      if (!enterArea(pos.area, "south")) return false;
      if (!canStand(pos.x, pos.y)) return true;                // the area's way in is a fine place to wake up
      player.x = pos.x; player.y = pos.y; player.facing = pos.facing || "up"; fade = 0;
      return true;
    }
    if (pos.x < 0 || pos.y < 0 || pos.x >= WORLD_W || pos.y >= WORLD_H || !canStand(pos.x, pos.y)) return false;
    player.x = pos.x; player.y = pos.y;
    if (pos.facing) player.facing = pos.facing;
    cancelWalk();
    return true;
  }

  function exitBuilding() {
    if (!scene) return;
    if (scene.area) { leaveArea(); return; }
    player.x = scene.ret.x; player.y = scene.ret.y; player.facing = "down";
    scene = scene.parent || null;
    cancelWalk();
    fade = 1;
    if (ACM.Audio) ACM.Audio.sfx("door");
  }

  /* ----------------------------------------------------------- areas
     An area is a whole outdoor map of its own (the Cape Split trail, the lookoff), loaded when you walk off the
     edge of the village map. It uses the scene machinery (its own walk grid, stations and an NPC), but scrolls
     with the player at the outdoor zoom and is painted by ACM.Trail. Exits are strips along its edges. */
  function enterArea(id, entry) {
    const TR = ACM.Trail;
    const def = TR && TR.area(id, curState);
    if (!def) return false;
    if (scene && !scene.area) scene = null;
    let npc = null;
    if (def.npc) {
      const nd = NPC_DEFS.find((n) => n.id === def.npc.id);
      if (nd) npc = { def: nd, id: def.npc.id, tx: def.npc.x, ty: def.npc.y, px: def.npc.x * T + 16, py: def.npc.y * T + 24, face: def.npc.face || "down", walking: false, hidden: false };
    }
    const grid = def.blocked.slice();
    if (npc) grid[npc.ty * def.w + npc.tx] = 1;
    const stations = def.stations.map((s) => ({ ...s, sx: s.ix * T, sy: s.iy * T }));
    scene = { id, area: true, def, grid, npc, stations, ticks: 0, seed: Math.floor(Math.random() * 1e9), zoom: WZ };
    const e = entry && def.entries[entry];
    if (e) { player.x = e.x * T + 16; player.y = e.y * T + 16; player.facing = e.face || "up"; }
    cancelWalk();
    fade = 1;
    return true;
  }
  /* rebuild the current area from ACM.Trail (after a renovation, or MacLeod heading home) without moving the player */
  function refreshArea() {
    if (!scene) return;
    const ar = scene.area ? scene : scene.parent;
    if (!ar) return;
    const x = player.x, y = player.y, f = player.facing, inner = scene.area ? null : scene;
    scene = ar;
    enterArea(ar.id, null);
    if (inner) { inner.parent = scene; scene = inner; }
    player.x = x; player.y = y; player.facing = f; fade = 0;
  }
  /* back to the village map, at the trail mouth (or the given spot) */
  function leaveArea(to) {
    const back = to || (ACM.Trail && ACM.Trail.worldReturn()) || { x: M.spawn.x / T, y: M.spawn.y / T, face: "down" };
    scene = null;
    player.x = back.x * T + 16; player.y = back.y * T + 16; player.facing = back.face || "down";
    cancelWalk();
    fade = 1;
    unstickIfNeeded();
  }
  /* out of every building and area, onto the village map (passing out at midnight, fast travel) */
  function leaveAll() {
    if (scene) { scene = null; fade = 1; }
    cancelWalk();
  }
  /* fast travel: a spot on the village map, or an area and its entry */
  function travelTo(dest) {
    if (dest.area) { if (scene && !scene.area) scene = scene.parent || null; return enterArea(dest.area, dest.entry); }
    leaveArea(dest);
    return true;
  }
  // an area can raise the camera (a number, or a function of where the player stands) to show something tall
  function camLiftOf(d) { const L = d.camLift; return typeof L === "function" ? L(player.x, player.y, VH) || 0 : L || 0; }
  function areaExits() {
    if (!scene || !scene.area || !scene.def.exits) return;
    const ptx = player.x / T, pty = player.y / T;
    const ex = scene.def.exits.find((q) => ptx >= q.x0 && ptx <= q.x1 + 1 && pty >= q.y0 && pty <= q.y1);
    if (!ex) return;
    clearKeys();
    if (ex.to === "world") leaveArea(ex.at);
    else enterArea(ex.to, ex.entry);
    if (ACM.Trail && ACM.Trail.onAreaChange) ACM.Trail.onAreaChange(scene && scene.area ? scene.id : null);
  }

  // a few snowmen around the village in winter (they block their tile, like any other prop)
  const SNOWMEN = [[30, 19, 0], [54, 18, 1], [57, 36, 2]];
  const SNOWMAN_KEYS = new Set(SNOWMEN.map(([x, y]) => y * W + x));
  // summer evenings: patio lights over the town square (spring and summer, from 5 PM, not in the rain)
  const PLAZA_FX = { x0: 58 * T + 2, x1: 69 * T - 2, y0: 24 * T + 10, y1: 33 * T - 2 };
  function festive(state) {
    const hr = (state.timeMin / 60) % 24;
    if (!(state.season === "Spring" || state.season === "Summer") || state.weather === "Rain") return 0;
    if (hr >= 17) return Math.min(1, (hr - 17) * 2 + 0.25);
    return hr < 1 ? 1 : 0;
  }
  let hypoBlock = -1;
  // the old Split trail is closed by a barricade across the path until its restoration is sponsored
  const TRAIL_BAR = new Set((M.trailBar || []).map(([x, y]) => y * W + x));
  let trailShut = true;
  // the size of whatever map the player is on (the village, or an area)
  const SW = () => (scene && scene.area ? scene.def.w : W), SH = () => (scene && scene.area ? scene.def.h : H);
  const inbS = (x, y) => x >= 0 && y >= 0 && x < SW() && y < SH();            // a tile pretended to be blocked while we test whether planting there would trap someone
  function blockedTile(tx, ty) {
    if (scene) return sceneBlocked(tx, ty);
    if (!M.inb(tx, ty)) return true;
    const k = ty * W + tx;
    if (k === hypoBlock) return true;
    if (trailShut && TRAIL_BAR.has(k)) return true;
    if (M.tiles[k] === M.TYPE.WATER && !(curState && curState.season === "Winter")) return true;   // in winter the river is frozen: walk across anywhere
    if (M.blocked[k] === 1 && !(felled[k] != null && M.natureIndex.has(k)) && !(SCEN_STUMP.has(k) && clearedStump(k))) return true;
    if (SNOWMAN_KEYS.has(k) && curState && curState.season === "Winter" && !treeAt.has(k)) return true;
    return dyn[k] === 1 || treeAt.has(k);
  }

  // what kind of tree (if any) stands on this tile?
  function treeInfoAt(tx, ty) {
    if (scene || !M.inb(tx, ty)) return null;
    const k = ty * W + tx;
    const t = treeAt.get(k);
    if (t) return { kind: t.wild ? "wild" : "planted", obj: t, type: t.wild ? t.type : (ACM.ArtWorld.SPECIES[t.saplingId] || "pine"), stage: t.stage == null ? 2 : t.stage };
    const n = M.natureIndex.get(k);
    if (n && felled[k] == null) return { kind: "natural", obj: n, type: n.type, stage: 2 };
    return null;
  }

  function canStand(x, y) {
    const x0 = Math.floor((x - HALF_W) / T), x1 = Math.floor((x + HALF_W) / T);
    const y0 = Math.floor((y - BOX_UP) / T), y1 = Math.floor((y + BOX_DOWN) / T);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (blockedTile(tx, ty)) return false;
    if (scene) return true;
    for (let i = 0; i < npcs.length; i++) {
      const n = npcs[i];
      if (!n.hidden && Math.hypot(x - n.px, (y - n.py) * 1.4) < 15) return false;
    }
    return true;
  }

  function tryMove(dx, dy) {
    let moved = false;
    if (dx && canStand(player.x + dx, player.y)) { player.x += dx; moved = true; }
    if (dy && canStand(player.x, player.y + dy)) { player.y += dy; moved = true; }
    return moved;
  }

  function nearestWalkable(tx, ty, maxR) {
    if (!blockedTile(tx, ty) && inbS(tx, ty)) return { tx, ty };
    for (let r = 1; r <= maxR; r++) {
      let best = null, bd = 1e9;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = tx + dx, y = ty + dy;
        if (!inbS(x, y) || blockedTile(x, y)) continue;
        const d = Math.hypot(x * T + 16 - player.x, y * T + 16 - player.y) * 0.01 + Math.hypot(dx, dy);
        if (d < bd) { bd = d; best = { tx: x, ty: y }; }
      }
      if (best) return best;
    }
    return null;
  }

  function unstickIfNeeded() {
    if (canStand(player.x, player.y)) return;
    const ptx = Math.floor(player.x / T), pty = Math.floor(player.y / T);
    for (let r = 1; r < 14; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const nx = (ptx + dx) * T + 16, ny = (pty + dy) * T + 16;
        if (canStand(nx, ny)) {
          player.x = nx;
          player.y = ny;
          player.path = [];
          return;
        }
      }
    }
  }

  /* ----------------------------------------------------------- trap check */
  // How much ground can the player walk to from where they stand (tile centres they can really stand on)?
  function reachable(limit) {
    const seen = new Set(), q = [];
    const sx = Math.floor(player.x / T), sy = Math.floor(player.y / T);
    q.push([sx, sy]); seen.add(sy * W + sx);
    while (q.length && seen.size < limit) {
      const [x, y] = q.pop();
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
        const nx = x + dx, ny = y + dy, k = ny * W + nx;
        if (!M.inb(nx, ny) || seen.has(k)) return;
        if (!canStand(nx * T + 16, ny * T + 16)) return;
        seen.add(k); q.push([nx, ny]);
      });
    }
    return seen;
  }
  /** Would blocking this tile leave the player walled into a small pocket, or cut off from the workshop? */
  function wouldTrap(tx, ty) {
    if (scene) return false;
    const spawnK = Math.floor(M.spawn.y / T) * W + Math.floor(M.spawn.x / T), LIM = 3000;
    const before = reachable(LIM);
    hypoBlock = ty * W + tx;
    let after;
    try { after = reachable(LIM); } finally { hypoBlock = -1; }
    if (after.size >= LIM) return false;                    // still plenty of room
    if (before.has(spawnK) && !after.has(spawnK)) return true;
    return before.size >= 150 && after.size < 150;          // squeezed into a small pocket
  }
  /** emergency exit: put the player back at the workshop */
  function rescue() {
    if (scene) exitBuilding();
    player.x = M.spawn.x; player.y = M.spawn.y; player.path = []; cancelWalk();
    unstickIfNeeded();
  }

  /* ----------------------------------------------------------- A* */
  function findPath(sx, sy, gx, gy) {
    if (!inbS(gx, gy) || blockedTile(gx, gy)) return null;
    if (sx === gx && sy === gy) return [];
    const W = SW(), N = W * SH();
    const g = new Float32Array(N).fill(1e9);
    const came = new Int32Array(N).fill(-1);
    const closed = new Uint8Array(N);
    const heap = [];
    const push = (f, i) => {
      heap.push([f, i]);
      let c = heap.length - 1;
      while (c > 0) {
        const p = (c - 1) >> 1;
        if (heap[p][0] <= heap[c][0]) break;
        [heap[p], heap[c]] = [heap[c], heap[p]];
        c = p;
      }
    };
    const pop = () => {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        let c = 0;
        for (;;) {
          const l = c * 2 + 1, r = l + 1;
          let m = c;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === c) break;
          [heap[m], heap[c]] = [heap[c], heap[m]];
          c = m;
        }
      }
      return top;
    };
    const h = (x, y) => {
      const dx = Math.abs(x - gx), dy = Math.abs(y - gy);
      return dx + dy + (Math.SQRT2 - 2) * Math.min(dx, dy);
    };
    const s = sy * W + sx;
    g[s] = 0;
    push(h(sx, sy), s);
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    while (heap.length) {
      const [, cur] = pop();
      if (closed[cur]) continue;
      closed[cur] = 1;
      const cx = cur % W, cy = (cur / W) | 0;
      if (cx === gx && cy === gy) {
        const out = [];
        let i = cur;
        while (i !== s) { out.push({ tx: i % W, ty: (i / W) | 0 }); i = came[i]; }
        return out.reverse();
      }
      for (const [dx, dy] of DIRS) {
        const nx = cx + dx, ny = cy + dy;
        if (!inbS(nx, ny) || blockedTile(nx, ny)) continue;
        if (dx && dy && (blockedTile(cx + dx, cy) || blockedTile(cx, cy + dy))) continue;
        const ni = ny * W + nx;
        if (closed[ni]) continue;
        const ng = g[cur] + (dx && dy ? Math.SQRT2 : 1);
        if (ng < g[ni]) {
          g[ni] = ng;
          came[ni] = cur;
          push(ng + h(nx, ny), ni);
        }
      }
    }
    return null;
  }

  function playerTile() {
    return { tx: Math.floor(player.x / T), ty: Math.floor(player.y / T) };
  }

  function walkTo(tx, ty, opts) {
    opts = opts || {};
    const goal = nearestWalkable(tx, ty, 6);
    if (!goal) return false;
    const pt = playerTile();
    const path = findPath(pt.tx, pt.ty, goal.tx, goal.ty);
    if (!path) return false;
    player.path = path;
    player.dest = { x: goal.tx * T + 16, y: goal.ty * T + 16 };
    player.pendingStationId = opts.stationId || null;
    player.pendingTile = opts.tile || null;
    player.stuck = 0;
    if (!path.length) arrive();
    return true;
  }

  function cancelWalk() {
    player.path = [];
    player.dest = null;
    player.pendingStationId = null;
    player.pendingTile = null;
  }

  function tileDistPx(tx, ty) {
    return Math.hypot(tx * T + 16 - player.x, ty * T + 16 - (player.y - 8));
  }

  function faceTile(tx, ty) {
    const dx = tx * T + 16 - player.x, dy = ty * T + 16 - (player.y - 8);
    if (Math.abs(dx) > Math.abs(dy)) player.facing = dx > 0 ? "right" : "left";
    else player.facing = dy > 0 ? "down" : "up";
  }

  /* Holding E (or Enter / Space) keeps swinging the axe at the tree in front of you, one chop per CHOP_MS
     (the same limit tapping has in main.js), so a 6-chop pine falls 4 s after the first swing.
     It only repeats chopping, never planting or other actions. */
  const CHOP_MS = 800;
  let nextHeldChop = 0;
  function holdToChop(state) {
    const held = keys[KB("interact")] || keys.enter || keys[" "];
    if (!held || scene || activeStation) return;
    const now = performance.now();
    if (now < nextHeldChop) return;
    const hk = (state.slots || [])[state.sel || 0];
    if (hk !== "tool:felling_axe") return;
    if ((state.energy || 0) < 2) return;                              // out of energy: stop quietly instead of repeating the warning
    const ft = frontTile(), info = treeInfoAt(ft.tx, ft.ty);
    if (!info || (info.stage != null && info.stage < 2)) return;    // full-grown trees only; young ones are dug up with a single press
    const k = ft.ty * W + ft.tx, before = (state.chops || {})[k] || 0;
    doTileAction(ft.tx, ft.ty);
    const swung = ((state.chops || {})[k] || 0) !== before || !treeInfoAt(ft.tx, ft.ty);
    // keep a steady beat so frame timing doesn't add up; if the swing landed a hair early and was refused, try again next frame
    nextHeldChop = swung ? (now - nextHeldChop < 60 ? nextHeldChop : now) + CHOP_MS : now;
  }

  function doTileAction(tx, ty) {
    if (!handlers.onTileAction) return;
    faceTile(tx, ty);
    handlers.onTileAction(tx, ty);
  }

  // If the walk is blocked (an NPC is in the way) but we're close enough to talk, talk instead of giving up.
  function cancelOrArrive() {
    const sid = player.pendingStationId;
    if (sid && sid.indexOf("npc:") === 0) {
      const n = npcs.find((x) => "npc:" + x.id === sid);
      if (n && !n.hidden && Math.hypot(player.x - n.px, player.y - n.py) < NPC_RANGE + 14) { arrive(); return; }
    }
    cancelWalk();
  }

  function arrive() {
    const sid = player.pendingStationId, tile = player.pendingTile;
    player.pendingStationId = null;
    player.pendingTile = null;
    player.dest = null;
    if (sid && handlers.onInteract) {
      clearKeys();
      handlers.onInteract(sid);
    } else if (tile) {
      if (tileDistPx(tile.tx, tile.ty) <= REACH) doTileAction(tile.tx, tile.ty);
    }
  }

  /* ----------------------------------------------------------- villagers */
  const npcs = NPC_DEFS.map((def) => ({ def, id: def.id, tx: 0, ty: 0, px: 0, py: 0, path: [], phase: null, hidden: true, posts: {}, walking: false, face: "down" }));
  let npcsReady = false;

  function setupNpcs() {
    npcs.forEach((n) => {
      ["day", "evening"].forEach((ph) => {
        const p = n.def.posts[ph];
        n.posts[ph] = nearestWalkable(p[0], p[1], 5) || { tx: p[0], ty: p[1] };
      });
    });
    npcsReady = true;
  }

  function placeNpc(n, p) {
    n.tx = p.tx; n.ty = p.ty; n.px = p.tx * T + 16; n.py = p.ty * T + 24; n.path = []; n.hidden = false;
  }

  /* One walking step for a villager toward the next waypoint of its path. If the player is in the way, the
     villager steps around them (to the side away from the player, whichever side is open) and then carries on.
     Only if both sides are blocked (a doorway, a narrow path) does it pause; after a moment it finds a new
     path that goes around the player's tile. */
  const npcFree = (x, y) => !blockedTile(Math.floor(x / T), Math.floor((y - 8) / T));
  function npcStep(n, sp) {
    // the player is standing on the next stop: skip it and head for the one after (or call it arrived)
    if (!scene) while (n.path.length && Math.hypot(player.x - (n.path[0].tx * T + 16), player.y + 6 - (n.path[0].ty * T + 24)) < 24 && Math.hypot(n.px - (n.path[0].tx * T + 16), n.py - (n.path[0].ty * T + 24)) < 56) {
      const sk = n.path.shift(); if (!n.path.length) { n.tx = sk.tx; n.ty = sk.ty; return; }
    }
    if (!n.path.length) return;
    const wp = n.path[0];
    const gx = wp.tx * T + 16, gy = wp.ty * T + 24;
    let dx = gx - n.px, dy = gy - n.py;
    const d = Math.hypot(dx, dy);
    if (d <= sp) { n.px = gx; n.py = gy; n.tx = wp.tx; n.ty = wp.ty; n.path.shift(); n.blockedFor = 0; return; }
    const ux = dx / d, uy = dy / d;
    let vx = ux, vy = uy;
    if (!scene) {
      const rx = player.x - n.px, ry = (player.y + 6) - n.py;          // the player's feet relative to the villager's
      const ahead = rx * ux + ry * uy, side = ux * ry - uy * rx;        // distance along the path, and to one side of it
      const near = Math.hypot(rx, ry);
      if (ahead > -10 && ahead < 52 && Math.abs(side) < 26) {
        // steer away from the side the player is on; push harder the closer they are
        const away = side >= 0 ? -1 : 1, k = 1.6 * (1 - Math.max(0, ahead) / 60) + 0.4;
        const tries = [[ux + -uy * away * k, uy + ux * away * k], [ux + uy * away * k, uy - ux * away * k], [-uy * away, ux * away], [uy * away, -ux * away]];
        let picked = null;
        for (const [ax, ay] of tries) {
          const al = Math.hypot(ax, ay) || 1, nx = n.px + (ax / al) * sp, ny = n.py + (ay / al) * sp;
          if (npcFree(nx, ny) && Math.hypot(player.x - nx, player.y + 6 - ny) >= Math.min(near, 20)) { picked = [ax / al, ay / al]; break; }
        }
        if (!picked) {
          // boxed in (doorway, bridge, narrow path): wait a moment, then route around the player's tile
          n.walking = false;
          n.blockedFor = (n.blockedFor || 0) + 1;
          if (n.blockedFor > 50) {
            const goal = n.path[n.path.length - 1], pt = Math.floor(player.y / T) * W + Math.floor(player.x / T);
            hypoBlock = pt; const alt = findPath(n.tx, n.ty, goal.tx, goal.ty); hypoBlock = -1;
            if (alt && alt.length) n.path = alt;
            n.blockedFor = 0;
          }
          return;
        }
        vx = picked[0]; vy = picked[1];
      }
    }
    n.blockedFor = 0;
    n.px += vx * sp; n.py += vy * sp; n.walking = true;
    n.walkDist = (n.walkDist || 0) + sp;
    const nf = 1 + (Math.floor(n.walkDist / STRIDE_N) % 8);
    if (nf !== n.frame) { n.frame = nf; if (CONTACT.includes(nf)) footfall(n.px, n.py, n.face, nf === 3 ? -1 : 1, n.id); }
    n.face = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? "right" : "left") : vy > 0 ? "down" : "up";
  }

  function updateNpcs(state) {
    if (!npcsReady) setupNpcs();
    const rain = state.weather === "Rain", winter = state.season === "Winter";
    let phase = ACM.NPC_HELPERS.phaseAt(state.timeMin == null ? 480 : state.timeMin);
    // nobody gathers in the square on a rainy or winter evening: at 5 PM they head straight home
    if (phase === "evening" && (rain || winter)) phase = "night";
    npcs.forEach((n) => {
      if (n.phase === null) {
        n.phase = phase;
        if (phase === "night") n.hidden = true; else placeNpc(n, n.posts[phase]);
        return;
      }
      if (phase !== n.phase) {
        n.phase = phase;
        n.mode = "idle"; n.legs = []; n.inside = false; n.timer = 120 + Math.floor(Math.random() * 200);
        if (phase === "night") {
          // head home to the shop (or house) and go inside for the night; nobody can stop them for a chat on the way
          const home = n.posts.day, path = !n.hidden && home ? findPath(n.tx, n.ty, home.tx, home.ty) : null;
          if (path && path.length) { n.path = path; n.goingHome = true; } else { n.hidden = true; n.path = []; n.goingHome = false; }
        }
        else if (n.hidden) { n.goingHome = false; placeNpc(n, n.posts[phase]); }
        else {
          const p = n.posts[phase];
          const path = findPath(n.tx, n.ty, p.tx, p.ty);
          if (path) n.path = path; else placeNpc(n, p);
        }
      }
      n.walking = false;
      if (phase === "night") {
        n.mode = "idle"; n.inside = false;
        if (n.goingHome) {
          if (!n.path.length) { n.goingHome = false; n.hidden = true; return; }
          npcStep(n, 1.3);
        }
        return;
      }
      const wi = ACM.INTERIORS ? Object.values(ACM.INTERIORS).find((d) => d.owner === n.id) : null;
      const open = !!(wi && shopOpen(wi, state.timeMin));
      const base = n.posts[phase] || n.posts.day;
      if (!n.mode) { n.mode = "idle"; n.timer = 60 + Math.floor(Math.random() * 200); }
      // shop owners slip inside while the shop is open, then come back out
      if (n.mode === "inside") {
        if ((!open && !rain) || --n.timer <= 0) { n.inside = false; placeNpc(n, base); n.mode = "idle"; n.timer = 90 + Math.floor(Math.random() * 160); }
        return;
      }
      if (n.hidden) placeNpc(n, base);
      if (phase === "evening") {
        // the evening gathering in the town square: stay with the group, shuffle a step now and then, face your friends
        if (!n.path.length && n.mode !== "route") {
          if (--n.timer <= 0) {
            const w = nearestWalkable(base.tx + Math.round(Math.random() * 2 - 1), base.ty + Math.round(Math.random() * 2 - 1), 1);
            n.legs = w && !inLegacyYard(w.tx, w.ty) ? [w, { tx: base.tx, ty: base.ty }] : []; n.mode = "route"; n.timer = 400 + Math.floor(Math.random() * 600);
          } else {
            let best = null, bd = 1e9;
            npcs.forEach((o) => { if (o !== n && !o.hidden) { const d = Math.hypot(o.px - n.px, o.py - n.py); if (d < bd) { bd = d; best = o; } } });
            if (best && bd < 160) { const dx = best.px - n.px, dy = best.py - n.py; n.face = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up"; }
          }
        }
      } else if (n.mode === "idle") {
        if (n.path.length) { /* still walking to a new post */ }
        else if (--n.timer <= 0) planRoute(n, base);
      }
      if (n.mode === "route" && !n.path.length) {
        if (n.legs.length) {
          const g = n.legs.shift(), path = findPath(n.tx, n.ty, g.tx, g.ty);
          if (path) n.path = path;
        } else if (phase === "evening") { n.mode = "idle"; }
        else if (rain || (open && wi && Math.random() < 0.7)) {
          // in the rain everyone ducks indoors (home or shop) for a long while after a short errand
          n.mode = "inside"; n.inside = true; n.hidden = true; n.timer = rain ? 2400 + Math.floor(Math.random() * 2400) : 900 + Math.floor(Math.random() * 1500);
          return;
        } else { n.mode = "idle"; n.timer = 160 + Math.floor(Math.random() * 360); }
      }
      if (n.path.length) npcStep(n, 1.1);   // walks around the player instead of stopping in front of them
    });
  }

  // A villager's routine: a loop of 3 or 4 stops on walkable ground within their radius of home (their shop or house), then back.
  // villagers keep out of the burned house's fenced yard (it's unsafe, and it's Nell's)
  const inLegacyYard = (tx, ty) => tx >= 72 && tx <= 90 && ty >= 36 && ty <= 50;
  function planRoute(n, base) {
    const R = n.def.radius || 14;
    const tries = [];
    for (let i = 0; i < 40 && tries.length < (3 + Math.floor(Math.random() * 2)); i++) {
      const a = Math.random() * Math.PI * 2, r = 4 + Math.random() * (R - 4);
      const tx = Math.round(base.tx + Math.cos(a) * r), ty = Math.round(base.ty + Math.sin(a) * r * 0.75);
      const w = M.inb(tx, ty) ? nearestWalkable(tx, ty, 2) : null;
      if (w && M.tiles[w.ty * W + w.tx] !== M.TYPE.WATER && !inLegacyYard(w.tx, w.ty)) tries.push({ tx: w.tx, ty: w.ty, a });
    }
    if (!tries.length) { n.mode = "idle"; n.timer = 200; return; }
    tries.sort((p, q) => p.a - q.a);                       // go round in a loop instead of zig-zagging
    const rainy = curState && curState.weather === "Rain";
    n.legs = (rainy ? tries.slice(0, 1) : tries).concat([{ tx: base.tx, ty: base.ty }]);   // in the rain, one quick errand and back
    n.mode = "route";
  }

  /* ----------------------------------------------------------- effects */
  const bursts = [];
  /* Walking: the step frame follows the distance actually walked (so feet don't slide), one frame every
     STRIDE px of an 8-frame cycle. Each footfall (frames 3 and 7) can leave a mark on the ground. */
  const STRIDE_P = 9, STRIDE_N = 7, CONTACT = [3, 7];
  const marks = [];               // { k: "print" | "puff" | "splash", x, y, life, max, face, side, seed }
  function footfall(x, y, face, side, who) {
    if (scene || !curState) return;
    if (x < camera.x - 40 || x > camera.x + VW + 40 || y < camera.y - 40 || y > camera.y + VH + 40) return;   // only what's on screen
    const t = M.tileAt(Math.floor(x / T), Math.floor(y / T)), st = curState;
    const winter = st.season === "Winter", rain = st.weather === "Rain";
    const across = face === "left" || face === "right";
    const fx = x + (across ? 0 : side * 4), fy = y + (across ? side * 2 : 0);
    const seed = (marks.length * 7919 + Math.floor(x) * 31 + Math.floor(y)) % 997;
    if (t === M.TYPE.SAND || (winter && (t === M.TYPE.GRASS || t === M.TYPE.PATH)))
      marks.push({ k: "print", x: fx, y: fy, life: 720, max: 720, face, side, snow: winter && t !== M.TYPE.SAND, seed });
    if (rain && t !== M.TYPE.FLOOR) marks.push({ k: "splash", x: fx, y: fy, life: 18, max: 18, seed });
    else if (!winter && (t === M.TYPE.PATH || t === M.TYPE.SAND)) marks.push({ k: "puff", x: fx, y: fy, life: 30, max: 30, sand: t === M.TYPE.SAND, seed });
    if (marks.length > 220) marks.splice(0, marks.length - 220);
  }
  function updateMarks() { for (let i = marks.length - 1; i >= 0; i--) if (--marks[i].life <= 0) marks.splice(i, 1); }
  // footprints sit on the ground, under everyone
  function drawPrints(ctx) {
    marks.forEach((m) => {
      if (m.k !== "print") return;
      const a = Math.min(1, m.life / (m.max * 0.4)) * (m.snow ? 0.7 : 0.55);
      const x = Math.round(m.x), y = Math.round(m.y), across = m.face === "left" || m.face === "right";
      // a pressed-in boot print: sole and heel, darker in the dip, with a lit rim where snow is pushed up
      ctx.fillStyle = m.snow ? `rgba(70,86,118,${a})` : `rgba(92,62,32,${a})`;
      if (across) { const d = m.face === "right" ? 1 : -1; ctx.fillRect(x - 3, y, 5, 3); ctx.fillRect(x + (d > 0 ? 3 : -6), y, 3, 3); }   // sole and heel
      else { ctx.fillRect(x - 2, y - 3, 4, 4); ctx.fillRect(x - 2, y + 2, 4, 2); }
      ctx.fillStyle = m.snow ? `rgba(255,255,255,${a * 0.9})` : `rgba(236,214,160,${a * 0.8})`;
      if (across) ctx.fillRect(x - 6, y + 3, 12, 1); else ctx.fillRect(x - 2, y + 4, 4, 1);
    });
  }
  // dust puffs and rain splashes rise around the boots, over the ground
  function drawPuffs(ctx) {
    marks.forEach((m) => {
      if (m.k === "print") return;
      const t = 1 - m.life / m.max, a = (1 - t);
      if (m.k === "puff") {
        // a little cloud of dust kicked up by the boot: a pale core that spreads, rises and thins out
        const core = Math.round(3 + t * 5);
        ctx.fillStyle = `rgba(246,232,198,${0.45 * a})`;
        ctx.fillRect(Math.round(m.x - core), Math.round(m.y - 2 - t * 5), core * 2, Math.max(2, Math.round(core * 0.7)));
        for (let i = 0; i < 8; i++) {
          const ang = ((m.seed + i * 47) % 360) * Math.PI / 180, r = 3 + t * 9, sz = i % 3 === 0 ? 3 : 2;
          ctx.fillStyle = i % 2 ? `rgba(250,238,210,${0.85 * a})` : (m.sand ? `rgba(226,200,140,${0.8 * a})` : `rgba(200,170,120,${0.8 * a})`);
          ctx.fillRect(Math.round(m.x + Math.cos(ang) * r), Math.round(m.y - 1 - t * 6 + Math.sin(ang) * r * 0.4), sz, sz);
        }
      } else {
        const r = 2 + t * 6;
        ctx.strokeStyle = `rgba(200,230,250,${0.8 * a})`; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(Math.round(m.x) + 0.5, Math.round(m.y) + 0.5, r, r * 0.4, 0, 0, Math.PI * 2); ctx.stroke();
        if (t < 0.5) { ctx.fillStyle = `rgba(220,240,255,${a})`; ctx.fillRect(Math.round(m.x - 2), Math.round(m.y - t * 10), 1, 2); ctx.fillRect(Math.round(m.x + 2), Math.round(m.y - t * 8), 1, 2); }
      }
    });
  }
  function spawnBurst(tx, ty, kind) {
    const cols = kind === "leaves" ? ["#4f9a3c", "#6fbf55", "#3b7a2e", "#8a5a30"] : kind === "dirt" ? ["#6a4a2a", "#8a6a40"] : kind === "water" ? ["#7cc4e8", "#b8e2f6", "#3d8fd0", "#e6f6ff"] : ["#d9b680", "#a87a44", "#7a5232"];
    const n = kind === "dirt" ? 8 : 18;
    for (let i = 0; i < n; i++) {
      bursts.push({ x: tx * T + 16 + (Math.random() - 0.5) * 20, y: ty * T + 10 + Math.random() * 20, vx: (Math.random() - 0.5) * 3.2, vy: -1 - Math.random() * 3, life: 26 + Math.random() * 16, col: cols[i % cols.length], s: 2 + Math.floor(Math.random() * 3) });
    }
  }

  /* ----------------------------------------------------------- ambient life */
  const rabbits = [[22, 33], [28, 42], [12, 44], [48, 36], [60, 56], [34, 28]].map(([tx, ty], i) => {
    const w = nearestWalkable(tx, ty, 6) || { tx, ty };
    return { x: w.tx * T + 16, y: w.ty * T + 16, vx: 0, vy: 0, hopZ: 0, hopV: 0, timer: 40 + i * 30, dir: 1 };
  });

  // Songbirds follow looping routes around the map in world coordinates: they fly between waypoints and perch in trees for a while.
  const birds = Array.from({ length: 24 }, (_, i) => {
    const hx = 150 + Math.random() * (W * T - 300), hy = 150 + Math.random() * (H * T - 300), rad = 260 + Math.random() * 360;
    const near = M.natureTrees.filter((t) => Math.hypot(t.tx * T - hx, t.ty * T - hy) < rad);
    const route = [];
    const n = 4 + Math.floor(Math.random() * 3);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + Math.random() * 0.8, r = rad * (0.45 + Math.random() * 0.55);
      if (near.length && k % 2 === 1) { const t = near[Math.floor(Math.random() * near.length)]; route.push({ x: t.tx * T + 16, y: t.ty * T - 36, perch: true }); }
      else route.push({ x: Math.max(40, Math.min(W * T - 40, hx + Math.cos(a) * r)), y: Math.max(60, Math.min(H * T - 60, hy + Math.sin(a) * r * 0.7)), perch: false });
    }
    return { x: route[0].x, y: route[0].y, species: ACM.ArtCritters.NAMES[i % ACM.ArtCritters.NAMES.length], dir: 1, state: "fly", flap: Math.random() * 4, hop: 0, timer: 0, wi: 1 % route.length, speed: 0.9 + Math.random() * 0.7, route };
  });

  const particles = Array.from({ length: 55 }, () => ({
    x: Math.random() * VIEW_W,
    y: Math.random() * VIEW_H,
    speedY: 2 + Math.random() * 3,
    speedX: -0.6 - Math.random() * 1.2,
    kind: "leaf"
  }));

  // how many of the critters are out: all on Full, half on Lite, none on No Effects
  const liveRabbits = () => { const g = GFX(); return g === "off" ? [] : g === "lite" ? rabbits.slice(0, 3) : rabbits; };
  const liveBirds = () => { const g = GFX(); return g === "off" ? [] : g === "lite" ? birds.slice(0, 10) : birds; };

  function updateAmbient(state) {
    liveRabbits().forEach((r) => {
      const dp = Math.hypot(player.x - r.x, player.y - r.y);
      if (r.hopZ <= 0 && r.hopV <= 0) {
        if (dp < 90) {
          const a = Math.atan2(r.y - player.y, r.x - player.x);
          r.vx = Math.cos(a) * 2.6;
          r.vy = Math.sin(a) * 2.6;
          r.hopV = 4.2;
        } else if (--r.timer <= 0) {
          r.timer = 70 + Math.floor(Math.random() * 110);
          const a = Math.random() * Math.PI * 2;
          r.vx = Math.cos(a) * 1.3;
          r.vy = Math.sin(a) * 1.3;
          r.hopV = 3.2;
        }
      }
      if (r.hopV !== 0 || r.hopZ > 0) {
        r.hopZ += r.hopV;
        r.hopV -= 0.35;
        const nx = r.x + r.vx, ny = r.y + r.vy;
        if (!blockedTile(Math.floor(nx / T), Math.floor(ny / T))) { r.x = nx; r.y = ny; }
        if (r.vx) r.dir = r.vx > 0 ? 1 : -1;
        if (r.hopZ <= 0) { r.hopZ = 0; r.hopV = 0; r.vx = 0; r.vy = 0; }
      }
    });

    liveBirds().forEach((b) => {
      if (b.state === "perch") {
        if (b.hop > 0) b.hop--; else if (Math.random() < 0.012) b.hop = 8;
        if (--b.timer <= 0) { b.state = "fly"; b.wi = (b.wi + 1) % b.route.length; }
        return;
      }
      const wp = b.route[b.wi], dx = wp.x - b.x, dy = wp.y - b.y, d = Math.hypot(dx, dy);
      b.flap += 0.32;
      if (d <= b.speed + 1) {
        b.x = wp.x; b.y = wp.y;
        if (wp.perch) { b.state = "perch"; b.timer = 160 + Math.floor(Math.random() * 420); b.hop = 0; }
        else b.wi = (b.wi + 1) % b.route.length;
      } else { b.x += (dx / d) * b.speed; b.y += (dy / d) * b.speed; b.dir = dx >= 0 ? 1 : -1; }
    });

    const weather = state.weather || "Sunny";
    const season = state.season || "Spring";
    if (GFX() !== "off") particles.forEach((p) => {
      if (weather === "Rain") { p.kind = "rain"; p.y += p.speedY * 2.4; p.x += p.speedX * 1.8; }
      else if (weather === "Snow" || season === "Winter") { p.kind = "snow"; p.y += p.speedY * 0.65; p.x += Math.sin(tick * 0.03 + p.y * 0.05) * 0.7; }
      else if (season === "Autumn" || weather === "Breezy") { p.kind = "leaf"; p.y += p.speedY * 0.55; p.x += p.speedX * 1.6; }
      else p.kind = "none";
      if (p.y > VIEW_H) { p.y = -8; p.x = Math.random() * VIEW_W; }
      if (p.x < -10) p.x = VIEW_W + 8;
    });
  }

  /* ----------------------------------------------------------- input */
  function clearKeys() {
    Object.keys(keys).forEach((k) => { keys[k] = false; });
    dpad.up = dpad.down = dpad.left = dpad.right = false;
    document.querySelectorAll(".dpad-btn").forEach((b) => b.classList.remove("pressed"));
  }

  function isModalOpen() {
    const creator = document.getElementById("creator-modal");
    const overlay = document.getElementById("modal-overlay");
    if ((creator && !creator.classList.contains("hidden")) || (overlay && !overlay.classList.contains("hidden"))) return true;
    // full-screen scenes outside the modal also pause the world (and its clock): Seymour's skills check,
    // the restoration and Cape Split scenes, and the lookoff view
    if (document.querySelector("#assess-ov.on")) return true;
    return !!document.getElementById("restoration") || !!document.getElementById("capesplit") || !!document.getElementById("lookoff-view");
  }

  function focusGameCanvas(canvas) {
    try { window.focus(); if (canvas) canvas.focus({ preventScroll: true }); } catch (e) {}
  }

  function frontTile() {
    const f = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[player.facing] || [0, 1];
    const pt = playerTile();
    return { tx: pt.tx + f[0], ty: pt.ty + f[1] };
  }

  /* Hidden extras inside buildings (pupils' papers, bookshelves...). They never become the active station, so
     no marker or prompt gives them away: you find them by facing one and pressing E, or by clicking it. */
  // something the player repaired (a delivered commission), so examining it shows what they made
  const repairedFix = (o) => (o && o.fix && ACM.Repairs && ACM.Repairs.fixed(o.fix) ? o.fix : null);
  const inRect = (tx, ty, r) => r && tx >= r.x && tx < r.x + r.w && ty >= r.y && ty < r.y + r.h;
  /* a machine the commission on the bench still needs is for working, not for its hidden fun fact */
  function jobNeeds(tool) {
    const G = ACM.Game, job = G && G.getActiveProject && G.getActiveProject(), prog = curState.jobProgress;
    return !!(job && prog && job.workflow.includes(tool) && !(prog.completedTools || []).includes(tool));
  }
  function secretAt(tx, ty) {
    if (!handlers.onSecret || !handlers.isSecret) return null;
    // a working station on the same spot always wins (the hidden extra must never block it)
    if ((scene ? scene.stations : M.stations).some((s) => !s.measure && inRect(tx, ty, s.hit))) return null;
    if (scene) {
      const objs = scene.def.objs || [];
      for (let i = 0; i < objs.length; i++) {
        const o = objs[i];
        if (!inRect(tx, ty, o)) continue;
        const fix = repairedFix(o);
        if (handlers.isSecret(scene.id, o.t)) return { kind: o.t, obj: o, index: i, seed: scene.seed, building: scene.id, fix };
        if (fix) return { kind: "repair", obj: o, index: i, seed: scene.seed, building: scene.id, fix };
      }
      return null;
    }
    const day = (curState.dayCount || 1) * 7919;
    // nature: trees, stumps, rocks... (never while the axe or a sapling is in hand, so chopping and planting work as before)
    // E inspects unless the tool in hand would actually do something here: only the axe acts on trees (felling,
    // or digging up a young one); saplings plant on open grass, which is never something you can inspect
    const held = (curState.slots || [])[curState.sel];
    const busy = held === "tool:felling_axe";
    const nat = (kind, obj, i) => (handlers.isSecret("nature", kind) ? { kind, obj, index: 300 + i, seed: day, building: "nature" } : null);
    const k = ty * W + tx;
    const tr = treeInfoAt(tx, ty);
    if (tr && !busy) return nat("tree_" + tr.type, tr.obj, k);
    if (!tr) {
      if (felled[k] != null && !treeAt.has(k) && !clearedStump(k)) return nat("stump", null, k);
      const sc = (M.scenery || []).find((s) => s.tx === tx && s.ty === ty && (s.kind === "rock" || (s.kind === "stump" && !clearedStump(k))));
      if (sc) return nat(sc.kind, sc, k);
    }
    for (let i = 0; i < M.props.length; i++) {
      const p = M.props[i];
      if (p.tx === tx && p.ty === ty && (p.kind === "logpile" || p.kind === "charlog" || p.kind === "fence")) { const r = nat(p.kind, p, i); if (r) return r; }
    }
    for (let i = 0; i < M.machines.length; i++) {
      const m = M.machines[i];
      if ((curState.ownedTools || []).includes(m.tool) && inRect(tx, ty, m) && !jobNeeds(m.tool) && handlers.isSecret("machine", m.tool)) return { kind: m.tool, obj: m, index: 200 + i, seed: day, building: "machine" };
    }
    for (let i = 0; i < M.props.length; i++) {
      const p = M.props[i];
      if (p.tx !== tx || p.ty !== ty) continue;
      const fix = repairedFix(p);
      if (handlers.isSecret("outdoor", p.kind)) return { kind: p.kind, obj: p, index: i, seed: day, building: "outdoor", fix };
      if (fix) return { kind: "repair", obj: p, index: i, seed: day, building: "outdoor", fix };
    }
    for (let i = 0; i < M.furniture.length; i++) {
      const f = M.furniture[i];
      if (handlers.isSecret("outdoor", f.kind) && inRect(tx, ty, f)) return { kind: f.kind, obj: f, index: 100 + i, seed: day, building: "outdoor" };
    }
    return null;
  }
  /* measuring spots only come alive with the matching tool in hand (tape measure or framing square);
     with empty hands, or anything else, they stay quiet so the player isn't always measuring */
  function measureToolFor(s) {
    const m = (ACM.MEASURE || []).find((x) => "measure:" + x.id === s.id);
    return m && m.kind === "tape" ? "tool:tape_measure" : "tool:framing_square";
  }
  const holdsFor = (s) => ((curState.slots || [])[curState.sel || 0]) === measureToolFor(s);

  // a measuring challenge on the same object comes first, until the player has measured it correctly
  function measureFirst(tx, ty) {
    return (scene ? scene.stations : M.stations).some((s) => s.measure && holdsFor(s) && inRect(tx, ty, s.hit)
      && !((curState.measured || {})[String(s.id).replace(/^measure:/, "")] || {}).ok);
  }

  function stationAtWorld(wx, wy) {
    return (scene ? scene.stations : M.stations).find((s) => {
      if (s.measure && !holdsFor(s)) return false;
      if (s.when && !s.when(curState)) return false;
      const hit = s.hit;
      const inRect = hit && wx >= hit.x * T - 6 && wx <= (hit.x + hit.w) * T + 6 && wy >= hit.y * T - 6 && wy <= (hit.y + hit.h) * T + 6;
      return inRect || Math.hypot(wx - s.sx, wy - s.sy) < 40;
    });
  }

  function init(canvas, onInteract, h) {
    handlers = Object.assign({ onInteract }, h || {});
    gameCanvas = canvas;
    sizeCanvas();

    window.addEventListener("blur", clearKeys);
    document.addEventListener("visibilitychange", () => { if (document.hidden) clearKeys(); });

    window.addEventListener(
      "keydown",
      (e) => {
        if (document.activeElement && ["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement.tagName)) return;
        if (isModalOpen()) return;
        const k = e.key.toLowerCase();
        const code = e.code;
        if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
        keys[k] = true;
        if (code) keys[code] = true;
        hover.active = false;

        if (e.repeat) return;
        if (k === KB("interact") || k === "enter" || k === " ") {
          nextHeldChop = performance.now() + CHOP_MS;
          const ftS = frontTile(), sec = secretAt(ftS.tx, ftS.ty);
          const npcThere = activeStation && activeStation.npc && Math.floor(activeStation.sx / T) === ftS.tx && Math.floor((activeStation.sy + 30) / T) === ftS.ty;
          if (sec && !npcThere && !measureFirst(ftS.tx, ftS.ty)) {
            clearKeys(); handlers.onSecret(sec);
          } else if (activeStation) {
            clearKeys();
            handlers.onInteract(activeStation.id);
          } else if (!scene) {
            const ft = frontTile();
            doTileAction(ft.tx, ft.ty);
          }
        } else if (k === KB("cycle") && handlers.onCycleSapling) {
          handlers.onCycleSapling();
        }
      },
      { passive: false }
    );

    window.addEventListener("keyup", (e) => {
      keys[e.key.toLowerCase()] = false;
      if (e.code) keys[e.code] = false;
    });

    document.querySelectorAll(".dpad-btn").forEach((btn) => {
      const dir = btn.dataset.dir;
      const press = (ev) => {
        ev.preventDefault();
        if (isModalOpen()) return;
        focusGameCanvas(canvas);
        cancelWalk();
        dpad[dir] = true;
        btn.classList.add("pressed");
      };
      const release = () => { dpad[dir] = false; btn.classList.remove("pressed"); };
      btn.addEventListener("pointerdown", press);
      btn.addEventListener("pointerup", release);
      btn.addEventListener("pointerleave", release);
      btn.addEventListener("pointercancel", release);
    });

    const toWorld = (e) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) * (VIEW_W / rect.width) / (scene ? scene.zoom || 1 : WZ) + camera.x,
        y: (e.clientY - rect.top) * (VIEW_H / rect.height) / (scene ? scene.zoom || 1 : WZ) + camera.y
      };
    };

    canvas.addEventListener("pointermove", (e) => {
      const p = toWorld(e);
      hover.tx = Math.floor(p.x / T);
      hover.ty = Math.floor(p.y / T);
      hover.active = true;
    });
    canvas.addEventListener("pointerleave", () => { hover.active = false; });

    canvas.addEventListener("pointerdown", (e) => {
      focusGameCanvas(canvas);
      if (isModalOpen()) return;
      const p = toWorld(e);
      const tx = Math.floor(p.x / T), ty = Math.floor(p.y / T);
      hover.tx = tx; hover.ty = ty; hover.active = true;

      const npcList = scene ? (scene.npc ? [scene.npc] : []) : npcs;
      const nc = npcList.find((n) => !n.hidden && !n.goingHome && Math.abs(p.x - n.px) < 17 && p.y > n.py - 46 && p.y < n.py + 8);
      if (nc) {
        const id = "npc:" + nc.id;
        const rng = scene ? 90 : NPC_RANGE + 12;
        if (Math.hypot(player.x - nc.px, player.y - nc.py) < rng) { clearKeys(); handlers.onInteract(id); return; }
        if (scene && !scene.area) { const sd = scene.def.npc.stand; walkTo(sd.x, sd.y, { stationId: id }); }
        else if (scene) walkTo(nc.tx, nc.ty + 1, { stationId: id });
        else walkTo(Math.floor(nc.px / T), Math.floor(nc.py / T) + 1, { stationId: id });
        return;
      }

      const sc = secretAt(tx, ty);
      if (sc && !measureFirst(tx, ty) && Math.hypot(player.x - (tx * T + 16), player.y - (ty * T + 16)) < 76) { clearKeys(); handlers.onSecret(sc); return; }
      const st = stationAtWorld(p.x, p.y);
      if (st) {
        if (Math.hypot(player.x - st.sx, player.y - st.sy) < STATION_RANGE) { clearKeys(); handlers.onInteract(st.id); return; }
        walkTo(Math.floor(st.ix), Math.floor(st.iy), { stationId: st.id });
        return;
      }

      if (scene) { cancelWalk(); if (!walkTo(tx, ty) && handlers.onBlockedClick) handlers.onBlockedClick(tx, ty); return; }
      const cache = (M.treasure || []).find((q) => q.tx === tx && q.ty === ty && treasureShown(curState, q));
      if (cache) {
        const id = "treasure:" + cache.id;
        if (Math.hypot(player.x - (tx * T + 16), player.y - (ty * T + 20)) < 56) { cancelWalk(); clearKeys(); handlers.onInteract(id); return; }
        if (!walkTo(tx, ty, { stationId: id }) && handlers.onBlockedClick) handlers.onBlockedClick(tx, ty);
        return;
      }
      const planting = handlers.getPlantSapling && handlers.getPlantSapling();
      const fg = M.forageIndex.get(ty * W + tx);
      const fgItem = fg && ACM.Forage.available(curState, fg) && !treeAt.has(fg.i);
      if (treeInfoAt(tx, ty) || planting || fgItem) {
        if (tileDistPx(tx, ty) <= REACH) { cancelWalk(); doTileAction(tx, ty); return; }
        if (!walkTo(tx, ty, { tile: { tx, ty } }) && handlers.onBlockedClick) handlers.onBlockedClick(tx, ty);
        return;
      }
      cancelWalk();
      if (!walkTo(tx, ty) && handlers.onBlockedClick) handlers.onBlockedClick(tx, ty);
    });
  }

  /* ----------------------------------------------------------- update */
  // the giant squirrel: bursts from the felled stump and chases the player; when it reaches them the day ends
  let chaser = null;
  function startChase(tx, ty, onCaught, onSafe) {
    chaser = { x: tx * T + 16, y: ty * T + 16, dir: 1, frame: 0, age: 0, wait: 180, onCaught, onSafe };   // 3 s head start (180 steps)
  }
  // Cover from the squirrel: inside any building, inside the workshop walls, or right at a building's front door
  // (so a shop that's closed for the night still counts). The burned-out family house is no shelter, and the
  // homestead only counts once something has been built on the plot.
  function inShelter() {
    if (scene) return true;
    const tx = Math.floor(player.x / T), ty = Math.floor(player.y / T);
    const ws = M.workshop;
    if (tx > ws.x && tx < ws.x + ws.w - 1 && ty >= ws.y + 2 && ty <= ws.y + ws.h - 2) return true;   // inside the walls (unbuilt bays are blocked anyway)
    const doors = M.buildings.filter((b) => b.doorX != null && b.kind !== "legacy");
    if (M.home && curState && (curState.homeStage || 0) >= 1) doors.push(M.home);
    return doors.some((b) => Math.abs(tx - b.doorX) <= 1 && ty >= b.y + b.h - 1 && ty <= b.y + b.h + 1);   // the door and the step in front of it
  }
  function updateChaser() {
    const c = chaser;
    if (!c) return;
    c.age++;
    if (inShelter()) { chaser = null; if (c.onSafe) c.onSafe(); return; }  // made it to cover: the squirrel gives up
    if (c.wait > 0) { c.wait--; c.frame += 0.08; return; }                  // it shakes itself and glares for a few seconds first
    c.frame += 0.24;
    const dx = player.x - c.x, dy = player.y - c.y, d = Math.hypot(dx, dy) || 1;
    if (Math.abs(dx) > 2) c.dir = dx > 0 ? 1 : -1;
    const spd = Math.max(1.6, player.speed * 0.9);                          // a little slower than you, so running straight to cover works
    c.x += (dx / d) * Math.min(spd, d); c.y += (dy / d) * Math.min(spd, d);
    if (d < 20) { chaser = null; if (c.onCaught) c.onCaught(); }
    else if (c.age > 3000) { chaser = null; if (c.onSafe) c.onSafe(); }     // after ~50 s it loses interest
  }

  // --- goal guide: resolves ACM.Game.goalTarget() to a point in the world (outdoors only) ---
  let goalPt = null, goalAt = -99, goalWhere = "";
  /* the yellow arrows and mini-map pings: the current mission, plus everyone waiting on a finished piece
     (deliveries always show, whatever the mission bar says) */
  function resolveGoal() {
    const where = scene ? scene.id : "";
    if (tick - goalAt < 20 && goalWhere === where) return goalPt;
    goalAt = tick; goalPt = null; goalWhere = where;
    if (!ACM.Game || !ACM.Game.goalTarget) return null;
    if (scene) return (goalPt = resolveIndoors());
    const list = [], seen = new Set();
    const addPt = (g) => { const pt = g && resolveOne(g); if (pt && !seen.has(Math.round(pt.x) + "," + Math.round(pt.y))) { seen.add(Math.round(pt.x) + "," + Math.round(pt.y)); list.push(pt); } };
    (ACM.Game.deliveryTargets ? ACM.Game.deliveryTargets() : []).forEach(addPt);
    addPt(ACM.Game.goalTarget());
    goalPt = list.length ? list : null;
    return goalPt;
  }
  /* Inside a building: point at the counter, board or person the goal is about if it's in here; if the goal is
     somewhere else, point at the way out. */
  function resolveIndoors() {
    const goals = (ACM.Game.deliveryTargets ? ACM.Game.deliveryTargets() : []).concat([ACM.Game.goalTarget()]).filter(Boolean);
    if (!goals.length) return null;
    const out = [];
    goals.forEach((g) => {
      if (g.inside && g.inside.scene === scene.id) {
        const st = scene.stations.find((q) => q.id === g.inside.station);
        if (st) out.push({ x: st.sx, y: st.sy - 46, label: st.shortLabel });
      } else if (g.npc && scene.npc && scene.npc.id === g.npc) out.push({ x: scene.npc.px, y: scene.npc.py - 54, label: g.npc });
    });
    if (out.length) return out;
    if (scene.area) {                                 // the goal is in another area or back in the village: point at the way there
      const pt = ACM.Trail && ACM.Trail.exitToward(scene.id, goals[0]);
      return pt ? [pt] : null;
    }
    const ex = scene.stations.find((q) => q.id === "exit");
    return ex ? [{ x: ex.sx, y: ex.sy - 30, label: "exit" }] : null;
  }
  function resolveOne(g) {
    let goalPt = null;
    const door = (b) => ({ x: (b.doorX + 0.5) * T, y: (b.y + b.h) * T - 8, label: b.kind });
    if (g.pt) goalPt = g.pt;
    else if (g.npc) {
      const n = npcs.find((q) => q.id === g.npc);
      if (!n) return null;
      if (!n.hidden) goalPt = { x: n.px, y: n.py - 30, label: g.npc };
      else {
        const p = n.def.posts && n.def.posts.day;
        const bs = M.buildings.filter((b) => b.doorX != null).sort((a, b2) => {
          const d = (b) => p ? Math.hypot(b.x + b.w / 2 - p[0], b.y + b.h / 2 - p[1]) : 0; return d(a) - d(b2); });
        if (bs[0]) goalPt = door(bs[0]);
      }
    } else if (g.machine) {
      const m = M.machines.find((q) => q.tool === g.machine);
      const t = (ACM.TOOLS || []).find((x) => x.id === g.machine) || { name: g.machine };
      if (m) goalPt = { x: (m.x + m.w / 2) * T, y: m.y * T - 22, label: t.name };
    } else if (g.station) {
      const s = M.stations.find((q) => q.id === g.station);
      if (s) goalPt = { x: s.ix * T, y: s.iy * T - 30, label: s.shortLabel };
    } else if (g.bld) {
      const b = M.buildings.find((q) => q.kind === g.bld || q.id === g.bld);
      if (b) goalPt = door(b);
    } else if (g.tree) {
      let best = null, bd = 1e9;
      M.natureTrees.forEach((t) => { const d = Math.hypot(t.tx * T - player.x, t.ty * T - player.y); if (d < bd) { const i = treeInfoAt(t.tx, t.ty); if (i && i.stage >= 2) { bd = d; best = t; } } });
      if (best) goalPt = { x: best.tx * T + 16, y: best.ty * T - 24, label: "tree" };
    }
    return goalPt;
  }

  function update(state) {
    if (!scene) updateClearings(state);
    tick++;
    curState = state;
    refreshDynamic(state);

    if (isModalOpen()) {
      clearKeys();
      updateAmbient(state);
      return;
    }

    if (state.timeMin == null) state.timeMin = 360;
    if (state.energy == null) { state.energy = 100; state.maxEnergy = 100; }
    holdToChop(state);
    updateChaser();
    state.timeMin += TIME_PER_TICK;
    if (state.timeMin >= 1440) {
      if (!midnightFired) { midnightFired = true; if (handlers.onMidnight) handlers.onMidnight(); }
    } else midnightFired = false;

    updateNpcs(state);
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.x += b.vx; b.y += b.vy; b.vy += 0.25; b.life--;
      if (b.life <= 0) bursts.splice(i, 1);
    }
    unstickIfNeeded();

    let dx = 0, dy = 0;
    if (keys[KB("up")] || dpad.up) dy -= 1;
    if (keys[KB("down")] || dpad.down) dy += 1;
    if (keys[KB("left")] || dpad.left) dx -= 1;
    if (keys[KB("right")] || dpad.right) dx += 1;
    const sprint = keys[KB("sprint")];
    const tired = state.energy <= 15;
    const spd = player.speed * (sprint && !tired ? 1.55 : 1) * (tired ? 0.8 : 1) * (state.speedMult || 1);

    let moved = false;
    const ox0 = player.x, oy0 = player.y;
    if (dx || dy) {
      cancelWalk();
      const len = Math.hypot(dx, dy);
      dx = (dx / len) * spd;
      dy = (dy / len) * spd;
      moved = tryMove(dx, dy);
      if (Math.abs(dx) > Math.abs(dy)) player.facing = dx > 0 ? "right" : "left";
      else player.facing = dy > 0 ? "down" : "up";
    } else if (player.path.length) {
      const wp = player.path[0];
      const tx = wp.tx * T + 16, ty = wp.ty * T + 16;
      const ddx = tx - player.x, ddy = ty - player.y;
      const dist = Math.hypot(ddx, ddy);
      if (dist <= spd) {
        const ox = player.x, oy = player.y;
        player.x = tx; player.y = ty;
        if (!canStand(tx, ty)) { player.x = ox; player.y = oy; cancelWalk(); }
        else {
          player.path.shift();
          moved = true;
          if (!player.path.length) arrive();
        }
      } else {
        const sx = (ddx / dist) * spd, sy = (ddy / dist) * spd;
        moved = tryMove(sx, sy);
        if (Math.abs(sx) > Math.abs(sy)) player.facing = sx > 0 ? "right" : "left";
        else player.facing = sy > 0 ? "down" : "up";
        if (!moved) {
          if (++player.stuck > 12) cancelOrArrive();
        } else player.stuck = 0;
      }
    }

    if (moved) {
      player.walkDist = (player.walkDist || 0) + Math.hypot(player.x - ox0, player.y - oy0);
      const nf = 1 + (Math.floor(player.walkDist / STRIDE_P) % 8);
      if (nf !== player.frame) {
        player.frame = nf;
        if (CONTACT.includes(nf)) {
          if (ACM.Audio) {
            const tt = M.tileAt(Math.floor(player.x / T), Math.floor(player.y / T));
            ACM.Audio.step(scene && scene.area ? (ACM.Trail ? ACM.Trail.stepSound(scene.id, player.x, player.y) : "path") : scene ? "floor" : tt === M.TYPE.PATH ? "path" : tt === M.TYPE.FLOOR ? "floor" : tt === M.TYPE.BRIDGE ? "bridge" : tt === M.TYPE.SAND ? "sand" : tt === M.TYPE.COBBLE ? "cobble" : "grass");
          }
          footfall(player.x, player.y, player.facing, nf === 3 ? -1 : 1, "player");
        }
      }
    } else {
      player.frame = 0;
      player.walkDist = STRIDE_P * 0.99;            // the next walk starts straight into a step
    }
    updateMarks();

    if (scene && scene.area) {
      if (fade > 0) fade = Math.max(0, fade - 0.06);
      const aw = scene.def.w * T, ah = scene.def.h * T;
      camera.x = aw <= VW ? -Math.round((VW - aw) / 2) : Math.max(0, Math.min(aw - VW, Math.round(player.x - VW / 2)));
      camera.y = ah <= VH ? -Math.round((VH - ah) / 2) : Math.max(0, Math.min(ah - VH, Math.round(player.y - 20 - VH / 2 - camLiftOf(scene.def))));
      scene.ticks++;
      areaExits();
      if (!scene) return;
    } else if (scene) {
      const z = scene.zoom = Math.min(2, Math.floor(Math.min(VIEW_W / (scene.def.w * T), (VIEW_H - 40) / (scene.def.h * T)) * 4) / 4);
      camera.x = -Math.round((VIEW_W / z - scene.def.w * T) / 2);
      camera.y = -Math.round(((VIEW_H - 20) / z - scene.def.h * T) / 2) + 6;
      if (fade > 0) fade = Math.max(0, fade - 0.06);
      if (++scene.ticks % 60 === 0 && !shopOpen(scene.def, state.timeMin)) {
        if (ACM.Game && ACM.Game.toast) ACM.Game.toast(scene.def.name + " is closing for the day.", "");
        exitBuilding();
        return;
      }
      const ptx = Math.floor(player.x / T), pty = Math.floor(player.y / T);
      if (pty === scene.def.h - 1 && ptx === scene.def.exit && handlers.onInteract) { clearKeys(); handlers.onInteract("exit"); return; }
    } else {
      if (fade > 0) fade = Math.max(0, fade - 0.06);
      // walking off the top of the map up the open Split trail loads the trail area
      if (player.y < 14 && M.trailBar && player.x >= M.trailBar[0][0] * T - 8 && player.x <= (M.trailBar[M.trailBar.length - 1][0] + 1) * T + 8 && ACM.Trail && ACM.Trail.isOpen(state)) {
        clearKeys();
        if (enterArea("trail", "south")) { if (ACM.Trail.onAreaChange) ACM.Trail.onAreaChange("trail"); return; }
      }
      camera.x = Math.max(0, Math.min(WORLD_W - VW, Math.round(player.x - VW / 2)));
      camera.y = Math.max(0, Math.min(WORLD_H - VH, Math.round(player.y - 20 - VH / 2)));
    }

    updateAmbient(state);

    let nearest = null, minScore = 1e9;
    (scene ? scene.stations : M.stations).forEach((s) => {
      if (s.when && !s.when(state)) return;
      const d = Math.hypot(player.x - s.sx, player.y - s.sy);
      // measuring spots are optional extras: a door, bench or villager in range takes priority over one
      // (the hardware crate sits right beside Seymour's door and used to steal the E press)
      if (s.measure && !holdsFor(s)) return;
      const score = s.measure ? d + 48 : d;
      if (d < STATION_RANGE && score < minScore) { minScore = score; nearest = s; }
    });
    if (!scene) {
      const nextMill = ACM.Minigames && ACM.Minigames.nextMillStep ? ACM.Minigames.nextMillStep(ACM.Game) : null;
      M.machines.forEach((m) => {
        if (!(state.ownedTools || []).includes(m.tool) || m.tool === "dust_collector") return;
        const sx = (m.x + m.w / 2) * T, sy = (m.y + m.h / 2) * T;
        const d = Math.hypot(player.x - sx, player.y - sy);
        const score = d + (m.tool === nextMill ? -6 : 12);           // the bench wins a tie, unless this machine is next
        if (d < STATION_RANGE + 6 && score < minScore) {
          const t = (ACM.TOOLS || []).find((x) => x.id === m.tool) || { name: m.tool };
          minScore = score;
          nearest = { id: "machine:" + m.tool, shortLabel: t.name, prompt: m.tool === nextMill ? `${t.name}: run the next step of your commission` : `${t.name}: look it over`, sx, sy, machine: true };
        }
      });
    }
    (scene ? (scene.npc ? [scene.npc] : []) : npcs).forEach((n) => {
      if (n.hidden || n.goingHome) return;
      const d = Math.hypot(player.x - n.px, player.y - n.py);
      if (d < (scene && !scene.area ? 84 : scene ? NPC_RANGE + 20 : NPC_RANGE) && d - 14 < minScore) {
        minScore = d - 14;
        nearest = { id: "npc:" + n.id, shortLabel: n.def.name, prompt: "Talk to " + n.def.name + " — " + n.def.role, sx: n.px, sy: n.py - 30, npc: true };
      }
    });
    if (!nearest && !scene) {
      for (let i = 0; i < M.forage.length; i++) {
        const f = M.forage[i];
        const fx = f.tx * T + 16, fy = f.ty * T + 20;
        if (Math.abs(fx - player.x) > 44 || Math.abs(fy - player.y) > 44) continue;
        const item = ACM.Forage.available(state, f);
        if (!item || treeAt.has(f.i)) continue;
        if (Math.hypot(fx - player.x, fy - player.y) < 40) { nearest = { id: "forage:" + f.i, shortLabel: "Forage", prompt: "Pick " + ACM.FOODS[item].name.toLowerCase() + " [E]", sx: fx, sy: fy + 6 }; break; }
      }
      if (!nearest) (M.treasure || []).forEach((q) => {
        const fx = q.tx * T + 16, fy = q.ty * T + 20;
        if (!nearest && Math.hypot(fx - player.x, fy - player.y) < 40 && treasureShown(state, q)) nearest = { id: "treasure:" + q.id, shortLabel: "Forage", prompt: "Pick the mushrooms [E]", sx: fx, sy: fy + 6 };
      });
    }
    activeStation = nearest;

    // the workshop lamps: on as you walk in, off as you leave (about half a second either way)
    wsLight += ((inWorkshop() ? 1 : 0) - wsLight) * 0.08;
    if (Math.abs(wsLight - (inWorkshop() ? 1 : 0)) < 0.005) wsLight = inWorkshop() ? 1 : 0;

    // ambient sound environment
    if (ACM.Audio && tick % 6 === 0) {
      if (!scene && tick - lastWaterScan > 20) {
        lastWaterScan = tick;
        const ptx = Math.floor(player.x / T), pty = Math.floor(player.y / T);
        let best = 99;
        for (let yy = -8; yy <= 8; yy++) for (let xx = -8; xx <= 8; xx++) {
          if (M.tileAt(ptx + xx, pty + yy) === M.TYPE.WATER) best = Math.min(best, Math.hypot(xx, yy));
        }
        waterDist = best;
      }
      const ptx = player.x / T, pty = player.y / T;
      ACM.Audio.update({
        hour: (state.timeMin / 60) % 24,
        season: state.season,
        weather: state.weather,
        waterDist: scene && scene.area && ACM.Trail ? ACM.Trail.waterDist(scene.id, player.x, player.y) : waterDist,
        inside: (!!scene && !scene.area) || (ptx > 4 && ptx < 28 && pty > 4 && pty < 17.5)
      });
    }
  }

  /* ----------------------------------------------------------- render */
  let atm = null;   // this frame's outdoor light and colour (ACM.Atmos), null indoors or when the module is missing
  /* The workshop's lamps switch on when you step inside and off when you leave, whatever the hour or weather,
     so the shop floor is warm and bright to work in even on a grey, rainy day. wsLight eases between 0 and 1. */
  let wsLight = 0;
  const inWorkshop = () => { const tx = player.x / T, ty = player.y / T; return !scene && tx > 4 && tx < 28 && ty > 5.6 && ty < 17.5; };
  function workshopLamps(z) {
    const out = [[12.6, 9.3], [18.4, 9.3], [15.5, 12.4]];
    if (z && z.west) out.push([7.2, 11]);
    if (z && z.east) out.push([24.6, 11]);
    return out.map(([tx, ty]) => ({ x: tx * T, y: ty * T }));
  }
  /* Screen-space warm light over the shop floor, scaled by wsLight. Rather than washing a colour over the room
     (which flattens it into haze), the room's own pixels are brightened (the frame is added onto itself, so
     colours scale up and keep their contrast), then warmed, with brighter pools under the lamps. */
  let LITE_POOL = 0.15, LITE_WASH = 0.3;   // tuned so Lite's workshop matches Full's brightness
  function drawWorkshopLight(ctx, state) {
    if (wsLight < 0.01) return;
    const gfx = GFX();
    const z = ACM.Workshop ? ACM.Workshop.zones(state) : { west: true, east: true };
    const x0 = ((z.west ? 4 : 10) + 1) * T, x1 = (z.east ? 27 : 21) * T, y0 = 4 * T, y1 = 17 * T;
    let sx = Math.round((x0 - camera.x) * WZ), sy = Math.round((y0 - camera.y) * WZ), sw = Math.round((x1 - x0) * WZ), sh = Math.round((y1 - y0) * WZ);
    if (sx < 0) { sw += sx; sx = 0; } if (sy < 0) { sh += sy; sy = 0; }
    sw = Math.min(sw, VIEW_W - sx); sh = Math.min(sh, VIEW_H - sy);
    if (sw <= 0 || sh <= 0) return;
    ctx.save();
    ctx.setTransform(RS, 0, 0, RS, 0, 0);
    ctx.beginPath(); ctx.rect(sx, sy, sw, sh); ctx.clip();
    // brighten what's there (the outdoor grade and the rain tint darkened it). Colour-dodge with a flat grey g
    // scales every colour by 1 / (1 - g): the same lift as adding the frame onto itself, without copying the
    // canvas onto itself every frame (a read-back that stalls Chromebook GPUs).
    if (gfx !== "full") {
      // Lite / No Effects: one plain additive warm wash instead of the dodge + soft-light blend passes
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = `rgba(60,38,16,${(LITE_WASH * wsLight).toFixed(3)})`; ctx.fillRect(sx, sy, sw, sh);
      if (gfx === "off") { ctx.restore(); return; }
    } else {
      const lift = 0.22 * wsLight, g = Math.round(255 * (lift / (1 + lift)));
      ctx.globalCompositeOperation = "color-dodge"; ctx.fillStyle = `rgb(${g},${g},${g})`; ctx.fillRect(sx, sy, sw, sh);
      // warm it like lamplight
      ctx.globalCompositeOperation = "soft-light";
      ctx.fillStyle = `rgba(255,170,90,${(0.38 * wsLight).toFixed(3)})`; ctx.fillRect(sx, sy, sw, sh);
    }
    // brighter pools under each lamp
    workshopLamps(z).forEach((l) => {
      const lx = (l.x - camera.x) * WZ, ly = (l.y + 14 - camera.y) * WZ, r = 150 * WZ;
      const g = ctx.createRadialGradient(lx, ly, 4, lx, ly, r);
      // (Lite draws these additively, so they need far less strength than Full's soft-light pools)
      const pa = (gfx === "full" ? 0.46 : LITE_POOL) * wsLight;
      g.addColorStop(0, `rgba(255,228,170,${pa.toFixed(3)})`); g.addColorStop(1, "rgba(255,200,130,0)");
      ctx.fillStyle = g; ctx.fillRect(lx - r, ly - r, r * 2, r * 2);
    });
    ctx.restore();
  }
  /* the hanging lamps themselves, seen from above: an enamel shade with the bulb glowing when they're on */
  function drawHangingLamp(ctx, x, y) {
    const on = wsLight;
    if (on > 0.02) {
      const g = ctx.createRadialGradient(x, y, 1, x, y, 16);
      g.addColorStop(0, `rgba(255,236,170,${(0.85 * on).toFixed(3)})`); g.addColorStop(1, "rgba(255,200,120,0)");
      ctx.fillStyle = g; ctx.fillRect(x - 16, y - 16, 32, 32);
    }
    ctx.fillStyle = "#2a3a30"; ctx.fillRect(x - 1, y - 30, 2, 24);                       // the cord from the rafters
    ctx.fillStyle = "#1e2c24"; ctx.beginPath(); ctx.ellipse(x, y, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#3f6b52"; ctx.beginPath(); ctx.ellipse(x, y - 1, 7, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#5f9a74"; ctx.fillRect(x - 4, y - 4, 4, 1);                          // enamel highlight
    ctx.fillStyle = on > 0.5 ? "#fff2c0" : "#8a8070"; ctx.fillRect(x - 2, y - 1, 4, 3);   // the bulb
  }
  const statics = [];
  (function buildStatics() {
    M.natureTrees.forEach((t) => statics.push({ k: "ntree", by: t.ty * T + 30, x0: t.tx * T - 16, x1: t.tx * T + 48, y0: t.ty * T - 62, y1: t.ty * T + 34, t }));
    M.scenery.forEach((s) => statics.push({ k: "scen", by: s.ty * T + 31, x0: s.tx * T - 4, x1: s.tx * T + 36, y0: s.ty * T, y1: s.ty * T + 34, s }));
    M.props.forEach((p) => statics.push({ k: "prop", by: p.ty * T + 31, x0: p.tx * T - 40, x1: p.tx * T + 112, y0: p.ty * T - 48, y1: p.ty * T + 36, p }));
    M.buildings.forEach((b) => statics.push({ k: "bld", by: (b.y + b.h) * T, x0: b.x * T - 16, x1: (b.x + b.w) * T + 16, y0: b.y * T - 72, y1: (b.y + b.h) * T + 10, b }));
    M.furniture.forEach((f) => statics.push({ k: "furn", by: (f.y + f.h) * T, x0: f.x * T, x1: (f.x + f.w) * T + 8, y0: f.y * T - 12, y1: (f.y + f.h) * T + 8, f }));
  })();

  function plantedSprite(t, season) {
    const type = AW.SPECIES[t.saplingId] || t.type || "pine";
    const variant = Math.floor(M.hash(t.tx, t.ty, 5) * 3);
    return AW.getTree(type, season, variant, Math.max(0, Math.min(2, t.stage || 0)));
  }

  /* Winter outdoors: villagers bundle up (a knit toque, scarf and mittens in their own colour) and their breath
     fogs in the cold. */
  const KNITS = ["#c0392b", "#2f6f9f", "#3f8a4a", "#d98a1f", "#7a4a9a", "#a8324a", "#2a7a7a", "#c45a8a"];
  const outdoorWinter = (state) => !scene && state.season === "Winter";
  function npcGear(n, state) {
    const g = n.def.gear || {};
    if (!outdoorWinter(state)) return g;
    return Object.assign({}, g, { winter: KNITS[Math.max(0, NPC_DEFS.indexOf(n.def)) % KNITS.length] });
  }
  // buried money in the southern woods: shown (as a twinkling mushroom) once the tree on the spot is felled
  const treasureShown = (state, q) => state.season !== "Winter" && !(state.treasure && state.treasure[q.id]) && !treeAt.has(q.i) && !treeInfoAt(q.tx, q.ty);
  function drawBreath(ctx, x, y, face, seed) {
    const cyc = (tick + seed * 61) % 170;
    if (cyc > 70 || face === "up") return;
    const dir = face === "left" ? -1 : face === "right" ? 1 : 0;
    for (let k = 0; k < 3; k++) {
      const ph = cyc / 70 - k * 0.18; if (ph < 0 || ph > 1) continue;
      const r = 1 + ph * 3, a = 0.55 * (1 - ph);
      ctx.fillStyle = `rgba(240,246,252,${a.toFixed(2)})`;
      const bx = x + dir * (4 + ph * 10) + (dir === 0 ? (k - 1) * 2 : 0), by = y + (dir === 0 ? 2 + ph * 4 : -ph * 5);
      ctx.fillRect(Math.round(bx - r), Math.round(by - r * 0.7), Math.round(r * 2), Math.max(1, Math.round(r * 1.4)));
    }
  }

  /* the sprite canvas an entity is drawn from, and where (world px); used for shadows, reflections, edge light */
  function spriteOf(e, state, season) {
    switch (e.k) {
      case "ntree": { const t = e.t; return { cv: AW.getTree(t.type, season, t.variant, 2), x: t.tx * T - 16, y: t.ty * T - 62, base: t.ty * T + 28 }; }
      case "wtree": { const t = e.t; return { cv: AW.getTree(t.type, season, Math.floor(M.hash(t.tx, t.ty, 6) * 3), Math.max(0, Math.min(2, t.stage || 0))), x: t.tx * T - 16, y: t.ty * T - 62, base: t.ty * T + 28 }; }
      case "ptree": { const t = e.t; return { cv: plantedSprite(t, season), x: t.tx * T - 16, y: t.ty * T - 62, base: t.ty * T + 28 }; }
      case "bld": { const sp = AB.getSprite(e.b, season, e.b.kind === "legacy" ? legacyStage(state) : 0); return { cv: sp.cv, x: e.b.x * T - sp.ox, y: e.b.y * T - sp.oy, base: (e.b.y + e.b.h) * T - 2 }; }
      case "home": { const sp = AB.getSprite(M.home, season, state.homeStage || 0); return { cv: sp.cv, x: M.home.x * T - sp.ox, y: M.home.y * T - sp.oy, base: (M.home.y + M.home.h) * T - 2 }; }
      case "prop": {
        if (!AW.propSprite || e.p.kind === "dock" || e.p.kind === "flowerbed") return null;
        const sp = AW.propSprite(e.p, season); if (!sp) return null;
        return { cv: sp.cv, x: e.p.tx * T - sp.ox, y: e.p.ty * T - sp.oy, base: e.p.ty * T + 28 };
      }
      case "scen": case "stump": {
        if (!AW.scenerySprite) return null;
        const sc = e.k === "stump" ? { kind: "stump", tx: e.tx, ty: e.ty, v: 0 } : e.s;
        if (sc.kind === "mushroom") return null;
        const sp = AW.scenerySprite(sc, season); if (!sp) return null;
        return { cv: sp.cv, x: sc.tx * T - sp.ox, y: sc.ty * T - sp.oy, base: sc.ty * T + 27 };
      }
      case "npc": case "player": {
        if (!ACM.ArtSprites.sprite) return null;
        const n = e.n, isP = e.k === "player";
        const sp = isP ? ACM.ArtSprites.sprite(state.appearance, player.frame, player.facing, {})
          : ACM.ArtSprites.sprite(n.def.appearance, n.walking ? n.frame || 1 : 0, n.face, npcGear(n, state));
        const px = isP ? player.x : n.px, py = isP ? player.y - 19 : n.py - 18;
        return { cv: sp.cv, x: px - sp.ox * 1.3, y: py - sp.oy * 1.3, w: sp.cv.width * 1.3, h: sp.cv.height * 1.3, base: py + 14 * 1.3 };
      }
    }
    return null;
  }
  /* the stack of boards you carry from machine to machine (coloured like the wood on the bench) */
  const WOOD_COL = { softwood: ["#e4c48e", "#c9a46a"], hardwood: ["#b07a4a", "#8a5a34"] };
  function drawCarriedBoards(ctx, state) {
    const lid = state.jobProgress && state.jobProgress.lumberAssigned;
    const l = (ACM.LUMBER || []).find((q) => q.id === lid) || {};
    const [c1, c2] = WOOD_COL[l.hardwood ? "hardwood" : "softwood"];
    const bob = ACM.ArtSprites.gait ? ACM.ArtSprites.gait(player.frame).bob : 0;
    const side = player.facing === "left" ? -1 : player.facing === "right" ? 1 : 0;
    const x = Math.round(player.x - 28 + side * 4), y = Math.round(player.y - 60 + bob * 1.3);   // resting on the raised hands
    ctx.fillStyle = "#2a1a0e"; ctx.fillRect(x - 2, y - 12, 60, 19);          // dark outline so the boards read against the floor
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i % 2 ? c2 : c1; ctx.fillRect(x, y - i * 5, 56, 5);
      ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.fillRect(x, y - i * 5 + 4, 56, 1);
      ctx.fillStyle = "rgba(255,255,255,0.22)"; ctx.fillRect(x + 3 + i * 9, y - i * 5 + 1, 14, 1);
    }
  }
  /* the burned house shows the pieces restored so far (1-5), then the whole house once Nell's magic has run (6) */
  function legacyStage(state) {
    const sg = state.story || {};
    if (M.legacy) M.legacy.restored = !!sg.restored;
    if (sg.restored && !yardRestored) restoreYard();
    return sg.restored ? 6 : sg.stage || 0;
  }
  /* once the house is whole, the scorched yard grows back to grass and the charred logs and the warning sign go */
  let yardRestored = false;
  function restoreYard() {
    yardRestored = true;
    for (let ty = 37; ty <= 49; ty++) for (let tx = 74; tx <= 88; tx++) { const k = ty * M.W + tx; if (M.tiles[k] === M.TYPE.SCORCH) M.tiles[k] = M.TYPE.GRASS; }
    const gone = M.props.filter((p) => p.kind === "charlog" || (p.kind === "sign" && /UNSAFE/i.test(p.text || "")));
    gone.forEach((p) => { M.blocked[p.ty * M.W + p.tx] = 0; M.props.splice(M.props.indexOf(p), 1); });
    for (let i = statics.length - 1; i >= 0; i--) if (statics[i].k === "prop" && gone.includes(statics[i].p)) statics.splice(i, 1);
    const st = M.stations.find((s) => s.id === "legacy_house");
    if (st) { st.shortLabel = "Family House"; st.prompt = "The family house, made whole again by Nell's magic and your five heritage pieces. Step inside."; }
    if (AW.forgetGround) AW.forgetGround();
  }
  const edgeLight = (ctx, cv, x, y) => { if (atm && ACM.Atmos && GFX() === "full") ACM.Atmos.rim(ctx, cv, x, y, atm); };

  /* the morning after the voyage: clothes darker, damp with sea water */
  const wetCache = {};
  function wetLook(app) {
    app = app || {};
    const k = [app.skin, app.hair, app.shirt, app.apron].join("|");
    if (wetCache[k]) return wetCache[k];
    const dk = (h, f) => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ""); if (!m) return h; const n = parseInt(m[1], 16); const q = (v, b) => Math.round(v * f + b * (1 - f)); return "#" + [q((n >> 16) & 255, 20), q((n >> 8) & 255, 30), q(n & 255, 55)].map((v) => v.toString(16).padStart(2, "0")).join(""); };
    return (wetCache[k] = Object.assign({}, app, { shirt: dk(app.shirt || "#a83232", 0.72), apron: dk(app.apron || "#6b4423", 0.75), hair: dk(app.hair || "#3b2618", 0.8) }));
  }

  function drawEntity(ctx, e, state, season) {
    switch (e.k) {
      case "ntree": {
        const t = e.t;
        const cv = AW.getTree(t.type, season, t.variant, 2);
        ctx.drawImage(cv, t.tx * T - 16, t.ty * T + 30 - 92); edgeLight(ctx, cv, t.tx * T - 16, t.ty * T + 30 - 92);
        break;
      }
      case "wtree": {
        const t = e.t;
        const variant = Math.floor(M.hash(t.tx, t.ty, 6) * 3);
        const cv = AW.getTree(t.type, season, variant, Math.max(0, Math.min(2, t.stage || 0)));
        ctx.drawImage(cv, t.tx * T - 16, t.ty * T + 30 - 92); edgeLight(ctx, cv, t.tx * T - 16, t.ty * T + 30 - 92);
        break;
      }
      case "stump": AW.drawScenery(ctx, { kind: "stump", tx: e.tx, ty: e.ty, v: 0 }, season); break;
      case "ptree": {
        const t = e.t;
        const cv = plantedSprite(t, season);
        ctx.drawImage(cv, t.tx * T - 16, t.ty * T + 30 - 92); edgeLight(ctx, cv, t.tx * T - 16, t.ty * T + 30 - 92);
        if ((t.stage || 0) >= 2) AW.drawReadyMark(ctx, t.tx, t.ty, tick);
        else if (ACM.Daily && ACM.Daily.treeOverlay) ACM.Daily.treeOverlay(ctx, t, tick);
        break;
      }
      case "scen": AW.drawScenery(ctx, e.s, season); break;
      case "prop": AW.drawProp(ctx, e.p, season, tick); break;
      case "bld": {
        const sp = AB.getSprite(e.b, season, e.b.kind === "legacy" ? legacyStage(state) : 0);
        ctx.drawImage(sp.cv, e.b.x * T - sp.ox, e.b.y * T - sp.oy); edgeLight(ctx, sp.cv, e.b.x * T - sp.ox, e.b.y * T - sp.oy);
        break;
      }
      case "home": {
        const stage = state.homeStage || 0;
        const sp = AB.getSprite(M.home, season, stage);
        ctx.drawImage(sp.cv, M.home.x * T - sp.ox, M.home.y * T - sp.oy); edgeLight(ctx, sp.cv, M.home.x * T - sp.ox, M.home.y * T - sp.oy);
        break;
      }
      case "furn": AB.drawFurniture(ctx, e.f); break;
      case "custom": e.draw(ctx); break;
      case "mach": AB.drawMachine(ctx, e.m); break;
      case "npc": {
        const n = e.n;
        const fr = n.walking ? n.frame || 1 : 0;
        ACM.ArtSprites.drawCharacter(ctx, n.px, n.py - 18, n.def.appearance, 1.3, fr, n.face, npcGear(n, state));
        if (outdoorWinter(state) && GFX() !== "off") drawBreath(ctx, n.px + (n.face === "left" ? -4 : n.face === "right" ? 4 : 0), n.py - 32, n.face, NPC_DEFS.indexOf(n.def) + 1);
        const b = !n.goingHome && handlers.npcBubble && handlers.npcBubble(n.id);
        if (b) AW.drawNpcBubble(ctx, n.px, n.py - 52, tick, b);
        // evening chatter in the square: neighbours take turns talking (little puffs beside their heads)
        if (n.phase === "evening" && !n.walking && AW.drawChatPuff) {
          const k = NPC_DEFS.indexOf(n.def), cyc = (tick + k * 173) % 520;
          if (cyc < 150) AW.drawChatPuff(ctx, n.px + (n.face === "left" ? -14 : 14), n.py - 40, tick, n.face === "left" ? -1 : 1);
        }
        break;
      }
      case "ghost": AW.drawGhost(ctx, e.x, e.y, tick, e.fade); break;
      case "forage": AW.drawForage(ctx, e.f, e.item, tick); break;
      case "rabbit": AW.drawRabbit(ctx, e.r, season); break;
      case "player": {
        const gear = {
          safety_glasses: (state.ownedTools || []).includes("safety_glasses"),
          ear_muffs: (state.ownedTools || []).includes("ear_muffs")
        };
        const hk = (state.slots || [])[state.sel || 0];
        const carrying = !scene && !!(ACM.Minigames && ACM.Minigames.nextMillStep && ACM.Minigames.nextMillStep(ACM.Game)) && inWorkshop();
        const held = !carrying && hk && hk.indexOf("tool:") === 0 && ACM.Icons ? ACM.Icons.get(hk) : null;   // hands are full while carrying
        if (held && player.facing === "up") ctx.drawImage(held, Math.round(player.x + 4), Math.round(player.y - 32), 20, 20);
        const wet = state.saltwater != null && state.saltwater === state.dayCount;
        if (carrying) gear.carry = true;                       // both hands up, holding the boards over the head
        ACM.ArtSprites.drawCharacter(ctx, player.x, player.y - 19, wet ? wetLook(state.appearance) : state.appearance, 1.3, player.frame, player.facing, gear);
        if (carrying) drawCarriedBoards(ctx, state);
        if (outdoorWinter(state) && GFX() !== "off") drawBreath(ctx, player.x + (player.facing === "left" ? -4 : player.facing === "right" ? 4 : 0), player.y - 33, player.facing, 0);
        if (wet) {
          // the odd drop of sea water falling from the hem
          for (let k = 0; k < 2; k++) {
            const ph = ((tick + k * 37) % 70) / 70;
            if (ph < 0.5) { ctx.fillStyle = "rgba(170,215,240,0.85)"; ctx.fillRect(Math.round(player.x - 6 + k * 10), Math.round(player.y - 6 + ph * 14), 1, 2); }
          }
        }
        if (held && player.facing !== "up") {
          const hx = player.facing === "left" ? -24 : player.facing === "right" ? 6 : 8;
          const bob = ACM.ArtSprites.gait ? ACM.ArtSprites.gait(player.frame).bob : 0;
          // the icons point their working end one way (axe bit and hammer face to the right, saw blades to the
          // left); mirror the tool so its working end always points the way the player is facing
          const pointsLeft = HELD_POINTS_LEFT.has(hk.slice(5));
          const flip = (player.facing === "left" && !pointsLeft) || (player.facing === "right" && pointsLeft);
          const dx = Math.round(player.x + hx), dy = Math.round(player.y - 24 + bob);
          ctx.save(); ctx.imageSmoothingEnabled = false;
          if (flip) { ctx.translate(dx + 20, dy); ctx.scale(-1, 1); ctx.drawImage(held, 0, 0, 20, 20); }
          else ctx.drawImage(held, dx, dy, 20, 20);
          ctx.restore();
        }
        break;
      }
    }
  }

  // tool icons drawn with their working end on the left (handles on the right)
  const HELD_POINTS_LEFT = new Set(["crosscut_saw", "back_saw", "japanese_back_saw", "recip_saw", "brad_nailer", "circular_saw"]);

  /* Repaired things sparkle, always: a steady shower of little pixel stars, each growing and fading at its own
     spot around the object. Freshly repaired things (first 3 days) get a few extra. */
  function drawSparkles(ctx, x, y, w, h, seed, fresh) {
    const n = fresh ? 9 : 7;
    for (let i = 0; i < n; i++) {
      const period = 56 + (i * 17 + seed * 11) % 36;
      const t = (tick + seed * 31 + i * 53) % period, life = 44;
      if (t > life) continue;
      const k = Math.sin((t / life) * Math.PI);                                    // 0 -> 1 -> 0
      const cyc = Math.floor((tick + seed * 31 + i * 53) / period);
      const hx = ((seed * 73 + i * 151 + cyc * 97) % 1000) / 1000, hy = ((seed * 37 + i * 211 + cyc * 61) % 1000) / 1000;
      const sx = Math.round(x + hx * w), sy = Math.round(y + hy * h), arm = Math.round(k * 5);
      ctx.fillStyle = "rgba(255,226,120," + (0.35 * k).toFixed(2) + ")"; ctx.fillRect(sx - 2, sy - 2, 5, 5);   // soft glow
      ctx.fillStyle = "rgba(255,240,170," + (0.6 + 0.4 * k).toFixed(2) + ")";
      ctx.fillRect(sx - arm, sy, arm * 2 + 1, 1); ctx.fillRect(sx, sy - arm, 1, arm * 2 + 1);
      ctx.fillStyle = "#ffffff"; ctx.fillRect(sx, sy, 1, 1); if (k > 0.4) { ctx.fillRect(sx - 1, sy, 3, 1); ctx.fillRect(sx, sy - 1, 1, 3); }
      if (k > 0.6) { ctx.fillStyle = "rgba(255,255,255,0.6)"; ctx.fillRect(sx - 1, sy - 1, 1, 1); ctx.fillRect(sx + 1, sy + 1, 1, 1); ctx.fillRect(sx + 1, sy - 1, 1, 1); ctx.fillRect(sx - 1, sy + 1, 1, 1); }
    }
  }
  function repairSparkles(ctx, things) {
    if (!ACM.Repairs) return;
    things.forEach((t, i) => {
      if (!t.fix || !ACM.Repairs.fixed(t.fix)) return;
      const age = ACM.Repairs.age(t.fix);
      drawSparkles(ctx, t.x, t.y, t.w, t.h, i + 3, age != null && age <= 3);
    });
  }

  /* Now and then Nell shows herself: she fades in among the ruins of the family house, or between the trees of the
     southern woods, lingers 6-11 seconds and fades away. A rare sight: every 2-3 minutes of real time by day, about
     every half minute in the evening (when she favours the woods). Timed by the real clock, so frame rate doesn't
     matter, and only where you can see it. */
  const WISP_DAY = [120000, 180000], WISP_EVE = [25000, 35000], WISP_LIFE = [6000, 11000];
  const between = (r) => r[0] + Math.random() * (r[1] - r[0]);
  let wisp = null, nextWisp = performance.now() + between(WISP_DAY);
  function ghostWisp(state, vx0, vx1, vy0, vy1, atGate) {
    const now = performance.now(), hr = (state.timeMin / 60) % 24, evening = hr >= 17 || hr < 5.5;
    const inV = (x, y) => x > vx0 + 24 && x < vx1 - 24 && y > vy0 + 50 && y < vy1 - 8;
    if (wisp) {
      const age = now - wisp.t0, k = age / wisp.life;
      if (k >= 1) { wisp = null; nextWisp = now + between(evening ? WISP_EVE : WISP_DAY); return null; }
      const fade = Math.min(1, Math.min(k, 1 - k) * 5);                       // fade in over the first fifth, out over the last
      return { x: wisp.x + Math.sin(age / 1500) * 6, y: wisp.y, fade, ruins: wisp.ruins };
    }
    if (evening && nextWisp - now > WISP_EVE[1]) nextWisp = now + between(WISP_EVE);   // evening falls: don't sit out a daytime wait
    if (now < nextWisp) return null;
    const spots = [];
    for (let i = 0; i < 6 && !atGate; i++) {                                   // ruins of the family house (yard inside the fence)
      const x = (73.5 + Math.random() * 15) * T, y = (40 + Math.random() * 8.5) * T;
      if (inV(x, y)) { spots.push({ x, y, w: 1, ruins: true }); break; }
    }
    for (let i = 0; i < 10; i++) {                                             // the woods along the south edge of the map
      const x = (4 + Math.random() * 88) * T, y = (59 + Math.random() * 3.5) * T;
      if (inV(x, y)) { spots.push({ x, y, w: evening ? 3 : 1 }); break; }
    }
    if (!spots.length) { nextWisp = now + 2000; return null; }                 // nowhere in view: look again in a couple of seconds
    let r = Math.random() * spots.reduce((a, b) => a + b.w, 0), pick = spots[0];
    for (const sp of spots) { r -= sp.w; if (r <= 0) { pick = sp; break; } }
    wisp = { x: pick.x, y: pick.y, t0: now, life: between(WISP_LIFE), ruins: !!pick.ruins };
    return null;
  }

  function renderScene(ctx, state) {
    const AI = ACM.ArtInteriors, def = scene.def;
    const hour = (state.timeMin / 60) % 24;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#140d08";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.save();
    ctx.scale(scene.zoom || 1, scene.zoom || 1);
    ctx.translate(-camera.x, -camera.y);
    ctx.drawImage(AI.getBackground(def, AI.hourKey(hour)), 0, 0);
    const list = [];
    def.objs.forEach((o) => { if (o.t !== "rug" && o.t !== "braided_rug" && !o.wall) list.push({ k: "iobj", by: (o.y + o.h) * T - 2, o }); });
    if (scene.npc) list.push({ k: "npc", by: scene.npc.py, n: scene.npc });
    if (scene.id === "legacy") list.push({ k: "ghost", by: 5 * T, x: 10 * T, y: 5 * T });
    list.push({ k: "player", by: player.y });
    list.sort((a, b) => a.by - b.by);
    for (let i = 0; i < list.length; i++) {
      if (list[i].k === "iobj") AI.drawObject(ctx, list[i].o, tick);
      else drawEntity(ctx, list[i], state, state.season || "Spring");
    }
    repairSparkles(ctx, def.objs.filter((o) => o.fix).map((o) => ({ fix: o.fix, x: o.x * T, y: o.y * T - (o.wall ? 0 : 14), w: o.w * T, h: o.h * T + (o.wall ? 0 : 14) })));
    // evening dimness with warm lamp pools
    const night = hour >= 20 || hour < 5.5, dusk = hour >= 17.5 && hour < 20;
    if (night || dusk) {
      ctx.fillStyle = night ? "rgba(14,10,34,0.30)" : "rgba(60,30,10,0.14)";
      ctx.fillRect(0, 0, def.w * T, def.h * T);
    }
    ctx.globalCompositeOperation = "lighter";
    if (GFX() !== "off") def.objs.filter((o) => o.t === "lamp" || o.t === "lantern" || o.t === "hearth").forEach((o) => {
      const g = ctx.createRadialGradient(o.x * T + 16, o.y * T + 14, 4, o.x * T + 16, o.y * T + 14, 110);
      g.addColorStop(0, "rgba(255,200,110," + (night ? 0.38 : 0.2) + ")"); g.addColorStop(1, "rgba(255,200,110,0)");
      ctx.fillStyle = g; ctx.fillRect(o.x * T - 100, o.y * T - 100, 230, 230);
    });
    ctx.globalCompositeOperation = "source-over";
    if (activeStation) AW.drawStationMarker(ctx, activeStation, tick);
    ctx.restore();
    { // the goal arrow indoors: at what you came in for, or at the door if your goal is outside
      const z = scene.zoom || 1, goals = resolveGoal();
      if (goals && AW.drawGoalArrow) goals.forEach((g) => AW.drawGoalArrow(ctx, g, { x: camera.x * z, y: camera.y * z, wz: z }, VIEW_W, VIEW_H, player));
    }
    ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(24,15,9,0.8)"; ctx.fillRect(10, 62, ctx.measureText(def.name).width + 20, 22);
    ctx.fillStyle = "#ffe9b0"; ctx.fillText(def.name, 20, 77);
    AW.drawClockAndEnergy(ctx, state, VIEW_W, VIEW_H);
    if (fade > 0) { ctx.fillStyle = "rgba(0,0,0," + fade + ")"; ctx.fillRect(0, 0, VIEW_W, VIEW_H); }
  }

  /* an outdoor area (the trail, the lookoff): ground and scenery from ACM.Trail, y-sorted with the player and any
     neighbour, then the hour's light, the clock and the area's name */
  function renderArea(ctx, state) {
    const TR = ACM.Trail, def = scene.def, season = state.season || "Spring", gfx = GFX();
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#1d2a1a"; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.save();
    ctx.scale(WZ, WZ);
    ctx.translate(-camera.x, -camera.y);
    TR.drawUnder(ctx, scene.id, state, camera, VW, VH, tick);
    if (player.dest) {
      const r = 7 + Math.sin(tick * 0.2) * 2;
      ctx.strokeStyle = "#fef08a"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(player.dest.x, player.dest.y + 4, r, 0, Math.PI * 2); ctx.stroke();
    }
    const vx0 = camera.x - 60, vx1 = camera.x + VW + 60, vy0 = camera.y - 40, vy1 = camera.y + VH + 110;
    const list = TR.entities(scene.id, state, tick).filter((e) => e.by > vy0 && e.by - 140 < vy1 && (e.x == null || (e.x > vx0 - 120 && e.x < vx1 + 120)));
    if (scene.npc) list.push({ k: "npc", by: scene.npc.py, n: scene.npc });
    list.push({ k: "player", by: player.y });
    list.sort((a, b) => a.by - b.by);
    for (let i = 0; i < list.length; i++) drawEntity(ctx, list[i], state, season);
    TR.drawOver(ctx, scene.id, state, camera, VW, VH, tick);
    if (activeStation) AW.drawStationMarker(ctx, activeStation, tick);
    ctx.restore();
    const sky = AW.skyAt(state.timeMin, state.weather);
    if (sky.a > 0.015) {
      const lights = TR.lights(scene.id, state).filter((l) => l.x > camera.x - 200 && l.x < camera.x + VW + 200 && l.y > camera.y - 200 && l.y < camera.y + VH + 200);
      lights.push({ x: player.x, y: player.y - 12, r: 95, k: 0.55, warm: true });
      ctx.save(); ctx.scale(WZ, WZ);
      AW.drawLighting(ctx, state, camera.x, camera.y, VW, VH, lights, TR.panes(scene.id, state), gfx);
      ctx.restore();
    }
    if (TR.drawScreen) TR.drawScreen(ctx, scene.id, state, VIEW_W, VIEW_H, tick);
    { const goals = resolveGoal(); if (goals && AW.drawGoalArrow) goals.forEach((g) => AW.drawGoalArrow(ctx, g, { x: camera.x * WZ, y: camera.y * WZ, wz: WZ }, VIEW_W, VIEW_H, player)); }
    ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(24,15,9,0.8)"; ctx.fillRect(10, 62, ctx.measureText(def.name).width + 20, 22);
    ctx.fillStyle = "#ffe9b0"; ctx.fillText(def.name, 20, 77);
    AW.drawClockAndEnergy(ctx, state, VIEW_W, VIEW_H);
    if (fade > 0) { ctx.fillStyle = "rgba(0,0,0," + fade + ")"; ctx.fillRect(0, 0, VIEW_W, VIEW_H); }
  }

  function render(ctx, state) {
    ctx.setTransform(RS, 0, 0, RS, 0, 0);                                            // view space -> canvas pixels
    if (scene && scene.area) { atm = null; renderArea(ctx, state); return; }
    if (scene) { atm = null; renderScene(ctx, state); return; }
    const season = state.season || "Spring";
    const gfx = GFX();
    const AT = gfx === "off" ? null : ACM.Atmos;                                     // No Effects: no grade, shadows, glow or motes
    atm = AT ? AT.at(state) : null;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    ctx.save();
    ctx.scale(WZ, WZ);
    ctx.translate(-camera.x, -camera.y);

    const ground = AW.ensureGround ? AW.ensureGround(season, camera.x, camera.y, VW, VH) : AW.getGround(season);
    ctx.drawImage(ground, camera.x, camera.y, VW, VH, camera.x, camera.y, VW, VH);
    if (AW.warmGround) AW.warmGround(season, camera.x + VW / 2, camera.y + VH / 2, 1);
    { const wk = AW.getWorkshop(season, ACM.Workshop ? ACM.Workshop.zones(curState) : { west: true, east: true }); ctx.drawImage(wk.cv, wk.x, wk.y); }
    if (ACM.Daily && ACM.Daily.drawFloor) ACM.Daily.drawFloor(ctx, state, tick);   // sawdust on the shop floor
    drawPrints(ctx);                                                                  // footprints in sand and snow
    if (ACM.Trail) ACM.Trail.drawWorldGround(ctx, state, tick, M.stations);         // fast-travel rings
    if (gfx !== "off") AW.drawWaterShimmer(ctx, camera.x, camera.y, tick, VW, VH);
    if (atm) AT.water(ctx, camera, VW, VH, atm, tick);

    // walk destination marker
    if (player.dest) {
      const r = 7 + Math.sin(tick * 0.2) * 2;
      ctx.strokeStyle = "#fef08a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(player.dest.x, player.dest.y + 4, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // plant cursor
    const sapId = handlers.getPlantSapling && handlers.getPlantSapling();
    let plantLabel = null;
    if (sapId) {
      const ft = frontTile();
      const c = hover.active && hover.tx >= 0 ? { tx: hover.tx, ty: hover.ty } : ft;
      const ok = handlers.canPlant ? handlers.canPlant(c.tx, c.ty).ok : false;
      const inReach = tileDistPx(c.tx, c.ty) <= REACH;
      AW.drawTileCursor(ctx, c.tx, c.ty, ok && inReach);
      plantLabel = handlers.getPlantLabel ? handlers.getPlantLabel() : "Planting";
    }

    // collect visible entities
    const vx0 = camera.x, vx1 = camera.x + VW, vy0 = camera.y, vy1 = camera.y + VH;
    const list = [];
    for (let i = 0; i < statics.length; i++) {
      const e = statics[i];
      if (e.x1 < vx0 || e.x0 > vx1 || e.y1 < vy0 || e.y0 > vy1) continue;
      if (e.k === "ntree" && felled[e.t.ty * W + e.t.tx] != null) continue;
      if (e.k === "scen" && e.s.kind === "stump" && clearedStump(e.s.ty * W + e.s.tx)) continue;
      list.push(e);
    }
    Object.keys(felled).forEach((ks) => {
      const k = Number(ks), tx = k % W, ty = (k / W) | 0;
      if (tx * T + 32 < vx0 || tx * T > vx1 || ty * T + 34 < vy0 || ty * T > vy1) return;
      if (!treeAt.has(k) && !clearedStump(k)) list.push({ k: "stump", by: ty * T + 24, tx, ty });
    });
    (state.wild || []).forEach((t) => {
      if (t.tx * T + 48 < vx0 || t.tx * T - 16 > vx1 || t.ty * T + 34 < vy0 || t.ty * T - 62 > vy1) return;
      list.push({ k: "wtree", by: t.ty * T + 30, t });
    });
    npcs.forEach((n) => { if (!n.hidden) list.push({ k: "npc", by: n.py, n }); });
    M.forage.forEach((f) => {
      if (f.tx * T + 36 < vx0 || f.tx * T > vx1 || f.ty * T + 34 < vy0 || f.ty * T > vy1 || treeAt.has(f.i)) return;
      const item = ACM.Forage.available(state, f);
      if (f.kind === "mushroom" && !item) return;
      list.push({ k: "forage", by: f.ty * T + 26, f, item });
    });
    (state.trees || []).forEach((t) => {
      if (!t || typeof t.tx !== "number") return;
      if (t.tx * T + 48 < vx0 || t.tx * T - 16 > vx1 || t.ty * T + 34 < vy0 || t.ty * T - 62 > vy1) return;
      list.push({ k: "ptree", by: t.ty * T + 30, t });
    });
    list.push({ k: "home", by: (state.homeStage || 0) >= 3 ? (M.home.y + M.home.h) * T : (M.home.y + 1) * T });   // an unbuilt plot lies flat: you walk over it
    M.machines.forEach((m) => {
      if ((state.ownedTools || []).includes(m.tool)) list.push({ k: "mach", by: (m.y + m.h) * T, m });
    });
    liveRabbits().forEach((r) => {
      if (r.x > vx0 - 40 && r.x < vx1 + 40 && r.y > vy0 - 40 && r.y < vy1 + 40) list.push({ k: "rabbit", by: r.y, r });
    });
    if (ACM.Daily && ACM.Daily.entities) ACM.Daily.entities(state, list, tick);   // drying stack, broom, dust haze, tag-outs
    workshopLamps(ACM.Workshop ? ACM.Workshop.zones(state) : null).forEach((l) => { if (l.x > vx0 - 40 && l.x < vx1 + 40 && l.y > vy0 - 40 && l.y < vy1 + 60) list.push({ k: "custom", by: 1e6 - 1, draw: (c) => drawHangingLamp(c, l.x, l.y) }); });
    { // one ghost at a time: her evening spot by the gate, or a passing sighting (never both at the house)
      const sg = state.story, hr = (state.timeMin / 60) % 24, atGate = !!(sg && sg.met && sg.stage < 5 && (hr >= 17.5 || hr < 6));
      const g = ghostWisp(state, vx0, vx1, vy0, vy1, atGate);
      if (g) list.push({ k: "ghost", by: g.y, x: g.x, y: g.y, fade: g.fade });
      if (atGate && !(g && g.ruins)) list.push({ k: "ghost", by: 1e6, x: 76.5 * T, y: 47.5 * T });
    }
    (M.treasure || []).forEach((q) => {
      const x = q.tx * T, y = q.ty * T;
      if (x < vx0 - 40 || x > vx1 + 40 || y < vy0 - 40 || y > vy1 + 40 || !treasureShown(state, q)) return;
      list.push({ k: "custom", by: y + 26, draw: (c) => {
        // a soft golden glow on the ground that breathes, the mushrooms, then a shower of sparkles around them
        const pulse = 0.5 + 0.5 * Math.sin(tick * 0.06 + q.tx);
        c.fillStyle = `rgba(255,214,90,${(0.16 + 0.12 * pulse).toFixed(3)})`;
        c.beginPath(); c.ellipse(x + 16, y + 24, 22 + pulse * 3, 9 + pulse, 0, 0, Math.PI * 2); c.fill();
        AW.drawForage(c, { kind: "mushroom", tx: q.tx, ty: q.ty, v: 1 }, "chanterelle", tick);
        drawSparkles(c, x - 6, y - 8, 44, 36, 11 + q.tx, true);
      } });
    });
    if (state.season === "Winter") SNOWMEN.forEach(([tx, ty, v]) => {
      const x = tx * T + 16, y = ty * T + 26;
      if (!treeAt.has(ty * W + tx) && x > vx0 - 40 && x < vx1 + 40 && y > vy0 - 10 && y < vy1 + 70) list.push({ k: "custom", by: y, draw: (c) => AW.drawSnowman(c, x, y, v) });
    });
    { const f = festive(state), P = PLAZA_FX; if (f > 0 && P.x1 > vx0 - 40 && P.x0 < vx1 + 40 && P.y1 > vy0 - 20 && P.y0 - 90 < vy1) list.push({ k: "custom", by: 1e6 - 2, draw: (c) => AW.drawFestoon(c, tick, P.x0, P.y0, P.x1, P.y1, f) }); }
    if (ACM.Trail && M.trailBar && M.trailBar.length) {                               // the barricade across the closed Split trail
      const b0 = M.trailBar[0], bx = b0[0] * T, by = b0[1] * T;
      if (bx > vx0 - 80 && bx < vx1 + 80 && by > vy0 - 60 && by < vy1 + 60) list.push({ k: "custom", by: by + 26, draw: (c) => ACM.Trail.drawBarrier(c, state, bx, by, M.trailBar.length) });
    }
    list.push({ k: "player", by: player.y });
    list.sort((a, b) => a.by - b.by);
    if (atm) {
      const items = [];
      for (let i = 0; i < list.length; i++) { const it = spriteOf(list[i], state, season); if (it) items.push(it); }
      AT.castShadows(ctx, items, camera, VW, VH, atm);
      if (gfx === "full") AT.reflections(ctx, items, camera, VW, VH, atm);
    }
    for (let i = 0; i < list.length; i++) drawEntity(ctx, list[i], state, season);
    // A clue for the money mushrooms: until a cache is dug up, the treetops over it shimmer all the time (drawn above the
    // trees, so it shows from a distance). Three overlapping sets of sparkles, so some are always lit, over a soft golden
    // glow that breathes. Not in winter, when the mushrooms aren't up.
    if (state.season !== "Winter") (M.treasure || []).forEach((q) => {
      if (state.treasure && state.treasure[q.id]) return;
      const cx = q.tx * T + 16, cy = q.ty * T - 20;
      if (cx < vx0 - 80 || cx > vx1 + 80 || cy < vy0 - 80 || cy > vy1 + 100) return;
      const pulse = 0.5 + 0.5 * Math.sin(tick * 0.05 + q.tx);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = `rgba(255,200,80,${(0.16 + 0.1 * pulse).toFixed(3)})`;
      ctx.beginPath(); ctx.ellipse(cx, cy, 44 + pulse * 6, 34 + pulse * 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(255,226,130,${(0.16 + 0.12 * pulse).toFixed(3)})`;
      ctx.beginPath(); ctx.ellipse(cx, cy, 24 + pulse * 4, 18 + pulse * 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      drawSparkles(ctx, cx - 40, cy - 46, 80, 84, 17 + q.tx, true);
      drawSparkles(ctx, cx - 30, cy - 36, 60, 70, 59 + q.ty * 3 + q.tx, true);
      drawSparkles(ctx, cx - 46, cy - 30, 92, 64, 101 + q.tx * 2, true);
    });
    repairSparkles(ctx, M.props.filter((p) => p.fix && p.tx * T + 48 > vx0 && p.tx * T - 16 < vx1 && p.ty * T + 32 > vy0 && p.ty * T - 48 < vy1)
      .map((p) => ({ fix: p.fix, x: p.tx * T - 6, y: p.ty * T - 30, w: 44, h: 50 })));

    // chimney smoke
    if (gfx !== "off") M.buildings.forEach((b, i) => {
      const cp = AB.chimneyPoint(b, 0);
      if (cp && cp.x > vx0 - 40 && cp.x < vx1 + 40 && cp.y > vy0 - 80 && cp.y < vy1 + 40) AW.drawSmoke(ctx, cp.x, cp.y, tick, i);
    });
    if ((state.homeStage || 0) >= 4 && gfx !== "off") {
      const cp = AB.chimneyPoint(M.home, state.homeStage);
      if (cp) AW.drawSmoke(ctx, cp.x, cp.y, tick, 9);
    }

    // chopping progress above trees being felled
    if (state.chops) Object.keys(state.chops).forEach((ks) => {
      const k = Number(ks), tx = k % W, ty = (k / W) | 0, ti = treeInfoAt(tx, ty);
      if (!ti || tx * T < vx0 - 40 || tx * T > vx1 + 40 || ty * T < vy0 - 80 || ty * T > vy1 + 40) return;
      const need = ({ pine: 6, cedar: 7, birch: 7, maple: 9, oak: 10, cherry: 9, walnut: 11 })[ti.type] || 7;
      const f = Math.min(1, state.chops[k] / need), bx = tx * T + 2, by = ty * T - 30;
      ctx.fillStyle = "rgba(20,12,6,0.8)"; ctx.fillRect(bx - 1, by - 1, 30, 7);
      ctx.fillStyle = "#e8b84a"; ctx.fillRect(bx, by, Math.round(28 * f), 5);
    });
    bursts.forEach((b) => { ctx.fillStyle = b.col; ctx.fillRect(Math.round(b.x), Math.round(b.y), b.s, b.s); });
    if (gfx !== "off") drawPuffs(ctx);                                               // dust puffs and rain splashes at footfalls
    if (atm && gfx === "full") AT.sky(ctx, camera, VW, VH, atm, tick);               // cloud shadows and fog banks
    if (activeStation) AW.drawStationMarker(ctx, activeStation, tick);
    ctx.restore();
    if (atm) AT.grade(ctx, VIEW_W, VIEW_H, atm, tick, gfx === "lite");

    // day / night lighting (screen space)
    const sky = AW.skyAt(state.timeMin, state.weather);
    if (sky.a > 0.015 || (atm && atm.glow > 0.03)) {
      const lights = [];
      const panes = [];
      const inView = (x, y, r) => x > vx0 - r && x < vx1 + r && y > vy0 - r && y < vy1 + r;
      LAMPS.forEach((l) => { const x = l.tx * T + 16, y = l.ty * T - 14; if (inView(x, y, 150)) lights.push({ x, y, r: 130, k: 1, warm: true }); });
      if (festive(state) > 0) {                                                       // the patio lights glow over the square
        const P = PLAZA_FX, cx = (P.x0 + P.x1) / 2, cy = (P.y0 + P.y1) / 2 - 40;
        [[cx, cy, 120], [P.x0 + 60, P.y0 - 30, 80], [P.x1 - 60, P.y0 - 30, 80], [P.x0 + 60, P.y1 - 50, 80], [P.x1 - 60, P.y1 - 50, 80]].forEach(([x, y, r]) => { if (inView(x, y, r)) lights.push({ x, y, r, k: 0.85, warm: true }); });
      }
      // the workshop is open to the sky: light it warmly like a lamplit shop floor
      [[10, 9], [21, 9], [8, 8], [16, 13], [24, 8], [14, 6]].forEach(([tx, ty]) => {
        const x = tx * T + 16, y = ty * T + 16;
        if (inView(x, y, 190)) lights.push({ x, y, r: 175, k: 0.95, warm: true });
      });
      M.buildings.forEach((b) => AB.windowRects(b, 0).forEach((r, i) => {
        if (r.x > vx1 + 80 || r.x < vx0 - 80 || r.y > vy1 + 80 || r.y < vy0 - 80) return;
        panes.push(r);
        if (i % 2 === 0) lights.push({ x: r.x + r.w / 2, y: r.y + r.h + 10, r: 62, k: 0.8, warm: true });
      }));
      const hs = state.homeStage || 0;
      AB.windowRects(M.home, hs).forEach((r) => {
        if (r.x > vx1 + 80 || r.x < vx0 - 80 || r.y > vy1 + 80 || r.y < vy0 - 80) return;
        panes.push(r);
        lights.push({ x: r.x + r.w / 2, y: r.y + r.h + 10, r: 70, k: 0.9, warm: true });
      });
      lights.push({ x: player.x, y: player.y - 12, r: 95, k: 0.55, warm: true });
      if (atm) { ctx.save(); ctx.scale(WZ, WZ); ctx.translate(-camera.x, -camera.y); AT.glow(ctx, panes, camera, atm); ctx.restore(); }
      if (sky.a > 0.015) {
        ctx.save(); ctx.scale(WZ, WZ);
        AW.drawLighting(ctx, state, camera.x, camera.y, VW, VH, lights, panes, gfx);
        ctx.restore();
        // the patio bulbs and lanterns shine through the dark (drawn again on top, glow only)
        const f = festive(state), P = PLAZA_FX;
        if (f > 0 && P.x1 > vx0 - 40 && P.x0 < vx1 + 40 && P.y1 > vy0 - 20 && P.y0 - 90 < vy1) {
          ctx.save(); ctx.scale(WZ, WZ); ctx.translate(-camera.x, -camera.y);
          AW.drawFestoon(ctx, tick, P.x0, P.y0, P.x1, P.y1, f * Math.min(1, sky.a * 2.2), true);
          ctx.restore();
        }
      }
    }
    drawWorkshopLight(ctx, state);
    if (atm) AT.motes(ctx, VIEW_W, VIEW_H, { x: camera.x * WZ, y: camera.y * WZ }, atm, tick, gfx === "lite" ? 0.5 : 1);

    AW.drawOverlay(ctx, state, gfx === "off" ? [] : gfx === "lite" ? particles.slice(0, 26) : particles, liveBirds(), player, M.stations, VIEW_W, VIEW_H, plantLabel, { x: camera.x * WZ, y: camera.y * WZ, wz: WZ }, chaser, resolveGoal(), gfx);
    if (fade > 0) { ctx.fillStyle = "rgba(0,0,0," + fade + ")"; ctx.fillRect(0, 0, VIEW_W, VIEW_H); }
  }

  function getActiveStation() { return activeStation; }

  return {
    init,
    update,
    render,
    getActiveStation,
    clearKeys,
    focusGameCanvas,
    getPlayerTile: playerTile,
    treeInfoAt,
    wouldTrap,
    rescue,
    spawnBurst,
    startChase,
    isChasing: () => !!chaser,
    inShelter,
    clearChase: () => { chaser = null; },
    getNpcs: () => npcs,
    enterBuilding,
    exitBuilding,
    enterArea,
    leaveArea,
    leaveAll,
    refreshArea,
    travelTo,
    inArea: () => (scene && scene.area ? scene.id : scene && scene.parent ? scene.parent.id : null),
    inBuilding: () => (scene ? scene.id : null),
    shopOpen: (id, min) => shopOpen(ACM.INTERIORS[id], min),
    getFrontTile: frontTile,
    isBlockedTile: blockedTile,
    setViewWidth,
    setRenderScale,
    renderScale: () => RS,
    getSavePos,
    restorePos,
    viewSize: () => ({ w: VIEW_W, h: VIEW_H }),
    // helpers used by main.js + the automated tests
    debug: {
      player,
      camera,
      findPath,
      walkTo,
      teleportTile(tx, ty) { player.x = tx * T + 16; player.y = ty * T + 16; cancelWalk(); },
      canStand,
      refresh: refreshDynamic,
      liteLight(pool, wash) { LITE_POOL = pool; LITE_WASH = wash; },
      marks: () => marks,
      birds
    }
  };
})();
