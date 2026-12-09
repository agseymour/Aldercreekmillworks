window.ACM = window.ACM || {};

/**
 * Village stories: each neighbour has a life of their own. As a friendship grows (4, 6 and 8 hearts) they share
 * a worry, ask for a small favour, and later tell you how it turned out. A village-wide story runs alongside:
 * a developer wants to buy the Cape Split trailhead, and it's settled at a Village Meeting in the Town Hall.
 *
 * A story beat shows as a gold card on the neighbour's window ("has something on their mind"). Beats:
 *   h       hearts needed (village stories use a gate() instead)
 *   scene   what they say (a line "Name: text" is spoken by someone else; functions get the state)
 *   choices optional: [{ label, say, reward }]: the player answers, and the answer can change things
 *   task    optional: what has to happen before the next part:
 *             items  { any: [ids], n, label }  handed over (boards, logs or food)
 *             plant  { n }                     saplings planted from now on
 *             built  { any: [pids] }           any of these commissions delivered (ever)
 *             talk   { npc, ask, line }        carry word to another neighbour (their window gets the card)
 *             sign   { npcs, n }              petition signatures from neighbours
 *             meeting {}                      the Village Meeting at the Town Hall (after 3 PM)
 *   done    what they say when the task is finished
 *   reward  { pts, cash, flag, stars, food: [id, n], saplings: [id, n], logs: [type, n], friends: { id: pts } }
 * One beat per neighbour per day, so stories unfold over several visits.
 *
 * Also here:
 *   - building permits from Captain Doucet's desk at the Town Hall (projects with a `permit`)
 *   - Ranger MacLeod's weekly forest task at the Parks Office
 * state.arcs = { npcId: { b, st, base, talked, day } }, state.permits = { pid: day }, state.flags = {},
 * state.petition = [npcIds], state.ranger = { week, i, base, done }
 */
ACM.Stories = (function () {
  const G = () => ACM.Game, S = () => ACM.Game.state;
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const npcName = (id) => ((ACM.NPCS || []).find((n) => n.id === id) || { name: id }).name;
  const hearts = (id) => ACM.NPC_HELPERS.heartsFor(((S().rel || {})[id] || {}).pts);
  const flag = (k) => !!(S().flags || {})[k];
  const nellKnown = () => !!(ACM.Story && ACM.Story.ghostKnown && ACM.Story.ghostKnown(G()));

  // ------------------------------------------------------------------ the stories
  const ARCS = {
    seymour: { title: "Shop Local", beats: [
      { h: 4, scene: [
        "Seymour is staring at a glossy flyer on the counter: MEGAMART HARDWARE, GRAND OPENING IN NEW MINAS.",
        "\"Forty thousand square feet, they say. A whole aisle just for screws.\" He folds it in half, then in half again. \"Sales were down a third last month. But never you mind that. I'll manage. I always have.\""],
        choices: [
          { label: "\"People come here for you, not the screws.\"", say: "\"Hah. Kind of you. Doesn't pay the light bill, though.\" He smooths the flyer flat again, but he's smiling a little." },
          { label: "\"What would bring people back in?\"", say: "\"Now there's a question.\" He taps the counter. \"Folks don't know how to fix things anymore. Maybe I should teach them...\"" }] },
      { h: 6, scene: [
        "\"I've decided. Saturday mornings, right here: Seymour's Fix-It Clinic. Bring your broken chair, your dull chisel, your wobbly table, and I'll show you how to fix it yourself.\"",
        "\"I need a demonstration bench for it. Could you bring me three boards? Pine, spruce or cedar, nothing fancy.\""],
        task: { kind: "items", any: ["pine_s4s", "spf_s4s", "cedar_s4s"], n: 3, label: "Bring Seymour 3 softwood boards (pine, SPF or cedar) for the clinic bench" },
        done: ["He runs a hand along the boards and nods. \"Straight and clean. The clinic opens Saturday. Spread the word, would you?\""],
        reward: { pts: 40, cash: 30 } },
      { h: 8, scene: [
        "The shop is busy. Mrs. Gable is gluing a chair rung at the demo bench and two children are learning to sharpen a plane iron.",
        "\"You'll never guess who came to the clinic. The manager of the MegaMart! Said his staff can't answer half the questions they get. He wants me to train them.\" Seymour laughs until he has to wipe his glasses.",
        "\"Turns out folks don't want cheaper. They want someone who knows their name. From now on, sharpening's half price for you. Clinic rules.\""],
        reward: { pts: 40, flag: "seymourClinic" } }
    ] },

    routledge: { title: "Who Takes the Mill?", beats: [
      { h: 4, scene: [
        "Routledge sits on the log deck with his thermos, looking at the big saw.",
        "\"My daughter Jess phoned last night. She's a software engineer in Halifax, very clever. I asked, the way I always do, if she'd ever want the mill.\" He shakes his head. \"Same answer. Not her life.\"",
        "\"I'm sixty-eight. My father ran this mill, and his father. I don't know who runs it after me.\""] },
      { h: 6, scene: [
        "\"Jess is coming up for the weekend! I want to show her the mill the way I see it, not just a lot of noise and sawdust.\"",
        "\"Bring me three logs, any kind. I'll let her run them through with me, the way my father did with me.\""],
        task: { kind: "items", any: ["log:pine", "log:cedar", "log:birch", "log:oak", "log:maple", "log:cherry", "log:walnut"], n: 3, label: "Bring Routledge 3 logs (any kind) for Jess's first day on the saw" },
        done: ["\"She sawed every one of them herself. And then she asked how much we charge for saplings and why we don't sell them online.\" He looks amazed. \"She's got ideas.\""],
        reward: { pts: 40, cash: 25 } },
      { h: 8, scene: [
        "\"Jess has a plan. She'll run the nursery's orders online from Halifax: saplings shipped all over the province. She comes up one weekend a month to learn the mill. Bit by bit.\"",
        "\"I won't need to sell to strangers after all. And you,\" he points his thermos at you, \"get first pick of every special log that comes through here. Starting with these.\""],
        reward: { pts: 40, logs: ["walnut", 2], flag: "jessPlan" } }
    ] },

    clara: { title: "The Chowder Cook-Off", beats: [
      { h: 4, scene: [
        "Clara is reading an entry form for the Valley Chowder Cook-Off in Kentville, and frowning at it.",
        "\"My sister Rosalie enters every year. She runs a restaurant in Digby.\" She sets the form down. \"We haven't spoken in six years. We argued over Mom's recipe card: who got to keep it. Silly, isn't it? A card.\"",
        "\"This year I'm entering too. Let her see what I can do without it.\""] },
      { h: 6, scene: [
        "\"Test batch number nine. Still not right. It needs something earthy, something from these woods.\"",
        "\"Could you bring me two of something wild? Morels or chanterelles if they're in season. Or smoked herring, if the woods are bare.\""],
        task: { kind: "items", any: ["chanterelle", "morel", "herring"], n: 2, label: "Bring Clara 2 morels, chanterelles or smoked herring for her test chowder" },
        done: ["She tastes. She closes her eyes. \"That's it. That's the one.\" Then, quietly: \"It tastes like Mom's.\""],
        reward: { pts: 40, cash: 20 } },
      { h: 8, scene: [
        "\"You won't believe it. Rosalie and I tied for first place. The judges couldn't pick.\"",
        "\"Afterwards she came over and said, 'Yours has mushrooms. Mom never thought of that.' And I said, 'Yours has smoked paprika. Neither did she.' Then we laughed until we cried.\"",
        "\"We're putting both recipes together, and it's going on the menu. Clara's Prize Chowder. Your first bowl's waiting.\""],
        reward: { pts: 40, flag: "prizeChowder" } }
    ] },

    mateo: { title: "Market Day", beats: [
      { h: 4, scene: [
        "\"Can I tell you something? I want to start a Saturday farmers' market in the town square. Local honey, eggs, Mrs. Gable's apples, your bowls and boxes. Every Saturday, all summer.\"",
        "He scuffs his shoe. \"But you have to ask the Village Council, and stand up at a meeting, and talk. In front of everyone. I get nervous just ordering at the café.\""] },
      { h: 6, scene: [
        "\"Would you do me a favour? Ask Captain Doucet at the Town Hall to put the market on the council agenda. If he says it's a good idea, maybe I won't be so scared.\""],
        task: { kind: "talk", npc: "doucet", ask: "Mateo hopes the council will consider a Saturday farmers' market",
          line: "\"A farmers' market? In my square? Hah! It's about time somebody asked. Tell the lad it's on the agenda, and he's to come and speak for it himself. I'll be right there beside him.\"",
          label: "Ask Captain Doucet (Town Hall) to put Mateo's farmers' market on the council agenda" },
        done: ["\"He said yes? He said I should speak?\" Mateo goes pale, then grins. \"Okay. Okay! I can do this. I'll practise on the cabbages.\""],
        reward: { pts: 40, friends: { doucet: 15 } } },
      { h: 8, scene: [
        "\"I did it. I stood up and talked for four whole minutes. My voice only cracked twice.\"",
        "\"The council voted yes: Saturday market, all summer, right in the square. Mrs. Gable already booked a table for her pies.\" He's beaming. \"Thank you for pushing me. Gently.\""],
        reward: { pts: 40, cash: 40, flag: "farmersMarket" } }
    ] },

    macleod: { title: "The Banff Letter", beats: [
      { h: 4, scene: [
        "MacLeod has a letter on the map table with the Parks Canada beaver on the letterhead.",
        "\"Banff National Park. Senior ranger. Mountains, elk, glaciers. It's the job I wanted when I was your age.\" MacLeod folds the letter carefully. \"They want an answer by spring.\"",
        "\"I don't know. Who'd look after this place?\""] },
      { h: 6, scene: [
        "\"I keep thinking about it. Maybe this valley would be fine without me. Prove me wrong, would you? Plant three trees this week. Show me somebody here cares about the forest as much as I do.\""],
        task: { kind: "plant", n: 3, label: "Plant 3 saplings to show MacLeod the forest is in good hands" },
        done: ["MacLeod walks your new saplings with you, kneeling to check each one. \"Good spacing. Good depth.\" MacLeod is quiet for a moment. \"This place has a way of holding on to people.\""],
        reward: { pts: 40, cash: 25 } },
      { h: 8, scene: [
        "\"I wrote back to Banff. I said no.\"",
        "\"The mountains will be there. But somebody has to keep an eye on Blomidon. And on you.\" MacLeod smiles. \"Here: walnut saplings from the provincial nursery. Plant them somewhere your grandchildren will find them.\""],
        reward: { pts: 40, saplings: ["sapling_walnut", 2], flag: "macleodStays" } }
    ] },

    alverez: { title: "Save the Schoolhouse", beats: [
      { h: 4, scene: [
        "Dr. Alverez is grading papers, but her pen hasn't moved in a while.",
        "\"The regional school board wants to close Blomidon School next year and bus the children to Wolfville. Forty minutes each way. They say we're too small to be worth it.\"",
        "\"This school has been here a hundred years. Your grandmother taught here. I am not letting it go without a fight.\""] },
      { h: 6, scene: [
        "\"I'm putting together a report for the school board: everything that makes this school worth keeping. I want to show them what the community has built for it.\"",
        "\"If you've made something for the school, a bookcase or the toy puzzles, it goes in the report with a photograph.\""],
        task: { kind: "built", any: ["side_2_bookshelf", "side_2_toys"], label: "Build the classroom bookcase or the tide-pool puzzles for the school (ask Dr. Alverez)" },
        done: ["\"Perfect. A photo of the children using it goes on page one.\" She clips it into a thick binder. \"Let's see them call us 'not worth it' now.\""],
        reward: { pts: 40, cash: 30 } },
      { h: 8, scene: [
        "\"The board visited yesterday. They saw the bookcase, the puzzles, the children reading in the window seat. One of them asked who built it all.\"",
        "\"Blomidon School stays open. Ten more years, guaranteed.\" She takes off her glasses. \"Your grandmother would have been so proud of you.\""],
        reward: { pts: 40, stars: 0.05, flag: "schoolSaved" } }
    ] },

    doucet: { title: "Brothers", beats: [
      { h: 4, scene: [
        "Captain Doucet has an old photograph out on his desk: two young men on the deck of a fishing boat, squinting in the sun.",
        "\"My brother Rémi. That's the Marie-Ange, our father's boat. We lost her in a nor'easter in '82. Nobody was hurt, thank God. But each of us said it was the other's fault.\"",
        "\"He's in Yarmouth. Forty years, and we haven't said one word to each other.\""] },
      { h: 6, scene: [
        "\"I've been thinking. If I had a boat again, a little one, I'd row her down to Yarmouth myself and knock on his door. Or I'd at least have a reason to write to him.\""],
        task: { kind: "built", any: ["boat_rowboat"], label: "Build Captain Doucet his cedar row boat" },
        done: ["Doucet runs his hand along the gunwale of the row boat you built. \"I'm naming her Marie-Ange II.\" He pulls out paper and a pen. \"Time I wrote that letter.\""],
        reward: { pts: 40, cash: 30 } },
      { h: 8, scene: [
        "\"He came. Rémi came, on the bus from Yarmouth, with a bag of his wife's fudge and the worst hat you've ever seen.\"",
        "\"We rowed the Marie-Ange II out on the river, both of us at the oars, and neither of us mentioned 1982 once.\" He blinks hard. \"Forty years. All it took was a boat and a letter. Don't you wait forty years for anything, you hear?\""],
        reward: { pts: 40, food: ["maple_fudge", 3], flag: "brothers" } }
    ] },

    gable: { title: "The Sunday Pie", beats: [
      { h: 4, scene: [
        "Mrs. Gable is up a ladder in the orchard, which you're fairly sure she shouldn't be.",
        "\"Harold built this ladder the year we married. He passed three winters ago.\" She climbs down slowly. \"The orchard's a lot of work for one. But the apples don't care who picks them, and I don't like an empty house much.\""] },
      { h: 6, scene: [
        "\"You've heard the village gossip, I expect: somebody leaves a pie on the old burned house's gatepost every Sunday, and it's always gone by morning.\" She looks very interested in her teacup. \"Mateo has some theory about it. Silly boy.\""],
        task: { kind: "talk", npc: "mateo", ask: "Ask Mateo what he knows about the Sunday pie",
          line: "\"The pie on the gatepost? Okay, between us: it's always apple, it's always on Mrs. Gable's blue-rimmed plate, and the plate is always back on her porch by Monday. I'm a grocer. I notice plates.\"",
          label: "Ask Mateo what he knows about the Sunday pie on the old gatepost" },
        done: ["You mention the blue-rimmed plate. Mrs. Gable goes pink to the ears. \"That Mateo. Well. Come back another day and I'll tell you properly. I'll need to put the kettle on for it.\""],
        reward: { pts: 30 } },
      { h: 8, scene: [
        "\"Your grandmother was my best friend for fifty years. Every Sunday we had pie on her porch: her rhubarb, my apple. We argued about which was better every single week.\"",
        "\"After the fire, I couldn't stop. So I kept bringing it. And somebody keeps eating it.\" She squeezes your hand.",
        (s) => (nellKnown() ? "\"You've met her, haven't you? I can see it in your face. Tell her... tell her apple's still better.\"" : "\"Silly old woman, talking to an empty porch. But I like to think somebody's there.\""),
        "She presses two pies wrapped in tea towels into your arms. \"One for you, and one for the gatepost. You'll know what to do.\""],
        reward: { pts: 40, food: ["apple_pie", 2], flag: "sundayPie" } }
    ] }
  };

  /* the village story: a developer and the Cape Split trailhead, settled at a Village Meeting */
  const VILLAGE = { id: "capesplit", owner: "doucet", title: "The Cape Split Trailhead",
    gate: (s) => (s.stars || 0) >= 2 && (s.completedProjectIds || []).includes("anchor_1_kiosk"),
    beats: [
      { scene: [
        "Captain Doucet hands you a letter on thick cream paper. BAYVIEW DEVELOPMENTS LTD., Halifax.",
        "\"A Mr. Desmond Thorne wants to buy the old Harding lot at the Cape Split trailhead. He'd build a resort: forty rooms, a marina, a spa. And a gate across the trail. 'Guests only', he says. Very politely.\"",
        "\"There's a second letter. Addressed to you.\" Thorne offers you $200 to build a sign for the new gate: PRIVATE TRAIL, RESORT GUESTS ONLY."],
        choices: [
          { label: "Turn Mr. Thorne down", say: "Doucet nods slowly. \"Good. That trail has been open to everyone for a hundred years. Your grandfather would have said the same.\"", reward: { friends: { macleod: 30, doucet: 20 }, flag: "refusedThorne" } },
          { label: "Take the $200 job", say: "Doucet's face doesn't change, but he's quiet for a long moment. \"Your choice. Money's money. But this village will remember who built that sign.\"", reward: { cash: 200, friends: { macleod: -60, gable: -30, doucet: -20 }, flag: "tookThorne" } }] },
      { scene: [
        "\"Here's the thing. The Harding lot is for sale, but the Village has first right of refusal: if enough of us ask, the Council can turn the trailhead into a community trust instead. Nobody can sell it then, ever.\"",
        "\"I need a petition. Five signatures from neighbours, and it goes on the agenda. Will you go door to door?\""],
        task: { kind: "sign", npcs: ["clara", "mateo", "gable", "macleod", "alverez", "seymour", "routledge"], n: 5, label: "Collect 5 neighbours' signatures on the Cape Split petition" },
        done: ["Doucet counts the signatures twice. \"That's enough. The Village Meeting is set. Come to the Town Hall any afternoon from 3 o'clock, and we'll settle this.\""],
        reward: { pts: 30 } },
      { scene: [], task: { kind: "meeting", label: "Go to the Village Meeting at the Town Hall (any day after 3 PM) and speak for the trail" },
        reward: { pts: 40, stars: 0.1, flag: "capeSplitTrust", friends: { macleod: 30, gable: 20, mateo: 20, clara: 20 } } }
    ] };

  // the Village Meeting, built from what happened along the way
  function meetingScene() {
    const s = S(), signed = (s.petition || []).map(npcName);
    const L = [
      "The Town Hall is packed. Every folding chair is taken and children sit cross-legged on the rug. Captain Doucet bangs the gavel.",
      "Doucet: \"This meeting of the Blomidon Village Council will come to order. First item: the Harding lot at the Cape Split trailhead.\"",
      "Mr. Thorne stands up in a very good suit. \"Friends, Bayview Developments offers jobs, tourism and a beautiful resort. We'd only ask that the trail beyond our gate be kept for our guests. It's a small thing.\"",
      "MacLeod: \"It's not a small thing. That trail belongs to everyone who's ever walked it. School groups. Families. My grandmother.\"",
      `Doucet: "We have a petition, signed by ${signed.length ? signed.join(", ") : "your neighbours"}. ${esc(s.shopName || "Our woodworker")} brought it door to door."`
    ];
    if (flag("tookThorne")) L.push("Mr. Thorne holds up a sketch of the gate sign. \"Even your own woodworker took the job.\" Some heads turn toward you. You stand up and say you were wrong to take it, and that you won't build it. The room goes quiet, then someone starts clapping.");
    else L.push("Mr. Thorne turns to you. \"I made you a generous offer.\" You stand up and tell the room why you turned it down: the trail was here before any of you, and it should be here after.");
    if (flag("farmersMarket") || (s.arcs && s.arcs.mateo && s.arcs.mateo.b >= 2)) L.push("Mateo stands, knees shaking. \"A trail full of hikers is good for the market too. They buy apples. Lots of apples.\" Laughter.");
    if (flag("schoolSaved") || (s.arcs && s.arcs.alverez && s.arcs.alverez.b >= 2)) L.push("Dr. Alverez: \"My students learn about tide pools and eagles on that trail every spring. You can't teach that from a textbook.\"");
    L.push("Doucet: \"All in favour of making the Cape Split trailhead a community trust, open to everyone, forever?\" Nearly every hand in the room goes up.");
    L.push("Mr. Thorne sighs, then, to everyone's surprise, smiles. \"I know when I'm beaten. You're lucky to have a place like this. Perhaps a small inn in Wolfville instead.\" He shakes Doucet's hand on his way out.");
    L.push("Doucet: \"Motion carried. The trailhead is ours, all of ours. Now, the trail itself is in a sorry state: washed-out stairs, rotten bridges. Restoring it will take money. A Trail Fund. Someday.\" He looks right at you.");
    return L;
  }

  // ------------------------------------------------------------------ state
  function ensure() {
    const s = S();
    if (!s.arcs || typeof s.arcs !== "object") s.arcs = {};
    if (!s.flags || typeof s.flags !== "object") s.flags = {};
    if (!s.permits || typeof s.permits !== "object") s.permits = {};
    if (!Array.isArray(s.petition)) s.petition = [];
    if (!s.stats) s.stats = {};
    return s;
  }
  const arcOf = (key) => (key === VILLAGE.id ? VILLAGE : ARCS[key] ? Object.assign({ owner: key }, ARCS[key]) : null);
  const stOf = (key) => { const s = ensure(); return s.arcs[key] || (s.arcs[key] = { b: 0, st: "", day: 0 }); };
  const beatOf = (key) => { const a = arcOf(key), st = stOf(key); return a && a.beats[st.b] || null; };
  const allKeys = () => Object.keys(ARCS).concat([VILLAGE.id]);

  /** may this beat start now? */
  function ready(key) {
    const a = arcOf(key), st = stOf(key), beat = beatOf(key), s = S();
    if (!beat || st.st === "task") return false;
    if (st.day === s.dayCount && st.b > 0) return false;                  // one step of a story per day
    if (key === VILLAGE.id) return a.gate(s) && hearts(a.owner) >= 2;
    return hearts(a.owner) >= beat.h;
  }

  // ------------------------------------------------------------------ tasks
  const pantryCount = (id) => ((S().pantry || {})[id] || []).reduce((t, b) => t + b.n, 0);
  function haveItem(id) {
    const s = S();
    if (id.indexOf("log:") === 0) return (s.logs || {})[id.slice(4)] || 0;
    if (ACM.FOODS && ACM.FOODS[id]) return pantryCount(id);
    return (s.lumberStock || {})[id] || 0;
  }
  function takeItem(id) {
    const s = S();
    if (id.indexOf("log:") === 0) { s.logs[id.slice(4)]--; return; }
    if (ACM.FOODS && ACM.FOODS[id]) {
      const bs = (s.pantry[id] || []).filter((b) => b.n > 0).sort((a, b) => a.d - b.d);
      if (bs[0]) bs[0].n--;
      s.pantry[id] = (s.pantry[id] || []).filter((b) => b.n > 0);
      return;
    }
    s.lumberStock[id]--;
  }
  function itemName(id) {
    if (id.indexOf("log:") === 0) return ((ACM.LOGS || {})[id.slice(4)] || { name: id }).name + " log";
    if (ACM.FOODS && ACM.FOODS[id]) return ACM.FOODS[id].name;
    return ((ACM.LUMBER || []).find((l) => l.id === id) || { name: id }).name;
  }
  /** { have, need, ok } for the task in progress */
  function progress(key) {
    const beat = beatOf(key), st = stOf(key), s = S(), t = beat && beat.task;
    if (!t) return { ok: true, have: 0, need: 0 };
    if (t.kind === "items") { const have = t.any.reduce((a, id) => a + haveItem(id), 0); return { have: Math.min(have, t.n), need: t.n, ok: have >= t.n }; }
    if (t.kind === "plant") { const have = Math.max(0, (s.stats.planted || 0) - (st.base || 0)); return { have: Math.min(have, t.n), need: t.n, ok: have >= t.n }; }
    if (t.kind === "built") { const ok = t.any.some((p) => (s.completedProjectIds || []).includes(p)); return { have: ok ? 1 : 0, need: 1, ok }; }
    if (t.kind === "talk") return { have: st.talked ? 1 : 0, need: 1, ok: !!st.talked };
    if (t.kind === "sign") { const have = s.petition.length; return { have: Math.min(have, t.n), need: t.n, ok: have >= t.n }; }
    if (t.kind === "meeting") return { have: 0, need: 1, ok: false };
    return { have: 0, need: 1, ok: false };
  }

  // ------------------------------------------------------------------ rewards
  function give(r, owner) {
    if (!r) return [];
    const s = ensure(), notes = [];
    if (r.pts && owner) G().addFriend(owner, r.pts, { bonus: true });
    if (r.cash) { s.cash = Math.max(0, s.cash + r.cash); notes.push((r.cash > 0 ? "+$" : "-$") + Math.abs(r.cash)); }
    if (r.stars) { s.stars = Math.min(5, s.stars + r.stars); notes.push("+" + r.stars + "★"); }
    if (r.flag) s.flags[r.flag] = s.dayCount;
    if (r.friends) Object.entries(r.friends).forEach(([id, p]) => { G().addFriend(id, p, { bonus: true }); notes.push(`${npcName(id)} ${p > 0 ? "+" : ""}${p} friendship`); });
    if (r.food) { const [id, n] = r.food; s.pantry = s.pantry || {}; (s.pantry[id] = s.pantry[id] || []).push({ d: s.dayCount, n }); notes.push(`${n} × ${itemName(id)}`); }
    if (r.saplings) { const [id, n] = r.saplings; s.saplingBag = s.saplingBag || {}; s.saplingBag[id] = (s.saplingBag[id] || 0) + n; notes.push(`${n} × ${((ACM.SAPLINGS || []).find((x) => x.id === id) || { species: "tree" }).species} sapling`); }
    if (r.logs) { const [t, n] = r.logs; s.logs[t] = (s.logs[t] || 0) + n; notes.push(`${n} × ${((ACM.LOGS || {})[t] || { name: t }).name} log`); }
    G().updateHUD();
    return notes;
  }

  // ------------------------------------------------------------------ cards on a neighbour's window
  /** the gold card for this neighbour, or "" */
  function card(id) {
    ensure();
    const s = S();
    const tc = ACM.Trail ? ACM.Trail.card(id) : "";          // the last story, The Cape Split Trail (trail.js)
    if (tc) return tc;
    // something to carry to this neighbour for someone else's story, or a petition to sign
    for (const key of allKeys()) {
      const beat = beatOf(key), st = stOf(key), t = beat && beat.task;
      if (st.st === "task" && t && t.kind === "talk" && t.npc === id && !st.talked)
        return `<div class="npc-need"><span>📜 ${esc(t.ask)}.</span><button class="btn-brass btn-sm" data-act="st-relay" data-arc="${key}" data-space>Pass it on</button></div>`;
      if (st.st === "task" && t && t.kind === "sign" && t.npcs.includes(id) && !s.petition.includes(id) && s.petition.length < t.n + 2)
        return `<div class="npc-need"><span>📜 Ask ${esc(npcName(id))} to sign the Cape Split petition.</span><button class="btn-brass btn-sm" data-act="st-sign" data-npc="${id}" data-space>Ask for a signature</button></div>`;
    }
    for (const key of allKeys()) {
      const a = arcOf(key), st = stOf(key), beat = beatOf(key);
      if (!a || a.owner !== id || !beat) continue;
      if (st.st === "task") {
        const p = progress(key), t = beat.task;
        if (t.kind === "meeting") {
          const open = (s.timeMin || 0) >= 900 && G().state && ACM.World && ACM.World.inBuilding && ACM.World.inBuilding() === "council";
          return `<div class="npc-need"><span>📜 <strong>The Village Meeting</strong>: ${open ? "everyone's here. Take your seat!" : "any afternoon from 3 PM, here at the Town Hall."}</span>${open ? `<button class="btn-brass btn-sm" data-act="st-meeting" data-space>Take your seat</button>` : ""}</div>`;
        }
        if (p.ok) return `<div class="npc-need"><span>📜 <em>${esc(a.title)}</em>: you've done it. Tell ${esc(npcName(id))}!</span><button class="btn-brass btn-sm" data-act="st-finish" data-arc="${key}" data-space>Tell them</button></div>`;
        continue;   // still working on it: no card (the Stories journal shows it)
      }
      if (ready(key)) return `<div class="npc-need"><span>📜 ${esc(npcName(id))} wants to talk: <em>${esc(a.title)}</em>${a.beats.length > 1 ? ` (part ${st.b + 1} of ${a.beats.length})` : ""}.</span><button class="btn-brass btn-sm" data-act="st-open" data-arc="${key}" data-space>Listen</button></div>`;
    }
    return "";
  }
  /** does this neighbour have a story card waiting (for the bubble over their head)? */
  const hasCard = (id) => !!card(id);

  // ------------------------------------------------------------------ playing a beat
  function lineHtml(l) {
    const t = typeof l === "function" ? l(S()) : l;
    const m = /^([A-Z][A-Za-z. ]{1,20}): (.*)$/.exec(t);
    return m ? `<p style="margin:6px 0;"><strong>${esc(m[1])}:</strong> ${esc(m[2])}</p>` : `<p style="margin:6px 0;">${esc(t)}</p>`;
  }
  function show(title, lines, extra, after) {
    G().openModal(title, `<div class="story-scene">${lines.map(lineHtml).join("")}</div>${extra || ""}`);
    if (after) after();
  }
  function open(key) {
    const a = arcOf(key), st = stOf(key), beat = beatOf(key), s = S();
    if (!beat || !ready(key)) return;
    const title = `${npcName(a.owner)}: ${a.title}`;
    const begin = () => {
      if (beat.task) {
        st.st = "task"; st.talked = false;
        st.base = beat.task.kind === "plant" ? (s.stats.planted || 0) : 0;
      } else finishBeat(key, true);
    };
    if (beat.choices) {
      show(title, beat.scene, `<div class="dialog-actions" style="flex-wrap:wrap;">${beat.choices.map((c, i) => `<button class="btn-wood btn-sm" data-act="st-choose" data-arc="${key}" data-i="${i}">${esc(c.label)}</button>`).join("")}</div>`);
      return;
    }
    begin();
    const t = beat.task;
    show(title, beat.scene, t ? `<div class="tut-box" style="margin-top:8px;">📜 <strong>Story task:</strong> ${esc(t.label)}${progressNote(key)}</div><div class="dialog-actions"><button class="btn-brass btn-sm" data-act="close" data-space>I'll do it</button></div>`
      : `${rewardNote(beat.reward)}<div class="dialog-actions"><button class="btn-brass btn-sm" data-act="close" data-space>Close</button></div>`);
    G().logEvent("arc", { arc: key, beat: st.b, step: t ? "task" : "done" });
  }
  function choose(key, i) {
    const a = arcOf(key), st = stOf(key), beat = beatOf(key);
    const c = beat && beat.choices && beat.choices[i];
    if (!c) return;
    const notes = give(c.reward, null);
    G().logEvent("arc", { arc: key, beat: st.b, choice: i });
    const t = beat.task;
    if (t) { st.st = "task"; st.talked = false; st.base = t.kind === "plant" ? (S().stats.planted || 0) : 0; }
    else finishBeat(key, true);
    show(`${npcName(a.owner)}: ${a.title}`, [c.say], `${notes.length ? `<p class="item-meta">${esc(notes.join(" · "))}</p>` : ""}<div class="dialog-actions"><button class="btn-brass btn-sm" data-act="close" data-space>Close</button></div>`);
  }
  function rewardNote(r) {
    if (!r) return "";
    const bits = [];
    if (r.cash) bits.push("+$" + r.cash);
    if (r.flag === "prizeChowder") bits.push("Clara's Prize Chowder is on the café menu");
    if (r.flag === "seymourClinic") bits.push("Seymour sharpens for half price");
    return bits.length ? `<p class="item-meta" style="margin-top:6px;">🎁 ${esc(bits.join(" · "))}</p>` : "";
  }
  function progressNote(key) {
    const p = progress(key), t = beatOf(key).task;
    return t.kind === "items" || t.kind === "plant" || t.kind === "sign" ? ` <span class="item-meta">(${p.have}/${p.need})</span>` : "";
  }
  /** close the beat: reward, next beat tomorrow at the earliest */
  function finishBeat(key, silent) {
    const a = arcOf(key), st = stOf(key), beat = beatOf(key);
    const notes = give(beat.reward, a.owner);
    st.b++; st.st = ""; st.talked = false; st.day = S().dayCount;
    const next = beatOf(key);
    if (next && next.task && !(next.scene || []).length) st.st = "task";     // nothing to say first: straight to the task
    G().logEvent("arc", { arc: key, beat: st.b - 1, step: "done" });
    if (!silent && notes.length) setTimeout(() => G().toast(`${a.title}: ${notes.join(" · ")}`, "good"), 700);
    if (!beatOf(key)) setTimeout(() => G().toast(`📜 Story complete: ${npcName(a.owner)}, "${a.title}"`, "good"), 1400);
    return notes;
  }
  function finish(key) {
    const a = arcOf(key), st = stOf(key), beat = beatOf(key);
    if (!beat || st.st !== "task" || !progress(key).ok) return;
    const t = beat.task;
    if (t.kind === "items") {
      let left = t.n;
      t.any.forEach((id) => { while (left > 0 && haveItem(id) > 0) { takeItem(id); left--; } });
    }
    const done = beat.done || [];
    const notes = finishBeat(key, true);
    show(`${npcName(a.owner)}: ${a.title}`, done, `${notes.length ? `<p class="item-meta" style="margin-top:6px;">🎁 ${esc(notes.join(" · "))}</p>` : ""}<div class="dialog-actions"><button class="btn-brass btn-sm" data-act="close" data-space>Close</button></div>`);
  }
  function relay(key) {
    const st = stOf(key), beat = beatOf(key), t = beat && beat.task;
    if (!t || t.kind !== "talk") return;
    st.talked = true;
    G().addFriend(t.npc, 10);
    show(npcName(t.npc), [t.line], `<p class="item-meta">Go back and tell ${esc(npcName(arcOf(key).owner))}.</p><div class="dialog-actions"><button class="btn-brass btn-sm" data-act="close" data-space>Close</button></div>`);
  }
  const SIGN_LINES = {
    clara: "\"Give me that pen. A gate on the Split? Over my chowder pot.\"",
    mateo: "\"I'll sign twice if they let me. Kidding! Once is fine.\"",
    gable: "\"Harold proposed to me at the end of that trail. I'll sign in my best handwriting.\"",
    macleod: "\"Signed, dated, and underlined. Thank you for doing this.\"",
    alverez: "\"Every one of my students has walked that trail. Of course I'll sign.\"",
    seymour: "\"Big money from Halifax wants to lock up our trail? Not while I've got a pen.\"",
    routledge: "\"My granddad cut the first steps on that trail with a hand saw. Where do I sign?\""
  };
  function sign(id) {
    const s = ensure();
    if (s.petition.includes(id)) return;
    s.petition.push(id);
    G().addFriend(id, 10);
    const key = VILLAGE.id, need = (beatOf(key) && beatOf(key).task && beatOf(key).task.n) || 5;
    show(npcName(id), [SIGN_LINES[id] || "\"Of course I'll sign.\""], `<p class="item-meta">Signatures: ${Math.min(s.petition.length, need)}/${need}${s.petition.length >= need ? ". That's enough: take it to Captain Doucet at the Town Hall." : ""}</p><div class="dialog-actions"><button class="btn-brass btn-sm" data-act="close" data-space>Close</button></div>`);
  }
  function meeting() {
    const key = VILLAGE.id, beat = beatOf(key);
    if (!beat || !beat.task || beat.task.kind !== "meeting") return;
    const lines = meetingScene();
    const notes = finishBeat(key, true);
    show("The Village Meeting", lines, `<p class="tag" style="background:#bbf7d0;margin-top:8px;">The Cape Split trailhead is now a community trust, open to everyone. 🎁 ${esc(notes.join(" · "))}</p><div class="dialog-actions"><button class="btn-brass btn-sm" data-act="close" data-space>Hooray!</button></div>`);
    if (G().spendTime) G().spendTime(60, 0);
  }

  // ------------------------------------------------------------------ the Stories journal (in the menu)
  function journalHtml() {
    ensure();
    const rows = allKeys().map((key) => {
      const a = arcOf(key), st = stOf(key), beat = beatOf(key), n = a.beats.length;
      const doneAll = !beat, who = npcName(a.owner);
      let status;
      if (doneAll) status = `<span style="color:#15803d;font-weight:bold">Complete</span>`;
      else if (st.st === "task") { const p = progress(key); status = `📜 ${esc(beat.task.label)}${progressNote(key)}${p.ok ? ` <strong style="color:#15803d">Ready: go and tell ${esc(who)}.</strong>` : ""}`; }
      else if (ready(key)) status = `<strong>${esc(who)} has something to tell you.</strong>`;
      else if (key === VILLAGE.id && !a.gate(S())) status = `<span class="item-meta">Starts once your rating reaches 2★ and the trailhead kiosk is built.</span>`;
      else if (key !== VILLAGE.id && hearts(a.owner) < beat.h) status = `<span class="item-meta">Unlocks at ${beat.h} hearts with ${esc(who)} (you have ${hearts(a.owner)}).</span>`;
      else status = `<span class="item-meta">More tomorrow.</span>`;
      const dots = a.beats.map((_, i) => `<span style="display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:2px;background:${i < st.b ? "#d9a43a" : "#e6d7b6"}"></span>`).join("");
      return `<div class="item-card" style="margin-bottom:6px;"><div class="item-title">${esc(a.title)} <span class="item-meta">· ${esc(who)}</span> ${dots}</div><div class="item-meta" style="margin-top:3px;">${status}</div></div>`;
    });
    const done = allKeys().filter((k) => !beatOf(k)).length;
    return `<p class="item-meta">Everyone in Blomidon has their own story. Grow a friendship and they'll share it with you. <strong>${done}/${allKeys().length}</strong> stories complete.</p>${rows.join("")}`;
  }
  function counts() { ensure(); return { done: allKeys().filter((k) => !beatOf(k)).length, total: allKeys().length }; }

  // ------------------------------------------------------------------ building permits
  const projectById = (pid) => (ACM.PROJECTS || []).find((p) => p.id === pid);
  const needsPermit = (job) => !!(job && job.permit && !job.heritage);
  /* a job already under way when permits came in (an older save) carries on without one */
  function started(pid) {
    const s = S(), st = (s.jobStash || {})[pid];
    return (s.activeProjectId === pid && !!(s.jobProgress || {}).lumberAssigned) || !!(st && st.lumberAssigned);
  }
  const hasPermit = (pid) => !!ensure().permits[pid] || started(pid);
  function permitHtml(pid, msg) {
    const p = projectById(pid), pm = p.permit;
    return `<div class="item-card"><div class="item-title">${esc(pm.kind)}: ${esc(p.title)}</div>
      <p style="margin:6px 0;">${esc(pm.rule)}</p>
      <p style="margin:8px 0 4px;"><strong>${esc(pm.q)}</strong></p>
      <div class="dialog-actions" style="flex-direction:column;align-items:stretch;">${pm.options.map((o, i) => `<button class="btn-wood btn-sm" style="text-align:left" data-act="st-permit-answer" data-pid="${pid}" data-i="${i}">${esc(o)}</button>`).join("")}</div>
      ${msg ? `<p class="item-meta" style="color:#b91c1c;margin-top:6px;">${esc(msg)}</p>` : ""}
      <p class="item-meta">Permit fee: $${pm.fee}, paid when it's stamped.</p></div>`;
  }
  function openPermitDesk(note) {
    const s = ensure(), open = (s.timeMin || 0) >= 450 && (s.timeMin || 0) < 1020;
    const jobs = (s.accepted || []).map(projectById).filter(needsPermit);
    const todo = jobs.filter((p) => !hasPermit(p.id)), done = jobs.filter((p) => hasPermit(p.id));
    const notices = [];
    const v = stOf(VILLAGE.id);
    if (ACM.Trail && ACM.Trail.isOpen(S())) notices.push("📌 The Cape Split trail is OPEN again, thanks to a very generous local woodworker. Start behind the Parks Office.");
    else if (ACM.Trail && ACM.Trail.st(S()).st) notices.push("📌 Cape Split Trail Fund: Ranger MacLeod's restoration plan is looking for a sponsor. See the board by the trophy case.");
    else if (flag("capeSplitTrust")) notices.push("📌 The Cape Split trailhead is a community trust, open to everyone, forever. The trail itself still needs restoring.");
    else if (v.b >= 1) notices.push("📌 PETITION: Keep the Cape Split trail open to all. Village Meeting to follow.");
    if (flag("farmersMarket")) notices.push("📌 Saturday Farmers' Market in the town square, all summer. Organizer: Mateo.");
    if (flag("schoolSaved")) notices.push("📌 Blomidon School will stay open. Thank you, everyone!");
    if (flag("seymourClinic")) notices.push("📌 Seymour's Fix-It Clinic, Saturday mornings at the hardware shop. All welcome.");
    notices.push("📌 Building on public land? Get a permit at this desk first. Ask Captain Doucet.");
    G().openModal("Town Hall Permit Desk", `${note ? `<p class="tag" style="background:#bbf7d0;margin-bottom:8px;">${esc(note)}</p>` : ""}
      <div class="tut-box"><strong>Captain Doucet:</strong> "Work on public land needs a permit: parks, the square, the river, anything the whole village shares. Read the rule, show me you understand it, and I'll stamp it."</div>
      ${!open ? `<p class="item-meta">The permit desk is closed. Come back between 7:30 AM and 5 PM.</p>` : todo.length ? todo.map((p) => permitHtml(p.id)).join("") : `<p class="item-meta" style="margin:8px 0;">None of your current commissions need a permit.</p>`}
      ${done.length ? `<p class="item-meta">Stamped: ${done.map((p) => esc(p.title)).join(", ")}</p>` : ""}
      <h3 style="margin-top:10px;">Village notices</h3>${notices.map((n) => `<p class="item-meta" style="margin:3px 0;">${esc(n)}</p>`).join("")}`);
  }
  function answerPermit(pid, i) {
    const s = ensure(), p = projectById(pid);
    if (!p || !p.permit || hasPermit(pid)) return;
    if (i !== p.permit.a) {
      G().logEvent("permit", { pid, ok: false });
      G().openModal("Town Hall Permit Desk", permitHtml(pid, "Not quite. Read the rule again and have another go: there's no charge for trying."));
      return;
    }
    if (s.cash < p.permit.fee) { G().toast(`The ${p.permit.kind} costs $${p.permit.fee}.`, "bad"); return; }
    s.cash -= p.permit.fee;
    s.permits[pid] = s.dayCount;
    G().addFriend("doucet", 5);
    G().logEvent("permit", { pid, ok: true });
    G().updateHUD();
    if (G().updateObjectiveNow) G().updateObjectiveNow();
    if (ACM.Audio) ACM.Audio.sfx("good");
    openPermitDesk(`Stamped! ${p.permit.why}`);
  }

  // ------------------------------------------------------------------ Ranger MacLeod's weekly forest task
  const RANGER = [
    { title: "Beetle patrol", text: "Spruce beetles got into a stand near the trail. Fell 2 trees and plant 2 saplings in their place.", fell: 2, plant: 2, pay: 45 },
    { title: "Reforest the old burn", text: "The old burn by the ridge is coming back slowly. Plant 3 saplings to help it along.", fell: 0, plant: 3, pay: 40 },
    { title: "Thin the crowded pines", text: "The young pines by the river are too crowded to grow straight. Fell 3 of them so the rest get light.", fell: 3, plant: 0, pay: 35 },
    { title: "Storm cleanup", text: "Last night's wind snapped a few trees near the campground. Fell 2 and replant 1.", fell: 2, plant: 1, pay: 35 }
  ];
  function rangerTask() {
    const s = ensure(), week = Math.floor(((s.dayCount || 1) - 1) / 7);
    if (!s.ranger || s.ranger.week !== week) s.ranger = { week, i: week % RANGER.length, base: { f: s.stats.felled || 0, p: s.stats.planted || 0 }, done: false };
    const t = RANGER[s.ranger.i];
    const f = Math.max(0, (s.stats.felled || 0) - s.ranger.base.f), p = Math.max(0, (s.stats.planted || 0) - s.ranger.base.p);
    return { t, f: Math.min(f, t.fell), p: Math.min(p, t.plant), ok: f >= t.fell && p >= t.plant, done: s.ranger.done, daysLeft: 7 - (((s.dayCount || 1) - 1) % 7) };
  }
  function openTrailLog(note) {
    const r = rangerTask(), t = r.t;
    const prog = [t.fell ? `Trees felled: <strong>${r.f}/${t.fell}</strong>` : "", t.plant ? `Saplings planted: <strong>${r.p}/${t.plant}</strong>` : ""].filter(Boolean).join(" · ");
    const v = stOf(VILLAGE.id);
    const ts = ACM.Trail ? ACM.Trail.st(G().state).st : "";
    const trail = ts === "done" ? "The Split trail is busier than it's been in twenty years, and there's smoke from your cabin chimney. MacLeod has started calling it 'the cottage'."
      : ts === "cabin" ? "The Split trail is open! Hikers every day. Your cabin is halfway along: fix it up however you like."
      : ts === "open" ? "The Split trail is OPEN. MacLeod is waiting for you at the lookoff, at the very end."
      : ts === "sponsored" ? "Funded! The crew is working on the Split trail tonight. Come back in the morning."
      : ts ? "MacLeod's plan for the Split trail: new stairs, two footbridges and the lookoff cleared. It needs a sponsor. Talk to him."
      : flag("capeSplitTrust") ? "The Cape Split trailhead belongs to everyone now. The trail itself needs a lot of work: washed-out stairs, two rotten bridges. One day, with a Trail Fund..."
      : v.b >= 1 ? "Keep an eye on the Town Hall: there's a petition going around to keep the Cape Split trail open to everyone."
      : "The Cape Split trail is the pride of the valley. Your trailhead kiosk sends hikers off the right way.";
    G().openModal("Ranger's Task Board", `${note ? `<p class="tag" style="background:#bbf7d0;margin-bottom:8px;">${esc(note)}</p>` : ""}
      <div class="item-card"><div class="item-title">🌲 This week: ${esc(t.title)}</div><p style="margin:6px 0;">${esc(t.text)}</p>
        <p class="item-meta">${prog} · ${r.daysLeft} day${r.daysLeft === 1 ? "" : "s"} left · Pays $${t.pay} and MacLeod's thanks.</p>
        <div class="dialog-actions">${r.done ? `<span class="tag" style="background:#bbf7d0;">Done for this week. A new task goes up next week.</span>` : `<button class="btn-brass btn-sm" data-act="st-ranger" ${r.ok ? "data-space" : "disabled"}>${r.ok ? "Report back to MacLeod" : "Not done yet"}</button>`}</div></div>
      <h3 style="margin-top:10px;">Trail news</h3><p class="item-meta">${esc(trail)}</p>`);
  }
  function rangerDone() {
    const s = ensure(), r = rangerTask();
    if (!r.ok || r.done) return;
    s.ranger.done = true;
    s.cash += r.t.pay;
    s.stats.rangerTasks = (s.stats.rangerTasks || 0) + 1;
    G().addFriend("macleod", 30, { bonus: true });
    G().logEvent("ranger_task", { t: r.t.title });
    G().updateHUD();
    if (ACM.Audio) ACM.Audio.sfx("coin");
    openTrailLog(`MacLeod: "Good work. The forest thanks you, and so do I." +$${r.t.pay}`);
  }

  // ------------------------------------------------------------------ the Cape Split Trail Fund (a preview)
  /* The trail beyond the trailhead is washed out. One day the player will sponsor its restoration stage by stage
     (stairs, bridges, the lookout) and open a new area in the north-east. For now the board shows the plan. */
  const TRAIL_STAGES = [
    { name: "Clear the washouts and rebuild the trail stairs", cost: 1500 },
    { name: "Two new footbridges over the gullies", cost: 2500 },
    { name: "Reopen the lookoff at the end of the Split", cost: 4000 }
  ];
  function openTrailFund() {
    if (ACM.Trail) { ACM.Trail.openFund(); return; }
    const s = ensure(), kiosk = (s.completedProjectIds || []).includes("anchor_1_kiosk"), sign = (s.completedProjectIds || []).includes("side_1_campsign");
    const total = TRAIL_STAGES.reduce((a, t) => a + t.cost, 0);
    G().openModal("Cape Split Trail Fund", `<div class="tut-box"><strong>Captain Doucet:</strong> "The trailhead's ours now. The trail beyond it is another matter: the stairs washed out years ago and the bridges are rotten. MacLeod's drawn up a plan. All it needs is a sponsor."</div>
      <div class="pm-bar" style="width:100%;margin:10px 0 4px;"><b style="width:0%"></b></div>
      <p class="item-meta" style="margin:0 0 8px;">Raised so far: <strong>$0</strong> of <strong>$${total.toLocaleString()}</strong></p>
      <table class="shop-table"><tbody>${TRAIL_STAGES.map((t, i) => `<tr><td>${i + 1}. ${esc(t.name)}</td><td class="item-meta">$${t.cost.toLocaleString()}</td></tr>`).join("")}</tbody></table>
      <p class="item-meta" style="margin-top:8px;">${kiosk ? "Your trailhead map kiosk will be the first thing hikers see. " : ""}${sign ? "Your campground sign points the way. " : ""}The old trail heads into the north-east woods past the Parks Office, where a sign says it's closed.</p>
      <p class="tag" style="background:#fde68a;margin-top:6px;">🚧 Coming soon: sponsor the trail's restoration with the money you've earned, and open up the north-east corner of the map.</p>`);
  }

  // ------------------------------------------------------------------ buttons
  function wire() {
    const body = document.getElementById("modal-body");
    if (!body || body.dataset.stWired) return;
    body.dataset.stWired = "1";
    body.addEventListener("click", (e) => {
      const el = e.target.closest("[data-act]");
      if (!el || el.disabled) return;
      const a = el.dataset.act;
      if (a === "st-open") open(el.dataset.arc);
      else if (a === "st-choose") choose(el.dataset.arc, Number(el.dataset.i));
      else if (a === "st-finish") finish(el.dataset.arc);
      else if (a === "st-relay") relay(el.dataset.arc);
      else if (a === "st-sign") sign(el.dataset.npc);
      else if (a === "st-meeting") meeting();
      else if (a === "st-permit-answer") answerPermit(el.dataset.pid, Number(el.dataset.i));
      else if (a === "st-ranger") rangerDone();
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire); else wire();

  return { openTrailFund, ARCS, VILLAGE, card, hasCard, journalHtml, counts, needsPermit, hasPermit, openPermitDesk, openTrailLog, rangerTask, ensure, flag, _t: { open, finish, choose, relay, sign, meeting, progress, ready } };
})();
