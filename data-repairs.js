window.ACM = window.ACM || {};

/**
 * Village repairs: every side job and anchor commission fixes something visible in the village.
 * Before the commission is delivered the item is drawn broken; afterwards it is drawn repaired.
 * Anything drawn with a `fix: <projectId>` flag (props, interior furniture) reads from here.
 */
ACM.REPAIRS = {
  side_1_birdhouse: { label: "Mrs. Gable's birdhouse", fixed: "The birdhouse is back on its post, and a chickadee has already moved in.", pride: "Every morning Mrs. Gable takes her tea to the window to watch the chickadees come and go. That's your work they're living in." },
  side_1_tote: { label: "Mateo's market totes", fixed: "Mateo's tote rack is whole again and the baskets are hanging straight.", pride: "Mateo's stall looks proud again. Shoppers pick up a basket from the rack you built without ever knowing who made it." },
  side_1_planter: { label: "The café planter box", fixed: "Clara's planter box is full of fresh flowers.", pride: "People slow down outside the café to look at the flowers. They're growing in a box you built." },
  anchor_1_kiosk: { label: "The trailhead map kiosk", fixed: "The trailhead kiosk stands straight with its map back under glass.", pride: "Hikers stop here to find their way to Cape Split. Your kiosk sends them off on the right trail." },
  side_2_frames: { label: "The café picture frames", fixed: "The café's photographs hang square on the wall again.", pride: "Clara's family photos hang square again. People notice the pictures, and the frames you made hold them up." },
  side_2_bookshelf: { label: "The schoolhouse bookcase", fixed: "The schoolhouse bookcase is whole again, and the children are already sorting their books.", pride: "The children reach for their books every day. The shelf holding them up is one you fixed." },
  anchor_2_cafe: { label: "The café pastry shelving", fixed: "The café shelves are up, and Clara is stacking them with jars and loaves.", pride: "Clara's breakfast rush runs off shelves you put up. Every loaf on them sits on your work." },
  side_3_butcher: { label: "The café butcher block", fixed: "The café butcher block is flat and sound again.", pride: "Clara chops on your block every morning. A good butcher block outlasts the cook, and so will yours." },
  side_3_nightstand: { label: "The display nightstand at the hardware shop", fixed: "Seymour's display nightstand is back on show.", pride: "Seymour points it out to customers: \"Local work. Made right here in Blomidon.\"" },
  anchor_3_square: { label: "The plaza benches", fixed: "The plaza benches are repaired, and people are sitting on them already.", pride: "Neighbours sit on your benches to talk, share lunch and watch the evening come in. You gave the village somewhere to gather." },
  side_4_rocker: { label: "Captain Doucet's rocking chair", fixed: "Captain Doucet's rocker is back on his porch, creaking happily.", pride: "Captain Doucet rocks on his porch every evening telling sea stories. The chair under him is your craftsmanship." },
  side_4_coffeetable: { label: "The sawmill coffee table", fixed: "The sawmill coffee table is solid again.", pride: "The sawyers put their mugs down on your table at every break. It's solid, so nobody has to think about it." },
  anchor_4_lighthouse: { label: "The Town Hall archive table", fixed: "The archive table in Town Hall is steady again.", pride: "The town's oldest papers rest on the table you steadied. You helped keep Blomidon's history safe." },
  anchor_5_centennial: { label: "The Town Hall display case", fixed: "The Centennial display case shines in Town Hall.", pride: "The Centennial case is the first thing visitors see in Town Hall. Your work is part of how Blomidon shows itself off." }
};
ACM.Repairs = {
  fixed(id) {
    const g = ACM.Game, s = g && g.state;
    return !!(s && Array.isArray(s.completedProjectIds) && s.completedProjectIds.includes(id));
  },
  /* cache signature for pre-rendered interior backgrounds */
  sig() { return Object.keys(ACM.REPAIRS).map((k) => (this.fixed(k) ? 1 : 0)).join(""); },
  note(id) { return ACM.REPAIRS[id] ? ACM.REPAIRS[id].fixed : null; },
  /* game days since this was repaired (older saves without a date count as long ago) */
  age(id) {
    const s = ACM.Game && ACM.Game.state;
    if (!s || !this.fixed(id)) return null;
    const d = s.repairDay && s.repairDay[id];
    return d == null ? 99 : Math.max(0, (s.dayCount || 1) - d);
  },
  count() { const ids = Object.keys(ACM.REPAIRS); return [ids.filter((k) => this.fixed(k)).length, ids.length]; }
};
