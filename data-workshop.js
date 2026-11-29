window.ACM = window.ACM || {};

/**
 * The workshop starts as a small shop (the "core"). Machines only fit once the right addition is built:
 *   mitre saw, dust collector, drill press, scroll saw, belt sander: core | table saw, jointer, router table: West Bay
 *   planer, band saw, lathe: East Bay
 * Additions are bought at the Blueprint Desk. state.workshop = { west: bool, east: bool }.
 * A bought addition takes ACM.WORKSHOP_BUILD_DAYS days to build: state.workshopBuild = { west: dayItIsReady }.
 * While it is being built the lot shows a construction site (see getWorkshop in art-world.js) and nothing fits there yet.
 */
ACM.WORKSHOP_BUILD_DAYS = 2;
ACM.WORKSHOP_ADDITIONS = [
  { id: "west", name: "West Machine Bay", cost: 200, stars: 1.35, fits: ["table_saw", "jointer", "router_table"],
    blurb: "Pours a concrete slab, runs 240 V power and adds a heavy-machine bay with room for the table saw, jointer and router table." },
  { id: "east", name: "East Machine Bay", cost: 250, stars: 2.0, needs: "west", fits: ["planer", "band_saw", "wood_lathe"],
    blurb: "A second bay with a dust drop and wide infeed space, for the thickness planer, the band saw and the lathe." }
];
ACM.Workshop = (function () {
  const adds = () => ACM.WORKSHOP_ADDITIONS;
  const readyDay = (state, id) => (state && state.workshopBuild && state.workshopBuild[id]) || 0;
  const building = (state, id) => !!readyDay(state, id) && !(state.workshop && state.workshop[id]);
  /* build stage for the art: 1 on the first day of work (slab and forms), 2 on the last day (walls framed) */
  const stage = (state, id) => {
    if (!building(state, id)) return 0;
    const left = readyDay(state, id) - (state.dayCount || 1);
    return left >= ACM.WORKSHOP_BUILD_DAYS ? 1 : 2;
  };
  const zones = (state) => ({
    west: !!(state && state.workshop && state.workshop.west), east: !!(state && state.workshop && state.workshop.east),
    westBuild: stage(state, "west"), eastBuild: stage(state, "east")
  });
  const key = (state) => { const z = zones(state); return (z.west ? "W" : "-") + (z.east ? "E" : "-") + z.westBuild + z.eastBuild; };
  const addFor = (toolId) => adds().find((a) => a.fits.includes(toolId)) || null;
  /** { ok, add } : may this tool be fitted in the workshop right now? */
  function fits(state, toolId) {
    const a = addFor(toolId);
    if (!a) return { ok: true, add: null };
    return { ok: !!(state.workshop && state.workshop[a.id]), add: a };
  }
  /** older saves: anyone who already owns a bay machine gets that bay built */
  function migrate(state) {
    if (!state.workshop || typeof state.workshop !== "object") state.workshop = { west: false, east: false };
    if (!state.workshopBuild || typeof state.workshopBuild !== "object") state.workshopBuild = {};
    (state.ownedTools || []).forEach((t) => { const a = addFor(t); if (a) state.workshop[a.id] = true; });
    finishDue(state);
  }
  /** finish any addition whose build days are up; returns the ones that just finished */
  function finishDue(state) {
    const done = [];
    adds().forEach((a) => {
      const r = readyDay(state, a.id);
      if (!r) return;
      if (!state.workshop[a.id] && (state.dayCount || 1) >= r) { state.workshop[a.id] = true; done.push(a); }
      if (state.workshop[a.id]) delete state.workshopBuild[a.id];
    });
    return done;
  }
  /** called each new morning: the crew finishes any bay that is due */
  function newDay(game) {
    const done = finishDue(game.state);
    if (!done.length) return;
    if (game.refreshWorld) game.refreshWorld();
    done.forEach((a, i) => setTimeout(() => {
      if (ACM.Audio) ACM.Audio.sfx("good");
      game.toast(`The ${a.name} is finished! Room now for: ${a.fits.map((t) => (ACM.TOOLS.find((x) => x.id === t) || { name: t }).name).join(", ")}.`, "good");
    }, 1800 + i * 1200));
  }
  function canBuild(game, a) {
    const S = game.state, why = [];
    if (S.workshop[a.id]) return { ok: false, why: ["Built"] };
    if (building(S, a.id)) return { ok: false, why: [`Under construction, ready on Day ${readyDay(S, a.id)}`] };
    if (S.stars < a.stars) why.push(`Rating ★ ${a.stars.toFixed(2)}`);
    if (a.needs && !S.workshop[a.needs]) why.push(`Build the ${adds().find((x) => x.id === a.needs).name} first`);
    if (S.cash < a.cost) why.push(`$${a.cost} needed`);
    return { ok: why.length === 0, why };
  }
  function buy(game, id) {
    const a = adds().find((x) => x.id === id);
    const c = canBuild(game, a);
    if (!c.ok) { game.toast("Can't build yet: " + c.why.join(", "), "bad"); return false; }
    game.state.cash -= a.cost;
    if (!game.state.workshopBuild) game.state.workshopBuild = {};
    const ready = (game.state.dayCount || 1) + ACM.WORKSHOP_BUILD_DAYS;
    game.state.workshopBuild[a.id] = ready;
    game.logEvent("workshop", { add: a.id, cost: a.cost, ready });
    game.updateHUD();
    if (game.refreshWorld) game.refreshWorld();
    if (ACM.Audio) ACM.Audio.sfx("good");
    game.toast(`The crew has started on the ${a.name}. It takes ${ACM.WORKSHOP_BUILD_DAYS} days: ready on the morning of Day ${ready}.`, "good");
    return true;
  }
  function openPlans(game) {
    const S = game.state;
    const nm = (t) => (ACM.TOOLS.find((x) => x.id === t) || { name: t }).name;
    const list = adds();
    const card = (a) => {
      const built = S.workshop[a.id], c = canBuild(game, a), wip = building(S, a.id);
      return `<div class="item-card ${built ? "owned" : ""}"><div class="item-title">${a.name} · $${a.cost}</div>
        <p class="item-meta">${a.blurb}</p><p class="item-meta"><strong>Fits:</strong> ${a.fits.map(nm).join(", ")}</p>
        <div class="dialog-actions">${built ? '<span class="tag" style="background:#bbf7d0;">Built</span>' : wip ? `<span class="tag" style="background:#fde68a;">🚧 Under construction</span><span class="item-meta">Ready on the morning of Day ${readyDay(S, a.id)}</span>` : `<button class="btn-brass btn-sm" data-wsb="${a.id}" ${c.ok ? "" : "disabled"}>Build ($${a.cost})</button><span class="item-meta">${c.ok ? "" : c.why.join(" · ")}</span>`}</div></div>`;
    };
    const done = list.filter((a) => S.workshop[a.id]);
    const todo = list.filter((a) => !S.workshop[a.id]);
    const later = todo.slice(1);
    const html = `<p class="item-meta">Your workshop is a small shop. The mitre saw and dust collector fit as they are; bigger machines need a bay built first.</p>` + ACM.Reveal.tabs([
      { key: "next", label: todo.length ? "Next addition" : "All built", html: todo.length ? `<div class="card-grid">${card(todo[0])}</div>` : `<p class="item-meta">Every bay is built. Nice shop!</p>` },
      { key: "built", label: "Built", count: done.length || null, html: done.length ? `<div class="card-grid">${done.map(card).join("")}</div>` : "" },
      { key: "later", label: "Later", count: later.length || null, html: later.length ? `<div class="card-grid">${later.map((a) => ACM.Reveal.locked(a.name, "Build the earlier additions first.")).join("")}</div>` : "" }
    ]) ;
    game.openModal("Workshop Plans", html + `<div class="dialog-actions"><button class="btn-wood btn-sm" data-act="close">Close</button></div>`);
    document.querySelectorAll("#modal-body [data-wsb]").forEach((b) => (b.onclick = () => { if (buy(game, b.dataset.wsb)) openPlans(game); }));
  }
  return { zones, key, fits, addFor, migrate, canBuild, buy, openPlans, newDay, building: (state, id) => building(state, id), readyDay };
})();
