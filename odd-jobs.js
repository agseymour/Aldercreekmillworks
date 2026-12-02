window.ACM = window.ACM || {};

/**
 * ACM.OddJobs: small paid tasks that keep money coming in between commissions.
 * Each game day three neighbours post an odd job on the Town Commission Board, picked from the jobs whose tools
 * the player already owns (different neighbours each day, higher-tier tools preferred). You do the job by
 * talking to the neighbour who asked: it costs a little time and energy, pays $12-60, adds friendship and
 * comes with a quick how-to tip. Unfinished odd jobs go to someone else at the end of the day.
 * state.odd = { day, offers: [templateId], done: [templateId] }
 */
ACM.OddJobs = (function () {
  const G = () => ACM.Game, S = () => ACM.Game.state;
  const WHERE = { seymour: "at Seymour's Hardware", routledge: "at the sawmill", clara: "at the Harbor Café", mateo: "at the market", macleod: "at the Parks Office", alverez: "at the schoolhouse", doucet: "at the Town Hall", gable: "in her orchard" };
  // tools: all needed. min: minutes. e: energy. pay: dollars. tip: what doing it well looks like.
  const JOBS = [
    { id: "shims", npc: "mateo", title: "Cut a set of door shims", tools: ["crosscut_saw"], min: 30, e: 2, pay: 14, tip: "Shims are tapered wedges. Cut them from straight-grained softwood so they compress evenly instead of splitting." },
    { id: "chair", npc: "clara", title: "Fix a wobbly café chair", tools: ["hammer"], min: 30, e: 2, pay: 16, tip: "A wobble usually means one leg is long or a joint is loose. Re-seat the joint first; only trim a leg as a last resort." },
    { id: "kindling", npc: "clara", title: "Split kindling for the café stove", tools: ["felling_axe"], min: 40, e: 3, pay: 12, tip: "Split along the grain from the end of the round, with a wide stance and the axe swinging away from your legs." },
    { id: "window", npc: "gable", title: "Measure a window for a new screen", tools: ["tape_measure"], min: 20, e: 1, pay: 14, tip: "Measure width at the top, middle and bottom and use the smallest. Windows are rarely perfectly square." },
    { id: "gate", npc: "gable", title: "Square up a sagging garden gate", tools: ["framing_square", "hammer"], min: 40, e: 2, pay: 20, tip: "A diagonal brace running from the bottom hinge up to the latch side holds a gate square for years." },
    { id: "sign", npc: "macleod", title: "Cut a trail-marker blank", tools: ["crosscut_saw", "framing_square"], min: 35, e: 2, pay: 18, tip: "Mark the cut line all the way around the board with a square so your saw cut stays square on every face." },
    { id: "shelf", npc: "gable", title: "Hang a pantry shelf", tools: ["cordless_drill", "screwdriver"], min: 45, e: 3, pay: 28, tip: "Find the studs and screw into them. Drywall anchors alone won't hold a shelf full of jars." },
    { id: "hinge", npc: "seymour", title: "Re-hang a sticking shop door", tools: ["screwdriver"], min: 30, e: 2, pay: 22, tip: "Tighten the top hinge screws first. A longer screw that reaches the stud behind the jamb often cures a sagging door." },
    { id: "cutout", npc: "macleod", title: "Cut a moose silhouette for the trailhead", tools: ["jigsaw"], min: 45, e: 3, pay: 30, tip: "Drill a starter hole for inside cuts, let the blade do the work, and keep the shoe flat on the board." },
    { id: "frame", npc: "alverez", title: "Mitre a frame for the class photo", tools: ["mitre_saw"], min: 40, e: 3, pay: 36, tip: "Four 45° cuts make 180° of error if each is off. Test-cut on scrap and check the corner with a square." },
    { id: "dowel", npc: "mateo", title: "Cut dowels for market-stall pegs", tools: ["back_saw"], min: 35, e: 2, pay: 26, tip: "A back saw's stiff spine keeps fine cuts straight. Clamp the dowel and start the cut with a few light back strokes." },
    { id: "feeder", npc: "gable", title: "Drill a bird feeder perch", tools: ["drill_press"], min: 35, e: 2, pay: 32, tip: "Clamp small parts on the drill press table. If the bit grabs, an unclamped piece spins with it." },
    { id: "puzzle", npc: "alverez", title: "Cut a puzzle map for the classroom", tools: ["scroll_saw"], min: 50, e: 3, pay: 34, tip: "Feed slowly and turn the wood, not the blade. Tight curves need a fine blade with more teeth." },
    { id: "tabletop", npc: "clara", title: "Sand a café tabletop smooth", tools: ["belt_sander"], min: 45, e: 3, pay: 32, tip: "Work up through the grits (80, 120, 180) and keep the sander moving with the grain to avoid dips." },
    { id: "dock", npc: "doucet", title: "Replace a rotten dock board", tools: ["circular_saw"], min: 50, e: 4, pay: 42, tip: "Support both sides of the cut so the board doesn't pinch the blade, and let the saw reach full speed first." },
    { id: "fence", npc: "routledge", title: "Cut out a broken fence post", tools: ["recip_saw"], min: 40, e: 3, pay: 38, tip: "Keep the reciprocating saw's shoe pressed against the work; it stops the blade bucking and kicking." },
    { id: "trim", npc: "seymour", title: "Re-nail loose trim in the shop", tools: ["brad_nailer"], min: 35, e: 2, pay: 34, tip: "Angle brads slightly toward each other so the trim locks on, and keep your free hand well away from the nose." },
    { id: "edge", npc: "clara", title: "Round over the café counter edge", tools: ["hand_router"], min: 45, e: 3, pay: 48, tip: "Rout counter-clockwise around an outside edge, so the bit pulls the router into the work instead of away from it." },
    { id: "flatten", npc: "routledge", title: "Flatten boards for a sawmill sign", tools: ["jointer", "planer"], min: 60, e: 4, pay: 56, tip: "Joint one face flat first, then send that face down through the planer. The planer only copies what's beneath it." },
    { id: "blowdown", npc: "macleod", title: "Clear a blowdown off the Split trail", tools: ["felling_axe"], min: 50, e: 4, pay: 24, tip: "A fallen tree under tension can spring when cut. Look at which way it's bent, and cut from the side the wood is pushing toward last." },
    { id: "step", npc: "macleod", title: "Replace a rotten trail step", tools: ["circular_saw", "cordless_drill"], min: 45, e: 3, pay: 40, tip: "Pre-drill near the ends of a board so the screws don't split it, and set the step with a slight slope so rain runs off." },
    { id: "railcut", npc: "macleod", title: "Cut out a broken bridge rail", tools: ["recip_saw"], min: 40, e: 3, pay: 38, tip: "Cut the old fasteners with a metal-cutting blade first, then the wood. A wood blade dulls in seconds on a nail." },
    { id: "notice", npc: "doucet", title: "Hang the council notice board", tools: ["cordless_drill", "screwdriver"], min: 35, e: 2, pay: 26, tip: "On a plaster or stone wall, drill with the right masonry bit and use proper anchors. A level line keeps the notices from looking lopsided." },
    { id: "gavel", npc: "doucet", title: "Sand the council's old gavel block", tools: ["belt_sander"], min: 30, e: 2, pay: 24, tip: "Hold small parts firmly against the table and keep fingers well back from the belt. Small pieces can be grabbed and thrown." },
    { id: "rip", npc: "doucet", title: "Rip new oarlock blocks", tools: ["table_saw", "push_blocks"], min: 45, e: 3, pay: 52, tip: "Use a push stick for anything narrow and stand to the side of the blade, out of the kickback line." }
  ];
  const byId = (id) => JOBS.find((j) => j.id === id);
  const owns = (t) => (S().ownedTools || []).includes(t);
  const toolTier = (j) => Math.max(1, ...j.tools.map((t) => ((ACM.TOOLS || []).find((x) => x.id === t) || {}).tier || 1));
  const hash = (n) => { n = Math.imul(n ^ (n >>> 15), 2246822507); n = Math.imul(n ^ (n >>> 13), 3266489909); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };

  /* today's offers: regenerated each game day; anything left undone goes to someone else */
  function today() {
    const s = S();
    if (!s.odd || s.odd.day !== s.dayCount) {
      const old = s.odd;
      const missed = old && old.day === s.dayCount - 1 ? old.offers.filter((id) => !(old.done || []).includes(id)) : [];
      const seed = s.dayCount * 7919 + String(s.shopName || "").length * 131;
      const can = JOBS.filter((j) => j.tools.every(owns)).map((j, i) => ({ j, r: hash(seed + i * 97) - toolTier(j) * 0.15 }));
      can.sort((a, b) => a.r - b.r);                                  // higher-tier tools float to the top, with some luck
      const picked = [], who = new Set();
      for (const { j } of can) { if (picked.length >= 3) break; if (who.has(j.npc)) continue; picked.push(j.id); who.add(j.npc); }
      s.odd = { day: s.dayCount, offers: picked, done: [] };
      if (missed.length && G().logEvent) G().logEvent("odd_missed", { n: missed.length });
    }
    return s.odd;
  }
  const open = () => today().offers.filter((id) => !today().done.includes(id)).map(byId).filter(Boolean);
  const npcName = (id) => ((ACM.NPCS || []).find((n) => n.id === id) || { name: id }).name;
  const toolNames = (j) => j.tools.map((t) => ((ACM.TOOLS || []).find((x) => x.id === t) || { name: t }).name).join(" + ");

  /** the odd-jobs section of the Town Commission Board */
  function boardHtml() {
    const o = today(), list = o.offers.map(byId).filter(Boolean);
    const rows = list.map((j) => {
      const done = o.done.includes(j.id);
      return `<div class="item-card ${done ? "owned" : ""}"><div class="item-title">${j.title} <span class="tag">$${j.pay}</span></div>
        <p class="item-meta">For <strong>${npcName(j.npc)}</strong> (find them ${WHERE[j.npc] || "around the village"}) · ${toolNames(j)} · about ${j.min} min, ${j.e}⚡</p>
        ${done ? `<span class="tag" style="background:#bbf7d0;">Done, thanks!</span>` : `<p class="item-meta">Talk to ${npcName(j.npc)} to do it.</p>`}</div>`;
    }).join("");
    return `<h3 style="margin-top:14px;">Odd jobs today</h3>
      <p class="item-meta">Quick paid tasks for the neighbours, using tools you already own. New ones are posted every morning; any you don't get to go to someone else at the end of the day. Repeat commissions pay less for a few days, so odd jobs are a good way to keep cash coming in while you save for your next tool.</p>
      ${rows ? `<div class="card-grid">${rows}</div>` : `<p class="item-meta">No odd jobs today that suit your tools. Check back tomorrow.</p>`}`;
  }
  /** the button(s) in a neighbour's chat window */
  function npcButtons(npcId) {
    return open().filter((j) => j.npc === npcId).map((j) => `<button class="btn-brass btn-sm" data-act="odd-do" data-id="${j.id}">Help with: ${j.title} (+$${j.pay}, ${j.min} min, ${j.e}⚡)</button>`).join("");
  }
  function doJob(id) {
    const g = G(), s = S(), j = byId(id);
    if (!j || !open().some((x) => x.id === id)) return;
    const missing = j.tools.filter((t) => !owns(t));
    if (missing.length) { g.toast("You'll need your " + missing.map((t) => ((ACM.TOOLS || []).find((x) => x.id === t) || { name: t }).name).join(" and ") + " for that.", "bad"); return; }
    for (const t of j.tools) if (ACM.Safety && ACM.Safety.missingFor && ACM.Safety.missingFor(g, t).length) { if (!ACM.Safety.gate(g, t)) return; }
    if (!g.canWork(j.e, j.title.toLowerCase())) return;
    g.spendWork(j.min, j.e, "odd job");
    s.cash += j.pay;
    today().done.push(id);
    g.addFriend(j.npc, 15);
    g.logEvent("odd_job", { id, npc: j.npc, pay: j.pay });
    if (ACM.Audio) ACM.Audio.sfx("coin");
    g.updateHUD();
    g.openModal(`Odd job done: ${j.title}`, `<p><strong>${npcName(j.npc)}</strong>: "That's perfect, thank you!" <strong>+$${j.pay}</strong></p>
      <div class="tut-box" style="margin:8px 0;"><strong>Shop tip:</strong> ${j.tip}</div>
      <div class="dialog-actions"><button class="btn-brass" data-act="npc" data-npc="${j.npc}" data-view="" data-space>Back to ${npcName(j.npc)}</button><button class="btn-wood btn-sm" data-act="close">Done</button></div>`);
  }
  return { JOBS, today, open, boardHtml, npcButtons, doJob };
})();
