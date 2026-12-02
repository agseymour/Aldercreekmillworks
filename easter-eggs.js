window.ACM = window.ACM || {};

/**
 * ACM.Eggs: little hidden extras. Nothing marks them: you find them by facing an object and pressing E
 * (or clicking it). Most are reshuffled every time you walk into the building (outdoors: every day).
 *
 *   school:  pupil_desk -> one note on a sheet of looseleaf      bookcase -> a shelf of real and silly titles
 *   hardware: shelf     -> Seymour's price tags                    cafe:     menu -> Clara's chalk specials
 *   council: long_table -> minutes of a very local council         sawmill:  logs -> initials carved in old end grain
 *   legacy (the family kitchen): table -> the recipe box           stove -> the mantel (photo, alder sprig, a letter)
 *   outdoor: rocker     -> Captain Doucet's ship's log             sawhorses -> your scrap bin and shop calendar
 * plus: margin notes on Ranger MacLeod's forest map (marginNotes) and wrong-number texts (wrongNumber).
 */
ACM.Eggs = (function () {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  function shuffle(r, arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const G = () => ACM.Game, S = () => ACM.Game.state;
  const shop = () => esc((S() && S().shopName) || "the new woodworker");
  const ev = (t) => ((S() && S().events) || []).filter((e) => e.t === t);
  const storyStage = () => ((S() && S().story && S().story.stage) || 0);
  const backBtn = (label) => `<div class="dialog-actions" style="justify-content:center"><button class="btn-wood btn-sm" data-act="close" data-space>${label || "Back"}</button></div>`;

  /* ================================================================ the schoolhouse */
  const MATH = [
    ["3/4\" + 5/8\" = 6/8 + 5/8 = 11/8 = <b>1 3/8\"</b>"],
    ["15/16 − 3/8 = 15/16 − 6/16 = <b>9/16</b>"],
    ["Board is 48\" long. Cut 3 pieces at 15 1/4\".", "15 1/4 × 3 = 45 3/4", "Left over: <b>2 1/4\"</b> (minus 3 saw kerfs!)"],
    ["Board feet = T × W × L ÷ 144", "1 × 6 × 96 ÷ 144 = <b>4 bd ft</b>"],
    ["Half of 23 1/2\" = <b>11 3/4\"</b>"],
    ["Is 7/16 bigger than 3/8?", "7/16 vs 6/16 → <b>YES</b>"],
    ["Square corner check: 3 − 4 − 5", "6 − 8 − 10 works too!! ✓"],
    ["Measure twice: 23 7/8\" ... 23 7/8\" ✓", "Cut once."],
    ["5/8 = 0.625", "3/16 = 0.1875 (ugh)"],
    ["1/2 + 1/4 = 2/6", "<span class='red'>✗ Common denominator! 2/4 + 1/4 = 3/4</span>"],
    ["7/8 − 1/2 = 6/6 = 1", "<span class='red'>✗ 7/8 − 4/8 = 3/8. So close!</span>"],
    ["12\" × 3 = 3 feet... = 1 yard?? = 1 metre", "<span class='red'>✗ A metre is about 39\". Nice try.</span>"]
  ];
  const NOTES = [
    ["Dear M,", "Do you like me?", "☐ yes   ☐ no   ☐ maybe", "(check one)"],
    ["J.T. + R.M.", "<span class='heart'>♥</span> <s>4 ever</s> <s>4 now</s> TBD"],
    ["I'm going to ask Sam to the Apple Blossom dance.", "DON'T TELL ANYONE.", "<small>(this means you, Owen)</small>"],
    ["Roses are red,", "the Bay of Fundy is blue(ish),", "the tide comes in twice a day,", "and so does my crush on you"],
    ["You're cuter than a puffin.", "<small>...that's a compliment. Puffins are the cutest.</small>"],
    ["Will you sit with me at lunch? —A", "<small>p.s. I have the good cookies today</small>"],
    ["Dr. Alverez mows the lawn like FIVE times a week.", "The grass is scared."],
    ["Seymour has a hammer for every day of the year.", "I counted. <small>(I did not count.)</small>"],
    ["Captain Doucet says he wrestled a lobster the size of a canoe.", "Mom says that's \"a story\"."],
    ["Clara's chowder is the best in Nova Scotia.", "Maybe Canada. Maybe THE WORLD."],
    ["Routledge talks to his trees.", "I think they talk back."],
    ["Ranger MacLeod has 14 pockets.", "I asked what's in them. \"Ranger stuff.\""],
    ["Mateo gave me a free apple and winked.", "Best grocer ever. 10/10."],
    ["Mrs. Gable's pie went missing again.", "Suspects: squirrels, the ghost, my brother."],
    ["I SAW IT. The GIANT SQUIRREL.", "It was as big as a DOG!!!", "Nobody believes me."],
    ["Squirrel facts:", "1. They hide nuts", "2. Some are HUGE", "3. The more trees you chop, the closer it gets"],
    ["Science project: How big can a squirrel get?", "Hypothesis: very."],
    ["WANTED: Giant Squirrel", "Reward: one (1) acorn"],
    ["The old burned house has a GHOST.", "It's a nice ghost. It hums.", "My cousin heard it. My cousin is very honest."],
    ["Ghost survey:", "Real — 11", "Not real — 3", "Too scared to answer — 6"],
    ["I saw a light in the upstairs window of the burned house.", "Nobody lives there!!", "<small>(Dr. A said \"probably a reflection\". Probably.)</small>"],
    ["Dear Ghost,", "If you are friendly, please knock once.", "If you want pie, ask Mrs. Gable."],
    ["Spelling words:", "Blomidon  ·  Minas Basin", "Cape Split  ·  Annapolis", "<s>Fundy</s> Fundy  ·  amethyst"],
    ["Things I want to build:", "1. a treehouse", "2. a boat", "3. a treehouse ON a boat"],
    ["HOMEWORK due Friday", "<small>(it is Friday)</small>"],
    ["Field trip to Cape Split!!", "Bring: lunch, rain jacket, permission slip, courage"],
    ["Best smells:", "1. sawdust  2. low tide  3. Clara's café", "<small>(2 is debatable)</small>"]
  ];
  const NAMES = ["Emma B.", "Liam P.", "Ava M.", "Noah S.", "Olivia R.", "Owen T.", "Maya L.", "Ethan K.", "Chloe D.", "Jack F.", "Zoe A.", "Leo G."];
  function personalNotes() {
    const st = S(), out = [["The new woodworker at " + shop() + " smells like sawdust.", "Cool."]];
    if (ev("squirrel_escape").length) out.push(["The woodworker got chased by the giant squirrel", "and LIVED!!! Legend."]);
    if (st.boat) out.push(["I saw the woodworker's ROW BOAT at the dock.", "Can I have a ride?? Please??"]);
    if (st.voyage) out.push(["Someone saw two people in hooded cloaks", "rowing toward Cape Split at sunset.", "SPOOKY."]);
    if (storyStage() >= 2) out.push(["Somebody is fixing up the burned house.", "My mom cried a little. Happy crying."]);
    return out;
  }
  const DOODLES = {
    heart: '<path d="M30 50 C10 35 8 18 20 14 C27 12 30 18 30 22 C30 18 33 12 40 14 C52 18 50 35 30 50 Z"/>',
    squirrel: '<path d="M18 52 C14 40 20 30 30 32 C38 33 40 42 36 50 Z"/><circle cx="36" cy="26" r="7"/><path d="M38 20 l3 -6 l2 7"/><path d="M18 50 C2 44 4 20 16 14 C26 10 30 22 22 28 C16 32 12 38 18 50"/><circle cx="38" cy="25" r="1"/>',
    boat: '<path d="M8 40 L52 40 L46 50 L14 50 Z"/><path d="M30 40 L30 10 L48 36 Z"/><path d="M4 56 q6 -4 12 0 t12 0 t12 0 t12 0"/>',
    ghost: '<path d="M16 54 L16 28 C16 14 44 14 44 28 L44 54 L39 49 L34 54 L29 49 L24 54 L19 49 Z"/><circle cx="25" cy="30" r="2"/><circle cx="35" cy="30" r="2"/>',
    sun: '<circle cx="30" cy="30" r="10"/><path d="M30 8 v8 M30 44 v8 M8 30 h8 M44 30 h8 M14 14 l6 6 M40 40 l6 6 M46 14 l-6 6 M14 46 l6 -6"/>',
    tree: '<path d="M30 8 L44 30 L36 30 L48 46 L12 46 L24 30 L16 30 Z"/><path d="M30 46 v10"/>',
    star: '<path d="M30 8 L36 24 L52 24 L39 34 L44 50 L30 40 L16 50 L21 34 L8 24 L24 24 Z"/>'
  };
  const doodle = (name, rot) => `<svg class="doodle" viewBox="0 0 60 60" style="transform:rotate(${rot}deg)"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${DOODLES[name]}</g></svg>`;

  // one note per sheet of paper
  function paper(info) {
    const st = S(), r = rng(info.seed * 31 + info.index * 7919 + 17);
    const pool = r() < 0.3 ? MATH : r() < 0.2 ? personalNotes() : NOTES;
    const lines = pick(r, pool), ink = pick(r, ["pencil", "blue", "pencil", "purple"]), rot = ((r() - 0.5) * 3).toFixed(1);
    const dn = shuffle(r, Object.keys(DOODLES))[0];
    return `<div class="looseleaf">
        <div class="ll-holes"><i></i><i></i><i></i></div>
        <div class="ll-head"><span>Name: <em>${esc(pick(r, NAMES))}</em></span><span>Date: <em>${esc(st.season || "Spring")}, Day ${st.dayCount || 1}</em></span></div>
        <div class="ll-body"><div class="ll-block ${ink}" style="transform:rotate(${rot}deg)">${lines.map((l) => `<div>${l}</div>`).join("")}</div></div>
        ${r() < 0.6 ? `<div class="ll-doodle" style="bottom:${12 + Math.floor(r() * 20)}%;right:${6 + Math.floor(r() * 10)}%">${doodle(dn, Math.round((r() - 0.5) * 30))}</div>` : ""}
      </div>${backBtn("Put it back")}`;
  }

  const BOOKS = [
    "The Joy of Joinery", "Dovetails Without Tears", "Measure Twice: A Memoir", "Sharpening for Beginners (and Their Thumbs)",
    "Birdwatching in Nova Scotia", "Puffins, Petrels & You", "The Bay of Fundy: 100 Billion Tonnes of Tide", "The Tidal Bore Is Not Boring",
    "Teaching for Dummies", "How to Teach 30 Children and Remain Calm", "Rocks of Blomidon: Amethyst & Agate", "Apples of the Annapolis Valley",
    "Lighthouses of Nova Scotia", "Knots for Sailors and Shoelaces", "Fractions Are Your Friends", "The Big Book of Small Squirrels",
    "Squirrels: A Cautionary Tale", "So You Want to Build a Canoe", "Acadian Recipes Grandma Never Wrote Down", "Maple Syrup: A Sticky History",
    "Ghosts of the Annapolis Valley (Mostly Friendly)", "Cape Split Trail Guide, 1987 Edition", "Wood Glue: The Unauthorized Biography",
    "1001 Uses for Sawdust", "Fossils of Joggins", "How to Draw a Moose", "Advanced Napping", "Safety Glasses: Why You Look Great in Them",
    "Lost Library Book — Please Return to Dr. Alverez", "Whales of the Minas Basin", "The Carpenter's Square Explained", "Is It a Loon or a Duck?"
  ];
  const SPINE = ["#8a2f2f", "#2f5d8a", "#d9a43a", "#4e7a4a", "#6a3d7a", "#a8743f", "#3a3a4a", "#b85a3a", "#2f7d6d"];
  // books on the schoolhouse shelves that open: the safety answer key and the credits
  const READABLE = [
    { id: "answer_key", title: "Safety Test Answer Key", col: "#b8322a", h: 96, w: 50 },
    { id: "credits", title: "Credits", col: "#1f4f6e", h: 84, w: 42 }
  ];
  function shelf(info) {
    const r = rng(info.seed * 13 + info.index * 104729 + 5), broken = info.obj.fix && ACM.Repairs && !ACM.Repairs.fixed(info.obj.fix);
    const books = shuffle(r, BOOKS).slice(0, 8 + Math.floor(r() * 3)).map((t) => ({ t }));
    READABLE.forEach((b) => books.splice(Math.floor(r() * (books.length + 1)), 0, { t: b.title, book: b }));
    const spines = books.map(({ t, book }) => {
      const lean = broken ? ((r() - 0.3) * 18).toFixed(0) : (!book && r() < 0.12 ? -6 : 0);
      if (book) return `<button type="button" class="spine spine-read" data-book="${book.id}" title="Read: ${esc(t)}" style="background:${book.col};height:${book.h}%;width:${book.w}px;transform:rotate(${lean}deg)"><span>${esc(t)}</span></button>`;
      const c = pick(r, SPINE), h = 78 + Math.floor(r() * 22), w = 34 + Math.floor(r() * 14);
      return `<div class="spine" style="background:${c};height:${h}%;width:${w}px;transform:rotate(${lean}deg)"><span>${esc(t)}</span></div>`;
    }).join("");
    return `<div class="bookshelf${broken ? " broken" : ""}"><div class="shelf-row">${spines}</div><div class="shelf-board"></div></div>
      <p class="item-meta shelf-hint">Two of these books look well read. Click one to open it.</p>
      ${broken ? `<p class="item-meta" style="text-align:center">The shelf has sagged, and the books have all slid to one end.</p>` : ""}${backBtn()}`;
  }

  /* the Safety Test Answer Key: every permit test, its questions and the right answers (a study aid, kept on the shelf) */
  function answerKey() {
    const tests = ACM.SAFETY || [];
    const st = S(), done = (id) => !!(st.safety && st.safety[id] && st.safety[id].passed);
    const sections = tests.map((t) => `<details class="ak-test"><summary>${ACM.permitIcon ? ACM.permitIcon(t, 20) : ""} <strong>${esc(t.name)}</strong> <span class="item-meta">${t.q.length} questions${done(t.id) ? " · ✔ permit earned" : ""}</span></summary>
        <ol class="ak-list">${t.q.map((q) => `<li><span class="ak-q">${esc(q[0])}</span> <span class="sfr-ans ${q[1] ? "yes" : "no"}">${q[1] ? "✓ Yes" : "✗ No"}</span>${q[2] && !ACM.SAFETY_GRADE_UNCONFIRMED ? ' <span class="item-meta">(not graded yet)</span>' : ""}</li>`).join("")}</ol>
        ${t.tips && t.tips.length ? `<div class="ak-tips"><strong>Remember:</strong> ${t.tips.map(esc).join(" · ")}</div>` : ""}</details>`).join("");
    return `<p class="item-meta">Dr. Alverez's own copy, dog-eared and full of sticky notes. Open a test to see every question and the right answer. Read the "why" behind each one: in the real shop, nobody hands you the answer key.</p>
      <div class="ak">${sections}</div>`;
  }
  function credits() {
    return `<div class="credits-book">
        <p>Crafted lovingly by Andrew Seymour in Fall of 2026 after realizing that students no longer had the attention span for movies. Thanks to all my students who became beta testers. This game was inspired by the cozy indie game genre, like Stardew Valley and the need to instill woodworking knowledge in a new way. Thanks to all who helped and gave feedback.</p>
        <blockquote>"Experience is the best teacher"<cite>- Seymour</cite></blockquote>
      </div>`;
  }
  function openBook(id, info, game) {
    const b = READABLE.find((x) => x.id === id); if (!b) return;
    game.openModal(b.title === "Credits" ? "📘 Credits" : "📕 " + b.title, (id === "answer_key" ? answerKey() : credits()) +
      `<div class="dialog-actions"><button class="btn-brass btn-sm" id="book-back" data-space>← Back to the shelf</button><button class="btn-wood btn-sm" data-act="close">Close</button></div>`);
    document.getElementById("book-back").onclick = () => open(info, game);
    if (ACM.Audio) ACM.Audio.sfx("click");
  }

  /* ================================================================ Seymour's price tags */
  const TAGS = [
    ["Claw hammer", "$12"], ["Hammer (Seymour's father's)", "NOT FOR SALE. Stop asking."], ["Left-handed screwdriver", "$4. Ask for a demonstration."],
    ["Board stretcher", "Out of stock. Try Routledge."], ["Tartan paint", "Back-ordered since 1987"], ["Nails, assorted", "$1/lb. Sorted by size (not by me)."],
    ["Glass hammer", "Display only"], ["Sky hooks", "Ask at the counter"], ["Squirrel-proof bird feeder", "$18. Results not guaranteed."],
    ["Safety glasses", "$8. Look good, see good."], ["Sandpaper, 120 grit", "$1 a sheet. Smooth operator."], ["Elbow grease", "Free with every purchase"],
    ["Bucket of steam", "SOLD OUT"], ["Metric tape measure", "$9. Don't tell Dr. Alverez I stock these."], ["Very long ladder", "$40. Short ladder: $40. Same price, you decide."],
    ["Chisel, 1/2\"", "$14. Sharp. Please don't test it on your thumb."], ["Wood glue", "$6. Holds anything. Except grudges."]
  ];
  function priceTags(info) {
    const r = rng(info.seed * 17 + info.index * 31 + 3);
    const tags = shuffle(r, TAGS).slice(0, 6).map(([item, price]) => `<div class="ptag" style="transform:rotate(${((r() - 0.5) * 10).toFixed(1)}deg)"><i></i><b>${esc(item)}</b><span>${esc(price)}</span></div>`).join("");
    return `<div class="tagboard">${tags}</div>${backBtn()}`;
  }

  /* ================================================================ Clara's menu board */
  function menuBoard(info) {
    const st = S(), r = rng(info.seed * 23 + 7);
    const soup = { Spring: "Fiddlehead soup", Summer: "Lobster roll, buttered bun", Autumn: "Apple crisp, warm", Winter: "Rappie pie (Acadian, hearty)" }[st.season] || "Seafood chowder";
    const items = [[soup, "today only"], ["Seafood chowder", "always"]];
    const extras = [["Blueberry grunt", "with fresh cream"], ["Oatcakes", "two for a toonie"], ["Donair, Halifax style", "don't ask about the sauce"], ["Fishcakes & beans", "Saturday tradition"]];
    if (ev("squirrel_escape").length) extras.push(["The Squirrel Survivor", "double chowder, extra bread, eaten standing up just in case"]);
    if (st.boat) extras.push(["The Captain's Catch", "whatever Doucet says he caught"]);
    if (st.voyage) extras.push(["Cape Split Sunset", "blueberry grunt with a mysterious salt rim"]);
    shuffle(r, extras).slice(0, 2).forEach((x) => items.push(x));
    const fan = ((st.rel || {}).clara && ACM.NPC_HELPERS && ACM.NPC_HELPERS.heartsFor(st.rel.clara.pts) >= 6) ? `<div class="chalk-note">Window seat reserved: ${shop()} ♥</div>` : "";
    return `<div class="chalkboard-menu"><div class="chalk-title">Today's Specials</div>
      ${items.map(([n, d]) => `<div class="chalk-item"><span>${esc(n)}</span><em>${esc(d)}</em></div>`).join("")}
      <div class="chalk-foot">Ask about our ghost-pepper hot sauce. <small>(Not that kind of ghost.)</small></div>${fan}</div>${backBtn()}`;
  }

  /* ================================================================ council minutes */
  function minutes(info) {
    const r = rng(info.seed * 29 + 11);
    const items = shuffle(r, [
      "Motion to rename the giant squirrel \"Gerald\". Tabled. Again.",
      "Complaint received regarding the frequency of Dr. Alverez's lawn mowing. Council notes the lawn looks very nice.",
      "Captain Doucet requests a lighthouse, \"just a small one\". Referred to committee.",
      "Report: one (1) pie missing from Mrs. Gable's gatepost. No suspects. The ghost was not available for comment.",
      "Motion to welcome the new woodworker at " + shop() + ". Carried unanimously. Seymour seconded twice.",
      "Budget: $40 for bird seed. The squirrels have requested an increase.",
      "Ranger MacLeod reports a moose sighting. Upon review, it was a very large dog.",
      "Proposal to build a bridge to Cape Split. Defeated. \"That's what boats are for.\" — Capt. Doucet",
      "Clara's chowder named official village soup for the 14th year running. No other soups were nominated."
    ]).slice(0, 5);
    return `<div class="minutes"><div class="min-head">MINUTES<br><small>Blomidon Village Council · Regular Meeting</small></div>
      <ol>${items.map((t) => `<li>${t}</li>`).join("")}</ol>
      <div class="min-foot">Next meeting: when the tide allows.<br>Recorded by: the clerk (who would like a raise)</div></div>${backBtn()}`;
  }

  /* ================================================================ Captain Doucet's ship's log */
  function shipsLog(info) {
    const st = S(), r = rng(info.seed * 37 + 13), d0 = Math.max(1, (st.dayCount || 1) - 6);
    const tales = shuffle(r, [
      "Caught a cod the size of a dory. Released it out of respect.",
      "Fog so thick I could lean on it. Did.",
      "Tide went out so far I walked to New Brunswick for lunch. Back for supper.",
      "Arm-wrestled a lobster. Called it a draw. The lobster disagrees.",
      "Saw the sea serpent off Cape Split again. He's put on weight.",
      "Taught a gull to say \"ahoy\". It says it wrong, on purpose.",
      "Calm seas. Suspicious.",
      "Wind from the northeast. So was the chowder smell. Followed it to Clara's."
    ]).slice(0, 4);
    if (st.voyage) tales.push("Two hooded figures rowed past Cape Split at sunset. One of them rowed just like " + shop() + "'s grandfather did.");
    if (ACM.Repairs && !ACM.Repairs.fixed("side_4_rocker")) tales.push("Rocker lost a runner in the gale. Logging from the step.");
    return `<div class="logbook"><div class="lb-head">Ship's Log · Capt. A. Doucet (ret.)</div>
      ${tales.map((t, i) => `<div class="lb-row"><span>Day ${d0 + i}</span><p>${t}</p></div>`).join("")}</div>${backBtn("Tuck it back in the cushion")}`;
  }

  /* ================================================================ the recipe box (family kitchen) */
  function recipeBox(info) {
    const r = rng(info.seed * 41 + 19);
    const cards = [
      { t: "Nell's Blueberry Grunt", by: "nell", lines: ["4 cups wild blueberries", "1/2 cup sugar, a squeeze of lemon", "Dumplings on top, lid ON, no peeking!", "<em>The grandchild gets the first bowl. — N.</em>"] },
      { t: "Mrs. Gable's Apple Pie", by: "gable", lines: ["6 Gravensteins, sliced thin", "Cinnamon, nutmeg, a little patience", "Pastry secret: <span class='smudge'>████ ███ ████</span>", "<em>Nell — you will NEVER get it out of me. — G.</em>"] },
      { t: "Nell's Oatcakes", by: "nell", lines: ["2 cups oats, 1 cup flour", "Butter, brown sugar, pinch of salt", "Roll thin, cut square, bake till golden", "<em>Don't let Gable see this one.</em>"] },
      { t: "Fishcakes (from Captain D.)", by: "doucet", lines: ["Salt cod, soaked overnight", "Mashed potato, onion, savoury", "Fry in a hot pan, serve with chow", "<em>Doucet swears it's his mother's. It's mine. — N.</em>"] },
      { t: "Nell's Molasses Cookies", by: "nell", lines: ["Molasses, ginger, a good dose of butter", "Roll in sugar before baking", "<em>One for each little one, and one left on the sill for whoever's listening.</em>"] }
    ];
    let c = pick(r, cards);
    if (storyStage() >= 5 && r() < 0.35) c = { t: "(no title)", by: "ghost", lines: ["Thank you for bringing my kitchen back.", "The kettle's always on.", "<em>— N.</em>"] };
    return `<div class="recipe-card ${c.by}"><div class="rc-title">${esc(c.t)}</div>${c.lines.map((l) => `<div class="rc-line">${l}</div>`).join("")}</div>${backBtn("Back in the box")}`;
  }

  /* ================================================================ the mantel above the stove */
  function mantel() {
    const st = S(), stage = storyStage();
    if (stage < 3) return `<div class="mantel scorched"><div class="mt-shelf"></div>
      <p class="mt-text">The mantel above the old stove is scorched black. A cracked photo frame lies face down. You leave it be, for now.</p></div>${backBtn()}`;
    const letter = st.voyage ? `<div class="mt-letter"><p>If you're reading this, you found your way to Cape Split.</p>
        <p>Your grandfather and I rowed out there every summer, the evening the tide turned. We always said we'd take you one day.</p>
        <p>I'm so glad somebody did.</p><p class="sig">— Nell</p></div>` : "";
    return `<div class="mantel"><div class="mt-shelf"></div>
      <div class="mt-photo"><svg viewBox="0 0 120 90"><rect width="120" height="90" fill="#c9b48e"/><rect x="10" y="40" width="70" height="40" fill="#8a7458"/><polygon points="6,42 45,18 84,42" fill="#6e5c44"/><rect x="38" y="56" width="14" height="24" fill="#5a4a36"/>
        <circle cx="94" cy="44" r="6" fill="#5a4a36"/><rect x="88" y="50" width="12" height="28" rx="4" fill="#6e5c44"/><circle cx="108" cy="46" r="5.5" fill="#5a4a36"/><rect x="102" y="51" width="12" height="27" rx="5" fill="#7e6a50"/></svg>
        <p>Your grandparents in front of the workshop, younger than you've ever seen them.</p></div>
      <div class="mt-sprig">🌿 <span>A pressed alder sprig, tucked in the frame.</span></div>${letter}</div>${backBtn()}`;
  }

  /* ================================================================ your scrap bin and shop calendar */
  function scrapBin(info) {
    const r = rng(info.seed * 43 + 23);
    const delivered = ev("deliver").slice(-6), notes = ["too short by 1/8\", never again", "measured twice, cut once, cut again", "nice grain, saving this", "the knot won", "test joint #4: finally", "doodled a squirrel on this one"];
    const offcuts = delivered.length ? delivered.map((d) => {
      const pj = (ACM.PROJECTS || []).find((p) => p.id === d.pid);
      return `<li><b>${esc(pj ? pj.title : "an offcut")}</b>: "${esc(pick(r, notes))}"</li>`;
    }).join("") : `<li>Just sawdust so far, and a pencil stub.</li>`;
    const cal = [];
    const first = ev("deliver")[0]; if (first) cal.push(["Day " + first.d, "first commission delivered!"]);
    ev("safety").filter((e) => e.ok).slice(0, 2).forEach((e) => { const p = (ACM.SAFETY || []).find((x) => x.id === e.id); cal.push(["Day " + e.d, (p ? p.name : "safety") + " permit ✓"]); });
    const bb = ev("boat_built")[0]; if (bb) cal.push(["Day " + bb.d, "ROW BOAT launched"]);
    const sq = ev("squirrel")[0]; if (sq) cal.push(["Day " + sq.d, "squirrel. do NOT talk about it"]);
    const vy = ev("voyage")[0]; if (vy) cal.push(["Day " + vy.d, "Cape Split?? (dream??)"]);
    if (!cal.length) cal.push(["Day " + (S().dayCount || 1), "start something worth writing down"]);
    return `<div class="scrapbin"><div class="sb-col"><div class="sb-title">Under the sawhorses: the scrap bin</div><ul>${offcuts}</ul></div>
      <div class="sb-cal"><div class="sb-title">Shop calendar (pencil)</div>${cal.map(([d, t]) => `<div class="cal-row"><span>${esc(d)}</span>${esc(t)}</div>`).join("")}</div></div>${backBtn()}`;
  }

  /* ================================================================ carved into the sawmill's oldest log */
  function carving() {
    const rings = Array.from({ length: 14 }, (_, i) => `<circle cx="150" cy="150" r="${10 + i * 10 + (i % 3)}" fill="none" stroke="${i % 2 ? "#a77a44" : "#c99a5e"}" stroke-width="${i % 2 ? 3 : 6}"/>`).join("");
    return `<div class="endgrain"><svg viewBox="0 0 300 300"><circle cx="150" cy="150" r="148" fill="#6a4426"/><circle cx="150" cy="150" r="140" fill="#d8b07a"/>${rings}
        <path d="M150 150 L235 70" stroke="#5a3a22" stroke-width="3"/>
        <text x="150" y="120" text-anchor="middle" class="carve">N. + R.</text><text x="150" y="152" text-anchor="middle" class="carve small">first board · 1962</text>
        <text x="150" y="200" text-anchor="middle" class="carve tiny">measure twice!</text></svg>
      <p>Carved into the end of the oldest log in the pile, under years of sawdust.</p></div>${backBtn()}`;
  }

  /* ================================================================ Ranger MacLeod's margin notes (on the forest map) */
  function marginNotes() {
    const r = rng(((S() && S().dayCount) || 1) * 47);
    return shuffle(r, [
      "Moose sighting? Possibly a very large dog.", "Trail 4 bridge: out. Back. Out again.", "Eagle nest: DO NOT DISTURB (the eagle agrees).",
      "Squirrel tracks. WAY too big. Not reporting this.", "Cape Split: best sunset in N.S. Don't tell the tourists.",
      "Lost: one hiking boot (left). Found: one hiking boot (right).", "Amethyst on the beach at low tide. Look, don't take.", "Fiddleheads: here. (Shh.)"
    ]).slice(0, 3);
  }

  /* ================================================================ wrong-number texts */
  const WRONG = [
    "Hi is this the Cape Split parking lot?? we're at a sign that says BLOMIDON",
    "Kevin are you still at the lookoff, we have your sandwich",
    "the tide came in and our car is fine but our picnic is now in New Brunswick",
    "Is this the lighthouse? We saw a light. Was it you?",
    "sorry wrong number. but if you're near Cape Split, the view is amazing right now",
    "do you know if the ghost tour runs on Tuesdays"
  ];
  function wrongNumber(seed) { const r = rng(seed); return pick(r, WRONG); }

  /* ================================================================ dispatch */
  const SECRETS = {
    school: { pupil_desk: ["Someone's paper", paper, "egg-paper"], bookcase: ["The bookshelf", shelf, "egg-shelf"] },
    hardware: { shelf: ["Price tags", priceTags, "egg-shelf"] },
    cafe: { menu: ["Today's specials", menuBoard, "egg-shelf"] },
    council: { long_table: ["Meeting minutes", minutes, "egg-paper"] },
    sawmill: { logs: ["The oldest log", carving, "egg-shelf"] },
    legacy: { table: ["The recipe box", recipeBox, "egg-paper"], stove: ["The mantel", mantel, "egg-shelf"] },
    outdoor: { rocker: ["Captain Doucet's ship's log", shipsLog, "egg-paper"], sawhorses: ["The scrap bin", scrapBin, "egg-shelf"] }
  };
  // shop machines and tools open a Tech Ed close-up instead (ACM.ShopFX)
  const INSPECT = { machine: null, nature: null, sawmill: { sawmachine: 1 }, shed: { toolrack: 1 } };
  const inspectable = (building, kind) => !!(ACM.ShopFX && building in INSPECT && (INSPECT[building] ? INSPECT[building][kind] : ACM.ShopFX.has(kind)));
  function isSecret(building, kind) { return inspectable(building, kind) || !!(SECRETS[building] && SECRETS[building][kind]); }

  /* ================================================================ your handiwork
     Examining something you repaired (a delivered commission): what you made, who it's for, what it means to the
     village, and a reminder that you made it with your own hands. */
  const HANDS = [
    "You measured it, cut it and put it together yourself. Not bought, not printed: made.",
    "Every cut you measured twice and every nail you set straight is still in there, doing its job.",
    "Plenty of people can buy things. Fewer can make them. You're one of the ones who can.",
    "It started as a rough board and an idea. Your hands did the rest.",
    "Somewhere in there are your pencil marks. That's your signature.",
    "Good work gets used every day and nobody has to think about it. This is good work."
  ];
  const plural = (n, w) => n + " " + w + (n === 1 ? "" : "s");
  function prideInfo(fix) {
    const R = ACM.REPAIRS && ACM.REPAIRS[fix];
    if (!R) return null;
    const pj = (ACM.PROJECTS || []).find((x) => x.id === fix) || {};
    const age = ACM.Repairs.age(fix);
    const when = age == null || age >= 99 ? "a while back" : age === 0 ? "today" : age === 1 ? "yesterday" : plural(age, "day") + " ago";
    const [done, total] = ACM.Repairs.count();
    const client = String(pj.client || "").replace(/\s*\(.*\)\s*$/, "");
    return { R, pj, when, done, total, client };
  }
  function prideCard(info) {
    const d = prideInfo(info.fix); if (!d) return "";
    const r = rng((info.index + 1) * 977 + (S().dayCount || 1) * 131);
    return `<div class="pride">
        <div class="pride-burst" aria-hidden="true">${"<i></i>".repeat(8)}</div>
        <div class="pride-badge">🔨</div>
        <div class="pride-kicker">Your handiwork</div>
        <h3 class="pride-title">${esc(d.R.label)}</h3>
        <p class="pride-made">You built ${d.pj.title ? `the <strong>${esc(d.pj.title)}</strong>` : "this"}${d.client ? ` for ${esc(d.client)}` : ""}, ${esc(d.when)}.</p>
        <p class="pride-community">${esc(d.R.pride || d.R.fixed)}</p>
        <p class="pride-hands">${esc(pick(r, HANDS))}</p>
        <div class="pride-foot"><span>Village repairs: <strong>${d.done} of ${d.total}</strong></span><span class="pm-bar"><b style="width:${Math.round(100 * d.done / Math.max(1, d.total))}%"></b></span></div>
        <div class="dialog-actions" style="justify-content:center"><button class="btn-brass" data-act="close" data-space>Admire it a moment</button></div>
      </div>`;
  }
  // a short ribbon over things that already open something of their own (the bookcase, the rocker, the archive table)
  function prideRibbon(info) {
    const d = prideInfo(info.fix); if (!d) return "";
    return `<div class="pride-ribbon">🔨 <strong>Your handiwork.</strong> ${esc(d.R.pride || d.R.fixed)}</div>`;
  }

  function open(info, game) {
    if (info && game && inspectable(info.building, info.kind)) { ACM.ShopFX.inspect(info.kind, game); if (ACM.Audio) ACM.Audio.sfx("click"); return; }
    if (info && game && info.kind === "repair") {
      game.openModal("Your Handiwork", prideCard(info));
      const box = document.getElementById("modal-box");
      if (box) box.classList.add("pride-mode");
      if (ACM.Audio) ACM.Audio.sfx("good");
      return;
    }
    const def = info && SECRETS[info.building] && SECRETS[info.building][info.kind];
    if (!def || !game) return;
    game.openModal(def[0], (info.fix ? prideRibbon(info) : "") + def[1](info));
    const box = document.getElementById("modal-box");
    if (box) box.classList.add("egg-mode", def[2]);
    document.querySelectorAll("#modal-body [data-book]").forEach((b) => (b.onclick = () => openBook(b.dataset.book, info, game)));
    if (ACM.Audio) ACM.Audio.sfx("talk");
  }

  return { open, isSecret, marginNotes, wrongNumber };
})();
