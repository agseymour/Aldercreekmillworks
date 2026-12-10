const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const OUT = '' + require('path').resolve(__dirname, '..') + '/05-for-educators/teacher-dashboard';
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
  await ctx.route(/supabase\.co/, (r) => r.abort());
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('PAGEERR', e.message));
  await p.goto('file://' + require('path').resolve(__dirname, '../..') + '/index.html'); await p.waitForTimeout(2500);
  await p.addScriptTag({ path: __dirname + '/sampleclass.js' });
  console.log('students', await p.evaluate(() => makeSampleClass('PRODTECH11A')));
  await p.goto('file://' + require('path').resolve(__dirname, '../..') + '/teacher.html'); await p.waitForTimeout(1500);
  // the page would sign in against the class cloud; serve the sample saves the way the cloud would
  await p.evaluate(() => {
    const CS = ACM.CloudSync;
    CS.teacherLogin = async () => ({ ok: true, mode: 'cloud' });
    CS.fetchClassSaves = async (code) => {
      const out = [];
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('acm_save_v1_')) { const s = JSON.parse(localStorage.getItem(k)); if (s.classCode === code) out.push(s); } }
      return { saves: out, mode: 'cloud' };
    };
    CS.classInfo = async () => ({ now: Date.now(), off: [] });
  });
  await p.fill('#code', 'PRODTECH11A'); await p.fill('#pin', 'teach');
  await p.click('#go'); await p.waitForTimeout(1500);
  const shot = async (n, el) => {
    const f = path.join(OUT, n + '.png');
    if (el) { const h = await p.$(el); if (!h) return console.log('missing', el); await h.screenshot({ path: f }); } else await p.screenshot({ path: f });
    console.log('shot', n);
  };
  await shot('T01_dashboard_overview');
  await p.screenshot({ path: path.join(OUT, 'T02_dashboard_full_page.png'), fullPage: true });
  console.log('rows', (await p.$$('#tbl tbody tr')).length);
  for (const [n, who] of [['T03_student_detail_strong', 'Maya K.'], ['T04_student_detail_needs_support', 'Owen B.']]) {
    await p.click(`#tbl tbody tr:has-text("${who}")`).catch((e) => console.log(e.message)); await p.waitForTimeout(700);
    await shot(n, '#detail');
  }
  await shot('T05_most_missed_questions_and_activity', '#items');
  await shot('T06_attention_flags', '#attention');
  await shot('T07_student_table', '#tbl');
  await b.close();
})();
