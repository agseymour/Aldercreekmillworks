window.ACM = window.ACM || {};

/**
 * ACM.Achievements: twelve badges for things done around Blomidon (the safety permits have their own badges).
 * Each has a check against the save (state) and a progress readout for the Badges tab. When one is earned it
 * is stamped with the day; the next morning a neighbour texts the player about it.
 *
 * Tracked here (state.ach): earned days, texts still to send, the run of nights on Dr. Alverez's couch,
 * giant squirrel sightings, and which neighbours were talked to / buildings entered today.
 * Hooks: main.js calls night() before a new day starts and morning() after; talked(npcId) when a conversation
 * starts; entered(buildingId) on entering a building; squirrel() when the giant squirrel appears.
 */
ACM.Achievements = (function () {
  const S = () => ACM.Game && ACM.Game.state;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const hearts = (s, id) => (ACM.NPC_HELPERS ? ACM.NPC_HELPERS.heartsFor(((s.rel || {})[id] || {}).pts) : 0);
  const npcIds = () => (ACM.NPCS || []).map((n) => n.id);
  const shops = () => Object.keys(ACM.INTERIOR_DOORS || {});     // the village's public buildings
  const COUCH_NIGHTS = 10, SQUIRRELS = 10;

  function A(s) {
    if (!s.ach) s.ach = {};
    const a = s.ach;
    a.got = a.got || {}; a.toText = a.toText || [];
    a.couchRun = a.couchRun || 0; a.couchBest = a.couchBest || 0; a.squirrels = a.squirrels || 0;
    if (!a.talk || a.talk.d !== s.dayCount) a.talk = { d: s.dayCount, ids: [] };
    if (!a.enter || a.enter.d !== s.dayCount) a.enter = { d: s.dayCount, ids: [] };
    a.talkBest = a.talkBest || 0; a.enterBest = a.enterBest || 0;
    return a;
  }

  /* id, name, icon, desc (shown on the badge), req (how to earn it, if the desc doesn't say), who texts, what they say,
     [have, need] progress */
  const LIST = [
    { id: "five_star", name: "Five-Star Woodworker", icon: "⭐", desc: "Reach a 5★ shop rating.", from: "alverez",
      text: "Dr. Alverez here. Five stars! The whole village is talking about your work. I always knew you had it in you.",
      prog: (s) => [Math.min(5, Math.floor((s.stars || 0) * 100) / 100), 5], done: (s) => (s.stars || 0) >= 4.995 },
    { id: "hoarder", name: "Hoarder", icon: "🧰", desc: "Own every tool in the game.", from: "seymour",
      text: "Seymour here. I took stock this morning and realized you've bought one of everything I sell. Your shop's better equipped than mine!",
      prog: (s) => { const all = (ACM.TOOLS || []).map((t) => t.id); return [all.filter((id) => (s.ownedTools || []).includes(id)).length, all.length]; } },
    { id: "lover", name: "I'm a Lover, Not a Fighter", icon: "💞", desc: "Reach full hearts with every neighbour.", from: "gable",
      text: "Mrs. Gable here. Everyone in Blomidon counts you as a dear friend now, and I'm first in line. Come by for pie.",
      prog: (s) => [npcIds().filter((id) => hearts(s, id) >= 10).length, npcIds().length] },
    { id: "homebody", name: "Homebody", icon: "🏡", desc: "Finish every stage of your homestead.", from: "routledge",
      text: "Routledge here. Drove past your place last night and saw the lights on. A whole house, built with your own two hands. Well done.",
      prog: (s) => [Math.min(5, s.homeStage || 0), 5] },
    { id: "family", name: "Family Man", icon: "🫖", desc: "Fully restore Nell's kitchen.", from: "unknown",
      text: "…the kettle is on, dear. The kitchen smells like home again. Thank you. — N",
      prog: (s) => [Math.min(5, (s.story && s.story.stage) || 0), 5] },
    { id: "couch", name: "Couch Surfer", icon: "🛋️", desc: `Sleep ${COUCH_NIGHTS} nights in a row on Dr. Alverez's couch.`, from: "alverez",
      text: `Dr. Alverez. That's ${COUCH_NIGHTS} nights in a row on my couch. It has a permanent dent in your shape now. Maybe think about building that house?`,
      prog: (s) => { const a = A(s); return [Math.min(COUCH_NIGHTS, Math.max(a.couchRun, a.couchBest)), COUCH_NIGHTS]; } },
    { id: "squirrel", name: "Animal Spotter", icon: "🐿️", desc: `See the giant squirrel ${SQUIRRELS} times.`, from: "macleod",
      text: `Ranger MacLeod. ${SQUIRRELS} giant squirrel sightings? You've seen it more than anyone in the province. I'm putting your name in my field notes.`,
      prog: (s) => [Math.min(SQUIRRELS, A(s).squirrels), SQUIRRELS] },
    { id: "sailor", name: "Sailor Moon", icon: "⛵", desc: "Build the boat and sail to Cape Split.", from: "doucet",
      text: "Ahoy! Captain Doucet. I hear you took her all the way out to Cape Split. Every sailor remembers their first voyage. Fair winds, friend.",
      prog: (s) => [(s.boat ? 1 : 0) + ((s.voyage && s.voyage.n) ? 1 : 0), 2] },
    { id: "chatty", name: "Chatty Kathy", icon: "💬", desc: "Talk to every neighbour in one day.", from: "clara",
      text: "Clara here! Word is you stopped to chat with every single person in town yesterday. You're officially the most sociable person in Blomidon.",
      prog: (s) => { const a = A(s); return [Math.max(a.talk.ids.length, a.talkBest), npcIds().length]; } },
    { id: "shoplocal", name: "Shop Local", icon: "🛍️", desc: "Visit every building in the village in one day.", from: "mateo",
      text: "Mateo here. You walked into every shop and office in the village in one day! That's how a town stays alive. Thank you for shopping local.",
      prog: (s) => { const a = A(s); return [Math.max(a.enter.ids.length, a.enterBest), shops().length]; } },
    // planted more trees than harvested (felled), at any moment: planting one sapling before ever felling counts
    { id: "frient", name: "Frient", icon: "🌳", desc: "Friend of the Ents.", req: "Plant more trees than you've harvested.", from: "macleod",
      text: "Ranger MacLeod. I counted: you've put more trees into this valley than you've taken out. The old woods notice that sort of thing. Some say they even remember.",
      prog: (s) => { const st = s.stats || {}; return [st.planted || 0, (st.felled || 0) + 1]; } },
    // the last story: sponsor the Cape Split trail, then make the old ranger's cabin a home (trail.js)
    { id: "trailblazer", name: "Trailblazer", icon: "🥾", desc: "Reopen the Cape Split trail and make the old cabin a home.", req: "Sponsor the trail's restoration, then finish all ten cabin renovations.", from: "macleod",
      text: "MacLeod. Forty-one hikers on the Split today. Forty-one! Every one of them stopped at your plaque. And there was smoke from your cabin chimney when I went by. That's how a trail should look.",
      prog: (s) => (ACM.Trail ? ACM.Trail.progress(s) : [0, 11]), done: (s) => !!(s.trail && s.trail.st === "done") }
  ];
  const doneOf = (b, s) => (b.done ? b.done(s) : (() => { const [h, n] = b.prog(s); return h >= n; })());

  /* stamp anything newly earned (today's date) and queue its text for tomorrow morning */
  function check() {
    const s = S(); if (!s || !s.tut) return;
    const a = A(s);
    LIST.forEach((b) => {
      if (a.got[b.id] != null || !doneOf(b, s)) return;
      a.got[b.id] = s.dayCount;
      a.toText.push(b.id);
      if (ACM.Game.logEvent) ACM.Game.logEvent("achievement", { id: b.id });
      if (ACM.Game.toast) ACM.Game.toast(`🏅 Badge earned: ${b.name}! See it in the menu: press Esc (or tap ❚❚) and open 🏅 Badges.`, "good");
      if (ACM.Audio) ACM.Audio.sfx("good");
    });
  }

  /* ---------------------------------------------------------------- hooks from the game */
  function talked(id) {
    const s = S(); if (!s) return;
    const a = A(s);
    if (!a.talk.ids.includes(id)) a.talk.ids.push(id);
    a.talkBest = Math.max(a.talkBest, a.talk.ids.length);
    check();
  }
  function entered(bid) {
    const s = S(); if (!s || !shops().includes(bid)) return;
    const a = A(s);
    if (!a.enter.ids.includes(bid)) a.enter.ids.push(bid);
    a.enterBest = Math.max(a.enterBest, a.enter.ids.length);
    check();
  }
  function squirrel() { const s = S(); if (!s) return; A(s).squirrels++; check(); }
  /* the night before a new day: was it spent on the couch? (paid nights only: a voyage or passing out breaks the run) */
  function night(onCouch) {
    const s = S(); if (!s) return;
    const a = A(s);
    a.couchRun = onCouch ? a.couchRun + 1 : 0;
    a.couchBest = Math.max(a.couchBest, a.couchRun);
    check();
  }
  /* a new morning: neighbours text about badges earned before today */
  function morning() {
    const s = S(); if (!s) return;
    const a = A(s);
    const due = a.toText.filter((id) => a.got[id] != null && a.got[id] < s.dayCount);
    if (!due.length) return;
    a.toText = a.toText.filter((id) => !due.includes(id));
    due.forEach((id, i) => {
      const b = LIST.find((x) => x.id === id); if (!b) return;
      setTimeout(() => {
        if (ACM.Guide && ACM.Guide.sendText) ACM.Guide.sendText({ from: b.from, text: `${b.text} (🏅 Badge: ${b.name}. Press Esc or tap ❚❚, then open 🏅 Badges to see it.)` }, "ach_" + id);
      }, 3200 + i * 1500);
    });
  }

  /* ---------------------------------------------------------------- the Badges tab */
  const COLS = [0, 3, 6, 9, 12, 15, 2, 5, 8, 11, 14, 1];
  function caseHtml() {
    const s = S(); if (!s) return "";
    const a = A(s);
    const n = LIST.filter((b) => a.got[b.id] != null).length;
    const cells = LIST.map((b, i) => {
      const got = a.got[b.id] != null, [have, need] = b.prog(s);
      const pct = Math.round(100 * Math.min(1, have / Math.max(1, need)));
      return `<div class="ach-cell ${got ? "earned" : "locked"}" title="${esc(b.desc + (b.req ? " " + b.req : ""))}">
          <span class="badge-medal ${got ? "earned" : "locked"}" style="width:56px;height:70px"><canvas data-ach-badge="${COLS[i]}" data-earned="${got ? 1 : 0}"></canvas><span class="badge-ico" style="font-size:22px">${got ? b.icon : "?"}</span></span>
          <span class="badge-name">${esc(b.name)}</span>
          <span class="ach-desc">${esc(b.desc)}</span>${b.req ? `<span class="ach-desc ach-req">${esc(b.req)}</span>` : ""}
          ${got ? `<span class="ach-when">Earned day ${a.got[b.id]}</span>` : `<span class="pm-bar ach-bar"><b style="width:${pct}%"></b></span><span class="ach-when">${b.id === "frient" ? `${have} planted · ${need - 1} harvested` : `${have} / ${need}${b.id === "chatty" || b.id === "shoplocal" ? " (best day)" : ""}`}</span>`}
        </div>`;
    }).join("");
    return `<h3 class="ach-h">🏅 Achievements</h3>
      <p><strong>${n} of ${LIST.length} achievements</strong></p>
      <div class="ach-grid">${cells}</div>`;
  }
  function bindCase() {
    document.querySelectorAll("canvas[data-ach-badge]").forEach((cv) => {
      if (ACM.Safety && ACM.Safety.paintBadge) ACM.Safety.paintBadge(cv, Number(cv.dataset.achBadge), cv.dataset.earned === "1");
    });
  }

  setInterval(() => { try { check(); } catch (e) { console.error(e); } }, 2000);

  return { LIST, check, talked, entered, squirrel, night, morning, caseHtml, bindCase, summary: () => { const s = S(); return s ? Object.assign({}, A(s).got) : {}; } };
})();
