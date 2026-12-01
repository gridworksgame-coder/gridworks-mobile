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
  // A perfect splice reinforces the cable (Pierce, 2026-12-01): for
  // TOUGH_DAYS game days storms, smoke, geomagnetic surges and missed
  // maintenance are a quarter as likely to open it (weather_events.js,
  // economy.js). Fire and lightning still take it.
  const TOUGH_DAYS = 3, TOUGH_MULT = 0.25;
  const _now = () => (typeof DayNight !== 'undefined' && DayNight.getElapsed) ? DayNight.getElapsed() : 0;
  function toughLeft(w) { return (w && w._toughUntil) ? Math.max(0, w._toughUntil - _now()) : 0; }
  function toughMult(w) { return toughLeft(w) > 0 ? TOUGH_MULT : 1; }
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

  // What broke a cable, for the splice it plays (splice_game.html CAUSES).
  const _cause = (e) => e._lightningDamaged ? 'strike' : (e._faultCause || 'storm');
  // Still open and not fixed some other way since the run was queued.
  const _stillOpen = (e) => EntityRegistry.all().has(e) && (e._weatherFailed || (e._lightningDamaged && !LightningDamageSystem.isRepairing?.(e)));
  // What a repair of e costs: a struck cable at its crew price, a storm-type
  // fault at the cable rate.
  const _costOf = (e) => e._lightningDamaged ? LightningDamageSystem.repairCost(e)
    : (typeof WireRepairSelector !== 'undefined' ? WireRepairSelector.costPer() : 75);

  // e: the open cable; cost: what "Repair Cable" charges for it;
  // onRepaired(): refresh the panel after a splice lands.
  function open(e, cost, onRepaired) { openRun([{ e, cost }], onRepaired); }

  // A splice run (Pierce, 2026-12-01): several open cables, one after
  // another in the same window. Each landed splice is paid and fixed as
  // it lands; landing them in a row grows the discount (the game's streak
  // bonus, up to +20%). list: [{ e, cost }], nearest first.
  function openRun(list, onRepaired) {
    if (root || !list || !list.length) return;
    job = { queue: list.map(x => ({ e: x.e, cost: x.cost, done: false })), i: 0, onRepaired,
            speed: (typeof DevMode !== 'undefined' ? DevMode.timeScale : 1) || 1 };
    const first = job.queue[0];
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
    frame.src = `js/splice_game.html?embed=1&lvl=${_level()}&cost=${Math.round(first.cost)}&cause=${encodeURIComponent(_cause(first.e))}`
              + `&run=${job.queue.length}&idx=1`;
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
    const cur = job && job.queue[job.i];
    if (!cur || cur.done) return;
    const { e, cost } = cur;
    // A struck cable (lightning or blast) splices too, and skips the crew's wait.
    const struck = !!e._lightningDamaged;
    if ((!e._weatherFailed && !struck) || (struck && LightningDamageSystem.isRepairing?.(e))) { cur.done = true; return; }      // fixed some other way meanwhile
    const paid = Math.round(cost * (1 - off));
    if (!Economy.canAfford(paid) && !repairOnCredit(e)) { showToast('Not enough funds to repair', '#ff4040', '#140000', '#600000'); return; }
    cur.done = true;
    Economy.spend(paid);
    e._weatherFailed = false;
    e.failed = false;
    LightningDamageSystem.clearWireFire?.(e);
    if (struck) LightningDamageSystem.finishRepair?.(e);
    PowerNetwork.recomputeWireHops();
    const perfect = off >= 0.499;
    if (perfect) {
      const h = (typeof DayNight !== 'undefined' && DayNight.secondsPerGameHour) ? DayNight.secondsPerGameHour() : 50;
      e._toughUntil = _now() + TOUGH_DAYS * 24 * h;
    }
    // A crew already paid for and on the way is called off; the splice cost stands.
    e._crewLeft = undefined; e._crewTotal = undefined;
    showToast(`✅ Cable spliced: $${paid} (saved $${cost - paid})${perfect ? ` · 🛡 reinforced for ${TOUGH_DAYS} days` : ''}`, '#40c060', '#001408', '#0a4020');
    try { job.onRepaired?.(); } catch (_e) {}
  }

  function _next() {
    if (!job || !frame) return;
    do { job.i++; } while (job.i < job.queue.length && !_stillOpen(job.queue[job.i].e));
    const cur = job.queue[job.i];
    if (!cur) { close(); return; }
    cur.cost = _costOf(cur.e);   // the price may have moved (a Monitoring Station, a new tier)
    try { frame.contentWindow.postMessage({ gwSplice: 'load', cost: Math.round(cur.cost), cause: _cause(cur.e), lvl: _level(), idx: job.i + 1 }, '*'); } catch (_e) {}
  }

  window.addEventListener('message', ev => {
    if (!frame || ev.source !== frame.contentWindow || !ev.data || typeof ev.data.gwSplice !== 'string') return;
    const d = ev.data;
    // Up to −50% for the grade, plus up to +20% for a run's streak.
    if (d.gwSplice === 'result') _land(Math.min(0.7, Math.max(0, +d.off || 0)));
    else if (d.gwSplice === 'next') _next();
    else if (d.gwSplice === 'close') close();
  });
  window.addEventListener('keydown', ev => { if (root && ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); close(); } }, true);

  // Every open cable a run can take, nearest to `from` first: storm-type
  // faults with no crew on the way, and struck cables not being rebuilt.
  function runList(from) {
    const out = [];
    for (const e of EntityRegistry.getByType(T.WIRE)) {
      const ok = e._lightningDamaged
        ? (!e._irreparable && !LightningDamageSystem.isRepairing?.(e) && !!LightningDamageSystem.finishRepair)
        : (e._weatherFailed && !(typeof WireRepairSelector !== 'undefined' && WireRepairSelector.has(e)));
      if (ok) out.push(e);
    }
    const d2 = (e) => from ? (e.col - from.col) ** 2 + (e.row - from.row) ** 2 : 0;
    out.sort((a, b) => d2(a) - d2(b));
    return out.map(e => ({ e, cost: _costOf(e) }));
  }

  return { open, openRun, runList, close, isOpen, toughLeft, toughMult };
})();
