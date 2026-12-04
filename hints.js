window.ACM = window.ACM || {};

/**
 * ACM.Hints: helpful nudges from the neighbours.
 *  - In conversation (forNpc): gameplay tips that fit what the player is doing. Any tip can come up again,
 *    and from more than one neighbour, but the same neighbour won't repeat one within a few days.
 *  - By text (clue): gentle clues about things worth a closer look (trees, fences, stumps, machines, odd
 *    corners of the village). Each clue is sent once, ever, and no more than one every few days.
 *  - By text (menuText): reminders that the pause menu (Esc, or ❚❚ on a touch screen) holds the badges and
 *    progress. Each is sent once in the first week or so; after that one comes round again every ten days.
 * Each tip has who (the neighbours it suits best; anyone else can still say it, less often) and an optional
 * when(state) so it only comes up when it's useful.
 */
ACM.Hints = (function () {
  const owns = (s, t) => (s.ownedTools || []).includes(t);
  const hearts = (s, id) => (ACM.NPC_HELPERS && ACM.NPC_HELPERS.heartsFor ? ACM.NPC_HELPERS.heartsFor(((s.rel || {})[id] || {}).pts) : 0);
  const dull = (s) => (ACM.TOOLS || []).some((t) => owns(s, t.id) && t.maxDurability < 500 && (s.toolDurability || {})[t.id] != null && s.toolDurability[t.id] <= Math.ceil(t.maxDurability * 0.3));
  const noPermit = (s) => (s.ownedTools || []).some((t) => ACM.Safety && ACM.Game && ACM.Safety.missingFor(ACM.Game, t).length);

  const TIPS = [
    { id: "inspect", who: ["alverez", "seymour", "macleod"], text: "Here's a habit worth having: put your tools away (slot 1, the eyes) and look closely at things. Face a tree, a machine or a fence and press E. Everything around here has something to teach." },
    { id: "hold_chop", who: ["routledge", "macleod"], when: (s) => owns(s, "felling_axe"), text: "When you're felling, just hold E with the axe in hand. You'll keep swinging at a steady pace, no need to tap." },
    { id: "replant", who: ["routledge", "macleod", "gable"], when: (s) => (s.events || []).some((e) => e.t === "fell"), text: "Every tree you take, put one back. Pick a sapling in your hotbar and press E on open grass. I sell them at the nursery." },
    { id: "mill", who: ["routledge"], when: (s) => Object.values(s.logs || {}).some((n) => n > 0), text: "Got logs? The lumber rack by your workshop turns them into boards if you own the machines, or I'll mill them for you here for a small fee." },
    { id: "preferred_wood", who: ["seymour", "routledge", "mateo"], text: "Clients notice good wood. Open the project sheet on any commission: it shows the best wood, what else will do, and what to avoid. The wrong wood costs you, and the right one earns a bonus." },
    { id: "joint_first", who: ["seymour", "alverez"], when: (s) => owns(s, "jointer") || owns(s, "planer"), text: "Order matters at the machines: flatten one face on the jointer first, then send it through the planer. The planer only copies whatever face is underneath." },
    { id: "barn_nails", who: ["seymour", "routledge"], text: "If you ever use reclaimed barn boards, pull the old nails before they go near a jointer or planer. One hidden nail can chip a knife." },
    { id: "square_up", who: ["seymour", "alverez"], text: "At the assembly table, check your diagonals with the framing square before you fasten anything. If both diagonals match, the box is square." },
    { id: "pilot", who: ["seymour", "alverez"], when: (s) => owns(s, "cordless_drill"), text: "Drill pilot holes before screws go into hardwood or near an end. Skip it and the board splits." },
    { id: "pilot_size", who: ["seymour"], when: (s) => owns(s, "cordless_drill"), text: "Picking a pilot bit? Hold it in front of the screw. You should still see the threads, but not the solid core. In softwood, go one size smaller." },
    { id: "set_board", who: ["seymour", "routledge"], when: (s) => ["jointer", "planer", "table_saw", "mitre_saw"].some((t) => owns(s, t)), text: "Before a board meets a machine, look at it. Cupped? Hollow face down. On the jointer and planer, read the grain so the knives cut with it, and at the saws the straight edge always rides the fence." },
    { id: "permits", who: ["alverez", "seymour"], when: noPermit, text: "Every machine needs its safety permit. The Safety Permit Board is in the schoolhouse. Do Orientation first, then the machine's own test." },
    { id: "sharpen", who: ["seymour"], when: dull, text: "One of your blades is getting dull. File your saws or hone your knives at the Tool Wall, or bring the machine blades to me. A dull edge tears the wood and needs more force, and that's when hands slip." },
    { id: "sawdust", who: ["seymour", "alverez"], when: (s) => (s.sawdustHazard || 0) >= 35, text: "Your sawdust meter's climbing. Ask me to sweep it out at the hardware shop, or get a dust collector. Fine dust is bad for lungs and it burns easily." },
    { id: "eat", who: ["clara", "mateo", "gable"], when: (s) => (s.energy || 150) < 70, text: "Low on energy? Eat something. Press F to snack from your backpack, pick berries and mushrooms in the woods, or come by the café." },
    { id: "sleep", who: ["clara", "gable"], when: (s) => (s.timeMin || 0) >= 1080, text: (st) => ((st.homeStage || 0) >= 3) ? "When the day's done, go home and sleep in your own bed. You wake up with full energy and a fresh bulletin." : "Until your house has walls and a roof, you'll be sleeping on Dr. Alverez's couch, and she charges 5% of your cash a night, never less than $10. Open Commissions to turn in. The sooner you build, the more you save." },
    { id: "bays", who: ["seymour", "mateo"], when: (s) => s.stars >= 1.2 && !((s.workshop || {}).east), text: "Big machines need room. The Blueprint Desk in your workshop lets you build the West and East Bays once your rating and savings are up." },
    { id: "tiers", who: ["seymour", "alverez"], text: "I only stock tools for the tier you're certified at. Pass the next tier exam at the Blueprint Desk in your workshop and a whole new shelf opens up." },
    { id: "gifts", who: ["clara", "mateo", "gable", "doucet"], when: (s) => ["clara", "mateo", "gable"].some((id) => hearts(s, id) < 3), text: "Folks around here love a small gift, as long as it suits them: Clara and Mateo appreciate good food, while Seymour, Routledge and Ranger MacLeod would rather have good wood. Friends share secrets, and favours too." },
    { id: "multi_jobs", who: ["mateo"], text: "Neighbours bring up the jobs they need when you chat. You can take on up to four at once, and switch which one you're building from Commissions at the top of the screen." },
    { id: "repeats", who: ["mateo", "seymour"], text: "Doing the same commission again soon pays less, but give it a few days and folks want another one. Meanwhile, try something new: your reputation grows faster." },
    { id: "odd_jobs", who: ["mateo", "seymour", "clara"], text: "Short on cash for that next tool? Check the odd jobs on the Town Commission Board. Neighbours post small paid tasks every morning, and they only ask for tools you've already got." },
    { id: "home_practice", who: ["seymour", "alverez", "routledge"], when: (s) => (s.homeStage || 0) < 5 && s.stars >= 1, text: "Before every stage of your homestead, practise your layout: three good tape measurements and three squaring checks around the village. A house is only as square as the person who laid it out." },
    { id: "measure_walk", who: ["alverez"], when: (s) => owns(s, "tape_measure"), text: "Hold your tape measure or framing square and walk around town. Some things are just asking to be measured, and good measurements are good practice." },
    { id: "pause", who: ["alverez", "mateo"], text: "Lost track of what's next? Press Esc, or tap ❚❚ at the top of the screen. The game pauses and shows your current mission, plus tabs for your badges, friends, projects and progress." },
    { id: "badges", who: ["clara", "mateo", "gable"], text: "Have you looked at your badges lately? Press Esc (or tap ❚❚ at the top) and open the 🏅 Badges tab. Each one shows how close you are, even the ones you haven't earned yet." },
    { id: "progress", who: ["alverez", "seymour"], text: "Want to see how far you've come? Press Esc (or tap ❚❚ at the top) and open 📊 Progress. Your game completion is right on the first page of the menu, too." },
    { id: "backpack", who: ["mateo"], text: "Press I for your backpack. The top row is your hotbar. You only carry what you need outside: the axe, tape measure and framing square." },
    { id: "tool_wall", who: ["seymour", "alverez"], text: "Your workshop tools hang on the Tool Wall by the lumber rack. Stop by and look them over: each one has a story about what it does and how to use it safely." },
    { id: "rain", who: ["macleod", "gable", "routledge"], when: (s) => s.weather === "Rain", text: "Rain's good for young trees. If you've been meaning to plant, today's the day." },
    { id: "boat", who: ["doucet"], when: (s) => s.stars >= 2.5 && !s.boat && s.season !== "Winter", text: "A woodworker with a good rating could build a row boat for the river. Talk to Captain Doucet." },
    { id: "phone", who: ["mateo", "clara"], text: "The neighbours text when there's something you should know. Check your phone at the top of the screen, or mute it if you'd rather explore." },
    { id: "dryness", who: ["routledge"], text: "Fresh-cut wood is full of water and moves as it dries. That's why we stack boards on stickers with the ends sealed." },
    { id: "dry_stack", who: ["routledge", "seymour"], when: (s) => !(s.daily && s.daily.stack), text: "There's a drying stack outside the east wall of your workshop. Sticker some boards there and check them with the moisture meter each class day. Three checks and they're kiln-dry: clients pay 10% more for furniture built from dry wood." },
    { id: "dry_check", who: ["routledge"], when: (s) => !!(s.daily && s.daily.stack), text: "Check your drying stack every class day. Boards that sit too long without air moving around them cup and split. Weekends don't count, so don't worry about those." },
    { id: "moisture", who: ["routledge", "alverez"], text: "Wood for furniture should be about 12% moisture or less. Wetter than that and your joints loosen as it dries out in someone's warm living room." },
    { id: "glue_up", who: ["seymour", "mateo"], when: (s) => (s.events || []).some((e) => e.t === "fasten"), text: "When you finish a piece at the assembly table, try gluing and clamping it overnight. Glue reaches full strength in about a day. Come back the next class day to unclamp it: clients pay 10% more for tight, clean joints." },
    { id: "clamp_dents", who: ["seymour"], when: (s) => !!(s.daily && s.daily.clamps && s.daily.clamps.length), text: "Don't leave a glue-up in the clamps for days. The steel jaws press dents into the wood, and then you're sanding for half an hour. The next class day or the one after is perfect." },
    { id: "sweep_daily", who: ["alverez", "seymour"], when: (s) => (s.sawdustHazard || 0) >= 20, text: "Sweep your shop floor every day or two. The broom and dustpan lean on the north wall. Fine dust settles out of the air overnight, and at 75% I have to tag out your machines." },
    { id: "no_air", who: ["alverez"], text: "Never clean sawdust with compressed air. It just throws the finest, most harmful dust back into the air you breathe. Brush and dustpan, or a shop vacuum." },
    { id: "watering", who: ["gable", "macleod", "routledge"], when: (s) => (s.trees || []).some((t) => (t.stage || 0) < 2), text: "Your watering can's in your backpack. Hold it, face a young sapling you planted and press E. Once a day, and it grows a day faster. If one looks thirsty, it's been a couple of class days." }
  ];

  /* one-time clues by text: things worth a closer look. Each needs from (who sends it). */
  const CLUES = [
    { id: "c_rings", from: "routledge", text: "Routledge here. Next time you pass a stump, put your tools away and take a close look. Every ring is a year. Some of mine are older than the village." },
    { id: "c_bark", from: "macleod", text: "MacLeod. Out on the trail today and it struck me: no two trees have the same bark. Stand next to a birch, then a pine, and look closely at both." },
    { id: "c_fence", from: "gable", text: "Mrs. Gable, dear. My fence rails have stood forty years without a lick of paint. The secret's in the wood. Have a close look sometime." },
    { id: "c_logs", from: "routledge", text: "Those log piles around the village aren't just sitting there. They're drying. Take a close look and you'll see why they're stacked that way." },
    { id: "c_char", from: "seymour", text: "Seymour. Walked past the old house today. Those charred beams still standing tell you a lot about fire, if you look closely. Mind the sign, though." },
    { id: "c_rock", from: "doucet", text: "Captain Doucet. That red stone along the shore once sharpened every axe from here to Boston. Look closely at a boulder some day." },
    { id: "c_machine", from: "seymour", when: (s) => ["table_saw", "jointer", "planer", "band_saw", "mitre_saw", "drill_press", "scroll_saw", "belt_sander", "router_table", "wood_lathe", "dust_collector"].some((t) => owns(s, t)), text: "Seymour here. Every machine in your shop has a story: what it does, what can go wrong. Stand by one with empty hands and press E." },
    { id: "c_headsaw", from: "routledge", text: "If you're ever in the mill, come see the headsaw up close. Biggest blade in the county." },
    { id: "c_shed", from: "macleod", text: "The tool rack in the Forestry Shed has every hand tool a woodworker needs. Worth a close look." },
    { id: "c_shoptools", from: "seymour", text: "You can learn about any tool on my shelves before you buy it. Ask, I mean click, 'Learn about it'. I love that button." },
    { id: "c_papers", from: "alverez", text: "Dr. Alverez. My pupils keep leaving papers on their desks. If you visit the schoolhouse, I'd love to know what you make of them." },
    { id: "c_books", from: "clara", text: "Clara! Have you seen the bookshelf at the schoolhouse? Some of those titles had me laughing into my coffee." },
    { id: "c_log", from: "mateo", text: "Mateo. Captain Doucet's old rocker: he keeps his old ship's log on it. He says anyone's welcome to read it." },
    { id: "c_menu", from: "mateo", text: "Ever really read Clara's menu board? Read the small print. Trust me." },
    { id: "c_tags", from: "clara", text: "Seymour's price tags. That's all I'm going to say. Go look." },
    { id: "c_scrap", from: "seymour", text: "Nobody ever looks in the scrap bin by the sawhorses. You'd be surprised what ends up in there." }
  ];

  /* reminders about the pause menu, sent in this order. day: the earliest game day it can come. */
  const MENU_TEXTS = [
    { id: "menu", day: 2, from: "mateo", text: "Mateo here. Quick tip: press Esc (or tap ❚❚ at the top of the screen) any time. The game pauses, and the menu has tabs for your 🏅 Badges, ♥ Friends, 🔨 Projects and 📊 Progress." },
    { id: "badges", day: 4, from: "clara", text: "Clara! Have you seen your badges? Press Esc (or tap ❚❚) and open 🏅 Badges. There's one for every safety permit, plus achievements for fun things around Blomidon. Each shows how close you are." },
    { id: "progress", day: 6, from: "alverez", text: "Dr. Alverez. Curious how far you've come? Press Esc (or tap ❚❚) and open 📊 Progress. Your game completion is on the first page of the menu, too." },
    { id: "friends", day: 9, from: "gable", text: "Mrs. Gable, dear. If you ever wonder who in town you've been neglecting, press Esc (or tap ❚❚) and look under ♥ Friends. I'm not saying it's me. But it might be me." }
  ];
  const MENU_GAP = 2, MENU_REPEAT = 10;
  /** a pause-menu reminder that's due today, or null; remembers it as sent */
  function menuText(state) {
    const ph = state.phone || (state.phone = {});
    const m = ph.menu || (ph.menu = { sent: [], last: null });
    const day = state.dayCount || 0;
    if (m.last != null && day - m.last < MENU_GAP) return null;
    let t = MENU_TEXTS.find((x) => !m.sent.includes(x.id));
    if (t && day < t.day) return null;
    if (!t) {                                   // all sent once: bring one back now and then
      if (day - m.last < MENU_REPEAT) return null;
      t = MENU_TEXTS[(m.sent.length) % MENU_TEXTS.length];
    }
    m.sent.push(t.id); m.last = day;
    return { from: t.from, text: t.text, id: t.id };
  }

  /** candidate tips for a conversation with this neighbour: [{ key, text, w }] */
  function forNpc(npc, state) {
    return TIPS.filter((t) => !t.when || t.when(state)).map((t) => ({ key: "hint_" + t.id, text: typeof t.text === "function" ? t.text(state) : t.text, w: t.who && t.who.includes(npc.id) ? 3 : 1 }));
  }

  /** a clue text that has never been sent and fits right now, or null; remembers it as sent */
  function clue(state) {
    const ph = state.phone || (state.phone = {});
    ph.clues = ph.clues || [];
    const left = CLUES.filter((c) => !ph.clues.includes(c.id) && (!c.when || c.when(state)));
    if (!left.length) return null;
    const c = left[Math.floor(Math.random() * left.length)];
    ph.clues.push(c.id);
    return { from: c.from, text: c.text, id: c.id };
  }

  return { forNpc, clue, menuText, TIPS, CLUES, MENU_TEXTS };
})();
