window.ACM = window.ACM || {};

/**
 * How each commission is asked for, in conversation. New work only comes from talking to neighbours:
 * when a neighbour has a job you're ready for, they bring it up while chatting and you can take it on right
 * there. Before you're ready, they mention it as something they'll need one day.
 *   by     the neighbour who asks (clients without a face, like the Council, are passed on by someone who knows them)
 *   need   a short phrase for the early mention ("I'll need <need> one day...")
 *   pitch  the request itself
 */
ACM.REQUESTS = {
  side_1_birdhouse: { by: "gable", need: "a proper birdhouse", pitch: "The chickadees keep nesting in my mailbox, bless them. Would you build me a proper birdhouse? Cedar, if you can: it stands up to the weather." },
  side_1_tote: { by: "mateo", need: "a sturdy tool tote", pitch: "My delivery boy carries his tools around in a feed sack. Could you knock together a sturdy tool tote for him? Nothing fancy, just strong." },
  side_1_planter: { by: "clara", need: "a planter box by the door", pitch: "I want fresh herbs right outside the café door. Would you build me a planter box? Cedar holds up best in the salt air." },
  anchor_1_kiosk: { by: "macleod", need: "a new map kiosk at Cape Split", pitch: "The trail map at the Cape Split trailhead blew down in the last storm, and hikers keep getting turned around. Could you build a new map kiosk?" },
  side_1_campsign: { by: "macleod", need: "a sign for the campground gate", pitch: "Folks drive right past the campground: there's no sign at the gate. A cedar welcome sign with a nice curved top would fix that. Interested?" },
  side_2_frames: { by: "clara", need: "new picture frames for the café", pitch: "Two of the picture frames fell off the café wall and cracked right at the corners. Could you make me new ones with proper mitred corners?" },
  side_2_bookshelf: { by: "alverez", need: "a bookcase for the classroom", pitch: "My classroom books are stacked on the floor in towers. A good, solid bookcase would change everything. Would you build one?" },
  anchor_2_cafe: { by: "clara", need: "proper shelving for the pastries", pitch: "The pastries deserve a proper display. Shelving for the café, sturdy and smart-looking, with room for the mugs too. Could you take it on?" },
  side_2_toys: { by: "alverez", need: "puzzles for the little ones", pitch: "I'd love a set of tide-pool puzzles for the little ones: crabs, starfish, periwinkles. Every edge smooth and safe for small hands. Could you make them?" },
  side_2_woodshed: { by: "gable", need: "my woodshed rebuilt", pitch: "My woodshed roof is sagging and the bottom boards have rotted right through. Could you rebuild it for me before the weather turns?" },
  side_2_owlbox: { by: "macleod", need: "nest boxes for the owls and bats", pitch: "The barred owls have nowhere left to nest since the old snags came down, and the bats are roosting in the outhouse. Would you build a run of owl and bat boxes for the trail?" },
  side_2_ballot: { by: "doucet", need: "a proper ballot box for the council", pitch: "We count village votes in a biscuit tin. A biscuit tin! The Council deserves a proper ballot box. Oak, with a lock, and a gavel block while you're at it. Will you make them?" },
  side_3_boardwalk: { by: "macleod", need: "the marsh boardwalk rebuilt", pitch: "A whole section of the marsh boardwalk has rotted through. School groups use it every week to see the herons. Will you rebuild it? You'll need a wetland permit from the Town Hall first." },
  side_3_ramp: { by: "doucet", need: "a ramp for the Town Hall", pitch: "Old Mr. Babineau missed the last three council meetings because he can't manage our front steps in his chair. That's not right. Will you build the Town Hall a proper ramp? Get the permit from my desk first: there are rules for ramps, and good ones." },
  side_3_butcher: { by: "clara", need: "someone to make the bistro a chopping block", pitch: "The new chef at the Harbor Bistro asked if I knew a good woodworker. She needs a proper hard maple chopping block. Shall I tell her you'll do it?" },
  side_3_nightstand: { by: "seymour", need: "a bedside table for my wife", pitch: "My wife's been after me for a bedside table for years. Cherry, Shaker style, clean and simple. I sell the tools, but I'd rather you did the work." },
  anchor_3_square: { by: "mateo", need: "benches for the town square", pitch: "The Council wants new benches for the town square, something to last a hundred years. They asked me who they could trust with it. I said you. Will you do it?" },
  boat_rowboat: { by: "doucet", need: "a little boat for the river", pitch: "I've a dream of rowing this river one more time. Would you build an old sailor a cedar row boat? The Town Hall clerk can sort out the paperwork." },
  side_3_pantry: { by: "clara", need: "new pantry doors", pitch: "My pantry doors are hanging off their hinges. Raised-panel doors in cherry would make my kitchen sing. Can you build them?" },
  side_4_rocker: { by: "doucet", need: "new runners for my rocking chair", pitch: "My old rocking chair's runners finally split. White oak, curved just right, so she rocks like a boat at anchor. Can you do it?" },
  side_4_coffeetable: { by: "routledge", need: "something special made from my best walnut", pitch: "I've been saving the best walnut slab I ever sawed. I want it made into a coffee table, live edge and all. Will you do it justice?" },
  anchor_4_lighthouse: { by: "doucet", need: "help with the old lighthouse keeper's table", pitch: "The Historical Society is restoring the old lighthouse keeper's table. I kept that light for years, you know. Would you build it? I'll let them know." },
  side_4_bowls: { by: "mateo", need: "turned bowls for my market stall", pitch: "Turned maple salad bowls would sell like hotcakes at my market stall. Can you make me a nesting set?" },
  anchor_5_centennial: { by: "alverez", need: "something grand for the centennial", pitch: "The Centennial Committee needs a display case and a lectern for the Town Hall: the finest piece in Blomidon's history. I told them you're the one. Will you build it?" }
};
