const L = require('./lib'); const C = require('./common');
const { execFileSync } = require('child_process'); const fs = require('fs'); const path = require('path');
const tp = (page, x, y) => page.evaluate(([x, y]) => { ACM.World.leaveAll && ACM.World.leaveAll(); ACM.World.debug.teleportTile(x, y); }, [x, y]);
const env = (page, o) => page.evaluate((o) => { Object.assign(ACM.Game.state, o); ACM.Game.updateHUD(); }, o);
const F = { fill: '#game-canvas' };
const walks = (page, pts, secs = 10.3) => async () => { const end = Date.now() + secs * 1000; for (let k = 0; k < 4 && Date.now() < end; k++) for (const [x, y] of (k % 2 ? pts.slice().reverse() : pts)) { if (Date.now() >= end) break; await L.walk(page, x, y, end - Date.now()); } };
async function intoBuilding(page, door, inside) {
  // walk up to the door and go in, then walk around inside
  await L.walk(page, door[0], door[1]);
  await page.click('#btn-interact').catch(() => {});
  await L.sleep(1500);
  if (inside) for (const p of inside) await L.walk(page, ...p);
}
const SHOTS = {
  async i01_hardware(page) {
    await env(page, { timeMin: 9 * 60, season: 'Spring', weather: 'Sunny' });
    await tp(page, 51, 19); await page.waitForTimeout(800); await L.clean(page);
    await L.record(page, '03-characters-interiors', 'i01_enter_hardware_shop', 8, () => intoBuilding(page, [51, 14]), F);
    await L.shot(page, 'hw-inside');
    console.log(await page.evaluate(() => ({ npcs: ACM.World.getNpcs().map((n) => n.id), p: ACM.World.getPlayerTile(), area: ACM.World.inBuilding && ACM.World.inBuilding() })));
    await L.record(page, '03-characters-interiors', 'i02_talk_to_seymour', 10, async () => {
      await L.sleep(500); await page.evaluate(() => ACM.Game._t.openNpcDialog('seymour'));
      await L.sleep(5000);
      const b = await page.$('#modal-body button'); if (b) await b.click().catch(() => {});
    }, { closeup: '#modal-box', closeAt: 1.5 });
  },
  async i03_cafe(page) {
    await env(page, { timeMin: 12 * 60, season: 'Summer', weather: 'Sunny' });
    await tp(page, 51, 36); await page.waitForTimeout(800); await L.clean(page);
    await L.record(page, '03-characters-interiors', 'i03_harbour_cafe', 10, () => intoBuilding(page, [51, 32], [[49, 8], [53, 8]]), F);
    await L.shot(page, 'cafe-inside');
  },
  async i04_sawmill(page) {
    await env(page, { timeMin: 10 * 60, season: 'Spring', weather: 'Sunny' });
    await tp(page, 73, 18); await page.waitForTimeout(800); await L.clean(page);
    await L.record(page, '03-characters-interiors', 'i04_routledges_sawmill', 10, () => intoBuilding(page, [73, 14]), F);
    await L.shot(page, 'mill-inside');
  },
  async i05_school(page) {
    await env(page, { timeMin: 10 * 60, season: 'Autumn', weather: 'Sunny' });
    await tp(page, 75, 36); await page.waitForTimeout(800); await L.clean(page);
    await L.record(page, '03-characters-interiors', 'i05_schoolhouse', 10, () => intoBuilding(page, [75, 32]), F);
  },
  async i06_board(page) {
    await env(page, { timeMin: 10 * 60, stars: 3.2, certifiedTier: 5 });
    await tp(page, 64, 31); await page.waitForTimeout(800); await L.clean(page);
    await L.record(page, '03-characters-interiors', 'i06_town_commission_board', 10, async () => {
      await L.walk(page, 64, 29); await L.sleep(300);
      await page.evaluate(() => ACM.Game._t.openTownBoard()); await L.sleep(2500);
      await page.evaluate(() => document.querySelector('#modal-body').scrollBy({ top: 400, behavior: 'smooth' }));
    }, { closeup: '#modal-box', closeAt: 4 });
  },
  async s01_cutscene(page) {
    await L.record(page, '04-story', 'capesplit_full', 64, async () => {
      await page.evaluate(() => ACM.CapeSplit.play({ onEnd: () => {} }));
    }, { stillAt: 0.3 });
    const src = path.join(L.OUT, '04-story', 'capesplit_full.mp4');
    for (let i = 0; i < 6; i++) {
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(i * 10 + 1), '-i', src, '-t', '10', '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(L.OUT, '04-story', `capesplit_part${i + 1}.mp4`)]);
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(i * 10 + 6), '-i', src, '-frames:v', '1', path.join(L.OUT, 'stills', `capesplit_part${i + 1}.png`)]);
    }
  },
  async s02_house_restored(page) {
    await env(page, { timeMin: 16 * 60 + 30, season: 'Summer', weather: 'Sunny' });
    await page.evaluate(() => { const s = ACM.Game.state; s.story = Object.assign(s.story || {}, { stage: 5, met: true, restored: true, seen: {} }); s.story.built = { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 }; s.homeStage = 5; if (ACM.Game.refreshWorld) ACM.Game.refreshWorld(); });
    await tp(page, 72, 53); await page.waitForTimeout(1200); await L.clean(page);
    await L.record(page, '04-story', 's02_nells_house_restored', 10, walks(page, [[81, 53]]), F);
    await L.record(page, '04-story', 's03_inside_nells_house', 10, async () => {
      await page.evaluate(() => ACM.Game.enterBuilding('legacy')); await L.sleep(1500); await L.clean(page);
      const p = await page.evaluate(() => ACM.World.getPlayerTile()); await L.walk(page, p.tx, p.ty - 4); await L.walk(page, p.tx + 3, p.ty - 4);
    }, F);
  },
  async s04_homestead(page) {
    await env(page, { timeMin: 17 * 60 + 30, season: 'Summer', weather: 'Sunny', homeStage: 5 });
    await page.evaluate(() => { if (ACM.Game.refreshWorld) ACM.Game.refreshWorld(); });
    await tp(page, 52, 52); await page.waitForTimeout(1200); await L.clean(page);
    await L.record(page, '04-story', 's04_your_homestead', 10, walks(page, [[59, 52], [59, 50]]), F);
  },
  async s05_sleep(page) {
    await env(page, { timeMin: 22 * 60, season: 'Summer', weather: 'Sunny' });
    await tp(page, 15, 14); await page.waitForTimeout(1000); await L.clean(page);
    await L.record(page, '04-story', 's05_end_of_day_sleep', 10, async () => { await L.sleep(1500); await page.evaluate(() => ACM.Game.sleepWithFade()); await L.sleep(4000); await L.clean(page); }, F);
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
