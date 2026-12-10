// Browser-side: builds a sample class of fictional student saves in localStorage (never uploaded),
// so the teacher dashboard has something realistic to show. Needs the game's data scripts (ACM.*).
window.makeSampleClass = function (CODE) {
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const AS = ACM.Assessment;
  const now = Date.now();
  // the last n weekdays as YYYY-MM-DD, newest first
  const dkey = (ms) => { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const weekdays = (n) => { const out = []; const d = new Date(); d.setHours(12); while (out.length < n) { if (d.getDay() % 6) out.push(dkey(d.getTime())); d.setDate(d.getDate() - 1); } return out; };
  const STUDENTS = [
    // name, skill 0..1, effort 0..1, quirks
    ['Ava M.', 0.92, 0.95, {}], ['Liam R.', 0.55, 0.7, { noPermit: 4 }], ['Noah T.', 0.78, 0.85, {}],
    ['Emma L.', 0.86, 0.6, {}], ['Owen B.', 0.38, 0.5, { stuck: 'table_saw' }], ['Chloe P.', 0.7, 0.9, {}],
    ['Jacob D.', 0.62, 0.35, { away: 6 }], ['Maya K.', 0.95, 1, { exit: true }], ['Ethan S.', 0.48, 0.65, { pending: 2 }],
    ['Sophie G.', 0.81, 0.8, { exit: true }], ['Lucas W.', 0.66, 0.75, { drops: 3 }], ['Isla F.', 0.74, 0.55, {}],
    ['Caleb H.', 0.58, 0.8, {}], ['Grace O.', 0.88, 0.7, {}]
  ];
  const projects = ACM.PROJECTS.filter((p) => !p.heritage && !p.design && !p.cabin).sort((a, b) => a.tier - b.tier);
  const QS = ACM.QUESTIONS;
  const QUAL = ['Excellent', 'Good', 'Fair', 'Rough'];
  const days = weekdays(14);
  STUDENTS.forEach(([name, skill, effort, quirk], si) => {
    const dayCount = Math.round(6 + effort * 20);
    const ev = []; let m = 420;
    const push = (d, t, o) => { m = (m + 13 + Math.floor(rnd() * 40)) % 1320; ev.push(Object.assign({ t, d, m }, o)); };
    const right = (bias = 0) => rnd() < Math.min(0.98, skill + bias);
    // deliveries: mistakes fall as skill builds
    const nDel = Math.max(0, Math.round(effort * 9 * (0.6 + skill * 0.5)) - (quirk.away ? 2 : 0));
    const done = [];
    for (let k = 0; k < nDel; k++) {
      const p = projects[Math.min(projects.length - 1, Math.floor(k * (0.6 + skill)))];
      const d = 1 + Math.floor((k + 1) * (dayCount - 1) / (nDel + 1));
      const mistakes = Math.max(0, Math.round((1 - skill) * 4 * (1 - k / (nDel + 2)) + (rnd() - 0.5) * 1.5 + (quirk.noPermit && k > nDel / 2 ? 1.5 : 0)));
      const quality = QUAL[Math.min(3, mistakes)];
      push(d, 'accept', { pid: p.id });
      push(d, 'orient', { tool: 'jointer', wrong: right(0.1) ? 0 : 1 });
      push(d, 'drillbit', { wrong: right() ? 0 : 1, bit: 9 });
      push(d, 'fasten', { kinds: 'nail', bent: right(0.15) ? 0 : 1, loose: 0, stripped: 0 });
      push(d, 'build', { pid: p.id, mistakes, quality, lumber: (p.lumberReq && p.lumberReq.allowedIds[0]) || 'pine' });
      if (!(quirk.pending && k >= nDel - quirk.pending)) { push(d, 'deliver', { pid: p.id, pay: Math.round(p.basePay * (1 - mistakes * 0.1)), stars: 0.1, mistakes, quality, lumber: 'pine', fit: 'good' }); done.push(p.id); }
    }
    // trade quizzes at the blueprint desk
    const nQuiz = Math.round(8 + effort * 26);
    for (let k = 0; k < nQuiz; k++) { const q = pick(QS.filter((x) => x.tier <= 1 + Math.floor(skill * 3))); push(1 + Math.floor(rnd() * dayCount), 'quiz', { q: q.id, cat: q.category, tier: q.tier, ok: right(q.tier === 1 ? 0.08 : -0.12) }); }
    // safety permit tests
    const safety = {};
    ACM.SAFETY.forEach((t, ti) => {
      if (ti > 2 + Math.floor(effort * ACM.SAFETY.length)) return;
      const r = { att: 0, best: 0, passed: false, lockUntil: 0, missed: [] };
      const tries = quirk.stuck === t.id ? 5 : 1 + (right(0.05) ? 0 : 1) + (right() ? 0 : 1);
      for (let a = 0; a < tries; a++) {
        const total = t.q.length; const missed = [];
        t.q.forEach((q, i) => { if (!right(0.05 + a * 0.12) || (quirk.stuck === t.id && i % 3 === 0)) missed.push(i); });
        const score = total - missed.length, pctv = Math.round(score / total * 100), pass = pctv >= 80 && quirk.stuck !== t.id;
        r.att++; r.best = Math.max(r.best, pctv); r.passed = r.passed || pass; r.missed = missed;
        push(1 + Math.floor(rnd() * Math.max(1, dayCount / 2)), 'safety', { id: t.id, score, total, pct: pctv, ok: pass, att: r.att, missed });
        if (pass) break;
      }
      safety[t.id] = r;
    });
    for (let k = 0; k < (quirk.noPermit || 0); k++) push(2 + k, 'hazard', { type: 'no_permit', tool: 'table_saw' });
    // measuring challenges around the village
    const measured = {};
    ACM.MEASURE.slice(0, Math.round(4 + effort * 18)).forEach((mm) => { const ok = right(0.05); push(1 + Math.floor(rnd() * dayCount), 'measure', { id: mm.id, kind: mm.kind, ok, first: true }); measured[mm.id] = { ok: ok ? 1 : 0, n: 1, day: 1 }; });
    // drafting
    const lessons = {}; ['scale', 'shelf', 'read', 'add'].slice(0, Math.round(effort * 4)).forEach((id) => { lessons[id] = { done: true, att: 1 + (right() ? 0 : 1) }; push(3, 'draft', { lesson: id, ok: true, att: lessons[id].att }); });
    if (effort > 0.75) push(dayCount - 1, 'design', { cat: 'shelf', parts: 4, ok: Math.round(4 * skill), total: 4, pay: 60 });
    // exams, daily chores
    for (let k = 0; k < Math.floor(skill * 3); k++) push(4 + k * 3, 'exam', { tier: 2 + k, score: 2 + (right() ? 1 : 0), pass: true });
    for (let k = 0; k < Math.round(effort * 8); k++) push(1 + k * 2, 'sweep', { was: 30 + Math.floor(rnd() * 40) });
    for (let k = 0; k < Math.round(effort * 6); k++) push(1 + k * 2, 'water', {});
    for (let k = 0; k < Math.round(effort * 4); k++) push(2 + k * 2, 'stack_check', { lid: 'pine', mc: 18 - k * 3, checks: k + 1 });
    for (let k = 0; k < Math.round(effort * 3); k++) push(3 + k * 3, 'unclamp', { state: right(0.2) ? 'ready' : 'dented' });
    for (let k = 0; k < (quirk.drops || 0); k++) push(3 + k, 'drop', { pid: projects[2].id, started: true, mistakes: 3, cuts: 2, refunded: false });
    ev.sort((a, b) => a.d - b.d || a.m - b.m);
    // skills check: intake for everyone, exit for students who restored Nell's house
    const ids = []; AS.CATS.forEach((c) => AS.QUESTIONS.filter((q) => q.cat === c.id).slice(si % 2, si % 2 + 2).forEach((q) => ids.push(q.id)));
    const ansFor = (bias) => { const a = {}; ids.forEach((id) => { const ok = rnd() < Math.max(0.1, Math.min(0.97, skill + bias)); a[id] = { p: ok ? 0 : 1 + Math.floor(rnd() * 3), ok }; }); return a; };
    const pre = { day: 1, at: new Date(now - 30 * 864e5).toISOString(), qs: ids, ans: ansFor(-0.35), score: 0 };
    const assess = { pre };
    if (quirk.exit) assess.post = { day: dayCount, at: new Date(now - 864e5).toISOString(), qs: ids, ans: ansFor(0.05), score: 0 };
    // daily visits over the last class days
    const visits = days.filter((k, i) => quirk.away ? i >= quirk.away && rnd() < 0.5 : rnd() < 0.35 + effort * 0.65);
    const achGot = {}; const HARD = { five_star: 2, hoarder: 2, lover: 2, homebody: 2, family: 0.93, couch: 2, sailor: 0.93, squirrel: 2 }; ACM.Achievements.LIST.forEach((b, i) => { if (HARD[b.id] && skill < HARD[b.id]) return; if (rnd() < effort * 0.7) achGot[b.id] = Math.max(2, Math.min(dayCount, Math.round(dayCount * (HARD[b.id] ? 0.95 : 0.25 + rnd() * 0.6)))); });
    const tier = ACM.tierFor(1 + skill * effort * 2.6);
    const st = {
      classCode: CODE, shopName: name, dayCount, season: 'Spring', stars: Math.min(5, 1 + skill * effort * 2.6), cash: Math.round(80 + effort * skill * 900),
      certifiedTier: tier, completedProjectIds: done, products: quirk.pending ? Array.from({ length: quirk.pending }, (_, i) => ({ id: 'p' + i, pid: projects[i].id })) : [],
      workshop: { west: effort > 0.6, east: effort > 0.85 }, story: { stage: quirk.exit ? 5 : Math.floor(effort * skill * 4), restored: !!quirk.exit },
      safety, measured, drafting: { lessons, designs: [] }, events: ev, assess,
      ach: { got: achGot, toText: [], squirrels: Math.floor(rnd() * 3) }, stats: { felled: Math.floor(effort * 14), planted: Math.floor(effort * 18), refused: 0 },
      sawdustHazard: Math.floor(rnd() * 60),
      daily: { visits, lastVisit: visits.length ? new Date(visits[0] + 'T14:00').getTime() : now - 9 * 864e5, stack: { lid: 'pine', n: 6, mc: 12, checks: Math.min(3, Math.round(effort * 3)), culled: 0 }, clamps: [], kiln: { pine: Math.round(effort * 6) } },
      savedAt: visits.length ? new Date(visits[0] + 'T14:' + String(10 + si * 3).padStart(2, '0')).getTime() : now - 9 * 864e5
    };
    st.savedAt = quirk.away ? now - (quirk.away + 1) * 864e5 - 2 * 3600e3 : now - (si * 41 + 6) * 60e3 - (si % 4 === 3 ? 864e5 : 0);
    st._updated = new Date(st.savedAt).toISOString();
    localStorage.setItem(('acm_save_v1_' + CODE + '_' + name).toLowerCase(), JSON.stringify(st));
  });
  return STUDENTS.length;
};
