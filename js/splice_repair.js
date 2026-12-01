// ── Splice repair (the "Fix manually" button) ──────────────────────────
// A storm- or fire-opened cable can be repaired two ways from its info
// panel: "Repair Cable" pays the full price and fixes it at once; "Fix
// manually" opens the splice mini-game (js/splice_game.html, in an iframe
// over the game) and a good splice cuts the price:
//   perfect −50 %, clean −35 %, rough −20 %.
// If the splice arcs over (the clock runs out) the cable stays down and
// nothing is charged; the player can try again or pay for the crew.
//
// The game is paused while the splice is open and goes back to the speed it
// had when it closes. The difficulty follows how much the storm broke: the
// more open cables on the map, the more strands (and a live one, and
// striped tracers) in the splice.
const SpliceRepair = (() => {
  let root = null, frame = null, job = null;

  function _openCables() {
    let n = 0;
    for (const e of EntityRegistry.all()) if (e.type === T.WIRE && (e._weatherFailed || e._lightningDamaged)) n++;
    return n;
  }
  function _level() {
    const n = _openCables();
    return n >= 15 ? 'severe' : n >= 7 ? 'heavy' : n >= 3 ? 'storm' : 'light';
  }

  function isOpen() { return !!root; }

  // e: the open cable; cost: what "Repair Cable" charges for it;
  // onRepaired(): refresh the panel after a splice lands.
  function open(e, cost, onRepaired) {
    if (root) return;
    job = { e, cost, onRepaired, speed: (typeof DevMode !== 'undefined' ? DevMode.timeScale : 1) || 1, done: false };
    if (typeof DevMode !== 'undefined') DevMode.setTimeScale(0);

    root = document.createElement('div');
    root.id = 'gw-splice';
    root.style.cssText = 'position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;'
                       + 'background:rgba(2,5,9,.72);backdrop-filter:blur(2px);';
    const box = document.createElement('div');
    box.style.cssText = 'position:relative;width:min(920px,94vw);border:1px solid #2c3a50;border-radius:12px;'
                      + 'box-shadow:0 24px 80px rgba(0,0,0,.7);background:#070a0f;';
    // Close sits just outside the frame's top-right corner, clear of its HUD.
    const x = document.createElement('button');
    x.textContent = '✕'; x.title = 'Close (Esc)';
    x.style.cssText = 'position:absolute;right:-6px;top:-36px;z-index:2;width:28px;height:28px;border-radius:6px;border:1px solid #2c3a50;'
                    + 'background:#0f151e;color:#c3d0de;font:14px monospace;cursor:pointer;';
    x.onclick = close;
    frame = document.createElement('iframe');
    frame.title = 'Splice the cable';
    frame.style.cssText = 'display:block;width:100%;height:min(600px,80vh);border:0;border-radius:12px;background:#070a0f;';
    frame.src = `js/splice_game.html?embed=1&lvl=${_level()}&cost=${Math.round(cost)}`;
    box.append(frame, x); root.appendChild(box);
    // Keep clicks and keys off the game underneath.
    for (const ev of ['mousedown', 'mouseup', 'click', 'wheel', 'contextmenu', 'pointerdown'])
      root.addEventListener(ev, ev2 => ev2.stopPropagation());
    root.addEventListener('mousedown', ev => { if (ev.target === root) close(); });
    document.body.appendChild(root);
    frame.addEventListener('load', () => { try { frame.contentWindow.focus(); } catch (_e) {} });
  }

  function close() {
    if (!root) return;
    root.remove(); root = frame = null;
    if (typeof DevMode !== 'undefined') DevMode.setTimeScale(job ? job.speed : 1);
    job = null;
  }

  function _land(off) {
    if (!job || job.done) return;
    const { e, cost } = job;
    // A struck cable (lightning or blast) splices too, and skips the crew's wait.
    const struck = !!e._lightningDamaged;
    if ((!e._weatherFailed && !struck) || (struck && LightningDamageSystem.isRepairing?.(e))) { job.done = true; return; }      // fixed some other way meanwhile
    const paid = Math.round(cost * (1 - off));
    if (!Economy.canAfford(paid) && !repairOnCredit(e)) { showToast('Not enough funds to repair', '#ff4040', '#140000', '#600000'); return; }
    job.done = true;
    Economy.spend(paid);
    e._weatherFailed = false;
    e.failed = false;
    LightningDamageSystem.clearWireFire?.(e);
    if (struck) LightningDamageSystem.finishRepair?.(e);
    PowerNetwork.recomputeWireHops();
    showToast(`✅ Cable spliced: $${paid} (saved $${cost - paid})`, '#40c060', '#001408', '#0a4020');
    try { job.onRepaired?.(); } catch (_e) {}
  }

  window.addEventListener('message', ev => {
    if (!frame || ev.source !== frame.contentWindow || !ev.data || typeof ev.data.gwSplice !== 'string') return;
    const d = ev.data;
    if (d.gwSplice === 'result') _land(Math.min(0.5, Math.max(0, +d.off || 0)));
    else if (d.gwSplice === 'close') close();
  });
  window.addEventListener('keydown', ev => { if (root && ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); close(); } }, true);

  return { open, close, isOpen };
})();
