window.ACM = window.ACM || {};

/** The River Dock: where the row boat is launched. With Captain Doucet as a close friend, rowing downriver
 *  leads to the Cape Split voyage (ACM.CapeSplit); you wake next morning in the workshop, not sure it was real. */
ACM.Dock = (function () {
  const VOYAGE_NPC = "doucet", VOYAGE_HEARTS = 6;
  const heartsWith = (S, id) => (ACM.NPC_HELPERS ? ACM.NPC_HELPERS.heartsFor((S.rel && S.rel[id] || {}).pts || 0) : 0);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function open(game) {
    const S = game.state;
    if (S.season === "Winter") {                    // the river ices over: no launching, building or rowing until spring
      game.openModal("River Dock", `<p>The river has frozen over. Snow lies on the ice right up to the pier, and the boats are pulled up on the bank for the winter.</p>
        <p class="item-meta">${S.boat ? "Your row boat waits, upturned under a tarp. Come back in the spring." : "Nobody builds or launches a boat this time of year. Captain Doucet says to wait for the spring thaw."}</p>
        <div class="dialog-actions"><button class="btn-wood btn-sm" data-act="close">OK</button></div>`);
      return;
    }
    const pend = game.productsFor ? game.productsFor("dock") : [];
    if (pend.length) {
      game.openModal("River Dock", `<p>Your new row boat is ready to go in the water.</p>
        <div class="dialog-actions">${game.handOverButtons("dock")}<button class="btn-wood btn-sm" data-act="close">Not yet</button></div>`);
      return;
    }
    if (!S.boat) {
      const tierOK = ACM.tierFor(S.stars);
      game.openModal("River Dock", `<p>A little pier juts out into the river. The water is dark and quiet, and it flows away to the south, out of the village.</p>
        <p class="item-meta">${tierOK >= 3 ? "Captain Doucet is looking for someone to build a row boat. Go and talk to him." : "Someday, with the skills of a Tier 3 woodworker, you might build something to float here."}</p>
        <div class="dialog-actions"><button class="btn-wood btn-sm" data-act="close">OK</button></div>`);
      return;
    }
    const salty = S.voyage && S.dayCount - S.voyage.day <= 1;
    game.openModal("River Dock", `<p>Your cedar row boat bobs against the pier. The current tugs gently downstream.</p>
      ${salty ? `<p class="item-meta">There's a white crust of salt drying on the oars, and a strand of kelp caught in an oarlock. River water doesn't leave salt.</p>` : ""}
      <div class="dialog-actions"><button class="btn-brass" id="dk-row" data-space>Row downriver</button><button class="btn-wood btn-sm" data-act="close">Stay in the village</button></div>`);
    document.getElementById("dk-row").onclick = () => row(game);
  }

  function launched(game) {
    game.openModal("Launched!", `<p><strong>Your row boat is in the water!</strong></p>
      <p class="item-meta">Captain Doucet runs his hand along the gunwale and grins. "She'll float. Where she goes is up to you. They say the river leads somewhere the maps don't show."</p>
      <p class="item-meta">Visit the River Dock whenever you like to row downriver.</p>
      <div class="dialog-actions"><button class="btn-brass" data-act="close" data-space>Wonderful</button></div>`);
  }

  function row(game) {
    const S = game.state;
    if (ACM.CapeSplit && heartsWith(S, VOYAGE_NPC) >= VOYAGE_HEARTS) { voyage(game); return; }
    S.secret = S.secret || { visits: 0 };
    S.secret.visits++;
    game.logEvent("secret_stub", { n: S.secret.visits });
    game.spendTime(30, 0);
    game.openModal("Beyond the Bend", `<div class="speech">You push off and the village slides away. Reeds close in on both banks. Past the last bend the river widens and the current grows strong, pulling toward the sea. Mist hangs low over the water. You turn back before it carries you off.</div>
      <p class="item-meta" style="margin-top:8px;">Captain Doucet knows these waters better than anyone. Become close friends with him (${VOYAGE_HEARTS}♥) and he might tell you how to ride the tide.</p>
      <div class="dialog-actions"><button class="btn-brass" data-act="close" data-space>Row back to the dock</button></div>`);
  }

  /* the voyage: the cutscene, then waking in the workshop the next morning */
  function voyage(game) {
    const S = game.state;
    game.closeModal();
    if (ACM.World && ACM.World.clearKeys) ACM.World.clearKeys();
    game.logEvent("voyage", { n: ((S.voyage && S.voyage.n) || 0) + 1 });
    ACM.CapeSplit.play({ appearance: S.appearance, onEnd: (overlay) => wake(game, overlay) });
  }

  function wake(game, overlay) {
    const S = game.state;
    if (ACM.World.leaveAll) ACM.World.leaveAll(); else if (ACM.World.inBuilding && ACM.World.inBuilding()) ACM.World.exitBuilding();
    const sp = ACM.Map.spawn || { tx: 16, ty: 15 };
    if (ACM.World.debug && ACM.World.debug.teleportTile) ACM.World.debug.teleportTile(sp.tx != null ? sp.tx : Math.floor(sp.x / 32), sp.ty != null ? sp.ty : Math.floor(sp.y / 32));
    S.voyage = { n: ((S.voyage && S.voyage.n) || 0) + 1, day: S.dayCount };   // before the night passes, so the badge text comes next morning
    if (game._t && game._t.sleepNow) game._t.sleepNow(false, { free: true });
    S.saltwater = S.dayCount;                       // today the player's clothes are damp and salty
    if (game.updateHUD) game.updateHUD();
    // fade up from black, then the morning-after thought
    overlay.style.transition = "opacity 2.2s ease";
    setTimeout(() => { overlay.style.opacity = "0"; }, 400);
    setTimeout(() => {
      overlay.remove();
      game.openModal("Morning in the Workshop", `<div class="speech">You wake up in the workshop, sawdust in the morning light. The tide, the stacks at Cape Split, the sun going down into the sea... It must have been a dream.</div>
        <p style="margin-top:8px;">But your shirt is still damp. And it smells of salt water.</p>
        <div class="dialog-actions"><button class="btn-brass" data-act="close" data-space>Strange...</button></div>`);
    }, 2700);
  }

  return { open, launched, voyage };
})();
