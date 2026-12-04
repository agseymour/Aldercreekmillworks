window.ACM = window.ACM || {};

/**
 * Keeps the player on track without nagging:
 *  - the current mission on the pause screen (Esc) and in the bar under the map
 *  - a morning bulletin once per game day
 *  - a smartphone with one feature: texts from neighbours about the current mission (at most 2 a day)
 *  - a full-screen button
 */
ACM.Guide = (function () {
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const G = () => ACM.Game, S = () => ACM.Game && ACM.Game.state;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const modalOpen = () => !document.getElementById("modal-overlay").classList.contains("hidden");
  const npc = (id) => (ACM.NPCS || []).find((n) => n.id === id);
  const nm = (id) => (npc(id) ? npc(id).name : id);           // full name: "Dr. Alverez", not "Dr."
  const hhmm = (m) => { m = Math.round(m); const h = Math.floor(m / 60) % 24, mm = m % 60; return ((h + 11) % 12 + 1) + ":" + String(mm).padStart(2, "0") + (h < 12 ? " AM" : " PM"); };

  // ---------------------------------------------------------------- mission card
  // The on-map mission card was removed (the goal already shows in the bar under the map and on the
  // pause screen). refresh() stays so existing callers keep working; it clears any old card.
  function refresh() {
    const el = document.getElementById("mission-card");
    if (el) el.remove();
  }

  // ---------------------------------------------------------------- morning bulletin
  function bulletin() {
    const s = S(), ms = G().mission();
    s.bulletinDay = s.dayCount;
    let el = document.getElementById("bulletin");
    if (el) el.remove();
    el = document.createElement("div");
    el.id = "bulletin";
    const wx = { Sunny: "Clear skies today.", Cloudy: "Grey and cloudy.", Rain: "Rain today. Dress for mud.", Snow: "Snow is falling.", Breezy: "Breezy out: hold on to your hat." }[s.weather] || "";
    el.innerHTML = `<div class="bl-head">📰 Blomidon Bulletin <span>${esc(s.season)}, Day ${s.dayCount}</span></div>
      <div class="bl-body">${wx} <strong>Today:</strong> ${ms ? ms.html : "Look around the village."}${ACM.Daily ? ACM.Daily.choresLine() : ""}</div>
      <button class="btn-brass btn-sm" id="bl-ok">Got it</button>`;
    document.getElementById("viewport-wrap").appendChild(el);
    const close = () => { el.classList.add("out"); setTimeout(() => el.remove(), 400); };
    el.querySelector("#bl-ok").onclick = close;
    // Enter clears the bulletin (and doesn't also interact with whatever the player is facing)
    const onKey = (e) => {
      if (e.key !== "Enter" || e.repeat) return;
      if (!document.body.contains(el) || el.classList.contains("out")) { window.removeEventListener("keydown", onKey, true); return; }
      const ov = document.getElementById("modal-overlay");
      if (ov && !ov.classList.contains("hidden")) return;                        // a window on top gets Enter first
      const tag = (e.target && e.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      e.preventDefault(); e.stopImmediatePropagation();
      window.removeEventListener("keydown", onKey, true);
      close();
    };
    window.addEventListener("keydown", onKey, true);
    setTimeout(close, 16000);
    if (ACM.Audio) ACM.Audio.sfx("good");
  }

  // ---------------------------------------------------------------- phone
  function phone() {
    const s = S();
    if (!s.phone) s.phone = { msgs: [], day: -1, n: 0, slots: [], last: {}, mute: false };
    return s.phone;
  }
  function unread() { return phone().msgs.filter((m) => !m.read).length; }
  function badge() {
    const b = document.getElementById("phone-badge"); if (!b) return;
    const n = S() ? unread() : 0;
    b.textContent = n; b.classList.toggle("hidden", n === 0);
    const btn = document.getElementById("btn-phone"); if (btn) btn.classList.toggle("ring", n > 0);
  }

  /** what would a neighbour text about right now? */
  function compose(ms) {
    const s = S(); if (!ms) return null;
    const j = ms.job;
    switch (ms.key) {
      case "tut:meet_seymour": return { from: "seymour", text: "Hi, Seymour at the hardware shop. I hear you're setting up a woodshop! Come by and say hello. I'm open 7:30 to 5." };
      case "tut:first_delivery": return { from: "mateo", text: "Mateo here. Heard you have your first commission. Stop by the Blueprint Desk first, then the Layout Bench. Take your time measuring!" };
      case "tut:fell": return { from: "routledge", text: "Routledge at the sawmill. There are good trees by the woodlot just waiting. Equip your axe and keep chopping, they take a few swings each." };
      case "tut:rack": return { from: "seymour", text: "Got a log yet? Mill it into boards at the rack by your workshop, or sell it for some pocket money." };
      case "tut:plant": return { from: "routledge", text: "For every tree you fell, plant one! I have saplings at the nursery if you're short." };
      case "tut:forage": return { from: "clara", text: "Clara here. The berries are ripe in the woods this week. Free snack, if you're quick!" };
      case "tut:meet_clara": return { from: "clara", text: "Hi! Clara from the Harbor Café. Come by for a hot meal when you can. A woodworker needs to eat." };
      case "tut:tier2": return { from: "mateo", text: "Keep up the good work. A few more happy customers and folks around here will trust you with bigger jobs." };
      case "hand": {
        const id = ms.npc || "mateo";
        return { from: id, text: `Hi, it's ${nm(id)}. Is ${j ? ACM.Text.my(j.title) : "my order"} ready? I'd love to see it when you have a minute.` };
      }
      case "story": return { from: "unknown", text: "…the kitchen is quiet today. Come by the gate when you can." };
      case "job": {
        const p = s.jobProgress || {};
        if (ms.step === "cert") return { from: "seymour", text: `Seymour here. ${cap(ACM.Text.the(j.title))} needs tools I can only sell you once you're certified. Take the exam at the Blueprint Desk in your workshop, then come see me.` };
        if (ms.step === "buy") return { from: "seymour", text: `Seymour here. ${cap(ACM.Text.the(j.title))} needs a tool or some safety gear you don't have yet. I've got it in stock when you want to stop by.` };
        if (ms.step === "permits") return { from: "alverez", text: `Dr. Alverez here. Before you run any machine for ${ACM.Text.the(j.title)}, you need the safety permit for it. The Safety Board is in the schoolhouse.` };
        if (ms.step === "lumber") return { from: "routledge", text: `Routledge here. You'll need boards for ${ACM.Text.that(j.title)}. I've got good stock at the sawmill, or mill your own logs at your rack.` };
        if (ms.step === "sweep") return { from: "seymour", text: "Seymour here. A dusty shop is a fire waiting to happen. Grab the broom before you run any more machines." };
        if (!p.lumberAssigned) return { from: "seymour", text: `Hi, Seymour. Your boards are in the rack for ${ACM.Text.the(j.title)}. Pick them out at the Layout Bench and get measuring!` };
        const cn = (ACM.NPCS || []).find((n) => j.client && j.client.indexOf(n.clientKey) === 0);
        return { from: cn ? cn.id : "mateo", text: `No rush on ${ACM.Text.the(j.title)}, but I'm looking forward to it!` };
      }
      case "boat": return { from: "doucet", text: "Captain Doucet. They say you're good with cedar. Come and see me sometime: I've a favour to ask about a boat. The river's calling." };
      case "board": { const n = ms.npc && npc(ms.npc); return n ? { from: ms.npc, text: `Hi, it's ${nm(ms.npc)}. Got a minute to stop by? I could use your help with something.` } : null; }
    }
    return null;
  }

  function sendText(msg, key) {
    const p = phone(), s = S();
    p.msgs.unshift({ id: "m" + s.dayCount + "_" + p.msgs.length, d: s.dayCount, m: Math.round(s.timeMin), from: msg.from, text: msg.text, key, read: false });
    if (p.msgs.length > 40) p.msgs.length = 40;
    p.last[key] = s.dayCount;
    G().logEvent("text", { from: msg.from, key });
    if (ACM.Audio) ACM.Audio.sfx("heart");
    G().toast(`📱 Text from ${msg.from === "unknown" ? "Unknown number" : nm(msg.from)}`, "good");
    badge();
  }
  /* food on its last good day texts you itself ("Hello? This is blueberries. Eat me today!"), once per food per day */
  function foodDue() {
    const s = S(), p = phone();
    for (const [id, batches] of Object.entries(s.pantry || {})) {
      const f = ACM.FOODS[id];
      if (!f || f.shelf == null || p.last["food_" + id] === s.dayCount) continue;
      const n = (batches || []).filter((b) => b.n > 0 && s.dayCount - b.d === f.shelf - 1).reduce((a, b) => a + b.n, 0);
      if (!n) continue;
      const named = ACM.Text.owned(f.name);                         // "Mrs. Gable's Apple Pie" keeps its capitals
      const short = named ? f.name : f.name.replace(/^Wild\s+/, "").toLowerCase(), one = n === 1;
      const me = one ? "me" : "us", im = one ? "I'm" : "we're", my = one ? "my" : "our";
      const lines = [
        `Hello? This is ${short}. Eat ${me} today! Tomorrow ${im} compost.`,
        `Psst. It's ${named ? short : "the " + short} in your backpack${one ? "" : " (all " + n + " of us)"}. Today is ${my} last good day. Press F! 😋`,
        `${short.charAt(0).toUpperCase() + short.slice(1)} here, just checking in. ${one ? "I'm" : "We're"} getting a bit soft... Eat ${me} today, please!`,
        `Knock knock. Who's there? ${short.charAt(0).toUpperCase() + short.slice(1)}. ${short.charAt(0).toUpperCase() + short.slice(1)} who? ${short.charAt(0).toUpperCase() + short.slice(1)} that spoil tomorrow! Eat ${me} today.`
      ];
      return { id, from: `${f.icon || "🍽️"} ${f.name}`, text: lines[(s.dayCount * 7 + [...id].reduce((a, ch) => a + ch.charCodeAt(0), 0)) % lines.length] };
    }
    return null;
  }

  function maybeText() {
    const s = S(), p = phone();
    if (s.dayCount !== p.day) {                       // a new day: pick two quiet times for possible texts
      p.day = s.dayCount; p.n = 0;
      p.slots = [570 + Math.floor(Math.random() * 90), 870 + Math.floor(Math.random() * 120)];
    }
    // spoiling food speaks up first thing in the morning, on top of the neighbours' one or two texts a day
    if (!p.mute && s.timeMin >= 400 && s.timeMin <= 1260 && !modalOpen()) { const ft = foodDue(); if (ft) { sendText({ from: ft.from, text: ft.text }, "food_" + ft.id); return; } }
    if (p.mute || p.n >= 2 || s.timeMin < p.slots[p.n] || s.timeMin > 1080 || modalOpen()) return;
    p.n++;
    // now and then, a lost hiker texts the wrong number (no more than once every few days)
    if (ACM.Eggs && Math.random() < 0.12 && (p.last.wrong == null || s.dayCount - p.last.wrong >= 4)) {
      sendText({ from: "unknown", text: ACM.Eggs.wrongNumber(s.dayCount * 131 + p.n) }, "wrong");
      return;
    }
    // the rumour of money buried in the south woods, every week or so until both hiding places are found
    const T_ALL = (ACM.Map && ACM.Map.treasure || []).length, T_FOUND = Object.keys(s.treasure || {}).length;
    if (T_ALL && T_FOUND < T_ALL && s.dayCount >= 3 && Math.random() < 0.25 && (p.last.rumour == null || s.dayCount - p.last.rumour >= 6)) {
      const R = [
        { from: "mateo", text: "Did you hear? Someone at the market swore there's money buried out in the south woods. Probably nonsense. Probably." },
        { from: "macleod", text: "Ranger MacLeod. Kids keep asking me about 'the treasure in the south woods'. If you go looking, mind the deep stand of trees down there. Nobody's ever found anything." },
        { from: "gable", text: "Mrs. Gable here. That silly story about money in the south woods is going round again. Mushrooms grow thick under those old trees, I'll say that much." },
        { from: "doucet", text: "Ahoy. Old sailors' tale: buried coin under the thickest trees at the south edge of town. Never met anyone who found it, mind." }
      ];
      sendText(R[(s.dayCount + T_FOUND) % R.length], "rumour");
      return;
    }
    // daily chores (drying stack, glue-up, sawdust, thirsty saplings): at most one reminder per chore per real day
    if (ACM.Daily) { const dm = ACM.Daily.reminder(); if (dm) { sendText({ from: dm.from, text: dm.text }, dm.key); return; } }
    // reminders that the pause menu holds the badges and progress (one every couple of days early on, then now and then)
    if (ACM.Hints && ACM.Hints.menuText) { const mt = ACM.Hints.menuText(s); if (mt) { sendText({ from: mt.from, text: mt.text }, "menu_" + mt.id); return; } }
    // now and then (never more than one every 3 days), a neighbour texts a clue about something worth a closer look;
    // each clue is only ever sent once
    if (ACM.Hints && s.dayCount >= 2 && Math.random() < 0.35 && (p.last.clue == null || s.dayCount - p.last.clue >= 3)) {
      const c = ACM.Hints.clue(s);
      if (c) { sendText({ from: c.from, text: c.text }, "clue"); return; }
    }
    const ms = G().mission(), key = ms && ms.key;
    if (!key || (p.last[key] != null && s.dayCount - p.last[key] < 2)) return;   // don't repeat the same nudge within 2 days
    const msg = compose(ms);
    if (msg) sendText(msg, key);
  }
  function openPhone() {
    const s = S(), p = phone();
    const bubble = (m) => `<div class="ph-msg ${m.read ? "" : "new"}"><div class="ph-from">${m.from === "unknown" ? "Unknown number" : esc(npc(m.from) ? npc(m.from).name : m.from)} <span>Day ${m.d}, ${hhmm(m.m)}</span></div><div class="ph-text">${esc(m.text)}</div></div>`;
    G().openModal("📱 Phone", `<div class="ph-wrap"><p class="item-meta" style="margin:0 0 6px;">Texts from neighbours about what to do next (and from any food about to spoil). ${p.mute ? "Texts are muted." : "Neighbours text one or two a day at most."}</p>
      <div class="ph-list">${p.msgs.length ? p.msgs.map(bubble).join("") : '<p class="item-meta">No messages yet.</p>'}</div>
      <div class="dialog-actions"><button class="btn-wood btn-sm" id="ph-mute">${p.mute ? "Unmute texts" : "Mute texts"}</button><button class="btn-brass btn-sm" data-act="close" data-space>Close</button></div></div>`);
    p.msgs.forEach((m) => { m.read = true; });
    badge();
    document.getElementById("ph-mute").onclick = () => { p.mute = !p.mute; openPhone(); };
  }

  // ---------------------------------------------------------------- full screen
  const fsOK = () => !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
  function toggleFs() {
    const d = document, el = d.documentElement;
    if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    else (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
  }
  /* In full screen the browser normally takes Esc for itself (it leaves full screen), so Esc couldn't close
     windows. Chrome's Keyboard Lock lets the game keep Esc while in full screen: a tap closes windows as usual,
     and holding Esc for a moment leaves full screen (Chrome shows a "press and hold Esc" notice). */
  function lockEsc(on) {
    const kb = navigator.keyboard;
    if (!kb || !kb.lock) return;
    try { if (on) kb.lock(["Escape"]).catch(() => {}); else kb.unlock(); } catch (e) {}
  }
  function fsChanged() {
    const on = !!(document.fullscreenElement || document.webkitFullscreenElement);
    document.body.classList.toggle("fs", on);
    lockEsc(on);
    const b = document.getElementById("btn-fullscreen");
    if (b) { b.textContent = on ? "⤡" : "⛶"; b.title = on ? "Leave full screen (or hold Esc)" : "Full screen"; }
    if (on && navigator.keyboard && navigator.keyboard.lock) G().toast("Full screen: tap Esc to close windows, hold Esc to leave full screen.", "");
  }

  function init() {
    const hud = document.querySelector(".hud-actions");
    if (hud && !document.getElementById("btn-phone")) {
      const ph = document.createElement("button");
      ph.className = "btn-wood btn-sm"; ph.id = "btn-phone"; ph.title = "Phone [P]";
      ph.innerHTML = '📱<span id="phone-badge" class="hidden">0</span>';
      ph.onclick = () => openPhone();
      hud.insertBefore(ph, document.getElementById("btn-sound"));
      if (fsOK()) {
        const fb = document.createElement("button");
        fb.className = "btn-wood btn-sm"; fb.id = "btn-fullscreen"; fb.title = "Full screen"; fb.textContent = "⛶";
        fb.onclick = toggleFs;
        hud.insertBefore(fb, document.getElementById("btn-sound"));
      }
    }
    window.addEventListener("resize", () => refresh());
    document.addEventListener("fullscreenchange", () => setTimeout(refresh, 100));
    document.addEventListener("fullscreenchange", fsChanged);
    document.addEventListener("webkitfullscreenchange", fsChanged);
    document.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target; if (t && /INPUT|TEXTAREA|SELECT/.test(t.tagName)) return;
      if ((ACM.Settings ? ACM.Settings.is("phone", e) : e.key.toLowerCase() === "p") && S() && S().tut) { e.preventDefault(); if (modalOpen()) G().closeModal(); else openPhone(); }
    });
    setInterval(() => {
      const s = S(); if (!s || !s.tut || !G().mission) return;
      badge(); refresh();
      if (modalOpen()) return;
      if (s.bulletinDay !== s.dayCount && s.timeMin >= 360) bulletin();
      else maybeText();
    }, 1500);
  }
  window.addEventListener("DOMContentLoaded", () => setTimeout(init, 0));
  return { refresh, bulletin, openPhone, maybeText, compose, phone, toggleFs, sendText };
})();
