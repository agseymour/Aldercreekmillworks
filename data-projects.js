window.ACM = window.ACM || {};

/* The rating (stars) needed to take on each tier of work. Stars grow slowly (see repGain in main.js) so
   5 stars comes near the end of the game, but the tiers open sooner: Tier 5 work, and its bigger pay, is
   reachable a bit past halfway. */
ACM.TIER_STARS = { 1: 0, 2: 1.5, 3: 2.2, 4: 2.9, 5: 3.6 };
ACM.tierFor = (stars) => { let t = 1; for (let k = 2; k <= 5; k++) if (stars >= ACM.TIER_STARS[k] - 1e-9) t = k; return t; };
ACM.HOME_STAGES = [
  {
    stage: 1,
    name: "Stone Foundation & Timber Sill",
    cashCost: 75,
    lumberId: "spf_s4s",
    lumberUnits: 4,
    requiredTool: "framing_square",
    desc: "Square the perimeter with your Framing Square and lay pressure-treated sills."
  },
  {
    stage: 2,
    name: "Post-and-Beam Framing & Plank Walls",
    cashCost: 160,
    lumberId: "pine_s4s",
    lumberUnits: 6,
    requiredTool: "crosscut_saw",
    desc: "Raise heavy White Pine wall studs, headers, and rough plank sheathing."
  },
  {
    stage: 3,
    name: "Cedar Shingle Roof & Front Porch",
    cashCost: 290,
    lumberId: "cedar_s4s",
    lumberUnits: 6,
    requiredTool: "mitre_saw",
    desc: "Cut angled rafters and weatherproof the roof with aromatic Red Cedar shingles."
  },
  {
    stage: 4,
    name: "Hardwood Floors, Windows & Stone Hearth",
    cashCost: 480,
    lumberId: "hard_maple_rough",
    lumberUnits: 8,
    requiredTool: "planer",
    desc: "Mill tongue-and-groove Maple floorboards and trim out sunny multi-pane windows."
  },
  {
    stage: 5,
    name: "Master Craftsman's Veranda & Conservatory",
    cashCost: 820,
    lumberId: "walnut_rough",
    lumberUnits: 8,
    requiredTool: "band_saw",
    desc: "Complete your dream homestead with curved Walnut brackets (+15% bonus on all future payouts!)."
  }
];

ACM.PROJECTS = [
  // --- TIER 1 COMMISSIONS (BIRDHOUSE IS FIRST!) ---
  {
    id: "side_1_birdhouse",
    title: "Classic Songbird House",
    client: "Mrs. Gable (Orchard Neighbor)",
    tier: 1,
    desc: "A sloped-roof backyard chickadee house with drainage holes. You already have all the tools and pine boards needed to build this!",
    lumberReq: { allowedIds: ["pine_s4s", "cedar_s4s", "spf_s4s"], preferredId: "cedar_s4s", units: 2 },
    precisionDenom: 8,
    cuts: [
      { part: "Back Mounting Board", target: 11.375, display: "11 3/8\"" },
      { part: "Sloped Roof Panel", target: 7.625, display: "7 5/8\"" }
    ],
    workflow: ["tape_measure", "framing_square", "crosscut_saw", "hammer"],
    requiresPilotHole: false,
    basePay: 65,
    starGain: 0.3
  },
  {
    id: "side_1_tote",
    title: "Apprentice Carpenter's Tool Tote",
    client: "Mateo (Village Grocer)",
    tier: 1,
    desc: "A sturdy pine carry tote for hand tools with a comfortable dowel handle and nailed butt joints.",
    lumberReq: { allowedIds: ["pine_s4s", "spf_s4s", "cedar_s4s"], units: 2 },
    precisionDenom: 8,
    cuts: [
      { part: "Bottom Panel", target: 16.625, display: "16 5/8\"" },
      { part: "End Upright", target: 11.875, display: "11 7/8\"" }
    ],
    workflow: ["tape_measure", "framing_square", "crosscut_saw", "hammer"],
    requiresPilotHole: false,
    basePay: 75,
    starGain: 0.25
  },
  {
    id: "side_1_planter",
    title: "Cedar Herb & Strawberry Planter Box",
    client: "Clara (Harbor Café)",
    tier: 1,
    desc: "Raised patio planter box for fresh café herbs. Rot-resistant cedar and clean 90° crosscuts required.",
    lumberReq: { allowedIds: ["cedar_s4s", "spf_s4s", "pine_s4s"], preferredId: "cedar_s4s", units: 3 },
    precisionDenom: 8,
    cuts: [
      { part: "Long Side Slats", target: 22.375, display: "22 3/8\"" },
      { part: "Corner Post", target: 14.125, display: "14 1/8\"" }
    ],
    workflow: ["tape_measure", "framing_square", "crosscut_saw", "hammer"],
    requiresPilotHole: false,
    basePay: 95,
    starGain: 0.3
  },
  {
    id: "anchor_1_kiosk",
    title: "Cape Split Trailhead Map Kiosk",
    client: "Ranger MacLeod (Parks)",
    tier: 1,
    desc: "Outdoor trail map frame for Cape Split trailhead. Requires pilot holes so screws don't split the posts.",
    lumberReq: { allowedIds: ["cedar_s4s", "spf_s4s", "pine_s4s"], preferredId: "cedar_s4s", units: 3 },
    precisionDenom: 8,
    cuts: [
      { part: "Header Beam", target: 24.375, display: "24 3/8\"" },
      { part: "Side Post", target: 18.875, display: "18 7/8\"" }
    ],
    permit: { kind: "Park structure permit", fee: 5,
      rule: "Anything built on provincial park land needs a permit. Sign posts must be set below the frost line, about 4 feet deep in Nova Scotia, or the frozen ground will lift them out over the winter.",
      q: "Why are sign posts set below the frost line?", options: ["Frost heave would lift shallow posts out of the ground", "Deeper holes are cheaper to dig", "So the sign stands taller"], a: 0,
      why: "Wet ground expands when it freezes and pushes shallow posts upward a little every winter. Below the frost line the ground doesn't freeze." },
    workflow: ["tape_measure", "framing_square", "crosscut_saw", "cordless_drill", "screwdriver"],
    requiresPilotHole: true,
    basePay: 135,
    starGain: 0.45,
    choice: {
      prompt: "Ranger MacLeod asks how you sealed the joints against Bay of Fundy fog:",
      optionA: {
        label: "Apply exterior marine spar varnish (-$15 cost, +0.25★ reputation)",
        cashDelta: -15,
        starDelta: 0.25,
        note: "MacLeod praises your weatherproofing across town!"
      },
      optionB: {
        label: "Leave raw to save supply money (+$0 cost, -0.10★ reputation)",
        cashDelta: 0,
        starDelta: -0.1,
        note: "You kept the profit, though the boards swell slightly after the first storm."
      }
    }
  },

  {
    id: "side_1_campsign",
    title: "Blomidon Campground Welcome Sign",
    client: "Ranger MacLeod (Parks)",
    tier: 1,
    desc: "A cedar welcome sign for the campground gate, with a curved top cut on the jigsaw and screwed-on letters.",
    lumberReq: { allowedIds: ["cedar_s4s", "pine_s4s", "spf_s4s"], preferredId: "cedar_s4s", units: 2 },
    precisionDenom: 8,
    cuts: [
      { part: "Arched Sign Board", target: 20.625, display: "20 5/8\"" },
      { part: "Mounting Cleat", target: 13.375, display: "13 3/8\"" }
    ],
    workflow: ["tape_measure", "framing_square", "jigsaw", "cordless_drill", "screwdriver"],
    requiresPilotHole: true,
    basePay: 120,
    starGain: 0.35
  },

  // --- TIER 2 COMMISSIONS ---
  {
    id: "side_2_frames",
    title: "45° Mitred Gallery Picture Frames",
    client: "Clara (Harbor Café)",
    tier: 2,
    desc: "Set of oak display frames for local photography. Demands crisp 45° mitres and 1/16\" accuracy, pinned tight with the brad nailer.",
    lumberReq: { allowedIds: ["red_oak_s4s", "poplar_s4s"], units: 2 },
    precisionDenom: 16,
    cuts: [
      { part: "Long Mitre Rail", target: 14.3125, display: "14 5/16\"" },
      { part: "Short Mitre Stile", target: 10.6875, display: "10 11/16\"" }
    ],
    workflow: ["tape_measure", "mitre_saw", "back_saw", "brad_nailer"],
    requiresPilotHole: false,
    basePay: 155,
    starGain: 0.3
  },
  {
    id: "side_2_bookshelf",
    title: "3-Tier Cottage Bookcase",
    client: "Dr. Alverez (Schoolhouse)",
    tier: 2,
    desc: "Compact classroom reading shelf built from Poplar or Baltic Birch plywood. Break the big sheet down with the circular saw first.",
    lumberReq: { allowedIds: ["poplar_s4s", "birch_ply", "red_oak_s4s"], units: 3 },
    precisionDenom: 16,
    cuts: [
      { part: "Vertical Side Gable", target: 32.1875, display: "32 3/16\"" },
      { part: "Fixed Shelf", target: 23.8125, display: "23 13/16\"" }
    ],
    workflow: ["tape_measure", "framing_square", "circular_saw", "mitre_saw", "cordless_drill", "screwdriver"],
    requiresPilotHole: true,
    basePay: 185,
    starGain: 0.35
  },
  {
    id: "anchor_2_cafe",
    title: "Harbor Café Pastry & Merch Shelving",
    client: "Clara (Harbor Café)",
    tier: 2,
    desc: "Wall-mounted Baltic Birch and Oak display rack with jigsaw-cut curved brackets, back-saw shoulder joinery, sanded edges and square carcass assembly.",
    lumberReq: { allowedIds: ["birch_ply", "red_oak_s4s"], preferredId: "birch_ply", units: 3 },
    precisionDenom: 16,
    cuts: [
      { part: "Shelf Carcass", target: 28.5625, display: "28 9/16\"" },
      { part: "Cleat Brace", target: 15.1875, display: "15 3/16\"" }
    ],
    workflow: ["tape_measure", "framing_square", "mitre_saw", "jigsaw", "back_saw", "belt_sander", "cordless_drill", "screwdriver"],
    requiresPilotHole: true,
    basePay: 250,
    starGain: 0.5,
    choice: {
      prompt: "Clara offers a $50 rush bonus if you deliver tonight—skipping final hand-sanding:",
      optionA: {
        label: "Decline rush and hand-sand all edges (+0.25★ quality bonus)",
        cashDelta: 0,
        starDelta: 0.25,
        note: "Customers run their hands over the silky-smooth edges. Five-star word of mouth!"
      },
      optionB: {
        label: "Take the $50 rush bonus and deliver immediately (+$50, -0.15★)",
        cashDelta: 50,
        starDelta: -0.15,
        note: "Fast cash in the register, though Clara notices minor fuzz on the birch edges."
      }
    }
  },

  {
    id: "side_2_toys",
    title: "Tide-Pool Puzzle & Toy Set",
    client: "Dr. Alverez (Schoolhouse)",
    tier: 2,
    desc: "Scroll-sawn crab, starfish and periwinkle puzzles for the classroom, with axle holes bored on the drill press and every edge sanded child-safe.",
    lumberReq: { allowedIds: ["poplar_s4s", "birch_ply", "pine_s4s"], preferredId: "birch_ply", units: 2 },
    precisionDenom: 16,
    cuts: [
      { part: "Puzzle Tray", target: 11.8125, display: "11 13/16\"" },
      { part: "Toy Truck Body", target: 6.4375, display: "6 7/16\"" }
    ],
    workflow: ["tape_measure", "scroll_saw", "drill_press", "belt_sander"],
    requiresPilotHole: false,
    basePay: 170,
    starGain: 0.35
  },
  {
    id: "side_2_woodshed",
    title: "Orchard Woodshed Rebuild",
    client: "Mrs. Gable (Orchard Neighbor)",
    tier: 2,
    desc: "Cut out the rotten framing with the reciprocating saw, break down new boards with the circular saw and nail on fresh siding with the brad nailer.",
    lumberReq: { allowedIds: ["spf_s4s", "pine_s4s", "cedar_s4s"], preferredId: "spf_s4s", units: 4 },
    precisionDenom: 16,
    cuts: [
      { part: "Replacement Stud", target: 46.5625, display: "46 9/16\"" },
      { part: "Siding Board", target: 35.1875, display: "35 3/16\"" }
    ],
    workflow: ["tape_measure", "framing_square", "recip_saw", "circular_saw", "brad_nailer"],
    requiresPilotHole: false,
    basePay: 210,
    starGain: 0.4
  },

  {
    id: "side_2_owlbox",
    title: "Owl & Bat Box Program",
    client: "Ranger MacLeod (Parks)",
    tier: 2,
    desc: "Nest boxes for barred owls and little brown bats along the Split trail: panels broken down with the circular saw, entrance holes cut with the jigsaw, and everything brad-nailed tight.",
    lumberReq: { allowedIds: ["cedar_s4s", "pine_s4s", "spf_s4s"], preferredId: "cedar_s4s", units: 3 },
    precisionDenom: 8,
    cuts: [
      { part: "Box Side", target: 15.5, display: "15 1/2\"" },
      { part: "Entrance Panel", target: 9.75, display: "9 3/4\"" }
    ],
    workflow: ["tape_measure", "framing_square", "circular_saw", "jigsaw", "brad_nailer"],
    requiresPilotHole: false,
    basePay: 190,
    starGain: 0.35
  },
  {
    id: "side_2_ballot",
    title: "Council Ballot Box & Gavel Block",
    client: "Captain Doucet (Village Council)",
    tier: 2,
    desc: "A locking oak ballot box for village votes, with a scroll-sawn Blomidon crest on the lid, and a new block for the chair's gavel. Mitred, sanded and pinned.",
    lumberReq: { allowedIds: ["red_oak_s4s", "poplar_s4s", "pine_s4s"], preferredId: "red_oak_s4s", units: 2 },
    precisionDenom: 16,
    cuts: [
      { part: "Box Side", target: 10.25, display: "10 1/4\"" },
      { part: "Lid Panel", target: 11.875, display: "11 7/8\"" }
    ],
    workflow: ["tape_measure", "mitre_saw", "scroll_saw", "belt_sander", "brad_nailer"],
    requiresPilotHole: false,
    basePay: 175,
    starGain: 0.35
  },

  // --- TIER 3 COMMISSIONS ---
  {
    id: "side_3_butcher",
    title: "Hard Maple Edge-Grain Prep Block",
    client: "Harbor Bistro",
    tier: 3,
    desc: "Mill rough-sawn Hard Maple into flat, square strips, rip to exact width on the table saw and sand the glued-up block dead flat.",
    lumberReq: { allowedIds: ["hard_maple_rough"], units: 3 },
    precisionDenom: 16,
    cuts: [
      { part: "Milled Maple Stave", target: 18.8125, display: "18 13/16\"" },
      { part: "End Trim Strip", target: 12.4375, display: "12 7/16\"" }
    ],
    workflow: ["tape_measure", "jointer", "planer", "table_saw", "mitre_saw", "belt_sander"],
    requiresPilotHole: false,
    basePay: 320,
    starGain: 0.35
  },
  {
    id: "side_3_nightstand",
    title: "Shaker Cherry Bedside Table",
    client: "Seymour (Hardware Shop)",
    tier: 3,
    desc: "Seymour wants a solid Black Cherry nightstand with dadoed drawer runners, tapered legs and a knob hole bored dead straight on the drill press.",
    lumberReq: { allowedIds: ["cherry_rough", "hard_maple_rough"], preferredId: "cherry_rough", units: 4 },
    precisionDenom: 16,
    cuts: [
      { part: "Tabletop Plank", target: 20.375, display: "20 3/8\"" },
      { part: "Drawer Front", target: 14.625, display: "14 5/8\"" }
    ],
    workflow: ["tape_measure", "framing_square", "jointer", "planer", "table_saw", "mitre_saw", "drill_press", "cordless_drill"],
    requiresPilotHole: true,
    basePay: 380,
    starGain: 0.4
  },
  {
    id: "anchor_3_square",
    title: "Town Square Commemorative Bench",
    client: "Blomidon Council",
    tier: 3,
    desc: "Heavy-duty public bench milled from rough Cherry or Reclaimed Hemlock, with a scroll-sawn commemorative plaque and every edge rounded over with the router.",
    lumberReq: { allowedIds: ["cherry_rough", "reclaimed_barn", "hard_maple_rough"], units: 4 },
    precisionDenom: 16,
    cuts: [
      { part: "Seat Plank", target: 42.625, display: "42 5/8\"" },
      { part: "Mortised Stretcher", target: 16.9375, display: "16 15/16\"" }
    ],
    permit: { kind: "Public works permit", fee: 10,
      rule: "Public seating must be safe for everyone: sturdy, no sharp edges or splinters, and a seat height of about 17 to 18 inches, so most people can sit down and stand up easily.",
      q: "What is a comfortable seat height for a public bench?", options: ["About 17 to 18 inches", "About 24 inches", "About 10 inches"], a: 0,
      why: "17 to 18 inches puts most adults' knees at a right angle with their feet flat on the ground. It's the height of most chairs." },
    workflow: ["tape_measure", "framing_square", "jointer", "planer", "table_saw", "mitre_saw", "scroll_saw", "hand_router", "cordless_drill"],
    requiresPilotHole: true,
    basePay: 440,
    starGain: 0.55,
    choice: {
      prompt: "The Town Council asks you to engrave the town crest on the backrest:",
      optionA: {
        label: "Spend extra shop hours hand-fitting the crest (+0.25★ civic pride)",
        cashDelta: -20,
        starDelta: 0.25,
        note: "The bench becomes the most photographed spot in Blomidon."
      },
      optionB: {
        label: "Keep the clean minimalist slats (+$35 saved labor)",
        cashDelta: 35,
        starDelta: 0.05,
        note: "Clean, sturdy, and right on budget."
      }
    }
  },

  {
    id: "boat_rowboat",
    boat: true,
    title: "Cedar Row Boat",
    client: "Captain Doucet",
    tier: 3,
    desc: "Captain Doucet wants a sturdy little row boat, launched from the dock on the river. Cedar planks, a square transom, and tight joints that keep the water out. Where the river leads, nobody in Blomidon will say.",
    lumberReq: { allowedIds: ["cedar_s4s", "pine_s4s", "cherry_rough"], preferredId: "cedar_s4s", units: 6 },
    precisionDenom: 16,
    cuts: [
      { part: "Side Plank", target: 71.4375, display: "71 7/16\"" },
      { part: "Transom Board", target: 34.8125, display: "34 13/16\"" }
    ],
    permit: { kind: "Small vessel registration", fee: 10,
      rule: "Every small boat needs a capacity plate showing how many people and how much weight it can safely carry, and there must be a lifejacket or PFD on board for every person.",
      q: "What must be on board for every person in the boat?", options: ["A lifejacket or PFD", "A paddle each", "A flag"], a: 0,
      why: "Most people who drown in boating accidents weren't wearing a lifejacket. One for every person on board is the law." },
    workflow: ["tape_measure", "framing_square", "jointer", "planer", "table_saw", "mitre_saw", "drill_press", "cordless_drill"],
    requiresPilotHole: true,
    basePay: 520,
    starGain: 0.5
  },
  {
    id: "side_3_pantry",
    title: "Raised-Panel Pantry Doors",
    client: "Clara (Harbor Café)",
    tier: 3,
    desc: "Two cherry pantry doors for the café kitchen: rails and stiles milled square, panels raised on the router table and edges rounded with the plunge router.",
    lumberReq: { allowedIds: ["cherry_rough", "hard_maple_rough"], preferredId: "cherry_rough", units: 4 },
    precisionDenom: 16,
    cuts: [
      { part: "Door Stile", target: 29.6875, display: "29 11/16\"" },
      { part: "Raised Panel", target: 10.3125, display: "10 5/16\"" }
    ],
    workflow: ["tape_measure", "framing_square", "jointer", "planer", "table_saw", "router_table", "hand_router", "screwdriver"],
    requiresPilotHole: true,
    basePay: 410,
    starGain: 0.45
  },

  // --- TIER 4 COMMISSIONS ---
  {
    id: "side_3_boardwalk",
    title: "Blomidon Marsh Boardwalk",
    client: "Ranger MacLeod (Parks)",
    tier: 3,
    desc: "Replace a rotten section of the marsh boardwalk: cut the old stringers out with the reciprocating saw, cut new deck boards, and screw everything down with pilot holes so nothing splits.",
    lumberReq: { allowedIds: ["cedar_s4s", "white_oak_rough", "spf_s4s"], preferredId: "cedar_s4s", units: 5 },
    precisionDenom: 16,
    cuts: [
      { part: "Deck Board", target: 47.875, display: "47 7/8\"" },
      { part: "Stringer", target: 71.5625, display: "71 9/16\"" }
    ],
    permit: { kind: "Wetland work permit", fee: 10,
      rule: "Work in a wetland must not block the water or the wildlife. Boardwalks stand on posts above the marsh so water flows freely underneath, and work stops during the spring nesting season.",
      q: "Why is a marsh boardwalk built up on posts?", options: ["So water and wildlife can move freely underneath", "So it looks taller", "To use fewer screws"], a: 0,
      why: "A solid path would act like a dam. Raised on posts, the boardwalk lets the marsh keep working the way it always has." },
    workflow: ["tape_measure", "framing_square", "recip_saw", "circular_saw", "mitre_saw", "cordless_drill", "screwdriver"],
    requiresPilotHole: true,
    basePay: 430,
    starGain: 0.5
  },
  {
    id: "side_3_ramp",
    title: "Town Hall Accessible Ramp",
    client: "Captain Doucet (Village Council)",
    tier: 3,
    desc: "The Town Hall has three stone steps and no ramp. Build one at a gentle 1:12 slope with a sturdy handrail, so everyone in Blomidon can come to council meetings.",
    lumberReq: { allowedIds: ["cedar_s4s", "white_oak_rough", "spf_s4s"], preferredId: "cedar_s4s", units: 6 },
    precisionDenom: 16,
    cuts: [
      { part: "Ramp Stringer", target: 72, display: "72\"" },
      { part: "Handrail", target: 75.25, display: "75 1/4\"" }
    ],
    permit: { kind: "Accessibility permit", fee: 10,
      rule: "A wheelchair ramp may rise at most 1 inch for every 12 inches of length (a 1:12 slope). Steeper than that is too hard to push up and too fast coming down. Ramps need a handrail on both sides.",
      q: "The Town Hall door is 6 inches above the path. At 1:12, how long must the ramp be?", options: ["72 inches (6 feet)", "36 inches (3 feet)", "12 inches (1 foot)"], a: 0,
      why: "Each inch of rise needs 12 inches of ramp: 6 × 12 = 72 inches. That's why your stringer is cut to 72 inches." },
    workflow: ["tape_measure", "framing_square", "circular_saw", "recip_saw", "table_saw", "cordless_drill", "screwdriver"],
    requiresPilotHole: true,
    basePay: 460,
    starGain: 0.55
  },
  {
    id: "side_4_rocker",
    title: "Curved White Oak Rocker Runners",
    client: "Captain Doucet",
    tier: 4,
    desc: "Resaw and cut matching curved White Oak runners on the band saw to 1/16\" accuracy, then fair the curves smooth on the sander.",
    lumberReq: { allowedIds: ["white_oak_rough", "walnut_rough"], units: 3 },
    precisionDenom: 16,
    cuts: [
      { part: "Curved Runner Blank", target: 31.4375, display: "31 7/16\"" },
      { part: "Back Slat", target: 19.25, display: "19 1/4\"" }
    ],
    workflow: ["tape_measure", "jointer", "planer", "band_saw", "back_saw", "belt_sander"],
    requiresPilotHole: true,
    basePay: 490,
    starGain: 0.4
  },
  {
    id: "side_4_coffeetable",
    title: "Black Walnut Live-Edge Coffee Table",
    client: "Routledge (Sawmill Owner)",
    tier: 4,
    desc: "Routledge saved his best slab of Black Walnut for a low-profile living room table with arched stretchers and a soft routed round-over on every edge.",
    lumberReq: { allowedIds: ["walnut_rough", "white_oak_rough"], preferredId: "walnut_rough", units: 4 },
    precisionDenom: 16,
    cuts: [
      { part: "Bookmatched Top", target: 40.1875, display: "40 3/16\"" },
      { part: "Arched Apron", target: 28.8125, display: "28 13/16\"" }
    ],
    workflow: ["tape_measure", "framing_square", "jointer", "planer", "table_saw", "band_saw", "hand_router", "screwdriver"],
    requiresPilotHole: true,
    basePay: 560,
    starGain: 0.45
  },
  {
    id: "anchor_4_lighthouse",
    title: "Lighthouse Keeper's Archival Table",
    client: "Historical Society",
    tier: 4,
    desc: "Period-accurate White Oak & Walnut council table with band-sawn arched aprons, lathe-turned legs, a routed edge moulding and 1/16\" joinery.",
    lumberReq: { allowedIds: ["white_oak_rough", "walnut_rough"], preferredId: "white_oak_rough", units: 5 },
    precisionDenom: 16,
    cuts: [
      { part: "Breadboard End", target: 36.6875, display: "36 11/16\"" },
      { part: "Arched Apron Rail", target: 27.125, display: "27 1/8\"" }
    ],
    permit: { kind: "Heritage restoration permit", fee: 15,
      rule: "Restoring a heritage piece means matching the original: the same kind of wood, the same joinery and a period-correct finish, so the piece stays true to its history.",
      q: "A heritage restoration should be built with...", options: ["Materials and joinery that match the original", "Whatever is cheapest", "Modern plastic parts that look similar"], a: 0,
      why: "A restored heritage piece keeps its value and its story only if it's made the way the original was." },
    workflow: ["tape_measure", "framing_square", "jointer", "planer", "table_saw", "band_saw", "wood_lathe", "router_table", "back_saw", "screwdriver"],
    requiresPilotHole: true,
    basePay: 660,
    starGain: 0.6,
    choice: {
      prompt: "A summer estate owner offers $120 to delay the museum table by a day for a quick patio repair:",
      optionA: {
        label: "Honor the Historical Society deadline first (+0.30★ integrity)",
        cashDelta: 0,
        starDelta: 0.3,
        note: "The museum curator recommends your shop across the entire county!"
      },
      optionB: {
        label: "Take the side cash (+$120, -0.20★ museum delay)",
        cashDelta: 120,
        starDelta: -0.2,
        note: "Your bank account swells, though the Historical Society grumbles about the delay."
      }
    }
  },

  {
    id: "side_4_bowls",
    title: "Turned Maple Salad Bowls",
    client: "Mateo (Village Grocer)",
    tier: 4,
    desc: "A nesting set of maple salad bowls for Mateo's market stall: blanks rounded on the band saw, turned on the lathe and sanded silky smooth.",
    lumberReq: { allowedIds: ["hard_maple_rough", "figured_maple_rough", "cherry_rough"], preferredId: "hard_maple_rough", units: 3 },
    precisionDenom: 16,
    cuts: [
      { part: "Large Bowl Blank", target: 11.25, display: "11 1/4\"" },
      { part: "Small Bowl Blank", target: 7.5625, display: "7 9/16\"" }
    ],
    workflow: ["tape_measure", "band_saw", "wood_lathe", "belt_sander"],
    requiresPilotHole: false,
    basePay: 520,
    starGain: 0.45
  },

  // --- TIER 5 COMMISSION ---
  {
    id: "anchor_5_centennial",
    title: "Centennial Hall Display Case & Lectern",
    client: "Centennial Restoration Committee",
    tier: 5,
    desc: "Heirloom Curly Maple & Walnut casework with resawn bookmatched panels, a lathe-turned lectern column, routed mouldings and Japanese pull-saw dovetails, laid out to 1/16\".",
    lumberReq: { allowedIds: ["figured_maple_rough", "walnut_rough"], preferredId: "figured_maple_rough", units: 6 },
    precisionDenom: 16,
    cuts: [
      { part: "Dovetail Case Side", target: 38.25, display: "38 1/4\"" },
      { part: "Mullion Stile", target: 22.625, display: "22 5/8\"" }
    ],
    workflow: ["tape_measure", "framing_square", "jointer", "planer", "table_saw", "band_saw", "wood_lathe", "router_table", "japanese_back_saw", "screwdriver"],
    requiresPilotHole: true,
    basePay: 1150,
    starGain: 0.8
  }
];
