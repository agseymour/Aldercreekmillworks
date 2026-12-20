window.ACM = window.ACM || {};

/**
 * ACM.Outcomes: scores students against curriculum outcomes from what they do in the game.
 * Loaded by teacher.html only.
 *
 *   OUTCOMES  the Nova Scotia Production Technology 11 and 12 outcomes (2015): unifying concepts A–F and the
 *             specific curriculum outcomes 1.1–7.5, worded as in the curriculum document.
 *   METRICS   evidence the game records: a count (trees planted), a rate (quiz accuracy in a topic), a share
 *             (safety tests at 100%), or a yes/no (the Cape Split trust saved). Each reads one student's save.
 *   DEFAULT_MAP  which evidence counts toward which outcome, and the target for each. Teachers change this on
 *             the dashboard (saved per class); outcomes with no evidence linked are "assessed in class".
 *
 * Scoring: each piece of evidence earns progress toward its target (0–100%, capped). Rates need a minimum
 * number of attempts before they count, so one lucky answer isn't 100%; "at most" goals count once the student has
 * started a commission, so doing nothing doesn't score. An outcome's progress is the average of
 * its evidence, and its level is:
 *   Meeting (100%) · Approaching (75–99%) · Developing (40–74%) · Beginning (1–39%) · No evidence yet (0)
 * Levels are prompts for professional judgement, not grades on their own.
 */
ACM.Outcomes = (function () {
  const OUTCOMES = [
    // Unifying concepts
    { code: "A", unit: "Unifying concepts", text: "an understanding of the function of production technology in historical contexts and modern society" },
    { code: "B", unit: "Unifying concepts", text: "the ability to analyze, critique, and evaluate the application and outputs of a variety of production technology methods" },
    { code: "C", unit: "Unifying concepts", text: "an understanding of the major resources used for production" },
    { code: "D", unit: "Unifying concepts", text: "an understanding of the impact of production technology on individuals, society, and the environment" },
    { code: "E", unit: "Unifying concepts", text: "consideration of others during independent and collaborative activities" },
    { code: "F", unit: "Unifying concepts", text: "an understanding of workplace health and safety requirements" },
    // Unit 1: Production and Humans
    { code: "1.1", unit: "Unit 1: Production and Humans", text: "describe the role and value of production and identify basic and advanced human needs" },
    { code: "1.2", unit: "Unit 1: Production and Humans", text: "compare and judge the advantages and disadvantages of hand and mass production techniques" },
    { code: "1.3", unit: "Unit 1: Production and Humans", text: "explain the highlights of the industrial revolution and their impact on production and society" },
    { code: "1.4", unit: "Unit 1: Production and Humans", text: "recount and interpret contemporary developments in the field of production" },
    { code: "1.5", unit: "Unit 1: Production and Humans", text: "describe and demonstrate the general principles of the organization of production" },
    { code: "1.6", unit: "Unit 1: Production and Humans", text: "define, demonstrate, and apply the basic technology system used in production" },
    { code: "1.7", unit: "Unit 1: Production and Humans", text: "specify and communicate the major impacts of production on society, economy, culture, and the environment" },
    { code: "1.8", unit: "Unit 1: Production and Humans", text: "identify the needs and preferences of users reflected in contemporary products" },
    { code: "1.9", unit: "Unit 1: Production and Humans", text: "recognize potential conflicts between the needs of individuals and of society" },
    // Unit 2: Resources for Production
    { code: "2.1", unit: "Unit 2: Resources for Production", text: "define the major categories of resources used for production" },
    { code: "2.2", unit: "Unit 2: Resources for Production", text: "explain the general structure of materials and describe major material properties" },
    { code: "2.3", unit: "Unit 2: Resources for Production", text: "specify and communicate the personnel involved in the production technology team" },
    { code: "2.4", unit: "Unit 2: Resources for Production", text: "list and explain the basic tools and machines used in production" },
    { code: "2.5", unit: "Unit 2: Resources for Production", text: "select productions tools, machines, and equipment appropriate to the task at hand and use them safely, accurately, and economically" },
    { code: "2.6", unit: "Unit 2: Resources for Production", text: "describe the general organization of business involved with production, including capital and financing, management, and research development" },
    { code: "2.7", unit: "Unit 2: Resources for Production", text: "explain how people are an important resource who need to be trained, organized, and motivated for roles in production" },
    { code: "2.8", unit: "Unit 2: Resources for Production", text: "demonstrate that in production the control of stock is important" },
    // Unit 3: Manufacturing
    { code: "3.1", unit: "Unit 3: Manufacturing", text: "explain how designs for the production of an item can be granted a patent" },
    { code: "3.2", unit: "Unit 3: Manufacturing", text: "demonstrate awareness of the competition that surrounds the development of inventions and the control of patents" },
    { code: "3.3", unit: "Unit 3: Manufacturing", text: "define the major types of manufacturing" },
    { code: "3.4", unit: "Unit 3: Manufacturing", text: "plan a total sequence for the production of a product" },
    { code: "3.5", unit: "Unit 3: Manufacturing", text: "demonstrate basic manufacturing processes during the production of a quality product" },
    { code: "3.6", unit: "Unit 3: Manufacturing", text: "explain and demonstrate various ways of packaging/promoting and selling a product" },
    { code: "3.7", unit: "Unit 3: Manufacturing", text: "define acceptable tolerances for manufacturing" },
    { code: "3.8", unit: "Unit 3: Manufacturing", text: "resolve conflicting demands to produce an optimum solution" },
    { code: "3.9", unit: "Unit 3: Manufacturing", text: "develop and implement plans for the packaging, promotion, and sale of at least one product" },
    { code: "3.10", unit: "Unit 3: Manufacturing", text: "explain that goods may be designed to be produced singly or in quantity and that this affects what each item costs" },
    { code: "3.11", unit: "Unit 3: Manufacturing", text: "devise methods of production that show a comprehensive understanding of tools, materials, equipment, and processes" },
    // Unit 4: Product Analysis
    { code: "4.1", unit: "Unit 4: Product Analysis", text: "analyze and evaluate products produced by different methods of manufacturing such as handcrafted, custom, mass, CIM, etc." },
    { code: "4.2", unit: "Unit 4: Product Analysis", text: "apply critical thinking skills for developing and evaluating ideas" },
    { code: "4.3", unit: "Unit 4: Product Analysis", text: "define the conceptual framework associated with the design problem-solving process" },
    { code: "4.4", unit: "Unit 4: Product Analysis", text: "demonstrate the application of the design problem-solving process during the production of numerous products" },
    { code: "4.5", unit: "Unit 4: Product Analysis", text: "control quality effectively during the production of a product" },
    { code: "4.6", unit: "Unit 4: Product Analysis", text: "perform regular tasks on a manufactured product" },
    { code: "4.7", unit: "Unit 4: Product Analysis", text: "be aware that the appearances of products and their relationship to their environment is important to the consumer" },
    { code: "4.8", unit: "Unit 4: Product Analysis", text: "use techniques, processes, and resources creatively to achieve a high-quality product that matches the specifications" },
    // Unit 5: Construction Production
    { code: "5.1", unit: "Unit 5: Construction Production", text: "identify the features relevant to small- and large-scale construction production projects" },
    { code: "5.2", unit: "Unit 5: Construction Production", text: "design, plan, and complete a custom production project" },
    { code: "5.3", unit: "Unit 5: Construction Production", text: "identify and use the materials, tools, machines, and techniques used in construction production" },
    { code: "5.4", unit: "Unit 5: Construction Production", text: "overcome obstacles when making by applying knowledge of materials components, tools, equipment, and processes to change working practice" },
    // Unit 6: Computers and Manufacturing
    { code: "6.1", unit: "Unit 6: Computers and Manufacturing", text: "describe and demonstrate the basic operation of a computer" },
    { code: "6.2", unit: "Unit 6: Computers and Manufacturing", text: "demonstrate and use a computer to support production manufacturing (management, research and development, promotion and sale, planning, and control of production)" },
    { code: "6.3", unit: "Unit 6: Computers and Manufacturing", text: "save, restore, and print products of computer applications listed above" },
    // Unit 7: Future Production and Careers
    { code: "7.1", unit: "Unit 7: Future Production and Careers", text: "identify and distinguish the advantages and disadvantages of new materials for use in production technology" },
    { code: "7.2", unit: "Unit 7: Future Production and Careers", text: "describe and discuss the impact of production on resources available, the environment, and human beings" },
    { code: "7.3", unit: "Unit 7: Future Production and Careers", text: "display and develop the personal qualities and attitudes beneficial to careers in the production and job applications" },
    { code: "7.4", unit: "Unit 7: Future Production and Careers", text: "identify the careers available in the area of production technology" },
    { code: "7.5", unit: "Unit 7: Future Production and Careers", text: "work as a member of a team in a production enterprise" }
  ];
  const SOURCE = "Nova Scotia Department of Education, Production Technology 11 and 12 Outcomes (2015)";

  /* ------------------------------------------------------------------ evidence the game records */
  const n0 = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
  const obj = (v) => (v && typeof v === "object" ? v : {});
  // trade-quiz topics (data-questions.js categories) grouped the way the curriculum talks about them
  const QUIZ_GROUPS = {
    safety: ["Shop Safety", "Table Saw Safety", "Mitre Saw Safety", "Router Safety"],
    materials: ["Wood Properties", "Wood Movement", "Materials & Sheet Goods", "Material Selection", "Material Inspection"],
    tools: ["Visual ID: Tools", "Tools & Layout", "Band Saw Operation", "Table Saw Operation", "Visual ID: Fasteners"],
    process: ["Milling Sequence", "Assembly & Gluing", "Finishing & Tear-Out", "Visual ID: Joinery", "Boatbuilding"],
    math: ["Trade Math: Board Feet", "Kerf Allowance", "Tape Measure Accuracy"]
  };
  const quizRate = (group) => (s, h) => {
    const cats = QUIZ_GROUPS[group];
    const q = h.ev.filter((e) => e.t === "quiz" && cats.includes(String(e.cat)));
    return { v: q.length ? q.filter((e) => e.ok).length / q.length : 0, n: q.length };
  };
  const gameRate = (cat) => (s, h) => { const g = h.game && h.game[cat]; return { v: g && g.n ? g.ok / g.n : 0, n: g ? g.n : 0 }; };

  /*  kind: "count" (v vs target), "rate" (0–1 vs target 0–1, needs minN attempts), "yes" (0/1),
      lower: true when less is better (target is the most allowed) */
  const METRICS = [
    // sustainability and resources
    { id: "planted", group: "Sustainability", label: "Trees planted", kind: "count", def: 15, get: (s) => ({ v: n0(obj(s.stats).planted) }) },
    { id: "replant", group: "Sustainability", label: "Trees planted per tree felled", kind: "count", def: 1, unit: "×", get: (s) => { const p = n0(obj(s.stats).planted), f = n0(obj(s.stats).felled); return { v: f ? p / f : p ? p : 0 }; } },
    { id: "watered", group: "Sustainability", label: "Saplings watered", kind: "count", def: 10, get: (s, h) => ({ v: h.c("water") }) },
    { id: "frient", group: "Sustainability", label: "Frient badge (more trees planted than harvested)", kind: "yes", get: (s) => ({ v: obj(obj(s.ach).got).frient != null ? 1 : 0 }) },
    { id: "ranger", group: "Sustainability", label: "Ranger's forest tasks done", kind: "count", def: 3, get: (s, h) => ({ v: h.c("ranger_task") }) },
    { id: "milled", group: "Resources & materials", label: "Logs milled into lumber", kind: "count", def: 5, get: (s, h) => ({ v: h.c("mill") }) },
    { id: "grain", group: "Resources & materials", label: "Grain orientation accuracy", kind: "rate", def: 0.8, get: gameRate("grain") },
    { id: "quiz_materials", group: "Resources & materials", label: "Materials quiz accuracy", kind: "rate", def: 0.8, get: quizRate("materials") },
    { id: "stack_checks", group: "Resources & materials", label: "Drying stack moisture checks", kind: "count", def: 3, get: (s, h) => ({ v: h.c("stack_check") }) },
    // safety
    { id: "safety_complete", group: "Safety", label: "Machine safety tests complete at 100%", kind: "rate", def: 1, minN: 1, get: (s, h) => ({ v: h.safetyN ? h.safety100 / h.safetyN : 0, n: h.safetyN, show: `${h.safety100}/${h.safetyN}` }) },
    { id: "orientation", group: "Safety", label: "Safety Orientation complete at 100%", kind: "yes", get: (s) => ({ v: n0(obj(obj(s.safety).orientation).best) >= 100 ? 1 : 0 }) },
    { id: "safety_acc", group: "Safety", label: "Safety question accuracy (tests and quizzes)", kind: "rate", def: 0.9, get: gameRate("safety") },
    { id: "quiz_safety", group: "Safety", label: "Shop-safety quiz accuracy", kind: "rate", def: 0.8, get: quizRate("safety") },
    { id: "no_permit", group: "Safety", label: "Tried a machine without its permit", kind: "count", def: 0, lower: true, get: (s, h) => ({ v: h.ev.filter((e) => e.t === "hazard" && e.type === "no_permit").length }) },
    { id: "sweeps", group: "Safety", label: "Shop floor swept (sawdust fire hazard)", kind: "count", def: 5, get: (s, h) => ({ v: h.c("sweep") }) },
    // tools, measurement and process
    { id: "tools_acc", group: "Tools & measurement", label: "Tool use accuracy (drill bits, fastening)", kind: "rate", def: 0.8, get: gameRate("tools") },
    { id: "quiz_tools", group: "Tools & measurement", label: "Tools and machines quiz accuracy", kind: "rate", def: 0.8, get: quizRate("tools") },
    { id: "measure_acc", group: "Tools & measurement", label: "Measuring accuracy", kind: "rate", def: 0.8, get: gameRate("measure") },
    { id: "square_acc", group: "Tools & measurement", label: "Squaring accuracy", kind: "rate", def: 0.8, get: gameRate("square") },
    { id: "quiz_math", group: "Tools & measurement", label: "Trade math quiz accuracy (board feet, kerf, tape)", kind: "rate", def: 0.8, get: quizRate("math") },
    { id: "sharpen", group: "Tools & measurement", label: "Blades sharpened (filed or honed)", kind: "count", def: 3, get: (s, h) => ({ v: h.c("sharpen") }) },
    { id: "quiz_process", group: "Planning & production", label: "Process quiz accuracy (milling, joinery, assembly, finishing)", kind: "rate", def: 0.8, get: quizRate("process") },
    // planning, design, production and quality
    { id: "draft_lessons", group: "Planning & production", label: "Drafting lessons completed (of 4)", kind: "count", def: 4, get: (s) => ({ v: Object.values(obj(obj(s.drafting).lessons)).filter((x) => x && x.done).length }) },
    { id: "designs", group: "Planning & production", label: "Own designs drafted", kind: "count", def: 3, get: (s, h) => ({ v: h.c("design") }) },
    { id: "plan_acc", group: "Planning & production", label: "Plan labelling accuracy", kind: "rate", def: 0.85, minN: 1, get: (s, h) => { const d = h.ev.filter((e) => e.t === "design"); return { v: d.length ? d.reduce((x, e) => x + (n0(e.total) ? n0(e.ok) / n0(e.total) : 0), 0) / d.length : 0, n: d.length }; } },
    { id: "delivered", group: "Planning & production", label: "Commissions delivered", kind: "count", def: 8, get: (s, h) => ({ v: h.c("deliver") }) },
    { id: "quality", group: "Planning & production", label: "Deliveries at Good or Excellent quality", kind: "rate", def: 0.8, get: (s, h) => { const d = h.ev.filter((e) => e.t === "deliver"); return { v: d.length ? d.filter((e) => e.quality === "Excellent" || e.quality === "Good").length / d.length : 0, n: d.length }; } },
    { id: "excellent", group: "Planning & production", label: "Excellent-quality deliveries", kind: "count", def: 3, get: (s, h) => ({ v: h.ev.filter((e) => e.t === "deliver" && e.quality === "Excellent").length }) },
    { id: "dropped", group: "Planning & production", label: "Builds abandoned after cutting started", kind: "count", def: 1, lower: true, get: (s, h) => ({ v: h.ev.filter((e) => e.t === "drop" && e.started).length }) },
    { id: "tier", group: "Planning & production", label: "Certification exams passed (tiers beyond the first)", kind: "count", def: 2, get: (s) => ({ v: Math.max(0, (n0(s.certifiedTier) || 1) - 1) }) },
    // construction
    { id: "permits_bldg", group: "Construction", label: "Building permits approved (public projects)", kind: "count", def: 2, get: (s, h) => ({ v: h.cok("permit") }) },
    { id: "repairs", group: "Construction", label: "Village repairs finished", kind: "count", def: 3, get: (s, h) => ({ v: h.repairs }) },
    { id: "home", group: "Construction", label: "Homestead stages built (of 5)", kind: "count", def: 5, get: (s) => ({ v: n0(s.homeStage) }) },
    { id: "cabin", group: "Construction", label: "Ranger's cabin renovations (of 10)", kind: "count", def: 10, get: (s) => ({ v: Object.keys(obj(obj(s.trail).reno)).length }) },
    { id: "trail_quiz", group: "Construction", label: "Cabin trade-math questions (3-4-5, rafters, guards)", kind: "rate", def: 0.8, get: (s, h) => { const q = h.ev.filter((e) => e.t === "trail_quiz"); return { v: q.length ? q.filter((e) => e.ok).length / q.length : 0, n: q.length }; } },
    // business
    { id: "sales", group: "Business", label: "Boards, logs and food sold", kind: "count", def: 10, get: (s, h) => ({ v: h.c("sell_board") + h.c("sell_log") + h.c("sell_food") }) },
    { id: "accepted", group: "Business", label: "Commissions taken on from customers", kind: "count", def: 8, get: (s, h) => ({ v: h.c("accept") }) },
    { id: "odd_jobs", group: "Business", label: "Odd jobs done for neighbours", kind: "count", def: 3, get: (s, h) => ({ v: h.c("odd_job") }) },
    // community and habits
    { id: "friends", group: "Community & habits", label: "Neighbours at 4+ hearts", kind: "count", def: 5, get: (s) => ({ v: Object.values(obj(s.rel)).filter((r) => r && Math.floor(n0(r.pts) / 100) >= 4).length }) },
    { id: "story_parts", group: "Community & habits", label: "Village story parts completed", kind: "count", def: 6, get: (s) => ({ v: Object.values(obj(s.arcs)).reduce((x, a) => x + n0(a && a.b), 0) }) },
    { id: "trust", group: "Community & habits", label: "Saved the Cape Split trail for the community (Village Meeting)", kind: "yes", get: (s) => ({ v: obj(s.flags).capeSplitTrust ? 1 : 0 }) },
    { id: "care", group: "Community & habits", label: "Class days with the daily chores done (last 10)", kind: "count", def: 8, get: (s, h) => ({ v: h.care }) },
    { id: "glueups", group: "Community & habits", label: "Overnight glue-ups unclamped on time", kind: "count", def: 2, get: (s, h) => ({ v: h.ev.filter((e) => e.t === "unclamp" && e.state === "ready").length }) },
    { id: "skills_gain", group: "Community & habits", label: "Skills check: exit score minus intake", kind: "count", def: 2, get: (s, h) => ({ v: h.gain, n: h.gain == null ? 0 : 1, none: h.gain == null }) }
  ];
  const METRIC = Object.fromEntries(METRICS.map((m) => [m.id, m]));

  /* ------------------------------------------------------------------ the starting links (teachers can change them) */
  const r = (m, t) => (t == null ? { m } : { m, t });
  const DEFAULT_MAP = {
    C: [r("milled"), r("quiz_materials"), r("grain")],
    D: [r("planted"), r("replant"), r("trust")],
    E: [r("friends"), r("story_parts"), r("odd_jobs")],
    F: [r("safety_complete"), r("safety_acc"), r("no_permit"), r("sweeps")],
    "1.7": [r("replant"), r("ranger")],
    "1.8": [r("accepted"), r("quality")],
    "1.9": [r("trust")],
    "2.2": [r("grain"), r("quiz_materials"), r("stack_checks")],
    "2.4": [r("quiz_tools"), r("tools_acc")],
    "2.5": [r("safety_complete"), r("tools_acc"), r("measure_acc"), r("sharpen")],
    "2.6": [r("delivered"), r("sales"), r("accepted")],
    "2.8": [r("stack_checks"), r("dropped")],
    "3.4": [r("draft_lessons"), r("quiz_process")],
    "3.5": [r("delivered"), r("quality")],
    "3.6": [r("sales"), r("delivered")],
    "3.7": [r("measure_acc"), r("square_acc"), r("quiz_math")],
    "3.11": [r("tier"), r("quiz_process")],
    "4.4": [r("designs"), r("delivered")],
    "4.5": [r("quality"), r("dropped")],
    "4.6": [r("care"), r("sweeps"), r("sharpen"), r("glueups")],
    "4.8": [r("excellent"), r("plan_acc")],
    "5.2": [r("designs"), r("home"), r("cabin")],
    "5.3": [r("permits_bldg"), r("repairs"), r("trail_quiz")],
    "6.2": [r("draft_lessons"), r("designs")],
    "7.2": [r("planted"), r("replant"), r("watered")],
    "7.3": [r("care"), r("dropped"), r("delivered")]
  };

  /* ------------------------------------------------------------------ scoring */
  const LEVELS = [
    { id: 4, name: "Meeting", min: 1, range: "100%" },
    { id: 3, name: "Approaching", min: 0.75, range: "75–99%" },
    { id: 2, name: "Developing", min: 0.4, range: "40–74%" },
    { id: 1, name: "Beginning", min: 0.0001, range: "1–39%" },
    { id: 0, name: "No evidence yet", min: 0, range: "" }
  ];
  const levelOf = (p) => LEVELS.find((l) => p >= l.min) || LEVELS[LEVELS.length - 1];
  const MIN_N = 5;   // attempts before a rate counts

  /** h: helpers the dashboard builds for one save (see teacher.html) */
  function measure(rule, s, h) {
    const m = METRIC[rule.m]; if (!m) return null;
    const t = rule.t != null && Number.isFinite(Number(rule.t)) ? Number(rule.t) : (m.def != null ? m.def : 1);
    let got; try { got = m.get(s, h) || { v: 0 }; } catch (e) { got = { v: 0 }; }
    const v = n0(got.v), minN = m.minN != null ? m.minN : MIN_N;
    let p, note = "";
    if (got.none) { p = 0; note = "not taken yet"; }
    else if (m.kind === "rate" && n0(got.n) < minN) { p = 0; note = `needs ${minN}+ attempts (${n0(got.n)} so far)`; }
    // "at most" goals (no machines without a permit, few abandoned builds) only mean something once there's work to judge
    else if (m.lower && !(h.c("accept") + h.c("build") + h.c("deliver"))) { p = 0; note = "no commissions started yet"; }
    else if (m.lower) p = v <= t ? 1 : Math.max(0, (t + 1) / (v + 1));
    else if (m.kind === "yes") p = v ? 1 : 0;
    else p = t > 0 ? Math.max(0, Math.min(1, v / t)) : (v > 0 ? 1 : 0);
    const shown = got.show != null ? got.show : m.kind === "rate" ? Math.round(v * 100) + "%" : m.kind === "yes" ? (v ? "yes" : "no") : (Math.round(v * 10) / 10) + (m.unit || "");
    const goal = m.kind === "rate" ? Math.round(t * 100) + "%" : m.kind === "yes" ? "yes" : (m.lower ? "≤ " : "") + t + (m.unit || "");
    return { m: m.id, label: m.label, v, n: got.n, p, shown, goal, note };
  }
  /** one student's level on every outcome in the map: { code: { p, level, ev: [...] } } */
  function score(map, s, h) {
    const out = {};
    OUTCOMES.forEach((o) => {
      const rules = (map[o.code] || []).filter((x) => METRIC[x.m]);
      if (!rules.length) { out[o.code] = null; return; }
      const ev = rules.map((x) => measure(x, s, h)).filter(Boolean);
      const p = ev.reduce((x, e) => x + e.p, 0) / ev.length;
      out[o.code] = { p, level: levelOf(p), ev };
    });
    return out;
  }
  /** a map loaded from a file or storage, kept to known outcomes and metrics with sane targets */
  function cleanMap(raw) {
    const out = {}, src = raw && typeof raw === "object" ? raw : {};
    OUTCOMES.forEach((o) => {
      const list = Array.isArray(src[o.code]) ? src[o.code] : [];
      const ok = list.filter((x) => x && METRIC[x.m]).slice(0, 8).map((x) => (x.t != null && Number.isFinite(Number(x.t)) && Number(x.t) >= 0 ? { m: x.m, t: Number(x.t) } : { m: x.m }));
      if (ok.length) out[o.code] = ok;
    });
    return out;
  }
  const copy = (m) => JSON.parse(JSON.stringify(m));

  return { OUTCOMES, SOURCE, METRICS, METRIC, DEFAULT_MAP, LEVELS, QUIZ_GROUPS, levelOf, measure, score, cleanMap, defaults: () => copy(DEFAULT_MAP) };
})();
