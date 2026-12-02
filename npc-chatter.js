window.ACM = window.ACM || {};

/**
 * ACM.Chatter: what a neighbour might bring up in conversation right now.
 * It reads the game's event log and state (recent accomplishments, what's happening today, upcoming goals)
 * and returns candidate lines in that neighbour's voice. main.js decides how often to use them: rarely at
 * first, then more and more as the friendship grows.
 *
 * candidates(npc, ctx) -> [{ key, text, w }]   (text is HTML-safe; key is used to avoid repeats)
 * ctx: { state, hearts, mission, projectById, npcById, esc, permitsNeeded(toolId) }
 */
ACM.Chatter = (function () {
  /* each neighbour's interests (their topics get extra weight) and a few phrases in their voice */
  const VOICE = {
    seymour: { likes: ["tools", "safety", "build", "workshop"], warm: ["Ah, my favourite customer.", "There's the sharpest woodworker in Blomidon."], close: "Keep your edges keen." },
    routledge: { likes: ["trees", "mill", "plant", "fell"], warm: ["Well, if it isn't my best supplier.", "Good to see you, friend."], close: "Patience pays." },
    clara: { likes: ["food", "people", "deliver", "energy"], warm: ["There you are! I saved you the window seat.", "My favourite regular!"], close: "Now go eat something." },
    mateo: { likes: ["food", "forage", "cash", "deliver"], warm: ["Hey, partner!", "Just the person I wanted to see."], close: "Good business is good neighbours." },
    macleod: { likes: ["trees", "plant", "weather", "squirrel"], warm: ["Hey there, trail buddy.", "Good to see a friendly face out here."], close: "Leave the woods better than you found them." },
    alverez: { likes: ["learning", "safety", "measure", "design"], warm: ["My star pupil!", "Ah, just who I hoped to see."], close: "Safe hands first, clever hands second." },
    doucet: { likes: ["boat", "weather", "deliver", "build"], warm: ["Ahoy, shipmate!", "Well met, matey."], close: "Fair winds." },
    gable: { likes: ["plant", "forage", "trees", "season"], warm: ["Oh, how lovely to see you, dear.", "There's my favourite neighbour."], close: "Mind you eat your fruit." }
  };

  const recentDays = 3;

  /* the friendly ghost in the burned house: what each neighbour has noticed. What they say changes as the
     player restores the old kitchen: early = eerie, mid = hopeful, late = at peace. */
  const GHOST = {
    seymour: {
      early: ["Some nights I lock up the shop and hear humming up at the old house. Same tune your grandmother used to hum.",
        "A box of nails went missing off my porch, then turned up next morning sorted by size. Ghosts are tidy, apparently."],
      mid: ["Since you started on the old house, the humming's got louder. Happier, I'd say."],
      late: ["Haven't heard the humming since you finished the kitchen. Feels like someone said thank you and went home."]
    },
    routledge: {
      early: ["Found cedar shavings on the gatepost of the burned house this morning. Fresh ones. Nobody's worked wood there in years.",
        "My dog won't walk past that house. Sits down and stares at the upstairs window till I carry him on."],
      mid: ["The shavings on that gatepost have started curling the right way. Like whoever it is approves of your work."],
      late: ["Walked my dog past the old house yesterday. He trotted right by, tail wagging. First time in years."]
    },
    clara: {
      early: ["Someone leaves a teacup on my back step every full moon. Always rinsed. Always from your grandmother's good set.",
        "The lights in the old house flicker on sometimes, just at suppertime. Like someone's still cooking."],
      mid: ["The teacups have started coming back with a little sprig of alder in them. I've been keeping them in a jar."],
      late: ["The last teacup came with a note tucked under it. Just 'Thank you.' The handwriting looked very old."]
    },
    mateo: {
      early: ["Kids dare each other to knock on the burned house door. Nobody has ever finished knocking.",
        "A jar of pickles went missing from my stall and a dollar appeared in its place. A 1962 dollar."],
      mid: ["Funny thing: the ghost's been paying for pickles in brand-new coins lately. Keeping up with the times."],
      late: ["No more mystery dollars. I almost miss them. Almost."]
    },
    macleod: {
      early: ["There's a path worn through the grass to that house, but never any footprints. I've checked after rain.",
        "Something rearranged the trail markers by the old house so they all point to the kitchen door. Twice."],
      mid: ["The trail markers by the old house point to your workshop now. Make of that what you will."],
      late: ["The path to the old house has grown over with clover. Whoever walked it doesn't need to any more."]
    },
    alverez: {
      early: ["A pupil swears the ghost corrected the spelling on a note she left at the gate. I've seen the note. It was correct.",
        "We did a class survey: eleven say the ghost is real, three say it isn't, and six were too nervous to answer."],
      mid: ["The children say the ghost has started leaving wood shavings shaped like little stars. I'm told it's encouragement."],
      late: ["The children have stopped daring each other at the old house. Now they just wave at the window on the way past."]
    },
    doucet: {
      early: ["Sailors know a friendly spirit when they meet one. That house has one. Keeps watch, like a lighthouse keeper.",
        "On foggy nights you can see a lantern in the upstairs window of that house. Steady as a harbour light."],
      mid: ["That lantern in the old house burns brighter these nights. Something's glad you're there."],
      late: ["Lantern's out in the old house now. Not gone dark, mind. More like a keeper finally off watch."]
    },
    gable: {
      early: ["I leave a pie on the gatepost of that house every Sunday. It's always gone by Monday, and the plate comes back washed.",
        "Your grandmother and I traded recipes for forty years. I think she's still trying to get my pastry secret."],
      mid: ["Last Monday the pie plate came back with a recipe card on it. Your grandmother's apple crumble. I'd know that writing anywhere."],
      late: ["I still leave a pie on Sundays. Now it's still there Monday, and I take it home and share it. Feels right, somehow."]
    }
  };

  function candidates(npc, ctx) {
    const st = ctx.state, esc = ctx.esc, h = ctx.hearts, out = [];
    const V = VOICE[npc.id] || { likes: [], warm: ["Good to see you."], close: "" };
    const day = st.dayCount || 1;
    const pick = (arr, salt) => arr[Math.abs(hashStr(npc.id + day + salt)) % arr.length];
    const add = (key, topic, w, text) => out.push({ key, text, w: w * (V.likes.includes(topic) ? 2 : 1) });
    const evs = (st.events || []).filter((e) => e.d >= day - recentDays);
    const last = (t, f) => { for (let i = evs.length - 1; i >= 0; i--) if (evs[i].t === t && (!f || f(evs[i]))) return evs[i]; return null; };
    const count = (t, f) => evs.filter((e) => e.t === t && (!f || f(e))).length;
    const clientName = (pj) => esc(String(pj.client || "").replace(/\s*\(.*\)\s*/, ""));
    const isMine = (pj) => pj && npc.clientKey && String(pj.client || "").indexOf(npc.clientKey) >= 0;

    /* ---------------- recent accomplishments ---------------- */
    const dl = last("deliver");
    if (dl) {
      const pj = ctx.projectById(dl.pid);
      if (pj && !pj.heritage) {
        const X = ACM.Text, q = dl.quality, T = (d) => esc(X[d](pj.title));
        if (isMine(pj)) add("dlv_mine_" + dl.pid + dl.d, "deliver", 5, pick([
          `I still can't stop admiring ${T("the")} you made me.${q === "Excellent" ? " Not a single flaw. I've checked!" : ""}`,
          `Everyone who visits asks about ${X.owned(pj.title) ? T("bare") : "my new " + T("bare")}. I tell them exactly who built it.`
        ], "dm"));
        else add("dlv_" + dl.pid + dl.d, "deliver", 3, pick([
          `Word around the village is you delivered ${T("a")} to ${clientName(pj)}.${q === "Excellent" ? " They say it's flawless." : q === "Rough" ? " Every maker has a rough one now and then. The next will be better." : ""}`,
          `${clientName(pj)} has been showing off ${T("that")} of yours.${q === "Excellent" ? " Fine work." : " You're building quite a name."}`
        ], "d"));
      }
    }
    const sf = last("safety");
    if (sf) {
      const p = (ACM.SAFETY || []).find((x) => x.id === sf.id), nm = p ? esc(p.name) : "safety";
      if (sf.ok) add("safe_ok_" + sf.id, "safety", 3, pick([
        `I heard you earned your ${nm} permit. Good. That's the kind of thing that keeps all ten fingers on your hands.`,
        `Congratulations on passing the ${nm} test! The machines respect people who respect them.`
      ], "s"));
      else add("safe_no_" + sf.id + sf.d, "safety", 3, `The ${nm} test is a tough one. Read over the tips and give it another go; nobody gets everything first time.`);
    }
    const ex = last("exam");
    if (ex) add("exam_" + ex.tier + ex.d, "learning", 3, ex.pass
      ? `I heard you passed the Tier ${ex.tier} trade exam. That's real knowledge, not just luck.`
      : `Tier ${ex.tier} exam didn't go your way? Study the questions you missed. You'll get it.`);
    const qOk = count("quiz", (e) => e.ok);
    if (qOk >= 3) add("quiz_" + day, "learning", 2, `You've been answering trade questions at the Blueprint Desk. ${qOk} right lately, I hear. Knowledge is the best tool in the shop.`);
    const ms = count("measure", (e) => e.ok);
    if (ms >= 3) add("meas_" + day, "measure", 2, `Somebody said your layout marks have been dead on. Measuring well is half of woodworking.`);
    const dz = last("design");
    if (dz) add("design_" + dz.d, "design", 3, `You designed a piece of your own from scratch? That's how real craftspeople are made.`);
    const ws = last("workshop");
    if (ws) {
      const a = (ACM.WORKSHOP_ADDITIONS || []).find((x) => x.id === ws.add);
      add("ws_" + ws.add, "workshop", 4, `The new ${a ? esc(a.name) : "machine bay"} on your workshop looks solid. Your grandparents would be proud to see that place growing again.`);
    }
    if (last("boat_built")) add("boat_built", "boat", npc.id === "doucet" ? 8 : 3, npc.id === "doucet"
      ? `That row boat rides the river like she was born there. You've made an old captain very happy.`
      : `I saw that row boat of yours out on the river. Captain Doucet hasn't stopped smiling since.`);
    const pl = count("plant");
    if (pl >= 2) add("plant_" + day, "plant", 2, `You've planted ${pl} saplings these past few days. The woods will thank you in a few seasons.`);
    const fl = count("fell");
    if (fl >= 3) add("fell_" + day, "fell", 2, `I can hear your axe ringing from here. ${fl} trees down lately! ${npc.id === "macleod" || npc.id === "routledge" ? "Remember to plant as many as you cut." : "Mind your energy."}`);
    const ml = last("mill");
    if (ml) add("mill_" + ml.d, "mill", 2, `You've been milling your own logs into boards. Nothing beats lumber you cut yourself.`);
    const fg = count("forage");
    if (fg >= 2) add("forage_" + day, "forage", 2, `You've been foraging, I hear. ${npc.id === "mateo" ? "If you ever have extra berries, I'll make room on the shelf." : "Fresh from the woods tastes best."}`);
    const sq = last("squirrel");
    if (sq) add("squirrel_" + sq.d, "squirrel", 3, last("squirrel_escape")
      ? `Is it true a giant squirrel chased you? And you got away! I'd have run too.`
      : `Everyone's talking about that giant squirrel. Are you all right?`);
    const fire = last("hazard", (e) => e.type === "sawdust_fire");
    if (fire) add("fire_" + fire.d, "safety", 4, fire.extinguisher
      ? `Heard about the sawdust fire. Good thing you had an extinguisher handy. Sweep up often!`
      : `A sawdust fire in your shop? Please, get a fire extinguisher from Seymour and keep the floor swept.`);
    const sty = last("story", (e) => e.ev === "piece" || e.ev === "tea");
    if (sty) add("story_" + sty.d, "people", 3, `People say you've been helping restore the old house, piece by piece. It means a lot to this village.`);
    const pk = last("perk", (e) => e.npc !== npc.id);
    if (pk) { const other = ctx.npcById(pk.npc); if (other) add("perk_" + pk.npc + pk.perk, "people", 2, `${esc(other.name)} tells me you two have become good friends. That's how a village is supposed to work.`); }
    /* village gossip: neighbours talk about each other's stories (village-stories.js) */
    const vf = st.flags || {}, arcB = (id) => ((st.arcs || {})[id] || {}).b || 0;
    const GOSSIP = [
      ["seymour", vf.seymourClinic, "Have you been to Seymour's Fix-It Clinic? I fixed my own drawer last Saturday. Felt like a genius."],
      ["seymour", !vf.seymourClinic && arcB("seymour") >= 1, "Seymour's been awfully quiet lately. I think that new MegaMart in New Minas has him worried."],
      ["clara", vf.prizeChowder, "Clara and her sister tied at the cook-off! Have you tried the Prize Chowder? Worth every penny."],
      ["clara", !vf.prizeChowder && arcB("clara") >= 1, "Clara's entering the Valley Chowder Cook-Off. Against her own sister, I hear!"],
      ["routledge", vf.jessPlan, "Routledge's daughter is selling his saplings online now. He tells everyone. Usually twice."],
      ["mateo", vf.farmersMarket, "The Saturday market's been a hit. Mateo sold out of eggs by nine o'clock."],
      ["mateo", !vf.farmersMarket && arcB("mateo") >= 1, "Mateo wants to start a farmers' market? Good for him. He'll have to speak at a council meeting, poor lad."],
      ["macleod", vf.macleodStays, "MacLeod turned down that job in Banff! The whole valley's relieved."],
      ["macleod", !vf.macleodStays && arcB("macleod") >= 1, "Is it true MacLeod got a job offer out west? I'd hate to lose our ranger."],
      ["alverez", vf.schoolSaved, "The school's staying open! Dr. Alverez says it was the bookcase that won them over."],
      ["alverez", !vf.schoolSaved && arcB("alverez") >= 1, "They want to close our school and bus the children to Wolfville? Not without a fight, they won't."],
      ["doucet", vf.brothers, "Did you see Captain Doucet and his brother rowing on the river? Two old sailors, laughing like boys."],
      ["gable", vf.sundayPie, "Mrs. Gable's been humming all week. Something's put a spring in her step."],
      ["capesplit", vf.capeSplitTrust, "The Cape Split trail belongs to all of us now, thanks to you. I'm walking it this Sunday."],
      ["capesplit", vf.tookThorne && !vf.capeSplitTrust, "I heard you took that developer's money to build a gate sign. I hope you know what you're doing."],
      ["capesplit", !vf.capeSplitTrust && arcB("capesplit") >= 1, "Some fellow from Halifax wants to put a gate across the Cape Split trail. Have you heard about the petition?"]
    ];
    GOSSIP.forEach(([who, on, text], i) => { if (on && who !== npc.id) add("gossip_" + who + i, "people", 2, esc(text)); });
    if (st.stars >= 2 && st.stars < 2.15) add("stars2", "deliver", 2, `A two-star rating already? You're going places.`);
    if (st.stars >= 3 && st.stars < 3.15) add("stars3", "deliver", 3, `Three stars! People drive in from the next town to ask about your work.`);

    /* ---------------- the voyage to Cape Split ---------------- */
    if (st.saltwater === day) {
      const SALT = {
        clara: "Why do you smell like the sea? And your shirt's damp! Sit by the stove and I'll bring you something hot.",
        doucet: "Your boat was tied at the dock this morning with salt drying on her oars. River water doesn't do that, you know. Some trips you only half remember.",
        seymour: "You smell like low tide, friend. Been somewhere I should know about?",
        mateo: "Is that... sea salt on your sleeve? We're a long way from the shore here.",
        macleod: "Cape Split at sunset. You went out there, didn't you? I can see it on your face.",
        routledge: "Your boots are white with salt. That's not from any river I know.",
        alverez: "You look like someone who's been somewhere wonderful and isn't sure it was real. I know that look.",
        gable: "Goodness, you're damp through! Have you been out on the water, dear?"
      };
      if (SALT[npc.id]) add("salt_" + day, "people", 12, SALT[npc.id]);
    } else if (npc.id === "doucet" && st.boat && !st.voyage && h >= 6) {
      add("voyage_hint", "boat", 10, "The tide turns hard at Cape Split around sunset. Push off from your dock and let the river carry you to the bay. Don't fight her. You'll see what I mean.");
    } else if (npc.id === "doucet" && st.voyage && day - st.voyage.day <= 3) {
      add("voyage_after_" + st.voyage.day, "boat", 4, "Dreams of the sea, eh? I had them for forty years. Some of them were true.");
    }

    /* ---------------- the ghost in the burned house ---------------- */
    const G = GHOST[npc.id];
    if (G) {
      const stg = (st.story && st.story.stage) || 0, phase = stg >= 5 ? "late" : stg >= 2 ? "mid" : "early";
      G[phase].forEach((line, i) => add("ghost_" + npc.id + "_" + phase + i, "people", 3, line));
    }

    /* ---------------- what's happening ---------------- */
    const w = st.weather;
    if (w === "Rain") add("w_rain_" + day, "weather", 1, pick([`Rainy day. Good for the saplings, bad for drying lumber. Keep your boards under cover.`, `Listen to that rain. A fine day to be inside sharpening something.`], "r"));
    else if (w === "Snow") add("w_snow_" + day, "weather", 1, `Snow again! Watch your footing near the river, and keep your shop warm so the glue sets.`);
    else if (w === "Breezy") add("w_wind_" + day, "weather", 1, `Breezy one today. ${npc.id === "doucet" ? "Good sailing wind, that." : "Hold on to your hat."}`);
    if (day % 4 === 1 && day > 1) add("season_" + day, "season", 2, `First day of ${esc(st.season)}! ${{ Spring: "Everything's waking up.", Summer: "Long days for long projects.", Autumn: "The maples are putting on a show.", Winter: "Time to stack the firewood." }[st.season] || ""}`);
    if ((st.timeMin || 0) >= 1140) add("late_" + day, "energy", 1, `Working late again? Get some rest. Tired hands make mistakes.`);
    if ((st.energy || 150) < 40) add("tired_" + day, "energy", 2, `You look worn out. ${npc.id === "clara" ? "Sit down, I'll bring you a bowl of chowder." : "Get something to eat at Clara's before you touch a saw."}`);

    /* ---------------- upcoming goals ---------------- */
    const mi = ctx.mission && ctx.mission();
    if (mi && mi.key === "job" && mi.job && !mi.job.heritage) {
      const X = ACM.Text, T = (d) => esc(X[d](mi.job.title));
      if (mi.missingTool) {
        const tn = ((ACM.TOOLS || []).find((x) => x.id === mi.missingTool) || {}).name || "tool";
        add("need_tool_" + mi.missingTool, "tools", 3, npc.id === "seymour"
          ? `For ${T("that")} you'll need ${esc(X.a(tn))}. I've got one on the shelf with your name on it.`
          : `Seymour's the one to see about ${esc(X.a(tn))} for ${T("that")}.`);
      } else add("job_" + mi.job.id, "build", 2, isMine(mi.job)
        ? `How ${X.isAre(mi.job.title) === "are" ? "are" : "is"} ${T("my")} coming along? No rush. I'd rather have it right than fast.`
        : pick([`How ${X.isAre(mi.job.title)} ${T("the")} for ${clientName(mi.job)} coming? ${stripTags(mi.html).replace(/^.*Next:\s*/, "Next up, ").replace(/\.$/, ".")}`, `Still working on ${T("that")}? Measure twice, cut once.`], "j"));
    } else if (mi && mi.key === "hand" && mi.job && !mi.job.heritage) {
      const X = ACM.Text, T = (d) => esc(X[d](mi.job.title));
      add("hand_" + mi.job.id, "deliver", 4, isMine(mi.job)
        ? `Is that ${T("my")} I see? I've been looking forward to it!`
        : `I heard ${T("your")} ${X.isAre(mi.job.title)} finished. Don't keep ${clientName(mi.job)} waiting!`);
    } else if (mi && mi.key === "boat") add("goal_boat", "boat", npc.id === "doucet" ? 6 : 2, npc.id === "doucet"
      ? `Now that your rating's up, I've been meaning to ask you something. Chat with me a while.`
      : `Captain Doucet's been hoping someone would build him a row boat. You should go and talk to him.`);
    else if (mi && mi.key === "board") add("goal_board_" + day, "deliver", 1, mi.npc && mi.npc !== npc.id ? `I heard ${esc((ctx.npcById(mi.npc) || { name: "someone" }).name)} could use a woodworker. You should go and have a chat.` : `Keep chatting with folks around the village. Somebody always needs something built.`);
    else if (mi && mi.key === "story") add("goal_story", "people", 2, `The old house is waiting for you, you know. One careful piece at a time.`);
    // machines owned without the permit to use them
    if (ctx.permitsNeeded) for (const tid of st.ownedTools || []) {
      const need = ctx.permitsNeeded(tid);
      if (need && need.length) {
        const tn = ((ACM.TOOLS || []).find((x) => x.id === tid) || {}).name || "machine";
        add("permit_" + tid, "safety", 3, `You've got ${esc(ACM.Text.a(tn))} but no ${esc(need[need.length - 1])} permit yet. Take the safety test before you switch it on.`);
        break;
      }
    }
    const nextBay = (ACM.WORKSHOP_ADDITIONS || []).find((a) => !(st.workshop || {})[a.id] && (!a.needs || (st.workshop || {})[a.needs]));
    if (nextBay && st.cash >= nextBay.cost && st.stars >= nextBay.stars) add("bay_" + nextBay.id, "workshop", 2, `You've got the cash and the reputation for the ${esc(nextBay.name)} now. More room, more machines!`);
    const tier = ACM.tierFor(st.stars), nextAt = tier < 5 ? ACM.TIER_STARS[tier + 1] : 5;
    if (tier < 5 && nextAt - st.stars <= 0.3) add("tier_" + tier, "deliver", 2, `You're only ${(nextAt - st.stars).toFixed(2)} stars from Tier ${tier + 1} commissions. One more good job should do it.`);

    // close friends sometimes open with a warm word, and sign off in their own way
    if (h >= 8) out.forEach((c, i) => { if ((hashStr(c.key + day) & 3) === 0) c.text = pick(V.warm, "w" + i) + " " + c.text; else if ((hashStr(c.key) & 7) === 1 && V.close) c.text += " " + V.close; });
    return out;
  }

  /* everyday small talk between friends when there's no particular news: varies with season and time of day */
  const IDLE = {
    seymour: ["Sold three hammers this morning. Folks are fixing things again; I like to see it.", "I sharpened every plane in the shop yesterday. Couldn't help myself.", "If you ever want a second opinion on a cut, you know where I am."],
    routledge: ["The mill's been humming all day. Good sound, that.", "I counted the rings on a stump this morning: ninety-one. Older than me, barely.", "Walnut's my favourite to saw. Smells like a pantry."],
    clara: ["The lunch rush was wild today. Everyone wanted chowder.", "I'm trying a new blueberry scone. You'll be my taste tester.", "This café hears every bit of news in the village. Ask me anything."],
    mateo: ["The cod came in fresh this morning. Best catch all week.", "I rearranged the shelves again. Don't tell anyone, it's a hobby.", "A good grocer knows everybody's order. Yours is coming along."],
    macleod: ["Saw a heron on the creek at dawn. Stood there like a statue.", "The trails are in good shape. A few more saplings by the bridge would be nice.", "Quiet in the woods today. Just the wind and the woodpeckers."],
    alverez: ["The children built paper bridges today. Two held a full textbook!", "I'm marking tests tonight. Wish me luck.", "Every good question deserves a careful answer. Same with every good board."],
    doucet: ["River's running high. Reminds me of the Bay of Fundy tides.", "I patched a net this morning. Old hands still remember.", "A calm day on the water is worth a week ashore."],
    gable: ["The orchard bees are busy today. So am I, it seems.", "I made a pie this morning. There might be a slice with your name on it.", "Prune in winter, pick in autumn. The trees keep better time than any clock."]
  };
  const SEASONAL = { Spring: "Everything's coming up green this week.", Summer: "Long evenings this time of year. Good for working late.", Autumn: "The leaves are turning faster than I can sweep them.", Winter: "Cold one. Keep the stove going in your shop." };
  function idle(npc, ctx) {
    const st = ctx.state, out = (IDLE[npc.id] || []).slice();
    if (SEASONAL[st.season]) out.push(SEASONAL[st.season]);
    out.push((st.timeMin || 0) < 600 ? "Early start today? Good. The best work happens in the morning." : (st.timeMin || 0) >= 1080 ? "Nearly evening. Don't forget to eat something." : "Nice to take a break and chat in the middle of the day.");
    return out;
  }

  /* greetings that warm up with the friendship */
  function greeting(npc, ctx, again) {
    const h = ctx.hearts, nm = ctx.esc(ctx.state.shopName || "friend"), V = VOICE[npc.id] || { warm: ["Good to see you."] };
    const day = ctx.state.dayCount || 1, k = Math.abs(hashStr(npc.id + day + (again ? "a" : "")));
    if (again) return h >= 6 ? ["Back so soon? I'm glad.", "Twice in one day! What else is new?", "Come to chat some more?"][k % 3] : "Good to see you again. Anything I can do for you?";
    if (h >= 8) return [V.warm[k % V.warm.length], `${nm}! Come in, come in.`, `Always a pleasure, ${nm}.`][k % 3];
    if (h >= 6) return [`Good to see you, ${nm}!`, `Well hello, ${nm}. How's the shop?`, `${nm}! What have you been up to?`][k % 3];
    if (h >= 3) return [`Hello again, ${nm}.`, `Good day, ${nm}.`, `Ah, ${nm}. How are things?`][k % 3];
    return "Hello again, " + nm + ".";
  }

  function firstName(npc) { return String(npc.name || ""); }   // whole name: "Mrs. Gable", never just "Gable"
  function stripTags(h) { return String(h || "").replace(/<[^>]+>/g, ""); }
  function hashStr(s) { let x = 0; for (let i = 0; i < s.length; i++) x = (Math.imul(x, 31) + s.charCodeAt(i)) | 0; return x; }

  return { candidates, greeting, idle, VOICE };
})();
