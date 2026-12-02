window.ACM = window.ACM || {};

/**
 * ACM.Daily: chores that follow the REAL calendar, so coming back each class day pays off.
 *
 *   Drying stack   Sticker boards beside the workshop and check them once a day with the moisture meter.
 *                  Three checks on three different days bring them to kiln-dry (furniture) grade, which pays
 *                  +10% on a commission. Left alone for 3+ class days, a board cups or splits and is lost.
 *   Glue-up        At the Assembly Table you can glue and clamp a finished piece overnight. Unclamp it after a night's
 *                  sleep in the game or on the next class day (or the one after) for +10% pay. Leave it 3+ class days and the clamps leave
 *                  dents that must be sanded out (time and energy), and the bonus is gone.
 *   Sawdust        Fine dust settles out of the air every class day (+12% on the meter). Sweep with the broom
 *                  on the workshop wall. At 75% Dr. Alverez tags out the machines until the floor is swept.
 *   Watering       Water a young sapling with the watering can once a day and it grows a day faster. Saplings
 *                  not watered for 2 class days look thirsty. There is no penalty for not watering.
 *
 * Fair to students:
 *   - Only CLASS days count: weekends and the teacher's days off (teacher dashboard) never cause decay.
 *   - The worst outcome is lost quality or a little time: never lost cash, rating or progress.
 *   - Time comes from the save server's clock when it can (supabase-daily.sql), so changing the computer's
 *     date doesn't skip ahead, and the clock never runs backwards within a save.
 *
 * state.daily = { seen, lastVisit, visits[], stack, clamps[], kiln{}, texted{}, tagged }
 */
ACM.Daily = (function () {
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const G = () => ACM.Game, S = () => ACM.Game && ACM.Game.state;
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const DUST_PER_DAY = 12, DUST_IDLE_CAP = 90, DUST_TAG = 75, DUST_SHOW = 20;
  const MC_START = 28, MC_DRY = 12, MC_STEPS = [28, 21, 15, 11];
  const GRACE = 2;                     // class days you can miss without anything going wrong
  const BONUS = 0.1;

  // ------------------------------------------------------------------ the real-day clock
  let offset = 0, off = new Set(), infoLoaded = false;
  const pad = (n) => (n < 10 ? "0" : "") + n;
  const keyOf = (ms) => { const d = new Date(ms); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
  function D() {
    const s = S();
    if (!s.daily || typeof s.daily !== "object") s.daily = {};
    const d = s.daily;
    if (!Array.isArray(d.visits)) d.visits = [];
    if (!Array.isArray(d.clamps)) d.clamps = [];
    if (!d.kiln || typeof d.kiln !== "object") d.kiln = {};
    if (!d.texted || typeof d.texted !== "object") d.texted = {};
    return d;
  }
  /** now, on the server's clock when known; never earlier than a time this save has already seen */
  function now() {
    const t = Date.now() + offset, s = S(), seen = s && s.daily && s.daily.seen;
    // A "seen" time more than half a day ahead is stale (left by the teacher panel's day skip, or a computer clock
    // that was wrong): trusting it would freeze the clock there, and glue-ups would say "tomorrow" forever.
    if (seen && seen > t + 12 * 3600e3) { s.daily.seen = t; return t; }
    return seen && t < seen ? seen : t;
  }
  const today = () => keyOf(now());
  function isClassDay(key) {
    const [y, m, dd] = key.split("-").map(Number);
    const wd = new Date(y, m - 1, dd).getDay();
    return wd !== 0 && wd !== 6 && !off.has(key);
  }
  /** class days strictly after the day of `a`, up to and including the day of `b` */
  function classDaysBetween(a, b) {
    if (!a || !b) return 0;
    const ka = keyOf(a), kb = keyOf(b);
    if (kb <= ka) return 0;
    const d = new Date(a); d.setHours(12, 0, 0, 0);
    let n = 0;
    for (let i = 0; i < 500; i++) {
      d.setDate(d.getDate() + 1);
      const k = keyOf(d.getTime());
      if (k > kb) break;
      if (isClassDay(k)) n++;
    }
    return n;
  }
  /** the next class day after today, as a friendly word ("tomorrow", "Monday") */
  function nextClassDayName() {
    const d = new Date(now()); d.setHours(12, 0, 0, 0);
    for (let i = 1; i < 30; i++) {
      d.setDate(d.getDate() + 1);
      if (isClassDay(keyOf(d.getTime()))) return i === 1 ? "tomorrow" : d.toLocaleDateString(undefined, { weekday: "long" });
    }
    return "the next class day";
  }

  async function loadClassInfo() {
    const s = S();
    if (!s || !ACM.CloudSync || !ACM.CloudSync.classInfo) return;
    const info = await ACM.CloudSync.classInfo(s.classCode);
    if (info.now) offset = info.now - Date.now();
    off = new Set(info.off || []);
    infoLoaded = true;
  }

  // ------------------------------------------------------------------ visits and catching up
  /* Run at sign-in and whenever the real date rolls over while playing. Returns what happened while the
     player was away, for the welcome-back window. */
  function catchUp() {
    const s = S(), d = D(), t = now(), tk = keyOf(t), news = [];
    if (!d.lastVisit) { d.lastVisit = t; d.seen = t; d.sweptAt = d.sweptAt || t; markVisit(tk); return news; }
    d.seen = Math.max(d.seen || 0, t);
    if (keyOf(d.lastVisit) === tk) return news;
    const days = classDaysBetween(d.lastVisit, t);
    // sawdust settles a little every class day; being away never starts a fire
    if (days > 0) {
      const before = s.sawdustHazard || 0;
      const after = Math.max(before, Math.min(DUST_IDLE_CAP, before + DUST_PER_DAY * days));
      if (after > before) {
        s.sawdustHazard = after;
        news.push({ kind: "dust", level: after, text: after >= DUST_TAG ? `Sawdust has settled all over the workshop (${after}%). Dr. Alverez has <strong>tagged out your machines</strong> until you sweep. Grab the broom on the north wall.` : `Fine sawdust has settled on the workshop floor (${after}%). Grab the broom on the north wall and give it a sweep.` });
      }
    }
    // the drying stack
    const st = d.stack;
    if (st) {
      const lost = stackNeglect(st, t);
      if (lost) news.push({ kind: "cupped", text: `Nobody checked your drying stack, and <strong>${lost} bd ft of ${esc(lumberName(st.lid))} cupped and split</strong>. Boards need air moving evenly around them. Check the stack each class day.` });
      else if (canCheck(st)) news.push({ kind: "stack", text: `Your drying stack is due for its daily check (moisture ${st.mc}%).` });
    }
    // glue-ups
    d.clamps.forEach((c) => {
      const w = classDaysBetween(c.at, t), title = prodTitle(c.prod);
      if (w > GRACE && !c.toldDent) { c.toldDent = true; news.push({ kind: "dented", text: `${esc(cap(ACM.Text.your(title)))} sat in the clamps too long. The clamp jaws left <strong>dents</strong> in the wood. Unclamp it at the Assembly Table and sand them out.` }); }
      else if (w >= 1 && w <= GRACE) news.push({ kind: "clamped", text: `The glue on ${esc(ACM.Text.your(title))} has set. Take it out of the clamps at the Assembly Table ${w === GRACE ? "<strong>today</strong>, before the clamps dent it" : "for a clean, strong joint (+10% pay)"}.` });
    });
    // thirsty saplings
    const dry = (s.trees || []).filter((tr) => thirsty(tr)).length;
    if (dry) news.push({ kind: "water", text: dry > 1 ? `${dry} of your young saplings look thirsty. Water them with the watering can to help them grow faster.` : "Your young sapling looks thirsty. Water it with the watering can to help it grow faster." });
    d.lastVisit = t;
    markVisit(tk);
    if (s.sawdustHazard >= DUST_TAG) d.tagged = true;
    G().logEvent("visit", { days, dust: s.sawdustHazard || 0 });
    return news;
  }
  function markVisit(k) {
    const d = D();
    if (!d.visits.includes(k)) d.visits.push(k);
    if (d.visits.length > 90) d.visits.splice(0, d.visits.length - 90);
  }

  function welcomeBack(news) {
    if (!news.length) return;
    const art = { dust: "dust", cupped: "cupped", dented: "dented", clamped: "clamped", stack: "stack", water: "water" };
    const rows = news.map((n, i) => `<div class="dl-news"><canvas class="dl-pic" data-pic="${art[n.kind]}" data-i="${i}"></canvas><p>${n.text}</p></div>`).join("");
    G().openModal("While you were away", `<p class="item-meta">Things in Blomidon keep going between visits. Only class days count: weekends and days off never cause problems.</p>${rows}
      <div class="dialog-actions"><button class="btn-brass" data-act="close" data-space>Thanks!</button></div>`);
    paintPics(news);
  }
  function paintPics(news) {
    if (!ACM.DailyArt) return;
    document.querySelectorAll("#modal-body canvas[data-pic]").forEach((cv) => {
      const k = cv.dataset.pic, n = news && news[Number(cv.dataset.i)];
      try { ACM.DailyArt.picture(cv, k, { level: n && n.level, stack: D().stack }); } catch (e) { cv.remove(); }
    });
  }

  // ------------------------------------------------------------------ sawdust and the broom
  const machinesOk = () => (S().sawdustHazard || 0) < DUST_TAG;
  function tagOutMessage() {
    return `Dr. Alverez has tagged out your machines: "Sawdust is at ${S().sawdustHazard}%. Fine dust is a fire and breathing hazard. Sweep the floor with the broom on the north wall, then you can run them again."`;
  }
  function openBroom() {
    const s = S(), lvl = s.sawdustHazard || 0;
    const msg = lvl >= DUST_TAG ? `<p><strong style="color:#b91c1c;">Machines tagged out.</strong> The dust is too thick to run them safely.</p>`
      : lvl >= 45 ? `<p>The floor is getting dusty. Sweep before it reaches ${DUST_TAG}% or Dr. Alverez will tag out your machines.</p>`
      : lvl >= DUST_SHOW ? `<p>A light layer of sawdust. A quick sweep keeps the shop safe.</p>` : `<p>The floor is clean. Nice work!</p>`;
    G().openModal("Broom & Dustpan", `<div class="dl-news"><canvas class="dl-pic" data-pic="dust"></canvas><div>
      <p><strong>Sawdust: ${lvl}%</strong></p>${msg}
      <p class="item-meta">Fine dust settles out of the air every class day (+${DUST_PER_DAY}%), and every machine you run adds more (a dust collector catches most of it). Sweep with a brush and dustpan, never compressed air: blowing dust just puts it back in the air you breathe.</p></div></div>
      <div class="dialog-actions">${lvl > 0 ? `<button class="btn-brass" id="dl-sweep" data-space>Sweep the floor (15 min · ${G().workEnergyCost(2)}⚡)</button>` : ""}<button class="btn-wood btn-sm" data-act="close">Close</button></div>`);
    document.querySelectorAll("#modal-body canvas[data-pic]").forEach((cv) => ACM.DailyArt && ACM.DailyArt.picture(cv, "dust", { level: lvl }));
    const b = document.getElementById("dl-sweep");
    if (b) b.onclick = () => sweep();
  }
  function sweep() {
    const g = G(), s = S(), d = D();
    if (!g.canWork(2, "sweep")) return;
    g.spendWork(15, 2, "sweeping");
    const was = s.sawdustHazard || 0;
    s.sawdustHazard = 0; d.sweptAt = now(); d.tagged = false;
    g.logEvent("sweep", { was });
    if (ACM.Audio) ACM.Audio.sfx("good");
    g.updateHUD();
    g.closeModal();
    g.toast(was >= DUST_TAG ? "Swept clean! Dr. Alverez has taken the tags off your machines." : "Swept clean! The shop is safe and tidy.", "good");
  }

  // ------------------------------------------------------------------ green (fresh-milled) boards
  /* Boards you mill from your own logs come off the saw green: full of water. state.daily.green[lid] counts how
     many of the boards on the rack are green (bought lumber and Routledge's kiln-dried boards are dry). A
     commission uses dry boards first; if it has to use green ones, the client notices (-10% pay). Drying them on
     the stack fixes that. Counts are kept within what's on the rack, whatever else uses or sells boards. */
  function clampGreen() {
    const s = S(), d = D();
    if (!d.green || typeof d.green !== "object") d.green = {};
    Object.keys(d.green).forEach((lid) => { d.green[lid] = Math.max(0, Math.min(d.green[lid] || 0, (s.lumberStock || {})[lid] || 0)); if (!d.green[lid]) delete d.green[lid]; });
    Object.keys(d.kiln).forEach((lid) => { d.kiln[lid] = Math.max(0, Math.min(d.kiln[lid] || 0, ((s.lumberStock || {})[lid] || 0) - (d.green[lid] || 0))); });
    return d.green;
  }
  const greenOf = (lid) => (clampGreen()[lid] || 0);
  function addGreen(lid, n) { clampGreen(); const d = D(); d.green[lid] = (d.green[lid] || 0) + n; clampGreen(); }
  /** a commission is about to take `units` boards of this lumber: dry ones first. Returns how many were green. */
  function takeForJob(lid, units) {
    const s = S(), d = D(), have = (s.lumberStock || {})[lid] || 0, g = greenOf(lid);
    const greenUsed = Math.max(0, units - (have - g));
    if (greenUsed) d.green[lid] = g - greenUsed;
    return greenUsed;
  }

  // ------------------------------------------------------------------ the drying stack
  const lumberName = (lid) => ((ACM.LUMBER || []).find((l) => l.id === lid) || { name: "lumber" }).name.replace(/\s*\(.*?\)\s*/g, "");
  const canCheck = (st) => !!st && st.mc > MC_DRY && keyOf(st.lastCheck || 0) !== today();
  /* boards lost when the stack has gone unchecked for more than GRACE class days (at most a quarter of the batch) */
  function stackNeglect(st, t) {
    const gap = classDaysBetween(st.touched || st.start, t);
    if (gap <= GRACE || st.mc <= MC_DRY) return 0;
    const cap = Math.max(1, Math.floor(st.start0 * 0.25));
    const lose = Math.max(0, Math.min(gap - GRACE, cap - (st.culled || 0), st.n - 1));
    st.touched = t;
    if (!lose) return 0;
    st.n -= lose; st.culled = (st.culled || 0) + lose;
    st.mc = Math.min(MC_START, st.mc + 2);                    // uneven drying: the stack picks up moisture again
    G().logEvent("stack_neglect", { lid: st.lid, lost: lose });
    return lose;
  }
  function openStack(note) {
    const g = G(), s = S(), d = D(), st = d.stack;
    if (st) { const lost = stackNeglect(st, now()); if (lost) note = `${lost} bd ft cupped and split while nobody was checking. Check the stack every class day.`; }
    let body = "";
    if (!st) {
      const rows = Object.entries(s.lumberStock || {}).filter(([id, n]) => n >= 2 && (ACM.LUMBER || []).some((l) => l.id === id)).sort((a, b) => greenOf(b[0]) - greenOf(a[0])).map(([id, n]) => {
        const g = greenOf(id);
        return `<tr><td><strong>${esc(lumberName(id))}</strong> × ${n} bd ft${g ? `<br><span class="item-meta" style="color:#9a3412">${g} bd ft green (fresh-milled): dry these!</span>` : ""}</td><td>${g >= 2 && g < n ? `<button class="btn-brass btn-sm" data-stack="${id}" data-n="${g}">Sticker the ${g} green</button> ` : ""}<button class="${g >= 2 && g < n ? "btn-wood" : "btn-brass"} btn-sm" data-stack="${id}" data-n="${n}">Sticker all ${n} bd ft</button>${n > 4 && !(g >= 2 && g < n) ? ` <button class="btn-wood btn-sm" data-stack="${id}" data-n="${Math.ceil(n / 2)}">Half (${Math.ceil(n / 2)})</button>` : ""}</td></tr>`;
      }).join("");
      body = `<div class="tut-box"><strong>Why dry wood?</strong> Fresh-sawn boards are full of water (often 25–30% of their weight). As they dry they shrink, and if they dry unevenly they cup, twist and split. Stack them flat on <em>stickers</em> (thin spacer strips) so air reaches every face, then check them with a moisture meter. Furniture wood should be about <strong>${MC_DRY}% or less</strong>.</div>
        <p>Boards you mill yourself come off the saw <strong>green</strong>: build with them and the client will notice (<strong>-10% pay</strong>). Check the stack <strong>once each class day</strong>. After three checks your boards are <strong>kiln-dry grade</strong>: a commission built from them pays <strong>+10%</strong>. Miss more than ${GRACE} class days in a row and a board may cup. Weekends and days off don't count.</p>
        <h3>Sticker boards from your rack</h3>${rows ? `<table class="shop-table"><tbody>${rows}</tbody></table>` : `<p class="item-meta">You need at least 2 bd ft of one kind of lumber on your rack. Mill some logs or buy boards from Routledge.</p>`}`;
    } else {
      const dry = st.mc <= MC_DRY, due = canCheck(st), nextDay = nextClassDayName();
      body = `<div class="dl-news"><canvas class="dl-pic dl-big" data-pic="stack"></canvas><div>
        <p><strong>${st.n} bd ft of ${esc(lumberName(st.lid))}</strong> on stickers</p>
        <div class="dl-mc"><span>Moisture</span><b style="width:${Math.round(100 * Math.min(1, (st.mc - 8) / (MC_START - 8)))}%;background:${dry ? "#4caf50" : st.mc <= 16 ? "#e0b030" : "#d9603b"}"></b><em>${st.mc}%</em></div>
        <p class="item-meta">Checks: ${st.checks}/3 · Target: ${MC_DRY}% or less${st.culled ? ` · Lost to cupping: ${st.culled} bd ft` : ""}</p>
        ${dry ? `<p style="color:#15803d;font-weight:bold;">Dry! These boards are ready for fine furniture.</p>`
          : due ? `<p><strong>Ready for today's check.</strong> Probe three boards with the moisture meter, then re-sticker the stack so the top boards go to the bottom.</p>`
          : `<p>Checked today. Come back <strong>${nextDay}</strong> for the next check.</p>`}
        </div></div>
        <div id="dl-meter"></div>`;
    }
    g.openModal("Drying Stack", (note ? `<p class="tag" style="background:#fde68a;margin-bottom:8px;">${esc(note)}</p>` : "") + body +
      `<div class="dialog-actions">${st && st.mc <= MC_DRY ? `<button class="btn-green" id="dl-bring" data-space>Bring the dry boards to the rack</button>` : ""}${st && canCheck(st) ? `<button class="btn-brass" id="dl-check" data-space>Check the stack (10 min · ${g.workEnergyCost(2)}⚡)</button>` : ""}${st && st.mc > MC_DRY ? `<button class="btn-wood btn-sm" id="dl-early">Take them in early (no bonus)</button>` : ""}<button class="btn-wood btn-sm" data-act="close">Close</button></div>`);
    paintPics([]);
    document.querySelectorAll("#modal-body [data-stack]").forEach((b) => (b.onclick = () => startStack(b.dataset.stack, Number(b.dataset.n))));
    const ck = document.getElementById("dl-check"); if (ck) ck.onclick = () => meterGame();
    const br = document.getElementById("dl-bring"); if (br) br.onclick = () => bringIn(true);
    const ea = document.getElementById("dl-early"); if (ea) ea.onclick = () => bringIn(false);
  }
  function startStack(lid, n) {
    const g = G(), s = S(), d = D();
    if ((s.lumberStock[lid] || 0) < n || n < 2) return;
    if (!g.canWork(2, "sticker the boards")) return;
    g.spendWork(15, 2, "stickering");
    const gr = greenOf(lid), fromGreen = Math.min(gr, n);
    if (fromGreen) D().green[lid] = gr - fromGreen;
    s.lumberStock[lid] -= n;
    const t = now();
    d.stack = { lid, n, start0: n, start: t, touched: t, lastCheck: t, checks: 0, mc: MC_START, culled: 0 };   // first check is the next day
    g.logEvent("stack_start", { lid, n });
    if (ACM.Audio) ACM.Audio.sfx("plant");
    g.updateHUD();
    openStack(`Stacked ${n} bd ft of ${lumberName(lid)} on stickers. First check: ${nextClassDayName()}.`);
  }
  /* the daily check: probe three boards with the pin meter, then re-sticker */
  function meterGame() {
    const g = G(), st = D().stack;
    if (!st || !canCheck(st)) return;
    if (!g.canWork(2, "check the stack")) return;
    const next = MC_STEPS[Math.min(MC_STEPS.length - 1, st.checks + 1)];
    const reads = [0, 1, 2].map((i) => next + [1, -1, 0][i] + (st.checks === 2 ? -1 : 0));
    let probed = 0;
    g.openModal("Moisture Meter", `<p>Press the meter's pins into each board. Click the <strong>three boards</strong> to take a reading.</p>
      <div class="dl-meter-wrap"><canvas id="dl-meter-cv" width="320" height="150"></canvas></div>
      <p id="dl-read" class="item-meta" style="min-height:2.6em;">No readings yet.</p>
      <div class="dialog-actions"><button class="btn-brass" id="dl-restack" disabled>Re-sticker the stack</button></div>`);
    const cv = document.getElementById("dl-meter-cv");
    const draw = () => ACM.DailyArt && ACM.DailyArt.meterScene(cv, reads, probed);
    draw();
    cv.onclick = (e) => {
      const r = cv.getBoundingClientRect(), y = (e.clientY - r.top) * (cv.height / r.height), x = (e.clientX - r.left) * (cv.width / r.width);
      const row = Math.floor((y - 40) / 30);
      if (row !== probed || x < 30 || x > 290) { if (row >= 0 && row < 3 && row > probed) document.getElementById("dl-read").textContent = "Start with the top board and work down."; return; }
      probed++;
      draw();
      if (ACM.Audio) ACM.Audio.sfx("good");
      const avg = Math.round(reads.slice(0, probed).reduce((a, b) => a + b, 0) / probed);
      document.getElementById("dl-read").innerHTML = `Readings: ${reads.slice(0, probed).map((v) => v + "%").join(", ")}${probed === 3 ? ` · <strong>Average ${avg}%</strong> ${avg <= MC_DRY ? "(dry enough for furniture!)" : "(still drying)"}` : ""}`;
      if (probed === 3) document.getElementById("dl-restack").disabled = false;
    };
    document.getElementById("dl-restack").onclick = () => {
      g.spendWork(10, 2, "checking the stack");
      const t = now();
      st.checks++; st.lastCheck = t; st.touched = t;
      st.mc = Math.round(reads.reduce((a, b) => a + b, 0) / 3);
      g.logEvent("stack_check", { lid: st.lid, mc: st.mc, checks: st.checks });
      if (ACM.Audio) ACM.Audio.sfx("plant");
      openStack(st.mc <= MC_DRY ? "Dry! Bring the boards in for kiln-dry grade." : `Re-stickered. Moisture is down to ${st.mc}%. Next check: ${nextClassDayName()}.`);
    };
  }
  function bringIn(dry) {
    const g = G(), s = S(), d = D(), st = d.stack;
    if (!st) return;
    s.lumberStock[st.lid] = (s.lumberStock[st.lid] || 0) + st.n;
    if (dry) d.kiln[st.lid] = (d.kiln[st.lid] || 0) + st.n;
    else addGreen(st.lid, st.n);                                   // still damp: back on the rack as green boards
    g.logEvent("stack_done", { lid: st.lid, n: st.n, dry });
    d.stack = null;
    g.updateHUD();
    g.closeModal();
    g.toast(dry ? `${st.n} bd ft of kiln-dry ${lumberName(st.lid)} is on your rack. Build with it for +10% pay.` : `Took ${st.n} bd ft back to the rack. They're still green, so clients will notice if you build with them.`, dry ? "good" : "");
  }
  /** called when lumber is picked for a commission: uses kiln-dry boards first if there are enough */
  function onLumberAssigned(job, lid, prog) {
    const d = D(), need = (job.lumberReq && job.lumberReq.units) || 0;
    if (prog.green) { G().toast(`Some of these ${lumberName(lid)} boards are green. ${(job.client || "The client").replace(/\s*\(.*\)\s*/, "")} will notice as the wood dries (-10% pay). Dry boards at the drying stack next time.`, "bad"); return; }
    if (need && (d.kiln[lid] || 0) >= need) { d.kiln[lid] -= need; prog.kiln = true; G().toast("Using your kiln-dry boards: this piece will earn +10%.", "good"); }
  }

  // ------------------------------------------------------------------ glue-ups and clamps
  const prodTitle = (p) => ((ACM.PROJECTS || []).find((x) => p && x.id === p.pid) || { title: "piece" }).title;
  const canClamp = (job) => !!job && !job.heritage && !job.boat && D().clamps.length === 0;
  function clamp(prod) {
    D().clamps.push({ prod, at: now(), day: S().dayCount });
    G().logEvent("clamp", { pid: prod.pid });
    G().toast(`Glued and clamped. Leave it overnight (sleep, or come back ${nextClassDayName()}) and take the clamps off for +10% pay.`, "good");
  }
  /* how long it has sat in the clamps: real class days, or nights slept in the game, whichever is more */
  function clampAge(c) {
    const games = c.day != null ? Math.max(0, (S().dayCount || 0) - c.day) : 0;
    return Math.max(classDaysBetween(c.at, now()), games);
  }
  function clampState(c) {
    const w = clampAge(c);
    return w === 0 ? "curing" : w <= GRACE ? "ready" : "dented";
  }
  /** the clamp section at the top of the Assembly Table */
  function clampPanel() {
    const d = D();
    if (!d.clamps.length) return "";
    const c = d.clamps[0], stt = clampState(c), title = esc(prodTitle(c.prod));
    const txt = stt === "curing" ? `The glue is still curing. Leave it overnight: <strong>sleep</strong>, or come back <strong>${nextClassDayName()}</strong>, then take it out for a clean, strong joint (+10% pay).`
      : stt === "ready" ? `The glue has set. Take it out of the clamps now: <strong>+10% pay</strong>${clampAge(c) === GRACE ? ". <strong>Today is the last day before the clamps dent it!</strong>" : "."}`
      : `It sat in the clamps too long and the jaws <strong>dented</strong> the wood. Unclamp it and sand the dents out.`;
    return `<div class="item-card dl-clamp"><canvas class="dl-pic" data-pic="${stt === "dented" ? "dented" : "clamped"}"></canvas><div>
      <div class="item-title">In the clamps: ${title}</div><p class="item-meta">${txt}</p>
      <div class="dialog-actions">${stt === "curing" ? `<button class="btn-wood btn-sm" id="dl-unclamp">Unclamp early (no bonus)</button>` : stt === "ready" ? `<button class="btn-green btn-sm" id="dl-unclamp">Take it out of the clamps</button>` : `<button class="btn-brass btn-sm" id="dl-unclamp">Unclamp and sand out the dents (20 min · ${G().workEnergyCost(3)}⚡)</button>`}</div></div></div>`;
  }
  function bindClampPanel(reopen) {
    paintPics([]);
    const b = document.getElementById("dl-unclamp");
    if (b) b.onclick = () => unclamp(reopen);
  }
  function unclamp(reopen) {
    const g = G(), s = S(), d = D(), c = d.clamps[0];
    if (!c) return;
    const stt = clampState(c), prod = c.prod;
    if (stt === "dented") { if (!g.canWork(3, "sand out the dents")) return; g.spendWork(20, 3, "sanding dents"); }
    prod.bonus = Object.assign({}, prod.bonus, { glue: stt === "ready" ? BONUS : 0 });
    d.clamps.shift();
    if (!Array.isArray(s.products)) s.products = [];
    s.products.push(prod);
    g.logEvent("unclamp", { pid: prod.pid, state: stt });
    if (ACM.Audio) ACM.Audio.sfx(stt === "ready" ? "coin" : "good");
    g.updateHUD();
    g.toast(stt === "ready" ? `Clean glue lines and tight joints. ${cap(ACM.Text.your(prodTitle(prod)))} will earn +10%. It's in your backpack.`
      : stt === "dented" ? `Sanded the clamp dents out of ${ACM.Text.your(prodTitle(prod))}. It's in your backpack, but no bonus this time. Use clamp pads (or unclamp sooner) next time!`
      : `Out of the clamps early. The glue held, but no bonus. It's in your backpack.`, stt === "ready" ? "good" : "");
    if (ACM.Game.updateObjectiveNow) ACM.Game.updateObjectiveNow();
    if (reopen) reopen();
  }
  /** pay bonuses on a finished piece, and the notes to show at hand-over */
  function payBonus(prod) {
    const b = (prod && prod.bonus) || {};
    let mult = 1; const notes = [];
    if (b.kiln) { mult += b.kiln; notes.push("kiln-dry wood +10%"); }
    if (b.glue) { mult += b.glue; notes.push("overnight glue-up +10%"); }
    if (b.keen) { mult += b.keen; notes.push("crisp cuts from keen edges +5%"); }
    if (b.green) { mult -= b.green; notes.push("green wood -10%: the joints opened a little as it dried"); }
    return { mult, notes };
  }
  const clampedPids = () => D().clamps.map((c) => c.prod.pid);

  // ------------------------------------------------------------------ watering
  function thirsty(t) {
    if (!t || (t.stage || 0) >= 2) return false;
    return classDaysBetween(t.wetAt || t.plantedAt || 0, now()) >= GRACE && !!(t.wetAt || t.plantedAt);
  }
  const wateredToday = (t) => !!t && t.wet === today();
  function water(t, tx, ty) {
    const g = G();
    if (wateredToday(t)) { g.toast("You already watered this one today. Too much water drowns the roots. Come back tomorrow!", ""); return; }
    if (!g.canWork(1, "water the sapling")) return;
    g.spendWork(3, 1, "watering");
    t.wet = today(); t.wetAt = now();
    t.daysGrown = (t.daysGrown || 0) + 1;
    if (t.daysGrown >= t.growDays) t.stage = 2; else if (t.daysGrown >= 1) t.stage = Math.max(1, t.stage || 0);
    if (ACM.World.spawnBurst) ACM.World.spawnBurst(tx, ty, "water");
    if (ACM.Audio) ACM.Audio.sfx("plant");
    g.logEvent("water", { tx, ty });
    g.toast(t.stage >= 2 ? "Watered, and it shot up! This tree is ready to harvest." : `Watered! It grew a little (${t.daysGrown}/${t.growDays} days). Water it again on another day.`, "good");
  }
  /** newly planted saplings remember when, so they only look thirsty after a couple of class days */
  function onPlanted(t) { if (t) t.plantedAt = now(); }

  // ------------------------------------------------------------------ reminders
  /** one gentle phone reminder at most per chore per real day */
  function reminder() {
    const s = S(); if (!s || !s.daily) return null;
    const d = D(), tk = today(), pick = [];
    const c = d.clamps[0];
    if (c) { const stt = clampState(c); if (stt === "ready") pick.push({ key: "d_clamp", from: "seymour", text: `Seymour here. That glue-up of yours should be set by now. Get it out of the clamps${clampAge(c) === GRACE ? " today, before the jaws dent the wood" : ""}!` }); }
    if ((s.sawdustHazard || 0) >= DUST_TAG) pick.push({ key: "d_dust", from: "alverez", text: "Dr. Alverez. I've tagged out your machines: the sawdust in your shop is past safe levels. Sweep up with the broom on the north wall and I'll take the tags off." });
    else if ((s.sawdustHazard || 0) >= 50) pick.push({ key: "d_dust", from: "alverez", text: `Dr. Alverez here. Your shop floor is getting dusty (${s.sawdustHazard}%). Please sweep before it reaches ${DUST_TAG}%, or I'll have to tag out the machines.` });
    if (d.stack && canCheck(d.stack)) pick.push({ key: "d_stack", from: "routledge", text: `Routledge. Don't forget your drying stack today! A quick check with the moisture meter and re-stickering keeps the boards flat. They're at ${d.stack.mc}%.` });
    const dry = (s.trees || []).filter((t) => thirsty(t)).length;
    if (dry) pick.push({ key: "d_water", from: "gable", text: `Mrs. Gable, dear. Your little sapling${dry > 1 ? "s are" : " is"} looking thirsty. A drink from the watering can and ${dry > 1 ? "they'll" : "it'll"} grow faster.` });
    const m = pick.find((x) => d.texted[x.key] !== tk);
    if (!m) return null;
    d.texted[m.key] = tk;
    return m;
  }
  /** a line for the morning bulletin: today's chores, if any */
  function choresLine() {
    const s = S(); if (!s || !s.daily) return "";
    const d = D(), out = [];
    if (d.stack && canCheck(d.stack)) out.push("check the drying stack");
    const c = d.clamps[0]; if (c && clampState(c) !== "curing") out.push("unclamp your glue-up");
    if ((s.sawdustHazard || 0) >= 45) out.push("sweep the workshop");
    if ((s.trees || []).some((t) => thirsty(t))) out.push("water your saplings");
    return out.length ? `<br><strong>Chores:</strong> ${out.join(", ")}.` : "";
  }

  // ------------------------------------------------------------------ the world: stack, broom, dust, tags, thirsty trees
  function entities(state, list, tick) {
    if (!ACM.DailyArt || !state.daily) return;
    const T = 32, d = state.daily, lvl = state.sawdustHazard || 0;
    list.push({ k: "custom", by: 15.6 * T, draw: (ctx) => ACM.DailyArt.drawStack(ctx, 30 * T, 14 * T, d.stack, tick) });
    list.push({ k: "custom", by: 7 * T, draw: (ctx) => ACM.DailyArt.drawBroom(ctx, 14 * T, 6 * T, lvl, tick) });
    if (lvl >= DUST_TAG) (ACM.Map.machines || []).forEach((m) => { if ((state.ownedTools || []).includes(m.tool)) list.push({ k: "custom", by: (m.y + m.h) * T + 1, draw: (ctx) => ACM.DailyArt.drawTag(ctx, m.x * T + 4, m.y * T - 6, tick) }); });
    if (lvl >= 45) list.push({ k: "custom", by: 18 * T, draw: (ctx) => ACM.DailyArt.drawHaze(ctx, state, lvl, tick) });
  }
  function drawFloor(ctx, state, tick) { if (ACM.DailyArt && (state.sawdustHazard || 0) >= DUST_SHOW) ACM.DailyArt.drawDust(ctx, state, state.sawdustHazard, tick); }
  function treeOverlay(ctx, t, tick) {
    if (!ACM.DailyArt) return;
    if (wateredToday(t)) ACM.DailyArt.drawWet(ctx, t, tick);
    else if (thirsty(t)) ACM.DailyArt.drawThirsty(ctx, t, tick);
  }

  // ------------------------------------------------------------------ sign-in and the date rolling over
  let timer = 0, lastKey = "";
  async function onLogin() {
    D();
    await loadClassInfo().catch(() => {});
    lastKey = today();
    const news = catchUp();
    clampGreen();
    G().updateHUD();
    if (news.length) setTimeout(() => { if (!document.querySelector("#modal-overlay:not(.hidden)")) welcomeBack(news); else pending = news; }, 1800);
    if (!timer) timer = setInterval(() => {
      const s = S(); if (!s || !s.daily) return;
      const k = today();
      if (k !== lastKey) { lastKey = k; const n = catchUp(); if (n.length) G().toast("A new day has started in the real world: " + n.length + " chore" + (n.length > 1 ? "s" : "") + " to look at. Check your phone and the bulletin.", ""); }
      if (pending && document.querySelector("#modal-overlay.hidden")) { const n = pending; pending = null; welcomeBack(n); }
    }, 30000);
  }
  let pending = null;

  return {
    now, today, keyOf, isClassDay, classDaysBetween, nextClassDayName, onLogin, catchUp,
    machinesOk, tagOutMessage, openBroom, sweep,
    openStack, onLumberAssigned, greenOf, addGreen, takeForJob, clampGreen,
    stackFromRack(lid, n) { const s = S(); if (D().stack) { openStack("Your drying stack already has boards on it. Bring them in first, then stack these."); return; } startStack(lid, Math.min(n, (s.lumberStock || {})[lid] || 0)); },
    stackDue: () => { const s = S(); return !!(s && s.daily && s.daily.stack && canCheck(s.daily.stack)); },
    canClamp, clamp, clampPanel, bindClampPanel, payBonus, clampedPids,
    water, thirsty, onPlanted,
    reminder, choresLine,
    entities, drawFloor, treeOverlay,
    _setOff: (list) => { off = new Set(list); }, _setOffset: (ms) => { offset = ms; },
    /** teacher test panel: pretend the next class day has come, and show what happened */
    _skipClassDay() {
      const d = new Date(now()); d.setHours(10, 0, 0, 0);
      for (let i = 0; i < 30; i++) { d.setDate(d.getDate() + 1); if (isClassDay(keyOf(d.getTime()))) break; }
      offset += d.getTime() - now();
      lastKey = today();
      const news = catchUp();
      G().updateHUD();
      if (news.length) setTimeout(() => welcomeBack(news), 60);
      return "now " + d.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" }) + ": " + (news.map((n) => n.kind).join(", ") || "nothing to report");
    },
    DUST_TAG
  };
})();
