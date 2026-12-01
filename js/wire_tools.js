/* ═══════════════════════════════════════════════════════════════════
   WIRE TOOLS
   Wire repair selector and wire inspector overlay.
   ═══════════════════════════════════════════════════════════════════ */

// Paid cable repairs send a crew (Pierce, 2026-12-01: an instant paid
// repair left no reason to splice by hand). The cable stays open, and
// everything past it dark, until the crew gets there: CREW_HOURS of game
// time. "Fix manually" (the splice mini-game, splice_repair.js) is the way
// to have it back at once. Repair Cable dispatches one crew, Repair All
// Faults one to every open cable; the panel button shows the progress.
const WireRepairSelector = (() => {
  const CREW_HOURS = 0.75;               // game hours a crew takes to arrive and repair
  const _crews = new Set();              // cables with a crew on the way
  let _lastTickTime = 0;                 // wall-clock anchor, used only to measure frame delta

  function crewSecs() {
    const h = (typeof DayNight !== 'undefined' && DayNight.secondsPerGameHour) ? DayNight.secondsPerGameHour() : 50;
    return CREW_HOURS * h;
  }
  // A cable repair costs REPAIR_INCOME_SECS of the city's gross income,
  // REPAIR_MIN at least, to the nearest $50 (Pierce, 2026-12-01: a flat
  // $75-150 was nothing once a city earned hundreds a second, so the
  // splice's discount meant nothing either). Priced off _incRef, which
  // rises with income at once but eases down over INC_EASE game seconds,
  // so a blackout (gross falls as customers go dark) doesn't make the
  // repair cheap just when it is needed. A Monitoring Station: −25%.
  const REPAIR_INCOME_SECS = 15, REPAIR_MIN = 500, INC_EASE = 120;
  let _incRef = 0;
  function _trackIncome(dt) {
    const inc = Math.max(0, (typeof Economy !== 'undefined' && Economy.income) || 0);
    _incRef = inc >= _incRef ? inc : _incRef + (inc - _incRef) * Math.min(1, dt / INC_EASE);
  }
  function costPer() {
    const inc = Math.max(_incRef, Math.max(0, (typeof Economy !== 'undefined' && Economy.income) || 0));
    const raw = inc * REPAIR_INCOME_SECS * (hasActiveMonitor() ? 0.75 : 1);
    return Math.max(REPAIR_MIN, Math.round(raw / 50) * 50);   // the floor holds with a Monitoring Station too
  }
  const _needs = (e) => e._weatherFailed && !(e._crewLeft > 0);
  function failedCount() {
    let n = 0;
    for (const e of EntityRegistry.getByType(T.WIRE)) if (_needs(e)) n++;
    return n;
  }
  // What repairing every fault on the map would cost right now.
  function totalCost() { return costPer() * failedCount(); }

  // A crew to each cable (already paid for).
  function dispatch(list) {
    const s = crewSecs();
    for (const e of list) { e._crewLeft = s; e._crewTotal = s; _crews.add(e); }
    _lastTickTime = performance.now();
  }
  // A cable loaded from a save with a crew still on the way.
  function adopt(e) { if (e && e._crewLeft > 0) _crews.add(e); }

  // Pays for and sends a crew to one open cable. False if it needs none or
  // the money is not there.
  function repairOne(e) {
    if (!e || !_needs(e)) return false;
    const cost = costPer();
    if (!Economy.canAfford(cost) && !repairOnCredit(e)) { showToast('Not enough funds to repair', '#ff4040', '#140000', '#600000'); return false; }
    Economy.spend(cost);
    dispatch([e]);
    showToast(`🔧 Crew dispatched: cable back in ~${_fmt(crewSecs())}`, '#c06020', '#100800', '#503010');
    return true;
  }

  // Pays for and sends a crew to every open cable without one. False if
  // there is nothing to repair or the money is not there.
  function repairAll() {
    const list = [];
    for (const e of EntityRegistry.getByType(T.WIRE)) if (_needs(e)) list.push(e);
    if (!list.length) return false;
    const total = costPer() * list.length;
    // missed-maintenance faults may be repaired on credit (economy.js)
    if (!Economy.canAfford(total) && !list.every(repairOnCredit)) { showToast('Not enough funds to repair', '#ff4040', '#140000', '#600000'); return false; }
    Economy.spend(total);
    dispatch(list);
    showToast(`🔧 ${list.length} crew${list.length !== 1 ? 's' : ''} dispatched ($${total.toLocaleString()}): cables back in ~${_fmt(crewSecs())}`, '#c06020', '#100800', '#503010');
    return true;
  }

  function _fmt(s) {
    return typeof ConstructionSystem !== 'undefined' && ConstructionSystem.formatSecs ? ConstructionSystem.formatSecs(s) : `${Math.ceil(s)}s`;
  }
  function _clear(e) {
    e._crewLeft = undefined; e._crewTotal = undefined;
    e._weatherFailed = false; e.failed = false;
    // Replacing the cable puts the fire on it out, so it stops passing it along.
    LightningDamageSystem.clearWireFire?.(e);
  }

  function tick() {
    const now = performance.now();
    const frameDt = (now - _lastTickTime) / 1000;
    _lastTickTime = now;
    // Real seconds → game seconds via the current speed multiplier, same as
    // every other timed system. At 0× (paused) the crews hold.
    const speed = (typeof DevMode !== 'undefined') ? DevMode.timeScale : 1;
    const dt = Math.min(frameDt, 0.5) * speed;
    _trackIncome(dt);
    if (!_crews.size) return;
    const all = EntityRegistry.all();
    let done = 0;
    for (const e of [..._crews]) {
      if (!all.has(e)) continue;                       // on the other world (a contract trip): held
      if (!e._weatherFailed) { e._crewLeft = undefined; e._crewTotal = undefined; _crews.delete(e); continue; }   // fixed some other way
      e._crewLeft -= dt;
      if (e._crewLeft <= 0) { _clear(e); _crews.delete(e); done++; }
    }
    if (done) {
      PowerNetwork.recomputeWireHops();
      if (typeof GridBreakWatch !== 'undefined') GridBreakWatch.noteChanged();
      showToast(done === 1 ? '✅ Crew finished: cable repaired' : `✅ Crews finished: ${done} cables repaired`, '#40c060', '#001408', '#0a4020');
    }
  }

  // Across every crew out: how far along the slowest one is.
  function progress() {
    let worst = 1;
    for (const e of _crews) if (e._crewTotal > 0) worst = Math.min(worst, 1 - Math.max(0, e._crewLeft) / e._crewTotal);
    return _crews.size ? worst : 0;
  }

  return {
    repairOne, repairAll, dispatch, adopt, tick, costPer, failedCount, totalCost, crewSecs,
    isRepairing: () => _crews.size > 0,
    progress,
    has: (e) => !!e && e._crewLeft > 0,
    crewLeft: (e) => (e && e._crewLeft > 0) ? e._crewLeft : 0,
    fmt: _fmt,
  };
})();

const WireInspector = (() => {
  let target = null;

  function panel()   { return document.getElementById('wire-panel'); }
  function bodyEl()  { return document.getElementById('wp-body'); }
  function statusEl(){ return document.getElementById('wp-status'); }
  function titleEl() { return document.getElementById('wp-title'); }

  function _countFailedWires() {
    let n = 0;
    for (const e of EntityRegistry.getByType(T.WIRE)) if (e._weatherFailed) n++;
    return n;
  }

  function getNetworkStats(netId) {
    let gen = 0, con = 0, wires = 0, consumers = 0, generators = 0, overloaded = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const e = GridManager.getEntity(c, r);
        if (!e || e.networkId !== netId) continue;
        if (e.col !== c || e.row !== r) continue; // anchor only for multi-tile
        gen += e.def.powerOutput || 0;
        const dynDemand = DemandCurves.get(e.type, e.commercialSubtype, DayNight.hour());
        con += (dynDemand !== null) ? dynDemand : (e._activePowerInput ?? e.def.powerInput ?? 0);
        if (e.type === T.WIRE) { wires++; if (e.overloaded) overloaded++; }
        else if (e.type !== T.POLE) {
          if (e.def.powerOutput > 0) generators++;
          if ((e.def.powerInput || 0) > 0 || dynDemand) consumers++;
        }
      }
    }
    return { gen, con, wires, consumers, generators, overloaded, surplus: gen - con };
  }

  function refresh() {
    if (!target || !panel().classList.contains('visible')) return;
    const netId = target.networkId;
    const isPole = target.type === T.POLE;
    titleEl().textContent = isPole ? 'POLE NETWORK' : 'WIRE NETWORK';

    // A conductor that doesn't conduct — out of hop range, or an open
    // circuit from overload or storm damage — is rejected as a neighbour by
    // PowerNetwork.canConnect, so it floods into a component all of its own.
    // That id is an artifact, not a network: every dead segment along a run
    // would name a different one. Report no network and say why instead.
    const deadReason = target.outOfRange       ? `over ${PowerNetwork.getWireHops()} tiles from an anchor`
                     : target._weatherFailed   ? 'storm damage has opened this run'
                     : target.failed           ? 'burned out, the circuit is open'
                     : null;
    const onNet  = netId >= 0 && !deadReason;
    const netRow = (val, cls) => `<div class="wp-row"><span class="wp-label">Network</span><span class="wp-val ${cls}">${val}</span></div>`;

    if (!onNet) {
      statusEl().textContent = 'ISOLATED';
      bodyEl().innerHTML =
        netRow(deadReason ? `None: ${deadReason}` : 'None, not connected', 'bad') +
        (target.outOfRange
          ? `<div class="wp-row"><span class="wp-label">Cable hops</span><span class="wp-val bad">OUT OF RANGE</span></div>`
          : '');
    } else {

    const s = getNetworkStats(netId);
    const surplus = s.surplus;
    const surplusClass = surplus > 0.05 ? 'good' : surplus < -0.05 ? 'bad' : 'warn';
    const loadPct = s.gen > 0 ? Math.round((s.con / s.gen) * 100) : (s.con > 0 ? 999 : 0);

    // Same name the GRID panel shows (custom name or POWER NETWORK n) — the
    // raw networkId is re-assigned by flood fill every tick and means nothing
    // to the player.
    const netName = getNetworkDisplayName(netId);
    const esc = (v) => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    statusEl().textContent = netName;

    bodyEl().innerHTML = `
      ${netRow(esc(netName), 'good')}
      <hr class="wp-divider">
      <div class="wp-row"><span class="wp-label">Generated</span><span class="wp-val good">${formatPower(s.gen, 1)}</span></div>
      <div class="wp-row"><span class="wp-label">Consumed</span><span class="wp-val">${formatPower(s.con, 1)}</span></div>
      <div class="wp-row"><span class="wp-label">Surplus</span><span class="wp-val ${surplusClass}">${surplus >= 0 ? '+' : ''}${formatPower(surplus, 1)}</span></div>
      <hr class="wp-divider">
      <div class="wp-row"><span class="wp-label">This wire load</span><span class="wp-val ${target.overloaded ? 'bad' : target.load > 0 ? 'warn' : ''}">${formatPower((target.load || 0), 1)}</span></div>
      <div class="wp-row"><span class="wp-label">Wire hops</span><span class="wp-val ${target.outOfRange ? 'bad' : ''}">${target.outOfRange ? 'OUT OF RANGE' : (target.hopCount ?? '—')}</span></div>
      <hr class="wp-divider">
      <div class="wp-row"><span class="wp-label">Wires in net</span><span class="wp-val">${s.wires}</span></div>
      ${s.overloaded > 0 ? `<div class="wp-row"><span class="wp-label">Overloaded</span><span class="wp-val bad">${s.overloaded}</span></div>` : ''}
      <div class="wp-row"><span class="wp-label">Generators</span><span class="wp-val">${s.generators}</span></div>
      <div class="wp-row"><span class="wp-label">Consumers</span><span class="wp-val">${s.consumers}</span></div>
      ${target._weatherFailed ? `<hr class="wp-divider"><div class="wp-row"><span class="wp-label" style="color:#ff4020">⚡ FAULT</span><span class="wp-val bad">Weather damage</span></div>` : ''}
      ${typeof SpliceRepair !== 'undefined' && SpliceRepair.toughLeft(target) > 0 ? `<div class="wp-row"><span class="wp-label" style="color:#f0c040">🛡 Reinforced</span><span class="wp-val" style="color:#f0c040">${WireRepairSelector.fmt(SpliceRepair.toughLeft(target))} left</span></div>` : ''}
    `;
    }

    // Repair button
    let _rb = document.getElementById('wp-repair-btn');
    if (!_rb) {
      _rb = document.createElement('button');
      _rb.id = 'wp-repair-btn';
      _rb.style.cssText = 'width:calc(100% - 16px);margin:6px 8px 4px;padding:6px;background:#1a0800;border:1px solid #804020;color:#ff6030;font-family:monospace;font-size:10px;cursor:pointer;border-radius:3px;';
      _rb.addEventListener('mousedown', e => e.stopPropagation());
      _rb.addEventListener('click', e => {
        e.stopPropagation();
        if (!target || !target._weatherFailed || WireRepairSelector.has(target)) return;
        if (WireRepairSelector.repairOne(target)) refresh();
      });
      panel().appendChild(_rb);
    }
    if (target._weatherFailed && WireRepairSelector.has(target)) {
      // Paid for: the crew is on the way, and the button counts them in.
      _rb.textContent = `🔧 Crew on the way: ~${WireRepairSelector.fmt(WireRepairSelector.crewLeft(target))}`;
      _rb.style.display = 'block'; _rb.style.opacity = '0.6'; _rb.style.cursor = 'default';
    } else if (target._weatherFailed) {
      _rb.textContent = `⚡ Repair Cable: $${WireRepairSelector.costPer()} · crew ~${WireRepairSelector.fmt(WireRepairSelector.crewSecs())}`;
      _rb.style.display = 'block'; _rb.style.opacity = '1'; _rb.style.cursor = 'pointer';
    } else {
      _rb.style.display = 'none';
    }

    // "Fix manually": the splice mini-game (splice_repair.js), beside Repair
    // Cable. A click on a cable opens this panel, so the button lives here
    // (Pierce, 2026-12-01). A good splice cuts the price.
    let _fb = document.getElementById('wp-fix-manual-btn');
    if (!_fb) {
      _fb = document.createElement('button');
      _fb.id = 'wp-fix-manual-btn';
      _fb.style.cssText = 'width:calc(100% - 16px);margin:2px 8px 4px;padding:6px;background:#06121f;border:1px solid #2a5a8a;color:#6cb8ff;font-family:monospace;font-size:10px;cursor:pointer;border-radius:3px;';
      _fb.addEventListener('mousedown', e => e.stopPropagation());
      panel().insertBefore(_fb, _rb.nextSibling);
    }
    const _struck = !!target._lightningDamaged && !!LightningDamageSystem.isCable?.(target) && !target._irreparable
                  && !LightningDamageSystem.isRepairing(target) && !!LightningDamageSystem.finishRepair;
    if (typeof SpliceRepair !== 'undefined' && !WireRepairSelector.has(target)
        && (_struck || (target._weatherFailed && !target._lightningDamaged))) {
      const _cost = _struck ? LightningDamageSystem.repairCost(target) : WireRepairSelector.costPer();
      _fb.textContent = `🛠 Fix manually: back now · save up to $${Math.round(_cost * 0.5)}`;
      _fb.style.display = 'block';
      _fb.onclick = (e) => {
        e.stopPropagation();
        if (!Economy.canAfford(Math.round(_cost * 0.5))) { showToast('Not enough funds to repair', '#ff4040', '#140000', '#600000'); return; }
        SpliceRepair.open(target, _cost, () => refresh());
      };
    } else {
      _fb.style.display = 'none';
      _fb.onclick = null;
    }

    // "Splice them all": every open cable in one run, nearest first, the
    // discount growing with each splice landed in a row (splice_repair.js).
    let _sb = document.getElementById('wp-splice-run-btn');
    if (!_sb) {
      _sb = document.createElement('button');
      _sb.id = 'wp-splice-run-btn';
      _sb.style.cssText = 'width:calc(100% - 16px);margin:2px 8px 4px;padding:6px;background:#06121f;border:1px solid #2a5a8a;color:#6cb8ff;font-family:monospace;font-size:10px;cursor:pointer;border-radius:3px;';
      _sb.addEventListener('mousedown', e => e.stopPropagation());
      panel().insertBefore(_sb, _fb.nextSibling);
    }
    // Shown on any cable or pole's panel while something is open, the way
    // Repair All Faults is (Pierce, 2026-12-01): when this cable is the open
    // one, "Fix manually" above covers it alone, so the run needs a second.
    const _run = typeof SpliceRepair !== 'undefined' && SpliceRepair.runList ? SpliceRepair.runList(target) : [];
    const _selfFix = _fb.style.display === 'block';
    if (_run.length >= (_selfFix ? 2 : 1)) {
      _sb.textContent = _run.length === 1
        ? `🛠 Fix manually (1 open cable): save up to $${Math.round(_run[0].cost * 0.5).toLocaleString()}`
        : `🛠 Splice them all (${_run.length}): streak bonus up to +20%`;
      _sb.style.display = 'block';
      _sb.onclick = (e) => { e.stopPropagation(); SpliceRepair.openRun(_run, () => refresh()); };
    } else {
      _sb.style.display = 'none';
      _sb.onclick = null;
    }

    // Repair-all-faults shortcut, shown regardless of whether this specific
    // wire is failed — lets the player fix faults elsewhere without hunting
    // for the exact failed segment. One click starts it: the bill is on the
    // button, and while the crews are out the button is the progress.
    let _rab = document.getElementById('wp-repair-all-btn');
    if (!_rab) {
      _rab = document.createElement('button');
      _rab.id = 'wp-repair-all-btn';
      _rab.style.cssText = 'width:calc(100% - 16px);margin:2px 8px 6px;padding:6px;background:#1a0800;border:1px solid #804020;color:#ff8040;font-family:monospace;font-size:10px;cursor:pointer;border-radius:3px;';
      _rab.addEventListener('mousedown', e => e.stopPropagation());
      _rab.addEventListener('click', e => {
        e.stopPropagation();
        if (WireRepairSelector.repairAll()) refresh();
      });
      panel().appendChild(_rab);
    }
    // Open cables with no crew yet: the bill. Otherwise, while crews are
    // out, the button is their progress.
    const _failedCount = WireRepairSelector.failedCount();
    if (_failedCount > (target._weatherFailed && !WireRepairSelector.has(target) ? 1 : 0)) {
      // (On a failed wire with no other fault, Repair Cable above is the same thing.)
      _rab.textContent = `⚡ Repair All Faults (${_failedCount}): $${WireRepairSelector.totalCost().toLocaleString()}`;
      _rab.style.display = 'block'; _rab.style.opacity = '1'; _rab.style.cursor = 'pointer';
    } else if (WireRepairSelector.isRepairing()) {
      _rab.textContent = `🔧 Crews out… ${Math.round(WireRepairSelector.progress() * 100)}%`;
      _rab.style.display = 'block'; _rab.style.opacity = '0.6'; _rab.style.cursor = 'default';
    } else {
      _rab.style.display = 'none';
    }
  }

  function reposition() {
    if (!target) return;
    const p = panel();
    const { x: wx, y: wy } = GridManager.tileToWorld(target.col, target.row);
    // Convert world → screen using same formula as SolarPanelInspector
    const screenX = (wx + TILE) * Camera.zoom - Camera.x * Camera.zoom + 8;
    const screenY = wy          * Camera.zoom - Camera.y * Camera.zoom;

    const W  = window.innerWidth, H = window.innerHeight;
    const pw = p.offsetWidth  || 220;
    const ph = p.offsetHeight || 180;

    let left = screenX;
    let top  = screenY;

    if (left + pw > W - 10) left = screenX - TILE * Camera.zoom - pw - 8;
    if (top  + ph > H - 10) top  = H - ph - 10;
    if (top  < 10)          top  = 10;
    if (left < 10)          left = 10;

    p.style.bottom = '';
    p.style.right  = '';
    p.style.left   = `${Math.round(left)}px`;
    p.style.top    = `${Math.round(top)}px`;
    keepPanelOnScreen(p);
  }

  return {
    get target() { return target; },
    isOpen() { return !!panel()?.classList.contains('visible'); },
    open(entity) {
      const p = panel(); if (!p) return;
      target = entity;
      p.classList.add('visible');
      refresh();      // fill it first, so it's placed at its real size
      reposition();
    },
    close() {
      target = null;
      panel()?.classList.remove('visible');
    },
    tick() { if (panel()?.classList.contains('visible')) refresh(); },
    init() {
      document.getElementById('wp-close').addEventListener('click', () => WireInspector.close());
    },
  };
})();

