/* ═══════════════════════════════════════════════════════════════════
   PRISON SYSTEM — jails, prisons and breakouts (PRISON_IDEAS.md)

   Two customers that must never go dark: the County Jail (a civic
   milestone around MK2, GovernmentSystem) and Blackrock Penitentiary (the
   National Government Zone, once Drone Ports are unlocked).

   The chain:
     1. Power fails. The building rides its backup batteries (about a minute
        at the jail, 40 s at the prison, give or take: each outage drains
        them at its own rate); a card shows the charge falling, never a
        countdown. Power back in time: nothing lost, and the batteries
        recharge while it is lit (a second outage soon after starts on what
        is left).
     2. Breakout. Nothing is on a timer: the doors fail by chance. Once the
        charge is low a cell block may give early (rarely); once the
        batteries are flat the odds climb each second, higher at night. The
        first breakout lets out a few (jail 1, prison 2-3), then more slip
        out now and then while it stays dark (on average one per
        DARK_EXTRA_EVERY seconds, sometimes two at once), up to the cap.
     3. Manhunt. Each escapee heads into town. While loose: approval drains
        (a sentiment part in GovernmentSystem), homes and shops near them
        lose satisfaction (SatisfactionSystem), and now and then something
        happens (a break-in, a mugging, rarely an attack). Incidents are
        REPORTED, never shown: cards, the log and the chatter.
     4. Capture. All automatic: the player's job is the power, not the hunt
        (Pierce, 2026-12-24). Powered security cameras, and street lamps
        after dark, spot an escapee passing them; the police close in,
        faster with a Monitoring Station MK2. If a powered Drone Port's
        coverage reaches where one was last seen, it sends its drones to
        sweep there on its own (a bonus, never something to build for); a
        drone that finds one holds over them for the capture. And the police
        get there in the end on their own. One notification per breakout
        tells the story (how many out, caught, last seen); no panel.
     5. Aftermath. When the last one is caught: a government inquiry, a fine
        scaled to how many got out and what they did, and probation: no
        second breakout from that building for PROBATION_DAYS, or the state
        pulls the contract (no pay from it for PULLED_DAYS).

   In a Sandbox world breakouts follow the Disasters switch. Nothing runs on
   a contract job site or in a demo scenario (game_loop's _onContract).
   ═══════════════════════════════════════════════════════════════════ */

const PrisonSystem = (() => {
  // ── Tuning (sim seconds unless noted; a game hour is 50 s) ────────
  const CFG = {
    [T.JAIL]: {
      name: 'County Jail', backup: 60, first: [1, 1], cap: 2,
      fine: 15000, fear: 14, approval: 4, pace: 0.42,
      tag: 'jail',
    },
    [T.PRISON]: {
      name: 'Blackrock Penitentiary', backup: 40, first: [2, 3], cap: 6,
      fine: 50000, fear: 20, approval: 7, pace: 0.5,
      tag: 'prison',
    },
  };
  const TYPES = [T.JAIL, T.PRISON];
  const DARK_EXTRA_EVERY = 45;      // mean seconds between later escapes while it stays dark
  const LOW_CHARGE       = 0.3;     // below this charge a cell block may fail early
  const EARLY_HAZARD     = 0.012;   //   ... per second, at the very bottom of that band
  const FLAT_HAZARD      = 0.05;    // per second once the batteries are flat (mean ~12 s) ...
  const FLAT_CLIMB       = 0.004;   //   ... climbing by this every second they stay flat
  const NIGHT_HAZARD     = 1.4;     // everything more likely after dark
  const RECHARGE_RATE    = 0.25;    // backup seconds regained per lit second
  const LOAD_GRACE       = 8;       // no breakouts in the first seconds after a load
  const POLICE_MEAN      = 360;     // mean seconds for the police to find one unaided
  const SPOT_HOLD        = 18;      // a sighting stays on the map this long
  const CAPTURE_CAMERA   = 16;      // police closing in on a camera/lamp sighting
  const CAPTURE_MON2     = 8;       //   ... with a powered Monitoring Station MK2 (dispatch centre)
  const CAPTURE_DRONE    = 6;       // a drone holding over them
  const INCIDENT_GAP     = [28, 60];
  const PROBATION_DAYS   = 10;
  const PULLED_DAYS      = 10;
  // Search drones
  const DRONES_PER_PORT  = 2;
  const SEARCH_RADIUS    = 11;      // tiles
  const DRONE_SPEED      = 7;       // tiles/s cruise
  const DRONE_SIGHT      = 3.6;     // tiles under the searchlight
  const ON_STATION       = 70;      // battery on station, seconds
  const RANGE_MULT       = 1.0;     // × the port's own radius: only inside its drone network
  const DRONE_REST       = 45;      // a port's drones recharge this long after coming home
  const DRONE_DELAY      = [20, 40]; // police call the port this long after a breakout or report (half after a sighting)

  // ── State ─────────────────────────────────────────────────────────
  let escapees = [];     // { id, x, y (tiles), tx, ty, src:'jail'|'prison', bld:key, state:'move'|'hide', wait, seen, seenX, seenY, spotted, spotBy, capT, capBy, incT, crimes }
  let sorties  = [];     // { id, port:key, cx, cy (tiles), target: escapee id, drones:[{x,y (px), angle, phase, state, t, i, track}], state, left }
  let portRest = {};     // port key -> sim time its drones are ready again (not saved)
  let _callT   = Infinity;   // seconds until the police next ask a Drone Port for help (events bring it closer)
  let bld      = {};     // key -> { dark, used, rate, flat, outFired, extraT, escaped, breakoutAt, probationUntil, pulledUntil, incidents, caught, total }
  let fearSpots = [];    // { x, y, r, pts, until }
  let recentCatch = [];  // { place, at } for the chatter
  let inquiryPenalty = 0;
  let _sinceLoad = 0, _idSeq = 1;

  const key = (e) => `${e.col},${e.row}`;
  const now = () => DayNight.getElapsed();
  const dayLen = () => DayNight.secondsPerGameHour() * 24;
  const centre = (e) => ({ x: e.col + (e.width || 1) / 2, y: e.row + (e.height || 1) / 2 });
  const rand = (a, b) => a + Math.random() * (b - a);
  const enabled = () => typeof Sandbox === 'undefined' || Sandbox.disasters();
  const jumpTo = (x, y) => { Camera.recentreOn(x * TILE, y * TILE); SFX.click?.(); };
  const stateOf = (e) => (bld[key(e)] ||= { dark: 0, used: 0, rate: 1, flat: 0, outFired: false, extraT: 0, escaped: 0, breakoutAt: null, probationUntil: 0, pulledUntil: 0, incidents: 0, caught: 0, total: 0 });
  function buildings() { const out = []; for (const t of TYPES) for (const e of EntityRegistry.getByType(t)) out.push(e); return out; }
  function byKey(k) { for (const e of buildings()) if (key(e) === k) return e; return null; }

  // ── Places in town ────────────────────────────────────────────────
  function customers() {
    const out = [];
    for (const t of [T.HOUSE, T.COMMERCIAL]) for (const e of EntityRegistry.getByType(t)) if (!e._constructing && e.fromRequest) out.push(e);
    return out;
  }
  function placeName(x, y) {
    let best = null, bd = 12;
    for (const e of EntityRegistry.getByType(T.COMMERCIAL)) {
      if (!e.businessName) continue;
      const c = centre(e), d = Math.hypot(c.x - x, c.y - y);
      if (d < bd) { bd = d; best = e.businessName; }
    }
    if (best) return best;
    for (const e of EntityRegistry.getByType(T.HOUSE)) {
      const c = centre(e), d = Math.hypot(c.x - x, c.y - y);
      if (d < bd && (e.familyName || e.businessName)) { bd = d; best = `the ${e.familyName || e.businessName} place`; }
    }
    return best || 'the edge of town';
  }
  // Somewhere for an escapee to head: a home or shop, near enough to walk.
  function pickTarget(x, y, reach) {
    const list = customers().filter(e => { const c = centre(e); const d = Math.hypot(c.x - x, c.y - y); return d > 4 && d < reach; });
    if (list.length) { const e = list[Math.floor(Math.random() * list.length)]; const c = centre(e); return { x: c.x + rand(-1, 1), y: c.y + rand(-1, 1) }; }
    const a = Math.random() * Math.PI * 2, r = rand(8, reach * 0.6);
    return { x: Math.max(1, Math.min(COLS - 2, x + Math.cos(a) * r)), y: Math.max(1, Math.min(ROWS - 2, y + Math.sin(a) * r)) };
  }

  // ── The building tick: backup and breakout ────────────────────────
  function tickBuildings(dt) {
    for (const e of buildings()) {
      const cfg = CFG[e.type], s = stateOf(e), tag = `prison-backup-${key(e)}`;
      if (e._constructing) continue;
      if (e.powered) {
        e._everPowered = true;
        if (s.dark > 0 && !s.outFired && NotificationStack.hasTag(tag)) {
          NotificationStack.dismissTag(tag);
          showToast(`🔒 ${cfg.name}: power back; the doors held`, '#80e0a0', '#04140a', '#205030');
        }
        if (s.outFired) {
          s.outFired = false;
          NotificationStack.dismissTag(tag);
          showToast(`🔒 ${cfg.name} is back on the grid and locked down`, '#80e0a0', '#04140a', '#205030');
          manhuntCard(key(e), false);   // drop "get power back" from the card
        }
        s.dark = 0; s.extraT = 0; s.flat = 0;
        s.used = Math.max(0, s.used - dt * RECHARGE_RATE);
        continue;
      }
      if (!e._everPowered || _sinceLoad < LOAD_GRACE || !enabled()) continue;
      // A new outage drains the batteries at its own pace (load, age, cold).
      if (s.dark === 0) s.rate = rand(0.75, 1.3);
      s.dark += dt;
      s.used = Math.min(cfg.backup, s.used + dt * s.rate * (1 + 0.2 * Math.sin(s.dark * 0.37 + e.col)));
      const charge = Math.max(0, 1 - s.used / cfg.backup), night = DayNight.darkness() > 0.3 ? NIGHT_HAZARD : 1;
      if (charge <= 0) s.flat += dt;
      // The odds a cell block gives this second.
      let hz = 0;
      if (charge <= 0) hz = FLAT_HAZARD + FLAT_CLIMB * s.flat;
      else if (charge < LOW_CHARGE) hz = EARLY_HAZARD * (1 - charge / LOW_CHARGE);
      if (!s.outFired) {
        const pct = Math.max(1, Math.round(charge * 100));
        const msg = charge > 0
          ? `Running on backup power: batteries at ${pct}% and falling${charge < LOW_CHARGE ? '. The locks are starting to fail' : ''}. Get power back to it. Click to jump there`
          : 'The backup batteries are flat. The cell doors could fail any moment. Get power back to it now. Click to jump there';
        const title = charge > 0 ? `${cfg.name} on backup power` : `${cfg.name}: backup gone`;
        if (!NotificationStack.hasTag(tag)) {
          NotificationStack.push({ icon: '🔋', title, message: msg, color: '#ffb040', border: '#804010', tag, important: true,
            onClick: () => { const c = centre(e); jumpTo(c.x, c.y); } });
          SFX.weatherAlert?.();
        } else NotificationStack.updateTag(tag, { title, message: msg });
        if (!(Math.random() < hz * night * dt)) continue;
        // The doors give.
        s.outFired = true; s.extraT = 0;
        const n = cfg.first[0] + Math.floor(Math.random() * (cfg.first[1] - cfg.first[0] + 1));
        breakout(e, Math.min(n, cfg.cap - s.escaped), true);
        NotificationStack.dismissTag(tag);
        NotificationStack.push({ icon: '🚨', title: `${cfg.name}: doors failed`, message: 'Still no power: cells are open, and more will slip out while it stays dark. Click to jump there', color: '#ff5040', border: '#801810', tag, emergency: true,
          onClick: () => { const c = centre(e); jumpTo(c.x, c.y); } });
      } else if (s.escaped < cfg.cap && Math.random() < dt * night / DARK_EXTRA_EVERY) {
        // Later escapes come when they come; now and then two go together.
        breakout(e, Math.min(Math.random() < 0.2 ? 2 : 1, cfg.cap - s.escaped));
      }
    }
    // A building that is gone takes its record with it.
    for (const k of Object.keys(bld)) if (!byKey(k) && !escapees.some(p => p.bld === k)) delete bld[k];
  }

  function breakout(e, n, newOutage) {
    if (n <= 0) return;
    const cfg = CFG[e.type], s = stateOf(e), c = centre(e);
    const first = s.escaped === 0 || !s.breakoutAt;
    // A second breakout while on probation: the state pulls the contract.
    if (newOutage && s.probationUntil > now()) pullContract(e);
    if (first) { s.breakoutAt = now(); s.incidents = 0; s.caught = 0; s.total = 0; s.lastInc = null; }
    for (let i = 0; i < n; i++) {
      const gate = { x: c.x + rand(-1, 1), y: e.row + (e.height || 1) + 0.5 };
      const tg = pickTarget(gate.x, gate.y, 45);
      escapees.push({ id: _idSeq++, num: 1000 + Math.floor(Math.random() * 9000), x: gate.x, y: gate.y, tx: tg.x, ty: tg.y, src: cfg.tag, bld: key(e),
        state: 'move', wait: 0, seen: now(), seenX: gate.x, seenY: gate.y, spotted: SPOT_HOLD * 0.6, spotBy: 'alarm', capT: 0, capBy: null,
        incT: rand(INCIDENT_GAP[0], INCIDENT_GAP[1]), pace: cfg.pace * rand(0.85, 1.15) });
    }
    s.escaped += n; s.total += n;
    _callT = Math.min(_callT, rand(DRONE_DELAY[0], DRONE_DELAY[1]));
    manhuntCard(key(e), first);
    MessageLog.add(`🚨 ${first ? `Breakout at ${cfg.name}` : `Another inmate out of ${cfg.name}`}: ${n} inmate${n === 1 ? '' : 's'} escaped`, '#ff5040', () => jumpTo(c.x, c.y));
    if (first) { SFX.failure?.(); SFX.weatherAlert?.(); }
    GovernmentSystem.adjustApproval?.(first ? -4 : -2);
  }

  // ── The manhunt card: one notification per breakout, kept up to date ─
  // It replaces the old MANHUNT panel (Pierce, 2026-12-24): the hunt runs
  // itself, so the player only needs to know how it's going.
  function lastSighting(k) {
    let best = null;
    for (const p of escapees) if (p.bld === k && (!best || p.seen > best.seen)) best = p;
    return best;
  }
  function manhuntCard(k, fresh) {
    const e = byKey(k), s = bld[k]; if (!s) return;
    const cfg = e ? CFG[e.type] : null, name = cfg ? cfg.name : 'the prison';
    const otag = `prison-out-${k}`, at = escapees.filter(p => p.bld === k).length;
    if (!at) { NotificationStack.dismissTag(otag); return; }
    const last = lastSighting(k);
    const how = !last ? '' : last.spotted > 0
      ? (last.spotBy === 'drone' ? 'a search drone has one in its light' : last.spotBy === 'camera' ? 'one is on camera' : last.spotBy === 'lamp' ? 'one was seen under the street lights' : `last seen leaving ${name}`)
      : `last seen near ${placeName(last.seenX, last.seenY)}`;
    const drones = sorties.some(so => so.drones.length && escapees.some(p => p.id === so.target && p.bld === k));
    const title = `Manhunt: ${at} inmate${at === 1 ? '' : 's'} at large`;
    const msg = `Escaped from ${name}${s.caught ? `, ${s.caught} caught so far` : ''}. Police are searching${drones ? ', with drones from your Drone Port' : ''}; ${how}. ` +
      (s.lastInc ? `Latest: ${s.lastInc}. ` : '') + `Approval is falling and residents near them are afraid. ${e && !e.powered ? `Get power back to ${name}: more slip out while it's dark. ` : ''}Click to see the last sighting`;
    const go = () => { const p = lastSighting(k); if (p) (p.spotted > 0 ? jumpTo(p.x, p.y) : jumpTo(p.seenX, p.seenY)); else if (e) { const c = centre(e); jumpTo(c.x, c.y); } };
    if (!fresh) { if (NotificationStack.hasTag(otag)) NotificationStack.updateTag(otag, { title, message: msg }); }   // closed by the player: stays closed
    else { NotificationStack.dismissTag(otag); NotificationStack.push({ icon: '🚨', title, message: msg, color: '#ff4030', border: '#801010', emergency: fresh !== 'quiet', important: true, tag: otag, onClick: go }); }
  }

  function pullContract(e) {
    const cfg = CFG[e.type], s = stateOf(e);
    s.pulledUntil = now() + PULLED_DAYS * dayLen();
    s.probationUntil = 0;
    GovernmentSystem.adjustApproval?.(-8);
    NotificationStack.push({ icon: '📜', title: `Contract pulled: ${cfg.name}`, message: `A second breakout on probation. The state has pulled the contract: no pay from ${cfg.name} for ${PULLED_DAYS} days, though it still has to be kept lit.`, color: '#ff7050', border: '#803020' });
    MessageLog.add(`📜 The state pulled ${cfg.name}'s contract for ${PULLED_DAYS} days`, '#ff7050');
  }

  // ── Escapees: movement, incidents, being spotted, capture ─────────
  function coverageAt(x, y) {
    // Best passive cover at a spot: a powered camera, or a lit street lamp after dark.
    let cam = false, lamp = false;
    const night = DayNight.darkness() > 0.3;
    for (const c of EntityRegistry.getByType(T.CAMERA)) {
      if (!c.powered) continue;
      const r = (c.def.amenityRange || 4) + 1;
      if (Math.abs(c.col + 0.5 - x) < r && Math.abs(c.row + 0.5 - y) < r) { cam = true; break; }
    }
    if (night && !cam) for (const l of EntityRegistry.getByType(T.LAMP)) {
      if (!l.powered) continue;
      const r = (l.def.amenityRange || 3) + 0.5;
      if (Math.abs(l.col + 0.5 - x) < r && Math.abs(l.row + 0.5 - y) < r) { lamp = true; break; }
    }
    return cam ? 'camera' : lamp ? 'lamp' : null;
  }
  const mon2 = () => { for (const m of EntityRegistry.getByType(T.MONITOR2)) if (m.powered) return true; return false; };

  function spot(p, by) {
    const fresh = p.spotted <= 0;
    p.spotted = SPOT_HOLD; p.spotBy = by; p.seen = now(); p.seenX = p.x; p.seenY = p.y;
    // A fresh sighting goes in the log and on the manhunt card, no toast:
    // the hunt is the police's business, not something to chase.
    if (fresh && by !== 'alarm') {
      const where = placeName(p.x, p.y);
      MessageLog.add(by === 'drone' ? `🛸 Search drone has inmate #${p.num} in its light near ${where}` : by === 'camera' ? `📹 Security camera spotted inmate #${p.num} near ${where}` : `💡 Inmate #${p.num} seen under a street lamp near ${where}`,
        '#ffd070', () => jumpTo(p.x, p.y));
      _callT = Math.min(_callT, rand(DRONE_DELAY[0], DRONE_DELAY[1]) * 0.5);
      manhuntCard(p.bld, false);
    }
  }

  function tickEscapees(dt) {
    const m2 = mon2();
    for (let i = escapees.length - 1; i >= 0; i--) {
      const p = escapees[i];
      // Moving or lying low.
      if (p.state === 'move') {
        const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy), step = p.pace * dt;
        if (d > 0.01) { p.horiz = Math.abs(dx) >= Math.abs(dy); p.dir = (p.horiz ? dx : dy) >= 0 ? 1 : -1; }   // facing, for the figure
        p.walked = (p.walked || 0) + Math.min(d, step);
        if (d <= step) { p.x = p.tx; p.y = p.ty; p.state = 'hide'; p.wait = rand(12, 28); }
        else { p.x += dx / d * step; p.y += dy / d * step; }
      } else if ((p.wait -= dt) <= 0) {
        const tg = pickTarget(p.x, p.y, 26); p.tx = tg.x; p.ty = tg.y; p.state = 'move';
      }
      // Passive sighting: a camera, or a lit street.
      const cov = coverageAt(p.x, p.y);
      if (cov && Math.random() < dt * (cov === 'camera' ? 0.6 : 0.22) * (p.state === 'hide' ? 0.5 : 1)) spot(p, cov);
      // Search drones overhead.
      let tracked = null;
      for (const so of sorties) for (const d of so.drones) {
        if (d.state !== 'search' && d.state !== 'track') continue;
        const dd = Math.hypot(d.x / TILE - p.x, d.y / TILE - p.y);
        if (d.track === p.id) tracked = d;
        else if (dd < DRONE_SIGHT && !d.track && Math.random() < dt * (p.state === 'hide' ? 0.3 : 0.7)) { spot(p, 'drone'); d.track = p.id; d.state = 'track'; tracked = d; }
      }
      if (tracked) { p.spotted = SPOT_HOLD; p.seen = now(); p.seenX = p.x; p.seenY = p.y; }
      // Capture: closing in while they are in sight.
      if (p.spotted > 0) {
        p.spotted -= dt;
        const covered = tracked || cov;
        if (covered) {
          const need = tracked ? CAPTURE_DRONE : m2 ? CAPTURE_MON2 : CAPTURE_CAMERA;
          p.capBy = tracked ? 'drone' : cov; p.capT += dt / need;
          if (p.state === 'move') p.pace = Math.max(0.15, p.pace * (1 - dt * 0.05));   // cornered
          if (p.capT >= 1) { capture(i, p.capBy); continue; }
        } else p.capT = Math.max(0, p.capT - dt / 20);
      } else p.capT = 0;
      // The police get there in the end on their own.
      if (Math.random() < dt / (POLICE_MEAN * (m2 ? 0.7 : 1))) { capture(i, 'police'); continue; }
      // Something happens while they are loose.
      if ((p.incT -= dt) <= 0) { p.incT = rand(INCIDENT_GAP[0], INCIDENT_GAP[1]); incident(p); }
    }
    fearSpots = fearSpots.filter(f => f.until > now());
    recentCatch = recentCatch.filter(c => now() - c.at < dayLen());
    inquiryPenalty = Math.max(0, inquiryPenalty - dt * 0.004);
  }

  function incident(p) {
    let shop = null, home = null, bs = 7, bh = 7;
    for (const e of EntityRegistry.getByType(T.COMMERCIAL)) { if (e._constructing || !e.fromRequest) continue; const c = centre(e), d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bs) { bs = d; shop = e; } }
    for (const e of EntityRegistry.getByType(T.HOUSE))      { if (e._constructing || !e.fromRequest) continue; const c = centre(e), d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bh) { bh = d; home = e; } }
    if (!shop && !home) return;   // out in the open: nothing to report
    const roll = Math.random(), where = placeName(p.x, p.y), s = bld[p.bld];
    let title, msg, hit, icon;
    if (roll < 0.07 && home) {
      icon = '🚑'; title = 'Resident attacked'; hit = 6;
      msg = `A resident was attacked near ${where}. The neighbourhood is badly shaken; homes nearby are far less happy until it is over.`;
      fearSpots.push({ x: p.x, y: p.y, r: 14, pts: 18, until: now() + dayLen() });
    } else if ((roll < 0.55 && shop) || !home) {
      icon = '🔨'; title = 'Break-in reported'; hit = 2;
      msg = `${shop.businessName || 'A shop'} reports a break-in. Police say an escaped inmate was seen in the area.`;
      shop.satisfaction = Math.max(0, (shop.satisfaction ?? 70) - 12);
    } else {
      icon = '👜'; title = 'Mugging reported'; hit = 2;
      msg = `A mugging was reported near ${where}. Residents are staying indoors.`;
      home.satisfaction = Math.max(0, (home.satisfaction ?? 70) - 8);
    }
    if (s) s.incidents++;
    p.crimes = (p.crimes || 0) + 1;
    // A report is a sighting of sorts: the search area moves there.
    p.seen = now(); p.seenX = p.x + rand(-2, 2); p.seenY = p.y + rand(-2, 2);
    _callT = Math.min(_callT, rand(DRONE_DELAY[0], DRONE_DELAY[1]));
    GovernmentSystem.adjustApproval?.(-hit);
    // Only an attack gets a card of its own; break-ins and muggings go on
    // the manhunt card and in the log, so a long hunt doesn't stack cards.
    if (s) s.lastInc = `${title.replace(' reported', '').toLowerCase()} near ${where}`;
    if (hit >= 6) NotificationStack.push({ icon, title, message: `${msg} Click to jump there`, color: '#ff9060', border: '#803818', tag: `prison-inc-${p.id}-${p.crimes}`, onClick: () => jumpTo(p.seenX, p.seenY) });
    MessageLog.add(`${icon} ${title} near ${where}`, '#ff9060', () => jumpTo(p.seenX, p.seenY));
    manhuntCard(p.bld, false);
  }

  function capture(i, by) {
    const p = escapees[i]; escapees.splice(i, 1);
    const where = placeName(p.x, p.y);
    recentCatch.push({ place: where, at: now() });
    const s = bld[p.bld];
    if (s) { s.caught++; s.escaped = Math.max(0, s.escaped - 1); }
    for (const so of sorties) { for (const d of so.drones) if (d.track === p.id) { d.track = null; d.state = 'search'; } if (so.target === p.id) retarget(so); }
    const how = by === 'drone' ? 'pinned down by a search drone' : by === 'camera' ? 'picked up on camera' : by === 'lamp' ? 'caught under the street lights' : 'found by police';
    showToast(`🚓 Inmate #${p.num} recaptured near ${where}: ${how}`, '#80e0a0', '#04140a', '#205030', null, () => jumpTo(p.x, p.y));
    MessageLog.add(`🚓 Inmate #${p.num} recaptured near ${where} (${how})`, '#80e0a0', () => jumpTo(p.x, p.y));
    SFX.contractComplete?.();
    GovernmentSystem.adjustApproval?.(1);
    if (s && !escapees.some(q => q.bld === p.bld) && s.escaped === 0) inquiry(p.bld, s);
    else manhuntCard(p.bld, false);
  }

  // ── Aftermath ─────────────────────────────────────────────────────
  function inquiry(k, s) {
    const e = byKey(k), cfg = e ? CFG[e.type] : (k && Object.values(CFG)[0]);
    const name = e ? cfg.name : 'the prison';
    const fine = Math.round(((cfg ? cfg.fine : 15000) * s.total + 10000 * s.incidents) / 500) * 500;
    Economy.spend(fine);
    const pulled = s.pulledUntil > now();
    if (!pulled) s.probationUntil = now() + PROBATION_DAYS * dayLen();
    inquiryPenalty = Math.min(10, inquiryPenalty + 2 + s.incidents);
    s.breakoutAt = null;
    if (e) NotificationStack.dismissTag(`prison-out-${k}`);
    NotificationStack.push({ icon: '⚖️', title: `Government inquiry: ${name}`,
      message: `All ${s.total} escaped inmate${s.total === 1 ? '' : 's'} back in custody${s.incidents ? ` after ${s.incidents} incident${s.incidents === 1 ? '' : 's'}` : ''}. Fined ${formatMoney(fine)}.` +
        (pulled ? '' : ` On probation for ${PROBATION_DAYS} days: another breakout and the state pulls the contract. Give it a second, independent feed.`),
      color: '#e0c060', border: '#605020', important: true,
      onClick: e ? () => { const c = centre(e); jumpTo(c.x, c.y); } : null });
    MessageLog.add(`⚖️ Inquiry into the ${name} breakout: fined ${formatMoney(fine)}`, '#e0c060');
    s.total = 0; s.incidents = 0; s.caught = 0; s.lastInc = null;
  }

  // ── Search drones (automatic) ─────────────────────────────────────
  // Nothing for the player to do (Pierce, 2026-12-24: Drone Ports cost far
  // too much to build just for this). When an escapee is last seen inside a
  // powered Drone Port's own coverage, the police call that port and it
  // sends its two drones to sweep round the sighting; they follow fresh
  // sightings of the same escapee, move on to another in range when theirs
  // is caught, and come home when their battery is low. Out of every port's
  // reach, the hunt is cameras, lamps and the police alone.
  function ports() { const out = []; for (const p of EntityRegistry.getByType(T.DRONEPORT)) if (p.powered && !p._constructing && !p._irreparable) out.push(p); return out; }
  function portRange(p) { return (typeof DroneSystem !== 'undefined' ? DroneSystem.radiusPx(p) / TILE : 110) * RANGE_MULT; }
  function stormMult() {
    try { const ev = WeatherEventSystem.getActiveEvent(); if (ev && (ev.type === 'rainstorm' || ev.type === 'storm' || ev.type === 'blizzard')) return 0.5; } catch (_e) {}
    return 1;
  }
  const searchSpot = (p) => p.spotted > 0 ? { x: p.x, y: p.y } : { x: p.seenX, y: p.seenY };
  const portBusy = (pk) => sorties.some(so => so.port === pk);
  const targeted = (id) => sorties.some(so => so.target === id && so.drones.some(d => d.state !== 'home'));
  function inRange(port, p) { const c = centre(port), w = searchSpot(p); return Math.hypot(c.x - w.x, c.y - w.y) <= portRange(port); }
  function tickDispatch(dt) {
    if (!escapees.length) { _callT = Infinity; return; }
    if ((_callT -= dt) > 0) return;
    _callT = rand(8, 16);
    const ready = ports().filter(p => !portBusy(key(p)) && !((portRest[key(p)] || 0) > now()));
    if (!ready.length) return;
    // Freshest sightings first.
    for (const p of [...escapees].sort((a, b) => b.seen - a.seen)) {
      if (targeted(p.id)) continue;
      let best = null, bd = Infinity;
      for (const port of ready) {
        if (portBusy(key(port)) || !inRange(port, p)) continue;
        const c = centre(port), w = searchSpot(p), d = Math.hypot(c.x - w.x, c.y - w.y);
        if (d < bd) { bd = d; best = port; }
      }
      if (best) launch(best, p);
    }
  }
  function launch(port, p) {
    const c = centre(port), w = searchSpot(p);
    const so = { id: _idSeq++, port: key(port), cx: w.x, cy: w.y, target: p.id, seenAt: p.seen, state: 'out', drones: [] };
    for (let i = 0; i < DRONES_PER_PORT; i++) so.drones.push({ x: (c.x + (i ? 0.8 : -0.8)) * TILE, y: c.y * TILE, angle: 0, phase: i * Math.PI, state: 'out', t: ON_STATION, i, track: null, alt: 0.2, spin: 1, bob: Math.random() * 6, battery: 1, v: 1, job: { kind: 'search' } });
    sorties.push(so);
    MessageLog.add(`🛸 Police called in search drones from a Drone Port: sweeping near ${placeName(w.x, w.y)}`, '#ffd070', () => jumpTo(w.x, w.y));
    manhuntCard(p.bld, false);
  }
  // The sortie's escapee was caught: another in this port's reach, or home.
  function retarget(so) {
    const port = byKeyPort(so.port);
    const next = port && escapees.find(q => q.id !== so.target && !targeted(q.id) && inRange(port, q));
    if (next) { const w = searchSpot(next); so.target = next.id; so.cx = w.x; so.cy = w.y; so.seenAt = next.seen; return; }
    so.target = null;
    for (const d of so.drones) { d.state = 'home'; d.track = null; }
  }
  function tickSorties(dt) {
    const sm = stormMult();
    for (let k = sorties.length - 1; k >= 0; k--) {
      const so = sorties[k], port = byKeyPort(so.port);
      if (!port) { sorties.splice(k, 1); continue; }
      // Follow fresh word of their escapee (a camera, a report, a drone).
      const tp = so.target != null ? escapees.find(q => q.id === so.target) : null;
      if (so.target != null && !tp) retarget(so);
      else if (tp && tp.seen > (so.seenAt || 0) + 0.5) { const w = searchSpot(tp); if (inRange(port, tp)) { so.cx = w.x; so.cy = w.y; } so.seenAt = tp.seen; }
      const home = centre(port);
      for (let j = so.drones.length - 1; j >= 0; j--) {
        const d = so.drones[j];
        d.bob += dt * 3; d.alt = Math.min(1, d.alt + dt);
        let gx, gy;
        if (d.state === 'out') { gx = so.cx * TILE; gy = so.cy * TILE; }
        else if (d.state === 'search') {
          d.t -= dt; d.phase += dt * (DRONE_SPEED * sm * 0.6) / Math.max(3, SEARCH_RADIUS * 0.7);
          const r = SEARCH_RADIUS * (0.25 + 0.75 * Math.abs(Math.sin(d.phase * 0.23 + d.i)));
          gx = (so.cx + Math.cos(d.phase) * r) * TILE; gy = (so.cy + Math.sin(d.phase) * r) * TILE;
        } else if (d.state === 'track') {
          d.t -= dt * 0.6;
          const p = escapees.find(q => q.id === d.track);
          if (!p) { d.track = null; d.state = 'search'; continue; }
          gx = p.x * TILE; gy = (p.y - 0.4) * TILE;
        } else { gx = (home.x + (d.i ? 0.8 : -0.8)) * TILE; gy = home.y * TILE; }
        if ((d.state === 'search' || d.state === 'track') && d.t <= 0) { d.state = 'home'; d.track = null; }
        const dx = gx - d.x, dy = gy - d.y, dist = Math.hypot(dx, dy), step = DRONE_SPEED * sm * TILE * dt * (d.state === 'track' ? 1.4 : 1);
        if (dist > 0.5) d.angle = Math.atan2(dy, dx);
        if (dist <= step) {
          d.x = gx; d.y = gy;
          if (d.state === 'out') d.state = 'search';
          else if (d.state === 'home') { so.drones.splice(j, 1); continue; }
        } else { d.x += dx / dist * step; d.y += dy / dist * step; }
      }
      if (!so.drones.length) { sorties.splice(k, 1); portRest[so.port] = now() + DRONE_REST; }
    }
  }
  function byKeyPort(k) { for (const p of EntityRegistry.getByType(T.DRONEPORT)) if (key(p) === k) return p; return null; }

  // ── Rendering (world space) ───────────────────────────────────────
  function render(t) {
    const any = escapees.length || sorties.length || buildings().some(e => { const s = bld[key(e)]; return s && (s.dark > 0 || s.outFired); });
    if (!any) return;
    ctx.save();
    ctx.translate(-Camera.x * Camera.zoom, -Camera.y * Camera.zoom);
    ctx.scale(Camera.zoom, Camera.zoom);
    const z = Camera.zoom, night = DayNight.darkness();
    // Buildings on backup / breached.
    for (const e of buildings()) {
      const s = bld[key(e)]; if (!s || (!s.dark && !s.outFired)) continue;
      const cfg = CFG[e.type], x = e.col * TILE, y = e.row * TILE, w = (e.width || 1) * TILE, h = (e.height || 1) * TILE;
      const breached = s.outFired, flash = 0.5 + 0.5 * Math.sin(t * (breached ? 9 : 4));
      ctx.strokeStyle = breached ? `rgba(255,40,30,${0.4 + 0.5 * flash})` : `rgba(255,176,64,${0.35 + 0.4 * flash})`;
      ctx.lineWidth = 3 / z; ctx.setLineDash([10 / z, 6 / z]); ctx.strokeRect(x - 4, y - 4, w + 8, h + 8); ctx.setLineDash([]);
      if (breached) { ctx.fillStyle = `rgba(255,30,20,${0.08 + 0.1 * flash})`; ctx.fillRect(x, y, w, h); }
      const ch = Math.max(0, 1 - s.used / cfg.backup);
      const label = breached ? '🚨 BREAKOUT' : ch > 0 ? `🔋 BACKUP ${Math.max(1, Math.round(ch * 100))}%` : '⚠ DOORS FAILING';
      const fs = Math.max(10, 13 / z);
      ctx.font = `bold ${fs}px "Courier New", monospace`; ctx.textAlign = 'center';
      const tw = ctx.measureText(label).width + fs;
      ctx.fillStyle = 'rgba(10,4,4,0.85)'; ctx.fillRect(x + w / 2 - tw / 2, y - fs * 2.2, tw, fs * 1.6);
      ctx.fillStyle = breached ? '#ff6a50' : '#ffc060'; ctx.fillText(label, x + w / 2, y - fs * 0.95);
      ctx.textAlign = 'left';
    }
    // Search areas and drones.
    for (const so of sorties) {
      ctx.strokeStyle = 'rgba(255,120,90,0.55)'; ctx.lineWidth = 2 / z; ctx.setLineDash([6 / z, 6 / z]);
      ctx.beginPath(); ctx.arc(so.cx * TILE, so.cy * TILE, SEARCH_RADIUS * TILE, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      for (const d of so.drones) {
        if (d.state === 'search' || d.state === 'track') {
          // Searchlight pool on the ground under the drone.
          const r = DRONE_SIGHT * TILE, a = 0.10 + 0.25 * night;
          const g = ctx.createRadialGradient(d.x, d.y + 18, 0, d.x, d.y + 18, r);
          g.addColorStop(0, `rgba(255,250,220,${a + 0.12})`); g.addColorStop(1, 'rgba(255,250,220,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(d.x, d.y + 18, r, r * 0.8, 0, 0, Math.PI * 2); ctx.fill();
          if (night > 0.2) { ctx.strokeStyle = `rgba(255,250,220,${0.12 * night})`; ctx.lineWidth = r * 0.5; ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x, d.y + 18); ctx.stroke(); }
        }
        if (typeof drawDrone === 'function') { try { drawDrone(d, t, Math.max(0.55, Math.min(1.4, z))); } catch (_e) { drawDot(d.x, d.y, 5, '#ff6a5a'); } }
        else drawDot(d.x, d.y, 5, '#ff6a5a');
      }
    }
    // Escapees.
    for (const p of escapees) {
      if (p.spotted > 0) {
        const x = p.x * TILE, y = p.y * TILE, pulse = 0.5 + 0.5 * Math.sin(t * 6 + p.id);
        ctx.strokeStyle = `rgba(255,70,40,${0.5 + 0.4 * pulse})`; ctx.lineWidth = 2.5 / z;
        ctx.beginPath(); ctx.arc(x, y - 6, TILE * (1.1 + 0.4 * pulse), 0, Math.PI * 2); ctx.stroke();
        // The figure: the street's own person (zone_life.js, the rendered
        // people sheet) in the orange 'inmate' jumpsuit, as in the yards:
        // walking with a stride and facing where they go, or crouched about
        // in cover. Always the detailed figure (there are only a handful).
        if (typeof ZoneLife !== 'undefined' && ZoneLife.drawPerson) {
          const still = p.state === 'move' ? 0 : 1;
          ZoneLife.drawPerson(ctx, x, y, 'inmate', p.dir || 1, p.horiz !== false, t, p.num, 1, night, true, still, (p.walked || 0) * TILE);
          ctx.globalAlpha = 1;
        } else {
          ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x, y + 1, 5, 2.4, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ff7a1a'; ctx.fillRect(x - 3, y - 13, 6, 12);
          ctx.fillStyle = '#e8b890'; ctx.beginPath(); ctx.arc(x, y - 16, 3, 0, Math.PI * 2); ctx.fill();
        }
        if (p.capT > 0) {   // police closing in: flashers and a progress ring
          const r = Math.sin(t * 14) > 0;
          drawGlow(x - 10, y - 8, r ? '255,40,40' : '40,90,255', 0.7);
          drawGlow(x + 10, y - 8, r ? '40,90,255' : '255,40,40', 0.7);
          ctx.strokeStyle = '#80e0a0'; ctx.lineWidth = 3 / z;
          ctx.beginPath(); ctx.arc(x, y - 6, TILE * 1.9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.capT); ctx.stroke();
        }
        tag(x, y - 6 - TILE * 1.9, `#${p.num}`, '#ffd070', z);
      } else {
        // Not in sight: where they were last seen, growing with time.
        const age = now() - p.seen, r = Math.min(26, 2 + age * 0.12) * TILE;
        const x = p.seenX * TILE, y = p.seenY * TILE;
        ctx.fillStyle = 'rgba(255,60,40,0.06)'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,90,60,0.5)'; ctx.lineWidth = 1.5 / z; ctx.setLineDash([4 / z, 5 / z]);
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        tag(x, y, `❓ #${p.num} last seen`, '#ff9a88', z);
      }
    }
    ctx.restore();
  }
  function drawDot(x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  function drawGlow(x, y, rgb, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, 10);
    g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill();
  }
  function tag(x, y, text, color, z) {
    const fs = Math.max(9, 11 / z);
    ctx.font = `bold ${fs}px "Courier New", monospace`; ctx.textAlign = 'center';
    const w = ctx.measureText(text).width + fs * 0.8;
    ctx.fillStyle = 'rgba(12,4,4,0.8)'; ctx.fillRect(x - w / 2, y - fs * 1.15, w, fs * 1.45);
    ctx.fillStyle = color; ctx.fillText(text, x, y); ctx.textAlign = 'left';
  }

  // ── The painted buildings ─────────────────────────────────────────
  // Drawn footprint-style like the other civic fallbacks (render_world_civic.js):
  // plain fills, authored in a box scaled to the footprint.
  function renderBuilding(e, px, py, t) {
    if (e.type === T.PRISON) return renderPrison(e, px, py, t);
    return renderJail(e, px, py, t);
  }
  function _kit(e, px, py, bw, bh) {
    const W = TILE * (e.width || 1), H = TILE * (e.height || 1), s = Math.min(W / bw, H / bh);
    const ox = px + (W - bw * s) / 2, oy = py + (H - bh * s) / 2;
    const X = v => ox + v * s, Y = v => oy + v * s;
    return {
      s, X, Y,
      R: (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(X(x), Y(y), w * s, h * s); },
      ln: (x1, y1, x2, y2, c, w) => { ctx.strokeStyle = c; ctx.lineWidth = (w || 1) * s; ctx.beginPath(); ctx.moveTo(X(x1), Y(y1)); ctx.lineTo(X(x2), Y(y2)); ctx.stroke(); },
      dot: (x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(X(x), Y(y), r * s, 0, Math.PI * 2); ctx.fill(); },
      txt: (str, x, y, size, c) => { ctx.fillStyle = c; ctx.font = `bold ${size * s}px "Courier New", monospace`; ctx.textAlign = 'center'; ctx.fillText(str, X(x), Y(y)); ctx.textAlign = 'left'; },
      glow: (x, y, r, rgb, a) => { const g = ctx.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), r * s); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X(x), Y(y), r * s, 0, Math.PI * 2); ctx.fill(); },
    };
  }
  // A fence run: posts and mesh, razor wire on top.
  function _fence(k, x1, y1, x2, y2, c) {
    k.ln(x1, y1, x2, y2, c || 'rgba(190,200,205,0.85)', 1.2);
    const n = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / 8));
    for (let i = 0; i <= n; i++) k.dot(x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n, 0.9, '#6a7078');
  }
  function _person(k, x, y, shirt) { k.dot(x, y + 1.6, 1.3, 'rgba(0,0,0,0.25)'); k.R(x - 0.9, y - 1.4, 1.8, 2.8, shirt); k.dot(x, y - 2.2, 0.9, '#e0b48c'); }

  function renderJail(e, px, py, t) {
    // County Jail — 10×8. A brick-and-concrete cell block with barred slit
    // windows, an admin wing in red brick with the county seal, a sally-port
    // gatehouse, a fenced exercise yard with a basketball half-court, a
    // watchtower on the corner and a car park with two patrol cars.
    // Floodlit after dark; inmates in orange in the yard by day.
    const k = _kit(e, px, py, 250, 200), { R, ln, dot, txt, glow } = k, on = !!e.powered;
    const hr = DayNight.hour(), dark = DayNight.darkness(), lit = on && dark > 0.3;
    const st = bld[key(e)], breached = st && st.outFired;
    // Ground and car park
    R(0, 0, 250, 200, '#7d8a6a');
    R(6, 150, 238, 46, '#55585e');
    // A full car park: two rows of bays either side of an aisle, cars at the
    // commercial lots' scale (1.5 x 0.7 m; 12.5 units a metre here). Staff
    // and visitors come and go with the shifts; bays 3 and 14 are the patrol
    // cars, light bars flashing in a breakout. (Pierce: the old three patrol
    // cars were far too big and plain.)
    const BW = 12.4, X0 = 8, NB = 19, shift = Math.floor((hr + 2) / 8), fill = !on ? 0.3 : hr >= 7 && hr < 19 ? 0.85 : 0.5;
    const PAINT = ['#c83a32', '#2a5aa8', '#e8e6e0', '#24262c', '#7a8088', '#3a7a4a', '#d8a030', '#6a3a7a', '#a8b0b8'];
    for (let i = 0; i <= NB; i++) { ln(X0 + i * BW, 152, X0 + i * BW, 171, 'rgba(240,240,230,0.7)', 0.7); ln(X0 + i * BW, 175, X0 + i * BW, 194, 'rgba(240,240,230,0.7)', 0.7); }
    const carAt = (cx, y0, up, col, pol) => {
      // body 9 x 19, nose toward the aisle (up = nose at the top)
      R(cx - 4.2, y0 + 1.6, 9.4, 19, 'rgba(0,0,0,0.28)');                          // shadow
      R(cx - 4.5, y0, 9, 19, col);
      R(cx - 4.5, y0, 0.8, 19, 'rgba(255,255,255,0.18)'); R(cx + 3.7, y0, 0.8, 19, 'rgba(0,0,0,0.22)');
      const fy = up ? y0 + 4 : y0 + 11.5, ry = up ? y0 + 13.2 : y0 + 2.8;
      R(cx - 3.6, fy, 7.2, 3.5, '#26323e'); R(cx - 3.2, ry, 6.4, 2.4, '#26323e');   // windscreen, rear window
      R(cx - 3.4, up ? y0 + 7.5 : y0 + 5.2, 6.8, 5.7, col);                         // roof
      R(cx - 3.4, up ? y0 + 7.5 : y0 + 5.2, 6.8, 0.8, 'rgba(255,255,255,0.22)');
      const ny = up ? y0 : y0 + 18.2, ty = up ? y0 + 18.2 : y0;
      R(cx - 4, ny, 2, 0.8, '#fff6d8'); R(cx + 2, ny, 2, 0.8, '#fff6d8');           // headlamps
      R(cx - 4, ty, 2, 0.8, '#b02020'); R(cx + 2, ty, 2, 0.8, '#b02020');           // tail lamps
      if (pol) {
        R(cx - 3, up ? y0 + 9.4 : y0 + 7.2, 6, 1.6, '#1a1a1a');
        if (on && breached) { const r = Math.sin(t * 12 + cx) > 0; glow(cx - 1.6, y0 + 9.5, 6, r ? '255,40,40' : '40,80,255', 0.8); glow(cx + 1.6, y0 + 9.5, 6, r ? '40,80,255' : '255,40,40', 0.8); }
        else { R(cx - 3, up ? y0 + 9.4 : y0 + 7.2, 3, 1.6, '#a02424'); R(cx, up ? y0 + 9.4 : y0 + 7.2, 3, 1.6, '#2440a0'); }
      }
    };
    for (let row = 0; row < 2; row++) for (let i = 0; i < NB; i++) {
      const n = row * NB + i, pol = n === 3 || n === 14 + NB;
      const f = ((Math.sin(n * 12.9898 + (e.col || 0) * 4.1 + shift * 78.233) * 43758.5453) % 1 + 1) % 1;
      if (!pol && f > fill) continue;
      const col = pol ? (n % 2 ? '#1c2230' : '#f4f4f0') : PAINT[Math.floor(((f * 9.7) % 1) * PAINT.length)];
      carAt(X0 + (i + 0.5) * BW, row ? 175 : 152, row === 1, col, pol);
    }
    // Exercise yard (fenced) with half-court
    R(150, 18, 92, 84, '#9a9488');
    R(160, 28, 46, 40, '#b86a3c'); ln(160, 48, 206, 48, 'rgba(255,255,255,0.7)', 0.8); ln(183, 28, 183, 68, 'rgba(255,255,255,0.5)', 0.6);
    k.R(180, 26, 6, 1.5, '#e8e8e8'); dot(183, 31, 2.4, 'rgba(255,120,40,0.0)');
    R(214, 74, 22, 8, '#6a5a48'); R(214, 86, 22, 8, '#6a5a48');   // benches
    _fence(k, 150, 18, 242, 18); _fence(k, 242, 18, 242, 102); _fence(k, 150, 102, 242, 102); _fence(k, 150, 18, 150, 102);
    // Cell block: long concrete slab with slit windows
    R(14, 14, 132, 92, '#b9b4aa'); R(14, 14, 132, 6, '#d6d1c6'); R(14, 100, 132, 6, '#8e897f');
    R(20, 24, 120, 70, '#a8a398');
    for (let row = 0; row < 3; row++) for (let i = 0; i < 12; i++) {
      const wx = 24 + i * 10, wy = 30 + row * 22;
      const litWin = on && (hr >= 19 || hr < 7 ? (i * 7 + row * 3) % 5 !== 0 : (i + row) % 4 === 0);
      R(wx, wy, 3, 12, litWin ? (dark > 0.3 ? '#ffe2a0' : '#e8e0c8') : '#2a2e36');
      ln(wx + 1, wy, wx + 1, wy + 12, 'rgba(40,40,40,0.7)', 0.4); ln(wx + 2, wy, wx + 2, wy + 12, 'rgba(40,40,40,0.7)', 0.4);
    }
    // rooftop plant
    R(40, 18, 18, 8, '#7a7f86'); R(100, 18, 22, 8, '#7a7f86'); dot(49, 22, 3, '#5b6066'); dot(111, 22, 3, '#5b6066');
    // Admin wing in red brick
    R(14, 108, 100, 38, '#9a4a36'); R(14, 108, 100, 4, '#b8604a');
    for (let i = 0; i < 8; i++) R(20 + i * 12, 118, 7, 9, on && hr >= 8 && hr < 18 ? '#f2e6c0' : lit ? '#ffd890' : '#33363c');
    R(52, 130, 24, 16, '#4a3a30'); R(55, 133, 18, 13, on ? '#9ab0b8' : '#30343a');   // entrance
    txt('COUNTY JAIL', 64, 114.5, 6, '#f4e8d0');
    dot(64, 102, 0, '#000');
    // Gatehouse / sally port
    R(118, 112, 28, 34, '#8e897f'); R(122, 128, 20, 18, breached ? '#2a1010' : '#4c5058');
    for (let i = 0; i < 5; i++) ln(124 + i * 4, 128, 124 + i * 4, 146, '#9aa0a8', 0.8);
    // Watchtower
    R(224, 104, 18, 18, '#8a8478'); R(220, 100, 26, 8, '#5a5e66'); R(222, 101, 22, 5, on ? '#9fc0cc' : '#30343a');
    // Perimeter wire around the compound
    _fence(k, 6, 8, 244, 8); _fence(k, 6, 8, 6, 148); _fence(k, 244, 8, 244, 148);
    // Flag
    ln(94, 150, 94, 128, '#cfcfcf', 0.8); R(94, 128, 10, 6, '#2a4a9a'); R(94, 128, 4, 3, '#c03030');
    // Inmates in the yard by day; a guard
    if (on && !breached && hr >= 9 && hr < 17) for (let i = 0; i < 6; i++) {
      const u = (t * 0.03 + i * 0.17) % 1, ang = u * Math.PI * 2 + i;
      _person(k, 196 + Math.cos(ang) * (18 + (i % 3) * 6), 60 + Math.sin(ang) * (16 + (i % 2) * 6), '#ff7a1a');
    }
    if (on) _person(k, 233, 96, '#2a3550');
    // Floodlights
    if (lit) { for (const [x, y] of [[150, 18], [242, 18], [242, 102], [150, 102], [233, 104]]) { dot(x, y, 2, '#fff8d8'); glow(x, y, 34, '255,246,210', 0.22); } }
    // Searchlight sweep from the tower at night
    if (lit) { const a = Math.sin(t * 0.5) * 1.1 - 2.0; ln(233, 104, 233 + Math.cos(a) * 70, 104 + Math.sin(a) * 70, 'rgba(255,250,220,0.15)', 10); }
    // Alarm strobe
    if (breached || (st && st.dark > 0)) { const f = Math.sin(t * (breached ? 10 : 4)) > 0; if (f) { glow(233, 100, 16, breached ? '255,40,30' : '255,170,40', 0.9); glow(64, 108, 12, breached ? '255,40,30' : '255,170,40', 0.7); } }
    if (!on) txt(st && st.dark > 0 && !breached ? 'ON BACKUP' : 'NO POWER', 80, 64, 11, breached ? 'rgba(255,80,60,0.95)' : 'rgba(255,170,70,0.95)');
  }

  function renderPrison(e, px, py, t) {
    // Blackrock Penitentiary — 30×22. A high-security prison: a hexagonal
    // control hub with four radiating cell blocks, a double perimeter fence
    // with a patrol road between, guard towers at the corners and mid-runs,
    // two floodlit yards, a visitor centre and a sally port with a bus.
    const k = _kit(e, px, py, 300, 220), { R, ln, dot, txt, glow } = k, on = !!e.powered;
    const hr = DayNight.hour(), dark = DayNight.darkness(), lit = on && dark > 0.3;
    const st = bld[key(e)], breached = st && st.outFired;
    R(0, 0, 300, 220, '#6e7a5e');
    // Patrol road between the fences
    R(8, 8, 284, 204, '#6a6c70'); R(18, 18, 264, 184, '#8a9478');
    _fence(k, 8, 8, 292, 8); _fence(k, 292, 8, 292, 212); _fence(k, 8, 212, 292, 212); _fence(k, 8, 8, 8, 212);
    _fence(k, 18, 18, 282, 18); _fence(k, 282, 18, 282, 202); _fence(k, 18, 202, 282, 202); _fence(k, 18, 18, 18, 202);
    // patrol jeep on the road
    { const u = (t * 0.02) % 1, per = 2 * (284 + 204), d = u * per; let x, y;
      if (d < 284) { x = 8 + d; y = 13; } else if (d < 488) { x = 287; y = 8 + d - 284; } else if (d < 772) { x = 292 - (d - 488); y = 207; } else { x = 13; y = 212 - (d - 772); }
      R(x - 3, y - 2.5, 6, 5, '#e8e8e0'); if (on) glow(x, y, 5, '255,250,220', lit ? 0.5 : 0); }
    // Yards
    R(30, 30, 70, 60, '#a49c8e'); R(200, 30, 70, 60, '#a49c8e');
    R(40, 40, 30, 22, '#4a7a48'); R(210, 40, 30, 22, '#b86a3c'); ln(225, 40, 225, 62, 'rgba(255,255,255,0.6)', 0.8);
    _fence(k, 30, 30, 100, 30); _fence(k, 30, 90, 100, 90); _fence(k, 30, 30, 30, 90); _fence(k, 100, 30, 100, 90);
    _fence(k, 200, 30, 270, 30); _fence(k, 200, 90, 270, 90); _fence(k, 200, 30, 200, 90); _fence(k, 270, 30, 270, 90);
    // Cell blocks radiating from the hub (cross shape) — blue-grey concrete with orange accent bands
    const blockC = '#9fa6ad', blockS = '#7d848c', band = '#d0782c';
    const winAt = (wx, wy, w, h, i) => R(wx, wy, w, h, on && ((hr >= 19 || hr < 7) ? (i * 13) % 7 !== 0 : (i * 5) % 6 === 0) ? (dark > 0.3 ? '#ffe2a0' : '#e8e0c8') : '#262a32');
    // north & south arms
    R(130, 26, 40, 66, blockC); R(130, 26, 40, 4, '#c0c6cc'); R(130, 50, 40, 3, band);
    R(130, 128, 40, 66, blockC); R(130, 190, 40, 4, blockS); R(130, 166, 40, 3, band);
    for (let i = 0; i < 8; i++) { winAt(134, 32 + i * 7.5, 3, 4, i); winAt(163, 32 + i * 7.5, 3, 4, i + 3); winAt(134, 132 + i * 7.5, 3, 4, i + 5); winAt(163, 132 + i * 7.5, 3, 4, i + 7); }
    // west & east arms
    R(56, 92, 74, 36, blockC); R(56, 92, 74, 4, '#c0c6cc'); R(86, 92, 3, 36, band);
    R(170, 92, 74, 36, blockC); R(170, 124, 74, 4, blockS); R(211, 92, 3, 36, band);
    for (let i = 0; i < 9; i++) { winAt(60 + i * 7.5, 98, 4, 3, i + 2); winAt(60 + i * 7.5, 120, 4, 3, i + 4); winAt(176 + i * 7.5, 98, 4, 3, i + 6); winAt(176 + i * 7.5, 120, 4, 3, i + 1); }
    // Control hub (octagon)
    ctx.fillStyle = '#5c646e'; ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; const x = k.X(150 + Math.cos(a) * 26), y = k.Y(110 + Math.sin(a) * 26); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.closePath(); ctx.fill();
    dot(150, 110, 14, '#3c444e'); dot(150, 110, 9, on ? (breached ? '#ff5040' : '#8ad0e0') : '#262a30');
    if (on) glow(150, 110, 18, breached ? '255,60,40' : '140,210,230', 0.35 + 0.15 * Math.sin(t * 2));
    // Visitor centre and sally port (south)
    R(40, 150, 70, 40, '#b07850'); R(40, 150, 70, 4, '#c89068');
    for (let i = 0; i < 6; i++) R(46 + i * 10, 160, 6, 8, on && hr >= 9 && hr < 17 ? '#f2e6c0' : lit ? '#ffd890' : '#33363c');
    txt('BLACKROCK', 75, 184, 7, '#f6ead6');
    R(200, 150, 70, 40, '#8e9298'); R(212, 162, 46, 28, breached ? '#2a1010' : '#4a4e56');
    for (let i = 0; i < 9; i++) ln(214 + i * 5, 162, 214 + i * 5, 190, '#9aa0a8', 0.8);
    R(214, 196, 30, 10, '#e0a020'); R(216, 198, 26, 3, '#2c3a48');   // transfer bus
    // Guard towers
    const towers = [[18, 18], [282, 18], [18, 202], [282, 202], [150, 18], [150, 202], [18, 110], [282, 110]];
    for (const [x, y] of towers) { R(x - 6, y - 6, 12, 12, '#6a6e76'); R(x - 8, y - 8, 16, 5, '#4a4e56'); R(x - 6, y - 7, 12, 3, on ? '#9fc0cc' : '#30343a'); }
    // Inmates in the yards by day; guards on the towers
    if (on && !breached && hr >= 9 && hr < 16) for (let i = 0; i < 12; i++) {
      const yard = i % 2 ? 235 : 65, u = (t * 0.025 + i * 0.13) % 1, ang = u * Math.PI * 2 + i;
      _person(k, yard + Math.cos(ang) * (16 + (i % 3) * 5), 60 + Math.sin(ang) * (14 + (i % 2) * 5), '#ff7a1a');
    }
    if (on) for (const [x, y] of towers.slice(0, 4)) _person(k, x, y - 2, '#22304a');
    // Floodlights and searchlights
    if (lit) {
      for (const [x, y] of towers) { dot(x, y - 6, 2, '#fff8d8'); glow(x, y, 40, '255,246,210', 0.18); }
      for (let i = 0; i < 4; i++) { const [x, y] = towers[i], a = Math.sin(t * 0.4 + i * 1.7) * 0.7 + Math.atan2(110 - y, 150 - x); ln(x, y, x + Math.cos(a) * 90, y + Math.sin(a) * 90, 'rgba(255,250,220,0.13)', 12); }
    }
    if (breached || (st && st.dark > 0)) { const f = Math.sin(t * (breached ? 10 : 4)) > 0; if (f) for (const [x, y] of towers) glow(x, y - 8, 14, breached ? '255,40,30' : '255,170,40', 0.85); }
    if (!on) txt(st && st.dark > 0 && !breached ? 'ON BACKUP' : 'NO POWER', 150, 114, 13, breached ? 'rgba(255,80,60,0.95)' : 'rgba(255,170,70,0.95)');
  }

  // ── Chatter (citizen_chatter.js) ──────────────────────────────────
  const LINES_NEAR = ['Lock your doors tonight.', 'They say one of them came this way.', "I'm not walking home alone till they catch him.", 'Police cars up and down the street all evening.', 'Kids are staying in today. Just in case.', 'Who lets a jail lose power?', "I heard the sirens. Didn't sleep a wink."];
  const LINES_TOWN = ['Did you hear? There was a breakout.', 'All because the power went out at the jail.', 'Keep an eye out for anyone in orange.', 'The mayor had better sort this out.', 'They should have had a backup feed.'];
  const LINES_DRONE = ['Those drones are sweeping the streets with searchlights.', "There's a drone circling over the block. Must be looking for him."];
  function chatter(e) {
    if (escapees.length) {
      const c = centre(e);
      const near = escapees.some(p => Math.hypot(p.x - c.x, p.y - c.y) < 20);
      const drone = sorties.some(so => Math.hypot(so.cx - c.x, so.cy - c.y) < SEARCH_RADIUS + 6);
      const lines = near ? [...LINES_NEAR, ...(drone ? LINES_DRONE : [])] : [...LINES_TOWN, ...(drone ? LINES_DRONE : [])];
      return { w: near ? 9 : 3, lines };
    }
    if (recentCatch.length) {
      const c = recentCatch[recentCatch.length - 1];
      return { w: 3, lines: [`They caught him near ${c.place}.`, `Police picked one up near ${c.place} last night.`, 'Glad that manhunt is over.', 'Hope they keep the jail lit from now on.'] };
    }
    return null;
  }

  // ── Approval and satisfaction ─────────────────────────────────────
  function approvalPenalty() {
    let p = 0;
    for (const q of escapees) p += q.src === 'prison' ? CFG[T.PRISON].approval : CFG[T.JAIL].approval;
    return Math.min(30, p) + inquiryPenalty;
  }
  function fearFor(e) {
    if (!escapees.length && !fearSpots.length) return 0;
    const c = centre(e); let f = escapees.length ? 3 : 0;
    for (const p of escapees) {
      const d = Math.hypot(p.x - c.x, p.y - c.y), cfg = p.src === 'prison' ? CFG[T.PRISON] : CFG[T.JAIL];
      if (d < 16) f = Math.max(f, 3 + cfg.fear * (1 - d / 16));
    }
    for (const s of fearSpots) { const d = Math.hypot(s.x - c.x, s.y - c.y); if (d < s.r) f += s.pts * (1 - d / s.r); }
    return Math.min(30, f);
  }
  function payMult(e) {
    if (e.type !== T.JAIL && e.type !== T.PRISON) return 1;
    const s = bld[key(e)];
    return s && s.pulledUntil > now() ? 0 : 1;
  }

  // ── Info panel rows ───────────────────────────────────────────────
  function infoRows(e) {
    const cfg = CFG[e.type]; if (!cfg) return [];
    const s = bld[key(e)] || { used: 0, dark: 0 };
    const ch = Math.max(0, 1 - (s.used || 0) / cfg.backup), pct = Math.round(ch * 100);
    const rows = [['Backup batteries', e.powered ? (pct >= 99 ? 'Full' : pct < 1 ? 'Flat, recharging' : `${pct}%, recharging`) : s.outFired ? 'Doors open' : ch > 0 ? `${Math.max(1, pct)}%, draining` : 'Flat: doors failing', e.powered && pct >= 99 ? 'good' : 'bad']];
    const at = escapees.filter(p => p.bld === key(e)).length;
    if (at) rows.push(['At large', `${at} inmate${at === 1 ? '' : 's'}`, 'bad']);
    if (s.probationUntil > now()) rows.push(['Probation', `${((s.probationUntil - now()) / dayLen()).toFixed(1)} days left`, 'bad']);
    if (s.pulledUntil > now()) rows.push(['Contract', `pulled: ${((s.pulledUntil - now()) / dayLen()).toFixed(1)} days`, 'bad']);
    return rows;
  }

  // ── Tick, save, load ──────────────────────────────────────────────
  function tick(dt) {
    if (!(dt > 0)) return;
    // A save loaded mid-hunt: its card again (cards aren't saved).
    if (_sinceLoad === 0 && escapees.length) { for (const k of new Set(escapees.map(p => p.bld))) manhuntCard(k, 'quiet'); _callT = rand(DRONE_DELAY[0], DRONE_DELAY[1]); }
    _sinceLoad += dt;
    tickBuildings(dt);
    tickEscapees(dt);
    tickDispatch(dt);
    tickSorties(dt);
  }
  function save() {
    return {
      v: 1, idSeq: _idSeq, inquiryPenalty,
      bld, fearSpots, recentCatch,
      escapees: escapees.map(p => ({ ...p })),
      sorties: sorties.map(so => ({ ...so, drones: so.drones.map(d => ({ ...d })) })),
    };
  }
  function load(d) {
    reset();
    if (!d) return;
    _idSeq = d.idSeq || 1; inquiryPenalty = d.inquiryPenalty || 0;
    bld = d.bld || {}; fearSpots = d.fearSpots || []; recentCatch = d.recentCatch || [];
    escapees = (d.escapees || []).map(p => ({ ...p }));
    sorties = (d.sorties || []).map(so => ({ ...so, drones: (so.drones || []).map(x => ({ ...x, job: { kind: 'search' } })) }));
    // The dark clock does not carry over a reload: it starts again with the grid.
    for (const k in bld) { bld[k].dark = 0; bld[k].extraT = 0; bld[k].flat = 0; bld[k].rate = 1; bld[k].used = Math.min(bld[k].used || 0, CFG[byKey(k)?.type]?.backup ?? 60); }
  }
  function reset() {
    escapees = []; sorties = []; bld = {}; fearSpots = []; recentCatch = []; inquiryPenalty = 0; _sinceLoad = 0; _idSeq = 1;
    portRest = {}; _callT = Infinity;
    // An old save's MANHUNT panel (gone since 2026-12-24).
    const old = typeof document !== 'undefined' && document.getElementById('prison-panel'); if (old) old.remove();
  }

  return {
    tick, render, renderBuilding, save, load, reset,
    approvalPenalty, fearFor, payMult, chatter, infoRows,
    atLarge: () => escapees.length,
    escapees: () => escapees.map(p => ({ id: p.id, num: p.num, x: +p.x.toFixed(1), y: +p.y.toFixed(1), spotted: p.spotted > 0, capT: +p.capT.toFixed(2), src: p.src })),
    sorties: () => sorties.map(so => ({ cx: so.cx, cy: so.cy, drones: so.drones.map(d => d.state) })),
    status: (e) => { const s = bld[key(e)]; return s ? { ...s } : null; },
    // Dev / tests
    devBreakout(type) { const e = [...EntityRegistry.getByType(type || T.JAIL)][0]; if (!e) return 'none built'; e._everPowered = true; breakout(e, CFG[e.type].first[1]); stateOf(e).outFired = false; return escapees.length; },
    devCatchAll() { while (escapees.length) capture(escapees.length - 1, 'police'); },
    CFG,
  };
})();

// ── The Blender sprites' live layers (render_prison.py -> ind_jl / ind_bkp) ──
// Hooked into the civic renderer's sprite path (_GOV_ART_KEY / _IND_ART_FN in
// render_residential_commercial.js); the painted art above is the fallback.
// Cell and office windows, floodlights and the towers' searchlights after
// dark, inmates in orange in the yards by day, guards, flags, the name; on
// backup the cells drop to amber emergency light and the strobes turn
// amber; in a breakout every strobe flashes red, the patrol cars' light bars
// come on and the yards empty. Blackrock's diesel sets smoke while they carry it.
(function () {
  if (typeof _IND_ART_FN === 'undefined' || typeof _GOV_ART_KEY === 'undefined') return;
  _GOV_ART_KEY[T.JAIL] = 'jl'; _GOV_ART_KEY[T.PRISON] = 'bkp';
  if (typeof IND_TREE_LAYERS !== 'undefined') { IND_TREE_LAYERS.add('jl'); IND_TREE_LAYERS.add('bkp'); }   // canopies over the people
  const ORANGE = '#ff7a1a', GUARD = '#22304a';
  function mode(e) {
    const s = PrisonSystem.status(e), on = !!e.powered;
    const breached = !!(s && (s.outFired || (s.escaped || 0) > (s.caught || 0))), backup = !on && !!s && s.dark > 0 && !breached;
    return { on, breached, backup, lit: on || backup };
  }
  function cells(F, e, L, m, hr, night, t) {
    const { P } = F;
    (L.cells || []).forEach((w, i) => {
      const f = _cmFrac(i * 7.31 + (e.col || 0) * 1.7);
      let c = null;
      if (m.on) c = (hr >= 21 || hr < 6) ? (f > 0.7 ? 'rgba(200,220,255,0.55)' : null)          // lights out: a few night lights
              : night ? (f > 0.12 ? '#ffe2a0' : null) : (f > 0.75 ? 'rgba(255,244,215,0.5)' : null);
      else if (m.backup) c = f > 0.4 ? 'rgba(255,150,60,0.75)' : null;                           // emergency lighting
      else if (m.breached && Math.sin(t * 9 + i) > 0.6) c = 'rgba(255,50,40,0.6)';
      if (c) _indWin(P, w, c);
    });
  }
  function strobes(F, L, m, t, night) {
    if (!(m.breached || m.backup)) return;
    const flash = Math.sin(t * (m.breached ? 10 : 4)) > 0, rgb = m.breached ? '255,40,30' : '255,170,40';
    if (flash) (L.beacon || []).forEach(([x, y, z], k) => { _indGlowAt(F, x, y, z, 1.6, rgb, 0.9); _indGlowAt(F, x, y, z, 0.3, '255,255,255', 0.8); });
    if (m.breached) (L.carlights || []).forEach(([x, y, z], k) => {
      const r = Math.sin(t * 14 + k) > 0;
      _indGlowAt(F, x - 0.4, y, z, 1.0, r ? '255,40,40' : '40,90,255', night ? 0.9 : 0.6);
      _indGlowAt(F, x + 0.4, y, z, 1.0, r ? '40,90,255' : '255,40,40', night ? 0.9 : 0.6);
    });
  }
  function floods(F, L, m, t, night) {
    if (!m.lit || !night) return;
    (L.flood || []).forEach(([x, y, z]) => { _indGlowAt(F, x, y, z, 1.1, '255,250,225', 1); _indGlowAt(F, x, y + 2, 0.1, 8, '255,246,210', m.on ? 0.38 : 0.16); });
    // searchlights sweeping from the towers
    (L.search || []).forEach(([x, y, z], k) => {
      const a = Math.sin(t * 0.35 + k * 1.9) * 1.2 - Math.PI / 2 + (k % 2 ? 0.4 : -0.4), r = 9 + 3 * Math.sin(t * 0.21 + k);
      const gx = x + Math.cos(a) * r, gy = y + Math.sin(a) * r;
      _ioLine(F, [x, y, z], [gx, gy, 0.1], m.breached ? 'rgba(255,240,220,0.4)' : 'rgba(255,250,225,0.28)', 1.6);
      _indGlowAt(F, gx, gy, 0.1, 3.6, '255,250,225', m.breached ? 0.75 : 0.55);
      _indGlowAt(F, x, y, z, 1.0, '255,255,240', 1);
    });
  }
  function yard(F, e, rect, n, m, hr, t, seed) {
    if (!rect || !m.on || m.breached || hr < 9 || hr >= 17) return;
    const [x0, x1, y0, y1] = rect;
    for (let i = 0; i < n; i++) {
      const per = 40 + 20 * _cmFrac(seed + i * 3.1), u = ((t / per) + _cmFrac(seed + i)) % 1, lap = i % 3;
      let x, y;
      if (lap === 0) { const a = u * Math.PI * 2; x = (x0 + x1) / 2 + Math.cos(a) * (x1 - x0) * 0.42; y = (y0 + y1) / 2 + Math.sin(a) * (y1 - y0) * 0.42; }   // laps
      else if (lap === 1) { x = x0 + (x1 - x0) * (0.2 + 0.6 * _cmFrac(seed + i * 5)) + Math.sin(t * 1.3 + i) * 0.6; y = y0 + (y1 - y0) * (0.3 + 0.4 * _cmFrac(seed + i * 9)) + Math.cos(t * 1.1 + i) * 0.5; }   // a game
      else { x = x0 + (x1 - x0) * _cmFrac(seed + i * 13); y = y0 + 0.4 + (y1 - y0 - 0.8) * _cmFrac(seed + i * 17); }   // standing about
      _indPerson(F, x, y, ORANGE, _IND_SKIN[(i + seed) % 6], lap === 1 ? Math.abs(Math.sin(t * 6 + i)) * 0.05 : 0);
    }
  }
  function jlArt(e, px, py, t, L, base) {
    const F = _indStripBegin(e, px, py, base, L); if (!F) return;
    const { P } = F, m = mode(e), hr = DayNight.hour(), night = DayNight.darkness() > 0.3;
    (L.units || []).forEach((w, i) => { const c = m.on ? _govWin(e, i, hr, true, night) : null; if (c) _indWin(P, w, c); });
    cells(F, e, L, m, hr, night, t);
    if (L.door && m.lit) _indWin(P, L.door, night ? '#ffe8b8' : 'rgba(170,200,210,0.5)');
    if (L.frieze) _civText(F, L.frieze, 'COUNTY JAIL', m.lit ? '#f4f0e0' : 'rgba(200,200,190,0.6)');
    if (L.seal && night && m.on) _indGlowAt(F, ...L.seal, 0.9, '255,220,140', 0.35);
    if (L.flag) _govFlag(F, L.flag, t);
    yard(F, e, L.yard, 7, m, hr, t, 11);
    if (m.on) (L.towers || []).forEach(([x, y, z]) => _indPerson(F, x, y - 0.6, GUARD, _IND_SKIN[1], 0));
    floods(F, L, m, t, night);
    strobes(F, L, m, t, night);
    _resLamps(F, L.lamps || [], m.on, night);
    ctx.restore();
  }
  function bkpArt(e, px, py, t, L, base) {
    const F = _indStripBegin(e, px, py, base, L); if (!F) return;
    const { P, M } = F, m = mode(e), hr = DayNight.hour(), night = DayNight.darkness() > 0.3;
    (L.units || []).forEach((w, i) => { const c = m.on ? _govWin(e, i, hr, true, night) : null; if (c) _indWin(P, w, c); });
    cells(F, e, L, m, hr, night, t);
    if (L.door && m.lit) _indWin(P, L.door, night ? '#ffe8b8' : 'rgba(170,200,210,0.5)');
    if (L.frieze) _civText(F, L.frieze, 'BLACKROCK PENITENTIARY', m.lit ? '#f4f0e0' : 'rgba(200,200,190,0.6)');
    (L.flags || []).forEach(([x, y, z, k]) => k ? _resFlag(F, [x, y, z - 0.6], t + k, '#1a2a4a') : _govFlag(F, [x, y, z], t));
    // the control hub glows; red in a breakout
    if (L.hub && m.lit) { const [x, y, z, r] = L.hub; _indGlowAt(F, x, y, z, r * 1.2, m.breached ? '255,60,40' : m.backup ? '255,170,60' : '150,220,240', night ? 0.35 : 0.15); }
    // workshop doors open in working hours
    if (m.on && hr >= 8 && hr < 16) (L.shopdoors || []).forEach(w => _indWin(P, w, night ? '#ffd890' : 'rgba(40,36,30,0.85)'));
    (L.yards || []).forEach((r, k) => yard(F, e, r, 10, m, hr, t, 20 + k * 7));
    if (m.on) (L.towers || []).forEach(([x, y, z]) => _indPerson(F, x, y - 0.6, GUARD, _IND_SKIN[2], 0));
    // the patrol jeep round the road between the fences
    if (L.patrol && (m.on || m.breached)) {
      const [x0, x1, y0, y1] = L.patrol, w = x1 - x0, h = y1 - y0, per = 2 * (w + h), d = ((t * (m.breached ? 4 : 2.2)) % per + per) % per;
      let x, y, deg;
      if (d < w) { x = x0 + d; y = y0; deg = 0; } else if (d < w + h) { x = x1; y = y0 + d - w; deg = 90; } else if (d < 2 * w + h) { x = x1 - (d - w - h); y = y1; deg = 180; } else { x = x0; y = y1 - (d - 2 * w - h); deg = 270; }   // heading as _indCar: 0 = east, 90 = north
      // the back run passes under the north cell block, which reaches the wall:
      // the jeep fades out into it and out again instead of driving over its roof
      const under = deg === 180 ? Math.max(0, Math.min(1, (4.8 - Math.abs(x - (x0 + x1) / 2)) / 1.2)) : 0;
      if (under < 1) {
        const ga = ctx.globalAlpha; ctx.globalAlpha = ga * (1 - under);
        _indCar(F, x, y, deg, 6, false);
        if (night) _indGlowAt(F, x, y, 0.6, 1.2, '255,250,225', 0.35);
        if (m.breached) { const r = Math.sin(t * 14) > 0; _indGlowAt(F, x, y, 1.4, 0.8, r ? '255,40,40' : '40,90,255', 0.8); }
        ctx.globalAlpha = ga;
      }
    }
    // kitchen steam; the diesel sets smoke and glow while they carry the prison
    if (typeof _smokeColumn === 'function') {
      if (m.on) (L.steam || []).forEach(([x, y, z], k) => { const [sx, sy] = P(x, y, z); _smokeColumn(sx, sy, M / 20 * 1.4, t + k * 1.3, '235,235,235', 0.35, 0.8, 'bkps' + k); });
      if (m.backup) (L.diesel || []).forEach(([x, y, z], k) => { const [sx, sy] = P(x, y, z); _smokeColumn(sx, sy, M / 20 * 1.6, t + k * 0.9, '70,68,64', 0.6, 1.0, 'bkpd' + k); _indGlowAt(F, x, y + 0.4, z - 2.4, 1.2, '255,170,60', 0.4 + 0.2 * Math.sin(t * 20 + k)); });
    }
    floods(F, L, m, t, night);
    strobes(F, L, m, t, night);
    _resLamps(F, L.lamps || [], m.on, night);
    ctx.restore();
  }
  _IND_ART_FN.jl = { ready: () => true, draw: jlArt };
  _IND_ART_FN.bkp = { ready: () => typeof _indCarsReady !== 'function' || _indCarsReady(), draw: bkpArt };
})();
