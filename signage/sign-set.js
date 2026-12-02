/*
 * The classroom sign set: every official sign as a SignKit spec.
 * These also appear in the Sign Maker's "Start from an example" menu.
 * export.js renders each one in full colour and ink-saver versions.
 */
window.SignSet = (function () {
  const EXP = "SHOP EXPECTATION";
  const FOOT = "BLOMIDON MILLWORKS";
  const TAG_FOOT = "PERMIT + TEACHER OK FIRST";
  const shelf = ["safety_glasses", "tape_measure", "hammer", "framing_square", "crosscut_saw", "ear_muffs"];

  const list = [
    { id: "door-open", name: "Door: Shop Open", spec: { template: "door", kicker: "BLOMIDON MILLWORKS", heading: "SHOP", title: "OPEN", paint: "green",
      note: "Come on in! Safety glasses on before you touch a tool.", shelf } },
    { id: "door-closed", name: "Door: Shop Closed", spec: { template: "door", kicker: "BLOMIDON MILLWORKS", heading: "SHOP", title: "CLOSED", paint: "red",
      note: "The shop is closed right now. Check back when the sign flips!", shelf: shelf.slice(0, 5), squirrel: true } },

    { id: "expect-tools-back", name: "Expectation: Put tools back", spec: { template: "poster", kicker: EXP, footer: FOOT, seed: 1,
      title: "Put tools back when you're finished",
      note: "Every tool has a home. If it isn't back on the wall, the next person can't find it.",
      picture: { type: "shadowBoard", tools: ["hammer", "screwdriver", "tape_measure", "framing_square", "crosscut_saw"], missing: 0 } } },
    { id: "expect-respect", name: "Expectation: Respect", spec: { template: "poster", kicker: EXP, footer: FOOT, seed: 2,
      title: "Respect the tools, the space, yourself and your peers",
      note: "Use each tool for its job, clean up after yourself, wear your PPE, and give others room to work.",
      picture: { type: "fourPanels" } } },
    { id: "expect-slow-down", name: "Expectation: Slow down", spec: { template: "poster", kicker: EXP, footer: FOOT, seed: 3,
      title: "Slow down, do it right!",
      note: "Rushing is how mistakes and injuries happen. Measure twice, cut once.",
      picture: { type: "measureTwice" } } },
    { id: "expect-ask", name: "Expectation: Ask for help", spec: { template: "poster", kicker: EXP, footer: FOOT, seed: 4,
      title: "Ask for help",
      note: "Not sure how to do something? Ask before you start. Good woodworkers ask questions all the time.",
      picture: { type: "askHelp", bubble: "CAN YOU", bubble2: "SHOW ME?" } } },
    { id: "expect-squints", name: "Expectation: Safety squints", spec: { template: "poster", kicker: EXP, footer: FOOT, seed: 5,
      title: "Safety squints are not PPE",
      note: "Squinting won't stop a wood chip. Glasses on before the machine turns on, and keep them on until you leave the shop.",
      picture: { type: "noYes", no: "squint", noLabel: "NOPE", yes: "safety_glasses", yesLabel: "PPE" } } },

    { id: "sawdust-meter", name: "Sawdust meter", spec: { template: "meter", title: "SAWDUST METER", footer: FOOT,
      cutNote: "Cut out the pointer and clip it beside today's level.",
      zones: [
        { from: 0, to: 20, label: "CLEAN", note: "Keep it this way.", colour: "#3c7a47" },
        { from: 20, to: 50, label: "DUSTY", note: "Sweep your own area before you leave.", colour: "#c9a227" },
        { from: 50, to: 75, label: "SWEEP NOW", note: "Stop and sweep the shop.", colour: "#d9772b" },
        { from: 75, to: 100, label: "TAGGED OUT", note: "Machines stay off until the floor is swept.", colour: "#b5382a" }] } }
  ];

  const G = "safety_glasses", E = "ear_muffs", M = "dust_mask", F = "face_shield";
  const tags = [
    ["TABLE SAW", "table_saw", [G, E], ["Blade no more than 5 mm (1/4 in) above the wood.", "Push stick for boards under 15 cm (6 in).", "Stay out of the kickback line. Never freehand."]],
    ["BAND SAW", "band_saw", [G], ["Guard just above the wood.", "Fingers 5 cm (2 in) from the blade.", "Stay until the blade stops."]],
    ["DRILL PRESS", "drill_press", [G], ["Clamp small pieces so they can't spin.", "Chuck key out before you start.", "Unplug to change bits."]],
    ["HAND DRILL", "cordless_drill", [G], ["Clamp small pieces.", "Never hold your hand under the work.", "Check what's underneath first."]],
    ["JIGSAW", "jigsaw", [G], ["Remove the battery to change blades.", "Blade clear of the wood when you start.", "Free hand out of the blade path."]],
    ["RECIP SAW", "recip_saw", [G, E], ["Two hands on the saw.", "Base plate firm against the wood.", "Short blade for short work."]],
    ["JOINTER", "jointer", [G, E], ["No boards under 30 cm (12 in).", "Push blocks and two hands.", "Guard must work. Never adjust it."]],
    ["MITRE SAW", "mitre_saw", [G, E], ["Let the blade reach full speed.", "Hands 15 cm (6 in) from the blade.", "Support both ends of long boards."]],
    ["SCROLL SAW", "scroll_saw", [G], ["Fingers 5 cm (2 in) from the blade.", "Wood flat on the table.", "Unplug to change blades."]],
    ["SANDER", "belt_sander", [G, M], ["Let it reach full speed first.", "No ripped belts or missing guards.", "Wait for it to stop before you leave."]],
    ["PLANER", "planer", [G, E], ["Stand to the side.", "No boards under 30 cm (12 in).", "Never reach in. Turn it off and ask."]],
    ["CIRCULAR SAW", "circular_saw", [G, E], ["Never carry it by the cord.", "Check underneath before you cut.", "Wait for the blade to stop."]],
    ["BRAD NAILER", "brad_nailer", [G, E], ["Never point it at anyone.", "Unhook the air to load or clear jams.", "Free hand 30 cm (12 in) away."]],
    ["HAND ROUTER", "hand_router", [G, E], ["Two hands, base plate flat.", "Clamp the work.", "Unplug before any adjustment."]],
    ["ROUTER TABLE", "router_table", [G, E], ["Hands never over the bit.", "Wood flat on the table and fence.", "Unplug before any adjustment."]],
    ["WOOD LATHE", "wood_lathe", [F], ["Spin the work by hand first.", "Start slow.", "Never adjust the tool rest while it runs."]]
  ];
  tags.forEach(([title, icon, ppe, rules]) => list.push({
    id: "tag-" + icon.replace(/_/g, "-"), name: "Machine tag: " + title.charAt(0) + title.slice(1).toLowerCase(),
    spec: { template: "tag", title, icon, ppe, rules, footer: TAG_FOOT, paint: "wood" }
  }));

  return { list };
})();
