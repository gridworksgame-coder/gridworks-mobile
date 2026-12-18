/* ═══════════════════════════════════════════════════════════════════
   GENERATOR MELTDOWN
   Overdrive has no safety trip. A Fuel Generator at 100% heat or a Coal
   Generator at 100% boiler pressure keeps running (and keeps paying out
   its Overdrive watts), but a meltdown clock starts. Hold it there for
   the def's meltdownSeconds and the generator explodes, wrecking and
   igniting what stands around it and chain-detonating nearby generators
   (LightningDamageSystem.detonateGenerator does the blast itself).

   Easing off the throttle drains the clock again. A powered Throttle
   Governor never lets a generator get here in the first place, which is
   the point of building one.

   ── Reactors: heat past critical, and the point of no return ─────────
   (2026-12-18, Pierce: the point of no return should come from how hot
   the core is against how much time is left.) A reactor's clock is not a
   bare timer. Once critical, its heat (or steam pressure) keeps climbing
   past 100% to OVER_MAX over (150% at the blast), and the clock keeps
   running for as long as it is over 100%, cooled or not. Cooling pulls the
   heat back down at a speed set by how much cooling reaches it (one full
   supply = 1/limit a second, more towers on the line up to COOL_MAX
   times that). It is saved only when the heat is back under 100% before
   the clock runs out. So:
     time needed = (heat − 100%) ÷ cooling speed
     time needed > time left  →  past the point of no return
   Not a hard line: piping in more cooling moves it back. rescue() works it
   out every tick for the plate, the cards and the panels.

   Every countdown is shown in in-game time (fmtGame): the clock runs on
   the sim, so it is game time that passes, at any game speed.
   ═══════════════════════════════════════════════════════════════════ */

const MeltdownSystem = (() => {
  // The clock drains this many times faster than it filled once the level
  // drops back under 100%, so a player who reacts gets out of danger quickly
  // but can't flick back to Overdrive and pick up where they left off.
  const RECOVER_RATE = 1.5;
  // A reactor's heat at the blast, as a share over 100% (0.5 = 150%).
  const OVER_MAX = 0.5;
  // How much faster than one full supply the cooling on a line can pull a
  // critical core down (spare towers piped in).
  const COOL_MAX = 2.5;
  // Under this share of the whole clock to spare, the rescue reads NARROW.
  const NARROW_SHARE = 0.12;

  // Seconds of sim time as in-game time: "36m", "1h 48m". clock = "1:48".
  function fmtGame(secs, clock = false) {
    const hr = typeof DayNight !== 'undefined' ? DayNight.secondsPerGameHour() : 50;
    const m = Math.max(0, Math.ceil((secs || 0) * 60 / hr));
    const h = Math.floor(m / 60), mm = m % 60;
    if (clock) return `${h}:${String(mm).padStart(2, '0')}`;
    return h > 0 ? `${h}h ${String(mm).padStart(2, '0')}m` : `${mm}m`;
  }

  // Generators with a live meltdown clock. Maintained by tick() so the
  // renderer and alarm never scan the registry.
  const _critical = new Set();
  let _alarmAt = 0;     // performance.now() ms of the next alarm blip
  let _lastTickMs = 0;  // last time any generator ticked — silences the alarm while paused

  function _name(gen) {
    return (gen.def?.label || EntityDefs[gen.type]?.label || 'Generator')
         + (gen._num !== undefined ? ` #${gen._num}` : '');
  }
  // Reactors scale by the world's Nuclear Timer setting. An Advanced
  // Reactor never gets less than the countdown song's lead-in (song start →
  // detonation), or the music couldn't start in time to land the drop.
  function limitFor(gen) {
    const base = EntityDefs[gen.type]?.meltdownSeconds || 25;
    if (gen.type !== T.NUCLEARREACTOR && gen.type !== T.ADVREACTOR) return base;
    const secs = base * (typeof Difficulty !== 'undefined' ? Difficulty.nukeTimerMult() : 1);
    if (gen.type === T.ADVREACTOR && typeof ApocalypseSystem !== 'undefined') return Math.max(ApocalypseSystem.DETONATE_AT, secs);
    return secs;
  }
  // A Nuclear Reactor runs the same clock (fed by NuclearSystem's core heat
  // when it runs uncooled), but its way out is cooling, not the throttle,
  // and what it does at zero is in a different league.
  const isReactor = (gen) => gen?.type === T.NUCLEARREACTOR || gen?.type === T.ADVREACTOR;
  function dangerRadius(gen) {
    // Grows when other running reactors sit inside the blast — the warning
    // footprint has to show the cluster-scaled radius, or the player sites a
    // second reactor against a ring that lies about what it will cost them.
    return isReactor(gen) ? LightningDamageSystem.nukeRadiusFor(gen) : LightningDamageSystem.blastRadius(gen);
  }

  // Seconds of meltdown clock on this generator (0 = safe).
  function elapsed(gen) { return gen?._meltdown > 0 ? gen._meltdown : 0; }
  // Seconds left before it goes up, or null when it isn't critical.
  function timeLeft(gen) {
    if (!(gen?._meltdown > 0)) return null;
    // Once the music is carrying a MOX countdown the SONG is the clock, and
    // every readout — the plate over the reactor, its info panel, the
    // full-screen countdown — has to show that one number. The sim clock
    // underneath drifts, and two timers disagreeing by several seconds on
    // the same screen reads as a bug at the worst possible moment.
    if (isDoomsday(gen) && ApocalypseSystem.ownsDetonation()) {
      const l = ApocalypseSystem.timeLeft();
      if (l != null) return l;
    }
    return Math.max(0, limitFor(gen) - gen._meltdown);
  }
  // Seconds of cooling before the clock is fully drained (a reactor: before
  // its heat is back under 100% at the cooling it has now).
  function coolingLeft(gen) {
    if (!(gen?._meltdown > 0)) return 0;
    if (isReactor(gen)) return (gen._over || 0) / coolSpeed(gen);
    return gen._meltdown / RECOVER_RATE;
  }
  function isCritical(gen) {
    if (!gen) return false;
    if (isReactor(gen)) return gen._meltdown > 0 && (gen._over || 0) > 0;
    return gen._meltdownHot === true && gen._meltdown > 0;
  }

  // ── The rescue maths (reactors) ──────────────────────────────────
  // How hard the cooling on this reactor pulls it down: 1 = one full
  // supply, more with spare towers on its line. Steam pressure vents at the
  // one speed. With no cooling at all (fuel rods cut, decay heat turning
  // over) it only sheds heat at PASSIVE_STRENGTH. `potential`: what it
  // would get from a full supply, for the window before any arrives.
  const PASSIVE_STRENGTH = 0.4;
  // What drove it critical (latched while it is: a venting reactor reports
  // 'heat' again once its pressure stops rising).
  const causeOf = (gen) => gen._mdCause || gen._meltdownCause;
  function coolStrength(gen, potential = false) {
    if (causeOf(gen) === 'pressure') return 1;
    if (gen._cooled) return Math.max(1, Math.min(COOL_MAX, gen._coolStrength || 1));
    return potential ? 1 : PASSIVE_STRENGTH;
  }
  const coolSpeed = (gen, potential = false) => coolStrength(gen, potential) / limitFor(gen);
  const heatSpeed = (gen) => OVER_MAX / limitFor(gen);
  // Where a critical reactor stands:
  //   heat     1.0 .. 1 + OVER_MAX
  //   cooling  true while it is being pulled down
  //   left     seconds until the blast
  //   need     seconds of cooling to get it under 100% (at its cooling now,
  //            or one full supply if it has none yet)
  //   window   uncooled: seconds left in which starting cooling still saves it
  //   spare    cooling: seconds it will have to spare (negative = too late)
  //   state    'safe' | 'narrow' | 'lost'
  function rescue(gen) {
    if (!isReactor(gen) || !(gen?._meltdown > 0)) return null;
    const o = gen._over || 0, left = timeLeft(gen) ?? Math.max(0, limitFor(gen) - gen._meltdown);
    const cooling = !gen._meltdownHot;
    const c = coolSpeed(gen, !cooling), a = heatSpeed(gen), L = limitFor(gen);
    const need = o / c;
    let window = null, spare = null, margin;
    if (cooling) { spare = left - need; margin = spare; }
    // Heating x seconds more, then cooled: (o + a·x) / c ≤ left − x.
    else { window = (c * left - o) / (a + c); margin = window; }
    // Uncooled, it can only lose ground: a jump back is the clock changing
    // hands (the countdown song taking over), not a reprieve.
    const state = margin <= 0 || (!cooling && gen._ponrState === 'lost') ? 'lost'
                : margin < NARROW_SHARE * L ? 'narrow' : 'safe';
    return { heat: 1 + o, cooling, left, need, window, spare, state };
  }

  function _centre(gen) {
    const { x, y } = GridManager.tileToWorld(gen.col, gen.row);
    return { wx: x + (gen.width || 1) * TILE / 2, wy: y + (gen.height || 1) * TILE / 2 };
  }

  function _openPanel(gen) {
    if (isReactor(gen)) EntityInfoPanel.open(gen);
    else if (gen.type === T.FUELGEN && typeof FuelGenPanel !== 'undefined') FuelGenPanel.open(gen);
    else if (gen.type === T.COALGENERATOR && typeof CoalGenPanel !== 'undefined') CoalGenPanel.open(gen);
  }

  // An Advanced Reactor is the only thing in the game that can end the
  // run. It gets its own wording, and arming the apocalypse here is what
  // starts the music that the detonation is cut to — see
  // apocalypse_system.js for why the countdown is exactly this long.
  const isDoomsday = (gen) => gen?.type === T.ADVREACTOR && typeof ApocalypseSystem !== 'undefined';

  function _onCritical(gen) {
    const name = _name(gen);
    const secs = fmtGame(limitFor(gen));
    // The window to start cooling from the first moment, at one full supply.
    // Heating from 100% for x, then cooled at one full supply: x = L / (1 + OVER_MAX).
    const win = isReactor(gen) ? fmtGame(limitFor(gen) / (1 + OVER_MAX)) : '';
    if (isDoomsday(gen)) {
      ApocalypseSystem.arm(gen);
      const pressureD = gen._meltdownCause === 'pressure';
      const city = (typeof CityInfo !== 'undefined' && CityInfo.getCityName?.()) || 'the whole city';
      NotificationStack.dismissTag(`reactorheat-${gen.col},${gen.row}`);
      NotificationStack.dismissTag(`reactorpressure-${gen.col},${gen.row}`);
      NotificationStack.push({
        icon: '☢', title: 'MOX CORE CRITICAL',
        message: `${name} is going critical. A MOX core does not just level a neighbourhood; in ${secs} it takes EVERY building you have ever placed, and the run ends. Its heat climbs past 100% until cooling pulls it back; start cooling within about ${win} or it is past saving. `
               + (pressureD
                   ? 'Its steam has nowhere to go; pipe a powered Steam Turbine to its STEAM OUT, or cut its fuel rods NOW.'
                   : 'Get Cryogenic Coolant into its CRYO IN NOW; pipe a Cryogenic Cooling Tower\'s CRYO OUT to it.'),
        color: '#b0ff60', border: '#ff3020', tag: 'meltdown', glow: true, emergency: true,
        onClick: () => { const c = _centre(gen); Camera.recentreOn(c.wx, c.wy); _openPanel(gen); },
      });
      _alarmAt = 0;
      return;
    }
    if (isReactor(gen)) {
      const pressure = gen._meltdownCause === 'pressure';
      NotificationStack.dismissTag(`reactorheat-${gen.col},${gen.row}`);
      NotificationStack.dismissTag(`reactorpressure-${gen.col},${gen.row}`);
      NotificationStack.push({
        icon: '☢', title: 'REACTOR MELTDOWN',
        message: `${name} is going critical. In ${secs} it will level everything within ${dangerRadius(gen)} tiles; start cooling within about ${win} or it is past saving. `
               + (pressure
                   ? 'Its steam has nowhere to go; pipe a powered Steam Turbine to its STEAM OUT, or cut its fuel rods to vent the pressure.'
                   : 'Pipe a working Cooling Tower into its COOL IN. Cutting its fuel rods now only helps if its decay heat turns over before the clock runs out.'),
        color: '#ffd040', border: '#ff3020', tag: 'meltdown', glow: true, emergency: true,
        onClick: () => { const c = _centre(gen); Camera.recentreOn(c.wx, c.wy); _openPanel(gen); },
      });
      _alarmAt = 0;
      return;
    }
    // Hitting critical is what "Overdrive has bitten" means now — it gates
    // the Throttle Governor unlock, so the fix arrives with the problem.
    Progression.noteOverdriveTrip();
    // A fitted governor (GovernorSystem) keeps Overdrive short of critical,
    // so only a generator without one gets here: it can still be fitted.
    NotificationStack.push({
      icon: '🚨',
      title: 'Generator Critical',
      message: `${name} is melting down; ease off Overdrive, or fit it with a Throttle Governor`,
      color: '#ff3020', border: '#a01808',
      tag: 'meltdown', glow: true,
      onClick: () => {
        const c = _centre(gen);
        Camera.recentreOn(c.wx, c.wy);
        _openPanel(gen);
      },
    });
    _alarmAt = 0;   // sound the first blip straight away
  }

  function _onSafe(gen) {
    _critical.delete(gen);
    gen._meltdownHot = false;
    // Pulled back in time — stand the apocalypse down and give the player
    // their soundtrack back.
    if (isDoomsday(gen)) ApocalypseSystem.disarm();
    if (_critical.size === 0) NotificationStack.dismissTag('meltdown');
  }

  // Advance one generator's meltdown clock for this tick. `level` is its
  // heat (fuel) or boiler pressure (coal); `hot` is true while it is burning
  // at or above 100%. Returns true if the generator exploded — the caller
  // must stop ticking it this frame.
  function tick(gen, level, hot, dt) {
    if (dt <= 0) return false;
    _lastTickMs = performance.now();
    if (isReactor(gen)) return _tickReactor(gen, level, hot, dt);

    // A reactor on a contract job site melts down like any other: there is no
    // interlock to catch it, the same countdown runs, and at zero it explodes.
    // What differs is the aftermath, which LightningDamageSystem.detonateNuclear
    // handles: the blast ends the contract with the player liable, and nothing
    // of it follows them home.

    // A MOX core that has already gone critical does not get reprieved by a
    // wobble. `hot` is "core heat is at 100% AND still climbing", and decay
    // heat turning over for a tick makes that flicker false — which drained
    // the clock, fired "pulled back from meltdown", and disarmed the
    // apocalypse mid-countdown (restarting the song each time it flipped
    // back). It also meant a neglected Advanced Reactor could sit at 100%
    // forever and never actually detonate.
    //
    // So for the Advanced Reactor the clock only recovers when the core is
    // genuinely COOLED — which is exactly what its warning tells the player
    // to do. Heat drifting off 100% on its own is not a rescue.
    if (isDoomsday(gen) && gen._meltdown > 0 && !gen._cooled) { hot = true; level = 1; }

    if (hot && level >= 1) {
      // Only announce a fresh emergency, not a climb back over 100% while
      // the clock is still draining from the last one.
      if (!(gen._meltdown > 0)) _onCritical(gen);
      gen._meltdownHot = true;
      gen._meltdown = (gen._meltdown || 0) + dt;
      _critical.add(gen);

      // Sparks and a growing rumble as it gets close.
      const frac = Math.min(1, gen._meltdown / limitFor(gen));
      if (Math.random() < dt * (1.5 + frac * 8)) {
        const { x, y } = GridManager.tileToWorld(gen.col, gen.row);
        const sx = x + Math.random() * (gen.width || 1) * TILE;
        const sy = y + Math.random() * (gen.height || 1) * TILE;
        Particles.spawn(sx, sy, Math.random() < 0.5 ? '#ffb030' : '#ff4010', 3 + (frac * 6 | 0));
      }
      if (frac > 0.7) Camera.shake?.(dt * 14 * (frac - 0.7));

      // Once the music is carrying a MOX countdown, zero is when the song
      // says — the sim clock runs fast at 5x and slow on a laggy tick, and
      // either would land the blast off the drop. Hold it just short and
      // let ApocalypseSystem fire it.
      if (isDoomsday(gen) && ApocalypseSystem.ownsDetonation() && gen._meltdown >= limitFor(gen)) {
        gen._meltdown = limitFor(gen) - 0.01;
        return false;
      }
      if (gen._meltdown >= limitFor(gen)) {
        _onSafe(gen);
        gen._meltdown = 0;
        // A job-site core never ends the run (ApocalypseSystem refuses it
        // there), so an Advanced Reactor on site takes the ordinary blast.
        const _onSite = typeof ContractSystem !== 'undefined' && ContractSystem.isAtSite && ContractSystem.isAtSite();
        if (isDoomsday(gen) && !_onSite) ApocalypseSystem.detonate(gen);
        else if (isReactor(gen)) LightningDamageSystem.detonateNuclear(gen);
        else LightningDamageSystem.detonateGenerator(gen);
        return true;
      }
      return false;
    }

    gen._meltdownHot = false;
    if (gen._meltdown > 0) {
      gen._meltdown = Math.max(0, gen._meltdown - dt * RECOVER_RATE);
      if (gen._meltdown === 0) {
        _onSafe(gen);
        showToast(`✅ ${_name(gen)} pulled back from meltdown`, '#40c060', '#001408', '#0a4020', 'meltdown');
        SFX.meltdownAverted?.();
      }
    }
    return false;
  }


  // A reactor's clock (see the header): its heat climbs past 100% while it
  // is driven, falls at its cooling speed while it is not, and the clock
  // runs the whole time it is over 100%. Saved at 100%, gone at zero.
  function _tickReactor(gen, level, hot, dt) {
    // Anything that put the clock back to nought (a wreck, the apocalypse
    // clearing the core) leaves no heat over either.
    if (!(gen._meltdown > 0)) gen._over = 0;
    // A save from before the heat went past 100%: as if uncooled all along.
    else if (gen._over == null) gen._over = OVER_MAX * Math.min(1, gen._meltdown / limitFor(gen));

    // A MOX core over critical is not reprieved by its heat wobbling for a
    // tick: only real cooling pulls it down (see the note in tick()).
    if (isDoomsday(gen) && gen._over > 0 && !gen._cooled && causeOf(gen) !== 'pressure') hot = true;

    const critical = gen._over > 0;
    if (!critical && !(hot && level >= 1)) { gen._meltdownHot = false; return false; }

    if (!critical) {                         // just gone critical
      gen._meltdown = 0; gen._over = 1e-6;
      gen._ponrState = 'safe';
      _onCritical(gen);
    }
    _critical.add(gen);
    if (hot) gen._mdCause = gen._meltdownCause;
    gen._meltdownHot = !!hot;
    gen._meltdown += dt;
    gen._over = hot ? Math.min(OVER_MAX, gen._over + heatSpeed(gen) * dt)
                    : gen._over - coolSpeed(gen) * dt;

    if (gen._over <= 0) {                    // back under 100%: saved
      gen._over = 0; gen._meltdown = 0;
      _onSafe(gen);
      NotificationStack.dismissTag?.(`ponr-${gen.col},${gen.row}`);
      showToast(`✅ ${_name(gen)} pulled back from meltdown`, '#40c060', '#001408', '#0a4020', 'meltdown');
      SFX.meltdownAverted?.();
      return false;
    }

    if (hot) {
      const frac = Math.min(1, gen._meltdown / limitFor(gen));
      if (Math.random() < dt * (1.5 + frac * 8)) {
        const { x, y } = GridManager.tileToWorld(gen.col, gen.row);
        Particles.spawn(x + Math.random() * (gen.width || 1) * TILE, y + Math.random() * (gen.height || 1) * TILE,
                        Math.random() < 0.5 ? '#ffb030' : '#ff4010', 3 + (frac * 6 | 0));
      }
      if (frac > 0.7) Camera.shake?.(dt * 14 * (frac - 0.7));
    }
    _ponrCards(gen);

    // The song is the clock for a MOX core once it is playing: hold just
    // short and let ApocalypseSystem fire it on the drop.
    if (isDoomsday(gen) && ApocalypseSystem.ownsDetonation() && gen._meltdown >= limitFor(gen)) {
      gen._meltdown = limitFor(gen) - 0.01;
      return false;
    }
    if (gen._meltdown >= limitFor(gen)) {
      _onSafe(gen);
      gen._meltdown = 0; gen._over = 0;
      NotificationStack.dismissTag?.(`ponr-${gen.col},${gen.row}`);
      const _onSite = typeof ContractSystem !== 'undefined' && ContractSystem.isAtSite && ContractSystem.isAtSite();
      if (isDoomsday(gen) && !_onSite) ApocalypseSystem.detonate(gen);
      else LightningDamageSystem.detonateNuclear(gen);
      return true;
    }
    return false;
  }

  // Cards as the rescue changes: once the point of no return is passed, and
  // again if more cooling brings it back within reach.
  function _ponrCards(gen) {
    const r = rescue(gen);
    if (!r) return;
    const was = gen._ponrState || 'safe';
    if (r.state === was) return;
    gen._ponrState = r.state;
    const tag = `ponr-${gen.col},${gen.row}`, name = _name(gen);
    const open = () => { const c = _centre(gen); Camera.recentreOn(c.wx, c.wy); _openPanel(gen); };
    if (r.state === 'lost') {
      NotificationStack.dismissTag?.(tag);
      NotificationStack.push({
        icon: '☢', title: 'POINT OF NO RETURN',
        message: `${name} is too hot to save with the cooling it can get: it needs ${fmtGame(r.need)} of cooling and has ${fmtGame(r.left)}. `
               + (causeOf(gen) === 'pressure' ? 'Evacuate the blast zone.' : 'Only more cooling towers on its line can still pull it back.'),
        color: '#ff5030', border: '#ff3020', tag, glow: true, emergency: true, onClick: open,
      });
      try { SFX.meltdownAlarm?.(0.12, { reactor: true, frac: 1 }); } catch (_e) {}
    } else if (was === 'lost') {
      NotificationStack.dismissTag?.(tag);
      showToast(`☢ ${name} is back within reach: keep it cooling`, '#ffd040', '#1a1000', '#604010', 'meltdown');
    }
  }


  // ── The countdown plate ──────────────────────────────────────────
  // A dark glass card over the building, sized in screen pixels so it reads
  // at any zoom: what is happening, the time to the blast in game time, and
  // for a reactor its heat past 100% on a bar with the point of no return
  // marked, and whether cooling can still save it.
  const PLATE_COL = { safe: '#ffd040', narrow: '#ff9a30', lost: '#ff3a28', cool: '#5fd0ff' };
  function _plate(ctx, gen, cx, top, t, hot, pulse) {
    const u = 1 / Math.max(0.05, Camera.zoom) * Math.max(0.8, Math.min(1.15, Camera.zoom * 1.6));   // ~screen px
    const reactor = isReactor(gen);
    const r = reactor ? rescue(gen) : null;
    const left = timeLeft(gen) ?? Math.max(0, limitFor(gen) - gen._meltdown);
    const state = r ? r.state : 'safe';
    const accent = r && r.cooling && state !== 'lost' ? PLATE_COL.cool : PLATE_COL[state];
    const W = 186 * u, H = (reactor ? 92 : 56) * u, x0 = cx - W / 2, y0 = top - H - 12 * u;
    const blink = state === 'lost' ? pulse : hot ? 0.5 + 0.5 * pulse : 1;

    ctx.save();
    ctx.textBaseline = 'middle';
    // shadow and glass
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.roundRect(x0 + 3 * u, y0 + 4 * u, W, H, 7 * u); ctx.fill();
    const g = ctx.createLinearGradient(0, y0, 0, y0 + H);
    g.addColorStop(0, 'rgba(34,10,6,0.95)'); g.addColorStop(1, 'rgba(12,4,3,0.95)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.roundRect(x0, y0, W, H, 7 * u); ctx.fill();
    ctx.lineWidth = 1.5 * u; ctx.strokeStyle = accent; ctx.globalAlpha = 0.55 + 0.45 * blink;
    ctx.stroke(); ctx.globalAlpha = 1;
    // pointer down to the building
    ctx.fillStyle = 'rgba(12,4,3,0.95)';
    ctx.beginPath(); ctx.moveTo(cx - 7 * u, y0 + H - 0.5 * u); ctx.lineTo(cx + 7 * u, y0 + H - 0.5 * u); ctx.lineTo(cx, y0 + H + 8 * u); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = accent; ctx.beginPath(); ctx.moveTo(cx - 7 * u, y0 + H); ctx.lineTo(cx, y0 + H + 8 * u); ctx.lineTo(cx + 7 * u, y0 + H); ctx.stroke();
    // hazard stripe along the top
    ctx.save();
    ctx.beginPath(); ctx.roundRect(x0, y0, W, 5 * u, [7 * u, 7 * u, 0, 0]); ctx.clip();
    ctx.fillStyle = accent; ctx.fillRect(x0, y0, W, 5 * u);
    ctx.fillStyle = '#1a0805';
    const sh = (t * 18 * u) % (12 * u);
    for (let sx = x0 - 12 * u + sh; sx < x0 + W; sx += 12 * u) { ctx.beginPath(); ctx.moveTo(sx, y0 + 5 * u); ctx.lineTo(sx + 5 * u, y0); ctx.lineTo(sx + 10 * u, y0); ctx.lineTo(sx + 5 * u, y0 + 5 * u); ctx.closePath(); ctx.fill(); }
    ctx.restore();

    const pad = 10 * u;
    // header
    ctx.font = `700 ${9.5 * u}px Orbitron, 'JetBrains Mono', monospace`;
    ctx.textAlign = 'left'; ctx.fillStyle = accent;
    const head = !hot && !reactor ? 'COOLING DOWN'
               : reactor ? (state === 'lost' ? 'POINT OF NO RETURN' : r.cooling ? 'COOLING · STILL CRITICAL' : causeOf(gen) === 'pressure' ? 'STEAM CRITICAL' : 'CORE CRITICAL')
               : 'MELTDOWN';
    ctx.fillText(`☢ ${head}`, x0 + pad, y0 + 15 * u);
    // the time
    ctx.textAlign = 'left';
    ctx.font = `800 ${24 * u}px Orbitron, 'JetBrains Mono', monospace`;
    ctx.fillStyle = state === 'lost' ? (pulse > 0.5 ? '#ff5030' : '#ffd0c0') : '#fff4e8';
    const big = !hot && !reactor ? fmtGame(coolingLeft(gen)) : fmtGame(left);
    ctx.fillText(big, x0 + pad, y0 + 36 * u);
    ctx.font = `600 ${8 * u}px 'JetBrains Mono', monospace`; ctx.fillStyle = 'rgba(255,220,190,0.6)';
    ctx.textAlign = 'right';
    ctx.fillText(!hot && !reactor ? 'TO SAFE' : 'TO DETONATION', x0 + W - pad, y0 + 32 * u);
    ctx.fillStyle = 'rgba(255,220,190,0.4)';
    ctx.fillText('GAME TIME', x0 + W - pad, y0 + 41 * u);

    if (reactor) {
      // heat bar: 100% .. 150%, the point of no return marked where the
      // heat could no longer be pulled back in the time left
      const bx = x0 + pad, by = y0 + 50 * u, bw = W - 2 * pad, bh = 9 * u;
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 4 * u); ctx.fill();
      const f = Math.min(1, (r.heat - 1) / OVER_MAX);
      const hg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      hg.addColorStop(0, '#ffc040'); hg.addColorStop(0.6, '#ff6a20'); hg.addColorStop(1, '#ff2010');
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.roundRect(bx, by, Math.max(bh, bw * f), bh, 4 * u); ctx.fill();
      // the most heat that could still be pulled back in the time left
      const lim = Math.min(1, Math.max(0, r.left * coolSpeed(gen, !r.cooling) / OVER_MAX));
      const mx = bx + bw * lim;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6 * u; ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.moveTo(mx, by - 3 * u); ctx.lineTo(mx, by + bh + 3 * u); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(mx - 3 * u, by - 5 * u); ctx.lineTo(mx + 3 * u, by - 5 * u); ctx.lineTo(mx, by - 1.5 * u); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.font = `700 ${8 * u}px 'JetBrains Mono', monospace`;
      ctx.textAlign = 'left'; ctx.fillStyle = '#ffd8b0';
      ctx.fillText(`${causeOf(gen) === 'pressure' ? 'PRESSURE' : 'HEAT'} ${Math.round(r.heat * 100)}%`, bx, by + bh + 10 * u);
      ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fillText(`NO RETURN ${Math.round((1 + lim * OVER_MAX) * 100)}%`, bx + bw, by + bh + 10 * u);
      // the verdict
      ctx.textAlign = 'left';
      ctx.font = `700 ${8.5 * u}px 'JetBrains Mono', monospace`;
      ctx.fillStyle = state === 'narrow' ? PLATE_COL.narrow : accent;
      const verdict = state === 'lost'
        ? (r.cooling ? `TOO HOT: NEEDS ${fmtGame(r.need)} OF COOLING` : 'TOO HOT TO SAVE')
        : r.cooling ? `SAFE IN ${fmtGame(r.need)} · ${fmtGame(r.spare)} SPARE${state === 'narrow' ? ' · NARROW' : ''}`
        : `COOL WITHIN ${fmtGame(r.window)}${state === 'narrow' ? ' · NARROW' : ''}`;
      ctx.fillText(verdict, bx, y0 + H - 9 * u);
    }
    ctx.restore();
  }

  // Two-tone klaxon, faster as the most advanced clock runs down. Wall-clock
  // driven from render so it keeps an even beat whatever the sim tick rate.
  function _soundAlarm(worstFrac, reactor) {
    const now = performance.now();
    if (now - _lastTickMs > 400) return;   // paused
    if (now < _alarmAt) return;
    // A MOX core gets the deeper klaxon — the ordinary two-tone blip does
    // not carry against the music, and this one is announcing the end of
    // the save rather than a neighbourhood.
    if (typeof ApocalypseSystem !== 'undefined' && ApocalypseSystem.isDramatic()) {
      SFX.doomAlarm?.(0.10 + worstFrac * 0.10);
      _alarmAt = now + (1500 - worstFrac * 1050);
      return;
    }
    // A reactor going sounds the evacuation whoop, a generator the plant
    // klaxon; the worst clock drives how hard either one escalates.
    SFX.meltdownAlarm?.(0.05 + worstFrac * 0.05, { reactor, frac: worstFrac });
    _alarmAt = now + (1100 - worstFrac * 750);
  }

  // World space, drawn under the camera transform after entities: a pulsing
  // red glow over the generator, the blast footprint it will take out, and
  // a countdown plate above it.
  function render(ctx, t) {
    if (_critical.size === 0) return;
    let worst = 0, anyReactor = false;
    for (const gen of [..._critical]) {
      // Demolished or wrecked mid-meltdown — drop it.
      if (gen._lightningDamaged || GridManager.getEntity(gen.col, gen.row) !== gen) { _onSafe(gen); gen._meltdown = 0; gen._over = 0; continue; }
      const limit = limitFor(gen);
      const frac  = Math.min(1, gen._meltdown / limit);
      const hot   = gen._meltdownHot;
      if (hot) { worst = Math.max(worst, frac); anyReactor = anyReactor || isReactor(gen); }

      const { x, y } = GridManager.tileToWorld(gen.col, gen.row);
      const w = (gen.width || 1) * TILE, h = (gen.height || 1) * TILE;
      const cx = x + w / 2, cy = y + h / 2;
      const pulse = 0.5 + 0.5 * Math.sin(t * (4 + frac * 14));
      const rTiles = dangerRadius(gen);
      const r = rTiles * TILE;

      ctx.save();

      // Danger zone: the blast is measured from the footprint's edge, so its
      // true shape is the footprint grown by the radius with rounded corners.
      ctx.globalAlpha = hot ? 0.06 + 0.10 * frac * pulse : 0.04;
      ctx.fillStyle = '#ff2010';
      ctx.beginPath(); ctx.roundRect(x - r, y - r, w + 2 * r, h + 2 * r, r); ctx.fill();
      ctx.globalAlpha = hot ? 0.45 + 0.45 * pulse : 0.3;
      ctx.strokeStyle = '#ff3020';
      ctx.lineWidth = Math.max(1.5, 2.5 / Camera.zoom);
      ctx.setLineDash([10 / Camera.zoom, 7 / Camera.zoom]);
      ctx.lineDashOffset = -t * 30 / Camera.zoom;
      ctx.stroke();
      ctx.setLineDash([]);

      // Heat bloom over the building itself.
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.75);
      g.addColorStop(0, `rgba(255,${hot ? 90 : 150},30,${(0.25 + 0.4 * frac) * (0.6 + 0.4 * pulse)})`);
      g.addColorStop(1, 'rgba(255,40,0,0)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = g;
      ctx.fillRect(cx - w, cy - h, w * 2, h * 2);

      _plate(ctx, gen, cx, y, t, hot, pulse);

      ctx.restore();
    }
    if (worst > 0) _soundAlarm(worst, anyReactor);
  }

  return { tick, render, timeLeft, elapsed, coolingLeft, isCritical, limitFor, rescue, fmtGame, OVER_MAX };
})();
