window.ACM = window.ACM || {};

/**
 * ACM.Sheet: the project sheet for a commission. It covers what the piece is for, which woods suit it (best,
 * suitable, and what to avoid and why), the cut list with each part's length and material, and the tools needed.
 * It opens as a panel at the side of the screen and stays open over the Layout Bench and Assembly Table
 * windows, so students can check it while they work. Any element with data-sheet="<projectId>" toggles it.
 */
ACM.Sheet = (function () {
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const G = () => ACM.Game, S = () => ACM.Game && ACM.Game.state;
  const proj = (id) => (ACM.PROJECTS || []).find((p) => p.id === id) || (ACM.HERITAGE || []).find((p) => p.id === id) || (ACM.Game && ACM.Game.getActiveProject && ACM.Game.getActiveProject() && ACM.Game.getActiveProject().id === id ? ACM.Game.getActiveProject() : null);
  const woods = () => (ACM.LUMBER || []).filter((l) => l.id.indexOf("sapling") !== 0);
  const toolName = (id) => ((ACM.TOOLS || []).find((t) => t.id === id) || { name: id }).name;

  function html(job) {
    const s = S(), use = ACM.PROJECT_USE ? ACM.PROJECT_USE[job.id] || "general" : "general";
    const fits = woods().map((l) => ({ l, f: ACM.woodFit ? ACM.woodFit(job, l.id) : { level: "ok" } }));
    const best = fits.filter((x) => x.f.level === "best"), good = fits.filter((x) => x.f.level === "good"), poor = fits.filter((x) => x.f.level === "poor");
    const have = (id) => (s.lumberStock || {})[id] || 0;
    const row = (x) => `<li><strong>${esc(x.l.name)}</strong> <span class="ps-have">${have(x.l.id) ? `(${have(x.l.id)} in your rack)` : ""}</span></li>`;
    // group the woods to avoid by reason, so the list stays short
    const byReason = {};
    poor.forEach((x) => { const k = x.f.reason.replace(x.l.name, "This wood"); (byReason[k] = byReason[k] || []).push(x.l.name.replace(/\s*\(.*?\)\s*/g, "").replace(/^Rough-Sawn |^3\/4" /, "")); });
    const prog = s.jobProgress || {}, assigned = s.activeProjectId === job.id && prog.lumberAssigned ? (ACM.LUMBER || []).find((l) => l.id === prog.lumberAssigned) : null;
    const af = assigned && ACM.woodFit ? ACM.woodFit(job, assigned.id) : null;
    const matName = assigned ? assigned.name : best.length ? best[0].l.name + " (best)" : good.length ? good[0].l.name : "Your choice";
    const done = s.activeProjectId === job.id ? prog.cutIndex || 0 : 0;
    const cuts = (job.cuts || []).map((c, i) => `<tr class="${i < done ? "ps-done" : ""}"><td>${i + 1}</td><td>${esc(c.part)}</td><td class="ps-len">${esc(c.display)}</td><td>${esc(matName)}</td></tr>`).join("");
    const tools = (job.workflow || []).map((t) => `<li class="${(s.ownedTools || []).includes(t) ? "ps-own" : "ps-miss"}">${(s.ownedTools || []).includes(t) ? "✓" : "✗"} ${esc(toolName(t))}</li>`).join("");
    return `<div class="ps-head"><div><div class="ps-title">📋 ${esc(job.title)}</div><div class="ps-sub">${esc(job.client || "")} · Tier ${job.tier}${ACM.USE_LABEL ? " · " + esc(ACM.USE_LABEL[use]) : ""}</div></div><button class="ps-x" data-sheet-close aria-label="Close">✕</button></div>
      <div class="ps-body">
        <h4>Material: ${job.lumberReq.units} units of one kind of board</h4>
        ${assigned ? `<p class="ps-using ps-${af.level}">Using <strong>${esc(assigned.name)}</strong>: ${esc(af.label)}${af.level === "poor" ? ". " + esc(af.reason) : ""}</p>` : ""}
        ${best.length ? `<p class="ps-best">★ Best: ${best.map((x) => `<strong>${esc(x.l.name)}</strong>`).join(", ")}. ${esc(best[0].f.reason)}</p>` : ""}
        ${good.length ? `<p>✓ Also suitable:</p><ul>${good.map(row).join("")}</ul>` : ""}
        ${Object.keys(byReason).length ? `<p class="ps-avoid">⚠ Avoid:</p><ul class="ps-avoid-list">${Object.entries(byReason).map(([r, names]) => `<li><strong>${esc(names.join(", "))}</strong>: ${esc(r)}</li>`).join("")}</ul>` : ""}
        <p class="ps-note">Other woods will do the job fine, but only the best choice earns the bonus.</p>
        <h4>Cut list</h4>
        <table class="ps-cuts"><thead><tr><th>#</th><th>Part</th><th>Length</th><th>Material</th></tr></thead><tbody>${cuts || '<tr><td colspan="4">No cuts listed.</td></tr>'}</tbody></table>
        <h4>Tools, in order</h4><ul class="ps-tools">${tools}</ul>
      </div>`;
  }

  let openId = null, openAt = null;
  const playerPos = () => { const p = ACM.World && ACM.World.debug && ACM.World.debug.player; return p ? { x: p.x, y: p.y, inside: (ACM.World.inBuilding && ACM.World.inBuilding()) || "" } : null; };
  // the sheet belongs to the bench (or board) it was opened at: walking away closes it
  setInterval(() => {
    if (!openId || !openAt) return;
    const ov = document.getElementById("modal-overlay");
    if (ov && !ov.classList.contains("hidden")) return;                  // still in a bench window: keep it open
    const p = playerPos(); if (!p) return;
    if (Math.hypot(p.x - openAt.x, p.y - openAt.y) > 80 || p.inside !== openAt.inside) close();
  }, 300);
  function open(id) {
    const job = proj(id); if (!job) return;
    let el = document.getElementById("sheet-panel");
    if (!el) { el = document.createElement("aside"); el.id = "sheet-panel"; document.body.appendChild(el); }
    el.innerHTML = html(job); el.classList.add("open"); openId = id; openAt = playerPos(); document.body.classList.add("sheet-open");
    if (ACM.Audio) ACM.Audio.sfx("click");
  }
  function close() { const el = document.getElementById("sheet-panel"); if (el) el.classList.remove("open"); openId = null; openAt = null; document.body.classList.remove("sheet-open"); }
  function toggle(id) { if (openId === id && document.getElementById("sheet-panel").classList.contains("open")) close(); else open(id); }
  /** refresh the open sheet (cut progress, the wood chosen) */
  function refresh() { if (openId) { const job = proj(openId), el = document.getElementById("sheet-panel"); if (job && el) el.innerHTML = html(job); } }
  const button = (id, label) => `<button type="button" class="btn-wood btn-sm" data-sheet="${esc(id)}">📋 ${label || "Project sheet"}</button>`;

  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-sheet], [data-sheet-close]");
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    if (b.hasAttribute("data-sheet-close")) close(); else toggle(b.dataset.sheet);
  }, true);

  return { html, open, close, toggle, refresh, button, isOpen: () => !!openId };
})();
