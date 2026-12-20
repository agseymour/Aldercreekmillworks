window.ACM = window.ACM || {};

ACM.Game = (function () {
  const SEASONS = ["Spring", "Summer", "Autumn", "Winter"];
  const WEATHER_BY_SEASON = {
    Spring: ["Sunny", "Rain", "Sunny", "Breezy"],
    Summer: ["Sunny", "Sunny", "Breezy", "Rain"],
    Autumn: ["Breezy", "Sunny", "Breezy", "Rain"],
    Winter: ["Snow", "Sunny", "Snow", "Breezy"]
  };

  // ---- Trees live on the tile map: {tx, ty, saplingId, species, stage 0-2, daysGrown, growDays, yield...}
  function makeTree(sap, tx, ty, grown) {
    const d = Math.min(grown, sap.growDays);
    return {
      tx,
      ty,
      saplingId: sap.id,
      species: sap.species,
      stage: d >= sap.growDays ? 2 : d >= 1 ? 1 : 0,
      daysGrown: d,
      growDays: sap.growDays,
      yieldLumberId: sap.yieldLumberId,
      yieldUnits: sap.yieldUnits,
      canopyColor: sap.canopyColor
    };
  }

  function meadowSpots() {
    const out = [];
    for (let y = 30; y <= 46; y += 2) for (let x = 9; x <= 13; x += 2) if (ACM.Map.isPlantable(x, y)) out.push([x, y]);
    return out;
  }

  function createStarterTrees() {
    const pine = (ACM.SAPLINGS || []).find((s) => s.id === "sapling_pine");
    const spots = meadowSpots();
    return pine && spots.length >= 2 ? [makeTree(pine, spots[0][0], spots[0][1], pine.growDays), makeTree(pine, spots[1][0], spots[1][1], pine.growDays)] : [];
  }

  // Old saves stored 12 fixed pixel-plots; spread any surviving trees out over the meadow.
  function convertOldTrees(old) {
    if (!Array.isArray(old)) return createStarterTrees();
    const spots = meadowSpots();
    const out = [];
    old.filter(Boolean).forEach((t) => {
      const sap = (ACM.SAPLINGS || []).find((x) => x.species === t.species) || (ACM.SAPLINGS || [])[0];
      const spot = spots.shift();
      if (!sap || !spot) return;
      out.push(makeTree(sap, spot[0], spot[1], t.stage >= 2 ? sap.growDays : t.daysGrown || 0));
    });
    return out;
  }

  const state = {
    classCode: "PRODTECH11",
    shopName: "Blomidon Shop",
    pin: "",
    appearance: {
      skin: "#f3c69f",
      hair: "#3b2618",
      shirt: "#a83232",
      apron: "#6b4423"
    },
    cash: 110,
    stars: 1.0,
    safety: {},
    measured: {},
    story: { stage: 0, met: false, seen: {}, tea: -1 },
    certifiedTier: 1,
    currentAct: 1,
    dayCount: 1,
    season: "Spring",
    weather: "Sunny",
    homeStage: 0,
    sawdustHazard: 0,
    safetyIncidents: 0,
    legacyTitle: "Apprentice Woodworker",
    ownedTools: ["tape_measure", "framing_square", "crosscut_saw", "hammer", "safety_glasses", "felling_axe", "watering_can"],
    toolDurability: { crosscut_saw: 18 },
    lumberStock: { pine_s4s: 3 },
    saplingBag: { sapling_pine: 2 },
    trees: createStarterTrees(),
    treeFormat: 2,
    selectedSapling: null,
    slots: [],
    sel: 0,       // slot 0 is Inspect: nothing in hand (just looking)
    answeredQuestions: [],
    completedProjectIds: [],
    timeMin: 445,          // a new game starts at 7:25 AM: the walk to Seymour's shop takes ~10 game minutes, and it opens at 7:30
    energy: 150,
    maxEnergy: 150,
    felled: {},
    wild: [],
    pantry: {},
    forageTaken: {},
    workshop: { west: false, east: false },
    products: [],
    logs: {},
    accepted: ["side_1_birdhouse"],
    jobStash: {},
    rel: {},
    tut: { done: [] },
    stats: {},
    events: [],
    activeProjectId: "side_1_birdhouse",
    jobProgress: {
      lumberAssigned: null,
      cutIndex: 0,
      completedTools: [],
      nailChecked: false,
      squared: false,
      piloted: false,
      fastened: false,
      mistakes: 0
    }
  };

  let audioCtx = null;

  function playTone(freq, duration = 0.12) {
    if (ACM.Audio && ACM.Audio.isMuted()) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "triangle";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (e) {}
  }

  function toast(msg, type = "") {
    const container = document.getElementById("toast-container");
    if (!container) return;
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), 4500);
  }

  // Student-supplied text (workshop names, titles, class codes) must never be injected as raw HTML.
  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[c]));
  }

  function advanceDay(reasonText = "") {
    state.dayCount = (state.dayCount || 1) + 1;
    const seasonIdx = Math.floor((state.dayCount - 1) / 4) % SEASONS.length;
    state.season = SEASONS[seasonIdx];
    if (winterHold(projectById(state.activeProjectId))) {                  // winter: set the boat aside until spring
      switchActive(state.activeProjectId);
      setTimeout(() => toast("Winter: the river has iced over. Doucet's row boat is on hold until spring.", "bad"), 400);
    }

    const options = WEATHER_BY_SEASON[state.season] || ["Sunny"];
    state.weather = options[Math.floor(Math.random() * options.length)];

    let maturedCount = 0;
    (state.trees || []).forEach((t) => {
      if (t && t.stage < 2) {
        t.daysGrown = (t.daysGrown || 0) + 1;
        if (t.daysGrown >= t.growDays) {
          t.stage = 2;
          maturedCount++;
        } else if (t.daysGrown >= 1) {
          t.stage = 1;
        }
      }
    });

    growForest();
    if (ACM.Workshop) ACM.Workshop.newDay(ACM.Game);
    updateHUD();
    renderPlantBar();
    if (reasonText) {
      toast(`${reasonText} (${state.season}, Day ${state.dayCount} — ${state.weather})`, "good");
    }
    if (maturedCount > 0) {
      toast(`${maturedCount} tree(s) you planted are ready to harvest — look for the sparkle!`, "good");
    }
  }

  function updateHUD() {
    applyMaxEnergy();
    if (typeof renderHotbar === "function" && document.getElementById("hotbar")) renderHotbar();
    state.speedMult = perkFx().speedMult;
    document.getElementById("hud-shop-name").textContent = state.shopName;
    document.getElementById("hud-season").textContent = `${state.season} • Day ${state.dayCount} • ${state.weather}`;
    document.getElementById("hud-stars").textContent = `★ ${state.stars.toFixed(2)}`;
    document.getElementById("hud-cash").textContent = `$${Math.round(state.cash)}`;

    const dustEl = document.getElementById("hud-sawdust");
    dustEl.textContent = `${state.sawdustHazard}%`;
    dustEl.style.color = state.sawdustHazard >= 75 ? "#f87171" : state.sawdustHazard >= 45 ? "#facc15" : "#fff";

    const job = getActiveProject();
    const extra = Math.max(0, (state.accepted || []).length - (job ? 1 : 0));
    document.getElementById("hud-job").textContent = (job ? job.title.slice(0, 16) + (job.title.length > 16 ? "…" : "") : "None") + (extra ? ` +${extra}` : "");
    const snd = document.getElementById("btn-sound");
    if (snd && ACM.Audio) snd.textContent = ACM.Audio.isMuted() ? "🔇" : "🔊";
    const mus = document.getElementById("btn-music");
    if (mus && ACM.Music) { mus.classList.toggle("music-off", !ACM.Music.isOn()); mus.title = ACM.Music.isOn() ? "Music on (click to turn off)" : "Music off (click to turn on)"; }
  }

  function getActiveProject() {
    return (ACM.PROJECTS || []).find((p) => p.id === state.activeProjectId) || null;
  }

  function resetJobProgress() {
    state.jobProgress = {
      lumberAssigned: null,
      cutIndex: 0,
      completedTools: [],
      nailChecked: false,
      squared: false,
      piloted: false,
      fastened: false,
      mistakes: 0
    };
  }

  function checkShopHazards() {
    if (state.sawdustHazard >= 100) {
      state.sawdustHazard = 15;
      state.safetyIncidents++;
      logEvent("hazard", { type: "sawdust_fire", extinguisher: state.ownedTools.includes("fire_extinguisher") });
      if (state.ownedTools.includes("fire_extinguisher")) {
        state.cash = Math.max(0, state.cash - 35);
        playTone(150, 0.35);
        toast("SAWDUST SPARK! Your Class ABC Fire Extinguisher contained the blaze (-$35 cleanup).", "bad");
      } else {
        state.cash = Math.max(0, state.cash - 120);
        state.stars = Math.max(1.0, state.stars - 0.25);
        playTone(120, 0.45);
        toast("WORKSHOP FIRE! No extinguisher mounted! -$120 equipment repairs & -0.25★.", "bad");
      }
    }
  }

  /* A window that redraws itself after a click (buy 1, mill 1, sell 1...) should stay put: its top edge
     doesn't move, its size doesn't change (content that grows scrolls inside it instead), and the clicked
     button stays under the pointer. Switching tabs may grow the box downward, never shift it.
     anchorKey() finds "the same button" again in the new HTML by its data attributes. */
  function anchorKey(el) {
    if (!el || !el.closest || !el.closest("#modal-body") || !el.dataset) return null;
    const ds = Object.keys(el.dataset).sort().map((k) => `[data-${k.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase())}="${CSS.escape(el.dataset[k])}"]`).join("");
    return ds ? el.tagName.toLowerCase() + ds : null;
  }
  function unpinModal(box) {
    ["minHeight", "maxHeight", "height", "alignSelf", "marginTop"].forEach((k) => (box.style[k] = ""));
  }
  function openModal(title, bodyHtml) {
    if (ACM.World && ACM.World.clearKeys) ACM.World.clearKeys();
    const box = document.getElementById("modal-box"), bodyEl = document.getElementById("modal-body");
    const overlay = document.getElementById("modal-overlay"), titleEl = document.getElementById("modal-title");
    const refresh = !overlay.classList.contains("hidden") && titleEl.textContent === title;
    let keep = null;
    if (refresh) {
      const a = document.activeElement, key = anchorKey(a), r = box.getBoundingClientRect();
      const isTab = !!(a && a.closest && a.closest('[role="tab"], .page-btn, .npc-tab, .rv-tab'));
      keep = { scroll: bodyEl.scrollTop, h: r.height, top: r.top, key, aTop: key ? a.getBoundingClientRect().top : 0, isTab };
    } else unpinModal(box);
    box.classList.remove("egg-mode", "egg-paper", "egg-shelf", "pride-mode", "rumble", "rumble-hard");
    titleEl.textContent = title;
    bodyEl.innerHTML = bodyHtml;
    overlay.classList.remove("hidden");
    if (keep) {
      const padTop = parseFloat(getComputedStyle(overlay).paddingTop) || 0;
      box.style.alignSelf = "flex-start";
      box.style.marginTop = Math.max(0, Math.round(keep.top - padTop)) + "px";
      box.style.minHeight = Math.round(keep.h) + "px";
      box.style.maxHeight = keep.isTab ? Math.max(keep.h, window.innerHeight - keep.top - padTop) + "px" : Math.round(keep.h) + "px";
      bodyEl.scrollTop = keep.isTab ? 0 : keep.scroll;
      const again = !keep.isTab && keep.key && bodyEl.querySelector(keep.key);
      if (again) { bodyEl.scrollTop += again.getBoundingClientRect().top - keep.aTop; again.focus({ preventScroll: true }); }
    }
    if (ACM.Calculator) ACM.Calculator.sync(title, bodyHtml);
  }

  function closeModal() {
    if (ACM.ShopFX && ACM.ShopFX.locked) return;   // a tool or build is still running: it closes itself when done
    document.getElementById("modal-overlay").classList.add("hidden");
    unpinModal(document.getElementById("modal-box"));
    document.getElementById("modal-box").classList.remove("egg-mode", "egg-paper", "egg-shelf", "pride-mode", "rumble", "rumble-hard", "fx-locked");
    if (ACM.Calculator) ACM.Calculator.hide();
    if (ACM.World) {
      if (ACM.World.clearKeys) ACM.World.clearKeys();
      if (ACM.World.focusGameCanvas) {
        ACM.World.focusGameCanvas(document.getElementById("game-canvas"));
      }
    }
  }

  /* the money bar pinned to the top of every shop window, so you always see what you can afford */
  function walletBar(note) {
    return `<div class="wallet-bar"><span class="wallet-cash">💰 <strong>$${Math.round(state.cash).toLocaleString()}</strong> <span class="wallet-lbl">to spend</span></span>${note ? `<span class="wallet-note">${note}</span>` : ""}</div>`;
  }

  // --- SEYMOUR'S HARDWARE & TOOL SHOP ---
  function openToolShop() {
    let html = walletBar() + `
      <div class="npc-banner">
        <div>
          <strong>Seymour (Hardware Shopkeeper):</strong>
          <p class="item-meta">"Morning! Need sharp blades, a new saw, or safety gear? Keep your edges honed and your shop dust swept."</p>
        </div>
        <button class="btn-wood btn-sm" id="btn-sweep-shop">Send Seymour's nephew to sweep your shop ($10)</button>
      </div>
    `;

    const card = (tool) => {
      const owned = state.ownedTools.includes(tool.id);
      const fit = ACM.Workshop ? ACM.Workshop.fits(state, tool.id) : { ok: true };
      const dur = state.toolDurability[tool.id] ?? tool.maxDurability;
      const needsSharpen = owned && tool.maxDurability < 500 && dur < tool.maxDurability;
      return `
        <div class="item-card ${owned ? "owned" : ""}">
          <div>
            <div class="item-title">${tool.name}</div>
            <span class="tag">Tier ${tool.tier}★</span> <span class="tag">${tool.category.toUpperCase()}</span>
            <p class="item-meta" style="margin-top:4px;">${tool.desc}</p>
            <p class="item-meta" style="color:#78350f; margin-top:3px;"><em>${tool.curriculumNote}</em></p>
            ${ACM.ShopFX ? `<button class="btn-wood btn-sm learn-tool-btn" data-tid="${tool.id}" style="margin-top:4px;">🔍 Learn about it</button>` : ""}
          </div>
          <div>
            ${owned
              ? needsSharpen
                ? `${ACM.Edge ? `<div class="item-meta">${ACM.Edge.badge(state, tool.id)}</div>` : ""}<button class="btn-brass btn-sm sharpen-btn" data-tid="${tool.id}">${tool.id === "japanese_back_saw" ? "Fit a new blade" : tool.id === "jointer" ? "Rotate the inserts" : "Sharpen it"} ($${sharpenPrice(tool)})</button>`
                : `<span class="tag" style="background:#bbf7d0;">Owned & Ready</span>`
              : !fit.ok
              ? (ACM.Workshop.building(state, fit.add.id)
                ? `<span class="tag" style="background:#fde68a;">🚧 The ${fit.add.name} is under construction: ready on Day ${ACM.Workshop.readyDay(state, fit.add.id)}</span>`
                : `<span class="tag" style="background:#fde68a;">No room: build the ${fit.add.name} ($${fit.add.cost}) at the Blueprint Desk first</span>`)
              : `<button class="btn-brass btn-sm buy-tool-btn" data-tid="${tool.id}">Buy ($${tool.price})</button>`}
          </div>
        </div>`;
    };
    const forSale = ACM.TOOLS.filter((t) => !state.ownedTools.includes(t.id) && t.tier <= state.certifiedTier);
    const mine = ACM.TOOLS.filter((t) => state.ownedTools.includes(t.id) && !t.noShop);
    const nextTier = ACM.TOOLS.filter((t) => t.tier === state.certifiedTier + 1 && !state.ownedTools.includes(t.id));
    const teaser = nextTier.length
      ? `<p class="item-meta">Pass the Tier ${state.certifiedTier + 1}★ exam and Seymour will stock ${nextTier.length} more tool${nextTier.length > 1 ? "s" : ""}.</p><div class="card-grid">${nextTier.map((t) => ACM.Reveal.locked(t.name, `Requires the Tier ${t.tier}★ exam.`)).join("")}</div>`
      : "";
    html += ACM.Reveal.tabs([
      { key: "sale", label: "For sale", count: forSale.length, html: forSale.length ? `<div class="card-grid">${forSale.map(card).join("")}</div>` : `<p class="item-meta">You have everything Seymour stocks at your level.</p>` },
      { key: "mine", label: "Your tools", count: mine.length, html: mine.length ? `<div class="card-grid">${mine.map(card).join("")}</div>` : `<p class="item-meta">No tools yet.</p>` },
      { key: "next", label: "Next tier", html: teaser }
    ]);
    openModal("Seymour's Hardware & Tool Shop", html);

    document.getElementById("btn-sweep-shop").onclick = () => {
      if (!(state.sawdustHazard > 0)) { toast("Seymour: 'Your floor's already clean. Good habits!'", ""); return; }
      if (state.cash < 10) { toast("Seymour: 'My nephew charges $10. Or grab the broom in your workshop, that's free!'", "bad"); return; }
      state.cash -= 10;
      state.sawdustHazard = 0;
      if (state.daily) { state.daily.tagged = false; state.daily.sweptAt = ACM.Daily ? ACM.Daily.now() : Date.now(); }
      logEvent("sweep", { paid: true });
      updateHUD();
      toast("Seymour's nephew swept your workshop clean (-$10). Next time, the broom on your north wall is free!", "good");
      openToolShop();
    };

    document.querySelectorAll(".buy-tool-btn").forEach((btn) => {
      btn.onclick = () => {
        const tool = ACM.TOOLS.find((t) => t.id === btn.dataset.tid);
        if (ACM.Workshop && !ACM.Workshop.fits(state, tool.id).ok) { toast("Seymour: 'Where would you put it? Your workshop needs the " + ACM.Workshop.fits(state, tool.id).add.name + (ACM.Workshop.building(state, ACM.Workshop.fits(state, tool.id).add.id) ? " finished first. Give the crew till Day " + ACM.Workshop.readyDay(state, ACM.Workshop.fits(state, tool.id).add.id) + ".'" : " first.'"), "bad"); return; }
        if (state.cash < tool.price) {
          toast("Seymour: 'Looks like you're a few dollars short—finish a commission or check the Blueprint Desk!'", "bad");
          return;
        }
        state.cash -= tool.price;
        state.ownedTools.push(tool.id);
        state.toolDurability[tool.id] = tool.maxDurability;
        playTone(580, 0.14);
        updateHUD();
        toast(`Seymour: 'Pleasure doing business! Enjoy ${ACM.Text.the(tool.name)}.'`, "good");
        openToolShop();
      };
    });

    document.querySelectorAll(".learn-tool-btn").forEach((btn) => {
      btn.onclick = () => ACM.ShopFX.inspect(btn.dataset.tid, ACM.Game, openToolShop);
    });

    document.querySelectorAll(".sharpen-btn").forEach((btn) => {
      btn.onclick = () => {
        const tool = ACM.TOOLS.find((t) => t.id === btn.dataset.tid);
        const cost = sharpenPrice(tool);
        if (state.cash < cost) {
          toast("Not enough cash to sharpen blades.", "bad");
          return;
        }
        state.cash -= cost;
        state.toolDurability[tool.id] = tool.maxDurability;
        playTone(640, 0.12);
        updateHUD();
        toast(`Seymour sharpened ${ACM.Text.your(tool.name)}. Razor sharp!`, "good");
        openToolShop();
      };
    });
  }

  // Seymour's Fix-It Clinic (his story) halves the price
  function sharpenPrice(tool) { return ACM.Stories && ACM.Stories.flag("seymourClinic") ? Math.ceil(tool.sharpenCost / 2) : tool.sharpenCost; }

  /* your own kitchen (homestead stage 4+): cook something from your pack into a hot meal, 50% more energy */
  function openHomeKitchen(note) {
    const foods = Object.keys(state.pantry || {}).filter((id) => ACM.FOODS[id] && foodCount(id) > 0);
    const mm = perkFx().mealMult;
    const rows = foods.map((id) => { const f = ACM.FOODS[id]; return `<tr><td>${f.icon} <strong>${escapeHtml(f.name)}</strong> × ${foodCount(id)} <span class="item-meta">cold +${Math.round(f.energy * mm)}⚡ · cooked +${Math.round(f.energy * 1.5 * mm)}⚡</span></td><td><button class="btn-brass btn-sm" data-home-cook="${id}">Cook it</button></td></tr>`; }).join("");
    openModal("Your Kitchen", `${note ? `<p class="tag" style="background:#bbf7d0;margin-bottom:8px;">${escapeHtml(note)}</p>` : ""}
      <p class="item-meta">A hot meal goes further than a cold one. Cook anything from your pack on the stove: it takes 20 minutes and gives <strong>50% more energy</strong> than eating it cold.</p>
      ${rows ? `<table class="shop-table"><tbody>${rows}</tbody></table>` : `<p class="item-meta">Your pack has no food in it. Forage in the woods, or buy provisions at Clara's café.</p>`}`);
    document.querySelectorAll("#modal-body [data-home-cook]").forEach((b) => (b.onclick = () => {
      const id = b.dataset.homeCook, f = ACM.FOODS[id];
      if (!f || foodCount(id) < 1) return;
      takeFood(id);
      const e = Math.round(f.energy * 1.5 * perkFx().mealMult);
      state.energy = Math.min(state.maxEnergy, state.energy + e);
      spendTime(20, 0);
      if (ACM.Audio) ACM.Audio.sfx("good");
      logEvent("home_cook", { id });
      updateHUD();
      openHomeKitchen(`${f.name}, cooked on your own stove: +${e} energy.`);
    }));
  }
  /* the photo wall (homestead stage 5): every piece you've built for the village */
  function openPhotoWall() {
    const done = [...new Set(state.completedProjectIds || [])].map((pid) => projectById(pid)).filter(Boolean);
    const cards = done.map((p) => `<div class="item-card"><div class="item-title">📷 ${escapeHtml(p.title)}</div><div class="item-meta">for ${escapeHtml(String(p.client || "").replace(/\s*\(.*\)\s*/, ""))}${ACM.REPAIRS && ACM.REPAIRS[p.id] ? ` · ${escapeHtml(ACM.REPAIRS[p.id].pride)}` : ""}</div></div>`).join("");
    openModal("The Photo Wall", `<p class="item-meta">A photo of everything you've built for Blomidon, pinned up in your own home. <strong>${done.length}</strong> so far.</p>${cards ? `<div class="card-grid">${cards}</div>` : `<p class="item-meta">Nothing yet. Every commission you deliver gets a photo here.</p>`}`);
  }

  // --- ROUTLEDGE'S SAWMILL & TREE NURSERY ---
  /* Three pages: BUY lumber and saplings, the MILLING SERVICE (pay Routledge to saw your logs into boards),
     and SELL your logs and boards. The selling and milling buttons share rackAction with the workshop's
     Lumber Rack; after each one we come back to the same page here. */
  let millPage = "buy", rackReturn = null;
  function openLumberMill(page, note) {
    if (page) millPage = page;
    rackReturn = (msg) => openLumberMill(millPage, msg);
    const logs = Object.entries(state.logs || {}).filter(([, n]) => n > 0);
    const boards = Object.entries(state.lumberStock || {}).filter(([id, n]) => n > 0 && lumberDef(id));
    const nLogs = logs.reduce((a, [, n]) => a + n, 0), nBoards = boards.length;
    const pages = [
      { key: "buy", label: "🛒 Buy lumber & saplings" },
      { key: "mill", label: "🪵 Milling service", count: nLogs || null },
      { key: "sell", label: "💵 Sell wood", count: (nLogs + nBoards) || null }
    ];
    const nav = `<div class="page-nav" role="tablist">${pages.map((pg) => `<button type="button" role="tab" class="page-btn ${pg.key === millPage ? "on" : ""}" data-mill-page="${pg.key}">${pg.label}${pg.count ? ` <span class="rv-n">${pg.count}</span>` : ""}</button>`).join("")}</div>`;
    const lines = {
      buy: "Fresh boards off the carriage! Or grab some saplings and plant them on open grass. Grow your own timber and save a fortune.",
      mill: "Bring me your logs and I'll run them through the big saw. Small fee per log, boards go straight to your rack.",
      sell: "I'll buy good logs and spare boards. I take a dozen pieces a day at full price."
    };
    let body = "";
    if (millPage === "buy") {
      body += `<h3>Lumber</h3><div class="card-grid">`;
      ACM.LUMBER.forEach((l) => {
        const locked = l.tier > state.certifiedTier, inStock = state.lumberStock[l.id] || 0, price = money(l.pricePerUnit);
        body += `
        <div class="item-card ${locked ? "locked" : ""}">
          <div>
            <div class="item-title">${l.name}</div>
            <span class="tag">Tier ${l.tier}★</span> <span class="tag">${l.milled.toUpperCase()}</span>
            <p class="item-meta" style="margin-top:4px;">${l.desc}</p>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-top:6px;">
            <span class="item-meta">In rack: <strong>${inStock}</strong></span>
            ${locked ? `<span class="tag">Tier ${l.tier}★</span>`
              : `<button class="btn-brass btn-sm buy-lumber-btn" data-lid="${l.id}" ${state.cash < price ? "disabled" : ""}>+1 ${l.unitLabel} ($${price})</button>`}
          </div>
        </div>`;
      });
      body += `</div><h3 style="margin-top:16px;">Tree saplings <span class="item-meta">(plant on any open grass)</span></h3><div class="card-grid">`;
      (ACM.SAPLINGS || []).forEach((sap) => {
        const inBag = state.saplingBag[sap.id] || 0, price = money(sap.price);
        body += `
        <div class="item-card">
          <div>
            <div class="item-title">${sap.species} Sapling</div>
            <span class="tag">${sap.growDays} Days to Mature</span> <span class="tag">+${sap.yieldUnits} bd ft</span>
            <p class="item-meta" style="margin-top:4px;">${sap.desc}</p>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-top:6px;">
            <span class="item-meta">In bag: <strong>${inBag}</strong></span>
            <button class="btn-green btn-sm buy-sapling-btn" data-sid="${sap.id}" ${state.cash < price ? "disabled" : ""}>Buy sapling ($${price})</button>
          </div>
        </div>`;
      });
      body += `</div>`;
    } else if (millPage === "mill") {
      const fee = perkFx().millFree ? 0 : ACM.LOG_MILL_FEE;
      body += `<div class="tut-box">Routledge saws each log into <strong>${ACM.LOG_BOARDS} board feet</strong> of lumber for <strong>${fee ? "$" + fee + " a log" : "free (he's your friend!)"}</strong>. The boards go straight onto your workshop rack. Once you own the machines, you can mill logs yourself for free at the <strong>Lumber Rack</strong> in your workshop.</div>`;
      body += logs.length ? `<table class="shop-table"><tbody>${logs.map(([type, n]) => {
        const L = ACM.LOGS[type], ld = lumberDef(L.lumberId);
        return `<tr><td><strong>${L.name}</strong> × ${n}<br><span class="item-meta">becomes ${ld ? ld.name : "lumber"} · in your rack now: <strong>${state.lumberStock[L.lumberId] || 0}</strong>${ld ? " " + ld.unitLabel : ""}</span></td>
          <td><button class="btn-wood btn-sm" data-act="log-mill-paid" data-type="${type}" data-n="1" ${state.cash < fee ? "disabled" : ""}>Mill 1 (${fee ? "$" + fee : "free"})</button>
          ${n > 1 ? `<button class="btn-wood btn-sm" data-act="log-mill-paid" data-type="${type}" data-n="${n}" ${state.cash < fee * n ? "disabled" : ""}>Mill all ${n} (${fee ? "$" + fee * n : "free"})</button>` : ""}</td></tr>`;
      }).join("")}</tbody></table>` : `<p class="item-meta">You have no logs to mill. Fell a tree with your axe, then bring the logs here.</p>`;
      // what's already on the rack, so you know whether you need to mill more
      body += `<h3 style="margin-top:12px;">Boards in your rack now</h3>` + (boards.length
        ? `<table class="shop-table"><tbody>${boards.map(([id, n]) => { const l = lumberDef(id); return `<tr><td><strong>${l.name}</strong></td><td><strong>${n}</strong> ${l.unitLabel}</td></tr>`; }).join("")}</tbody></table>`
        : `<p class="item-meta">Your rack is empty.</p>`);
    } else {
      body += `<p class="tag" style="margin-bottom:8px;">${marketNote() || `Routledge will buy ${MARKET_FULL} items at full price today.`}</p>`;
      body += `<h3>Logs</h3>` + (logs.length ? `<table class="shop-table"><tbody>${logs.map(([type, n]) => {
        const L = ACM.LOGS[type], each = Math.round(L.sell * perkFx().sellMult);
        return `<tr><td><strong>${L.name}</strong> × ${n}</td>
          <td><button class="btn-brass btn-sm" data-act="log-sell" data-type="${type}" data-n="1">Sell 1 ($${each})</button>
          ${n > 1 ? `<button class="btn-brass btn-sm" data-act="log-sell" data-type="${type}" data-n="${n}">Sell all ${n} ($${each * n})</button>` : ""}</td></tr>`;
      }).join("")}</tbody></table>` : `<p class="item-meta">No logs to sell.</p>`);
      body += `<h3 style="margin-top:12px;">Boards from your rack</h3>` + (boards.length ? `<table class="shop-table"><tbody>${boards.map(([id, n]) => {
        const l = lumberDef(id), each = Math.max(1, Math.round(l.pricePerUnit * ACM.LUMBER_SELL_RATIO));
        return `<tr><td><strong>${l.name}</strong> × ${n} ${l.unitLabel}</td><td><button class="btn-brass btn-sm" data-act="board-sell" data-id="${id}">Sell 1 ($${each})</button></td></tr>`;
      }).join("")}</tbody></table><p class="item-meta">Boards sell for ${Math.round(ACM.LUMBER_SELL_RATIO * 100)}% of their buying price. Keep what you need for commissions!</p>` : `<p class="item-meta">Your rack is empty.</p>`);
    }
    const html = walletBar(millPage === "sell" ? marketNote() : "") + `
      ${note ? `<p class="tag" style="background:#bbf7d0;margin-bottom:8px;">${escapeHtml(note)}</p>` : ""}
      <div class="npc-banner"><div><strong>Routledge (Sawmill & Nursery Owner):</strong><p class="item-meta">"${lines[millPage]}"</p></div></div>
      ${nav}${body}`;
    openModal("Routledge's Sawmill & Tree Nursery", html);

    document.querySelectorAll("#modal-body [data-mill-page]").forEach((b) => (b.onclick = () => openLumberMill(b.dataset.millPage)));
    document.querySelectorAll(".buy-sapling-btn").forEach((btn) => {
      btn.onclick = () => {
        const sap = ACM.SAPLINGS.find((x) => x.id === btn.dataset.sid);
        if (state.cash < money(sap.price)) { toast("Routledge: 'You need a few more dollars for that sapling.'", "bad"); return; }
        state.cash -= money(sap.price);
        state.saplingBag[sap.id] = (state.saplingBag[sap.id] || 0) + 1;
        playTone(540, 0.1);
        updateHUD();
        openLumberMill("buy", `Bought 1 ${sap.species} sapling. Pick it in the green bar, then click open grass to plant.`);
      };
    });
    document.querySelectorAll(".buy-lumber-btn").forEach((btn) => {
      btn.onclick = () => {
        const l = ACM.LUMBER.find((x) => x.id === btn.dataset.lid);
        if (state.cash < money(l.pricePerUnit)) { toast("Not enough cash for lumber.", "bad"); return; }
        state.cash -= money(l.pricePerUnit);
        state.lumberStock[l.id] = (state.lumberStock[l.id] || 0) + 1;
        playTone(490, 0.1);
        updateHUD();
        openLumberMill("buy", `Bought 1 ${l.unitLabel} of ${l.name}. It's on your workshop rack.`);
      };
    });
  }

  // --- PLANTING & HARVESTING (trees go on any open grass) ---
  function treeAtTile(tx, ty) {
    return (state.trees || []).find((t) => t && t.tx === tx && t.ty === ty) || null;
  }

  function plantCheck(tx, ty) {
    const Map_ = ACM.Map;
    if (!Map_.inb(tx, ty)) return { ok: false, reason: "That's off the edge of the map." };
    const type = Map_.tileAt(tx, ty);
    if (type === Map_.TYPE.WATER) return { ok: false, reason: "Trees can't grow in water." };
    if (type === Map_.TYPE.SAND) return { ok: false, reason: "The sandy shore is too salty for saplings." };
    if (type !== Map_.TYPE.GRASS) return { ok: false, reason: "Saplings need soft grass, not a road or floor." };
    if (treeAtTile(tx, ty)) return { ok: false, reason: "There's already a tree here." };
    if (Map_.forageIndex.has(ty * Map_.W + tx)) return { ok: false, reason: "Wild berries or mushrooms grow here. Pick another spot." };
    const pt = ACM.World.getPlayerTile();
    if (pt.tx === tx && pt.ty === ty) return { ok: false, reason: "You're standing there—step aside first." };
    if (!Map_.isPlantable(tx, ty)) {
      return { ok: false, reason: Map_.blocked[Map_.idx(tx, ty)] ? "Something is already growing or standing there." : "Keep this spot clear so people can get through." };
    }
    if (ACM.World.isBlockedTile(tx, ty)) return { ok: false, reason: "Something is in the way." };
    if (ACM.World.wouldTrap && ACM.World.wouldTrap(tx, ty)) return { ok: false, reason: "A tree there would wall you in! Leave a way through for yourself." };
    return { ok: true };
  }

  function availableSaplingIds() {
    return (ACM.SAPLINGS || []).filter((s) => (state.saplingBag[s.id] || 0) > 0).map((s) => s.id);
  }

  function selectedSaplingId() {
    const key = state.slots[state.sel];
    if (!key || key.indexOf("sapling:") !== 0) return null;
    const id = key.slice(8);
    return (state.saplingBag[id] || 0) > 0 ? id : null;
  }

  function plantLabel() {
    const sap = (ACM.SAPLINGS || []).find((s) => s.id === selectedSaplingId());
    return sap ? `Planting ${sap.species} (${state.saplingBag[sap.id]} left) — click open grass or press E` : "Planting";
  }

  function harvestTree(tree) {
    state.lumberStock[tree.yieldLumberId] = (state.lumberStock[tree.yieldLumberId] || 0) + tree.yieldUnits;
    state.trees = state.trees.filter((t) => t !== tree);
    playTone(340, 0.22);
    toast(`TIMBER! Harvested +${tree.yieldUnits} bd ft of ${tree.species} into your lumber rack!`, "good");
  }

  // =====================================================================
  //  CLOCK, ENERGY, SLEEP
  // =====================================================================
  // Events the teacher dashboard and progress report are built from. These are kept much longer than routine
  // activity (walking into buildings, chatting, felling, eating...), so a semester of play doesn't push early
  // quiz results and mistake trends out of the record.
  const LEARNING_EVENTS = new Set(["deliver", "build", "refused", "quiz", "exam", "safety", "measure", "design", "draft", "drop", "hazard", "fasten", "test", "assess"]);
  const KEEP_LEARNING = 3000, KEEP_ROUTINE = 600;
  function logEvent(type, data) {
    if (!state.events) state.events = [];
    const ev = state.events;
    const rec = Object.assign({ t: type, d: state.dayCount, m: Math.round(state.timeMin || 0) }, data || {});
    ev.push(rec);
    // lifetime counts per event type ("plant", and "quiz:ok" for events marked ok), kept outside the event log
    // because the log is trimmed: the teacher dashboard scores curriculum outcomes from these
    const evc = state.evc && typeof state.evc === "object" ? state.evc : (state.evc = {});
    evc[type] = (evc[type] || 0) + 1;
    if (rec.ok === true || rec.pass === true) evc[type + ":ok"] = (evc[type + ":ok"] || 0) + 1;
    if (ACM.Assessment) ACM.Assessment.onEvent(state, rec);   // running per-category accuracy for the skills check
    if (ev.length <= KEEP_ROUTINE) return;
    let learning = 0;
    for (let i = 0; i < ev.length; i++) if (LEARNING_EVENTS.has(ev[i].t)) learning++;
    let dropRoutine = Math.max(0, ev.length - learning - KEEP_ROUTINE), dropLearning = Math.max(0, learning - KEEP_LEARNING);
    if (!dropRoutine && !dropLearning) return;
    state.events = ev.filter((e) => {      // drop the oldest of whichever kind is over its limit
      if (LEARNING_EVENTS.has(e.t)) { if (dropLearning > 0) { dropLearning--; return false; } }
      else if (dropRoutine > 0) { dropRoutine--; return false; }
      return true;
    });
  }

  // ----- friendship perks -----
  function perkFx() {
    const fx = { workTime: 1, workEnergy: 1, fellEnergy: 1, shopMult: 1, mealMult: 1, maxEnergy: 0, payBonus: 0, freeMistakes: 0, starMult: 1, growBonus: 0, sellMult: 1, millFree: false, speedMult: 1, nailZone: 1, screwZone: 1 };
    Object.entries(ACM.PERKS || {}).forEach(([id, list]) => {
      const h = ACM.NPC_HELPERS.heartsFor((state.rel[id] || {}).pts);
      list.forEach((p) => {
        if (h < p.h) return;
        Object.entries(p.fx).forEach(([k, v]) => {
          if (typeof v === "boolean") fx[k] = fx[k] || v;
          else if (["workTime", "workEnergy", "fellEnergy", "shopMult", "mealMult", "starMult", "sellMult", "speedMult", "nailZone", "screwZone"].includes(k)) fx[k] *= v;
          else fx[k] += v;
        });
      });
    });
    const cafe = ACM.CAFE && ACM.CAFE.buff(state);
    if (cafe) Object.entries(cafe.fx).forEach(([k, v]) => { if (k in fx && typeof fx[k] === "number") fx[k] = ["maxEnergy", "payBonus", "freeMistakes", "growBonus"].includes(k) ? fx[k] + v : fx[k] * v; });
    return fx;
  }
  function applyMaxEnergy() {
    const want = 150 + perkFx().maxEnergy;
    if (state.maxEnergy !== want) { state.energy += Math.max(0, want - state.maxEnergy); state.maxEnergy = want; }
  }
  /* Workshop energy. Harder projects take more out of you (each step costs more at higher tiers), a step won't
     start if you're too tired to do it safely, and below 20 energy tired hands sometimes slip (+1 mistake). */
  function workEnergyCost(energy) {
    const job = getActiveProject(), tier = job ? job.tier || 1 : 1;
    return Math.max(1, Math.round(energy * (0.5 + 0.15 * tier) * perkFx().workEnergy));
  }
  // running a tool or machine on a project: a flat 10⚡ each (7 with Seymour's jig), so a full build may need a snack
  const TOOL_ENERGY = 10;
  function toolEnergy() { return Math.max(1, Math.round(TOOL_ENERGY * perkFx().workEnergy)); }
  function fabricateEnergy(job) { return Math.max(1, Math.round((4 + 4 * ((job && job.tier) || 1)) * perkFx().workEnergy)); }
  function canWork(energy, what, exact) {
    const need = exact ? energy : workEnergyCost(energy);
    if ((state.energy == null ? 100 : state.energy) >= need) return true;
    toast(`You're too tired to ${what || "keep working"} safely (needs ${need}⚡, you have ${Math.floor(state.energy || 0)}). Eat something or sleep first: tired hands make mistakes.`, "bad");
    if (ACM.Audio) ACM.Audio.sfx("bad");
    return false;
  }
  function tiredSlip(what) {
    if ((state.energy == null ? 100 : state.energy) >= 20 || !state.jobProgress || Math.random() >= 0.25) return false;
    state.jobProgress.mistakes++;
    logEvent("hazard", { type: "tired_slip", step: what || "" });
    setTimeout(() => toast(`Tired hands: ${what ? "the " + what : "that step"} wasn't quite right (+1 mistake). Rest or eat soon.`, "bad"), 500);
    return true;
  }
  function spendWork(min, energy, what, exact) {
    const fx = perkFx();
    spendTime(Math.round(min * fx.workTime), exact ? energy : workEnergyCost(energy));
    tiredSlip(what);
  }
  function money(n) { return Math.max(1, Math.round(n * perkFx().shopMult)); }

  function spendTime(min, energy) {
    state.timeMin = Math.min(1439.5, (state.timeMin == null ? 360 : state.timeMin) + (min || 0));
    if (energy) state.energy = Math.max(0, (state.energy == null ? 100 : state.energy) - energy);
  }

  function needEnergy(n) {
    if ((state.energy == null ? 100 : state.energy) >= n) return true;
    toast("You're too tired. Eat something at Clara's Café or Mateo's, or head home and sleep.", "bad");
    if (ACM.Audio) ACM.Audio.sfx("bad");
    return false;
  }

  /* Where you sleep: until your house has walls and a roof (homestead Stage 3, when the bed goes in) you sleep on
     Dr. Alverez's couch, and every night costs 5% of your cash (at least $10). Once the house is built you sleep in your own bed,
     for free, and that's the only place to sleep. */
  const houseBuilt = () => (state.homeStage || 0) >= 3;
  /* 5% of your cash, but never less than $10 a night, so spending down before bed doesn't make the couch cheap.
     If you have less than $10, Dr. Alverez takes what you have (cash never goes below zero). */
  const COUCH_MIN = 10;
  const couchFee = () => Math.min(Math.max(0, Math.round(state.cash || 0)), Math.max(COUCH_MIN, Math.round((state.cash || 0) * 0.05)));
  const sleepLabel = () => `Sleep on Dr. Alverez's couch (−$${couchFee()})`;
  function sleepNow(passedOut, opts) {
    opts = opts || {};
    if (!opts.free && ACM.World && ACM.World.inBuilding && ACM.World.inBuilding() === "cabin") opts.free = true;
    let fee = 0;
    const onCouch = !houseBuilt() && !opts.free && !passedOut;
    if (onCouch) { fee = couchFee(); state.cash -= fee; logEvent("couch", { fee }); }
    if (ACM.Achievements) ACM.Achievements.night(onCouch);                 // the couch streak, and anything earned today
    advanceDay("");
    spoilFood();
    state.timeMin = passedOut ? 480 : 360;
    applyMaxEnergy();
    state.energy = passedOut ? Math.round(state.maxEnergy * 0.7) : state.maxEnergy;
    if (ACM.Audio) ACM.Audio.sfx("sleep");
    toast(passedOut ? `You woke at 8:00. (${state.season}, Day ${state.dayCount} — ${state.weather})` : `You slept well. A new day dawns: ${state.season}, Day ${state.dayCount} — ${state.weather}.`, "good");
    if (fee) setTimeout(() => toast(`You paid Dr. Alverez $${fee} for a night on the couch (5% of your cash, at least $${COUCH_MIN}). Build your house's walls and roof to sleep for free.`, ""), 900);
    logEvent("sleep", { passedOut: !!passedOut });
    if (ACM.Achievements) ACM.Achievements.morning();                      // neighbours text about yesterday's badges
    if (ACM.Trail) ACM.Trail.morning();                                    // the Cape Split trail opens overnight
    if (ACM.Assessment) ACM.Assessment.morning();                          // Seymour's exit skills check, after Nell's house
    updateHUD();
    ACM.CloudSync.saveToCloud(state);
  }

  // At midnight the player collapses: screen fades to black, they wake at home next morning minus $100.
  let collapsing = false;
  function collapseAtMidnight(opts) {
    opts = opts || {};
    if (collapsing) return;
    collapsing = true;
    let el = document.getElementById("blackout");
    if (!el) { el = document.createElement("div"); el.id = "blackout"; document.body.appendChild(el); }
    el.textContent = "";
    if (ACM.World.clearKeys) ACM.World.clearKeys();
    el.classList.add("on");
    setTimeout(() => {
      if (ACM.World.leaveAll) ACM.World.leaveAll(); else if (ACM.World.inBuilding && ACM.World.inBuilding()) ACM.World.exitBuilding();
      closeModal();
      const lost = opts.noLoss ? 0 : Math.min(100, Math.max(0, Math.round(state.cash)));
      state.cash -= lost;
      const sp = ACM.Map.spawn || { tx: 16, ty: 15 };
      if (ACM.World.debug && ACM.World.debug.teleportTile) ACM.World.debug.teleportTile(sp.tx != null ? sp.tx : Math.floor(sp.x / 32), sp.ty != null ? sp.ty : Math.floor(sp.y / 32));
      sleepNow(true);
      logEvent(opts.event || "midnight_collapse", { lost });
      el.textContent = "Zzz…";
    }, 1100);
    setTimeout(() => {
      el.classList.remove("on");
      collapsing = false;
      openModal(opts.title || "You collapsed at midnight", opts.html || `<p><strong>You fell asleep and lost your wallet!</strong></p>
        <p class="item-meta">Working past midnight caught up with you. You woke up at home the next morning. It cost you $100 (or all you were carrying). Wrap up by evening and sleep in your bed to avoid this.</p>
        <div class="dialog-actions"><button class="btn-wood" data-act="close">OK</button></div>`);
    }, 2800);
  }

  /* Going to bed: the screen fades to black with the same "Zzz…" as the midnight collapse, the night passes,
     then it fades back up on the new morning. */
  let sleeping = false;
  function sleepWithFade(after, opts) {
    if (sleeping || collapsing) return;
    sleeping = true;
    let el = document.getElementById("blackout");
    if (!el) { el = document.createElement("div"); el.id = "blackout"; document.body.appendChild(el); }
    el.textContent = "";
    if (ACM.World.clearKeys) ACM.World.clearKeys();
    closeModal();
    el.classList.add("on");
    setTimeout(() => { el.textContent = "Zzz…"; sleepNow(false, opts); }, 1100);
    setTimeout(() => { el.classList.remove("on"); sleeping = false; if (after) after(); }, 2800);
    setTimeout(() => { if (!el.classList.contains("on")) el.textContent = ""; }, 4200);
  }

  function eat(cost, energy, label) {
    if (state.cash < cost) { toast("Not enough cash for that.", "bad"); return false; }
    state.cash -= cost;
    energy = Math.round(energy * perkFx().mealMult);
    state.energy = Math.min(state.maxEnergy, state.energy + energy);
    spendTime(10, 0);
    if (ACM.Audio) ACM.Audio.sfx("coin");
    toast(`${label}: +${energy} energy.`, "good");
    updateHUD();
    return true;
  }


  // =====================================================================
  //  FOOD: foraging, pantry, café provisions, eating
  // =====================================================================
  /* how long until this food spoils, counted from each picking (batches eaten oldest first):
     "Spoils in 2 days." or "3 spoil tomorrow: eat them today! 2 more spoil in 4 days." */
  function spoilNote(id) {
    const f = ACM.FOODS[id];
    if (!f || f.shelf == null) return "Keeps forever.";
    const groups = new Map();
    ((state.pantry || {})[id] || []).forEach((b) => { const left = f.shelf - (state.dayCount - b.d); if (b.n > 0) groups.set(left, (groups.get(left) || 0) + b.n); });
    const list = [...groups.entries()].sort((a, b) => a[0] - b[0]);
    if (!list.length) return `Spoils ${f.shelf} days after picking.`;
    const when = (left) => (left <= 1 ? "tomorrow" : `in ${left} days`);
    if (list.length === 1) return list[0][0] <= 1 ? "Spoils tomorrow: eat it today!" : `Spoils ${when(list[0][0])}.`;
    return list.map(([left, n], i) => `${i ? n + " more" : n} spoil${n === 1 ? "s" : ""} ${when(left)}${left <= 1 ? ": eat " + (n === 1 ? "it" : "them") + " today!" : "."}`).join(" ");
  }
  function foodCount(id) { return ((state.pantry || {})[id] || []).reduce((s, b) => s + b.n, 0); }
  function addFood(id, n) {
    const l = state.pantry[id] || (state.pantry[id] = []);
    const b = l.find((x) => x.d === state.dayCount);
    if (b) b.n += n; else l.push({ n, d: state.dayCount });
  }
  function takeFood(id) {
    const l = state.pantry[id];
    if (!l || !l.length) return false;
    l.sort((a, b) => a.d - b.d);                       // oldest picking first: it spoils soonest
    l[0].n--;
    if (l[0].n <= 0) l.shift();
    return true;
  }
  function spoilFood() {
    const lost = [];
    Object.entries(state.pantry).forEach(([id, l]) => {
      const f = ACM.FOODS[id];
      if (!f || f.shelf == null) return;
      const keep = l.filter((b) => state.dayCount - b.d < f.shelf);
      const gone = l.reduce((s, b) => s + b.n, 0) - keep.reduce((s, b) => s + b.n, 0);
      if (gone > 0) lost.push(`${gone} ${f.name}`);
      state.pantry[id] = keep;
    });
    Object.keys(state.forageTaken).forEach((k) => { if (state.dayCount - state.forageTaken[k] > 12) delete state.forageTaken[k]; });
    if (lost.length) toast(`Spoiled overnight: ${lost.join(", ")}. Foraged food only keeps a few days. Pantry food from Clara keeps forever.`, "bad");
  }
  function eatFood(id) {
    const f = ACM.FOODS[id];
    if (!f || !foodCount(id)) return false;
    if (state.energy >= state.maxEnergy) { toast("You're not hungry right now.", ""); return false; }
    takeFood(id);
    const gain = Math.round(f.energy * perkFx().mealMult);
    state.energy = Math.min(state.maxEnergy, state.energy + gain);
    spendTime(5, 0);
    if (ACM.Audio) ACM.Audio.sfx("good");
    toast(`${f.name}: +${gain} energy.`, "good");
    logEvent("eat", { id });
    updateHUD();
    return true;
  }
  function quickEat() {
    // eat whatever spoils soonest (counted from each picking); food that keeps forever comes last; ties go to the smaller snack
    const have = Object.keys(state.pantry).filter((id) => foodCount(id) > 0 && ACM.FOODS[id]);
    if (!have.length) { toast("Your pack has no food. Forage berries and mushrooms, or buy provisions at Clara's.", "bad"); return; }
    const daysLeft = (id) => { const f = ACM.FOODS[id]; if (f.shelf == null) return Infinity; return Math.min(...state.pantry[id].filter((b) => b.n > 0).map((b) => f.shelf - (state.dayCount - b.d))); };
    have.sort((a, b) => daysLeft(a) - daysLeft(b) || ACM.FOODS[a].energy - ACM.FOODS[b].energy);
    eatFood(have[0]);
  }
  function harvestForage(i) {
    const f = ACM.Map.forageIndex.get(i);
    if (!f) return;
    const item = ACM.Forage.available(state, f);
    if (!item) { toast("Nothing ripe here right now.", ""); return; }
    if (!needEnergy(1)) return;
    const n = ACM.Forage.amount(f);
    addFood(item, n);
    state.forageTaken[i] = state.dayCount;
    spendTime(5, 1);
    if (ACM.World.spawnBurst) ACM.World.spawnBurst(f.tx, f.ty, "leaves");
    if (ACM.Audio) ACM.Audio.sfx("plant");
    toast(`Picked ${n} ${ACM.FOODS[item].name}. This spot regrows in ${ACM.Forage.respawn[f.kind]} days. They'll spoil in ${ACM.FOODS[item].shelf} days. Press F to eat, or open your Inventory.`, "good");
    logEvent("forage", { item, n });
    tutDone("forage");
    updateHUD();
  }
  // the rumoured money in the woods: under the mushrooms where a deep-woods tree used to stand
  function digTreasure(id) {
    const q = (ACM.Map.treasure || []).find((t) => t.id === id);
    if (!q) return;
    if (!state.treasure) state.treasure = {};
    if (state.treasure[id]) return;
    if (!needEnergy(2)) return;
    state.treasure[id] = state.dayCount;
    state.cash += 500;
    addFood("chanterelle", 2);
    spendTime(20, 2);
    if (ACM.World.spawnBurst) ACM.World.spawnBurst(q.tx, q.ty, "leaves");
    if (ACM.Audio) { ACM.Audio.sfx("plant"); setTimeout(() => ACM.Audio.sfx("coin"), 500); }
    logEvent("treasure", { id });
    updateHUD();
    const found = Object.keys(state.treasure).length, total = (ACM.Map.treasure || []).length;
    openModal("Something Buried", `<p>While harvesting mushrooms you noticed the earth was loose, like something was buried recently.</p>
      <p style="margin-top:8px;">After a little digging, you found <strong>$500</strong>!</p>
      <p class="item-meta" style="margin-top:8px;">You also picked 2 chanterelles. ${found < total ? "The rumours in the village say there was more than one hiding place..." : "That's every hiding place. Whoever buried it, nobody in Blomidon will ever say."}</p>
      <div class="dialog-actions"><button class="btn-brass" data-act="close" data-space>Pocket it</button></div>`);
  }
  let cafePage = "menu";
  /* Clara's menu: staples, today's two specials (each gives a small buff for the day) and the forager's plate */
  function cafeMenuHtml() {
    const C = ACM.CAFE, mm = perkFx().mealMult, buff = C.buff(state);
    const row = (m, special) => `<tr><td>${m.icon} <strong>${escapeHtml(m.name)}</strong> <span class="item-meta">+${Math.round(m.energy * mm)}⚡</span><br>
        <span class="item-meta">${special ? `<span style="color:#15803d;font-weight:bold">${escapeHtml(m.buff.label)}:</span> ${escapeHtml(m.buff.desc)}` : escapeHtml(m.blurb)}</span></td>
        <td><button class="btn-brass btn-sm" data-act="cafe-eat" data-id="${m.id}" ${state.cash < m.cost ? "disabled" : ""}>$${m.cost}</button></td></tr>`;
    const ck = C.cook, have = ck.from.reduce((a, id) => a + foodCount(id), 0);
    return `<div class="tut-box"><strong>Clara:</strong> "Sit down, eat something hot. Woodworking on an empty stomach is how fingers go missing."</div>
      ${buff ? `<p class="tag" style="background:#fde68a;margin:6px 0;">Today's boost, <strong>${escapeHtml(buff.label)}</strong>: ${escapeHtml(buff.desc)}</p>` : ""}
      <h3>Today's specials <span class="item-meta">(${escapeHtml(state.season)}: a special's boost lasts the rest of the day)</span></h3>
      <table class="shop-table"><tbody>${C.todays(state).map((m) => row(m, true)).join("")}</tbody></table>
      <h3 style="margin-top:10px;">Always on the menu</h3>
      <table class="shop-table"><tbody>${C.staplesFor(state).map((m) => row(m, false)).join("")}</tbody></table>
      <h3 style="margin-top:10px;">Cook my forage</h3>
      <p class="item-meta">Bring Clara ${ck.need} berries or mushrooms and she'll cook you ${ACM.Text.a(ck.name)} for $${ck.cost} (+${Math.round((ck.energy + ck.need * ck.perItem) * mm)}⚡). You have ${have}.</p>
      <button class="btn-green btn-sm" data-act="cafe-cook" ${have < ck.need || state.cash < ck.cost ? "disabled" : ""}>Cook me ${ACM.Text.a(ck.name)} ($${ck.cost})</button>`;
  }
  function cafeEat(id) {
    const m = ACM.CAFE.find(id);
    if (!m) return;
    if (!businessOpen("clara")) { toast("The café is closed. Clara serves from 7:30 AM to 5 PM.", "bad"); return; }
    if (!eat(m.cost, m.energy, m.name)) return;
    if (m.buff) { state.cafeBuff = { id: m.id, day: state.dayCount }; applyMaxEnergy(); setTimeout(() => toast(`${m.buff.label}! ${m.buff.desc}`, "good"), 900); }
    state.stats.cafeMeals = (state.stats.cafeMeals || 0) + 1;
    logEvent("cafe", { id: m.id });
    openProvisions(m.buff ? `Enjoy ${ACM.Text.your(m.name)}. ${m.buff.desc}` : "Enjoy! Eat well, work well.", "menu");
  }
  function cafeCook() {
    const ck = ACM.CAFE.cook;
    if (!businessOpen("clara")) { toast("The café is closed. Clara serves from 7:30 AM to 5 PM.", "bad"); return; }
    let left = ck.need;
    // use whatever there is most of first
    const order = ck.from.filter((id) => foodCount(id) > 0).sort((a, b) => foodCount(b) - foodCount(a));
    const have = order.reduce((a, id) => a + foodCount(id), 0);
    if (have < ck.need) { toast(`Clara needs ${ck.need} berries or mushrooms to cook with.`, "bad"); return; }
    if (state.cash < ck.cost) { toast("Not enough cash for that.", "bad"); return; }
    const used = [];
    order.forEach((id) => { while (left > 0 && foodCount(id) > 0) { takeFood(id); left--; used.push(ACM.FOODS[id].name); } });
    if (!eat(ck.cost, ck.energy + ck.need * ck.perItem, ck.name)) return;
    logEvent("cafe", { id: "forage_plate" });
    openProvisions(`Clara turned your ${[...new Set(used)].join(" and ").toLowerCase()} into ${ACM.Text.a(ck.name)}. Delicious!`, "menu");
  }
  function openProvisions(note, page) {
    if (page) cafePage = page;
    const rows = ACM.PROVISIONS.map((id) => {
      const f = ACM.FOODS[id];
      return `<tr><td>${f.icon} <strong>${f.name}</strong> <span class="item-meta">+${f.energy}⚡ · never spoils</span></td><td>You have ${foodCount(id)}</td><td><button class="btn-brass btn-sm" data-act="buy-food" data-id="${id}">Buy ($${f.price})</button></td></tr>`;
    }).join("");
    // foraged food Clara will buy: fresh pays full price, food on its last day pays half (sold oldest first)
    const forage = Object.keys(state.pantry || {}).filter((id) => ACM.FOODS[id] && ACM.FOODS[id].sell && foodCount(id) > 0);
    const left = cafeBuysLeft();
    const sellRows = forage.map((id) => {
      const f = ACM.FOODS[id], n = foodCount(id), q = Math.min(n, left), first = cafeSaleValue(id, 1), all = cafeSaleValue(id, q);
      return `<tr><td>${f.icon} <strong>${f.name}</strong> × ${n}<br><span class="item-meta">${escapeHtml(spoilNote(id))}</span></td>
        <td><button class="btn-brass btn-sm" data-act="sell-food" data-id="${id}" data-n="1" ${left ? "" : "disabled"}>Sell 1 ($${first})</button>
        ${q > 1 ? `<button class="btn-brass btn-sm" data-act="sell-food" data-id="${id}" data-n="${q}">Sell ${q === n ? "all " : ""}${q} ($${all})</button>` : ""}</td></tr>`;
    }).join("");
    const forageN = forage.reduce((a, id) => a + foodCount(id), 0);
    const tabs = [["menu", "🍲 Menu"], ["pantry", "🥫 Pantry food"], ["sell", "💵 Sell forage", forageN]];
    const nav = `<div class="page-nav" role="tablist">${tabs.map(([k, l, n]) => `<button type="button" role="tab" class="page-btn ${k === cafePage ? "on" : ""}" data-cafe-page="${k}">${l}${n ? ` <span class="rv-n">${n}</span>` : ""}</button>`).join("")}</div>`;
    const pages = {
      menu: cafeMenuHtml(),
      pantry: `<div class="tut-box"><strong>Clara:</strong> "Folks who work out in the bush take provisions. They keep in your pack and won't spoil. Eat one any time with the <strong>F</strong> key or from your Inventory."</div>
        <table class="shop-table"><tbody>${rows}</tbody></table>`,
      sell: `<p class="item-meta" id="cafe-sell">Clara: "Fresh berries and wild mushrooms go straight into my muffins and chowder. I'll pay full price for fresh picks, half for anything on its last day." ${left ? `She'll buy ${left} more today.` : "<strong>She has all she needs today.</strong>"}</p>
        ${sellRows ? `<table class="shop-table"><tbody>${sellRows}</tbody></table>` : `<p class="item-meta">You have no berries or mushrooms to sell. Forage in the woods (press E on a bush or mushroom patch).</p>`}`
    };
    openModal("Harbor Café Counter", walletBar() + `
      ${note ? `<p class="tag" style="background:#bbf7d0;margin-bottom:8px;">${escapeHtml(note)}</p>` : ""}
      ${nav}${pages[cafePage] || pages.menu}`);
    document.querySelectorAll("#modal-body [data-cafe-page]").forEach((b) => { b.onclick = () => openProvisions("", b.dataset.cafePage); });
  }
  function cafeBuysLeft() {
    if (!state.cafeBuys || state.cafeBuys.day !== state.dayCount) state.cafeBuys = { day: state.dayCount, n: 0 };
    return Math.max(0, ACM.CAFE_BUYS_PER_DAY - state.cafeBuys.n);
  }
  /* what Clara pays for the next n of this food, oldest picking first: full price fresh, half on its last day */
  function cafeSaleValue(id, n) {
    const f = ACM.FOODS[id], batches = ((state.pantry || {})[id] || []).filter((b) => b.n > 0).slice().sort((a, b) => a.d - b.d);
    let total = 0;
    for (const b of batches) for (let k = 0; k < b.n && n > 0; k++, n--) total += f.shelf - (state.dayCount - b.d) <= 1 ? Math.max(1, Math.round(f.sell / 2)) : f.sell;
    return total;
  }
  function sellFood(id, n) {
    const f = ACM.FOODS[id];
    if (!f || !f.sell) return;
    n = Math.min(n, foodCount(id), cafeBuysLeft());
    if (n <= 0) { toast("Clara: 'I've got all the berries and mushrooms I can use today. Come back tomorrow!'", ""); return; }
    const pay = cafeSaleValue(id, n);
    for (let k = 0; k < n; k++) takeFood(id);
    state.cash += pay;
    state.cafeBuys.n += n;
    if (ACM.Audio) ACM.Audio.sfx("coin");
    logEvent("sell_food", { id, n, val: pay });
    updateHUD();
    openProvisions(`Sold ${n} ${f.name} to Clara for $${pay}.`);
    const h = document.getElementById("cafe-sell"); if (h) h.scrollIntoView({ block: "start" });
  }
  function openForestReport() {
    const M = ACM.Map;
    const felledN = Object.keys(state.felled).length;
    const cap = M.natureTrees.length;
    const alive = cap - felledN + state.wild.length;
    const f = state.stats.felled || 0, p = state.stats.planted || 0;
    const rating = f === 0 ? "Untouched" : p >= f ? "Excellent steward" : p >= f * 0.5 ? "Good steward" : "Take more than you plant";
    openModal("Forest Report", `
      <p class="item-meta">Ranger MacLeod keeps this map of Blomidon's forest.</p>
      <div class="card-grid">
        <div class="item-card"><div class="item-title">The forest</div><p class="item-meta">Wild trees standing: <strong>${alive}</strong> of ${cap} (the valley's limit)<br>Young wild trees: ${state.wild.filter((t) => t.stage < 2).length}<br>Stumps waiting to regrow: ${felledN}</p></div>
        <div class="item-card"><div class="item-title">Your stewardship</div><p class="item-meta">Trees felled: <strong>${f}</strong> · Trees planted: <strong>${p}</strong><br>MacLeod's verdict: <strong>${rating}</strong></p></div>
        <div class="item-card"><div class="item-title">Seasonal forage</div><p class="item-meta">Spring: morel mushrooms<br>Summer: blueberries, raspberries, some chanterelles<br>Autumn: cranberries, raspberries, chanterelles<br>Winter: nothing. Pack provisions!</p></div>
      </div>
      ${ACM.Eggs ? `<div class="map-margin"><span>Scribbled in the margins:</span>${ACM.Eggs.marginNotes().map((n) => `<em>${escapeHtml(n)}</em>`).join("")}</div>` : ""}`);
  }
  function enterBuilding(bid) {
    const def = ACM.INTERIORS[bid];
    if (!def) return;
    if (def.needsLegacy && ACM.Story.stage(ACM.Game) < 5) { toast("The house is not ready yet.", ""); return; }
    if (def.needsStage != null && (state.homeStage || 0) < def.needsStage) { toast("Your homestead isn't ready to walk into yet. Keep building!", ""); return; }
    if (!ACM.World.shopOpen(bid, state.timeMin)) {
      const hm = (m) => ACM.ArtWorld.fmtTime(m) + (Math.floor(m / 60) % 24 < 12 ? " AM" : " PM");
      toast(`${def.name} is closed. Open ${hm(def.open[0])} to ${hm(def.open[1])}.`, "bad");
      if (ACM.Audio) ACM.Audio.sfx("bad");
      return;
    }
    logEvent("enter", { b: bid });
    if (ACM.Achievements) ACM.Achievements.entered(bid);                      // Shop Local
    ACM.World.enterBuilding(bid);
  }

  // =====================================================================
  //  TREES: fell, logs, regrowth
  // =====================================================================
  function logName(type) { return (ACM.LOGS[type] || {}).name || type; }

  // ---- equipped tool = the selected hotbar slot ----
  function heldTool() { const k = state.slots[state.sel]; return k && k.indexOf("tool:") === 0 ? k.slice(5) : null; }
  function equipHint(toolId) {
    const t = (ACM.TOOLS.find((x) => x.id === toolId) || {}).name || toolId;
    const i = state.slots.indexOf("tool:" + toolId);
    return i >= 0 && i < 12 ? `Equip ${ACM.Text.your(t)} first: press ${SLOT_KEYS[i]} (it's in hotbar slot ${i + 1}).` : `Equip ${ACM.Text.your(t)} first: open the backpack (I), pick it and press E.`;
  }
  function requireHeld(toolId) {
    if (heldTool() === toolId) return true;
    toast(equipHint(toolId), "bad");
    if (ACM.Audio) ACM.Audio.sfx("bad");
    return false;
  }
  // Felling takes several chops: harder woods take longer, each chop costs a little energy and time.
  const CHOPS = { pine: 6, cedar: 7, birch: 7, maple: 9, oak: 10, cherry: 9, walnut: 11 };
  let lastChop = 0;
  const CHOP_SWING_MS = 800;   // a pine (6 chops) falls 4 s after the first swing
  function fellTree(tx, ty, info) {
    if (!state.ownedTools.includes("felling_axe")) { toast("You need a felling axe to cut trees.", "bad"); return; }
    if (!requireHeld("felling_axe")) return;
    const L = ACM.LOGS[info.type];
    if (!L) { toast("That tree isn't worth cutting.", "bad"); return; }
    const now = Date.now();
    if (now - lastChop < CHOP_SWING_MS - 40) return;   // one swing every 0.8 s, whether E is tapped or held
    const ce = Math.max(1, Math.round(2 * perkFx().fellEnergy));
    if (!needEnergy(ce)) return;
    lastChop = now;
    const kk = ty * ACM.Map.W + tx;
    if (!state.chops) state.chops = {};
    const need = CHOPS[info.type] || 7;
    const done = (state.chops[kk] || 0) + 1;
    spendTime(2, ce);
    if (done < need) {
      state.chops[kk] = done;
      if (ACM.Audio) ACM.Audio.sfx("chop");
      if (ACM.World.spawnBurst) ACM.World.spawnBurst(tx, ty, "leaves");
      if (done === 1) toast(`Chop! This ${logName(info.type).toLowerCase()} tree will take about ${need} chops. Keep swinging.`, "");
      updateHUD();
      return;
    }
    delete state.chops[kk];
    const k = ty * ACM.Map.W + tx;
    let n = L.yieldFell;
    if (info.kind === "planted") {
      state.trees = state.trees.filter((t) => t !== info.obj);
      n += 1;
    } else if (info.kind === "wild") {
      state.wild = state.wild.filter((t) => t !== info.obj);
      state.trees = state.trees.filter((t) => t !== info.obj);
    } else {
      if (!state.felled) state.felled = {};
      state.felled[k] = state.dayCount;
    }
    state.logs[info.type] = (state.logs[info.type] || 0) + n;
    state.stats.felled = (state.stats.felled || 0) + 1;
    let extra = "";
    const sid = "sapling_" + info.type;
    if (ACM.SAPLINGS.some((s) => s.id === sid) && Math.random() < 0.4) {
      state.saplingBag[sid] = (state.saplingBag[sid] || 0) + 1;
      extra = ` A ${logName(info.type).toLowerCase()} sapling was lying in the leaf litter. It's in your bag!`;
    }
    if (ACM.Audio) { ACM.Audio.sfx("chop"); setTimeout(() => ACM.Audio.sfx("chop"), 230); setTimeout(() => ACM.Audio.sfx("fell"), 520); }
    if (ACM.World.spawnBurst) ACM.World.spawnBurst(tx, ty, "leaves");
    toast(`TIMBER! +${n} ${logName(info.type)} log${n > 1 ? "s" : ""}.${extra}`, "good");
    logEvent("fell", { type: info.type, kind: info.kind });
    tutDone("fell");
    updateHUD();
    renderPlantBar();
    maybeSquirrel(tx, ty);
  }

  // A rare surprise: a giant squirrel lives in some hollow trunks. Every tree felled since the last sighting makes the
  // next one likelier (the count carries over from day to day); seeing the squirrel starts the count again.
  function squirrelChance(n) { return Math.min(0.4, 0.02 + 0.015 * (n - 1)); }
  function maybeSquirrel(tx, ty) {
    if (!state.squirrelOdds) state.squirrelOdds = { n: (state.feltToday && state.feltToday.day === state.dayCount) ? state.feltToday.n : 0 };
    state.squirrelOdds.n++;
    const n = state.squirrelOdds.n;
    if (Math.random() >= squirrelChance(n)) return false;
    state.squirrelOdds.n = 0;                                                  // a sighting: the odds start over
    logEvent("squirrel", { n });
    if (ACM.Achievements) ACM.Achievements.squirrel();                        // Animal Spotter
    setTimeout(() => {
      openModal("A GIANT SQUIRREL!", `<div style="text-align:center">
        <canvas id="sq-art" style="width:288px;height:256px;image-rendering:pixelated;max-width:100%"></canvas>
        <p><strong>The tree was hollow, and something enormous was living in it!</strong></p>
        <p class="item-meta">A squirrel the size of a dog launches out of the stump, chattering furiously. You drop your axe and run.</p>
        <div class="dialog-actions"><button class="btn-brass" id="sq-run">Run for it!</button></div></div>`);
      if (ACM.ArtCritters) ACM.ArtCritters.drawSquirrel(document.getElementById("sq-art"));
      if (ACM.Audio) ACM.Audio.sfx("bad");
      document.getElementById("sq-run").onclick = () => {
        closeModal();
        const caught = () => collapseAtMidnight({
          noLoss: true, event: "squirrel_day_end", title: "Chased home",
          html: `<p><strong>The giant squirrel caught up with you!</strong></p>
            <p class="item-meta">You hid in the workshop until dark, bruised and out of breath. The day is over. The more trees you fell, the more likely you are to disturb something living in them.</p>
            <div class="dialog-actions"><button class="btn-wood" data-act="close">OK</button></div>`
        });
        const safe = () => { logEvent("squirrel_escape", {}); toast("You made it to cover and the squirrel gave up. Phew!", "good"); };
        if (ACM.World.startChase && tx != null) { toast("RUN for cover: your workshop or any building's door! You have a 3 second head start.", "bad"); ACM.World.startChase(tx, ty, caught, safe); }
        else caught();
      };
    }, 700);
    return true;
  }

  function handleTileAction(tx, ty) {
    const fg = ACM.Map.forageIndex.get(ty * ACM.Map.W + tx);
    if (fg && !ACM.World.treeInfoAt(tx, ty) && ACM.Forage.available(state, fg)) { harvestForage(fg.i); return; }
    const info = ACM.World.treeInfoAt(tx, ty);
    if (heldTool() === "watering_can" && ACM.Daily) {
      if (info && info.kind === "planted" && info.stage < 2) { ACM.Daily.water(info.obj, tx, ty); renderPlantBar(); updateHUD(); }
      else if (info && info.stage >= 2) toast("This tree is grown. Save your water for young saplings.", "");
      else if (info) toast("Wild seedlings look after themselves. Water the saplings you planted.", "");
      else toast("Face a young sapling you planted and press E to water it.", "");
      return;
    }
    if (info) {
      if (info.stage >= 2) fellTree(tx, ty, info);
      else if (heldTool() === "felling_axe") {
        // young trees can't be felled, but they can be dug up again (so nobody gets boxed in by their own saplings)
        if (info.kind === "planted") {
          state.trees = state.trees.filter((t) => t !== info.obj);
          const sid = info.obj.saplingId;
          if (sid) state.saplingBag[sid] = (state.saplingBag[sid] || 0) + 1;
          toast(`You dug up the young ${logName(info.type).toLowerCase()}. The sapling is back in your bag.`, "good");
        } else {
          state.wild = state.wild.filter((t) => t !== info.obj);
          toast(`You pulled up a wild ${logName(info.type).toLowerCase()} seedling.`, "good");
        }
        spendTime(3, 1);
        if (ACM.Audio) ACM.Audio.sfx("plant");
        renderPlantBar();
        updateHUD();
      } else {
        const o = info.obj;
        toast(`${logName(info.type)} — ${info.stage === 0 ? "just a seedling" : "young sapling"} (${o.daysGrown}/${o.growDays} days). Check back later!`);
      }
      return;
    }
    const sid = selectedSaplingId();
    if (!sid) return;
    const res = plantCheck(tx, ty);
    if (!res.ok) { toast(res.reason, "bad"); return; }
    if (!needEnergy(2)) return;
    const sap = ACM.SAPLINGS.find((s) => s.id === sid);
    state.saplingBag[sid]--;
    state.trees.push(makeTree(sap, tx, ty, Math.min(perkFx().growBonus, sap.growDays - 1)));
    if (ACM.Daily) ACM.Daily.onPlanted(state.trees[state.trees.length - 1]);
    if (state.saplingBag[sid] <= 0) state.selectedSapling = availableSaplingIds()[0] || null;
    state.stats.planted = (state.stats.planted || 0) + 1;
    spendTime(5, 2);
    if (ACM.Audio) ACM.Audio.sfx("plant");
    toast(`Planted ${sap.species}! It will be ready in ${sap.growDays} days.`, "good");
    logEvent("plant", { sap: sid });
    tutDone("plant");
    renderPlantBar();
    updateHUD();
  }

  // Wild trees spread slowly from existing trees, only on the forest's own tiles, and never past the original forest size.
  function growForest() {
    const M = ACM.Map, W = M.W;
    if (!state.wild) state.wild = [];
    if (!state.felled) state.felled = {};
    state.wild.forEach((t) => {
      if (t.stage < 2) {
        t.daysGrown = (t.daysGrown || 0) + 1;
        t.stage = t.daysGrown >= t.growDays ? 2 : t.daysGrown >= 1 ? 1 : 0;
      }
    });
    const cap = M.natureTrees.length;
    let alive = cap - Object.keys(state.felled).length + state.wild.length;
    const pt = ACM.World.getPlayerTile();
    const wildAt = new Map();
    state.wild.forEach((t) => wildAt.set(t.ty * W + t.tx, t));
    let seeded = 0;
    for (let a = 0; a < 500 && seeded < 5 && alive < cap; a++) {
      const i = M.regrowTiles[Math.floor(Math.random() * M.regrowTiles.length)];
      const tx = i % W, ty = Math.floor(i / W);
      if (state.felled[i] != null && state.dayCount - state.felled[i] < 3) continue;
      if ((M.treasure || []).some((q) => !(state.treasure && state.treasure[q.id]) && (q.zone || [q.i]).includes(i))) continue;   // never over the money mushrooms
      if (ACM.World.isBlockedTile(tx, ty) || wildAt.has(i)) continue;
      if (Math.abs(tx - pt.tx) <= 1 && Math.abs(ty - pt.ty) <= 1) continue;
      let near = null;
      for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2 && !near; dx++) {
        const j = (ty + dy) * W + (tx + dx);
        if (!M.inb(tx + dx, ty + dy)) continue;
        const w = wildAt.get(j);
        if (w) near = w.type;
        else if (M.natureIndex.has(j) && state.felled[j] == null) near = M.natureIndex.get(j).type;
      }
      if (!near) continue;
      if (ACM.World.wouldTrap && ACM.World.wouldTrap(tx, ty)) continue;   // never let the forest wall the player in
      const nt = { tx, ty, type: near, stage: 0, daysGrown: 0, growDays: 4, wild: true };
      state.wild.push(nt);
      wildAt.set(i, nt);
      seeded++; alive++;
    }
  }

  // =====================================================================
  //  LUMBER RACK: sell or mill logs, sell boards
  // =====================================================================
  function lumberDef(id) { return ACM.LUMBER.find((x) => x.id === id); }
  function missingMillTools(L) { return L.needs.filter((t) => !state.ownedTools.includes(t)); }
  function toolName(id) { const t = ACM.TOOLS.find((x) => x.id === id); return t ? t.name : id; }

  // The sawmill only needs so much wood each day: the first 12 items sold are paid in full, the rest at a quarter.
  const MARKET_FULL = 12;
  function marketValue(unit, n) {
    if (!state.market || state.market.day !== state.dayCount) state.market = { day: state.dayCount, n: 0 };
    let tot = 0;
    for (let i = 0; i < n; i++) tot += Math.max(1, Math.round(unit * (state.market.n + i < MARKET_FULL ? 1 : 0.25)));
    return tot;
  }
  function marketNote() {
    if (!state.market || state.market.day !== state.dayCount) return "";
    const left = Math.max(0, MARKET_FULL - state.market.n);
    return left > 0 ? `Routledge will buy ${left} more item${left === 1 ? "" : "s"} at full price today.` : "Routledge has all the wood he needs today. Anything more sells at a quarter price. Try again tomorrow.";
  }
  /* The Lumber Rack, in three tabs so each one does one job: Mill logs into boards, Sell logs and spare boards,
     and My boards (what's on the rack, with green boards to stack and dry). */
  let rackPage = null;
  function openLumberRack(note, page) {
    rackReturn = null;
    const logs = Object.entries(state.logs || {}).filter(([, n]) => n > 0);
    const boards = Object.entries(state.lumberStock || {}).filter(([id, n]) => n > 0 && lumberDef(id));
    if (page) rackPage = page;
    if (!rackPage) rackPage = logs.length ? "mill" : "boards";
    const nLogs = logs.reduce((t, [, n]) => t + n, 0);
    const millRows = logs.map(([type, n]) => {
      const L = ACM.LOGS[type], ld = lumberDef(L.lumberId), miss = missingMillTools(L);
      return `<tr><td><strong>${L.name}</strong> × ${n}<br><span class="item-meta">becomes ${ld ? escapeHtml(ld.name) : "boards"} (+${ACM.LOG_BOARDS} ${ld ? escapeHtml(ld.unitLabel) : "units"} a log)</span></td>
        <td>${miss.length ? `<span class="tag">Mill it yourself: needs ${miss.map(toolName).join(", ")}</span>` : `<button class="btn-brass btn-sm" data-act="log-mill" data-type="${type}">Mill it myself (free)</button>`}
            <button class="btn-wood btn-sm" data-act="log-mill-paid" data-type="${type}">Routledge mills it (${perkFx().millFree ? "free" : "$" + ACM.LOG_MILL_FEE})</button></td></tr>`;
    }).join("");
    const sellLogRows = logs.map(([type, n]) => {
      const L = ACM.LOGS[type], each = Math.round(L.sell * perkFx().sellMult);
      return `<tr><td><strong>${L.name} log</strong> × ${n}</td><td><button class="btn-brass btn-sm" data-act="log-sell" data-type="${type}" data-n="1">Sell 1 ($${each})</button>
        ${n > 1 ? `<button class="btn-wood btn-sm" data-act="log-sell" data-type="${type}" data-n="${n}">Sell all ($${each * n})</button>` : ""}</td></tr>`;
    }).join("");
    const sellBoardRows = boards.map(([id, n]) => {
      const l = lumberDef(id), pr = Math.max(1, Math.round(l.pricePerUnit * ACM.LUMBER_SELL_RATIO));
      return `<tr><td><strong>${l.name}</strong> × ${n} ${l.unitLabel}</td><td><button class="btn-wood btn-sm" data-act="board-sell" data-id="${id}">Sell 1 ($${pr})</button></td></tr>`;
    }).join("");
    const boardRows = boards.map(([id, n]) => {
      const l = lumberDef(id), g = ACM.Daily ? ACM.Daily.greenOf(id) : 0;
      return `<tr><td><strong>${l.name}</strong> × ${n} ${l.unitLabel}${g ? `<br><span class="item-meta" style="color:#9a3412">${g} green (fresh-milled): dry them before a commission</span>` : ""}</td>
        <td>${g >= 2 ? `<button class="btn-brass btn-sm" data-act="rack-dry" data-id="${id}" data-n="${g}">Stack the ${g} green to dry</button>` : `<span class="item-meta">${escapeHtml(l.milled.toUpperCase())}</span>`}</td></tr>`;
    }).join("");
    const tabs = [["mill", "🪵 Mill logs", nLogs], ["sell", "💵 Sell", 0], ["boards", "📦 My boards", boards.length]];
    const nav = `<div class="page-nav" role="tablist">${tabs.map(([k, l, n]) => `<button type="button" role="tab" class="page-btn ${k === rackPage ? "on" : ""}" data-rack-page="${k}">${l}${n ? ` <span class="rv-n">${n}</span>` : ""}</button>`).join("")}</div>`;
    const pages = {
      mill: `<p class="item-meta">Turn logs into boards for your commissions. Milling yourself is free but needs the right machines; Routledge will do it for a small fee.</p>
        ${millRows ? `<table class="shop-table"><tbody>${millRows}</tbody></table>` : "<p class='item-meta'>No logs. Fell a tree with your axe to get some.</p>"}`,
      sell: `<p class="item-meta">${marketNote() || "Routledge will buy 12 items at full price each day."}</p>
        ${sellLogRows || sellBoardRows ? `<table class="shop-table"><tbody>${sellLogRows}${sellBoardRows}</tbody></table>
          ${sellBoardRows ? `<p class="item-meta">Boards sell for ${Math.round(ACM.LUMBER_SELL_RATIO * 100)}% of their buying price. Keep what you need for commissions!</p>` : ""}` : "<p class='item-meta'>Nothing to sell. Fell a tree for logs.</p>"}`,
      boards: boardRows ? `<table class="shop-table"><tbody>${boardRows}</tbody></table>` : "<p class='item-meta'>The rack is empty. Mill some logs, or buy boards at Routledge's sawmill.</p>"
    };
    openModal("Lumber Rack & Log Pile", walletBar() + `
      ${note ? `<p class="tag" style="background:#bbf7d0;margin-bottom:8px;">${escapeHtml(note)}</p>` : ""}
      ${nav}${pages[rackPage]}`);
    document.querySelectorAll("#modal-body [data-rack-page]").forEach((el) => { el.onclick = () => openLumberRack("", el.dataset.rackPage); });
  }

  function rackAction(el) {
    const act = el.dataset.act, type = el.dataset.type;
    const back = rackReturn || openLumberRack;          // stay in Routledge's window if that's where the click came from
    // selling logs and boards, or paying for milling, goes through Routledge, who only trades in business hours
    if (["log-sell", "board-sell", "log-mill-paid"].includes(act) && !businessOpen("routledge")) { toast("Routledge's sawmill is closed for the day. He buys logs and boards from 7:30 AM to 5 PM.", "bad"); return; }
    const L = type ? ACM.LOGS[type] : null;
    if (act === "log-sell") {
      const n = Math.min(Number(el.dataset.n) || 1, state.logs[type] || 0);
      if (n <= 0) return;
      state.logs[type] -= n;
      const sellVal = marketValue(L.sell * perkFx().sellMult, n);
      state.market.n += n;
      state.cash += sellVal;
      if (ACM.Audio) ACM.Audio.sfx("coin");
      logEvent("sell_log", { type, n, val: sellVal });
      tutDone("rack");
      updateHUD();
      back(`Sold ${n} ${L.name} log${n > 1 ? "s" : ""} for $${sellVal}.`);
    } else if (act === "log-mill" || act === "log-mill-paid") {
      if ((state.logs[type] || 0) < 1) return;
      const paid = act === "log-mill-paid";
      const count = paid ? Math.max(1, Math.min(Number(el.dataset.n) || 1, state.logs[type] || 0)) : 1;
      if (paid) {
        const fee = (perkFx().millFree ? 0 : ACM.LOG_MILL_FEE) * count;
        if (state.cash < fee) { toast("Not enough cash for Routledge's fee.", "bad"); return; }
        state.cash -= fee;
      } else {
        if (missingMillTools(L).length) { toast("You don't own the machines for that yet.", "bad"); return; }
        if (!needEnergy(2)) return;
        spendTime(15, 2);
        if (ACM.Edge) ACM.Edge.wearMill(state, L.needs, count);
      }
      state.logs[type] -= count;
      state.lumberStock[L.lumberId] = (state.lumberStock[L.lumberId] || 0) + ACM.LOG_BOARDS * count;
      // your own milling makes green boards (Routledge's come out of his kiln dry)
      const firstGreen = !paid && ACM.Daily && !state.toldGreen;
      if (!paid && ACM.Daily) ACM.Daily.addGreen(L.lumberId, ACM.LOG_BOARDS * count);
      if (firstGreen) { state.toldGreen = true; setTimeout(() => toast("Routledge: 'Fresh off the saw, those boards are green: full of water. Build with them now and they'll shrink and open up in the client's house. Stack them to dry outside your workshop's east wall first.'", ""), 1600); }
      if (ACM.Audio) ACM.Audio.sfx("good");
      logEvent("mill", { type, paid, n: count });
      tutDone("rack");
      updateHUD();
      const milledMsg = `Milled ${count} ${L.name} log${count > 1 ? "s" : ""} into ${ACM.LOG_BOARDS * count} ${lumberDef(L.lumberId).unitLabel} of ${paid ? "kiln-dried " : "green "}${lumberDef(L.lumberId).name}.${paid ? "" : " Dry it at the drying stack before you build with it."}`;
      if (!paid && ACM.ShopFX) ACM.ShopFX.mill(() => back(milledMsg)); else back(milledMsg);
    } else if (act === "board-sell") {
      const l = lumberDef(el.dataset.id);
      if (!l || (state.lumberStock[l.id] || 0) < 1) return;
      state.lumberStock[l.id]--;
      const p = marketValue(l.pricePerUnit * ACM.LUMBER_SELL_RATIO, 1);
      state.market.n += 1;
      state.cash += p;
      if (ACM.Audio) ACM.Audio.sfx("coin");
      logEvent("sell_board", { id: l.id });
      updateHUD();
      back(`Sold 1 ${l.unitLabel} of ${l.name} for $${p}.`);
    }
  }

  // =====================================================================
  //  COMMISSIONS: take on several, work on one at a time
  // =====================================================================
  const MAX_JOBS = 4;
  function freshProgress() {
    return { lumberAssigned: null, cutIndex: 0, completedTools: [], nailChecked: false, squared: false, piloted: false, fastened: false, mistakes: 0 };
  }
  function projectById(id) { return (ACM.PROJECTS || []).find((p) => p.id === id) || null; }

  // The boat waits for spring: in winter the river ices over, so the row boat can't be offered, built or launched.
  const winterHold = (p) => !!(p && p.boat && state.season === "Winter");
  function switchActive(pid) {
    if (winterHold(projectById(pid))) pid = state.accepted.find((id) => !winterHold(projectById(id))) || null;
    if (state.activeProjectId && state.activeProjectId !== pid) state.jobStash[state.activeProjectId] = state.jobProgress;
    state.activeProjectId = pid;
    if (pid) { state.jobProgress = state.jobStash[pid] || freshProgress(); delete state.jobStash[pid]; }
    else state.jobProgress = freshProgress();
  }

  function acceptJob(pid) {
    if (state.accepted.includes(pid)) return false;
    if (state.accepted.length >= MAX_JOBS) { toast(`You can carry ${MAX_JOBS} commissions at a time. Finish or drop one first.`, "bad"); return false; }
    state.accepted.push(pid);
    if (!state.activeProjectId) switchActive(pid);
    logEvent("accept", { pid });
    if (ACM.Audio) ACM.Audio.sfx("good");
    updateHUD();
    return true;
  }

  function progressOf(pid) { return pid === state.activeProjectId ? state.jobProgress : state.jobStash[pid]; }
  // Once a board has been marked, cut or milled (or a mistake made), the work has started and the wood is spent.
  // Otherwise dropping and re-accepting would wipe the mistake count for free, dodging a refused delivery.
  function buildStarted(prog) {
    return !!(prog && prog.lumberAssigned && (prog.cutIndex > 0 || prog.mistakes > 0 || (prog.completedTools || []).length));
  }

  function dropJob(pid) {
    const job = projectById(pid);
    const prog = progressOf(pid);
    const started = buildStarted(prog);
    let refunded = false;
    if (job && prog && prog.lumberAssigned && !started) {
      state.lumberStock[prog.lumberAssigned] = (state.lumberStock[prog.lumberAssigned] || 0) + job.lumberReq.units;
      refunded = true;
    }
    state.accepted = state.accepted.filter((x) => x !== pid);
    delete state.jobStash[pid];
    if (pid === state.activeProjectId) { state.activeProjectId = null; switchActive(state.accepted[0] || null); }
    if (started) state.stats.dropped = (state.stats.dropped || 0) + 1;
    logEvent("drop", { pid, started, mistakes: (prog && prog.mistakes) || 0, cuts: (prog && prog.cutIndex) || 0, refunded });
    updateHUD();
    if (started) toast("Commission dropped. The cut pieces went in the offcut bin.", "bad");
    else if (refunded) toast("Commission dropped. The uncut boards went back on your rack.", "good");
  }

  function askDropJob(pid) {
    const job = projectById(pid);
    if (!job) return;
    if (!buildStarted(progressOf(pid))) { dropJob(pid); updateObjective(); openTownBoard(); return; }
    const prog = progressOf(pid);
    openModal("Drop this commission?", `<p>You've already started on the <strong>${escapeHtml(job.title)}</strong>. The boards are marked and cut, so <strong>the wood can't go back on the rack</strong>.</p>
      <p class="item-meta">Mistakes so far: ${prog.mistakes || 0}. If it's going badly, finishing it still teaches you something. A delivery the client refuses costs the same wood.</p>
      <div class="dialog-actions"><button class="btn-wood" data-act="job-drop-yes" data-pid="${escapeHtml(pid)}">Drop it, lose the wood</button><button class="btn-brass" data-act="job-drop-no">Keep working on it</button></div>`);
  }

  /* Repeat orders. Each delivery of the same commission in the last REPEAT_DAYS game days takes 25% off the
     next one (fading out as the days pass), never below 40%, so an old favourite always pays something and
     demand comes back. Saves from before this (no delivery days) count as fully recovered. */
  const REPEAT_DAYS = 6, REPEAT_STEP = 0.25, REPEAT_FLOOR = 0.4;
  function repeatInfo(p) {
    if (!p || p.design || p.heritage || p.cabin) return { factor: 1, eff: 0, recover: 0, built: 0 };
    const days = (state.events || []).filter((e) => e && e.t === "deliver" && e.pid === p.id).map((e) => e.d || 0);
    const eff = days.reduce((a, d) => a + Math.max(0, 1 - (state.dayCount - d) / REPEAT_DAYS), 0);
    const factor = Math.max(REPEAT_FLOOR, 1 - REPEAT_STEP * eff);
    const recover = days.length ? Math.max(0, Math.ceil(REPEAT_DAYS - (state.dayCount - Math.max(...days)))) : 0;
    return { factor, eff, recover, built: state.completedProjectIds.filter((id) => id === p.id).length };
  }
  const payFor = (p) => Math.max(1, Math.round(p.basePay * repeatInfo(p).factor));
  const payNote = (p) => { const r = repeatInfo(p); return r.factor < 1 ? `$${payFor(p)} <span class="item-meta">(repeat order, ${Math.round(r.factor * 100)}% · full pay again in ${r.recover} day${r.recover === 1 ? "" : "s"})</span>` : `$${p.basePay}`; };

  function openTownBoard() {
    const tierOK = ACM.tierFor(state.stars);
    const mine = state.accepted.map(projectById).filter(Boolean);
    const open = ACM.PROJECTS.filter((p) => !p.heritage && !p.design && !p.cabin && !(p.boat && state.boat) && !winterHold(p) && p.tier <= tierOK && !state.accepted.includes(p.id) && !pendingProduct(p.id));
    const card = (p, mineFlag) => {
      const isActive = state.activeProjectId === p.id;
      const doneCount = state.completedProjectIds.filter((id) => id === p.id).length;
      return `<div class="item-card ${isActive ? "owned job-slot" : ""}">
        <div>
          <div class="item-title">${p.title}</div>
          <div class="item-meta">Client: ${p.client} | Pays: <strong>${payNote(p)}</strong> | up to +${repGain(p.starGain).toFixed(2)}★ | Tier ${p.tier}</div>
          <p class="item-meta" style="margin-top:4px;">${p.desc}</p>
          <p class="item-meta" style="margin-top:4px;"><strong>Stock:</strong> ${p.lumberReq.units} units${p.lumberReq.preferredId ? ` · <strong>Best wood:</strong> ${(lumberDef(p.lumberReq.preferredId) || {}).name || ""}` : ` (${p.lumberReq.allowedIds.map((id) => (lumberDef(id) || {}).name || id).join(" / ")})`}</p>
          ${ACM.Sheet ? `<div style="margin-top:4px;">${ACM.Sheet.button(p.id)}</div>` : ""}
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-top:6px; gap:6px; flex-wrap:wrap;">
          ${doneCount > 0 ? `<span class="tag">Built ${doneCount}×</span>` : `<span></span>`}
          ${mineFlag
            ? `<span>${isActive ? `<span class="tag" style="background:#bbf7d0;">Working on this</span>` : winterHold(p) ? `<span class="tag" style="background:#dbeafe;">On hold until spring: the river is frozen</span>` : `<button class="btn-green btn-sm" data-act="job-switch" data-pid="${p.id}">Work on this</button>`}
               <button class="btn-wood btn-sm" data-act="job-drop" data-pid="${p.id}">${buildStarted(progressOf(p.id)) ? "Drop (wood is lost)" : "Drop"}</button></span>`
            : `<button class="btn-brass btn-sm" data-act="job-accept" data-pid="${p.id}">Accept</button>`}
        </div></div>`;
    };
    const hoBoard = handOverButtons("board");
    openModal("Blomidon Commission Board", `
      ${hoBoard ? `<div class="item-card owned"><div class="item-title">Ready to hand in</div><p class="item-meta">The Town Hall clerk will take finished pieces for the Council, the Historical Society and the Centennial Committee.</p><div class="dialog-actions" style="flex-wrap:wrap;">${hoBoard}</div></div>` : ""}
      <div class="npc-banner"><div><strong>Village Commission Board</strong>
        <p class="item-meta">Take on up to ${MAX_JOBS} commissions at once. You build one at a time: pick which one you're working on at the Layout Bench. Cash buys tools and wood. Rating (★) unlocks higher-tier, better-paid work.</p></div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          ${houseBuilt() ? `<span class="item-meta">Sleep in your bed at home.</span>` : `<button class="btn-wood btn-sm" data-act="sleep">${sleepLabel()}</button>`}
          <button class="btn-wood btn-sm" data-act="howto">How it works</button></div>
      </div>
      <h3>Your commissions (${mine.length}/${MAX_JOBS})</h3>
      <div class="card-grid">${mine.map((p) => card(p, true)).join("") || "<p class='item-meta'>None right now.</p>"}</div>
      <div class="tut-box" style="margin-top:12px;"><strong>Looking for work?</strong> New commissions come from your neighbours: chat with them and they'll tell you what they need.
        ${(() => { const w = whoHasWork(); return w.length ? ` Right now, <strong>${w.map((n) => escapeHtml(n.name)).join(", ")}</strong> could use your help.` : " Nobody needs anything at your level right now. A higher rating unlocks bigger jobs."; })()}</div>
      ${ACM.OddJobs ? ACM.OddJobs.boardHtml() : ""}
    `);
  }

  // =====================================================================
  //  NPC DIALOGUE, GIFTS, FRIENDSHIP
  // =====================================================================
  const MEALS = { clara: { name: "Bowl of chowder", cost: 6, energy: 45 }, mateo: { name: "Fresh bread & cheese", cost: 3, energy: 20 } };
  const INTROS = {
    get seymour() { return `Ah, there you are. ${state.assess && state.assess.pre ? "Found the shop, good." : "I'm Seymour. I sold your grandfather every chisel he owned."} Now, listen. Everything in Blomidon runs on three things. <strong>Cash</strong> buys tools, boards and saplings. <strong>Rating (★)</strong> is your reputation: careful work raises it, and a higher rating unlocks bigger commissions that pay better. And <strong>energy</strong> runs out as you work, so eat and sleep. Start with that birdhouse in your workshop. Careless mistakes mean lower pay and less rating, so take your time.`; },
    routledge: `Routledge, sawmill and nursery. If you've got an axe, you can fell any tree in the valley for logs. Sell the logs to me, or mill them into boards for your commissions. Plant a sapling for every tree you take and the forest will thank you.`,
    clara: `Welcome to the Harbor Café! If your energy is running low, a hot bowl of chowder will set you right. I keep the best seat for woodworkers.`
  };

  function relOf(id) {
    if (!state.rel[id]) state.rel[id] = { pts: 0, talkDay: -1, giftDay: -1, met: false, seen: {} };
    return state.rel[id];
  }
  function npcById(id) { return (ACM.NPCS || []).find((n) => n.id === id); }
  // neighbours who sell things only trade during business hours (7:30 AM to 5 PM)
  const SELLERS = ["seymour", "routledge", "clara", "mateo"];
  function businessOpen(id) {
    const t = state.timeMin == null ? 480 : state.timeMin;
    const def = ACM.INTERIORS && Object.values(ACM.INTERIORS).find((d) => d.owner === id);
    return def && def.open ? t >= def.open[0] && t < def.open[1] : t >= 450 && t < 1020;
  }
  /* Hearts are drawn as tiny pixel images, not the ♥ character: iPhones show ♥ as a red emoji and ignore the pale
     colour used for empty hearts, which made every heart look full there. */
  const HEART_PATH = "M1 0h2v1h1V0h2v1h1v2H6v1H5v1H4v1H3V5H2V4H1V3H0V1h1z";
  const heartSvg = (full) => `<svg class="hrt ${full ? "full" : "empty"}" viewBox="0 0 7 6" width="11" height="10" aria-hidden="true" shape-rendering="crispEdges"><path d="${HEART_PATH}"/></svg>`;
  function heartsHtml(h) { let s = ""; for (let i = 0; i < 10; i++) s += heartSvg(i < h); return `<span class="hearts" role="img" aria-label="${h} of 10 hearts">${s}</span>`; }

  /* Friendship grows a little each day: at most 100 points (one heart) per neighbour per game day,
     however many chats and gifts. Lost points (a disliked gift) always count. */
  const DAILY_FRIEND_CAP = 100;
  function addFriend(id, pts, opts) {
    const r = relOf(id);
    const before = ACM.NPC_HELPERS.heartsFor(r.pts);
    if (pts > 0 && !(opts && opts.bonus)) {             // a one-off bonus skips the daily friendship cap
      if (!r.today || r.today.d !== state.dayCount) r.today = { d: state.dayCount, n: 0, told: false };
      const room = Math.max(0, DAILY_FRIEND_CAP - r.today.n);
      if (pts > room) {
        if (!r.today.told) { r.today.told = true; setTimeout(() => toast(`You and ${npcById(id).name} have had a good day. Friendships grow a little at a time: come back tomorrow.`, ""), 600); }
        pts = room;
      }
      r.today.n += pts;
      if (!pts) return;
    }
    r.pts = Math.max(0, Math.min(1000, r.pts + pts));
    const after = ACM.NPC_HELPERS.heartsFor(r.pts);
    if (after > before) { if (ACM.Audio) ACM.Audio.sfx("heart"); toast(`${npcById(id).name} is warming up to you! (${after}♥)`, "good");
      (ACM.PERKS[id] || []).filter((p) => p.h === after).forEach((p) => { toast(`Reward unlocked: ${p.name}! ${p.desc}`, "good"); logEvent("perk", { npc: id, perk: p.name }); });
      updateHUD(); }
  }

  /* picture, kind and a short description for anything you can give */
  function giftInfo(key) {
    if (key.startsWith("log_")) { const t = key.slice(4), L = ACM.LOGS[t] || {}; return { icon: "log:" + t, kind: "Log", desc: `A fresh-cut ${String(L.name || t).toLowerCase()} log, ready to mill into boards.` }; }
    if (ACM.FOODS[key]) { const f = ACM.FOODS[key]; return { icon: "food:" + key, kind: "Food", desc: `Restores ${f.energy} energy. ${f.shelf == null ? "Keeps forever." : "Best eaten fresh."}` }; }
    const s = (ACM.SAPLINGS || []).find((x) => x.id === key);
    if (s) return { icon: "sapling:" + key, kind: "Sapling", desc: String(s.desc || `A young ${s.species} tree.`).split(". ")[0] + "." };
    const l = lumberDef(key);
    if (l) return { icon: "board:" + key, kind: "Lumber", desc: String(l.desc || "").split(". ")[0].replace(/\.$/, "") + "." };
    return { icon: "board:" + key, kind: "", desc: "" };
  }
  function itemName(key) {
    if (key.startsWith("log_")) return logName(key.slice(4)) + " log";
    if (ACM.FOODS[key]) return ACM.FOODS[key].name;
    const l = lumberDef(key); if (l) return l.name;
    const s = ACM.SAPLINGS.find((x) => x.id === key); if (s) return s.species + " sapling";
    return key;
  }
  function giftables() {
    const out = [];
    Object.entries(state.lumberStock).forEach(([id, n]) => n > 0 && out.push([id, n]));
    Object.entries(state.logs).forEach(([t, n]) => n > 0 && out.push(["log_" + t, n]));
    Object.entries(state.saplingBag).forEach(([id, n]) => n > 0 && out.push([id, n]));
    Object.keys(state.pantry).forEach((id) => foodCount(id) > 0 && ACM.FOODS[id] && out.push([id, foodCount(id)]));
    return out;
  }
  // Boards the active commission still needs (not yet pulled onto the bench) can't be given away:
  // returns that commission's title when giving one more of `key` would leave too few, else null.
  function neededForJob(key) {
    const job = getActiveProject();
    if (!job || (state.jobProgress && state.jobProgress.lumberAssigned) || !job.lumberReq.allowedIds.includes(key)) return null;
    const have = job.lumberReq.allowedIds.reduce((t, lid) => t + (state.lumberStock[lid] || 0), 0);
    return have - 1 < job.lumberReq.units ? job.title : null;
  }
  function takeItem(key) {
    if (ACM.FOODS[key]) takeFood(key);
    else if (key.startsWith("log_")) state.logs[key.slice(4)]--;
    else if (key.startsWith("sapling_")) { state.saplingBag[key]--; if (state.saplingBag[key] <= 0 && state.selectedSapling === key) state.selectedSapling = availableSaplingIds()[0] || null; renderPlantBar(); }
    else state.lumberStock[key]--;
  }

  /* What a neighbour says when you chat. Repair lines and newly unlocked heart-level stories come first.
     After that, the closer the friendship, the more they talk about what you've just done, what's going on
     and what's next (ACM.Chatter), and the less they repeat the small talk from when you first met. */
  function chatterCtx(h) {
    return { state, hearts: h, mission, projectById, npcById, esc: escapeHtml,
      permitsNeeded: (tid) => (ACM.Safety && ACM.Safety.missingFor ? ACM.Safety.missingFor(ACM.Game, tid) : []) };
  }
  const hashLine = (l) => { let x = 0; for (let i = 0; i < l.length; i++) x = (Math.imul(x, 31) + l.charCodeAt(i)) | 0; return x; };
  function pickLine(npc, r) {
    const h = ACM.NPC_HELPERS.heartsFor(r.pts);
    // the morning after the voyage, everyone notices the salt first (once that day)
    if (ACM.Chatter && state.saltwater === state.dayCount) {
      const key = "salt_" + state.dayCount;
      r.said = r.said || [];
      if (!r.said.some((x) => x.k === key)) {
        const c = ACM.Chatter.candidates(npc, chatterCtx(h)).find((x) => x.key === key);
        if (c) { r.said.push({ k: key, d: state.dayCount }); return c.text; }
      }
    }
    // lines about something the player has (or hasn't yet) repaired come first, once per state
    const fx = (npc.fixLines || []).concat((ACM.NPC_FIXLINES || {})[npc.id] || []);
    for (const f of fx) {
      const done = ACM.Repairs && ACM.Repairs.fixed(f.id), key = "fx_" + f.id + (done ? "_fixed" : "_broken");
      if (!r.seen[key]) { r.seen[key] = 1; return done ? f.fixed : f.broken; }
    }
    const pools = [["talk", npc.talk]];
    if (h >= 3) pools.push(["friend", npc.friend]);
    if (h >= 6) pools.push(["close", npc.close]);
    if (h >= 8) pools.push(["deep", npc.deep]);
    // a story line that a new heart level just unlocked is shared once, before anything else
    for (let p = pools.length - 1; p >= 1; p--) {
      const [cat, arr] = pools[p];
      const i = arr.findIndex((_, k) => !r.seen[cat + k]);
      if (i >= 0) { r.seen[cat + i] = 1; return arr[i]; }
    }
    // topical chatter, more of it as the friendship grows; nothing repeated within a few days
    r.said = (r.said || []).filter((x) => x.d >= state.dayCount - 3);
    const share = h < 2 ? 0.15 : h < 4 ? 0.4 : h < 6 ? 0.6 : h < 8 ? 0.75 : 0.85;
    if (ACM.Chatter && Math.random() < share) {
      const fresh = ACM.Chatter.candidates(npc, chatterCtx(h)).filter((c) => !r.said.some((x) => x.k === c.key));
      if (fresh.length) {
        let roll = Math.random() * fresh.reduce((t, c) => t + c.w, 0), pick = fresh[0];
        for (const c of fresh) { roll -= c.w; if (roll <= 0) { pick = c; break; } }
        r.said.push({ k: pick.key, d: state.dayCount });
        return pick.text;
      }
    }
    // the whole village gossips about the ghost in the burned house, even with people they barely know
    if (ACM.Chatter && Math.random() < 0.2) {
      const g = ACM.Chatter.candidates(npc, chatterCtx(h)).filter((c) => c.key.indexOf("ghost_") === 0 && !r.said.some((x) => x.k === c.key));
      if (g.length) { const c = g[Math.floor(Math.random() * g.length)]; r.said.push({ k: c.key, d: state.dayCount }); return c.text; }
    }
    // helpful game tips: any neighbour may share one, and they can come round again (not from the same person within 3 days)
    if (ACM.Hints && Math.random() < (h < 3 ? 0.35 : 0.25)) {
      const tips = ACM.Hints.forNpc(npc, state).filter((c) => !r.said.some((x) => x.k === c.key));
      if (tips.length) {
        let roll = Math.random() * tips.reduce((t, c) => t + c.w, 0), pick = tips[0];
        for (const c of tips) { roll -= c.w; if (roll <= 0) { pick = c; break; } }
        r.said.push({ k: pick.key, d: state.dayCount });
        return pick.text;
      }
    }
    // their own lines: unheard small talk first; once you're close they stop repeating first-meeting talk
    const unseenTalk = npc.talk.findIndex((_, k) => !r.seen["talk" + k]);
    if (unseenTalk >= 0 && h < 6) { r.seen["talk" + unseenTalk] = 1; return npc.talk[unseenTalk]; }
    // friends mix in everyday small talk so the same few stories don't come round again and again
    const all = (h >= 6 ? pools.slice(1) : pools).flatMap(([, a]) => a).concat(h >= 3 && ACM.Chatter ? ACM.Chatter.idle(npc, chatterCtx(h)) : []);
    const keep = Math.min(4, all.length - 1);
    r.recent = (r.recent || []).slice(-keep);
    const own = all.filter((l) => !r.recent.includes(hashLine(l)));
    const line = own.length ? own[Math.floor(Math.random() * own.length)] : all[0] || npc.talk[0];
    r.recent.push(hashLine(line));
    return line;
  }

  /* New commissions only come from neighbours, in conversation. ACM.REQUESTS says who asks for each one
     (clients without a face, like the Council, are passed on by a neighbour who knows them). */
  const askedBy = (p) => (ACM.REQUESTS && ACM.REQUESTS[p.id] ? ACM.REQUESTS[p.id].by : ((ACM.NPCS || []).find((n) => n.clientKey && p.client.indexOf(n.clientKey) >= 0) || {}).id);
  function npcJobs(npc) {
    const tierOK = ACM.tierFor(state.stars);
    return ACM.PROJECTS.filter((p) => !p.heritage && !p.design && !p.cabin && askedBy(p) === npc.id && p.tier <= tierOK && !(p.boat && state.boat) && !winterHold(p) && !state.accepted.includes(p.id) && !pendingProduct(p.id));
  }
  // jobs this neighbour will want once you reach the next tier (mentioned in passing)
  function npcUpcoming(npc) {
    const tierOK = ACM.tierFor(state.stars);
    return ACM.PROJECTS.filter((p) => !p.heritage && !p.design && !p.cabin && askedBy(p) === npc.id && p.tier === tierOK + 1 && !state.completedProjectIds.includes(p.id));
  }
  function whoHasWork() { return (ACM.NPCS || []).filter((n) => npcJobs(n).length); }

  function openNpcDialog(id, speech, view) {
    const npc = npcById(id);
    if (!npc) return;
    if (speech == null && ACM.Achievements) ACM.Achievements.talked(id);      // a conversation started (Chatty Kathy)
    const r = relOf(id);
    const h = ACM.NPC_HELPERS.heartsFor(r.pts);
    if (speech == null) {
      if (!r.met) {
        r.met = true;
        speech = INTROS[id] || `Hello! I'm ${npc.name}, the ${npc.role.toLowerCase()}. You must be the new owner of the old Blomidon workshop.`;
        addFriend(id, 10);
        logEvent("meet", { npc: id });
        if (id === "seymour") tutDone("meet_seymour");
        if (id === "clara") tutDone("meet_clara");
      } else speech = ACM.Chatter ? ACM.Chatter.greeting(npc, chatterCtx(h), r.talkDay === state.dayCount)
        : r.talkDay === state.dayCount ? "Good to see you again. Anything I can do for you?" : "Hello again, " + escapeHtml(state.shopName) + ".";
    }
    let body = `<div class="npc-dialog"><div class="npc-portrait"><canvas id="npc-portrait" width="84" height="110"></canvas></div>
      <div style="flex:1;"><div><strong>${escapeHtml(npc.name)}</strong> <span class="item-meta">${escapeHtml(npc.role)}</span></div>
      <div>${heartsHtml(h)}</div><div class="speech" style="margin-top:6px;">${speech}</div></div></div>`;
    if (view === "gift") {
      const items = giftables();
      // each gift as a card with its picture, how many you have and what it is; click a card to give it
      const giftCard = ([k, n]) => {
        const need = neededForJob(k), info = giftInfo(k);
        return `<button type="button" class="gift-card" ${need ? `disabled title="You need these boards for ${escapeHtml(ACM.Text.the(need))}"` : `data-act="gift" data-npc="${id}" data-item="${k}"`}>
          <canvas width="32" height="32" data-icon="${info.icon}"></canvas>
          <span class="gift-text"><span class="gift-name">${escapeHtml(itemName(k))} <span class="gift-qty">×${n}</span></span>
            <span class="gift-kind">${info.kind}</span>
            <span class="gift-desc">${need ? `Needed for ${escapeHtml(ACM.Text.your(need))}.` : escapeHtml(info.desc)}</span></span></button>`;
      };
      body += `<h3 style="margin-top:10px;">Choose a gift for ${escapeHtml(npc.name)}</h3>` +
        (r.giftDay === state.dayCount ? "<p class='item-meta'>You've already given a gift today. Come back tomorrow.</p>"
          : items.length ? `<p class="item-meta">Pick something ${escapeHtml(npc.name)} would appreciate. A gift that suits them wins their friendship; anything else they'll politely hand back.</p><div class="gift-grid">${items.map(giftCard).join("")}</div>` : "<p class='item-meta'>You have nothing to give yet.</p>") +
        `<div class="dialog-actions"><button class="btn-wood btn-sm" data-act="npc" data-npc="${id}" data-view="">Back</button></div>`;
    } else if (view && view.indexOf("offer:") === 0) {
      const p = projectById(view.slice(6));
      const best = p && p.lumberReq.preferredId ? (lumberDef(p.lumberReq.preferredId) || {}).name : null;
      const full = state.accepted.length >= MAX_JOBS;
      body += p ? `<div class="offer-card"><div class="item-title">${escapeHtml(p.title)}</div>
          <div class="item-meta">Pays $${p.basePay} · up to +${repGain(p.starGain).toFixed(2)}★ · Tier ${p.tier}${best ? " · Best wood: " + escapeHtml(best) : ""}</div>
          ${full ? `<p class="item-meta" style="color:#b91c1c;">You already have ${MAX_JOBS} commissions on the go. Finish or drop one first (Commissions, at the top).</p>` : ""}
        </div>
        <div class="dialog-actions" style="flex-wrap:wrap;">
          <button class="btn-green btn-sm" data-act="job-accept-npc" data-pid="${p.id}" data-npc="${id}" ${full ? "disabled" : "data-space"}>I'd be glad to build it</button>
          ${ACM.Sheet ? ACM.Sheet.button(p.id, "Project sheet") : ""}
          <button class="btn-wood btn-sm" data-act="npc" data-npc="${id}" data-view="">Maybe later</button></div>` : "";
    } else if (view === "jobs") {
      // 🔨 Work: finished pieces to hand over, their commissions, and small odd jobs
      const jobs = npcJobs(npc), ho = handOverButtons(id), odd = ACM.OddJobs ? ACM.OddJobs.npcButtons(id) : "";
      body += `<h3 style="margin-top:10px;">🔨 Work with ${escapeHtml(npc.name)}</h3>
        ${ho ? `<div class="dialog-actions" style="flex-wrap:wrap;">${ho}</div>` : ""}
        ${jobs.map((p) => `<div class="item-card"><div class="item-title">${p.title}</div><div class="item-meta">Pays ${payNote(p)} · up to +${repGain(p.starGain).toFixed(2)}★ · Tier ${p.tier}</div><p class="item-meta">${p.desc}</p><div class="dialog-actions"><button class="btn-brass btn-sm" data-act="job-accept-npc" data-pid="${p.id}" data-npc="${id}">Accept</button>${ACM.Sheet ? ACM.Sheet.button(p.id, "Project sheet") : ""}</div></div>`).join("")}
        ${odd ? `<div class="item-card"><div class="item-title">Odd jobs</div><p class="item-meta">Quick paid help, today only.</p><div class="dialog-actions" style="flex-wrap:wrap;">${odd}</div></div>` : ""}
        ${!jobs.length && !ho && !odd ? `<p class="item-meta">${escapeHtml(npc.name)} has nothing for you right now. Raise your rating and build the friendship, and bigger requests will come.</p>` : ""}
        <div class="dialog-actions"><button class="btn-wood btn-sm" data-act="npc" data-npc="${id}" data-view="">← Back</button></div>`;
    } else if (view === "talk") {
      // 💬 Talk: chat, a gift, and what the friendship unlocks
      body += `<div class="dialog-actions">
          <button class="btn-brass btn-sm" data-act="chat" data-npc="${id}" data-space>${r.talkDay === state.dayCount ? "Chat again" : "Chat (+friendship)"}</button>
          <button class="btn-wood btn-sm" data-act="npc" data-npc="${id}" data-view="gift">🎁 Give a gift</button>
          <button class="btn-wood btn-sm" data-act="npc" data-npc="${id}" data-view="">← Back</button></div>`;
    } else if (view === "shop") {
      // 🛒 a stall with nothing but a snack (Mateo); the bigger shops open their own window
      const meal = businessOpen(id) ? MEALS[id] : null;
      body += meal ? `<div class="dialog-actions"><button class="btn-brass btn-sm" data-act="meal" data-npc="${id}" data-space>${meal.name} ($${meal.cost}, +${Math.round(meal.energy * perkFx().mealMult)}⚡)</button>
          <button class="btn-wood btn-sm" data-act="npc" data-npc="${id}" data-view="">← Back</button></div>`
        : `<p class="item-meta">Closed for the day. Come back after 7:30 tomorrow morning.</p><div class="dialog-actions"><button class="btn-wood btn-sm" data-act="npc" data-npc="${id}" data-view="">← Back</button></div>`;
    } else {
      /* The front page, the same for every neighbour: at most one gold card for what's waiting with them (a finished
         piece to hand over, then a commission they're offering, then an odd job), and three tabs, always in the same
         order: Talk, Shop (shopkeepers only) and Work. The window's ✕ says goodbye. */
      const open = businessOpen(id);
      const jobs = npcJobs(npc), prods = productsFor(id), odd = ACM.OddJobs ? ACM.OddJobs.open().filter((j) => j.npc === id) : [];
      let need = "";
      const story = ACM.Stories ? ACM.Stories.card(id) : "";
      if (prods.length) need = `<div class="npc-need"><span>★ Your <strong>${escapeHtml((projectById(prods[0].pid) || {}).title || "piece")}</strong> is ready for ${escapeHtml(npc.name)}.</span>${prods.map((pp) => `<button class="btn-brass btn-sm" data-act="handover" data-prod="${pp.id}" data-space>Hand it over (${pp.quality.name})</button>`).join("")}</div>`;
      else if (story) need = story;
      else if (jobs.length) need = `<div class="npc-need"><span>★ ${escapeHtml(npc.name)} has a commission for you: <strong>${escapeHtml(jobs[0].title)}</strong> (pays ${payNote(jobs[0])}).</span><button class="btn-brass btn-sm" data-act="npc" data-npc="${id}" data-view="offer:${jobs[0].id}" data-space>See the offer</button></div>`;
      else if (odd.length) need = `<div class="npc-need"><span>★ ${escapeHtml(npc.name)} could use a hand: <strong>${escapeHtml(odd[0].title)}</strong> (+$${odd[0].pay}, ${odd[0].min} min, ${odd[0].e}⚡).</span><button class="btn-brass btn-sm" data-act="odd-do" data-id="${odd[0].id}" data-space>Help out</button></div>`;
      const shopKind = { seymour: "shop-tools", routledge: "shop-mill", clara: "provisions" }[id];
      const shopBtn = shopKind ? `<button class="btn-wood npc-tab" data-act="${shopKind}" ${open ? "" : "disabled"}>🛒 Shop</button>`
        : MEALS[id] ? `<button class="btn-wood npc-tab" data-act="npc" data-npc="${id}" data-view="shop" ${open ? "" : "disabled"}>🛒 Shop</button>` : "";
      const workN = jobs.length + odd.length + prods.length;
      body += `${need}<div class="npc-tabs">
          <button class="btn-wood npc-tab" data-act="npc" data-npc="${id}" data-view="talk" ${need ? "" : "data-space"}>💬 Talk</button>
          ${shopBtn}
          <button class="btn-wood npc-tab" data-act="npc" data-npc="${id}" data-view="jobs">🔨 Work${workN ? ` <span class="npc-count">${workN}</span>` : ""}</button>
        </div>
        ${!open && SELLERS.includes(id) ? `<p class="item-meta" style="margin-top:4px;">🌙 ${id === "clara" ? "The café's" : id === "mateo" ? "The market's" : "The shop's"} closed for the day. ${id === "mateo" || id === "clara" ? "Come by" : "Come and see me"} for anything you need after 7:30 tomorrow morning.</p>` : ""}`;
    }
    const perks = (ACM.PERKS[id] || []).map((p) => `<div class="item-meta" style="margin-top:3px;${h >= p.h ? "" : "opacity:.6;"}">${h >= p.h ? "✅" : "🔒 " + p.h + "♥"} <strong>${p.name}</strong>: ${p.desc}</div>`).join("");
    if (view === "talk") body += `<div class="tut-box" style="margin-top:10px;"><strong>Friendship rewards</strong>${perks}</div>`;
    openModal(npc.name, body);
    document.querySelectorAll("#modal-body .gift-card canvas[data-icon]").forEach((cv) => { const g = cv.getContext("2d"); g.imageSmoothingEnabled = false; g.drawImage(ACM.Icons.get(cv.dataset.icon), 0, 0); });
    const pc = document.getElementById("npc-portrait");
    if (pc && ACM.ArtSprites) {
      const c = pc.getContext("2d");
      c.fillStyle = "#cfe0b0"; c.fillRect(0, 0, 84, 110);
      c.fillStyle = "#8aa86a"; c.fillRect(0, 84, 84, 26);
      const hatted = ["sawmill", "grocer", "ranger", "captain", "orchard"].includes((npc.appearance || {}).outfit);
      ACM.ArtSprites.drawCharacter(c, 42, hatted ? 95 : 80, npc.appearance, 3.4, 0, "down", npc.gear || {});   // room for a hat
    }
    if (ACM.Audio) ACM.Audio.sfx("talk");
  }

  function npcAction(el) {
    const act = el.dataset.act, id = el.dataset.npc;
    if (act === "npc") openNpcDialog(id, "What can I do for you?", el.dataset.view || "");
    else if (act === "chat") {
      const npc = npcById(id), r = relOf(id);
      let gain = 0;
      if (r.talkDay !== state.dayCount) { gain = 25; r.talkDay = state.dayCount; addFriend(id, 25); logEvent("talk", { npc: id }); }
      spendTime(5, 0);
      // a neighbour with work you're ready for brings it up (not the same job twice in one day)
      r.asked = r.asked || {};
      const offer = npcJobs(npc).find((p) => r.asked[p.id] !== state.dayCount);
      if (offer && (Math.random() < 0.7 || r.asked[offer.id] == null)) {
        r.asked[offer.id] = state.dayCount;
        logEvent("offer", { npc: id, pid: offer.id });
        openNpcDialog(id, escapeHtml((ACM.REQUESTS[offer.id] || {}).pitch || `I could use ${ACM.Text.a(offer.title)}. Would you build it?`), "offer:" + offer.id);
        return;
      }
      // before you're ready, they sometimes mention what they'll need one day
      const later = npcUpcoming(npc).find((p) => ACM.REQUESTS && ACM.REQUESTS[p.id] && r.asked["soon_" + p.id] == null);
      if (later && Math.random() < 0.2) {
        r.asked["soon_" + later.id] = state.dayCount;
        openNpcDialog(id, `I'll need ${escapeHtml(ACM.REQUESTS[later.id].need)} one day. When you've got a bit more experience, come and talk to me about it.`, "");
        return;
      }
      openNpcDialog(id, pickLine(npc, r) + (gain ? "" : ""), "talk");
    } else if (act === "gift") {
      const npc = npcById(id), r = relOf(id), key = el.dataset.item;
      if (r.giftDay === state.dayCount) { openNpcDialog(id, "You've already been generous today. Thank you!", "talk"); return; }
      if (neededForJob(key)) { openNpcDialog(id, "Keep those boards for your commission! I'll be fine.", "talk"); return; }
      if (!ACM.NPC_HELPERS.suits(npc, key)) {
        const want = { food: "something good to eat", wood: "good wood", sapling: "a young tree for the orchard" };
        const kinds = (ACM.NPC_HELPERS.GIFT_KINDS[id] || []).map((k) => want[k]).filter(Boolean);
        openNpcDialog(id, `That's kind of you, but I wouldn't know what to do with it. Keep it for someone who'll use it.${kinds.length ? ` Now, ${kinds.join(" or ")}... that I'd appreciate.` : ""}`, "gift");
        return;
      }
      takeItem(key);
      r.giftDay = state.dayCount;
      const lvl = ACM.NPC_HELPERS.likeLevel(npc, key);
      const pts = { love: 80, like: 45, neutral: 20, dislike: -20 }[lvl];
      const say = { love: "This is wonderful. Exactly what I'd have wished for!", like: "Oh, that's lovely. Thank you!", neutral: "How thoughtful. Thank you.", dislike: "Hm. Well... it's the thought that counts." }[lvl];
      addFriend(id, pts);
      logEvent("gift", { npc: id, item: key, lvl });
      if (ACM.Audio) ACM.Audio.sfx(lvl === "dislike" ? "bad" : "heart");
      openNpcDialog(id, say, "talk");
    } else if (act === "meal") {
      const m = MEALS[id];
      if (!businessOpen(id)) { openNpcDialog(id, "Sorry, I'm off for the night. Come by tomorrow!", ""); return; }
      // after eating you stay at the counter (Clara's café tabs, or Mateo's stall)
      if (eat(m.cost, m.energy, m.name)) { if (id === "clara") openProvisions("Enjoy! Eat well, work well."); else openNpcDialog(id, "Enjoy! Eat well, work well.", "shop"); }
    } else if (act === "job-accept-npc") {
      const ok = acceptJob(el.dataset.pid);
      if (ok) toast("Commission accepted! Open the Layout Bench in your workshop to work on it.", "good");
      openNpcDialog(id, ok ? "Wonderful! Take your time and do it right. I'll be here when it's done." : "No rush. Come back when you've got room for it.", "");
    }
  }

  /* Speech bubbles over heads used to show "!" for any job or story and "…" for anyone not chatted with today,
     which was nearly everyone, nearly always. Now only the tutorial's "go and meet this person" gets one; what a
     neighbour has for you shows as the gold card when you talk to them, and deliveries keep their yellow arrow. */
  function npcBubble(id) {
    return state.tut && state.tut.target === id ? "job" : null;
  }

  // =====================================================================
  //  TUTORIAL / OBJECTIVES
  // =====================================================================
  const TUT = [
    { id: "meet_seymour", npc: "seymour", text: "Meet <strong>Seymour</strong>: walk up to the Hardware Shop door (it is open 7:30 AM to 5 PM) and press E to go inside. Then talk to him." },
    { id: "first_delivery", text: "Build your first commission in your workshop: <strong>Layout Bench → Assembly Table</strong>. Then take the finished piece to the person who asked for it and hand it over for cash and ★. (The Blueprint Desk is for trade questions that earn extra cash.)" },
    { id: "fell", text: "<strong>Equip your felling axe</strong> (select it in the hotbar), then face a tree and <strong>hold E</strong> (or click it again and again) to <strong>fell</strong> it. It takes several chops. Mind your energy (⚡ bar, bottom right)." },
    { id: "rack", text: "Sell or mill a log at the <strong>Lumber Rack</strong> beside your workshop." },
    { id: "plant", text: "<strong>Plant a sapling</strong>: pick one in the green bar, then click open grass." },
    { id: "forage", text: "<strong>Forage</strong>: pick berries or mushrooms in the woods (in season) and press <strong>F</strong> to eat. Foraged food spoils in a few days." },
    { id: "meet_clara", npc: "clara", text: "Visit <strong>Clara</strong> inside the Harbor Café. Buy pantry food that keeps, or a hot meal." },
    { id: "tier2", text: "Reach <strong>★ 1.65</strong> to unlock Tier 2 commissions and better pay." }
  ];
  function tutDone(id) {
    if (!state.tut) state.tut = { done: [] };
    if (state.tut.done.includes(id)) return;
    state.tut.done.push(id);
    logEvent("tut", { id });
    if (ACM.Audio) ACM.Audio.sfx("good");
    updateObjective();
  }
  /** The single most important thing to do next: { key, html, npc }. Feeds the objective bar, the mission card, the morning bulletin and the phone texts. */
  function mission() {
    if (!state.tut) return null;
    const step = TUT.find((s) => !state.tut.done.includes(s.id) && !(s.id === "forage" && state.season === "Winter"));
    if (step) return { key: "tut:" + step.id, html: step.text, npc: step.npc || null };
    const j = getActiveProject(), pend = (state.products || [])[0];
    if (pend) {
      const pj = projectById(pend.pid);
      if (pj) { const t = deliveryTarget(pj); return { key: "hand", html: `Hand over ${escapeHtml(ACM.Text.your(pj.title))}: ${escapeHtml(targetText(pj))}`, npc: t.type === "npc" ? t.id : null, job: pj }; }
    }
    const so = !j && ACM.Story && ACM.Story.objective(ACM.Game);
    if (so) return { key: "story", html: so, npc: null };
    const tro = !j && ACM.Trail && ACM.Trail.objective();
    if (tro) return { key: "trail", html: tro.html, npc: tro.goal && tro.goal.npc && !tro.goal.pt ? tro.goal.npc : null, goal: tro.goal };
    if (j) {
      const missingTool = (j.workflow || []).find((t) => !state.ownedTools.includes(t));
      const nx = jobNext(j);
      return { key: "job", html: `<strong>Working on:</strong> ${escapeHtml(j.title)} (${escapeHtml(j.client)}). Next: ${nx.html}.`, npc: null, job: j, missingTool, step: nx.id, checklist: planChecklist(j) };
    }
    const tierOK = ACM.tierFor(state.stars);
    if (!state.boat && tierOK >= 3 && state.season !== "Winter" && !state.accepted.includes("boat_rowboat")) return { key: "boat", html: "Talk to <strong>Captain Doucet</strong>. He's hoping someone will build him a row boat for the river.", npc: "doucet" };
    const w = whoHasWork();
    if (w.length) return { key: "board", html: `Find new work: talk to <strong>${escapeHtml(w[0].name)}</strong>${w.length > 1 ? ` (or ${w.slice(1, 3).map((n) => escapeHtml(n.name)).join(", ")})` : ""}. Neighbours mention what they need when you chat.`, npc: w[0].id };
    return { key: "board", html: "Talk with your neighbours and build friendships. A higher rating will bring bigger requests.", npc: null };
  }
  /* ---------------------------------------------------------------- what the active commission still needs
     A checklist, in the order a student has to sort things out: certification for the tools' tier, buying the tools
     and their safety gear (or earning the money first), the safety permits, enough lumber, a swept shop, then the
     bench work. Each step says where it happens; the first one not done is the mission and the yellow arrow.
     Prerequisites for the whole job come before bench work, so nobody gets halfway and hits a wall. */
  const toolDef = (id) => ACM.TOOLS.find((t) => t.id === id) || { id, name: id, price: 0, tier: 1, requiresSafety: [] };
  const hoursNote = (bid) => {
    const def = ACM.INTERIORS && ACM.INTERIORS[bid];
    if (!def || !ACM.World.shopOpen || ACM.World.shopOpen(bid, state.timeMin)) return "";
    const hm = (m) => ACM.ArtWorld.fmtTime(m) + (Math.floor(m / 60) % 24 < 12 ? " AM" : " PM");
    return ` <span class="item-meta">(closed now: open ${hm(def.open[0])} to ${hm(def.open[1])})</span>`;
  };
  const listNames = (a) => (a.length <= 2 ? a.join(" and ") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);
  // where to earn money: sell logs you already have, otherwise fell a tree for some
  const earnStep = (need, what) => {
    const short = Math.ceil(need - state.cash), logs = Object.values(state.logs || {}).some((n) => n > 0);
    if (short > 150) return { html: `earn <strong>$${short}</strong> more for ${what}: take on smaller commissions from the <strong>Town Board</strong> or your neighbours first, and sell spare logs at the <strong>Lumber Rack</strong>`,
      target: { station: "town_board" } };
    return { html: `earn <strong>$${short}</strong> more for ${what}: ${logs ? "sell logs at the <strong>Lumber Rack</strong>" : "fell a tree and sell the logs at the <strong>Lumber Rack</strong>"}, or answer trade questions at the <strong>Blueprint Desk</strong>`,
      target: logs ? { station: "lumber_rack" } : { tree: true } };
  };
  /* the milling steps: machines are used at the machine, hand and portable tools at the Layout Bench */
  function millNote() {
    const MG = ACM.Minigames, nx = MG && MG.nextMillStep ? MG.nextMillStep(ACM.Game) : null;
    if (!nx) return "run the shop operations at the <strong>Layout Bench</strong>";
    const route = MG.routeHtml ? ` <span class="item-meta">(${MG.routeHtml(ACM.Game)})</span>` : "";
    return MG.isMachine(nx) ? `take your boards to the <strong>${escapeHtml(toolDef(nx).name)}</strong> and press E${route}` : `use the <strong>${escapeHtml(toolDef(nx).name)}</strong> at the <strong>Layout Bench</strong>${route}`;
  }
  function millTarget() {
    const MG = ACM.Minigames, nx = MG && MG.nextMillStep ? MG.nextMillStep(ACM.Game) : null;
    return nx && MG.isMachine(nx) && (state.ownedTools || []).includes(nx) ? { machine: nx } : { station: "layout_bench" };
  }
  function jobPlan(j) {
    const p = state.jobProgress || {}, steps = [];
    const owned = (id) => (state.ownedTools || []).includes(id);
    const add = (id, done, html, target) => steps.push({ id, done: !!done, html, target });
    // every tool the job uses (the drill too, for pilot holes), and the safety gear each one needs
    const tools = [...new Set((j.workflow || []).concat(j.requiresPilotHole ? ["cordless_drill"] : []))];
    const gear = [...new Set(tools.flatMap((id) => toolDef(id).requiresSafety || []))];
    const buy = tools.concat(gear).filter((id) => !owned(id));
    // 1. certification for the highest tier still to buy
    const needTier = Math.max(1, ...buy.map((id) => toolDef(id).tier || 1));
    const locked = buy.filter((id) => (toolDef(id).tier || 1) > state.certifiedTier).map((id) => toolDef(id).name);
    add("cert", needTier <= state.certifiedTier, `pass the <strong>Tier ${needTier}★ certification exam</strong> at the <strong>Blueprint Desk</strong> in your workshop, so Seymour can sell you the ${escapeHtml(listNames(locked))}`, { station: "blueprint_desk" });
    // 2. buy tools and gear (or earn the money first)
    if (buy.length) {
      const cost = buy.reduce((t, id) => t + (toolDef(id).price || 0), 0);
      const names = listNames(buy.map((id) => `${toolDef(id).name} ($${toolDef(id).price})`));
      const cheapest = Math.min(...buy.map((id) => toolDef(id).price || 0));
      if (state.cash >= cost || needTier > state.certifiedTier) add("buy", false, `buy the ${escapeHtml(names)} at <strong>Seymour's Hardware</strong>${hoursNote("hardware")}`, { station: "tool_shop", inside: { scene: "hardware", station: "tool_shop" } });
      else if (state.cash >= cheapest) add("buy", false, `buy what you can afford at <strong>Seymour's Hardware</strong>${hoursNote("hardware")}: you still need the ${escapeHtml(names)} (you have $${Math.floor(state.cash)} of $${cost})`, { station: "tool_shop", inside: { scene: "hardware", station: "tool_shop" } });
      else { const e = earnStep(cost, `the ${escapeHtml(names)}`); add("buy", false, e.html, e.target); }
    } else add("buy", true, "tools and safety gear", null);
    // 3. safety permits (Orientation first, then one per machine)
    const permits = [...new Set(tools.flatMap((id) => (ACM.Safety ? ACM.Safety.missingFor(ACM.Game, id) : [])))];
    add("permits", !permits.length, `earn the <strong>${escapeHtml(listNames(permits))}</strong> permit${permits.length === 1 ? "" : "s"} at the <strong>Safety Permit Board</strong> in the Schoolhouse${hoursNote("school")}`, { station: "school", inside: { scene: "school", station: "safety_board" } });
    // 3b. a building permit from the Town Hall for work on public land
    if (ACM.Stories && ACM.Stories.needsPermit(j)) add("bpermit", ACM.Stories.hasPermit(j.id), `get the <strong>${escapeHtml(j.permit.kind)}</strong> from Captain Doucet's desk at the <strong>Town Hall</strong>${hoursNote("council")}`, { station: "council", inside: { scene: "council", station: "permit_desk" } });
    // 4. lumber: enough of one kind of board in the rack
    const units = j.lumberReq.units;
    const okWood = j.lumberReq.allowedIds;
    const haveBoards = p.lumberAssigned || okWood.some((id) => (state.lumberStock[id] || 0) >= units);
    if (haveBoards) add("lumber", true, "lumber", null);
    else {
      const logType = Object.keys(state.logs || {}).find((t) => ACM.LOGS[t] && okWood.includes(ACM.LOGS[t].lumberId) && (state.logs[t] || 0) * ACM.LOG_BOARDS + (state.lumberStock[ACM.LOGS[t].lumberId] || 0) >= units);
      const allowed = j.lumberReq.allowedIds.map((id) => ACM.LUMBER.find((l) => l.id === id)).filter(Boolean);
      const pick = allowed.find((l) => l.id === j.lumberReq.preferredId && l.tier <= state.certifiedTier) || allowed.find((l) => l.tier <= state.certifiedTier);
      if (logType) add("lumber", false, `mill your <strong>${escapeHtml(logName(logType).toLowerCase())} logs</strong> into boards at the <strong>Lumber Rack</strong> (you need ${units} of one kind of board)`, { station: "lumber_rack" });
      else if (!pick) add("lumber", false, `pass the <strong>Tier ${Math.min(...allowed.map((l) => l.tier))}★ certification exam</strong> at the <strong>Blueprint Desk</strong> so Routledge can sell you lumber for this job`, { station: "blueprint_desk" });
      else {
        const need = units - (state.lumberStock[pick.id] || 0), cost = need * money(pick.pricePerUnit);
        if (state.cash >= cost) add("lumber", false, `buy <strong>${need} ${escapeHtml(pick.unitLabel)} of ${escapeHtml(pick.name)}</strong> ($${cost}) at <strong>Routledge's Sawmill</strong>${hoursNote("sawmill")}, or fell trees and mill the logs`, { station: "lumber_mill", inside: { scene: "sawmill", station: "lumber_mill" } });
        else { const e = earnStep(cost, `${need} ${escapeHtml(pick.unitLabel)} of ${escapeHtml(pick.name)}`); add("lumber", false, e.html + " (or fell trees and mill your own logs)", e.target); }
      }
    }
    // 5. a shop tagged out for sawdust can't run machines
    const machinesLeft = tools.some((id) => !(p.completedTools || []).includes(id));
    add("sweep", !(ACM.Daily && ACM.Daily.machinesOk && !ACM.Daily.machinesOk() && machinesLeft), "<strong>sweep the workshop</strong> with the broom by the door: the machines are tagged out until the sawdust is cleared", { station: "broom" });
    // 6. the work itself
    const cutsLeft = j.cuts && (p.cutIndex || 0) < j.cuts.length;
    add("bench", p.lumberAssigned && !cutsLeft && partsReady(j, p),
      !p.lumberAssigned ? "choose your lumber at the <strong>Layout Bench</strong>" : cutsLeft ? "measure and cut at the <strong>Layout Bench</strong>" : millNote(), millTarget());
    add("assemble", false, "put it together and finish it at the <strong>Assembly Table</strong>", { station: "assembly_table" });
    return steps;
  }
  const jobNext = (j) => jobPlan(j).find((s) => !s.done);
  const PLAN_LABEL = { cert: "Certification", buy: "Tools & safety gear", permits: "Safety permits", lumber: "Lumber", sweep: "Clean shop", bench: "Layout Bench", assemble: "Assembly Table" };
  function planChecklist(j) {
    const plan = jobPlan(j), next = plan.find((s) => !s.done);
    return `<ul class="plan-list">${plan.filter((s) => s.id !== "sweep" || !s.done).map((s) => `<li class="${s.done ? "done" : s === next ? "next" : ""}"><span class="plan-mark">${s.done ? "✔" : s === next ? "➜" : "○"}</span><span><strong>${PLAN_LABEL[s.id]}</strong>${s.done ? "" : ": " + s.html}</span></li>`).join("")}</ul>`;
  }
  // same readiness test the Assembly Table uses, so the arrow never sends you there before the parts are milled
  const partsReady = (j, p) => (ACM.Minigames && ACM.Minigames.partsReady ? ACM.Minigames.partsReady(j, p) : !!(p && p.lumberAssigned) && (p.cutIndex || 0) >= (j.cuts || []).length);
  const stripTags = (h) => String(h || "").replace(/<[^>]+>/g, "");
  /* Write text into the page only when it actually changes. Rewriting the same words every frame makes Chrome's
     page translation redo them each time, so the text flickers between languages and the bars jump in height. */
  function setHTML(el, html) { if (el && el.dataset.src !== html) { el.dataset.src = html; el.innerHTML = html; } }
  function setText(el, text) { if (el && el.dataset.src !== text) { el.dataset.src = text; el.textContent = text; } }
  function updateObjective() {
    const el = document.getElementById("objective-bar");
    if (!el || !state.tut) return;
    if (state.stars >= 1.65 && !state.tut.done.includes("tier2")) state.tut.done.push("tier2");
    const ms = mission();
    state.tut.target = ms && ms.npc && ms.key.indexOf("tut:") === 0 ? ms.npc : null;
    el.classList.remove("hidden");
    setHTML(el, ms ? (ms.key === "job" ? ms.html : `<strong>Next:</strong> ${ms.html}`) : "");
    if (ACM.Guide) ACM.Guide.refresh();
  }

  /** Where should the player go next? Mirrors the objective bar. Returns { npc | station | bld | tree } or null. */
  // everyone waiting on a finished piece: always marked with an arrow and a mini-map ping
  function deliveryTargets() {
    return (state.products || []).map((p) => {
      const pj = projectById(p.pid), t = pj && deliveryTarget(pj);
      if (!t) return null;
      return t.type === "npc" ? { npc: t.id } : t.type === "gate" ? { bld: "legacy" } : t.type === "cabin" ? ACM.Trail.cabinGoal() : t.type === "dock" ? { station: "dock" } : { station: "town_board" };
    }).filter(Boolean);
  }
  function goalTarget() {
    if (state.guide === false || !state.tut) return null;
    const done = state.tut.done || [];
    const step = TUT.find((s) => !done.includes(s.id) && !(s.id === "forage" && state.season === "Winter"));
    const j = getActiveProject(), pend = (state.products || [])[0];
    const clientNpc = (pj) => {                      // where this finished piece has to go
      const t = pj && deliveryTarget(pj);
      if (!t) return null;
      return t.type === "npc" ? { npc: t.id } : t.type === "gate" ? { bld: "legacy" } : t.type === "cabin" ? ACM.Trail.cabinGoal() : t.type === "dock" ? { station: "dock" } : { station: "town_board" };
    };
    const jobStation = () => jobNext(j).target || { station: "layout_bench" };
    if (step) {
      if (step.id === "meet_seymour") return { npc: "seymour" };
      if (step.id === "meet_clara") return { npc: "clara" };
      if (step.id === "fell") return { tree: true };
      if (step.id === "rack") return { station: "lumber_rack" };
      if (step.id === "first_delivery") {
        if (pend) return clientNpc(projectById(pend.pid)) || { station: "town_board" };
        if (j) return jobStation();
        return { station: "town_board" };
      }
      return null;
    }
    if (pend) return clientNpc(projectById(pend.pid)) || { station: "town_board" };
    if (j) return jobStation();
    const so = ACM.Story && ACM.Story.objective(ACM.Game);
    if (so) return { bld: "legacy" };
    const tro = ACM.Trail && ACM.Trail.objective();
    if (tro && tro.goal) return tro.goal;
    return { station: "town_board" };
  }

  function openHowItWorks(intro) {
    openModal(intro ? "Welcome to Blomidon" : "How Blomidon works", `
      ${intro ? `<p style="line-height:1.55;">Your grandparents' house, on the edge of Blomidon Provincial Park where the red cliffs meet the Minas Basin, burned down years ago, but their workshop still stands. The village of Blomidon still remembers their craftsmanship. Rebuild the workshop's name one careful commission at a time, and maybe, one day, restore the old house and its kitchen. They say it still has a friendly visitor...</p>` : ""}
      <div class="tut-box">
        <div class="tut-row"><span class="tut-ico">💰</span><div><strong>Cash</strong> buys tools, boards and saplings, and pays for repairs. Earn it by delivering commissions, or by selling logs.</div></div>
        <div class="tut-row"><span class="tut-ico">★</span><div><strong>Rating</strong> is your reputation. Good work raises it. Higher rating unlocks harder commissions that pay much more. Mistakes cost you pay and rating.</div></div>
        <div class="tut-row"><span class="tut-ico">⚡</span><div><strong>Energy &amp; time.</strong> Every cut, swing and conversation takes a little time and energy. Eat at the café, sleep at night (the day ends at midnight).</div></div>
        <div class="tut-row"><span class="tut-ico">🌲</span><div><strong>Trees.</strong> Fell any tree for logs, then sell or mill them. Plant saplings to keep the forest healthy. Wild trees also slowly regrow.</div></div>
        <div class="tut-row"><span class="tut-ico">💬</span><div><strong>Neighbours.</strong> Click people to chat, give gifts and earn ♥. Friends offer commissions and tell you their stories.</div></div>
      </div>
      <p class="item-meta">Your next goal always shows in the bar under the map. Sound can be switched with the 🔊 button.</p>
      <div class="dialog-actions"><button class="btn-green" data-act="close">${intro ? "Let's get started" : "Got it"}</button></div>`);
  }

  // =====================================================================
  //  BACKPACK + HOTBAR (slots hold item keys: tool:, sapling:, food:, log:, board:)
  // =====================================================================
  // rebindable keys (settings.js); falls back to the classic keys if that file didn't load
  const KS = ACM.Settings || { is: (id, e) => e.key.toLowerCase() === ({ interact: "e", backpack: "i", help: "h" })[id], actionFor: (k) => ({ x: "hands", f: "eat", i: "backpack", h: "help", g: "guide", m: "mute" })[k] || null, keyLabel: (id) => ({ guide: "G" })[id] || id };
  // a phone or tablet with no mouse: hints talk about tapping instead of keys
  const TOUCH = !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches && !window.matchMedia("(any-pointer: fine)").matches);
  const KL = (id) => (ACM.Settings ? ACM.Settings.keyLabel(id) : ({ up: "W", left: "A", down: "S", right: "D", sprint: "Shift", interact: "E", cycle: "Q", eat: "F", backpack: "I", hands: "X", phone: "P", guide: "G", help: "H", mute: "M" })[id] || id);
  const SLOT_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "="];
  let hoverKey = null, invCur = 0, invHeld = null, invTab = "items";

  /* Only tools you use out in the world travel in the backpack: the axe for felling, and the tape measure and
     framing square for measuring things around town. Everything else (saws, hammer, drill, machines, safety gear)
     stays in the workshop, on the Tool Wall or the shop floor, and is used from the benches. */
  const CARRIED_TOOLS = ["felling_axe", "tape_measure", "framing_square", "watering_can"];
  function invItems() {
    const out = new Map();
    (state.ownedTools || []).forEach((id) => {
      const t = ACM.TOOLS.find((x) => x.id === id);
      if (!t || !CARRIED_TOOLS.includes(id)) return;
      const dur = (state.toolDurability || {})[id];
      out.set("tool:" + id, { key: "tool:" + id, name: t.name, qty: 1, desc: t.desc, extra: t.maxDurability < 500 && dur != null ? `Blade condition ${dur}/${t.maxDurability}` : "" });
    });
    (ACM.SAPLINGS || []).forEach((s) => {
      const n = state.saplingBag[s.id] || 0;
      if (n > 0) out.set("sapling:" + s.id, { key: "sapling:" + s.id, name: s.species + " sapling", qty: n, desc: `${s.desc} Matures in ${s.growDays} days. Select it, then click open grass to plant.` });
    });
    Object.keys(state.pantry || {}).forEach((id) => {
      const f = ACM.FOODS[id], n = foodCount(id);
      if (f && n > 0) out.set("food:" + id, { key: "food:" + id, name: f.name, qty: n, desc: `Restores ${f.energy} energy. ` + spoilNote(id), food: id });
    });
    Object.entries(state.logs || {}).forEach(([t, n]) => {
      const L = ACM.LOGS[t];
      if (L && n > 0) out.set("log:" + t, { key: "log:" + t, name: L.name + " log", qty: n, desc: `Sell for $${L.sell}, or mill into ${ACM.LOG_BOARDS} bd ft of ${(lumberDef(L.lumberId) || {}).name || "lumber"} at the Lumber Rack.` });
    });
    Object.entries(state.lumberStock || {}).forEach(([id, n]) => {
      const l = lumberDef(id);
      if (l && n > 0) out.set("board:" + id, { key: "board:" + id, name: l.name, qty: n, desc: `${l.desc} (${l.unitLabel})` });
    });
    (state.products || []).forEach((p) => {
      const job = projectById(p.pid);
      if (!job) return;
      out.set("prod:" + p.id, { key: "prod:" + p.id, name: job.title, qty: 1, desc: `Your finished work (${p.quality.name}). ${targetText(job)}`, extra: "For " + deliveryTarget(job).label });
    });
    return out;
  }

  /* Slot 1 always holds Inspect (the side-eye): it can't be moved, sold or replaced, and holding it means nothing is
     in the player's hands. Anything that was sitting in slot 1 in an older save moves to the first free slot. */
  const INSPECT = "inspect";
  const isInspect = (i) => i === 0;
  function reconcileSlots() {
    const items = invItems();
    if (!Array.isArray(state.slots)) state.slots = [];
    while (state.slots.length < 36) state.slots.push(null);
    const seen = new Set();
    state.slots = state.slots.map((k, i) => (i === 0 ? INSPECT : k && k !== INSPECT && items.has(k) && !seen.has(k) && seen.add(k) ? k : null));
    items.forEach((_, k) => {
      if (seen.has(k)) return;
      let i = state.slots.indexOf(null);
      if (i < 0) { state.slots.push(...new Array(12).fill(null)); i = state.slots.length - 12; }
      state.slots[i] = k;
    });
    return items;
  }

  function makeSlot(i, items, big) {
    const key = state.slots[i];
    const it = key ? items.get(key) : null;
    const el = document.createElement("div");
    el.className = "slot" + (i === state.sel && !big ? " sel" : "") + (big && i === invCur ? " sel" : "") + (big && invHeld === i ? " held" : "");
    el.dataset.i = i;
    if (!big || i < 12) { const n = document.createElement("span"); n.className = "num"; n.textContent = i < 12 ? SLOT_KEYS[i] : ""; el.appendChild(n); }
    if (key === INSPECT) {
      el.classList.add("slot-inspect"); el.title = "Inspect: nothing in hand, just looking";
      const cv = document.createElement("canvas");
      cv.width = 32; cv.height = 32;
      cv.getContext("2d").drawImage(ACM.Icons.get(INSPECT), 0, 0);
      el.appendChild(cv);
    } else if (it) {
      const cv = document.createElement("canvas");
      cv.width = 32; cv.height = 32;
      cv.getContext("2d").drawImage(ACM.Icons.get(key), 0, 0);
      el.appendChild(cv);
      if (it.qty > 1) { const q = document.createElement("span"); q.className = "qty"; q.textContent = it.qty; el.appendChild(q); }
    }
    return el;
  }

  function infoText(items, key) {
    const it = key ? items.get(key) : null;
    if (!it) return "";
    return `<strong>${escapeHtml(it.name)}</strong> ×${it.qty}`;
  }

  function renderHotbar() {
    const bar = document.getElementById("hotbar");
    if (!bar) return;
    const items = reconcileSlots();
    bar.innerHTML = "";
    for (let i = 0; i < 12; i++) bar.appendChild(makeSlot(i, items, false));
    const info = document.getElementById("info-bar");
    const key = hoverKey || state.slots[state.sel];
    const it = key ? items.get(key) : null;
    if (key === INSPECT || (!hoverKey && state.sel <= 0)) { setHTML(info, `<span style="color:#e8d9b0;"><strong>Inspect</strong>: nothing in hand, just looking. Face something and press <strong>E</strong> for a closer look. Pick another slot to hold a tool; press it again (or X, or 1) to come back here.</span>`); return; }
    setHTML(info, it ? `${infoText(items, key)}${it.extra ? " · " + escapeHtml(it.extra) : ""} <span class="item-meta" style="color:#d9c08a;">— ${escapeHtml(String(it.desc || "").split(". ")[0].slice(0, 100))}</span>` : `<span style="color:#b9a47a;">Empty slot. Number keys 1–0, - and = pick a slot; ← → or Q or the mouse wheel cycle.</span>`);
  }
  function renderPlantBar() { renderHotbar(); }

  function selectSlot(i, toggle) {
    const n = ((i % 12) + 12) % 12;
    state.sel = toggle && n === state.sel ? 0 : n;       // press the selected slot again to put it away (back to Inspect)
    hoverKey = null;
    renderHotbar();
    if (ACM.Audio) ACM.Audio.sfx("click");
  }
  function cycleSapling() { selectSlot(state.sel + 1); }
  function emptyHands() { state.sel = 0; hoverKey = null; renderHotbar(); if (ACM.Audio) ACM.Audio.sfx("click"); }

  function useSelected() {
    const key = state.slots[state.sel];
    if (key && key.indexOf("food:") === 0) { eatFood(key.slice(5)); return; }
    quickEat();
  }

  // ---- the Tool Wall: the workshop's tools live here, not in the backpack ----
  function openToolWall() {
    const owned = (state.ownedTools || []).map((id) => ACM.TOOLS.find((t) => t.id === id)).filter(Boolean);
    const machineIds = (ACM.Map && ACM.Map.machines || []).map((m) => m.tool);
    const groups = [
      ["Hand & power tools", owned.filter((t) => t.category === "tool" && !CARRIED_TOOLS.includes(t.id) && !machineIds.includes(t.id))],
      ["Machines on the shop floor", owned.filter((t) => machineIds.includes(t.id))],
      ["Safety gear (worn automatically)", owned.filter((t) => t.category === "safety" && !machineIds.includes(t.id))],
      ["In your backpack", owned.filter((t) => CARRIED_TOOLS.includes(t.id))]
    ];
    const card = (t) => {
      const worn = t.maxDurability < 500;
      return `<div class="tw-card"><canvas width="32" height="32" data-icon="tool:${t.id}"></canvas><div><div class="item-title" style="font-size:0.9rem">${escapeHtml(t.name)}</div>
        ${worn && ACM.Edge ? `<div class="item-meta">${ACM.Edge.badge(state, t.id)}</div>${ACM.Edge.kind(t.id) !== "service"
          ? `<button class="btn-brass btn-sm" data-tw-sharpen="${t.id}" ${ACM.Edge.pct(state, t.id) >= 1 ? "disabled" : ""}>${ACM.Edge.kind(t.id) === "file" ? "🪚 File the teeth" : "🔪 Hone the edge"}</button>`
          : `<div class="item-meta" style="font-size:0.75rem">Machine blade: sharpened at Seymour's</div>`}` : ""}
        ${ACM.ShopFX ? `<button class="btn-wood btn-sm" data-tw-learn="${t.id}">🔍 Learn about it</button>` : ""}</div></div>`;
    };
    const body = groups.filter(([, list]) => list.length).map(([title, list]) => `<h4 class="tw-head">${title}</h4><div class="tw-grid">${list.map(card).join("")}</div>`).join("");
    openModal("Tool Wall", `<p class="item-meta">Workshop tools stay here in the shop, ready at the benches, so your backpack only carries what you need out in the world. Buy new tools at Seymour's Hardware. Blades dull a little with every cut: <strong>file</strong> saw teeth and <strong>hone</strong> knives and bits here yourself, or pay Seymour to do it. A commission cut entirely with <strong>keen</strong> edges pays +5%.</p>${body}`);
    document.querySelectorAll("#modal-body canvas[data-icon]").forEach((cv) => { const ctx = cv.getContext("2d"); ctx.imageSmoothingEnabled = false; ctx.drawImage(ACM.Icons.get(cv.dataset.icon), 0, 0); });
    document.querySelectorAll("#modal-body [data-tw-learn]").forEach((b) => (b.onclick = () => ACM.ShopFX.inspect(b.dataset.twLearn, ACM.Game, openToolWall)));
    document.querySelectorAll("#modal-body [data-tw-sharpen]").forEach((b) => (b.onclick = () => ACM.Edge.open(ACM.Game, b.dataset.twSharpen, openToolWall)));
  }

  // ---- full backpack window ----
  function openInventoryModal(tab) {
    if (tab) invTab = tab;
    const items = reconcileSlots();
    if (invTab === "stats") invTab = "progress";             // the old Skills & stats tab now lives in Progress
    if (invTab === "pause") return openPause();
    if (invTab === "badges") return openBadgesTab();
    if (invTab === "friends") return openFriendsTab();
    if (invTab === "stories" && ACM.Stories) return openModal(`${state.shopName}: Village Stories`, `${menuTabs("stories")}${ACM.Stories.journalHtml()}`);
    if (invTab === "projects") return openProjectsTab();
    if (invTab === "home") return openHomeTab();
    if (invTab === "progress") return openProgressTab();
    const rows = Math.ceil(state.slots.length / 12);
    const tabs = menuTabs("items");
    openModal(`${state.shopName}: Backpack`, `${tabs}<div class="inv-grid" id="inv-grid"></div><div class="inv-info" id="inv-info"></div>
      <p class="item-meta" style="margin-top:6px;">Arrow keys move the cursor · Enter picks up / puts down an item to rearrange · E equips a tool or eats one food item · the top row is your hotbar · Esc closes.</p>`);
    drawInvGrid(items);
  }

  function drawInvGrid(items) {
    items = items || invItems();
    const grid = document.getElementById("inv-grid");
    if (!grid) return;
    grid.innerHTML = "";
    for (let i = 0; i < state.slots.length; i++) grid.appendChild(makeSlot(i, items, true));
    const key = state.slots[invCur];
    const it = key ? items.get(key) : null;
    const held = invHeld != null ? ` <span class="tag">Holding: ${escapeHtml((items.get(state.slots[invHeld]) || {}).name || "")}. Pick a slot to swap.</span>` : "";
    document.getElementById("inv-info").innerHTML = key === INSPECT
      ? `<div><strong>Inspect</strong> (always slot 1)</div><div class="item-meta" style="color:#d9c08a;margin-top:4px;">Nothing in your hands: face anything and press E for a closer look. Tools, trees, machines and more all have something to teach.</div>`
      : it
      ? `<div><strong>${escapeHtml(it.name)}</strong> ×${it.qty}${held}</div><div class="item-meta" style="color:#d9c08a;margin-top:4px;">${escapeHtml(it.desc || "")}${it.extra ? " " + escapeHtml(it.extra) : ""}</div>
         <div class="dialog-actions">${it.food ? `<button class="btn-green btn-sm" data-act="eat" data-id="${it.food}">Eat one [E] (+${ACM.FOODS[it.food].energy}⚡)</button>` : ""}${key.indexOf("sapling:") === 0 || key.indexOf("tool:") === 0 ? `<button class="btn-brass btn-sm" data-act="inv-hold" data-i="${invCur}">Equip [E]</button>` : ""}</div>`
      : `<div class="item-meta" style="color:#b9a47a;">Empty slot.${held}</div>`;
  }

  function invClickSlot(i) {
    invCur = i;
    if (isInspect(i) || (invHeld != null && isInspect(invHeld))) { invHeld = null; toast("Inspect always stays in the first slot.", ""); drawInvGrid(); return; }
    if (invHeld == null) { if (state.slots[i]) invHeld = i; }
    else if (invHeld === i) invHeld = null;
    else { const t = state.slots[i]; state.slots[i] = state.slots[invHeld]; state.slots[invHeld] = t; invHeld = null; }
    renderHotbar();
    drawInvGrid();
  }
  function equipOrUse(i) {
    const key = state.slots[i];
    if (!key) return;
    if (key === INSPECT) { selectSlot(0); drawInvGrid(); return; }
    if (key.indexOf("food:") === 0) { eatFood(key.slice(5)); drawInvGrid(); return; }
    if (key.indexOf("prod:") === 0) { const it = invItems().get(key); toast(it ? `${it.name}: ${it.desc}` : "Take it to the person who asked for it.", ""); return; }
    if (key.indexOf("tool:") === 0 || key.indexOf("sapling:") === 0) {
      if (i >= 12) { let h = state.sel; if (h <= 0) { h = state.slots.slice(1, 12).indexOf(null) + 1; if (h <= 0) h = 1; } const t = state.slots[h]; state.slots[h] = key; state.slots[i] = t; i = h; }
      selectSlot(i); invHeld = null; drawInvGrid();
      const it = invItems().get(key);
      toast(`Equipped: ${it ? it.name : key}`, "good");
    }
  }
  function invMove(dx, dy) {
    const n = state.slots.length;
    let c = invCur + dx + dy * 12;
    if (dx && Math.floor(c / 12) !== Math.floor(invCur / 12)) c = invCur;
    invCur = Math.max(0, Math.min(n - 1, c));
    drawInvGrid();
  }

  function openBadgesTab() {
    if (!ACM.Safety || !ACM.Safety.badgeCase) return openStatsTab();
    openModal(`${state.shopName}: Badges`, `${menuTabs("badges")}
      ${ACM.Achievements ? ACM.Achievements.caseHtml() : ""}
      <h3 class="ach-h">🦺 Safety permits</h3>
      ${ACM.Safety.badgeCase(ACM.Game)}`);
    ACM.Safety.bindBadgeCase(ACM.Game, () => openInventoryModal("badges"));
    if (ACM.Achievements) ACM.Achievements.bindCase();
  }

  // =====================================================================
  //  THE MENU (Esc / I): one window with tabs. The game is paused while any window is open.
  // =====================================================================
  const MENU_TABS = [["pause", "🎮 Game"], ["items", "🎒 Backpack"], ["friends", "♥ Friends"], ["stories", "📜 Stories"], ["badges", "🏅 Badges"], ["projects", "🔨 Projects"], ["home", "🏡 Homestead"], ["progress", "📊 Progress"]];
  function menuTabs(active) {
    invTab = active;
    return `<div class="inv-tabs menu-tabs" role="tablist">${MENU_TABS.map(([k, l]) => `<button class="${k === active ? "btn-brass active" : "btn-wood"} btn-sm" role="tab" data-act="inv-tab" data-tab="${k}">${l}</button>`).join("")}</div>`;
  }
  const bar = (f, col) => `<span class="pm-bar"><b style="width:${Math.round(Math.max(0, Math.min(1, f)) * 100)}%;${col ? "background:" + col : ""}"></b></span>`;
  const heartsOf = (id) => ACM.NPC_HELPERS.heartsFor(((state.rel || {})[id] || {}).pts);
  const commissionList = () => (ACM.PROJECTS || []).filter((p) => !p.design && !p.heritage && !p.cabin);

  /** the overall completion % and its parts (each part is 0..1, weights add to 100) */
  function completion() {
    const done = new Set(state.completedProjectIds || []);
    const coms = commissionList(), npcs = ACM.NPCS || [];
    const permits = ACM.SAFETY ? ACM.SAFETY.filter((t) => ((state.safety || {})[t.id] || {}).passed).length : 0;
    const repairs = Object.keys(ACM.REPAIRS || {}), lessons = Object.values(((state.drafting || {}).lessons) || {}).filter((x) => x && x.done).length;
    const parts = [
      ["Commissions built (different ones)", 22, coms.length ? coms.filter((p) => done.has(p.id)).length / coms.length : 0, `${coms.filter((p) => done.has(p.id)).length}/${coms.length}`],
      ["Safety permits", 14, ACM.SAFETY ? permits / ACM.SAFETY.length : 0, `${permits}/${ACM.SAFETY ? ACM.SAFETY.length : 0}`],
      ["Certification tier", 10, ((state.certifiedTier || 1) - 1) / 4, `Tier ${state.certifiedTier || 1}/5`],
      ["Homestead", 10, (state.homeStage || 0) / 5, `Stage ${state.homeStage || 0}/5`],
      ["The family kitchen (story)", 10, (((state.story || {}).stage) || 0) / 5, `${((state.story || {}).stage) || 0}/5`],
      ["Friendships", 10, npcs.length ? npcs.reduce((a, n) => a + heartsOf(n.id), 0) / (npcs.length * 10) : 0, `${npcs.reduce((a, n) => a + heartsOf(n.id), 0)}/${npcs.length * 10} ♥`],
      ["Workshop bays", 6, (((state.workshop || {}).west ? 1 : 0) + ((state.workshop || {}).east ? 1 : 0)) / 2, `${((state.workshop || {}).west ? 1 : 0) + ((state.workshop || {}).east ? 1 : 0)}/2`],
      ["Village repairs", 6, repairs.length ? repairs.filter((id) => done.has(id)).length / repairs.length : 0, `${repairs.filter((id) => done.has(id)).length}/${repairs.length}`],
      ["Measuring spots found", 6, (ACM.MEASURE || []).length ? Math.min(1, Object.keys(state.measured || {}).length / ACM.MEASURE.length) : 0, `${Object.keys(state.measured || {}).length}/${(ACM.MEASURE || []).length}`],
      ["Drafting lessons", 6, lessons / 4, `${lessons}/4`]
    ];
    const pct = Math.round(parts.reduce((a, [, w, f]) => a + w * Math.min(1, f), 0));
    return { pct, parts };
  }

  function openFriendsTab() {
    const rows = (ACM.NPCS || []).map((n) => {
      const h = heartsOf(n.id), perks = (ACM.PERKS || {})[n.id] || [];
      const next = perks.find((pk) => h < pk.h);
      return `<div class="item-card pm-friend"><canvas class="pm-face" data-npc="${n.id}" width="32" height="40"></canvas><div style="flex:1;min-width:0">
        <div class="item-title">${escapeHtml(n.name)} <span class="pm-hearts" title="${h}/10 hearts">${heartsHtml(h)}</span></div>
        <p class="item-meta">${escapeHtml(n.role || n.title || "")}</p>
        ${perks.map((pk) => `<div class="pm-perk ${h >= pk.h ? "on" : ""}">${h >= pk.h ? "✓" : "🔒"} <strong>${escapeHtml(pk.name)}</strong> <span class="item-meta">(${pk.h}♥)</span><br><span class="item-meta">${escapeHtml(pk.desc)}</span></div>`).join("")}
        ${next ? `<p class="item-meta" style="margin-top:4px">${next.h - h} more ♥ for <strong>${escapeHtml(next.name)}</strong>. Chat each day and bring gifts they like.</p>` : perks.length ? `<p class="item-meta" style="margin-top:4px;color:#15803d">Every reward earned. Best friends!</p>` : ""}
      </div></div>`;
    }).join("");
    const earned = Object.entries(ACM.PERKS || {}).reduce((a, [id, list]) => a + list.filter((pk) => heartsOf(id) >= pk.h).length, 0);
    const total = Object.values(ACM.PERKS || {}).reduce((a, l) => a + l.length, 0);
    openModal(`${state.shopName}: Friends`, `${menuTabs("friends")}<p class="item-meta">Friendship rewards earned: <strong>${earned}/${total}</strong>. Hearts grow when you chat, give gifts they like and deliver their commissions.</p><div class="pm-friends">${rows}</div>`);
    document.querySelectorAll("#modal-body canvas[data-npc]").forEach((cv) => {
      const n = (ACM.NPCS || []).find((x) => x.id === cv.dataset.npc);
      if (!n || !ACM.ArtSprites || !ACM.ArtSprites.sprite) return;
      try { const sp = ACM.ArtSprites.sprite(n.appearance, 0, "down", n.gear || {}); const g = cv.getContext("2d"); cv.width = sp.cv.width; cv.height = sp.cv.height; g.imageSmoothingEnabled = false; g.drawImage(sp.cv, 0, 0); } catch (e) {}
    });
  }

  function openProjectsTab() {
    const done = state.completedProjectIds || [];
    const best = {}, rank = { Excellent: 4, Good: 3, Fair: 2, Rough: 1 };
    (state.events || []).forEach((e) => { if (e.t === "deliver" && e.pid && (!best[e.pid] || rank[e.quality] > rank[best[e.pid]])) best[e.pid] = e.quality; });
    const coms = commissionList();
    const tiers = [...new Set(coms.map((p) => p.tier))].sort((a, b) => a - b);
    const card = (p) => {
      const n = done.filter((id) => id === p.id).length;
      return `<div class="pm-proj ${n ? "on" : ""}"><span class="pm-tick">${n ? "✓" : "·"}</span><span><strong>${escapeHtml(p.title)}</strong> <span class="item-meta">for ${escapeHtml(String(p.client || "").replace(/\s*\(.*\)\s*/, ""))}</span>${n ? `<br><span class="item-meta">Built ${n}× · best: ${best[p.id] || "—"}${ACM.REPAIRS && ACM.REPAIRS[p.id] ? " · village repair ✓" : ""}</span>` : ACM.REPAIRS && ACM.REPAIRS[p.id] ? `<br><span class="item-meta">Repairs something in the village</span>` : ""}</span></div>`;
    };
    const unique = coms.filter((p) => done.includes(p.id)).length;
    const designs = (ACM.PROJECTS || []).filter((p) => p.design && done.includes(p.id)).length;
    const q = { Excellent: 0, Good: 0, Fair: 0 };
    (state.events || []).forEach((e) => { if (e.t === "deliver" && q[e.quality] != null) q[e.quality]++; });
    openModal(`${state.shopName}: Projects`, `${menuTabs("projects")}
      <p><strong>${unique}/${coms.length}</strong> different commissions completed ${bar(coms.length ? unique / coms.length : 0)} · <strong>${done.length}</strong> deliveries in all${designs ? ` · ${designs} of your own designs` : ""}</p>
      <p class="item-meta">Quality so far: ${q.Excellent} Excellent · ${q.Good} Good · ${q.Fair} Fair${(state.products || []).length ? ` · <strong>${state.products.length} finished piece${state.products.length > 1 ? "s" : ""} waiting to be handed over</strong>` : ""}</p>
      ${tiers.map((t) => { const list = coms.filter((p) => p.tier === t); const d = list.filter((p) => done.includes(p.id)).length; return `<h3 style="margin-top:10px">Tier ${t}★ <span class="item-meta">${d}/${list.length}</span></h3><div class="pm-projs">${list.map(card).join("")}</div>`; }).join("")}`);
  }

  function openHomeTab() {
    const st = state.homeStage || 0, ws = state.workshop || {}, hp = state.homePractice || {};
    const stages = (ACM.HOME_STAGES || []).map((h) => `<div class="pm-proj ${st >= h.stage ? "on" : ""}"><span class="pm-tick">${st >= h.stage ? "✓" : h.stage === st + 1 ? "→" : "·"}</span><span><strong>Stage ${h.stage}: ${escapeHtml(h.name)}</strong><br><span class="item-meta">${st >= h.stage ? "Built" : `$${h.cashCost} + ${h.lumberUnits} ${escapeHtml(((ACM.LUMBER || []).find((l) => l.id === h.lumberId) || { name: "lumber" }).name)}`}${h.stage === st + 1 ? ` · practice: 📏 ${Math.min(ACM.HOME_PRACTICE, hp.tape || 0)}/${ACM.HOME_PRACTICE} measurements, 📐 ${Math.min(ACM.HOME_PRACTICE, hp.square || 0)}/${ACM.HOME_PRACTICE} squaring checks` : ""}</span></span></div>`).join("");
    const bays = (ACM.WORKSHOP_ADDITIONS || []).map((a) => { const b = ws[a.id], wip = ACM.Workshop && ACM.Workshop.building(state, a.id); return `<div class="pm-proj ${b ? "on" : ""}"><span class="pm-tick">${b ? "✓" : wip ? "🚧" : "·"}</span><span><strong>${escapeHtml(a.name)}</strong><br><span class="item-meta">${b ? "Built" : wip ? `Under construction, ready on Day ${ACM.Workshop.readyDay(state, a.id)}` : `$${a.cost} · needs ★ ${a.stars.toFixed(2)}`}</span></span></div>`; }).join("");
    const story = ((state.story || {}).stage) || 0;
    openModal(`${state.shopName}: Homestead`, `${menuTabs("home")}
      <h3>Your house ${bar(st / 5, "#5cb85c")} <span class="item-meta">Stage ${st}/5</span></h3>
      <p class="item-meta">${st >= 5 ? "Finished! Every commission earns +15% cash and reputation." : st >= 3 ? "Walls and roof are up: you sleep at home for free." : "Until it has walls and a roof (stage 3), you sleep on Dr. Alverez's couch for 5% of your cash (at least $10 a night)."}</p>
      <div class="pm-projs">${stages}</div>
      <h3 style="margin-top:12px">Workshop ${bar(((ws.west ? 1 : 0) + (ws.east ? 1 : 0)) / 2, "#4a9bd6")}</h3><div class="pm-projs">${bays}</div>
      <h3 style="margin-top:12px">The family kitchen ${bar(story / 5, "#d9892b")} <span class="item-meta">${story}/5 pieces restored</span></h3>
      <p class="item-meta">${story >= 5 ? "The old kitchen is whole again." : (state.story || {}).met ? "Someone at the old house on the hill is waiting for the next piece." : "The old family house on the hill keeps its secrets... for now."}</p>`);
  }

  function openProgressTab() {
    const c = completion(), st = state.stats || {};
    const perks = Object.entries(ACM.PERKS || {}).flatMap(([id, list]) => list.filter((p) => heartsOf(id) >= p.h).map((p) => `<li><strong>${p.name}</strong> (${npcById(id).name}): ${p.desc}</li>`)).join("");
    openModal(`${state.shopName}: Progress`, `${menuTabs("progress")}
      <div class="pm-big"><div class="pm-ring" style="--p:${c.pct}"><span>${c.pct}%</span></div><div>
        <div class="item-title">Overall game completion</div>
        <p class="item-meta">${escapeHtml(state.legacyTitle)} · ★ ${state.stars.toFixed(2)} · Certified Tier ${state.certifiedTier}★ · $${Math.round(state.cash)} · ${state.season}, Day ${state.dayCount}</p></div></div>
      <div class="pm-parts">${c.parts.map(([l, w, f, txt]) => `<div class="pm-part"><span>${l} <span class="item-meta">(${w}%)</span></span>${bar(f)}<span class="item-meta">${txt}</span></div>`).join("")}</div>
      <h3 style="margin-top:12px">Stats</h3>
      <p class="item-meta">Trees felled ${st.felled || 0} · planted ${st.planted || 0} · deliveries ${(state.completedProjectIds || []).length} · sent back to remake ${st.refused || 0} · safety incidents ${state.safetyIncidents || 0} · energy ${Math.round(state.energy)}/${state.maxEnergy}</p>
      ${state.daily ? `<p class="item-meta">🪵 Drying stack (outside the workshop's east wall): ${state.daily.stack ? `${state.daily.stack.n} bd ft drying, ${state.daily.stack.mc}% moisture, ${state.daily.stack.checks}/3 checks` : "empty"} · kiln-dry on the rack: ${Object.values(state.daily.kiln || {}).reduce((a, v) => a + v, 0)} bd ft · green on the rack: ${Object.values(state.daily.green || {}).reduce((a, v) => a + v, 0)} bd ft</p>` : ""}
      <h3 style="margin-top:10px">Friendship rewards in effect</h3>
      <ul style="margin-left:18px;margin-top:4px;">${perks || "<li>None yet. Chat and give gifts to earn hearts.</li>"}</ul>
      <div class="dialog-actions"><button class="btn-brass btn-sm" data-act="report">My progress report</button><button class="btn-wood btn-sm" data-act="howto">How it works</button></div>`);
  }
  function openStatsTab() { openProgressTab(); }

  /** Esc: the whole game stops (clock, energy, the squirrel, walking) while this window is open. */
  function openPause() {
    const ms = mission();
    const cp = completion();
    openModal("⏸ Paused", `${menuTabs("pause")}<p class="item-meta">The game is paused. Time, energy and everything else stand still until you resume. <strong>Game completion: ${cp.pct}%</strong> ${bar(cp.pct / 100)}</p>
      <div class="tut-box" style="margin:8px 0;"><strong>★ Current mission</strong><div style="margin-top:4px;">${ms ? ms.html : "Look around the village, take on a commission at the Town Hall board, or visit your neighbours."}${ACM.Daily ? ACM.Daily.choresLine() : ""}</div>${ms && ms.checklist ? `<div class="plan-head">What this commission still needs</div>${ms.checklist}` : ""}</div>
      <div class="dialog-actions" style="flex-wrap:wrap;gap:6px">
        <button class="btn-brass" id="ps-resume" data-space>Resume</button>
        <button class="btn-wood btn-sm" id="ps-phone">📱 Phone</button>
        <button class="btn-wood btn-sm" id="ps-music">${ACM.Music && ACM.Music.isOn() ? "🎵 Music: on" : "🎵 Music: off"}</button>
        <button class="btn-wood btn-sm" id="ps-help">Controls</button>
        <button class="btn-wood btn-sm" id="ps-settings" title="Graphics and keys">⚙️ Settings</button>
        <button class="btn-wood btn-sm" id="ps-save">Save</button>
        <button class="btn-wood btn-sm" id="ps-signout" title="Save, then return to the sign-in screen">Sign out</button>
      </div>
      <p class="item-meta" style="margin-top:8px">${TOUCH ? "Tap Resume to get back to the game." : "Press Esc again to resume."}</p>`);
    document.getElementById("ps-resume").onclick = closeModal;
    document.getElementById("ps-phone").onclick = () => ACM.Guide && ACM.Guide.openPhone();
    document.getElementById("ps-music").onclick = (e) => { if (!ACM.Music) return; ACM.Music.setOn(!ACM.Music.isOn()); e.target.textContent = ACM.Music.isOn() ? "🎵 Music: on" : "🎵 Music: off"; updateHUD(); };
    document.getElementById("ps-help").onclick = openControls;
    document.getElementById("ps-settings").onclick = () => ACM.Settings && ACM.Settings.open(openPause);
    document.getElementById("ps-save").onclick = () => document.getElementById("btn-save").click();
    document.getElementById("ps-signout").onclick = async () => {
      const btn = document.getElementById("ps-signout");
      btn.disabled = true; btn.textContent = "Saving…";
      await ACM.CloudSync.saveToCloud(state);
      if (ACM.LoginMemory) ACM.LoginMemory.forgetPin(state.classCode, state.shopName);   // next person on this computer can't walk in
      location.reload();
    };
  }

  function openControls() {
    const k = (t) => `<span class="keycap">${t}</span>`;
    openModal("Controls", `<table class="ctl-table"><tbody>
      <tr><td>${k(KL("up"))}${k(KL("left"))}${k(KL("down"))}${k(KL("right"))}</td><td>Move (or click the ground to walk there; hold ${k(KL("sprint"))} to hurry)</td></tr>
      <tr><td>${k(KL("interact"))}</td><td>Interact: talk, enter a door, pick forage, fell a tree (hold to keep chopping), plant, use a station</td></tr>
      <tr><td>👀 ${k(KL("hands"))}</td><td>Nothing in hand: just look around (press a slot's key again, or ${KL("hands")}, to put a tool away). Hold the tape measure or framing square to find things to measure.</td></tr>
      <tr><td>${k("1")}–${k("0")} ${k("-")} ${k("=")}</td><td>Pick a hotbar slot (the bar under the map)</td></tr>
      <tr><td>${k("←")}${k("→")} ${k(KL("cycle"))} wheel</td><td>Cycle the selected hotbar slot</td></tr>
      <tr><td>${k(KL("eat"))}</td><td>Eat the selected food (or a snack from your pack)</td></tr>
      <tr><td>${k(KL("backpack"))} ${k("Tab")}</td><td>Open the backpack: arrows move the cursor, ${k("Enter")} picks up and swaps items</td></tr>
      <tr><td>${k("Esc")}</td><td>Close any window</td></tr>
      <tr><td>${k("Enter")} ${k("Space")}</td><td>Clear a message (like the morning bulletin) or press a window's main button</td></tr>
      <tr><td>${k("↑")}${k("↓")}${k("←")}${k("→")}</td><td>In menus: move between buttons and options, ${k("Enter")} chooses</td></tr>
      <tr><td>${k("Esc")}</td><td>Pause the game (press again to resume)</td></tr>
      <tr><td>${k(KL("phone"))}</td><td>Open your phone (texts from neighbours about what to do next)</td></tr>
      <tr><td>${k(KL("guide"))}</td><td>Show or hide the goal arrow that points to your next objective</td></tr>
      <tr><td>${k(KL("help"))} ${k(KL("mute"))}</td><td>This help · mute or unmute sound</td></tr>
    </tbody></table>
    <p class="item-meta" style="margin-top:8px">Young trees can be dug up again: click one while holding your felling axe. Full-grown trees take several chops: face one and hold ${KL("interact")} to keep swinging.</p>
    <p class="item-meta">Change these keys in ⚙ Settings (Esc, then the ⚙ button).</p>
    <div class="dialog-actions"><button class="btn-wood btn-sm" data-act="unstuck">I'm stuck! Take me back to the workshop</button></div>`);
  }

  function openWoodlotModal() {
    const trees = (state.trees || []).filter(Boolean);
    const ready = trees.filter((t) => t.stage >= 2);
    const growing = trees.filter((t) => t.stage < 2);
    const bagList = (ACM.SAPLINGS || [])
      .filter((s) => (state.saplingBag[s.id] || 0) > 0)
      .map((s) => `<li>${escapeHtml(s.species)} × ${state.saplingBag[s.id]}</li>`)
      .join("");
    const rows = trees
      .map((t) => {
        const status = t.stage >= 2 ? `<span class="tag" style="background:#bbf7d0;">Ready (+${t.yieldUnits} bd ft)</span>` : `<span class="tag">${t.stage === 0 ? "Seedling" : "Young"} (${t.daysGrown}/${t.growDays} days)</span>`;
        return `<tr><td>${escapeHtml(t.species)}</td><td>${status}</td></tr>`;
      })
      .join("");

    openModal(
      "Forestry Shed — Your Woodlot",
      `
      <div class="npc-banner">
        <div>
          <strong>Blomidon Woodlot</strong>
          <p class="item-meta">Trees can be planted on <em>any</em> open grass in town — not just here. Pick a sapling in the green bar under the map, then click a grass tile (or stand next to it and press E). Mature trees sparkle; click one or face it and press E to fell it into logs.</p>
        </div>
        ${houseBuilt() ? "" : `<button class="btn-wood btn-sm" id="btn-woodlot-rest">${sleepLabel()}</button>`}
      </div>
      <p><strong>${trees.length}</strong> tree(s) planted — <strong>${ready.length}</strong> ready, <strong>${growing.length}</strong> still growing.</p>
      <h3 style="margin-top:10px;">Saplings in your bag</h3>
      <ul style="margin-left:18px;">${bagList || "<li>None — visit Routledge's Sawmill &amp; Nursery.</li>"}</ul>
      ${trees.length ? `<table class="shop-table"><thead><tr><th>Tree</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table>` : ""}
      <p class="item-meta" style="margin-top:10px;">Rules of the woodlot: no planting in water, on roads, or in front of doors. Rabbits are welcome.</p>
    `
    );
    const wr = document.getElementById("btn-woodlot-rest");
    if (wr) wr.onclick = () => { sleepNow(false); openWoodlotModal(); };
  }

  // --- BUILD YOUR OWN HOME (HOMESTEAD PLOT) ---
  ACM.HOME_PRACTICE = 3;   // correct tape readings and squaring checks needed before each homestead stage
  // raising a stage of a house is a long, hard day: 80 energy for Stage 1, up to 140 for Stage 5, and 4 hours
  const homeEnergy = (stage) => 65 + 15 * stage;
  function openHomesteadModal() {
    const currentStage = state.homeStage || 0;
    const nextSpec = ACM.HOME_STAGES.find((s) => s.stage === currentStage + 1);

    const banner = `
      <div class="npc-banner">
        <div>
          <strong>Your Homestead Plot: Stage ${currentStage} / 5</strong>
          <p class="item-meta">Use your woodworking skills and milled lumber to build your own timber-frame home in Blomidon.</p>
        </div>
        ${houseBuilt() ? `<span class="item-meta">Your bed is inside: go in and sleep there.</span>` : `<button class="btn-wood btn-sm" id="btn-home-sleep">${sleepLabel()}</button>`}
      </div>`;

    let nextHtml;
    if (!nextSpec) {
      nextHtml = `
        <div class="item-card owned">
          <h3>Master Craftsman's Homestead Complete!</h3>
          <p>Your timber-frame house stands finished overlooking the Minas Basin. All customer commissions automatically earn a <strong>+15% cash & reputation bonus</strong>!</p>
        </div>`;
    } else {
      const lumberObj = ACM.LUMBER.find((l) => l.id === nextSpec.lumberId);
      const toolObj = ACM.TOOLS.find((t) => t.id === nextSpec.requiredTool);
      const haveLumber = (state.lumberStock[nextSpec.lumberId] || 0) >= nextSpec.lumberUnits;
      const haveCash = state.cash >= nextSpec.cashCost;
      const haveTool = state.ownedTools.includes(nextSpec.requiredTool);
      const need = ACM.HOME_PRACTICE, hp = state.homePractice || { tape: 0, square: 0 };
      const tapeN = Math.min(need, hp.tape || 0), sqN = Math.min(need, hp.square || 0), havePractice = tapeN >= need && sqN >= need;
      const energyNeed = homeEnergy(nextSpec.stage), haveEnergy = (state.energy || 0) >= energyNeed;
      const pips = (n) => Array.from({ length: need }, (_, i) => `<span class="hp-pip ${i < n ? "on" : ""}"></span>`).join("");
      nextHtml = `
        <div class="item-card">
          <div class="item-title">Next Build Stage: ${nextSpec.name}</div>
          <p class="item-meta">${nextSpec.desc}</p>
          <ul style="margin:8px 0 8px 18px; font-size:0.88rem;">
            <li>Materials: <strong>${nextSpec.lumberUnits} ${lumberObj.name}</strong> (You have: ${state.lumberStock[nextSpec.lumberId] || 0}) ${haveLumber ? "✓" : "✗"}</li>
            <li>Supplies & Hardware Cost: <strong>$${nextSpec.cashCost}</strong> (You have: $${Math.round(state.cash)}) ${haveCash ? "✓" : "✗"}</li>
            <li>Required Tool: <strong>${toolObj.name}</strong> ${haveTool ? "✓" : "(Buy at Seymour's Hardware)"}</li>
            <li>Energy: <strong>${energyNeed}⚡</strong>, a long, hard day of building (about 4 hours) (You have: ${Math.floor(state.energy || 0)}) ${haveEnergy ? "✓" : "✗ Rest and eat well first"}</li>
          </ul>
          <div class="hp-box">
            <div class="item-title" style="font-size:0.9rem">Layout practice · Level ${currentStage + 1}</div>
            <p class="item-meta">A house is only as good as its layout. Before each stage, practise around the village: hold your tape measure or framing square and face things you could measure (fences, benches, doors, crates...).</p>
            <div class="hp-row"><span>📏 Tape measurements</span><span class="hp-pips">${pips(tapeN)}</span><strong>${tapeN}/${need}</strong></div>
            <div class="hp-row"><span>📐 Squaring checks</span><span class="hp-pips">${pips(sqN)}</span><strong>${sqN}/${need}</strong></div>
            ${havePractice ? `<p class="item-meta" style="color:#15803d;margin-top:4px;">✓ Layout practice done for this stage.</p>` : `<p class="item-meta" style="margin-top:4px;">Only correct readings count. Each spot can be measured once a day.</p>`}
          </div>
          <button class="btn-brass" id="btn-build-home" ${haveLumber && haveCash && haveTool && havePractice && haveEnergy ? "" : "disabled"}>
            Construct Stage ${nextSpec.stage}: ${nextSpec.name}
          </button>
        </div>`;
    }

    // only the next step is shown in full; finished stages sit in a tab; later stages stay hidden until they matter
    const built = ACM.HOME_STAGES.filter((st) => currentStage >= st.stage);
    const later = ACM.HOME_STAGES.filter((st) => st.stage > currentStage + 1);
    const laterHtml = later.length ? `<div class="card-grid">${later.map((st, i) => (i === 0
      ? ACM.Reveal.locked(`Stage ${st.stage}: ${st.name}`, `Unlocks once you finish Stage ${st.stage - 1}.`)
      : ACM.Reveal.locked(`Stage ${st.stage}: ???`, "Keep building to find out."))).join("")}</div>` : "";
    const builtHtml = built.length ? `<div class="card-grid">${built.map((st) => `<div class="item-card owned"><div class="item-title">Stage ${st.stage}: ${st.name}</div><span class="tag">Built ✓</span><p class="item-meta">${st.desc}</p></div>`).join("")}</div>` : "";
    const html = banner + ACM.Reveal.tabs([
      { key: "next", label: nextSpec ? "Next step" : "Finished", html: nextHtml },
      { key: "built", label: "Built", count: built.length || null, html: builtHtml },
      { key: "later", label: "Coming up", count: later.length || null, html: laterHtml }
    ]);

    openModal("Your Homestead & Home Builder", html);

    const hs = document.getElementById("btn-home-sleep");
    if (hs) hs.onclick = () => sleepWithFade();

    const buildBtn = document.getElementById("btn-build-home");
    if (buildBtn && nextSpec) {
      buildBtn.onclick = () => {
        const e = homeEnergy(nextSpec.stage);
        if ((state.energy || 0) < e) { toast(`Building a stage of the house takes ${e}⚡. Rest and eat well first.`, "bad"); return; }
        spendTime(240, e);
        state.cash -= nextSpec.cashCost;
        state.lumberStock[nextSpec.lumberId] -= nextSpec.lumberUnits;
        state.homeStage = nextSpec.stage;
        state.homePractice = { tape: 0, square: 0 };       // the next stage needs its own practice
        logEvent("home_stage", { stage: nextSpec.stage });
        const hg = repGain(0.15);
        state.stars = Math.min(5.0, state.stars + hg);
        playTone(680, 0.25);
        updateHUD();
        toast(`Built Stage ${nextSpec.stage}: ${nextSpec.name}! (+${hg.toFixed(2)}★)`, "good");
        // walls and a roof: no more nights on Dr. Alverez's couch, and she couldn't be happier about it
        if (houseBuilt() && !state.couchFreed) {
          state.couchFreed = true;
          logEvent("couch_freed", {});
          setTimeout(() => {
            toast(`Dr. Alverez: "My couch is mine again! Congratulations on the house. Come by the schoolhouse any time." (+2♥)`, "good");
            addFriend("alverez", 200, { bonus: true });
          }, 1400);
        }
        ACM.CloudSync.saveToCloud(state);
        openHomesteadModal();
      };
    }
  }

  function completeActiveProject(opts) {
    opts = opts || {};
    const job = getActiveProject();
    if (!job) return;

    const prog = state.jobProgress;
    const fx = perkFx();
    const eff = Math.max(0, prog.mistakes - fx.freeMistakes);
    const Q = eff === 0 ? { name: "Excellent", pay: 1.1, star: 1.1 } : eff === 1 ? { name: "Good", pay: 1, star: 1 } : eff <= 3 ? { name: "Fair", pay: 0.75, star: 0.55 } : { name: "Rough", pay: 0, star: 0 };
    if (Q.name === "Rough") {
      logEvent("refused", { pid: job.id, mistakes: prog.mistakes });
      state.stats.refused = (state.stats.refused || 0) + 1;
      state.jobStash[job.id] = null; delete state.jobStash[job.id];
      state.jobProgress = freshProgress();
      spendTime(45, 0);
      updateHUD();
      if (ACM.Audio) ACM.Audio.sfx("bad");
      openModal("Delivery refused", `<p><strong>${escapeHtml(job.client)}</strong> looks it over and shakes their head.</p>
        <div class="speech" style="margin:8px 0;">"I can see you tried, but this isn't up to standard. Please make it again, and take your time with the measuring."</div>
        <p class="item-meta">The wood is spoiled, but the commission is still yours. Restart it at the Layout Bench. (${prog.mistakes} mistakes this attempt.) Mistakes are how we learn: check your measurements and tool choices next time.</p>
        <div class="dialog-actions"><button class="btn-wood" data-act="close">OK</button></div>`);
      return;
    }
    // the build is finished: wrap it up. It sits in the backpack until it is handed to the client.
    if (!Array.isArray(state.products)) state.products = [];
    const prod = { id: "pr" + Date.now().toString(36) + state.products.length, pid: job.id, quality: Q, mistakes: prog.mistakes, lumber: prog.lumberAssigned, built: state.dayCount, bonus: { kiln: prog.kiln ? 0.1 : 0, green: prog.green ? 0.1 : 0, keen: ACM.Edge ? ACM.Edge.keenBonus(prog) : 0 } };
    const clamped = !!(opts.clamp && ACM.Daily && ACM.Daily.canClamp(job));
    if (clamped) ACM.Daily.clamp(prod); else state.products.push(prod);
    state.accepted = state.accepted.filter((x) => x !== job.id);
    state.activeProjectId = null;
    state.jobProgress = freshProgress();
    delete state.jobStash[job.id];
    switchActive(state.accepted[0] || null);
    spendTime(30, 0);
    logEvent("build", { pid: job.id, mistakes: prog.mistakes, quality: Q.name, lumber: prog.lumberAssigned });
    if (ACM.Audio) ACM.Audio.sfx("coin");
    updateHUD();
    updateObjective();
    renderHotbar();
    closeModal();
    if (!clamped) toast(`Finished ${ACM.Text.the(job.title)} (${Q.name} work). It's in your backpack: ${targetText(job)}`, "good");
    ACM.CloudSync.saveToCloud(state);
  }

  // ---- who receives a finished piece? ----
  function deliveryTarget(job) {
    if (job.cabin) return { type: "cabin", label: "your cabin on the Cape Split trail" };
    if (job.heritage) return { type: "gate", label: `${ACM.Story ? ACM.Story.ghostName(ACM.Game) : "The ghost"}, at the old family house` };
    if (job.boat) return { type: "dock", label: "the River Dock" };
    const c = job.client || "";
    const map = [["Gable", "gable"], ["Mateo", "mateo"], ["Clara", "clara"], ["Harbor Bistro", "clara"], ["MacLeod", "macleod"], ["Alverez", "alverez"], ["Seymour", "seymour"], ["Doucet", "doucet"], ["Routledge", "routledge"]];
    const hit = map.find(([k]) => c.indexOf(k) >= 0);
    if (hit) { const n = npcById(hit[1]); return { type: "npc", id: hit[1], label: n ? n.name : hit[1] }; }
    return { type: "board", label: "the Town Hall commission board (" + c + ")" };
  }
  const targetText = (job) => { const t = deliveryTarget(job); return t.type === "npc" ? `take it to ${t.label} and hand it over.` : t.type === "gate" || t.type === "cabin" ? `take it to ${t.label}.` : t.type === "dock" ? `take it to ${t.label} and launch it.` : `hand it in at ${t.label}.`; };
  const pendingProduct = (pid) => (state.products || []).some((p) => p.pid === pid) || (ACM.Daily && state.daily ? ACM.Daily.clampedPids().includes(pid) : false);
  function productsFor(t) {   // products addressed to an npc id / "board" / "gate"
    return (state.products || []).filter((p) => { const job = projectById(p.pid); if (!job) return false; const d = deliveryTarget(job); return t === "board" ? d.type === "board" : t === "gate" ? d.type === "gate" : t === "cabin" ? d.type === "cabin" : t === "dock" ? d.type === "dock" : d.type === "npc" && d.id === t; });
  }
  function handOverButtons(t) {
    return productsFor(t).map((p) => `<button class="btn-green btn-sm" data-act="handover" data-prod="${p.id}">Hand over: ${escapeHtml((projectById(p.pid) || {}).title || "project")} (${p.quality.name})</button>`).join("");
  }

  /* Reputation pace: every star gain is scaled down, and gains above 4★ shrink again, so the last star comes
     near the end of the game rather than halfway through. Losses are not scaled. */
  const STAR_PACE = 0.6, TOP_PACE = 0.6;
  function repGain(x) { return x <= 0 ? x : x * STAR_PACE * (state.stars >= 4 ? TOP_PACE : 1); }

  function handOver(prodId) {
    const prod = (state.products || []).find((p) => p.id === prodId);
    const job = prod && projectById(prod.pid);
    if (!prod || !job) return;
    const Q = prod.quality, fx = perkFx();
    const prog = { lumberAssigned: prod.lumber, mistakes: prod.mistakes };
    const homeMultiplier = (state.homeStage || 0) >= 5 ? 1.15 : 1.0;
    // repeat orders of the same commission pay less (so the board can't be farmed); designs and heritage pieces have their own rules
    const repeatF = repeatInfo(job).factor;
    // the wood chosen: the client's favourite earns a bonus, a poor choice costs pay and reputation (and they say why)
    const fit = ACM.woodFit && prog.lumberAssigned ? ACM.woodFit(job, prog.lumberAssigned) : { level: "ok" };
    const woodPay = fit.level === "poor" ? 0.6 : 1, woodStar = fit.level === "poor" ? 0.4 : 1;
    const bonus = ACM.Daily ? ACM.Daily.payBonus(prod) : { mult: 1, notes: [] };
    const netPay = job.cabin ? 0 : Math.max(1, Math.round(job.basePay * Q.pay * (1 + fx.payBonus) * homeMultiplier * repeatF * woodPay * bonus.mult));
    const preferredBonus = fit.level === "best" ? 0.15 : 0;
    // reputation from easy or repeated work shrinks, so stars can't be farmed on one small job
    const prevBuilds = repeatInfo(job).eff >= 0.5 ? 1 : 0;              // reputation from a recent repeat is smaller
    const outgrown = state.stars - job.tier >= 1 ? 0.3 : state.stars - job.tier >= 0.5 ? 0.65 : 1;
    const freshness = job.heritage ? 1 : outgrown * (prevBuilds ? 0.5 : 1);
    const starDelta = Math.max(0.01, repGain((job.starGain + preferredBonus) * Q.star * fx.starMult * homeMultiplier * freshness * woodStar));
    const clientName = String(job.client || "The client").replace(/\s*\(.*\)\s*/, "");
    const woodNote = fit.level === "poor" ? `${clientName}: "${fit.comment}" (Poor wood choice: pay and rating reduced.)` : fit.level === "best" ? `${clientName} loves the ${((lumberDef(prog.lumberAssigned) || {}).name || "wood").replace(/\s*\(.*?\)\s*/g, "")}: a bonus to your rating for the best wood.` : "";

    state.cash += netPay;
    state.stars = Math.min(5.0, state.stars + starDelta);
    if (ACM.REPAIRS && ACM.REPAIRS[job.id] && !state.completedProjectIds.includes(job.id)) { state.repairDay = state.repairDay || {}; state.repairDay[job.id] = state.dayCount; }
    state.completedProjectIds.push(job.id);
    if (ACM.Repairs && ACM.Repairs.note(job.id)) setTimeout(() => toast("Village repaired: " + ACM.Repairs.note(job.id), "good"), 2200);

    if (state.stars >= 4.8 && state.safetyIncidents === 0) {
      state.legacyTitle = "The Master Artisan";
    } else if (state.cash >= 1500) {
      state.legacyTitle = "The Savvy Entrepreneur";
    } else if ((state.homeStage || 0) >= 5) {
      state.legacyTitle = "Blomidon Homesteader";
    } else {
      state.legacyTitle = `Tier ${Math.floor(state.stars)}★ Woodworker`;
    }

    state.products = state.products.filter((p) => p.id !== prodId);
    const who = deliveryTarget(job);
    if (who.type === "npc") addFriend(who.id, 20);
    logEvent("deliver", { pid: job.id, pay: netPay, stars: Number(starDelta.toFixed(2)), mistakes: prog.mistakes, quality: Q.name, lumber: prog.lumberAssigned, fit: fit.level });
    if (woodNote) setTimeout(() => toast(woodNote, fit.level === "poor" ? "bad" : "good"), job.choice ? 300 : 1600);
    if (bonus.notes.length) setTimeout(() => toast(`${clientName} runs a hand over it: "Lovely work." Bonus: ${bonus.notes.join(", ")}.`, "good"), job.choice ? 600 : 2600);
    if (ACM.Audio) ACM.Audio.sfx("coin");
    tutDone("first_delivery");
    if (job.boat) { state.boat = true; logEvent("boat_built", {}); }
    updateHUD();
    updateObjective();
    renderHotbar();

    if (job.choice) {
      openModal(
        `${Q.name} work! (+$${netPay}, +${starDelta.toFixed(2)}★)`,
        `
          <p><strong>${job.client}</strong> inspects ${escapeHtml(ACM.Text.your(job.title))}!</p>
          <p style="margin:10px 0; font-weight:bold;">${job.choice.prompt}</p>
          <div style="display:flex; flex-direction:column; gap:8px;">
            <button class="btn-green" id="choice-a">${job.choice.optionA.label}</button>
            <button class="btn-wood" id="choice-b">${job.choice.optionB.label}</button>
          </div>
        `
      );
      ACM.CloudSync.saveToCloud(state);
      document.getElementById("choice-a").onclick = () => applyChoice(job.choice.optionA);
      document.getElementById("choice-b").onclick = () => applyChoice(job.choice.optionB);
    } else {
      closeModal();
      if (job.heritage && ACM.Story) setTimeout(() => ACM.Story.onDelivered(ACM.Game, job), 50);
      if (job.cabin && ACM.Trail) { setTimeout(() => ACM.Trail.onDelivered(job), 50); ACM.CloudSync.saveToCloud(state); return; }
      if (job.boat && ACM.Dock) setTimeout(() => ACM.Dock.launched(ACM.Game), 80);
      toast(`Delivered ${job.title} (${Q.name} quality). Earned $${netPay} & +${starDelta.toFixed(2)}★${Q.name === "Fair" ? ". Fair work sells for less. Careful measuring pays!" : ""}${freshness < 1 ? " Easy or repeat jobs earn less ★." : ""}`, "good");
      ACM.CloudSync.saveToCloud(state);
    }
  }

  function applyChoice(opt) {
    state.cash = Math.max(0, state.cash + opt.cashDelta);
    state.stars = Math.max(1.0, Math.min(5.0, state.stars + repGain(opt.starDelta)));
    updateHUD();
    closeModal();
    toast(opt.note, "good");
    ACM.CloudSync.saveToCloud(state);
  }


  // =====================================================================
  //  PROGRESS REPORT (for the student and the teacher)
  // =====================================================================
  function buildReport() {
    const ev = state.events || [];
    const dels = ev.filter((e) => e.t === "deliver");
    const quizzes = ev.filter((e) => e.t === "quiz");
    const exams = ev.filter((e) => e.t === "exam");
    const byQ = { Excellent: 0, Good: 0, Fair: 0 };
    dels.forEach((d) => { byQ[d.quality] = (byQ[d.quality] || 0) + 1; });
    const half = Math.floor(dels.length / 2);
    const avg = (a) => (a.length ? a.reduce((s, d) => s + d.mistakes, 0) / a.length : null);
    const cats = {};
    quizzes.forEach((q) => { const c = cats[q.cat] || (cats[q.cat] = { ok: 0, n: 0 }); c.n++; if (q.ok) c.ok++; });
    return {
      shop: state.shopName, classCode: state.classCode, days: state.dayCount, stars: state.stars, cash: Math.round(state.cash), tier: state.certifiedTier,
      delivered: dels.length, quality: byQ, refused: state.stats.refused || 0,
      avgMistakesEarly: avg(dels.slice(0, Math.max(1, half))), avgMistakesLate: dels.length >= 2 ? avg(dels.slice(half)) : null,
      quizTotal: quizzes.length, quizOk: quizzes.filter((q) => q.ok).length, cats,
      examsTaken: exams.length, examsPassed: exams.filter((e) => e.pass).length,
      measure: ACM.Measure ? ACM.Measure.summary(ACM.Game) : { spots: 0, total: 0, tries: 0, ok: 0 }, permits: ACM.Safety ? ACM.Safety.summary(ACM.Game) : [], incidents: state.safetyIncidents || 0, felled: state.stats.felled || 0, planted: state.stats.planted || 0,
      friends: Object.entries(state.rel || {}).map(([id, r]) => [npcById(id).name, ACM.NPC_HELPERS.heartsFor(r.pts)]).filter((x) => x[1] > 0)
    };
  }

  function openReportModal() {
    const r = buildReport();
    const pct = (a, b) => (b ? Math.round((100 * a) / b) + "%" : "—");
    const f1 = (x) => (x == null ? "—" : x.toFixed(1));
    const catRows = Object.entries(r.cats).map(([c, v]) => `<tr><td>${escapeHtml(c)}</td><td>${v.ok}/${v.n}</td><td>${pct(v.ok, v.n)}</td></tr>`).join("");
    openModal("My Progress Report", `
      <p class="item-meta">This is the record your teacher sees: how your skills and habits are growing. Mistakes are part of learning. What matters is the trend.</p>
      <div class="card-grid">
        <div class="item-card"><div class="item-title">Workshop</div>
          <p class="item-meta">Commissions delivered: <strong>${r.delivered}</strong><br>Excellent ${r.quality.Excellent} · Good ${r.quality.Good} · Fair ${r.quality.Fair} · Remade ${r.refused}<br>Avg mistakes, early → recent: <strong>${f1(r.avgMistakesEarly)} → ${f1(r.avgMistakesLate)}</strong></p></div>
        <div class="item-card"><div class="item-title">Safety &amp; knowledge</div>
          <p class="item-meta">Quiz accuracy: <strong>${pct(r.quizOk, r.quizTotal)}</strong> (${r.quizOk}/${r.quizTotal})<br>Certification exams passed: <strong>${r.examsPassed}/${r.examsTaken}</strong><br>Shop safety incidents: <strong>${r.incidents}</strong><br>Measuring &amp; squaring: <strong>${r.measure.ok}/${r.measure.tries}</strong> correct · ${r.measure.spots}/${r.measure.total} spots found<br>Safety permits: <strong>${r.permits.filter((p) => p.passed).length}/${r.permits.length}</strong> (${r.permits.reduce((s, p) => s + p.att, 0)} attempts)</p></div>
        <div class="item-card"><div class="item-title">Stewardship &amp; community</div>
          <p class="item-meta">Trees felled / planted: <strong>${r.felled} / ${r.planted}</strong><br>Friends: ${r.friends.map((f) => `${escapeHtml(f[0])} ${f[1]}♥`).join(", ") || "none yet"}<br>Game days played: ${r.days}</p></div>
      </div>
      ${catRows ? `<h3 style="margin-top:10px;">Quiz results by topic</h3><table class="shop-table"><thead><tr><th>Topic</th><th>Correct</th><th>%</th></tr></thead><tbody>${catRows}</tbody></table>` : ""}
      <div class="dialog-actions"><button class="btn-brass btn-sm" data-act="csv">Download my data (CSV)</button></div>`);
  }

  function downloadCsv() {
    const rows = [["shop", "class", "day", "minute", "event", "details"]];
    (state.events || []).forEach((e) => {
      const { t, d, m: mm, ...rest } = e;
      rows.push([state.shopName, state.classCode, d, mm, t, JSON.stringify(rest)]);
    });
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `${state.classCode}_${state.shopName}_progress.csv`.replace(/\s+/g, "_");
    a.click();
  }

  async function openLeaderboardModal() {
    openModal("Class Leaderboard", `<p>Loading live rankings for class <strong>${escapeHtml(state.classCode)}</strong>...</p>`);
    const rows = await ACM.CloudSync.fetchLeaderboard(state.classCode);

    if (!rows || rows.length === 0) {
      openModal("Class Leaderboard", `<p>No saved workshops found for <strong>${escapeHtml(state.classCode)}</strong> yet. Click <strong>Save</strong> to post your shop!</p>`);
      return;
    }

    const tableRows = rows
      .map(
        (r, i) => `
          <tr>
            <td>#${i + 1}</td>
            <td><strong>${escapeHtml(r.shopName)}</strong></td>
            <td>★ ${(Number(r.stars) || 1).toFixed(2)}</td>
            <td>$${Math.round(Number(r.cash) || 0)}</td>
            <td>${escapeHtml(r.legacyTitle || "Woodworker")}</td>
          </tr>
        `
      )
      .join("");

    openModal(
      `Class Leaderboard — ${state.classCode}`,
      `
        <table class="shop-table">
          <thead>
            <tr><th>Rank</th><th>Workshop</th><th>Rating</th><th>Cash</th><th>Title</th></tr>
          </thead>
          <tbody>${tableRows}</tbody>
        </table>
      `
    );
  }

  function handleStationInteract(stationId) {
    const id = stationId;
    const inside = ACM.World.inBuilding();
    const OWNER = { tool_shop: "seymour", lumber_mill: "routledge", cafe_counter: "clara" };
    if (inside && OWNER[id] && !relOf(OWNER[id]).met) { openNpcDialog(OWNER[id]); return; }
    const DOORS = { tool_shop: "hardware", lumber_mill: "sawmill", woodlot: "shed", cafe: "cafe", school: "school", council: "council", ranger: "ranger" };
    if (ACM.Trail && ACM.Trail.handles(id)) ACM.Trail.interact(id);
    else if (typeof id === "string" && id.indexOf("npc:") === 0) openNpcDialog(id.slice(4));
    else if (typeof id === "string" && id.indexOf("forage:") === 0) harvestForage(Number(id.slice(7)));
    else if (typeof id === "string" && id.indexOf("treasure:") === 0) digTreasure(id.slice(9));
    else if (typeof id === "string" && id.indexOf("measure:") === 0) ACM.Measure.open(ACM.Game, id.slice(8));
    else if (id === "exit") ACM.World.exitBuilding();
    else if (!inside && DOORS[id]) enterBuilding(DOORS[id]);
    else if (!inside && id === "homestead" && (state.homeStage || 0) >= 3) enterBuilding("home");
    else if (id === "cafe_counter") openProvisions();
    else if (id === "leaderboard") openLeaderboardModal();
    else if (id === "safety_board") ACM.Safety.openBoard(ACM.Game);
    else if (id === "ranger_map") openForestReport();
    else if (id === "bed") {                       // ask first: walking into the bed shouldn't end the day by accident
      const t = state.timeMin || 0, hh = Math.floor(t / 60) % 24, mm = String(Math.floor(t % 60)).padStart(2, "0");
      openModal("Your Bed", `<p>It's ${((hh + 11) % 12) + 1}:${mm} ${hh < 12 ? "AM" : "PM"}. Go to sleep and start a new day?</p>
        <p class="item-meta">You'll wake at 6:00 AM with full energy.</p>
        <div class="dialog-actions"><button class="btn-brass" id="bed-sleep" data-space>Sleep</button><button class="btn-wood btn-sm" data-act="close">Not yet</button></div>`);
      document.getElementById("bed-sleep").onclick = () => sleepWithFade();
    }
    else if (id === "lumber_rack") { rackPage = null; openLumberRack(); }   // opens on Mill logs if you have logs, otherwise My boards
    else if (id === "drying_stack" && ACM.Daily) ACM.Daily.openStack();
    else if (id === "broom" && ACM.Daily) ACM.Daily.openBroom();
    else if (id === "tool_wall") openToolWall();
    else if (id === "blueprint_desk") ACM.Minigames.openBlueprintDesk(this);
    else if (id === "drafting_table") ACM.Drafting.open(ACM.Game);
    else if (id === "tool_shop") openToolShop();
    else if (id === "lumber_mill") openLumberMill();
    else if (id === "layout_bench") ACM.Minigames.openLayoutBench(this);
    else if (String(id).indexOf("machine:") === 0) ACM.Minigames.runMachine(this, id.slice(8));
    else if (id === "assembly_table") ACM.Minigames.openAssemblyTable(this);
    else if (id === "town_board") openTownBoard();
    else if (id === "home_kitchen") openHomeKitchen();
    else if (id === "home_photos") openPhotoWall();
    else if (id === "legacy_book" && ACM.Story && ACM.Story.openBook) ACM.Story.openBook(ACM.Game);
    else if (id === "permit_desk" && ACM.Stories) ACM.Stories.openPermitDesk();
    else if (id === "trail_log" && ACM.Stories) ACM.Stories.openTrailLog();
    else if (id === "trail_fund" && ACM.Stories) ACM.Stories.openTrailFund();
    else if (id === "dock") ACM.Dock.open(ACM.Game);
    else if (id === "woodlot") openWoodlotModal();
    else if (id === "homestead") openHomesteadModal();
    else if (id === "legacy_house") { if (ACM.Story.stage(ACM.Game) >= 5) ACM.Story.ensureRestored(ACM.Game, () => enterBuilding("legacy")); else ACM.Story.openHouse(ACM.Game); }
    else if (id === "nell_tea") ACM.Story.tea(ACM.Game);
  }

  function migrateLoadedState(loaded) {
    // the game moved from "Alder Creek" to Blomidon: carry earned titles over
    if (loaded && loaded.legacyTitle === "Alder Creek Homesteader") loaded.legacyTitle = "Blomidon Homesteader";
    Object.assign(state, loaded);
    if (loaded.treeFormat !== 2) {
      state.trees = convertOldTrees(loaded.trees);
      state.treeFormat = 2;
    } else {
      state.trees = (Array.isArray(state.trees) ? state.trees : []).filter((t) => t && typeof t.tx === "number" && ACM.Map.inb(t.tx, t.ty));
    }
    state.selectedSapling = null;
    if (typeof state.timeMin !== "number") state.timeMin = 360;
    if (typeof state.energy !== "number") state.energy = 100;
    if (!state.maxEnergy) state.maxEnergy = 100;
    if (!state.felled || Array.isArray(state.felled)) state.felled = {};
    if (!state.chops) state.chops = {};
    (state.wild || []).forEach((t) => { t.wild = true; });   // older saves: regrown trees were never flagged, so chopping them never removed them
    if (!Array.isArray(state.wild)) state.wild = [];
    if (!state.logs) state.logs = {};
    if (!state.pantry) state.pantry = {};
    if (!Array.isArray(state.slots)) state.slots = [];
    state.sel = 0;   // every start and resume begins on Inspect (nothing in hand)
    if (!state.forageTaken) state.forageTaken = {};
    if (!state.rel) state.rel = {};
    if (!state.stats) state.stats = {};
    if (!Array.isArray(state.events)) state.events = [];
    if (!state.jobStash) state.jobStash = {};
    if (!state.safety) state.safety = {};
    if (!state.measured) state.measured = {};
    if (!state.story) state.story = { stage: 0, met: false, seen: {}, tea: -1 };
    if (!state.tut) {
      state.tut = { done: [] };
      if ((state.completedProjectIds || []).length) state.tut.done.push("meet_seymour", "first_delivery");
    }
    if (!Array.isArray(state.accepted)) state.accepted = state.activeProjectId ? [state.activeProjectId] : [];
    if (state.activeProjectId && !state.accepted.includes(state.activeProjectId)) state.accepted.push(state.activeProjectId);
    if (!state.saplingBag) state.saplingBag = { sapling_pine: 2 };
    if (typeof state.homeStage !== "number") state.homeStage = 0;
    if (ACM.Workshop) ACM.Workshop.migrate(state);
    if (ACM.Drafting) ACM.Drafting.restore(state);
    applyMaxEnergy();
    if (!Array.isArray(state.products)) state.products = [];
    if (typeof state.dayCount !== "number") state.dayCount = 1;
    if (!state.season) state.season = "Spring";
    if (winterHold(projectById(state.activeProjectId))) switchActive(state.activeProjectId);
    if (!state.weather) state.weather = "Sunny";
    ["tape_measure", "framing_square", "crosscut_saw", "hammer", "safety_glasses", "felling_axe", "watering_can"].forEach((tid) => {
      if (!state.ownedTools.includes(tid)) state.ownedTools.push(tid);
    });
    // the short-lived "eyeballs" item is gone: hands are simply empty by default now
    state.ownedTools = state.ownedTools.filter((t) => t !== "eyeballs");
    if (Array.isArray(state.slots)) state.slots = state.slots.map((k) => (k === "tool:eyeballs" ? null : k));
    state.sel = 0;
  }

  function checkMissingModules() {
    const required = [
      ["TOOLS", "data-tools.js"],
      ["LUMBER", "data-lumber.js"],
      ["PROJECTS", "data-projects.js"],
      ["QUESTIONS", "data-questions.js"],
      ["NPCS", "data-npcs.js"],
      ["Audio", "audio.js"],
      ["FOODS", "data-foods.js"],
      ["INTERIORS", "data-interiors.js"],
      ["ArtInteriors", "art-interiors.js"],
      ["Icons", "art-icons.js"],
      ["Map", "world-map.js"],
      ["ArtBuildings", "art-buildings.js"],
      ["ArtWorld", "art-world.js"],
      ["ArtSprites", "art-sprites.js"],
      ["ArtDiagrams", "art-diagrams.js"],
      ["Minigames", "minigames.js"],
      ["World", "world.js"],
      ["CloudSync", "cloud-sync.js"]
    ];
    return required.filter(([key]) => !ACM[key]).map(([, file]) => file);
  }

  // ---- autosave: progress survives a closed tab, a dead battery or a crashed browser ----
  // On this device every 30 s and whenever the tab is hidden or closed (instant, works offline);
  // to the cloud every 3 minutes and when the tab is hidden, but only if something changed.
  let autosaveOn = false, lastCloudSig = "";
  const saveSig = () => [state.dayCount, Math.floor(state.timeMin), Math.round(state.cash), state.stars, (state.events || []).length, state.energy].join("|");
  function cloudAutosave() {
    const sig = saveSig();
    if (sig === lastCloudSig) return;
    lastCloudSig = sig;
    ACM.CloudSync.saveToCloud(state).catch(() => {});
  }
  function startAutosave() {
    if (autosaveOn) return;
    autosaveOn = true;
    lastCloudSig = saveSig();
    setInterval(() => ACM.CloudSync.saveLocal(state), 30000);
    setInterval(cloudAutosave, 180000);
    document.addEventListener("visibilitychange", () => { if (document.hidden) { ACM.CloudSync.saveLocal(state); cloudAutosave(); } });
    window.addEventListener("pagehide", () => ACM.CloudSync.saveLocal(state));
  }

  function initCharacterCreator() {
    const statusEl = document.getElementById("login-status");
    const startBtn = document.getElementById("btn-start-new");
    const missing = checkMissingModules();

    if (missing.length > 0) {
      statusEl.style.color = "#b91c1c";
      statusEl.textContent = `Missing game file(s): ${missing.join(", ")}. Check filenames in GitHub.`;
      return;
    }

    const $in = (id) => document.getElementById(id);
    const Mem = ACM.LoginMemory;
    const fail = (msg, focusId) => {
      statusEl.style.color = "#b91c1c";
      statusEl.textContent = msg;
      startBtn.disabled = false;
      if (focusId) $in(focusId).focus();
    };

    startBtn.onclick = async () => {
      startBtn.disabled = true;
      if (ACM.Audio) ACM.Audio.init();
      let isNew = false;
      const classCode = $in("input-class-code").value.trim().toUpperCase() || "PRODTECH11";
      const shopName = $in("input-shop-name").value.trim() || "Blomidon Shop";
      const pin = $in("input-pin").value.trim();
      // "keep me signed in" from an earlier visit: use the remembered PIN hash when no PIN was typed
      const remembered = Mem ? Mem.find(classCode, shopName) : null;
      const pinHash = !pin && remembered && remembered.pinHash ? remembered.pinHash : null;
      if (!pin && !pinHash) { fail("Enter your 4-digit PIN.", "input-pin"); return; }

      statusEl.style.color = "#3b2416";
      statusEl.textContent = "Opening workshop...";

      try {
        if (ACM.CloudSync && ACM.CloudSync.loadFromCloud) {
          let result = await ACM.CloudSync.loadFromCloud(classCode, shopName, pin, pinHash);
          // a blank workshop name used to mean "Alder Creek Shop"; find saves made that way before the move to Blomidon
          if (!$in("input-shop-name").value.trim() && result && !result.state && !result.error && !result.unreachable) {
            const old = await ACM.CloudSync.loadFromCloud(classCode, "Alder Creek Shop", pin, pinHash);
            if (old && old.state) result = old;
          }
          if (result && result.error) {
            if (pinHash) { Mem.forgetPin(classCode, shopName); renderRecents(); fail("Please type your PIN to sign in again.", "input-pin"); return; }
            fail(result.error, "input-pin");
            return;
          }
          const attemptKey = `${classCode}|${shopName}`.toLowerCase();
          if (result && result.unreachable && startBtn.dataset.offlineOk !== attemptKey) {
            statusEl.style.color = "#b45309";
            statusEl.textContent =
              "Couldn't reach the save server, so we can't check for an existing save. Check your connection and try again — or click Start again to begin offline (progress is kept on this device).";
            startBtn.dataset.offlineOk = attemptKey;
            startBtn.disabled = false;
            return;
          }
          if (result && result.state) {
            migrateLoadedState(result.state);
            if (ACM.World && ACM.World.restorePos) ACM.World.restorePos(state, state.pos);
            toast(`Welcome back to ${state.shopName}!`, "good");
            if (result.newerLocal) ACM.CloudSync.saveToCloud(state);   // this device had progress the cloud never got: send it up
          } else {
            if (pinHash) { Mem.forgetPin(classCode, shopName); renderRecents(); fail("Please type your PIN to sign in again.", "input-pin"); return; }
            if (!/^\d{4}$/.test(pin)) { fail("New workshop: choose a PIN of exactly 4 numbers, and remember it.", "input-pin"); return; }
            // a new workshop needs a class code the teacher has already opened on the class dashboard
            if (!$in("input-class-code").value.trim()) { fail("Enter the class code your teacher gave you.", "input-class-code"); return; }
            if (!result.unreachable && ACM.CloudSync.classExists) {
              const known = await ACM.CloudSync.classExists(classCode);
              if (known === false) { fail(`Class code "${classCode}" isn't set up. Check the code with your teacher: they need to open it on the class dashboard first.`, "input-class-code"); return; }
            }
            state.classCode = classCode;
            state.shopName = shopName;
            state.pin = pin;
            isNew = true;
            await ACM.CloudSync.saveToCloud(state);
            toast(`Welcome to Blomidon! First, go and meet Seymour at the Hardware Shop. Your first commission (Classic Songbird House) is waiting in your workshop.`, "good");
          }
        }
      } catch (err) {
        state.classCode = classCode;
        state.shopName = shopName;
        state.pin = pin;
      }

      if (Mem) {
        const keep = $in("input-remember").checked || !!pinHash;
        Mem.remember(state.classCode, state.shopName, {
          appearance: state.appearance,
          pinHash: keep && ACM.CloudSync.pinHashOf ? ACM.CloudSync.pinHashOf(state) : null
        });
      }
      $in("input-pin").value = "";
      startAutosave();
      if (ACM.Daily) ACM.Daily.onLogin();
      document.getElementById("creator-modal").classList.add("hidden");
      updateHUD();
      renderPlantBar();
      startBtn.disabled = false;
      updateObjective();
      const carryOn = () => {
        if (isNew || !state.tut.seenIntro) { state.tut.seenIntro = true; openHowItWorks(true); }
        else if (ACM.World && ACM.World.focusGameCanvas) ACM.World.focusGameCanvas(document.getElementById("game-canvas"));
      };
      // Seymour's skills check: the intake before a new workshop's first day, the exit check once Nell's house is restored
      if (ACM.Assessment && ACM.Assessment.preDue(state)) ACM.Assessment.startPre(carryOn);
      else if (ACM.Assessment && ACM.Assessment.postDue(state)) ACM.Assessment.startPost(carryOn);
      else carryOn();
    };

    // Enter in any field starts the game
    ["input-class-code", "input-shop-name", "input-pin"].forEach((id) => {
      $in(id).addEventListener("keydown", (e) => { if (e.key === "Enter" && !startBtn.disabled) { e.preventDefault(); startBtn.click(); } });
    });

    // ---- recent workshops on this device: tap one instead of typing the class code and name ----
    function setAppearance(ap) {
      if (!ap) return;
      [["pick-skin", ap.skin], ["pick-hair", ap.hair], ["pick-shirt", ap.shirt], ["pick-apron", ap.apron]].forEach(([id, v]) => {
        const sel = $in(id);
        if (v && Array.from(sel.options).some((o) => o.value === v)) { sel.value = v; sel.dispatchEvent(new Event("change")); }
      });
    }
    function renderRecents() {
      const box = $in("recent-logins");
      const items = Mem ? Mem.list() : [];
      if (!items.length) { box.classList.add("hidden"); box.innerHTML = ""; return; }
      box.classList.remove("hidden");
      box.innerHTML = `<h3>Welcome back! Pick your workshop:</h3><div class="recent-list">${items.map((e, i) => `
        <div class="recent-item">
          <button type="button" class="recent-pick" data-ri="${i}"><span class="rp-name">${escapeHtml(e.name)}</span><span class="rp-meta">${escapeHtml(e.code)}${e.pinHash ? " · signed in" : ""}</span></button>
          <button type="button" class="recent-forget" data-rf="${i}" title="Remove from this device" aria-label="Remove ${escapeHtml(e.name)} from this device">✕</button>
        </div>`).join("")}</div><p class="recent-or">Someone else? Fill in the form below.</p>`;
      box.querySelectorAll("[data-ri]").forEach((b) => (b.onclick = () => {
        const e = items[Number(b.dataset.ri)];
        $in("input-class-code").value = e.code;
        $in("input-shop-name").value = e.name;
        $in("input-pin").value = "";
        setAppearance(e.appearance);
        statusEl.textContent = "";
        if (e.pinHash) startBtn.click();
        else { statusEl.style.color = "#3b2416"; statusEl.textContent = `Hi ${e.name}! Type your PIN and press Enter.`; $in("input-pin").focus(); }
      }));
      box.querySelectorAll("[data-rf]").forEach((b) => (b.onclick = () => {
        const e = items[Number(b.dataset.rf)];
        Mem.remove(e.code, e.name);
        renderRecents();
      }));
    }
    renderRecents();
    // most students on a computer share a class code, so start with the last one used here
    const last = Mem && Mem.list()[0];
    if (last && !$in("input-class-code").value) $in("input-class-code").value = last.code;

    const previewCanvas = document.getElementById("preview-canvas");
    if (previewCanvas && ACM.ArtSprites) {
      const pCtx = previewCanvas.getContext("2d");
      const drawPreview = () => {
        state.appearance.skin = document.getElementById("pick-skin").value;
        state.appearance.hair = document.getElementById("pick-hair").value;
        state.appearance.shirt = document.getElementById("pick-shirt").value;
        state.appearance.apron = document.getElementById("pick-apron").value;

        pCtx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
        pCtx.fillStyle = "#568c4a";
        pCtx.fillRect(0, 115, 140, 45);
        ACM.ArtSprites.drawCharacter(pCtx, 70, 95, state.appearance, 3.0, 0, "down", { safety_glasses: true });
      };

      ["pick-skin", "pick-hair", "pick-shirt", "pick-apron"].forEach((id) => {
        document.getElementById(id).addEventListener("change", drawPreview);
      });
      drawPreview();
    }
  }

  function start() {
    initCharacterCreator();

    const canvas = document.getElementById("game-canvas");
    if (!canvas || !ACM.World) return;
    const ctx = canvas.getContext("2d", { alpha: false });   // the world always fills the canvas: opaque is cheaper to composite

    ACM.World.init(canvas, (sid) => handleStationInteract.call(ACM.Game, sid), {
      onTileAction: handleTileAction,
      onSecret: (info) => { if (ACM.Eggs) ACM.Eggs.open(info, ACM.Game); },
      isSecret: (building, kind) => !!(ACM.Eggs && ACM.Eggs.isSecret(building, kind)),
      getPlantSapling: selectedSaplingId,
      getPlantLabel: plantLabel,
      canPlant: plantCheck,
      onCycleSapling: cycleSapling,
      onBlockedClick: () => toast("You can't walk there.", "bad"),
      onMidnight: () => collapseAtMidnight(),
      npcBubble: npcBubble
    });

    document.getElementById("modal-body").addEventListener("click", (e) => {
      const el = e.target.closest("[data-act]");
      if (!el) return;
      const act = el.dataset.act;
      if (act === "close") closeModal();
      else if (act === "howto") openHowItWorks(false);
      else if (act === "report") openReportModal();
      else if (act === "eat") { eatFood(el.dataset.id); openInventoryModal(); }
      else if (act === "inv-tab") { openInventoryModal(el.dataset.tab); }
      else if (act === "unstuck") { closeModal(); ACM.World.rescue(); toast("Back at the workshop.", "good"); logEvent("unstuck", {}); }
      else if (act === "controls") openControls();
      else if (act === "inv-hold") { equipOrUse(Number(el.dataset.i)); }
      else if (act === "provisions") openProvisions();
      else if (act === "provisions-sell") openProvisions("", "sell");
      else if (act === "cafe-eat") cafeEat(el.dataset.id);
      else if (act === "cafe-cook") cafeCook();
      else if (act === "sell-food") sellFood(el.dataset.id, Number(el.dataset.n) || 1);
      else if (act === "rack-dry" && ACM.Daily) ACM.Daily.stackFromRack(el.dataset.id, Number(el.dataset.n) || 0);
      else if (act === "odd-do" && ACM.OddJobs) ACM.OddJobs.doJob(el.dataset.id);
      else if (act === "buy-food") { const f = ACM.FOODS[el.dataset.id]; if (state.cash < f.price) toast("Not enough cash.", "bad"); else { state.cash -= f.price; addFood(el.dataset.id, 1); if (ACM.Audio) ACM.Audio.sfx("coin"); updateHUD(); openProvisions(`Bought ${f.name}.`); } }
      else if (act === "csv") downloadCsv();
      else if (act === "handover") { closeModal(); handOver(el.dataset.prod); }
      else if (act === "sleep") { if (houseBuilt()) { toast("Sleep in your bed at home.", ""); return; } sleepWithFade(); }
      else if (act === "rack") openLumberRack();
      else if (act === "shop-tools") openToolShop();
      else if (act === "shop-mill") openLumberMill("buy");
      else if (act === "shop-mill-svc") openLumberMill("mill");
      else if (act === "shop-mill-sell") openLumberMill("sell");
      else if (act === "job-accept") { if (acceptJob(el.dataset.pid)) toast("Commission accepted!", "good"); openTownBoard(); }
      else if (act === "job-switch" && winterHold(projectById(el.dataset.pid))) { toast("The river is frozen. Doucet's row boat will have to wait for spring.", "bad"); }
      else if (act === "job-switch") { switchActive(el.dataset.pid); updateHUD(); updateObjective(); toast("Now working on that commission. Go to the Layout Bench.", "good"); openTownBoard(); }
      else if (act === "job-drop") askDropJob(el.dataset.pid);
      else if (act === "job-drop-yes") { dropJob(el.dataset.pid); updateObjective(); openTownBoard(); }
      else if (act === "job-drop-no") openTownBoard();
      else if (["log-sell", "log-mill", "log-mill-paid", "board-sell"].includes(act)) rackAction(el);
      else if (["npc", "chat", "gift", "meal", "job-accept-npc"].includes(act)) npcAction(el);
    });

    // Space bar in windows and mini-games: press the main button. Buttons marked data-space win; otherwise the only gold button.
    function modalSpace(e) {
      if (e.repeat || document.getElementById("fx-canvas")) return;       // the fastening game handles Space itself
      const a = document.activeElement;
      if (a && a.tagName === "BUTTON" && document.getElementById("modal-body").contains(a)) return;  // a focused button activates itself
      const body = document.getElementById("modal-body");
      const ok = (b) => b && !b.disabled && b.offsetParent !== null;
      let b = Array.from(body.querySelectorAll("[data-space]")).find(ok);
      if (!b) {
        const golds = Array.from(body.querySelectorAll(".btn-brass")).filter((x) => ok(x) && !x.dataset.ans && x.dataset.act !== "close");
        if (golds.length === 1) b = golds[0];
      }
      if (b) { e.preventDefault(); b.click(); } else e.preventDefault();
    }
    // Enter in windows: the same main button as Space; on a plain message (one button, e.g. OK / Got it) it clears it.
    // Windows with answers to pick (quizzes, safety tests, yes/no) are left alone so Enter can't answer for you.
    function modalEnter(e) {
      if (e.repeat || document.getElementById("fx-canvas")) return;
      const a = document.activeElement, body = document.getElementById("modal-body");
      if (a && a.tagName === "BUTTON" && body.contains(a)) return;                   // a focused button activates itself
      if (body.querySelector(".quiz-opt-btn, [data-ans], input, textarea, select")) return;
      const ok = (b) => b && !b.disabled && b.offsetParent !== null;
      let b = Array.from(body.querySelectorAll("[data-space]")).find(ok);
      if (!b) {
        const golds = Array.from(body.querySelectorAll(".btn-brass")).filter((x) => ok(x) && x.dataset.act !== "close");
        if (golds.length === 1) b = golds[0];
      }
      if (!b) {
        const all = Array.from(body.querySelectorAll("button")).filter(ok);
        if (all.length === 1) b = all[0];
      }
      if (b) { e.preventDefault(); b.click(); }
    }
    // after a mouse click, a button shouldn't keep the focus (so Space doesn't repeat the last click)
    document.getElementById("modal-body").addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("button"); if (b && e.detail > 0) setTimeout(() => b.blur(), 0); });

    window.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target && e.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (!document.getElementById("creator-modal").classList.contains("hidden")) return;
      const k = e.key;
      const modalOpen = !document.getElementById("modal-overlay").classList.contains("hidden");
      if (modalOpen) {
        if (document.getElementById("inv-grid")) {
          if (k === "ArrowLeft") { e.preventDefault(); invMove(-1, 0); }
          else if (k === "ArrowRight") { e.preventDefault(); invMove(1, 0); }
          else if (k === "ArrowUp") { e.preventDefault(); invMove(0, -1); }
          else if (k === "ArrowDown") { e.preventDefault(); invMove(0, 1); }
          else if (k === "Enter") { e.preventDefault(); invClickSlot(invCur); }
          else if (KS.is("interact", e)) { e.preventDefault(); equipOrUse(invCur); }
          else if (k === "Tab" || KS.is("backpack", e)) { e.preventDefault(); closeModal(); }
          return;
        }
        if (k === " ") { modalSpace(e); return; }
        if (k === "Enter") { modalEnter(e); return; }
        {
          const lk2 = k.toLowerCase(), body = document.getElementById("modal-body");
          const opts = Array.from(body.querySelectorAll(".quiz-opt-btn")).filter((b) => !b.disabled);
          const ai = "abcd".indexOf(lk2), ni = "1234".indexOf(lk2);
          const pick = ai >= 0 ? ai : ni;
          if (opts.length && pick >= 0 && opts[pick]) { e.preventDefault(); opts[pick].click(); return; }
          const yn = body.querySelectorAll("[data-ans]");
          if (yn.length && (lk2 === "y" || lk2 === "n")) { e.preventDefault(); const b = body.querySelector(`[data-ans="${lk2 === "y" ? 1 : 0}"]`); if (b) b.click(); return; }
        }
        if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(k)) {
          const btns = Array.from(document.querySelectorAll("#modal-body button:not([disabled])"));
          if (!btns.length) return;
          e.preventDefault();
          const cur = btns.indexOf(document.activeElement);
          const next = k === "ArrowDown" || k === "ArrowRight" ? (cur + 1) % btns.length : (cur - 1 + btns.length) % btns.length;
          btns[cur < 0 ? 0 : next].focus();
        } else if (KS.is("help", e) && !document.getElementById("fx-canvas") && !(ACM.Settings && ACM.Settings.isCapturing())) { openControls(); }
        return;
      }
      if (e.repeat) return;
      const lk = k.toLowerCase();
      const idx = SLOT_KEYS.indexOf(lk);
      const act = KS.actionFor(lk);   // rebindable keys (settings.js) win over the arrow keys' hotbar cycling
      if (idx >= 0) selectSlot(idx, true);
      else if (act === "hands") emptyHands();
      else if (act === "eat") useSelected();
      else if (act === "backpack") { e.preventDefault(); openInventoryModal("items"); }
      else if (act === "help") openControls();
      else if (act === "guide") { state.guide = state.guide === false; toast(state.guide === false ? `Goal guide off (press ${KS.keyLabel("guide")} to turn it on)` : "Goal guide on", "good"); }
      else if (act === "mute") { ACM.Audio.init(); ACM.Audio.setMuted(!ACM.Audio.isMuted()); updateHUD(); }
      else if (act) { /* movement, interact, sprint, cycle, phone: handled in world.js / guide.js */ }
      else if (k === "ArrowLeft") { e.preventDefault(); selectSlot(state.sel - 1); }
      else if (k === "ArrowRight") { e.preventDefault(); selectSlot(state.sel + 1); }
      else if (k === "Tab") { e.preventDefault(); openInventoryModal("items"); }
    });

    document.getElementById("modal-body").addEventListener("click", (e) => {
      const s = e.target.closest("#inv-grid .slot");
      if (s) invClickSlot(Number(s.dataset.i));
    });
    document.getElementById("modal-body").addEventListener("mouseover", (e) => {
      const s = e.target.closest("#inv-grid .slot");
      if (s && Number(s.dataset.i) !== invCur) { invCur = Number(s.dataset.i); drawInvGrid(); }
    });
    const hb = document.getElementById("hotbar");
    hb.addEventListener("click", (e) => { const s = e.target.closest(".slot"); if (s) { selectSlot(Number(s.dataset.i)); ACM.World.focusGameCanvas(canvas); } });
    hb.addEventListener("mouseover", (e) => { const s = e.target.closest(".slot"); if (s) { hoverKey = state.slots[Number(s.dataset.i)] || null; renderHotbar(); } });
    hb.addEventListener("mouseleave", () => { hoverKey = null; renderHotbar(); });
    canvas.addEventListener("wheel", (e) => { if (!document.getElementById("modal-overlay").classList.contains("hidden")) return; e.preventDefault(); selectSlot(state.sel + (e.deltaY > 0 ? 1 : -1)); }, { passive: false });

    const sndBtn = document.getElementById("btn-sound");
    if (sndBtn) sndBtn.onclick = () => { ACM.Audio.init(); ACM.Audio.setMuted(!ACM.Audio.isMuted()); updateHUD(); };
    const musBtn = document.getElementById("btn-music");
    if (musBtn) musBtn.onclick = () => { if (ACM.Music) ACM.Music.setOn(!ACM.Music.isOn()); updateHUD(); };

    const plantBar = document.getElementById("plant-bar");
    if (plantBar) {
      plantBar.addEventListener("click", (e) => {
        const chip = e.target.closest(".plant-chip");
        if (!chip) return;
        state.selectedSapling = chip.dataset.sid || null;
        renderPlantBar();
        ACM.World.focusGameCanvas(canvas);
      });
    }

    document.getElementById("modal-close").onclick = closeModal;
    window.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (!document.getElementById("modal-overlay").classList.contains("hidden")) closeModal();
      else if (state.tut && !(document.getElementById("creator-modal") && !document.getElementById("creator-modal").classList.contains("hidden"))) openPause();   // Esc pauses the game
    });

    // the ⏸ button in the top bar does what Esc does: pause, or close whatever window is up
    const pauseBtn = document.getElementById("btn-pause");
    if (pauseBtn) pauseBtn.onclick = () => {
      const open = !document.getElementById("modal-overlay").classList.contains("hidden");
      if (open) closeModal();
      else if (state.tut) openPause();
    };
    document.getElementById("btn-story").onclick = openTownBoard;
    document.getElementById("btn-inventory").onclick = () => openInventoryModal("items");
    document.getElementById("btn-leaderboard").onclick = openLeaderboardModal;

    const saveBtn = document.getElementById("btn-save");
    if (saveBtn) {
      saveBtn.onclick = async () => {
        const res = await ACM.CloudSync.saveToCloud(state);
        if (res.mode === "cloud") {
          toast("Progress synced to Class Leaderboard!", "good");
        } else {
          toast(`Saved locally (${res.error || res.warning || "Supabase keys not set"}).`, "bad");
        }
      };
    }

    const interactBtn = document.getElementById("btn-interact");
    const hintEl = document.getElementById("station-hint");
    interactBtn.onclick = () => {
      const st = ACM.World.getActiveStation();
      if (st) handleStationInteract.call(ACM.Game, st.id);
    };

  let frameN = 0, lastT = 0, acc = 16;
  const STEP = 1000 / 60;
  let lastDraw = 0;
  const modalOverlay = document.getElementById("modal-overlay");
  function loop(now) {
      try {
        if ((frameN = (frameN || 0) + 1) % 30 === 0) updateObjective();
        // the game logic runs at a fixed 60 steps a second, so a 120 or 144 Hz screen doesn't make everything faster
        now = now || performance.now();
        acc += Math.min(100, lastT ? now - lastT : STEP);
        lastT = now;
        let steps = 0;
        while (acc >= STEP - 0.5 && steps < 4) { ACM.World.update(state); acc -= STEP; steps++; }
        if (acc > STEP * 4) acc = 0;
        // draw only when the game moved on (so a 120 Hz screen draws 60 times a second, not 120), and only about
        // 10 times a second while a window covers the game (the world is paused under it anyway)
        const covered = modalOverlay && !modalOverlay.classList.contains("hidden");
        if ((steps > 0 || now - lastDraw > 20) && (!covered || now - lastDraw > 100)) { ACM.World.render(ctx, state); lastDraw = now; if (ACM.Fit && ACM.Fit.frame) ACM.Fit.frame(now, covered); }

        const st = ACM.World.getActiveStation();
        if (st) {
          setText(hintEl, st.prompt);
          interactBtn.disabled = false;
          const ek = `[${KL("interact")}]`;
          setText(interactBtn, st.id === "exit" ? `Leave ${ek}` : String(st.id).indexOf("forage:") === 0 || String(st.id).indexOf("treasure:") === 0 ? `Pick ${ek}` : st.measure ? `Measure ${ek}` : st.machine ? `Use ${st.shortLabel} ${ek}` : st.npc ? `Talk to ${st.shortLabel} ${ek}` : `Open ${st.shortLabel} ${ek}`);
        } else {
          setText(hintEl, selectedSaplingId()
            ? `Planting mode: click an open grass tile within reach (or face one and press ${KL("interact")}). ${KL("cycle")} or ← → changes slot.`
            : TOUCH ? "Tap the map or arrows to walk · ❚❚ pauses"
            : `${["up", "left", "down", "right"].map(KL).join("")} to move · click to travel · ${KL("interact")} interact · 1–0 hotbar · ${KL("eat")} eat · ${KL("backpack")} backpack · ${KL("help")} help`);
          interactBtn.disabled = true;
          setText(interactBtn, "Walk to a Building");
        }
      } catch (err) {
        console.error("Frame render error:", err);
      }
      requestAnimationFrame(loop);
    }

    updateHUD();
    renderPlantBar();
    requestAnimationFrame(loop);
  }

  if (document.readyState === "loading") {
    window.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }

  return {
    state,
    playTone,
    repGain,
    toast,
    updateHUD,
    getActiveProject,
    sleepWithFade,
    checkShopHazards,
    openModal,
    closeModal,
    completeActiveProject,
    handOver,
    acceptJob,
    dropJob,
    handOverButtons,
    productsFor,
    deliveryTarget,
    spendTime,
    spendWork,
    workEnergyCost,
    toolEnergy,
    fabricateEnergy,
    canWork,
    tiredSlip,
    logEvent,
    eatFood,
    harvestForage,
    enterBuilding,
    perkFx,
    addFriend,
    heldTool,
    requireHeld,
    goalTarget,
    deliveryTargets,
    mission,
    projectById,
    updateObjectiveNow: () => updateObjective(),
    /** switch which accepted commission is on the bench (progress on the others is kept) */
    switchJob(pid) {
      if (!state.accepted.includes(pid) || state.activeProjectId === pid) return false;
      switchActive(pid);
      logEvent("job_switch", { pid, from: "bench" });
      updateHUD(); updateObjective();
      if (ACM.Sheet) ACM.Sheet.refresh();
      return true;
    },
    stripTags,
    testAuto() {                       // used by the hidden teacher panel: finish whatever the next task is
      const out = [];
      const pend = (state.products || [])[0];
      if (pend) { const pj = projectById(pend.pid); handOver(pend.id); return "Handed over " + (pj ? pj.title : "a piece"); }
      let j = getActiveProject();
      if (!j) {
        const step0 = TUT.find((s) => !(state.tut.done || []).includes(s.id) && s.id !== "first_delivery");
        if (step0) { tutDone(step0.id); return "Marked tutorial step done: " + step0.id; }
        const tierOK = ACM.tierFor(state.stars);
        const open = ACM.PROJECTS.filter((p) => !p.heritage && !p.design && !p.cabin && !(p.boat && state.boat) && !winterHold(p) && p.tier <= tierOK && !state.accepted.includes(p.id) && !pendingProduct(p.id));
        if (open.length && acceptJob(open[0].id)) { j = getActiveProject(); out.push("Accepted " + j.title); }
      }
      if (j) {
        const p = state.jobProgress;
        p.lumberAssigned = p.lumberAssigned || j.lumberReq.allowedIds[0];
        p.cutIndex = (j.cuts || []).length; p.completedTools = (j.workflow || []).slice(); p.nailChecked = true; p.mistakes = 0;
        completeActiveProject();
        const pr = (state.products || [])[0]; if (pr) handOver(pr.id);
        out.push("Built and delivered " + j.title);
        return out.join(", ");
      }
      const step = TUT.find((s) => !(state.tut.done || []).includes(s.id));
      if (step) { tutDone(step.id); return "Marked tutorial step done: " + step.id; }
      return out.join(", ") || "Nothing to complete right now";
    },
    _t: { openHomeKitchen, maybeSquirrel, squirrelChance, plantCheck, openHomesteadModal, invItems, reconcileSlots, selectSlot, invClickSlot, openInventoryModal, openControls, openNpcDialog, fellTree, growForest, acceptJob, switchActive, dropJob, sleepNow, openLumberRack, openTownBoard, handleTileAction, npcAction, rackAction }
  };
})();
