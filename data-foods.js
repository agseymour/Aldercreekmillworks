window.ACM = window.ACM || {};

/**
 * Food. Foraged food is perishable (shelf = days it keeps). Provisions bought from Clara keep forever.
 * sell: what Clara pays at the cafe for a fresh foraged item (half on its last day before spoiling).
 */
ACM.CAFE_BUYS_PER_DAY = 12;     // how many foraged items Clara buys each day
ACM.FOODS = {
  blueberry:  { name: "Wild Blueberries",   energy: 12, shelf: 2, icon: "🫐", sell: 3 },
  raspberry:  { name: "Wild Raspberries",   energy: 10, shelf: 2, icon: "🍓", sell: 3 },
  cranberry:  { name: "Bog Cranberries",    energy: 14, shelf: 3, icon: "🍒", sell: 4 },
  morel:      { name: "Morel Mushrooms",    energy: 20, shelf: 3, icon: "🍄", sell: 7 },
  chanterelle:{ name: "Chanterelles",       energy: 22, shelf: 3, icon: "🍄", sell: 8 },
  hardtack:   { name: "Hardtack Biscuits",  energy: 15, shelf: null, price: 4,  icon: "🍪" },
  oatcakes:   { name: "Oatcakes",           energy: 20, shelf: null, price: 5,  icon: "🥠" },
  maple_fudge:{ name: "Maple Fudge",        energy: 18, shelf: null, price: 6,  icon: "🍫" },
  herring:    { name: "Smoked Herring",     energy: 30, shelf: null, price: 8,  icon: "🐟" },
  bean_jar:   { name: "Jar of Baked Beans", energy: 40, shelf: null, price: 10, icon: "🫘" },
  chowder_can:{ name: "Canned Seafood Chowder", energy: 55, shelf: null, price: 13, icon: "🥫" },
  apple_pie:  { name: "Mrs. Gable's Apple Pie", energy: 45, shelf: 4, icon: "🥧" }
};
ACM.PROVISIONS = ["hardtack", "oatcakes", "maple_fudge", "herring", "bean_jar", "chowder_can"];

/**
 * Wild forage, driven by season. Bushes: berries in summer/autumn. Mushrooms: morels in spring, chanterelles in summer/autumn.
 * Winter: nothing grows, so keep some provisions in your pack!
 */
ACM.Forage = {
  respawn: { bush: 4, mushroom: 3 },
  itemFor(spot, season) {
    if (spot.kind === "bush") {
      if (season === "Summer") return ["blueberry", "raspberry", "blueberry"][spot.v];
      if (season === "Autumn") return ["cranberry", "raspberry", "cranberry"][spot.v];
      return null;
    }
    if (season === "Spring") return "morel";
    if (season === "Summer") return spot.v === 0 ? "chanterelle" : null;
    if (season === "Autumn") return "chanterelle";
    return null;
  },
  available(state, spot) {
    const taken = state.forageTaken && state.forageTaken[spot.i];
    if (taken != null && state.dayCount - taken < this.respawn[spot.kind]) return null;
    return this.itemFor(spot, state.season);
  },
  amount(spot) { return spot.kind === "bush" ? 2 + (spot.v % 2) : 1 + (spot.v % 2); }
};

/**
 * Clara's café menu. Staples are always on; two daily specials rotate with the day and the season.
 * A special gives a small buff for the rest of the day (only the latest one counts). Buff fx keys are the
 * same as friendship perks (see ACM.PERKS in data-npcs.js) and stack on top of them.
 * unlock: a dish that only appears once a story flag is set (state.flags[unlock]).
 */
ACM.CAFE = {
  staples: [
    { id: "tea_scone",  name: "Tea & a Date Scone",          cost: 3,  energy: 18, icon: "☕", blurb: "A pot of tea and a scone still warm from the oven." },
    { id: "chowder",    name: "Bowl of Seafood Chowder",     cost: 6,  energy: 45, icon: "🍲", blurb: "Haddock, scallops and potatoes in a creamy broth. The house favourite." },
    { id: "fishcakes",  name: "Fishcakes, Beans & Brown Bread", cost: 9, energy: 65, icon: "🐟", blurb: "Two salt-cod fishcakes with baked beans and molasses brown bread. A lumberjack's plate." },
    { id: "prize_chowder", name: "Clara's Prize Chowder",    cost: 8,  energy: 75, icon: "🏆", unlock: "prizeChowder", blurb: "The recipe that won the Valley Chowder Cook-Off, with a pinch of her sister's secret." }
  ],
  specials: [
    { id: "strong_coffee", name: "Strong Harbour Coffee", cost: 4, energy: 12, icon: "☕", seasons: ["Spring", "Summer", "Autumn", "Winter"],
      buff: { label: "Wide awake", desc: "Workshop steps take 10% less time today.", fx: { workTime: 0.9 } } },
    { id: "porridge", name: "Oat Porridge with Maple", cost: 4, energy: 30, icon: "🥣", seasons: ["Autumn", "Winter", "Spring"],
      buff: { label: "Woodcutter's breakfast", desc: "Felling trees uses 20% less energy today.", fx: { fellEnergy: 0.8 } } },
    { id: "pea_soup", name: "Split Pea Soup & Biscuit", cost: 6, energy: 45, icon: "🥣", seasons: ["Winter", "Spring"],
      buff: { label: "Warm to the bones", desc: "Workshop steps use 10% less energy today.", fx: { workEnergy: 0.9 } } },
    { id: "maple_latte", name: "Maple Latte", cost: 5, energy: 15, icon: "🍁", seasons: ["Spring"],
      buff: { label: "Sugar rush", desc: "You walk 10% faster today.", fx: { speedMult: 1.1 } } },
    { id: "lobster_roll", name: "Lobster Roll", cost: 12, energy: 60, icon: "🦞", seasons: ["Summer"],
      buff: { label: "Treat yourself", desc: "Your reputation grows 5% faster today.", fx: { starMult: 1.05 } } },
    { id: "hodgepodge", name: "Garden Hodgepodge", cost: 7, energy: 50, icon: "🥕", seasons: ["Summer"],
      buff: { label: "Garden fresh", desc: "Meals restore 20% more energy for the rest of the day.", fx: { mealMult: 1.2 } } },
    { id: "blueberry_grunt", name: "Blueberry Grunt", cost: 5, energy: 25, icon: "🫐", seasons: ["Summer", "Autumn"],
      buff: { label: "Steady hands", desc: "The green zone for nails is 15% wider today.", fx: { nailZone: 1.15 } } },
    { id: "apple_crisp", name: "Annapolis Apple Crisp", cost: 5, energy: 28, icon: "🍎", seasons: ["Autumn"],
      buff: { label: "Calm and careful", desc: "The green zone for screws is 15% wider today.", fx: { screwZone: 1.15 } } },
    { id: "rappie_pie", name: "Acadian Rappie Pie", cost: 8, energy: 60, icon: "🥧", seasons: ["Autumn", "Winter"],
      buff: { label: "Stick-to-your-ribs", desc: "Felling uses 15% less energy and workshop steps 5% less today.", fx: { fellEnergy: 0.85, workEnergy: 0.95 } } },
    { id: "hot_cocoa", name: "Hot Cocoa & Oatcake", cost: 3, energy: 20, icon: "🍫", seasons: ["Winter"],
      buff: { label: "Toasty", desc: "You walk 10% faster today, cold or not.", fx: { speedMult: 1.1 } } }
  ],
  /* a forager's plate: bring Clara wild food and she'll cook it for a small fee */
  cook: { name: "Forager's Plate", cost: 2, need: 2, energy: 30, perItem: 12, from: ["morel", "chanterelle", "blueberry", "raspberry", "cranberry"] },
  /** today's two specials, chosen by day and season (the same for everyone on the same day) */
  todays(state) {
    const list = this.specials.filter((s) => s.seasons.includes(state.season));
    if (list.length <= 2) return list;
    const d = state.dayCount || 1, a = d % list.length, b = (d * 3 + 1) % list.length;
    return [list[a], list[b === a ? (a + 1) % list.length : b]];
  },
  staplesFor(state) { return this.staples.filter((m) => !m.unlock || ((state.flags || {})[m.unlock])); },
  find(id) { return this.staples.concat(this.specials).find((m) => m.id === id); },
  /** the buff from today's special, if any */
  buff(state) { const b = state.cafeBuff; if (!b || b.day !== state.dayCount) return null; const m = this.find(b.id); return m && m.buff ? m.buff : null; }
};
