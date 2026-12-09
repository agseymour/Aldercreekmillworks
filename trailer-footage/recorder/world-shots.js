const L = require('./lib'); const C = require('./common');
const tp = (page, x, y) => page.evaluate(([x, y]) => { ACM.World.leaveAll && ACM.World.leaveAll(); ACM.World.debug.teleportTile(x, y); }, [x, y]);
const env = (page, o) => page.evaluate((o) => { const s = ACM.Game.state; Object.assign(s, o); ACM.Game.updateHUD(); }, o);
const DIR = '01-world';
const F = { fill: '#game-canvas' };
const walks = (page, pts, secs = 10.3) => async () => {
  const end = Date.now() + secs * 1000;
  for (let k = 0; k < 4 && Date.now() < end; k++) for (const [x, y] of (k % 2 ? pts.slice().reverse() : pts)) { if (Date.now() >= end) break; await L.walk(page, x, y, end - Date.now()); }
  await page.evaluate(() => { const p = ACM.World.debug.player; p.path = []; p.dest = null; });
};

const SHOTS = {
  async w01_workshop_morning(page) {
    await env(page, { timeMin: 6 * 60 + 40, season: 'Spring', weather: 'Sunny' });
    await tp(page, 15, 14); await page.waitForTimeout(800); await L.clean(page);
    await L.record(page, DIR, 'w01_workshop_morning_walk_out', 10, walks(page, [[15, 23], [30, 23], [42, 22], [50, 22]]), F);
  },
  async w02_village_square(page) {
    await env(page, { timeMin: 10 * 60, season: 'Summer', weather: 'Sunny' });
    await tp(page, 44, 21); await page.waitForTimeout(800); await L.clean(page);
    await L.record(page, DIR, 'w02_village_square', 10, walks(page, [[56, 21], [64, 21], [64, 30], [52, 30]]), F);
  },
  async w03_river_crossing(page) {
    await env(page, { timeMin: 9 * 60, season: 'Summer', weather: 'Sunny' });
    await tp(page, 30, 24); await page.waitForTimeout(800); await L.clean(page);
    await L.record(page, DIR, 'w03_river_crossing', 10, walks(page, [[50, 26], [50, 18], [36, 18]]), F);
  },
  async w04_sawmill(page) {
    await env(page, { timeMin: 11 * 60, season: 'Spring', weather: 'Sunny' });
    await tp(page, 64, 16); await page.waitForTimeout(800); await L.clean(page);
    await L.record(page, DIR, 'w04_sawmill_yard', 10, walks(page, [[82, 16], [82, 22], [66, 22]]), F);
  },
  async w05_forest(page) {
    await env(page, { timeMin: 15 * 60, season: 'Summer', weather: 'Sunny' });
    await tp(page, 12, 52); await page.waitForTimeout(800); await L.clean(page);
    await L.record(page, DIR, 'w05_into_the_woods', 10, walks(page, [[12, 58], [30, 58], [50, 57]]), F);
  },
  async w06_rain(page) {
    await env(page, { timeMin: 13 * 60, season: 'Autumn', weather: 'Rain' });
    await tp(page, 48, 28); await page.waitForTimeout(1200); await L.clean(page);
    await L.record(page, DIR, 'w06_rainy_day_village', 10, walks(page, [[62, 28], [62, 22], [48, 22]]), F);
  },
  async w07_snow(page) {
    await env(page, { timeMin: 12 * 60, season: 'Winter', weather: 'Snow' });
    await tp(page, 44, 21); await page.waitForTimeout(1200); await L.clean(page);
    await L.record(page, DIR, 'w07_winter_snow', 10, walks(page, [[56, 21], [56, 28], [66, 28]]), F);
  },
  async w08_autumn(page) {
    await env(page, { timeMin: 16 * 60, season: 'Autumn', weather: 'Breezy' });
    await tp(page, 70, 30); await page.waitForTimeout(1200); await L.clean(page);
    await L.record(page, DIR, 'w08_autumn_breeze', 10, walks(page, [[88, 30], [88, 22], [76, 22]]), F);
  },
  async w09_golden_hour(page) {
    await env(page, { timeMin: 17 * 60 + 50, season: 'Summer', weather: 'Sunny' });
    await tp(page, 34, 12); await page.waitForTimeout(1200); await L.clean(page);
    await L.record(page, DIR, 'w09_golden_hour_river', 10, walks(page, [[44, 18], [44, 26], [34, 26]]), F);
  },
  async w10_night(page) {
    await env(page, { timeMin: 21 * 60 + 30, season: 'Summer', weather: 'Sunny' });
    await tp(page, 44, 21); await page.waitForTimeout(1200); await L.clean(page);
    await L.record(page, DIR, 'w10_night_village_lamps', 10, walks(page, [[56, 21], [56, 30], [66, 30]]), F);
  },
  async w11_burnt_house(page) {
    await env(page, { timeMin: 18 * 60, season: 'Autumn', weather: 'Cloudy' });
    await tp(page, 70, 52); await page.waitForTimeout(1200); await L.clean(page);
    await L.record(page, DIR, 'w11_nells_burnt_house', 10, walks(page, [[80, 53], [86, 53], [74, 50]]), F);
  },
  async w12_squirrel(page) {
    await env(page, { timeMin: 14 * 60, season: 'Summer', weather: 'Sunny' });
    await tp(page, 20, 56); await page.waitForTimeout(1000); await L.clean(page);
    await L.record(page, DIR, 'w12_giant_squirrel', 12, async () => {
      await L.sleep(700);
      await page.evaluate(() => { const r = Math.random; Math.random = () => 0; const p = ACM.World.getPlayerTile(); ACM.Game._t.maybeSquirrel(p.tx + 1, p.ty); Math.random = r; });
      await L.sleep(2200); await page.click('#sq-run').catch(() => {}); await L.sleep(200);
      await walks(page, [[20, 48], [34, 46], [46, 46]], 8.5)();
    }, F);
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
