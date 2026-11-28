window.ACM = window.ACM || {};

/**
 * ACM.Eggs: little hidden extras. Nothing marks them; you find them by facing an object and pressing E
 * (or clicking it). The schoolhouse papers and the books on the shelves are shuffled every time you walk in.
 *   pupil_desk -> a sheet of looseleaf: trades maths, crush notes, cheeky remarks about the neighbours,
 *                 giant-squirrel sightings, ghost rumours, doodles (some lines notice what the player has done)
 *   bookcase   -> a shelf of spines: woodworking, Nova Scotia nature and history, and some silly titles
 */
ACM.Eggs = (function () {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  // small seeded random generator, so each desk keeps its paper until you leave the building
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  function shuffle(r, arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  /* ---------------------------------------------------------------- what the pupils wrote */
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
    ["2 1/2 cm ≈ 1 inch", "(Dr. A says \"close enough for a birdhouse\")"]
  ];
  const MATH_WRONG = [
    ["1/2 + 1/4 = 2/6", "<span class='red'>✗ Common denominator! 2/4 + 1/4 = 3/4</span>"],
    ["7/8 − 1/2 = 6/6 = 1", "<span class='red'>✗ 7/8 − 4/8 = 3/8. So close!</span>"],
    ["12\" × 3 = 3 feet... = 1 yard?? = 1 metre", "<span class='red'>✗ A metre is about 39\". Nice try.</span>"]
  ];
  const CRUSH = [
    ["Dear M,", "Do you like me?", "☐ yes   ☐ no   ☐ maybe", "(check one)"],
    ["J.T. + R.M.", "<span class='heart'>♥</span> <s>4 ever</s> <s>4 now</s> TBD"],
    ["I'm going to ask Sam to the Apple Blossom dance.", "DON'T TELL ANYONE.", "<small>(this means you, Owen)</small>"],
    ["Roses are red,", "the Bay of Fundy is blue(ish),", "the tide comes in twice a day,", "and so does my crush on you"],
    ["You're cuter than a puffin.", "<small>...that's a compliment. Puffins are the cutest.</small>"],
    ["Will you sit with me at lunch? —A", "<small>p.s. I have the good cookies today</small>"]
  ];
  const TOWN = [
    ["Dr. Alverez mows the lawn like FIVE times a week.", "The grass is scared."],
    ["Seymour has a hammer for every day of the year.", "I counted. <small>(I did not count.)</small>"],
    ["Captain Doucet says he wrestled a lobster the size of a canoe.", "Mom says that's \"a story\"."],
    ["Clara's chowder is the best in Nova Scotia.", "Maybe Canada. Maybe THE WORLD."],
    ["Routledge talks to his trees.", "I think they talk back."],
    ["Ranger MacLeod has 14 pockets.", "I asked what's in them. \"Ranger stuff.\""],
    ["Mateo gave me a free apple and winked.", "Best grocer ever. 10/10."],
    ["Mrs. Gable's pie went missing again.", "Suspects: squirrels, the ghost, my brother."]
  ];
  const SQUIRREL = [
    ["I SAW IT. The GIANT SQUIRREL.", "It was as big as a DOG!!!", "Nobody believes me."],
    ["Squirrel facts:", "1. They hide nuts", "2. Some are HUGE", "3. Don't chop too many trees in one day"],
    ["Science project: How big can a squirrel get?", "Hypothesis: very."],
    ["WANTED: Giant Squirrel", "Reward: one (1) acorn"]
  ];
  const GHOST = [
    ["The old burned house has a GHOST.", "It's a nice ghost. It hums.", "My cousin heard it. My cousin is very honest."],
    ["Ghost survey:", "Real — 11", "Not real — 3", "Too scared to answer — 6"],
    ["I saw a light in the upstairs window of the burned house.", "Nobody lives there!!", "<small>(Dr. A said \"probably a reflection\". Probably.)</small>"],
    ["Dear Ghost,", "If you are friendly, please knock once.", "If you want pie, ask Mrs. Gable."]
  ];
  const MISC = [
    ["Spelling words:", "Blomidon  ·  Minas Basin", "Cape Split  ·  Annapolis", "<s>Fundy</s> Fundy  ·  amethyst"],
    ["Things I want to build:", "1. a treehouse", "2. a boat", "3. a treehouse ON a boat"],
    ["HOMEWORK due Friday", "<small>(it is Friday)</small>"],
    ["Field trip to Cape Split!!", "Bring: lunch, rain jacket, permission slip, courage"],
    ["Best smells:", "1. sawdust  2. low tide  3. Clara's café", "<small>(2 is debatable)</small>"]
  ];
  const NAMES = ["Emma B.", "Liam P.", "Ava M.", "Noah S.", "Olivia R.", "Owen T.", "Maya L.", "Ethan K.", "Chloe D.", "Jack F.", "Zoe A.", "Leo G."];

  // lines that notice what the player has been up to
  function personal(st) {
    const out = [], ev = st.events || [];
    const shop = esc(st.shopName || "the old workshop");
    out.push(["The new woodworker at " + shop + " smells like sawdust.", "Cool."]);
    if (ev.some((e) => e.t === "squirrel_escape")) out.push(["The woodworker got chased by the giant squirrel", "and LIVED!!! Legend."]);
    if (st.boat) out.push(["I saw the woodworker's ROW BOAT at the dock.", "Can I have a ride?? Please??"]);
    if (st.voyage) out.push(["Someone saw two people in hooded cloaks", "rowing toward Cape Split at sunset.", "SPOOKY."]);
    if (st.story && st.story.stage >= 2) out.push(["Somebody is fixing up the burned house.", "My mom cried a little. Happy crying."]);
    return out;
  }

  /* little pencil doodles for the margins */
  const DOODLES = {
    heart: '<path d="M30 50 C10 35 8 18 20 14 C27 12 30 18 30 22 C30 18 33 12 40 14 C52 18 50 35 30 50 Z"/>',
    squirrel: '<path d="M18 52 C14 40 20 30 30 32 C38 33 40 42 36 50 Z"/><circle cx="36" cy="26" r="7"/><path d="M38 20 l3 -6 l2 7"/><path d="M18 50 C2 44 4 20 16 14 C26 10 30 22 22 28 C16 32 12 38 18 50"/><circle cx="38" cy="25" r="1"/>',
    boat: '<path d="M8 40 L52 40 L46 50 L14 50 Z"/><path d="M30 40 L30 10 L48 36 Z"/><path d="M4 56 q6 -4 12 0 t12 0 t12 0 t12 0"/>',
    ghost: '<path d="M16 54 L16 28 C16 14 44 14 44 28 L44 54 L39 49 L34 54 L29 49 L24 54 L19 49 Z"/><circle cx="25" cy="30" r="2"/><circle cx="35" cy="30" r="2"/>',
    sun: '<circle cx="30" cy="30" r="10"/><path d="M30 8 v8 M30 44 v8 M8 30 h8 M44 30 h8 M14 14 l6 6 M40 40 l6 6 M46 14 l-6 6 M14 46 l6 -6"/>',
    tree: '<path d="M30 8 L44 30 L36 30 L48 46 L12 46 L24 30 L16 30 Z"/><path d="M30 46 v10"/>',
    star: '<path d="M30 8 L36 24 L52 24 L39 34 L44 50 L30 40 L16 50 L21 34 L8 24 L24 24 Z"/>'
  };
  function doodle(name, rot) {
    return `<svg class="doodle" viewBox="0 0 60 60" style="transform:rotate(${rot}deg)"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${DOODLES[name]}</g></svg>`;
  }

  function paper(info, game) {
    const st = game.state, r = rng(info.seed * 31 + info.index * 7919 + 17);
    const name = pick(r, NAMES), sheets = [];
    // every sheet gets one bit of maths, then a mix of the rest
    sheets.push(r() < 0.3 ? pick(r, MATH_WRONG) : pick(r, MATH));
    const pools = shuffle(r, [CRUSH, TOWN, SQUIRREL, GHOST, MISC, TOWN, personal(st)].filter((p) => p.length));
    const n = 2 + Math.floor(r() * 2);
    for (let i = 0; i < n && i < pools.length; i++) sheets.push(pick(r, pools[i]));
    const inks = ["pencil", "blue", "pencil", "purple"];
    const blocks = sheets.map((lines, i) => {
      const ink = i === 0 ? "pencil" : pick(r, inks), rot = ((r() - 0.5) * 3).toFixed(1), indent = Math.floor(r() * 3) * 6;
      return `<div class="ll-block ${ink}" style="transform:rotate(${rot}deg);margin-left:${indent}%">${lines.map((l) => `<div>${l}</div>`).join("")}</div>`;
    }).join("");
    const dnames = shuffle(r, Object.keys(DOODLES)).slice(0, 1 + Math.floor(r() * 2));
    const doodles = dnames.map((d, i) => `<div class="ll-doodle" style="top:${18 + i * 38 + Math.floor(r() * 10)}%;right:${4 + Math.floor(r() * 6)}%">${doodle(d, Math.round((r() - 0.5) * 30))}</div>`).join("");
    const dayLine = esc(st.season || "Spring") + ", Day " + (st.dayCount || 1);
    return `<div class="looseleaf">
        <div class="ll-holes"><i></i><i></i><i></i></div>
        <div class="ll-head"><span>Name: <em>${esc(name)}</em></span><span>Date: <em>${dayLine}</em></span></div>
        <div class="ll-body">${blocks}</div>${doodles}
      </div>
      <div class="dialog-actions" style="justify-content:center"><button class="btn-wood btn-sm" data-act="close" data-space>Put it back</button></div>`;
  }

  /* ---------------------------------------------------------------- the bookshelves */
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
  function shelf(info, game) {
    const r = rng(info.seed * 13 + info.index * 104729 + 5), broken = info.obj.fix && ACM.Repairs && !ACM.Repairs.fixed(info.obj.fix);
    const books = shuffle(r, BOOKS).slice(0, 9 + Math.floor(r() * 3));
    const spines = books.map((t) => {
      const c = pick(r, SPINE), h = 78 + Math.floor(r() * 22), w = 34 + Math.floor(r() * 14), lean = broken ? ((r() - 0.3) * 18).toFixed(0) : (r() < 0.12 ? -6 : 0);
      return `<div class="spine" style="background:${c};height:${h}%;width:${w}px;transform:rotate(${lean}deg)"><span>${esc(t)}</span></div>`;
    }).join("");
    return `<div class="bookshelf${broken ? " broken" : ""}"><div class="shelf-row">${spines}</div><div class="shelf-board"></div></div>
      ${broken ? `<p class="item-meta" style="text-align:center">The shelf has sagged, and the books have all slid to one end.</p>` : ""}
      <div class="dialog-actions" style="justify-content:center"><button class="btn-wood btn-sm" data-act="close" data-space>Back</button></div>`;
  }

  /* ---------------------------------------------------------------- open */
  function open(info, game) {
    if (!info || !game) return;
    let title, html, mode;
    if (info.kind === "pupil_desk") { title = "Someone's paper"; html = paper(info, game); mode = "egg-paper"; }
    else if (info.kind === "bookcase") { title = "The bookshelf"; html = shelf(info, game); mode = "egg-shelf"; }
    else return;
    game.openModal(title, html);
    const box = document.getElementById("modal-box");
    if (box) box.classList.add("egg-mode", mode);
    if (ACM.Audio) ACM.Audio.sfx(info.kind === "pupil_desk" ? "talk" : "good");
  }

  return { open };
})();
