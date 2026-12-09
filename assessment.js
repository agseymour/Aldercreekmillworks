window.ACM = window.ACM || {};

/**
 * ACM.Assessment: the skills check that brackets the game.
 *
 *   Intake: on a new workshop's first sign-in, before any gameplay, Seymour welcomes the player to Blomidon and asks
 *           ten quick questions, two from each of five categories, drawn at random from the pool below. Nothing is
 *           marked right or wrong on screen: answers are only recorded, for the teacher dashboard.
 *   Exit:   the morning after Nell's house is restored, Seymour comes back with the SAME ten questions (options
 *           reshuffled). Afterwards the player sees their intake score, their in-game accuracy in the same five
 *           categories, and their exit score.
 *
 * In-game accuracy is tallied from the learning events the game already logs (measuring and squaring challenges,
 * trade quizzes, safety permit tests, setting boards down with the grain, picking drill bits, fastening), and kept
 * as running totals in the save so it survives the event log being trimmed.
 *
 * Save data: state.assess = { pre: {day, at, qs:[id], ans:{id:{p,ok}}, score}, post: {...}, tally: {cat:{ok,n}}, game: {cat:{ok,n}} }
 * Also loaded by teacher.html (question text and scoring), so nothing here may assume the game is running.
 */
ACM.Assessment = (function () {
  const CATS = [
    { id: "measure", name: "Measurement", icon: "📏" },
    { id: "square", name: "Using a square", icon: "📐" },
    { id: "safety", name: "Safety", icon: "🦺" },
    { id: "grain", name: "Wood grain", icon: "🪵" },
    { id: "tools", name: "Tool use", icon: "🛠️" }
  ];
  const PER_CAT = 2;
  const NOT_SURE = "I'm not sure";

  /* ------------------------------------------------------------------ small drawings for the questions */
  const svg = (inner, w, h) => `<svg viewBox="0 0 ${w || 320} ${h || 150}" width="${w || 320}" height="${h || 150}" xmlns="http://www.w3.org/2000/svg" style="max-width:100%;height:auto;">${inner}</svg>`;
  const BOARD = "#d9a066", BOARD_D = "#a8743e", INK = "#3b2416", STEEL = "#9aa5b1", STEEL_D = "#5e6873";
  // face grain: a board with gently wavy grain lines
  function grainBoard(x, y, w, h, n) {
    let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${BOARD}" stroke="${INK}" stroke-width="2"/>`;
    for (let i = 1; i < (n || 5); i++) { const gy = y + (h * i) / (n || 5); s += `<path d="M${x + 4} ${gy} q ${w / 4} -5 ${w / 2} 0 t ${w / 2 - 8} 0" fill="none" stroke="${BOARD_D}" stroke-width="1.5"/>`; }
    return s;
  }
  // a square (blade + stock) against a board's edge; gap: 0 square, >0 light at the far end of the blade
  function squareOnBoard(gap) {
    const tilt = gap > 0 ? -4 : gap < 0 ? 4 : 0;
    return svg(`${grainBoard(40, 60, 240, 70, 4)}
      <g transform="rotate(${tilt} 120 60)">
        <rect x="104" y="18" width="18" height="44" fill="${STEEL_D}" stroke="${INK}" stroke-width="1.5"/>
        <rect x="120" y="44" width="150" height="14" fill="${STEEL}" stroke="${INK}" stroke-width="1.5"/>
        ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => `<line x1="${130 + i * 14}" y1="44" x2="${130 + i * 14}" y2="${i % 2 ? 49 : 52}" stroke="${INK}"/>`).join("")}
      </g>
      ${gap ? `<path d="M${gap > 0 ? 250 : 130} 58 l 10 0" stroke="#fff6a8" stroke-width="3"/><text x="${gap > 0 ? 300 : 100}" y="16" font-size="12" fill="${INK}" text-anchor="${gap > 0 ? "end" : "start"}">light shows here</text><path d="M${gap > 0 ? 258 : 138} 24 L ${gap > 0 ? 256 : 134} 52" stroke="${INK}" marker-end="url(#ah)"/>` : ""}
      <defs><marker id="ah" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto"><path d="M0 0 L6 3 L0 6z" fill="${INK}"/></marker></defs>`);
  }
  function frameDiagonals(d1, d2) {
    return svg(`<rect x="60" y="20" width="200" height="110" fill="none" stroke="${BOARD_D}" stroke-width="14"/>
      <line x1="60" y1="20" x2="260" y2="130" stroke="#b91c1c" stroke-width="2" stroke-dasharray="6 4"/>
      <line x1="260" y1="20" x2="60" y2="130" stroke="#1d4ed8" stroke-width="2" stroke-dasharray="6 4"/>
      <text x="96" y="62" font-size="14" font-weight="bold" fill="#b91c1c">${d1}</text>
      <text x="184" y="62" font-size="14" font-weight="bold" fill="#1d4ed8">${d2}</text>`);
  }
  function triangle345() {
    return svg(`<path d="M70 130 L 250 130 L 70 20 Z" fill="#f6e7c4" stroke="${INK}" stroke-width="2"/>
      <rect x="70" y="116" width="14" height="14" fill="none" stroke="${INK}"/>
      <text x="150" y="146" font-size="14" fill="${INK}" text-anchor="middle">4 ft</text>
      <text x="44" y="80" font-size="14" fill="${INK}">3 ft</text>
      <text x="170" y="68" font-size="16" font-weight="bold" fill="#b91c1c">? ft</text>`);
  }
  function boardFaces() {
    // a board drawn in 3D with its end, edge and face lettered
    return svg(`<path d="M60 70 L 230 70 L 270 40 L 100 40 Z" fill="#e3b479" stroke="${INK}" stroke-width="2"/>
      <path d="M60 70 L 230 70 L 230 110 L 60 110 Z" fill="${BOARD}" stroke="${INK}" stroke-width="2"/>
      <path d="M230 70 L 270 40 L 270 80 L 230 110 Z" fill="#c98b4e" stroke="${INK}" stroke-width="2"/>
      ${[0, 1, 2, 3].map((i) => `<path d="M${236 + i * 2} ${102 - i * 7} q 14 -14 28 -32" fill="none" stroke="${BOARD_D}" stroke-width="1.3"/>`).join("")}
      ${[0, 1, 2].map((i) => `<path d="M70 ${80 + i * 10} q 70 -4 150 0" fill="none" stroke="${BOARD_D}" stroke-width="1.2"/>`).join("")}
      <circle cx="252" cy="76" r="11" fill="#fff" stroke="${INK}"/><text x="252" y="81" font-size="13" font-weight="bold" text-anchor="middle">A</text>
      <circle cx="160" cy="55" r="11" fill="#fff" stroke="${INK}"/><text x="160" y="60" font-size="13" font-weight="bold" text-anchor="middle">B</text>
      <circle cx="145" cy="90" r="11" fill="#fff" stroke="${INK}"/><text x="145" y="95" font-size="13" font-weight="bold" text-anchor="middle">C</text>`);
  }
  function endGrain() {
    let rings = "";
    for (let i = 1; i <= 7; i++) rings += `<ellipse cx="60" cy="150" rx="${i * 24}" ry="${i * 22}" fill="none" stroke="${BOARD_D}" stroke-width="2"/>`;
    return svg(`<defs><clipPath id="eg"><rect x="80" y="30" width="160" height="90"/></clipPath></defs>
      <rect x="80" y="30" width="160" height="90" fill="${BOARD}"/><g clip-path="url(#eg)">${rings}</g>
      <rect x="80" y="30" width="160" height="90" fill="none" stroke="${INK}" stroke-width="2"/>`);
  }
  function grainArrows() {
    return svg(`${grainBoard(20, 40, 250, 80, 5)}
      <path d="M40 25 L 250 25" stroke="#15803d" stroke-width="3" marker-end="url(#ga)" marker-start="url(#ga)"/><text x="145" y="18" font-size="13" text-anchor="middle" fill="#15803d" font-weight="bold">A</text>
      <path d="M290 48 L 290 112" stroke="#b91c1c" stroke-width="3" marker-end="url(#gb)" marker-start="url(#gb)"/><text x="304" y="85" font-size="13" fill="#b91c1c" font-weight="bold">B</text>
      <defs><marker id="ga" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto-start-reverse"><path d="M0 0 L6 3 L0 6z" fill="#15803d"/></marker>
      <marker id="gb" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto-start-reverse"><path d="M0 0 L6 3 L0 6z" fill="#b91c1c"/></marker></defs>`);
  }
  function shelfSpan() {
    return svg(`<rect x="30" y="30" width="14" height="110" fill="${BOARD_D}"/><rect x="276" y="30" width="14" height="110" fill="${BOARD_D}"/>
      <g><rect x="44" y="60" width="232" height="16" fill="${BOARD}" stroke="${INK}" stroke-width="2"/>
      ${[0, 1].map((i) => `<path d="M48 ${66 + i * 5} q 110 -3 224 0" fill="none" stroke="${BOARD_D}"/>`).join("")}</g>
      <rect x="130" y="34" width="22" height="26" fill="#8a2f2f"/><rect x="154" y="38" width="18" height="22" fill="#2f5d8a"/><rect x="174" y="30" width="20" height="30" fill="#4e7a4a"/>
      <text x="160" y="100" font-size="13" text-anchor="middle" fill="${INK}">A shelf, loaded with books</text>`);
  }
  function plannerFeed() {
    // a board going into a planer: grain lines slope one way; which end first?
    let lines = "";
    for (let i = 0; i < 6; i++) lines += `<line x1="${70 + i * 34}" y1="110" x2="${100 + i * 34}" y2="70" stroke="${BOARD_D}" stroke-width="2"/>`;
    return svg(`<rect x="50" y="70" width="220" height="40" fill="${BOARD}" stroke="${INK}" stroke-width="2"/>${lines}
      <text x="40" y="96" font-size="16" font-weight="bold" fill="${INK}" text-anchor="end">L</text><text x="280" y="96" font-size="16" font-weight="bold" fill="${INK}">R</text>
      <text x="160" y="138" font-size="12" text-anchor="middle" fill="${INK}">Side view: grain lines run up toward the right</text>`);
  }
  function fractionBars() {
    return svg(`<rect x="40" y="40" width="150" height="24" fill="#d97706" stroke="${INK}"/><text x="200" y="58" font-size="15" fill="${INK}">A</text>
      <rect x="40" y="90" width="180" height="24" fill="#2563eb" stroke="${INK}"/><text x="230" y="108" font-size="15" fill="${INK}">B</text>
      <text x="160" y="140" font-size="12" text-anchor="middle" fill="${INK}">(not to scale)</text>`, 320, 150);
  }
  function cutBoard() {
    return svg(`${grainBoard(20, 50, 280, 40, 3)}<line x1="125" y1="40" x2="125" y2="100" stroke="#b91c1c" stroke-width="2" stroke-dasharray="5 3"/>
      <path d="M20 115 L 125 115" stroke="${INK}" marker-end="url(#cb)" marker-start="url(#cb)"/><text x="72" y="134" font-size="13" text-anchor="middle">12 ½ in</text>
      <path d="M20 30 L 300 30" stroke="${INK}" marker-end="url(#cb)" marker-start="url(#cb)"/><text x="160" y="24" font-size="13" text-anchor="middle">36 in</text>
      <text x="212" y="76" font-size="13" text-anchor="middle" font-weight="bold">?</text>
      <defs><marker id="cb" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto-start-reverse"><path d="M0 0 L6 3 L0 6z" fill="${INK}"/></marker></defs>`);
  }
  function clamps() {
    return svg(`${grainBoard(60, 60, 200, 22, 2)}${grainBoard(60, 82, 200, 22, 2)}
      ${[0, 1, 2].map((i) => `<rect x="${92 + i * 60}" y="40" width="8" height="84" fill="${STEEL_D}"/><rect x="${84 + i * 60}" y="40" width="24" height="8" fill="#c0392b"/><rect x="${84 + i * 60}" y="116" width="24" height="8" fill="#c0392b"/>`).join("")}
      ${[0, 1, 2, 3, 4, 5, 6].map((i) => `<circle cx="${70 + i * 30}" cy="82" r="2.5" fill="#f6f2d6" stroke="#bba"/>`).join("")}`);
  }

  /* ------------------------------------------------------------------ the question pool (answer is always option 0; shown shuffled) */
  const Q = [
    // ---- Measurement
    { id: "m_tape1", cat: "measure", vis: { k: "tape", v: 3 + 5 / 16 }, q: "Where is the red pencil mark on this tape measure?", o: ["3 5/16 in", "3 3/8 in", "3 1/4 in", "3 5/8 in"] },
    { id: "m_tape2", cat: "measure", vis: { k: "tape", v: 7.75 }, q: "Read the tape: where is the red pencil mark?", o: ["7 3/4 in", "7 7/8 in", "7 5/8 in", "8 3/4 in"] },
    { id: "m_tape3", cat: "measure", vis: { k: "tape", v: 5 + 1 / 8 }, q: "What measurement does the red mark show?", o: ["5 1/8 in", "5 1/16 in", "5 1/4 in", "5 3/16 in"] },
    { id: "m_tape4", cat: "measure", vis: { k: "tape", v: 10 + 7 / 16 }, q: "What measurement does the red mark show?", o: ["10 7/16 in", "10 3/8 in", "10 1/2 in", "10 9/16 in"] },
    { id: "m_frac", cat: "measure", vis: { k: "svg", f: fractionBars }, q: "Bar A is 5/8 in long and bar B is 3/4 in long. Which is longer, and by how much?", o: ["B, by 1/8 in", "A, by 1/8 in", "B, by 1/4 in", "They are the same"] },
    { id: "m_cut", cat: "measure", vis: { k: "svg", f: cutBoard }, q: "You cut 12 1/2 in off a 36 in board. The saw blade turns 1/8 in into sawdust. How long is the piece that's left?", o: ["23 3/8 in", "23 1/2 in", "23 5/8 in", "24 1/2 in"] },
    { id: "m_feet", cat: "measure", vis: { k: "tool", id: "tape_measure" }, q: "How many inches are in 2 1/2 feet?", o: ["30 in", "25 in", "24 in", "32 in"] },
    // ---- Using a square
    { id: "s_gap", cat: "square", vis: { k: "svg", f: () => squareOnBoard(1) }, q: "You hold a square against the corner of a board, and light shows under the far end of the blade. What does that tell you?", o: ["The corner isn't square", "The corner is perfectly square", "The board is too thick", "The square is upside down"] },
    { id: "s_diag", cat: "square", vis: { k: "svg", f: () => frameDiagonals("48 1/8\"", "48 3/4\"") }, q: "You measure both diagonals of a frame. Is the frame square?", o: ["No: the diagonals are different, so it's racked", "Yes: all frames with four corners are square", "Yes, if the diagonals are within an inch", "You can't tell without a level"] },
    { id: "s_345", cat: "square", vis: { k: "svg", f: triangle345 }, q: "You measure 3 ft along one side of a corner and 4 ft along the other. If the corner is square, how long is the diagonal between the two marks?", o: ["5 ft", "7 ft", "6 ft", "4 1/2 ft"] },
    { id: "s_stock", cat: "square", vis: { k: "svg", f: () => squareOnBoard(0) }, q: "To mark a line square across a board, where does the thick handle (the stock) of the square go?", o: ["Tight against a straight edge of the board", "Loose in the middle of the board", "On the end grain", "It doesn't matter where"] },
    { id: "s_which", cat: "square", vis: { k: "diag", id: "tool_framing_square" }, q: "What is this tool mostly used for?", o: ["Marking and checking 90° angles", "Measuring a board's thickness", "Checking if a surface is level", "Cutting angles"] },
    { id: "s_check", cat: "square", vis: { k: "tool", id: "framing_square" }, q: "How can you check that a square itself is accurate?", o: ["Draw a line, flip the square over, draw again: the lines should match", "Look along it to see if it's shiny", "Measure its blade with a tape", "Hold it next to a level"] },
    // ---- Safety
    { id: "x_glasses", cat: "safety", vis: { k: "tool", id: "safety_glasses" }, q: "When do you need to wear safety glasses in the shop?", o: ["Whenever tools or machines are in use", "Only on the table saw", "Only when cutting metal", "Only if you wear regular glasses"] },
    { id: "x_push", cat: "safety", vis: { k: "tool", id: "push_blocks" }, q: "Your hand would come close to the table saw blade to finish a cut. What should you do?", o: ["Use a push stick or push block", "Push faster to get it over with", "Reach around behind the blade", "Wear gloves"] },
    { id: "x_riving", cat: "safety", vis: { k: "tool", id: "riving_knife" }, q: "A riving knife on a table saw mainly helps prevent:", o: ["Kickback", "Dull blades", "Sawdust", "Burn marks"] },
    { id: "x_unplug", cat: "safety", vis: { k: "tool", id: "router_table" }, q: "What must you do before changing a blade or bit on a machine?", o: ["Unplug it (disconnect the power)", "Turn it to its slowest speed", "Wait for a teacher to watch", "Just switch it off"] },
    { id: "x_loose", cat: "safety", vis: { k: "tool", id: "drill_press" }, q: "Before using a drill press or lathe, what about long hair, loose sleeves and jewelry?", o: ["Tie back, roll up or remove them", "They're fine if you're careful", "Only rings matter", "Wear gloves to cover them"] },
    { id: "x_ears", cat: "safety", vis: { k: "tool", id: "ear_muffs" }, q: "Why wear ear muffs when running a planer or router?", o: ["Loud machines can damage your hearing over time", "To keep sawdust out of your ears", "To stay warm in the shop", "So you can't hear other people"] },
    // ---- Wood grain
    { id: "g_end", cat: "grain", vis: { k: "svg", f: endGrain }, q: "The curved lines you see here are growth rings. Which part of a board is this?", o: ["The end grain", "The face", "The edge", "The bark"] },
    { id: "g_faces", cat: "grain", vis: { k: "svg", f: boardFaces }, q: "Which letter marks the board's end grain?", o: ["A", "B", "C", "None of them"] },
    { id: "g_move", cat: "grain", vis: { k: "svg", f: grainArrows }, q: "As the seasons change, a board takes in and gives off moisture. In which direction does it swell and shrink the most?", o: ["B: across the grain (its width)", "A: along the grain (its length)", "Equally in every direction", "It doesn't change at all"] },
    { id: "g_rip", cat: "grain", vis: { k: "svg", f: grainArrows }, q: "A cut that runs along the length of a board, in the same direction as the grain (arrow A), is called a:", o: ["Rip cut", "Crosscut", "Mitre cut", "Dado"] },
    { id: "g_shelf", cat: "grain", vis: { k: "svg", f: shelfSpan }, q: "For the strongest shelf, which way should the grain run?", o: ["Along the shelf's length, from support to support", "Across the shelf, front to back", "Up and down", "It makes no difference"] },
    { id: "g_sand", cat: "grain", vis: { k: "svg", f: grainArrows }, q: "Which way should you sand a board for the smoothest finish?", o: ["Along the grain (arrow A)", "Across the grain (arrow B)", "In small circles only", "Any direction is fine"] },
    { id: "g_tear", cat: "grain", vis: { k: "svg", f: plannerFeed }, q: "Planing or jointing a board against the grain usually causes:", o: ["Tear-out (chunks torn from the surface)", "A shinier surface", "The board to get longer", "Nothing different"] },
    // ---- Tool use
    { id: "t_planer", cat: "tools", vis: { k: "tool", id: "planer" }, q: "What does a thickness planer do?", o: ["Makes a board an even thickness, with its top parallel to its bottom", "Cuts curves", "Cuts boards to length", "Drills holes"] },
    { id: "t_jointer", cat: "tools", vis: { k: "tool", id: "jointer" }, q: "What is a jointer used for?", o: ["Flattening a face and straightening an edge", "Joining two boards with glue", "Cutting a board to an exact width", "Sanding a finish"] },
    { id: "t_band", cat: "tools", vis: { k: "tool", id: "band_saw" }, q: "A band saw is the best machine for:", o: ["Cutting curves", "Flattening boards", "Drilling straight holes", "Cutting perfect long rips on wide sheets"] },
    { id: "t_mitre", cat: "tools", vis: { k: "tool", id: "mitre_saw" }, q: "What is a mitre saw mostly used for?", o: ["Cutting boards to length, square or at an angle", "Cutting curves", "Ripping boards to width", "Making boards thinner"] },
    { id: "t_pilot", cat: "tools", vis: { k: "tool", id: "cordless_drill" }, q: "Why drill a pilot hole before driving a screw into hardwood?", o: ["So the wood doesn't split", "To make the screw look nicer", "So you can use fewer screws", "To let the glue dry"] },
    { id: "t_clamp", cat: "tools", vis: { k: "svg", f: clamps }, q: "When you clamp a glue-up, how tight should the clamps be?", o: ["Snug, until a thin bead of glue squeezes out along the joint", "As tight as you can possibly crank them", "Just touching, no pressure", "Tight on one end only"] },
    { id: "t_drillpress", cat: "tools", vis: { k: "tool", id: "drill_press" }, q: "Why use a drill press instead of a hand drill?", o: ["It drills straight, square holes to a set depth", "It cuts curves", "It's the only way to drive screws", "It sands while it drills"] }
  ];
  const byId = (id) => Q.find((q) => q.id === id);

  /* ------------------------------------------------------------------ in-game accuracy, by the same five categories */
  const blank = () => { const o = {}; CATS.forEach((c) => (o[c.id] = { ok: 0, n: 0 })); return o; };
  function quizCat(e) {
    const c = String(e.cat || "");
    if (/Tape Measure|Board Feet|Kerf/i.test(c)) return "measure";
    if (/Safety|Material Inspection/i.test(c)) return "safety";
    if (/Wood Movement|Wood Properties|Tear-Out|Material Selection|Sheet Goods/i.test(c)) return "grain";
    if (/Tools & Layout/i.test(c)) {
      const q = (ACM.QUESTIONS || []).find((x) => x.id === e.q);
      return q && /\bsquare\b/i.test(q.prompt) ? "square" : "tools";
    }
    if (/Visual ID: Tools|Operation|Milling|Fasteners|Assembly/i.test(c)) return "tools";
    return null;
  }
  const TRAIL_QUIZ = { sills: "square", roof: "measure", chimney: "safety", porch: "safety", stove: "safety", logs: "grain" };
  /** what one logged event says about a category: [cat, ok, n] or null */
  function classify(e) {
    if (!e || typeof e !== "object") return null;
    switch (e.t) {
      case "quiz": { const c = quizCat(e); return c ? [c, e.ok ? 1 : 0, 1] : null; }
      case "measure": return [e.kind === "square" ? "square" : "measure", e.ok ? 1 : 0, 1];
      case "design": { const n = Number(e.total) || 0; return n ? ["measure", Math.min(n, Number(e.ok) || 0), n] : null; }
      case "safety": { const n = Number(e.total) || 0; return n ? ["safety", Math.min(n, Number(e.score) || 0), n] : null; }
      case "orient": return ["grain", e.wrong ? 0 : 1, 1];
      case "drillbit": return ["tools", e.wrong ? 0 : 1, 1];
      case "fasten": return ["tools", e.bent || e.loose || e.stripped ? 0 : 1, 1];
      case "trail_quiz": { const c = TRAIL_QUIZ[e.id]; return c ? [c, e.ok ? 1 : 0, 1] : null; }
    }
    return null;
  }
  function tallyEvents(events) {
    const t = blank();
    (Array.isArray(events) ? events : []).forEach((e) => { const r = classify(e); if (r && t[r[0]]) { t[r[0]].ok += r[1]; t[r[0]].n += r[2]; } });
    return t;
  }
  function rec(s) {
    if (!s.assess || typeof s.assess !== "object") s.assess = {};
    const a = s.assess;
    if (!a.tally) a.tally = tallyEvents(s.events);       // first time: seed from what's already in the log
    return a;
  }
  /** called by logEvent for every event, so the running totals outlive the trimmed event log */
  function onEvent(s, e) {
    if (!s) return;
    const r = classify(e); if (!r) return;
    const seeded = !(s.assess && s.assess.tally);
    const a = rec(s);
    if (seeded && Array.isArray(s.events) && s.events.includes(e)) return;   // the seed already counted this one
    if (!a.tally[r[0]]) a.tally[r[0]] = { ok: 0, n: 0 };
    a.tally[r[0]].ok += r[1]; a.tally[r[0]].n += r[2];
  }
  /** the in-game numbers for a save: the snapshot taken at the exit check if there is one, else the running tally */
  function gameScores(s) {
    const a = s && s.assess && typeof s.assess === "object" ? s.assess : null;
    const src = (a && a.game) || (a && a.tally) || tallyEvents(s && s.events);
    const out = {};
    CATS.forEach((c) => { const r = src[c.id] || {}; const n = Math.max(0, Number(r.n) || 0), ok = Math.max(0, Math.min(n, Number(r.ok) || 0)); out[c.id] = { ok, n, pct: n ? ok / n : null }; });
    return out;
  }
  /** an intake or exit record, by category */
  function catScores(r) {
    const out = {};
    CATS.forEach((c) => (out[c.id] = { ok: 0, n: 0 }));
    if (!r || !Array.isArray(r.qs)) return out;
    r.qs.forEach((id) => { const q = byId(id); if (!q) return; const x = out[q.cat]; x.n++; const an = r.ans && r.ans[id]; if (an && an.ok) x.ok++; });
    return out;
  }
  const scoreOf = (r) => (r && Array.isArray(r.qs) ? r.qs.filter((id) => r.ans && r.ans[id] && r.ans[id].ok).length : 0);

  /* ------------------------------------------------------------------ in the game */
  const G = () => ACM.Game, S = () => ACM.Game && ACM.Game.state;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function pickQuestions() {
    const out = [];
    CATS.forEach((c) => shuffle(Q.filter((q) => q.cat === c.id)).slice(0, PER_CAT).forEach((q) => out.push(q.id)));
    return shuffle(out);
  }

  const restored = (s) => !!(s && s.story && s.story.restored);
  /** a new (or not yet restored) workshop that hasn't done the intake check */
  const preDue = (s) => !!s && !(s.assess && s.assess.pre) && !restored(s);
  /** the exit check: the morning after Nell's house is restored */
  function postDue(s) {
    if (!s || !s.assess || !s.assess.pre || s.assess.post || !restored(s)) return false;
    const b5 = ((s.story && s.story.built) || {})[5];
    return b5 == null || s.dayCount > b5;
  }

  let open = false;
  function overlay() {
    let ov = document.getElementById("assess-ov");
    if (!ov) {
      ov = document.createElement("div"); ov.id = "assess-ov";
      ov.innerHTML = `<div class="assess-box"><div class="assess-head"><canvas id="assess-seymour" width="84" height="110"></canvas><div class="assess-title"></div></div><div class="assess-body"></div></div>`;
      document.body.appendChild(ov);
      // keep the game from walking around behind the screen
      document.addEventListener("keydown", (e) => {
        if (!open) return;
        const k = e.key;
        if (/^[1-5]$/.test(k)) { const b = ov.querySelectorAll(".assess-opt")[Number(k) - 1]; if (b) { b.click(); e.preventDefault(); } }
        else if (k === "Enter" || k === " ") { const go = ov.querySelector("[data-go]:not([disabled])"); if (go && document.activeElement && !ov.contains(document.activeElement)) { go.click(); e.preventDefault(); } }
        if (!["Tab", "Enter", " "].includes(k) || !ov.contains(document.activeElement)) e.stopPropagation();
      }, true);
      ["keyup"].forEach((t) => document.addEventListener(t, (e) => { if (open) e.stopPropagation(); }, true));
    }
    return ov;
  }
  function drawSeymour() {
    const pc = document.getElementById("assess-seymour");
    if (!pc || !ACM.ArtSprites) return;
    const c = pc.getContext("2d"), npc = (ACM.NPCS || []).find((n) => n.id === "seymour") || {};
    c.fillStyle = "#e9d8b0"; c.fillRect(0, 0, 84, 110);
    c.fillStyle = "#b89464"; c.fillRect(0, 84, 84, 26);
    try { ACM.ArtSprites.drawCharacter(c, 42, 80, npc.appearance, 3.4, 0, "down", npc.gear || {}); } catch (e) { /* portrait is decoration */ }
  }
  function show(title, html) {
    const ov = overlay();
    ov.querySelector(".assess-title").innerHTML = title;
    ov.querySelector(".assess-body").innerHTML = html;
    ov.classList.add("on"); open = true;
    drawSeymour();
    if (ACM.World && ACM.World.clearKeys) ACM.World.clearKeys();
    const f = ov.querySelector("[data-go]"); if (f) setTimeout(() => f.focus(), 30);
  }
  function hide() { const ov = document.getElementById("assess-ov"); if (ov) ov.classList.remove("on"); open = false; }

  function drawVis(q) {
    const v = q.vis || {}, host = document.getElementById("assess-vis");
    if (!host) return;
    if (v.k === "svg") { host.innerHTML = v.f(); return; }
    const cv = document.createElement("canvas");
    if (v.k === "tape") { cv.width = 320; cv.height = 120; host.appendChild(cv); if (ACM.ArtDiagrams) ACM.ArtDiagrams.drawTapeMeasure(cv, v.v, 16); return; }
    if (v.k === "diag") { cv.width = 320; cv.height = 145; host.appendChild(cv); if (ACM.ArtDiagrams) ACM.ArtDiagrams.drawSchematic(cv, v.id); return; }
    if (v.k === "tool" && ACM.Icons) {
      const src = ACM.Icons.get("tool:" + v.id), z = 4;
      cv.width = src.width * z; cv.height = src.height * z; cv.className = "assess-icon";
      const c = cv.getContext("2d"); c.imageSmoothingEnabled = false; c.drawImage(src, 0, 0, cv.width, cv.height);
      host.appendChild(cv);
    }
  }

  /** run the ten questions; onDone(record) */
  function runQuestions(phase, ids, onDone) {
    const ans = {}, order = ids.slice();
    let i = 0;
    const step = () => {
      const q = byId(order[i]);
      if (!q) { i++; if (i < order.length) step(); else onDone(ans); return; }
      const cat = CATS.find((c) => c.id === q.cat);
      const opts = shuffle(q.o.map((t, k) => ({ t, k }))).concat([{ t: NOT_SURE, k: -1 }]);
      show(`${phase === "post" ? "Seymour's skills check, again" : "Seymour's skills check"} <span class="assess-count">Question ${i + 1} of ${order.length}</span>`,
        `<div class="assess-dots">${order.map((_, j) => `<span class="${j < i ? "done" : j === i ? "now" : ""}"></span>`).join("")}</div>
         <div class="assess-cat">${cat.icon} ${esc(cat.name)}</div>
         <div id="assess-vis" class="assess-vis"></div>
         <p class="assess-q">${esc(q.q)}</p>
         <div class="assess-opts">${opts.map((o, j) => `<button class="assess-opt${o.k < 0 ? " unsure" : ""}" data-k="${o.k}"><span class="assess-key">${j + 1}</span>${esc(o.t)}</button>`).join("")}</div>
         <div class="assess-actions"><button class="btn-brass" data-go disabled>${i + 1 < order.length ? "Next" : "Finish"}</button></div>`);
      drawVis(q);
      const ov = overlay(), go = ov.querySelector("[data-go]");
      let pick = null;
      ov.querySelectorAll(".assess-opt").forEach((b) => b.onclick = () => {
        ov.querySelectorAll(".assess-opt").forEach((x) => x.classList.remove("picked"));
        b.classList.add("picked"); pick = Number(b.dataset.k); go.disabled = false; go.focus();
      });
      go.onclick = () => {
        if (pick == null) return;
        ans[q.id] = { p: pick, ok: pick === 0 };
        if (ACM.Audio && ACM.Audio.sfx) ACM.Audio.sfx("click");
        i++;
        if (i < order.length) step(); else onDone(ans);
      };
    };
    step();
  }

  function welcomeHtml(s) {
    const name = esc(s.shopName || "friend");
    return `<p class="assess-say">"Well now, you must be Nell's grandchild. Welcome to Blomidon! I'm <strong>Seymour</strong>. I run the hardware shop on the square, and I sold your grandfather every chisel he ever owned."</p>
      <p class="assess-say">"You'll have heard about the fire. Nell's house is still standing up there behind the gate, what's left of it, black and empty. Folks around here hope something can be done to put it right someday. Your grandparents' workshop came through, though, and it's yours now: <strong>${name}</strong>."</p>
      <p class="assess-say">"Truth be told, I've been wondering whether you're ready to run a woodshop. So humour an old shopkeeper. Ten quick questions, two each on measuring, using a square, safety, wood grain and tools. I won't tell you how you did, and nobody's keeping score against you. It just shows where you're starting from. If you don't know, pick <em>${NOT_SURE}</em>. An honest 'don't know' is worth more to me than a lucky guess."</p>
      <div class="assess-actions"><button class="btn-brass" data-go>Let's see what I know</button></div>`;
  }

  /** the intake check on a new workshop. then(): carries on into the game */
  function startPre(then) {
    const s = S();
    if (!preDue(s)) { if (then) then(); return; }
    show("Welcome to Blomidon", welcomeHtml(s));
    overlay().querySelector("[data-go]").onclick = () => {
      const ids = pickQuestions();
      runQuestions("pre", ids, (ans) => {
        const a = rec(s);
        a.pre = { day: s.dayCount || 1, at: new Date().toISOString(), qs: ids, ans, score: 0 };
        a.pre.score = scoreOf(a.pre);
        const cs = catScores(a.pre); const cats = {}; CATS.forEach((c) => (cats[c.id] = cs[c.id].ok));
        G().logEvent("assess", { phase: "pre", score: a.pre.score, of: ids.length, cats });
        if (ACM.CloudSync) ACM.CloudSync.saveToCloud(s);
        show("Thank you kindly", `<p class="assess-say">"Thank you. That gives me a good idea of where you're starting from. Don't fret over any of it: you'll pick it up in the shop, the same way your grandfather did."</p>
          <p class="assess-say">"Now off you go. There's a birdhouse commission waiting on your bench, and come by my shop when you're settled. I'll show you around."</p>
          <div class="assess-actions"><button class="btn-brass" data-go>To the workshop</button></div>`);
        overlay().querySelector("[data-go]").onclick = () => { hide(); if (then) then(); };
      });
    };
  }

  function startPost(then) {
    const s = S();
    if (!postDue(s)) { if (then) then(); return; }
    const a = rec(s), pre = a.pre;
    show("Good morning", `<p class="assess-say">"Good morning! I had to come and see for myself. Lights in Nell's windows again, the kitchen put back together, every piece made in your shop. The whole village is talking about it."</p>
      <p class="assess-say">"Do you remember your first day, when I asked you those ten questions? I wondered then whether you could run a woodshop. Well, you've answered that. Just look how much you've learned."</p>
      <p class="assess-say">"Humour me one more time: the very same ten questions. Then we'll see how far you've come."</p>
      <div class="assess-actions"><button class="btn-brass" data-go>Same questions, here we go</button></div>`);
    overlay().querySelector("[data-go]").onclick = () => {
      runQuestions("post", shuffle(pre.qs), (ans) => {
        a.game = JSON.parse(JSON.stringify(a.tally || tallyEvents(s.events)));
        a.post = { day: s.dayCount, at: new Date().toISOString(), qs: pre.qs.slice(), ans, score: 0 };
        a.post.score = scoreOf(a.post);
        const cs = catScores(a.post), cats = {}; CATS.forEach((c) => (cats[c.id] = cs[c.id].ok));
        G().logEvent("assess", { phase: "post", score: a.post.score, of: pre.qs.length, pre: pre.score, cats });
        if (ACM.CloudSync) ACM.CloudSync.saveToCloud(s);
        results(s, then);
      });
    };
  }

  function results(s, then) {
    const a = s.assess, pre = catScores(a.pre), post = catScores(a.post), game = gameScores(s);
    const n = a.pre.qs.length, d = a.post.score - a.pre.score;
    const bar = (ok, of, col) => `<span class="assess-bar"><span style="width:${of ? Math.round((ok / of) * 100) : 0}%;background:${col}"></span></span>`;
    const rows = CATS.map((c) => {
      const p = pre[c.id], q = post[c.id], g = game[c.id];
      return `<tr><td>${c.icon} ${esc(c.name)}</td>
        <td>${bar(p.ok, p.n, "#b8a07a")} ${p.ok}/${p.n}</td>
        <td>${g.n ? `${bar(g.ok, g.n, "#2f7d6d")} ${Math.round(g.pct * 100)}% <span class="item-meta">(${g.ok}/${g.n})</span>` : '<span class="item-meta">no attempts</span>'}</td>
        <td>${bar(q.ok, q.n, "#b8862f")} ${q.ok}/${q.n}</td></tr>`;
    }).join("");
    const line = d > 0 ? `"${d} more right than your first day. I knew it."` : d === 0 ? `"The same as your first day on paper, but I've watched you work. The shop knows better."` : `"Fewer than your first day! Must be the early hour. Your work speaks for itself."`;
    show("How far you've come", `<p class="assess-say">${line}</p>
      <div class="assess-totals"><div><span class="big">${a.pre.score}/${n}</span><span>First day</span></div><div class="arrow">→</div><div><span class="big">${a.post.score}/${n}</span><span>Today</span></div></div>
      <table class="assess-table"><thead><tr><th>Category</th><th>First day</th><th>In the shop</th><th>Today</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="item-meta" style="margin-top:6px;">"In the shop" is how often you got it right during the game: the measuring and squaring challenges around the village, trade quizzes, safety permit tests, setting boards down with the grain, picking drill bits and fastening.</p>
      <div class="assess-actions"><button class="btn-brass" data-go>Thank you, Seymour</button></div>`);
    overlay().querySelector("[data-go]").onclick = () => { hide(); if (G().toast) G().toast("Seymour tips his cap and heads back down to the village.", "good"); if (then) then(); };
  }

  /** after waking: the exit check if it's due */
  function morning() {
    const s = S();
    if (!postDue(s) || open) return;
    setTimeout(() => { if (postDue(S()) && !open) startPost(); }, 3200);
  }

  return { CATS, QUESTIONS: Q, byId, classify, tallyEvents, onEvent, gameScores, catScores, scoreOf, preDue, postDue, startPre, startPost, morning, isOpen: () => open, NOT_SURE };
})();
