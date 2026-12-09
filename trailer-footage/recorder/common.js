const L = require('./lib');
async function setup(page) {
  await page.evaluate(() => { const s = ACM.Game.state; s.certifiedTier = 5; s.cash = 3000;
    ACM.TOOLS.forEach((t) => { if (!s.ownedTools.includes(t.id)) s.ownedTools.push(t.id); s.toolDurability[t.id] = t.maxDurability; });
    s.safety = s.safety || {}; ACM.SAFETY.forEach((t) => { s.safety[t.id] = { att: 1, best: 100, passed: true, lockUntil: 0, missed: [] }; });
    ACM.WORKSHOP_ADDITIONS.forEach((a) => { s.workshop[a.id] = true; if (s.workshopBuild) s.workshopBuild[a.id] = 0; });
    s.ach = s.ach || { got: {}, toText: [] }; s.ach.got = s.ach.got || {}; (ACM.Achievements.LIST || []).forEach((a) => { if (s.ach.got[a.id] == null) s.ach.got[a.id] = 1; }); s.ach.toText = [];
    if (ACM.Game.refreshWorld) ACM.Game.refreshWorld(); ACM.Game.updateHUD(); });
  await page.waitForTimeout(500);
  await L.clean(page);
}
async function dump(page, tag) {
  await L.shot(page, tag);
  const d = await page.evaluate(() => {
    const vis = (e) => e.offsetParent !== null;
    const ov = document.getElementById('modal-overlay');
    const open = ov && !ov.classList.contains('hidden');
    const body = open ? document.getElementById('modal-body') : null;
    return { open, title: open ? document.getElementById('modal-title').innerText : '', text: body ? body.innerText.slice(0, 700) : '',
      btns: body ? [...body.querySelectorAll('button,canvas,input')].filter(vis).map((b) => b.tagName + '|' + (b.id || '') + '|' + (b.className || '') + '|' + (b.innerText || '').trim().slice(0, 40) + '|' + Object.keys(b.dataset).join(',')) : [] };
  });
  console.log('=== ' + tag, JSON.stringify(d, null, 1));
}
module.exports = { setup, dump };
