// Stills of the game's teaching features, for educators. Run with SDSF=2 for 3840x2160 output.
const L = require('./lib'); const C = require('./common');
const fs = require('fs'), path = require('path');
const OUT = '' + require('path').resolve(__dirname, '..') + '/05-for-educators/in-game';
fs.mkdirSync(OUT, { recursive: true });
const sleep = L.sleep;
let page;
const ev = (fn, arg) => page.evaluate(fn, arg);
const tp = (x, y) => ev(([x, y]) => { ACM.World.leaveAll && ACM.World.leaveAll(); ACM.World.debug.teleportTile(x, y); }, [x, y]);
const close = () => ev(() => { ACM.Game.closeModal(); ACM.Sheet && ACM.Sheet.close && ACM.Sheet.close(); const bl = document.getElementById('bulletin'); if (bl) bl.remove(); const cp = document.getElementById('calc-panel'); if (cp) cp.classList.remove('open'); const a = document.getElementById('assess-ov'); if (a) a.classList.remove('on'); });
const toasts = () => ev(() => document.querySelectorAll('.toast, #toast-container > *').forEach((e) => e.remove()));
// full screen, plus the open window on its own
async function snap(name, el) {
  if (process.env.ONLY && !name.startsWith(process.env.ONLY)) return;
  await page.screenshot({ path: path.join(OUT, name + '.png') });
  const sel = el === undefined ? '#modal-box' : el;
  if (sel) {
    const h = await page.$(sel);
    const vis = h && await h.evaluate((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.hidden'); });
    if (vis) { fs.mkdirSync(path.join(OUT, 'windows'), { recursive: true }); await h.screenshot({ path: path.join(OUT, 'windows', name + '.png') }); }
  }
  console.log('shot', name);
}
async function shot(name, fn, el) { if (process.env.ONLY && !name.startsWith(process.env.ONLY)) return; try { await fn(); await sleep(700); await snap(name, el); } catch (e) { console.log('FAIL', name, e.message); } try { await close(); await toasts(); } catch (e) {} await sleep(300); }

(async () => {
  const r = await L.launch(); page = r.page;
  // ---- the sign-in screen: class code, workshop name and PIN, no accounts
  await page.fill('#input-class-code', 'PRODTECH11A'); await page.fill('#input-shop-name', 'Ava M.');
  await sleep(500); await snap('G01_sign_in_no_accounts_needed', '#creator-modal .creator-box, #creator-modal > div');
  await L.login(page, 'Ava M.'); await C.setup(page);
  await ev(() => { const s = ACM.Game.state; s.safety = {}; s.timeMin = 9 * 60; ACM.Game.updateHUD(); });

  // ---- Seymour's skills check (pre/post assessment)
  await shot('G02_skills_check_intake_welcome', async () => { await ev(() => { const s = ACM.Game.state; s.assess = {}; ACM.Assessment.startPre(); }); }, '#assess-ov .assess-box');
  await shot('G03_skills_check_question_with_picture', async () => {
    await ev(() => { const s = ACM.Game.state; s.assess = {}; ACM.Assessment.startPre(); });
    await sleep(400); await page.click('#assess-ov [data-go]');
    await sleep(500); await page.click('#assess-ov .assess-body button').catch(() => {}); await sleep(600);
  }, '#assess-ov .assess-box');
  await ev(() => { const a = document.getElementById('assess-ov'); if (a) a.remove(); const s = ACM.Game.state; s.assess = { pre: { day: 1, qs: [], ans: {} } }; });

  // ---- safety permits
  await ev(() => { const s = ACM.Game.state; s.safety = {}; ['orientation', 'band', 'drillpress', 'jointer', 'handdrill', 'sander', 'jigsaw'].forEach((id) => { if (ACM.SAFETY.find((t) => t.id === id)) s.safety[id] = { att: 1, best: id === 'jointer' ? 90 : 100, passed: true, lockUntil: 0, missed: [] }; }); s.safety.tablesaw = { att: 2, best: 70, passed: false, lockUntil: 0, missed: [1, 4] }; });
  await shot('G04_safety_permit_board', () => ev(() => ACM.Safety.openBoard(ACM.Game)));
  const testId = await ev(() => (ACM.SAFETY.find((t) => t.id === 'mitre') || ACM.SAFETY[1]).id);
  await shot('G05_safety_test_question', async () => { await ev(() => ACM.Safety.openBoard(ACM.Game)); await sleep(400); await page.click(`#modal-body [data-sf="${testId}"]`); await sleep(600); });
  await shot('G06_safety_test_results', async () => {
    await ev(() => ACM.Safety.openBoard(ACM.Game)); await sleep(400); await page.click(`#modal-body [data-sf="${testId}"]`); await sleep(400);
    for (let i = 0; i < 20; i++) {
      const more = await ev((id) => {
        const t = ACM.SAFETY.find((x) => x.id === id), txt = document.getElementById('modal-body').innerText;
        const q = t.q.find((q) => txt.includes(q[0])); const btns = document.querySelectorAll('#modal-body [data-ans]');
        if (!btns.length) return false;
        const wrong = window.__n = (window.__n || 0) + 1; const ans = q ? (wrong === 3 ? !q[1] : q[1]) : true;
        const b = document.querySelector(`#modal-body [data-ans="${ans ? 1 : 0}"]`) || btns[0]; b.click(); return true;
      }, testId);
      if (!more) break; await sleep(350);
    }
    await sleep(600);
  });
  await shot('G07_safety_permit_review', () => ev((id) => ACM.Safety.review(ACM.Game, id, () => {}), 'band'));
  await shot('G08_machine_locked_without_permit', async () => {
    await tp(15, 12); await sleep(300);
    await ev(() => ACM.Safety.gate(ACM.Game, 'table_saw'));
  }, null);

  // ---- phone texts from neighbours, and the morning bulletin
  await ev(() => {
    const G = ACM.Guide, s = ACM.Game.state; const p = G.phone(); p.msgs = [];
    const send = (from, text, key) => G.sendText({ from, text }, key);
    send('seymour', 'Hi, Seymour at the hardware shop. I hear you\'re setting up a woodshop! Come by and say hello. I\'m open 7:30 to 5.', 'a');
    send('alverez', 'Dr. Alverez here. Before you run any machine for the songbird house, you need the safety permit for it. The Safety Board is in the schoolhouse.', 'b');
    send('routledge', 'For every tree you fell, plant one! I have saplings at the nursery if you\'re short.', 'c');
    send('seymour', 'Seymour here. A dusty shop is a fire waiting to happen. Grab the broom before you run any more machines.', 'd');
  });
  await sleep(500); await snap('G09_text_arrives_notification', null); await toasts();
  await shot('G10_phone_texts_from_neighbours', () => ev(() => ACM.Guide.openPhone()));
  await shot('G11_morning_bulletin', async () => { await ev(() => { ACM.Game.state.bulletinDay = -1; ACM.Guide.bulletin(); }); }, '#bulletin');

  // ---- sawdust build-up, the tag-out and the broom
  await tp(15, 12);
  await shot('G12_sawdust_clean_shop', () => ev(() => { ACM.Game.state.sawdustHazard = 0; ACM.Game.updateHUD(); }), null);
  await shot('G13_sawdust_building_up_45pct', () => ev(() => { ACM.Game.state.sawdustHazard = 45; ACM.Game.updateHUD(); }), null);
  await shot('G14_sawdust_heavy_80pct_machines_tagged_out', async () => {
    await ev(() => { ACM.Game.state.sawdustHazard = 82; ACM.Game.updateHUD(); });
    await sleep(400); await ev(() => ACM.Game.toast(ACM.Daily.tagOutMessage(), 'bad'));
  }, null);
  await shot('G15_sweeping_the_shop', async () => { await ev(() => { ACM.Game.state.sawdustHazard = 82; ACM.Daily.openBroom(); }); });
  await ev(() => { ACM.Game.state.sawdustHazard = 10; ACM.Game.updateHUD(); });

  // ---- daily chores across real class days
  await shot('G16_while_you_were_away', async () => { await ev(() => { ACM.Game.state.lumberStock.pine = 8; try { ACM.Daily.stackFromRack('pine', 4); } catch (e) {} ACM.Game.closeModal(); ACM.Daily._skipClassDay(); }); await sleep(800); });
  await shot('G17_drying_stack_moisture_check', () => ev(() => ACM.Daily.openStack()));

  // ---- planning and materials
  await ev(() => { const s = ACM.Game.state; ACM.LUMBER.forEach((l) => { if (!/^sapling_/.test(l.id)) s.lumberStock[l.id] = 6; }); });
  await tp(13, 13);
  await shot('G18_choosing_wood_for_the_job', async () => { await ev(() => ACM.Minigames.openLayoutBench(ACM.Game)); });
  await shot('G19_project_sheet', async () => { await ev(() => ACM.Minigames.openLayoutBench(ACM.Game)); await sleep(400); await page.click('#modal-body [data-sheet]'); await sleep(600); }, '#modal-box, .sheet-box, #sheet-ov');
  await shot('G20_blueprint_desk_trade_questions', () => ev(() => ACM.Minigames.openBlueprintDesk(ACM.Game)));
  await shot('G21_trade_quiz_question', async () => { await ev(() => ACM.Minigames.openBlueprintDesk(ACM.Game)); await sleep(400); await page.click('#btn-study-q'); await sleep(600); });
  await shot('G22_certification_exam', async () => { await ev(() => { ACM.Game.state.certifiedTier = 1; ACM.Game.state.stars = 2; ACM.Minigames.openBlueprintDesk(ACM.Game); }); await sleep(400); await page.click('#btn-take-exam'); await sleep(600); });
  await ev(() => { ACM.Game.state.certifiedTier = 5; });
  await shot('G23_learn_about_the_table_saw', () => ev(() => ACM.ShopFX.inspect('table_saw', ACM.Game, () => {})));
  await shot('G24_learn_about_the_jointer', () => ev(() => ACM.ShopFX.inspect('jointer', ACM.Game, () => {})));
  await shot('G25_tool_wall_edges_and_sharpening', () => ev(() => { const s = ACM.Game.state; Object.keys(s.toolDurability).forEach((k, i) => { s.toolDurability[k] = i % 3 ? 30 : 90; }); document.getElementById('modal-box') && 0; }).then(() => ev(() => { const id = 'tool_wall'; ACM.World.leaveAll(); })).then(() => tp(17, 8)).then(() => page.click('#btn-interact')));
  await shot('G26_building_permit_town_hall', () => ev(() => ACM.Stories.openPermitDesk()));
  await shot('G27_fraction_calculator', async () => { await ev(() => ACM.Minigames.openLayoutBench(ACM.Game)); await sleep(500); await page.click('#calc-toggle'); await sleep(300); for (const k of ['1','1','␣','3','/','4','+','2','␣','5','/','8','=']) { await page.click(`#calc-panel [data-k="${k}"]`); await sleep(60); } }, null);

  // ---- progress, badges and the exit check
  await shot('G28_badges', async () => { await ev(() => { const s = ACM.Game.state; s.ach.got = {}; ACM.Achievements.LIST.forEach((b, i) => { if (i % 3 !== 2) s.ach.got[b.id] = 2 + i; }); }); await ev(() => ACM.Game._t.openInventoryModal('badges')); });
  await shot('G29_progress', async () => { await ev(() => ACM.Game._t.openInventoryModal('progress')); });
  await shot('G30_settings_lite_graphics_for_chromebooks', async () => { await ev(() => ACM.Game._t.openInventoryModal('pause')); await sleep(400); await page.click('#ps-settings').catch((e) => console.log('settings', e.message)); });
  await shot('G31_skills_check_exit_results', async () => {
    await ev(() => {
      const s = ACM.Game.state, A = ACM.Assessment;
      const ids = []; A.CATS.forEach((c) => A.QUESTIONS.filter((q) => q.cat === c.id).slice(0, 2).forEach((q) => ids.push(q.id)));
      const ans = {}; ids.forEach((id, i) => { ans[id] = { p: i % 3 ? 1 : 0, ok: i % 3 === 0 }; });
      s.assess = { pre: { day: 1, at: new Date().toISOString(), qs: ids, ans, score: 0 } }; s.assess.pre.score = A.scoreOf(s.assess.pre);
      s.story = Object.assign(s.story || {}, { stage: 5, restored: true, met: true }); s.story.built = { 5: s.dayCount - 1 };
      for (let i = 0; i < 30; i++) ACM.Game.logEvent(['quiz', 'measure', 'orient', 'drillbit', 'fasten'][i % 5], i % 5 === 0 ? { q: ACM.QUESTIONS[i].id, cat: ACM.QUESTIONS[i].category, ok: i % 4 !== 0 } : { kind: 'tape', ok: true, wrong: 0, bent: 0 });
      A.startPost();
    });
    // answer every question (mostly right) to reach the results
    for (let i = 0; i < 40; i++) {
      await sleep(350);
      const done = await ev(() => {
        const ov = document.getElementById('assess-ov'); if (!ov) return true; if (/How far you/.test(ov.innerText)) return true;
        const opts = [...ov.querySelectorAll('.assess-opt')];
        const go = ov.querySelector('[data-go]');
        if (opts.length && go && go.disabled) { const qid = (window.__qi = (window.__qi || 0) + 1); const real = opts.filter((o) => o.dataset.k !== '-1'); const right = real.find((o) => o.dataset.k === '0') || real[0]; (qid % 5 === 0 ? real.find((o) => o !== right) : right).click(); return false; }
        if (go && !go.disabled && !/To the workshop/i.test(go.textContent)) { go.click(); return false; }
        return true;
      });
      if (process.env.ONLY) console.log("loop", i, done, await ev(() => { const o = document.getElementById("assess-ov"); return o ? o.innerText.slice(0, 60).replace(/\n/g, " ") : "none"; }));
      if (done) break;
    }
    await sleep(800);
  }, '#assess-ov .assess-box');
  await r.browser.close();
})();
