const L = require('./lib'); const C = require('./common');
const tp = (page, x, y) => page.evaluate(([x, y]) => { ACM.World.leaveAll && ACM.World.leaveAll(); ACM.World.debug.teleportTile(x, y); }, [x, y]);
const env = (page, o) => page.evaluate((o) => { Object.assign(ACM.Game.state, o); ACM.Game.updateHUD(); }, o);
const DIR = '02-workshop';
const M = { closeup: '#modal-body canvas', pad: 70, closeAt: 1.2 };
const modalOpen = (page) => page.evaluate(() => !document.getElementById('modal-overlay').classList.contains('hidden'));

async function toBench(page) {
  await env(page, { timeMin: 8 * 60 });
  await L.walk(page, 13, 13);
  await page.click('#btn-interact'); await page.waitForTimeout(800);
  await page.click('text=Use 2 bd ft'); await page.waitForTimeout(800);
}
const SHOTS = {
  async s01_workshop_floor(page) {
    await env(page, { timeMin: 9 * 60 });
    await tp(page, 15, 18); await page.waitForTimeout(800); await L.clean(page);
    await L.record(page, DIR, 's01_workshop_full_shop_walk', 10, async () => { for (const p of [[8, 13], [8, 18], [22, 18], [22, 13]]) await L.walk(page, ...p); }, { fill: '#game-canvas' });
  },
  async s02_build(page) {
    await toBench(page);
    await L.record(page, DIR, 's02_tape_measure_layout', 10, async () => {
      for (let k = 0; k < 2; k++) {
        await L.sleep(600);
        for (let i = 0; i < 5; i++) { await page.click('#tape-plus'); await L.sleep(550); }
        await L.sleep(900); await page.click('#btn-mark-cut'); await L.sleep(900);
      }
    }, { closeup: '#tape-canvas', pad: 90, closeAt: 1 });
    await L.record(page, DIR, 's03_hand_saw_cut', 8, async () => { await L.sleep(1000); await page.click('.run-tool-btn'); }, { closeup: '#modal-body canvas', pad: 40, closeAt: 2.2 });
    await page.click('#modal-body [data-act=close]'); await page.waitForTimeout(400);
    await L.record(page, DIR, 's04_walk_to_assembly', 6, async () => { await L.walk(page, 18, 13); await page.click('#btn-interact'); await L.sleep(700); await page.click('#btn-do-square'); }, { fill: '#game-canvas' });
    await page.evaluate(() => BOT.fasten());
    await L.record(page, DIR, 's05_hammer_nails', 12, async () => { await L.sleep(500); await page.click('#btn-do-fasten'); }, { closeup: '#fx-canvas', pad: 70, closeAt: 1.5 });
    await page.waitForTimeout(2500);
    // build animation straight away (finishing minigames are filmed one by one below)
    await L.record(page, DIR, 's06_building_the_piece', 9, async () => {
      await page.evaluate(() => { const G = ACM.Game, j = G.getActiveProject(); ACM.ShopFX.fabricate(j, () => G.completeActiveProject({ clamp: false })); });
    }, { closeup: '#modal-body canvas', pad: 40, closeAt: 2 });
    await L.clean(page);
    await page.waitForTimeout(1500);
    await L.shot(page, 'after-build');
    await L.record(page, DIR, 's07_finished_piece', 8, async () => { await L.sleep(300); }, { closeup: '#modal-box', closeAt: 1 });
  },
  async s08_finishing(page) {
    await page.evaluate(() => BOT.finish());
    for (const g of ['dryfit', 'glue', 'setfast', 'sand', 'inspect']) {
      await page.evaluate((g) => { ACM.Game.openModal('Assembly & Finishing Table', '<div></div>'); ACM.FinishGames.GAMES[g](ACM.Game, () => ACM.Game.closeModal()); document.getElementById('fg-cv').scrollIntoView({ block: 'center' }); }, g);
      await L.record(page, DIR, 's08_finish_' + g, g === 'sand' ? 9 : 10, null, { closeup: '#fg-cv', pad: 70, closeAt: 1 });
      await page.evaluate(() => ACM.Game.closeModal()); await page.waitForTimeout(400);
    }
  },
  async s09_machines(page) {
    await env(page, { timeMin: 10 * 60 });
    await tp(page, 15, 18); await page.waitForTimeout(600); await L.clean(page);
    const run = (list) => async () => { for (const t of list) { await page.evaluate((t) => new Promise((r) => ACM.ShopFX.use(t, r)), t); } };
    await L.record(page, DIR, 's09_machines_tablesaw_jointer_planer', 10, run(['table_saw', 'jointer', 'planer', 'band_saw']), { closeup: '#modal-body canvas', pad: 40, closeAt: 1 });
    await L.record(page, DIR, 's10_machines_lathe_router_drill', 10, run(['wood_lathe', 'router_table', 'drill_press', 'scroll_saw']), { closeup: '#modal-body canvas', pad: 40, closeAt: 1 });
  },
  async s11_orient(page) {
    await toBench(page);
    await page.evaluate(() => { ACM.SetupGames.orient(ACM.Game, 'jointer', () => ACM.Game.closeModal()); });
    await L.record(page, DIR, 's11_board_setup_jointer', 10, async () => {
      for (let i = 0; i < 8; i++) {
        await L.sleep(700);
        if (!(await page.$('#sg-flip'))) break;
        await page.click(i % 2 ? '#sg-turn' : '#sg-flip').catch(() => {}); await L.sleep(700);
        await page.click('#sg-go').catch(() => {});
      }
    }, M);
  },
  async s12_drill(page) {
    await page.evaluate(() => { ACM.Game.openModal('Assembly & Finishing Table', '<div></div>'); ACM.SetupGames.drill(ACM.Game, ACM.LUMBER.find((l) => l.id === 'red_oak') || ACM.LUMBER[3], () => ACM.Game.closeModal()); });
    await L.record(page, DIR, 's12_pick_the_drill_bit', 10, async () => {
      const bits = await page.$$('#modal-body [data-bit]');
      for (const b of bits.slice(0, 4)) {
        await L.sleep(800); await b.click().catch(() => {}); await L.sleep(500); await page.click('#sg-go').catch(() => {}); await L.sleep(1200);
        if (!(await modalOpen(page))) break;
      }
    }, M);
  },
  async s13_sharpen(page) {
    await env(page, { timeMin: 9 * 60 });
    await page.evaluate(() => { const s = ACM.Game.state; Object.keys(s.toolDurability).forEach((k) => { s.toolDurability[k] = 3; }); });
    const tid = await page.evaluate(() => { const t = ACM.TOOLS.find((t) => ACM.Edge.kind(t.id) && ACM.Edge.kind(t.id) !== 'service' && /chisel/i.test(t.name)) || ACM.TOOLS.find((t) => ACM.Edge.kind(t.id) && ACM.Edge.kind(t.id) !== 'service'); return t && t.id; });
    console.log('sharpen tool', tid);
    await page.evaluate((tid) => ACM.Edge.open(ACM.Game, tid, () => ACM.Game.closeModal()), tid);
    await L.record(page, DIR, 's13_sharpening', 10, async () => { for (let i = 0; i < 14; i++) { await L.sleep(550 + Math.random() * 300); await page.click('#edge-go').catch(() => {}); } }, M);
  },
  async s14_safety(page) {
    await page.evaluate(() => { ACM.Game.state.safety = {}; ACM.Safety.openBoard(ACM.Game); });
    await page.waitForTimeout(600);
    await L.record(page, DIR, 's14_safety_test', 12, async () => {
      await L.sleep(1500);
      const id = await page.evaluate(() => { const b = document.querySelector('#modal-body [data-sf="table_saw"]') || document.querySelector('#modal-body [data-sf]'); b.click(); return b.dataset.sf; });
      for (let i = 0; i < 10; i++) {
        await L.sleep(1100);
        const ok = await page.evaluate((id) => {
          const t = ACM.SAFETY.find((x) => x.id === id); const qt = (document.querySelector('#modal-body') || {}).innerText || '';
          const q = t.q.find((q) => qt.includes(q[0])); const b = q && document.querySelector(`#modal-body [data-ans="${q[1] ? 1 : 0}"]`) || document.querySelector('#modal-body [data-ans]');
          if (!b) { const n = [...document.querySelectorAll('#modal-body button')].find((x) => /next|continue|ok/i.test(x.innerText)); if (n) n.click(); return false; }
          b.click(); return true;
        }, id);
      }
    }, { closeup: '#modal-box', closeAt: 4 });
  },
  async s15_measure(page) {
    await env(page, { timeMin: 11 * 60, season: 'Summer' });
    await tp(page, 62, 31); await page.waitForTimeout(600); await L.clean(page);
    await page.evaluate(() => { const s = ACM.Game.state; const i = s.slots.indexOf('tool:tape_measure'); ACM.Game._t.selectSlot(i >= 0 ? i : 1); ACM.Measure.open(ACM.Game, 'o_bench1'); });
    await page.waitForTimeout(500); await L.shot(page, 'measure');
    await L.record(page, DIR, 's15_measuring_in_the_village', 10, async () => { await L.sleep(9000); }, M);
  },
  async s16_drafting(page) {
    await page.evaluate(() => ACM.Drafting.open(ACM.Game));
    await page.waitForTimeout(800);
    await page.click('#modal-body [data-dl]'); await page.waitForTimeout(800);
    await L.shot(page, 'drafting');
    await L.record(page, DIR, 's16_drafting_table', 10, async () => {
      await page.evaluate(() => document.getElementById('dl-pad') && document.getElementById('dl-pad').scrollIntoView({ block: 'center' }));
      await L.sleep(700);
      const cv = await page.$('#dl-pad'); if (!cv) return;
      const b = await cv.boundingBox();
      const rects = [[0.1, 0.2, 0.45, 0.35], [0.1, 0.45, 0.45, 0.6], [0.55, 0.2, 0.65, 0.8]];
      for (const [x0, y0, x1, y1] of rects) {
        await page.mouse.move(b.x + b.width * x0, b.y + b.height * y0); await page.mouse.down();
        await page.mouse.move(b.x + b.width * x1, b.y + b.height * y1, { steps: 40 }); await page.mouse.up(); await L.sleep(900);
      }
    }, { closeup: '#dl-pad', pad: 40, closeAt: 1.2 });
  },
};
(async () => {
  const only = process.argv.slice(2);
  for (const [k, fn] of Object.entries(SHOTS)) {
    if (only.length && !only.some((o) => k.startsWith(o))) continue;
    const { browser, page } = await L.launch();
    try { await L.login(page); await C.setup(page); await fn(page); } catch (e) { console.log('SHOT FAIL', k, e.message); }
    await browser.close();
  }
})();
