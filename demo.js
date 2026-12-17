window.ACM = window.ACM || {};

/**
 * Demo mode for people trying the game before buying it: open index.html?demo (or demo.html).
 * No class code, no PIN, nothing sent to the save server and nothing saved: every visit starts fresh.
 * Skips Seymour's skills check and adds a "Demo tour" panel that jumps to the main features.
 * Without ?demo this file does nothing.
 */
ACM.Demo = (function () {
  const on = /[?&]demo\b/.test(location.search);
  if (!on) return { on: false };

  // ---- no server, no saves ----
  const C = ACM.CloudSync;
  if (C) {
    const ok = async () => ({ ok: true, mode: "demo" });
    C.saveToCloud = ok;
    C.saveLocal = () => ({ ok: true, mode: "demo" });
    C.loadFromCloud = async () => ({ state: null });
    C.classExists = async () => true;
    C.classInfo = async () => ({ now: null, off: [] });
    C.teacherCheck = async () => ({ ok: false, error: "Teacher tools are not part of the demo." });
    C.fetchLeaderboard = async () => {
      const me = ACM.Game && ACM.Game.state;
      const rows = [
        { shopName: "Bluenose Joinery", stars: 3.4, cash: 1840, legacyTitle: "Journeyman Joiner" },
        { shopName: "Minas Basin Woodworks", stars: 2.8, cash: 1210, legacyTitle: "Bench Hand" },
        { shopName: "Gaspereau Turnings", stars: 2.1, cash: 760, legacyTitle: "Apprentice Woodworker" }
      ];
      if (me) rows.push({ shopName: me.shopName, stars: me.stars, cash: me.cash, legacyTitle: me.legacyTitle });
      return rows.sort((a, b) => b.stars - a.stars);
    };
  }
  if (ACM.LoginMemory) ACM.LoginMemory = Object.assign({}, ACM.LoginMemory, { remember() {}, forgetPin() {}, list: () => [], find: () => null });
  if (ACM.Assessment) { ACM.Assessment.preDue = () => false; ACM.Assessment.postDue = () => false; }

  const G = () => ACM.Game, S = () => ACM.Game.state;

  // ---- the start screen: one button ----
  function setupStart() {
    const $ = (id) => document.getElementById(id);
    document.title = "Blomidon Millworks (Demo)";
    $("input-class-code").value = "DEMO";
    $("input-shop-name").value = "Demo Workshop";
    $("input-pin").value = "0000";
    ["input-class-code", "input-pin"].forEach((id) => { const row = $(id).closest(".form-row"); if (row) row.style.display = "none"; });
    $("input-shop-name").closest(".form-row").querySelector("label").textContent = "Name your workshop";
    const rec = $("recent-logins"); if (rec) rec.classList.add("hidden");
    const teacher = document.querySelector('#creator-modal a[href="teacher.html"]');
    if (teacher) teacher.closest("p").innerHTML = "<strong>Demo version.</strong> No sign-in needed. Progress is not saved: reload the page to start over.";
    const sub = document.querySelector("#creator-modal .subtitle");
    if (sub) sub.textContent += " (Demo)";
    const btn = $("btn-start-new");
    btn.textContent = "Play the demo";
    // the normal sign-in clears the PIN field; put it back so the button works every time
    btn.addEventListener("click", () => setTimeout(() => { if (!$("input-shop-name").value.trim()) $("input-shop-name").value = "Demo Workshop"; $("input-pin").value = "0000"; }, 0), true);
    // once the game is showing, add the tour button
    const modal = $("creator-modal");
    new MutationObserver(() => { if (modal.classList.contains("hidden")) addTourButton(); }).observe(modal, { attributes: true, attributeFilter: ["class"] });
  }

  // ---- the tour panel ----
  function go(tx, ty) { if (ACM.World.leaveAll) ACM.World.leaveAll(); ACM.World.debug.teleportTile(tx, ty); }
  function goBuilding(kind) {
    const b = ACM.Map.buildings.find((x) => x.kind === kind && x.doorX != null);
    if (b) go(b.doorX, b.y + b.h + 1);
  }

  const TOUR = [
    ["Walk around the village", [
      ["Your workshop", "Where you build every commission", () => go(15, 16)],
      ["Hardware shop", "Meet Seymour and buy tools", () => goBuilding("hardware")],
      ["Sawmill", "Buy lumber or mill your own logs", () => goBuilding("sawmill")],
      ["Cafe", "Eat to get your energy back", () => goBuilding("cafe")],
      ["Town hall", "Village stories and permits", () => goBuilding("council")]
    ]],
    ["Try a skill", [
      ["Safety permit test", "Pass a test before using each power tool", () => ACM.Safety.openBoard(G())],
      ["Drafting table", "Read and draw shop drawings", () => ACM.Drafting.open(G())],
      ["Sharpen a saw", "File each tooth at the same angle", () => ACM.Edge.open(G(), "crosscut_saw")],
      ["Commission board", "Pick a job from a village customer", () => G()._t.openTownBoard()],
      ["Class leaderboard", "See how workshops compare (sample data)", () => document.getElementById("btn-leaderboard").click()]
    ]],
    ["Skip ahead", [
      ["Finish the next task", "Builds and delivers the next job for you", () => { const r = G().testAuto(); G().toast(r, "good"); }],
      ["Add $500", "Buy lumber and tools", () => { S().cash += 500; G().toast("+$500", "good"); }],
      ["Own every tool", "Every tool, sharp", () => { ACM.TOOLS.forEach((t) => { if (!S().ownedTools.includes(t.id)) S().ownedTools.push(t.id); S().toolDurability[t.id] = t.maxDurability; }); S().certifiedTier = Math.max(S().certifiedTier, 5); G().toast("All tools unlocked", "good"); }],
      ["Watch the Cape Split scene", "A story scene from later in the game", () => { if (ACM.CapeSplit) ACM.CapeSplit.play({ onEnd: (ov) => { ov.style.transition = "opacity 1.2s"; ov.style.opacity = "0"; setTimeout(() => ov.remove(), 1300); } }); }]
    ]]
  ];

  function openTour() {
    const g = G();
    const html = `<p class="item-meta">This is the demo. Walk with the arrow keys or WASD, or pick something to try. Nothing is saved.</p>` +
      TOUR.map(([head, items], gi) => `<h3 style="margin:10px 0 4px">${head}</h3><div class="demo-grid">${items.map(([name, what], i) =>
        `<button class="btn-wood demo-pick" data-demo="${gi}.${i}"><strong>${name}</strong><span>${what}</span></button>`).join("")}</div>`).join("") +
      `<div class="dialog-actions"><button class="btn-brass" data-act="close" data-space>Keep playing</button></div>`;
    g.openModal("Demo tour", html);
    document.querySelectorAll("[data-demo]").forEach((b) => (b.onclick = () => {
      const [gi, i] = b.dataset.demo.split(".").map(Number);
      g.closeModal();
      try { TOUR[gi][1][i][2](); } catch (e) { console.warn("[Demo]", e); g.toast("That part isn't ready yet.", "bad"); }
      g.updateHUD();
    }));
  }

  let added = false;
  function addTourButton() {
    if (added) return;
    added = true;
    const css = document.createElement("style");
    css.textContent = `
      #demo-box { position: absolute; z-index: 50; display: flex; flex-direction: column; align-items: flex-start; gap: 4px; }
      #demo-tour-btn { font-size: 15px; padding: 7px 14px; }
      #demo-ribbon { background: rgba(59,36,22,.85); color: #f5e6c8; font: bold 12px sans-serif; padding: 3px 8px; border-radius: 5px; pointer-events: none; }
      .demo-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 6px; }
      .demo-pick { display: flex; flex-direction: column; align-items: flex-start; text-align: left; padding: 8px 10px; }
      .demo-pick span { font-size: 12px; font-weight: normal; opacity: .85; margin-top: 2px; }`;
    document.head.appendChild(css);
    const b = document.createElement("button");
    b.id = "demo-tour-btn"; b.className = "btn-brass"; b.textContent = "Demo tour";
    b.onclick = () => { b.blur(); openTour(); };
    const r = document.createElement("div");
    r.id = "demo-ribbon"; r.textContent = "Demo: progress is not saved";
    const box = document.createElement("div");
    box.id = "demo-box"; box.append(b, r);
    // sit on the map, under the clock (the canvas's parent scales with the window)
    const cv = document.getElementById("game-canvas"), host = cv.parentElement;
    if (getComputedStyle(host).position === "static") host.style.position = "relative";
    box.style.left = (cv.offsetLeft + 12) + "px"; box.style.top = (cv.offsetTop + 70) + "px";
    host.appendChild(box);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setupStart);
  else setupStart();

  return { on: true, openTour };
})();
