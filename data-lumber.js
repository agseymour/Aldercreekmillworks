window.ACM = window.ACM || {};

ACM.LUMBER = [
  {
    id: "spf_s4s",
    name: "SPF Construction Lumber (S4S)",
    type: "softwood",
    milled: "s4s",
    tier: 1,
    pricePerUnit: 6,
    unitLabel: "bd ft",
    weatherResistant: false,
    hardwood: false,
    nailRisk: 0,
    desc: "Spruce-Pine-Fir surfaced on four sides. Affordable and easy to cut, great for framing and utility builds."
  },
  {
    id: "pine_s4s",
    name: "Eastern White Pine (S4S)",
    type: "softwood",
    milled: "s4s",
    tier: 1,
    pricePerUnit: 10,
    unitLabel: "bd ft",
    weatherResistant: false,
    hardwood: false,
    nailRisk: 0,
    desc: "Classic Nova Scotia softwood. Straight grain, light weight, ideal for birdhouses, boxes, and shelving."
  },
  {
    id: "cedar_s4s",
    name: "Eastern Red Cedar (S4S)",
    type: "softwood",
    milled: "s4s",
    tier: 1,
    pricePerUnit: 16,
    unitLabel: "bd ft",
    weatherResistant: true,
    hardwood: false,
    nailRisk: 0,
    desc: "Naturally aromatic softwood rich in oils that resist moisture, insects, and outdoor decay."
  },
  {
    id: "poplar_s4s",
    name: "Tulip Poplar (S4S)",
    type: "hardwood",
    milled: "s4s",
    tier: 2,
    pricePerUnit: 14,
    unitLabel: "bd ft",
    weatherResistant: false,
    hardwood: true,
    nailRisk: 0,
    desc: "Economical utility hardwood with tight grain—ideal for painted cabinetry and secondary drawer parts."
  },
  {
    id: "birch_ply",
    name: "3/4\" Baltic Birch Plywood",
    type: "sheet",
    milled: "sheet",
    tier: 2,
    pricePerUnit: 38,
    unitLabel: "panel",
    weatherResistant: false,
    hardwood: true,
    nailRisk: 0,
    desc: "Cross-banded void-free veneer plies. Dimensionally stable across seasonal humidity swings."
  },
  {
    id: "red_oak_s4s",
    name: "Red Oak (S4S)",
    type: "hardwood",
    milled: "s4s",
    tier: 2,
    pricePerUnit: 20,
    unitLabel: "bd ft",
    weatherResistant: false,
    hardwood: true,
    nailRisk: 0,
    desc: "Strong, open-grained hardwood. Requires pilot holes to avoid splitting near board ends."
  },
  {
    id: "hard_maple_rough",
    name: "Rough-Sawn Hard Maple",
    type: "hardwood",
    milled: "rough",
    tier: 3,
    pricePerUnit: 13,
    unitLabel: "bd ft",
    weatherResistant: false,
    hardwood: true,
    nailRisk: 0,
    desc: "Dense, wear-resistant hardwood. Buy rough or harvest from your Woodlot, then joint and plane."
  },
  {
    id: "cherry_rough",
    name: "Rough-Sawn Black Cherry",
    type: "hardwood",
    milled: "rough",
    tier: 3,
    pricePerUnit: 15,
    unitLabel: "bd ft",
    weatherResistant: false,
    hardwood: true,
    nailRisk: 0,
    desc: "Prized furniture hardwood that darkens to a rich reddish-brown patina with age."
  },
  {
    id: "birch_rough",
    name: "Rough-Sawn Yellow Birch",
    type: "hardwood",
    milled: "rough",
    tier: 3,
    pricePerUnit: 12,
    unitLabel: "bd ft",
    weatherResistant: false,
    hardwood: true,
    nailRisk: 0,
    desc: "Pale, fine-grained Nova Scotia hardwood. Takes stain beautifully; great for school furniture."
  },
  {
    id: "reclaimed_barn",
    name: "Reclaimed NS Barn Hemlock (Rough)",
    type: "reclaimed",
    milled: "rough",
    tier: 3,
    pricePerUnit: 8,
    unitLabel: "bd ft",
    weatherResistant: true,
    hardwood: false,
    nailRisk: 0.45,
    desc: "Bargain salvaged timber with character—WARNING: high chance of hidden nails that chip cutterhead knives!"
  },
  {
    id: "white_oak_rough",
    name: "Rough-Sawn White Oak",
    type: "hardwood",
    milled: "rough",
    tier: 4,
    pricePerUnit: 18,
    unitLabel: "bd ft",
    weatherResistant: true,
    hardwood: true,
    nailRisk: 0,
    desc: "Closed-pore hardwood prized in Nova Scotia boatbuilding and outdoor furniture for water resistance."
  },
  {
    id: "walnut_rough",
    name: "Rough-Sawn Black Walnut",
    type: "hardwood",
    milled: "rough",
    tier: 4,
    pricePerUnit: 22,
    unitLabel: "bd ft",
    weatherResistant: false,
    hardwood: true,
    nailRisk: 0,
    desc: "Rich chocolate-brown North American fine furniture hardwood. Requires sharp blades and careful milling."
  },
  {
    id: "figured_maple_rough",
    name: "Rough-Sawn Curly Maple",
    type: "hardwood",
    milled: "rough",
    tier: 5,
    pricePerUnit: 30,
    unitLabel: "bd ft",
    weatherResistant: false,
    hardwood: true,
    nailRisk: 0,
    desc: "Rare chatoyant ripple grain for heirloom commissions. Prone to tear-out if planed aggressively."
  }
];

ACM.SAPLINGS = [
  {
    id: "sapling_pine",
    species: "Eastern White Pine",
    price: 8,
    growDays: 2,
    yieldLumberId: "pine_s4s",
    yieldUnits: 4,
    canopyColor: "#2d6a4f",
    desc: "Fast-growing Nova Scotia evergreen. Matures in 2 days and yields 4 bd ft of White Pine."
  },
  {
    id: "sapling_cedar",
    species: "Eastern Red Cedar",
    price: 12,
    growDays: 3,
    yieldLumberId: "cedar_s4s",
    yieldUnits: 4,
    canopyColor: "#1b4332",
    desc: "Hardy coastal evergreen. Matures in 3 days and yields 4 bd ft of rot-resistant Cedar."
  },
  {
    id: "sapling_maple",
    species: "Sugar / Hard Maple",
    price: 18,
    growDays: 4,
    yieldLumberId: "hard_maple_rough",
    yieldUnits: 5,
    canopyColor: "#40916c",
    desc: "Turns brilliant crimson in Autumn. Matures in 4 days and yields 5 bd ft of Hard Maple."
  },
  {
    id: "sapling_cherry",
    species: "Black Cherry",
    price: 22,
    growDays: 4,
    yieldLumberId: "cherry_rough",
    yieldUnits: 5,
    canopyColor: "#52b788",
    desc: "Blossoms in Spring. Matures in 4 days and yields 5 bd ft of furniture-grade Cherry."
  },
  {
    id: "sapling_walnut",
    species: "Black Walnut",
    price: 32,
    growDays: 5,
    yieldLumberId: "walnut_rough",
    yieldUnits: 6,
    canopyColor: "#386641",
    desc: "Slow-growing heirloom hardwood. Matures in 5 days and yields 6 bd ft of Black Walnut."
  }
];

// Logs from felled trees. Sell them, pay Routledge to mill them, or mill them yourself once you own the machines.
ACM.LOGS = {
  pine:   { name: "Pine",   lumberId: "pine_s4s",         needs: ["band_saw", "jointer", "planer"], sell: 3,  yieldFell: 3 },
  cedar:  { name: "Cedar",  lumberId: "cedar_s4s",        needs: ["band_saw", "jointer", "planer"], sell: 5,  yieldFell: 3 },
  birch:  { name: "Birch",  lumberId: "birch_rough",      needs: ["band_saw"],                      sell: 4,  yieldFell: 3 },
  oak:    { name: "Oak",    lumberId: "white_oak_rough",  needs: ["band_saw"],                      sell: 8, yieldFell: 4 },
  maple:  { name: "Maple",  lumberId: "hard_maple_rough", needs: ["band_saw"],                      sell: 7, yieldFell: 4 },
  cherry: { name: "Cherry", lumberId: "cherry_rough",     needs: ["band_saw"],                      sell: 8, yieldFell: 4 },
  walnut: { name: "Walnut", lumberId: "walnut_rough",     needs: ["band_saw"],                      sell: 11, yieldFell: 5 }
};
/* ---------------------------------------------------------------- choosing the right wood
   Any board in the rack can go into any commission: picking the material is part of the job.
   ACM.woodFit(job, lumberId) rates a choice:
     best  the client's favourite (listed as preferredId): extra reputation
     good  one of the woods the commission lists: no penalty
     ok    not listed, but nothing wrong with it for this use: no penalty
     poor  wrong for the job (softwood on a tabletop, indoor wood outside...): lower pay and rating, and the
           client says why when you deliver it
   Each wood has a few properties; each commission has a use. */
ACM.WOOD_PROPS = {
  spf_s4s:             { soft: true },
  pine_s4s:            { soft: true },
  cedar_s4s:           { soft: true, rot: true },
  poplar_s4s:          { medium: true },
  birch_ply:           { ply: true },
  red_oak_s4s:         { open: true },
  hard_maple_rough:    { closed: true },
  cherry_rough:        { closed: true },
  birch_rough:         { closed: true },
  reclaimed_barn:      { soft: true, reclaimed: true },
  white_oak_rough:     { rot: true, closed: true },
  walnut_rough:        { rot: true },
  figured_maple_rough: { closed: true }
};
ACM.PROJECT_USE = {
  side_1_birdhouse: "outdoor", side_1_planter: "outdoor", anchor_1_kiosk: "outdoor", side_1_campsign: "outdoor", side_2_woodshed: "outdoor",
  anchor_3_square: "outdoor", boat_rowboat: "boat", side_2_owlbox: "outdoor", side_3_boardwalk: "outdoor", side_3_ramp: "outdoor",
  side_3_butcher: "food", side_4_bowls: "food",
  side_2_toys: "toy",
  side_2_ballot: "furniture", side_3_nightstand: "furniture", side_3_pantry: "furniture", side_4_rocker: "furniture", side_4_coffeetable: "furniture",
  anchor_4_lighthouse: "furniture", anchor_5_centennial: "furniture"
};
ACM.USE_LABEL = { outdoor: "Outdoor piece: needs to stand up to rain and fog", boat: "Boat: sits in water", food: "Touches food: needs a hard, closed-grain wood", toy: "For children: must be clean and smooth", furniture: "Fine furniture: needs a hard, attractive wood", general: "Indoor piece" };
ACM.woodFit = function (job, id) {
  const R = job && job.lumberReq, P = ACM.WOOD_PROPS[id] || {}, use = (job && ACM.PROJECT_USE[job.id]) || "general";
  const name = ((ACM.LUMBER || []).find((l) => l.id === id) || {}).name || id;
  if (!R) return { level: "ok", label: "Suitable", reason: "" };
  if (R.preferredId === id) return { level: "best", label: "★ Best choice", reason: "The client's favourite for this piece: extra reputation." };
  if (R.allowedIds.includes(id)) return { level: "good", label: "✓ Suitable", reason: "One of the woods this commission calls for." };
  const poor = (reason, comment) => ({ level: "poor", label: "⚠ Poor choice", reason, comment });
  if ((use === "outdoor" || use === "boat") && !P.rot) return poor(`${name} has no natural rot resistance, so outdoors it will swell, check and rot within a few seasons.`,
    use === "boat" ? "She leaks already. That wood drinks water like a sponge." : "It looked lovely until the first wet month. Now it's going grey and soft at the joints.");
  if (use === "food") {
    if (P.ply) return poor("Plywood is layers of glue and veneer: it can't be turned or safely cut on, and the layers come apart when wet.", "The layers are coming apart already, and I wouldn't put food on glue.");
    if (P.reclaimed) return poor("Old barn wood can hold old paint, nail stains and grime: not something to put food on.", "It has character, but I found a nail stain where the bread goes.");
    if (P.soft) return poor(`${name} is a softwood: knives scar it deeply and the cuts trap food and bacteria.`, "One week of chopping and it's covered in deep knife scars.");
    if (P.medium) return poor(`${name} is soft for a hardwood: knives dig in and it fuzzes and stains with use.`, "It's already fuzzy and stained where I do the chopping.");
    if (P.open) return poor("Red oak's open pores soak up juices and trap food, so it's hard to keep clean.", "It stains with everything and smells of onions no matter how I scrub it.");
  }
  if (use === "toy" && P.reclaimed) return poor("Old barn boards can carry old lead paint, splinters and nail stains: not safe for children.", "The children love it, but their hands come away grey. I've put it on a high shelf.");
  if (use === "furniture" && (P.soft || P.ply)) return poor(P.ply ? "Plywood edges show their layers and can't be shaped like solid wood: it looks cheap on fine furniture." : `${name} is a softwood: it dents and scratches easily, which shows on fine furniture.`,
    P.ply ? "It's sturdy enough, but you can see the plywood layers on every edge." : "It dented the first week, just from setting down a mug.");
  return { level: "ok", label: "Suitable", reason: "Not on the client's list, but it will do the job fine." };
};
/** kept for older callers: any wood may be used now (woodFit says how well it suits the job) */
ACM.lumberAllowed = function (job, id) { return !!(job && job.lumberReq); };
ACM.LOG_BOARDS = 2;          // 1 log -> 2 bd ft of lumber
ACM.LOG_MILL_FEE = 6;        // Routledge's service fee per log
ACM.LUMBER_SELL_RATIO = 0.35; // lumber sells for 35% of its buying price
