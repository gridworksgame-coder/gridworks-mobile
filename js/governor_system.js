/* ═══════════════════════════════════════════════════════════════════
   THROTTLE GOVERNOR
   A Watt flyball governor fitted to a Fuel or Coal Generator from its
   panel, like a scrubber (2026-12-04, Pierce: it used to be a 2×2 cabinet
   placed touching the generator). While the generator runs in Overdrive it
   trims the throttle back toward Normal as heat (fuel) or boiler pressure
   (coal) nears 100%, so the generator never goes critical and explodes
   (MeltdownSystem). It is driven off the engine (fuel) or sits on the steam
   line (coal), so it needs no power of its own. Saved as gen._governor;
   drawn on the generator (render_hydro_coal.js / render_oil_nuclear.js,
   with the live flyballs from drawGovernorFly below).
   Cabinets standing in an older save become governors fitted to the
   generators they touched (migrateLegacy).
   ═══════════════════════════════════════════════════════════════════ */

const GovernorSystem = (() => {
  const GOVERNABLE = new Set([T.FUELGEN, T.COALGENERATOR]);
  // Share of the price that comes back when the generator it is fitted to is
  // removed, as for a scrubber: taken from the price actually paid.
  const REFUND_SHARE = 2 / 3;

  function isGovernable(e) { return !!e && GOVERNABLE.has(e.type); }
  function unlocked() { return typeof Progression === 'undefined' || Progression.isUnlocked(T.GOVERNOR); }
  function cost() {
    const list = EntityDefs[T.GOVERNOR].cost;
    const base = typeof Difficulty !== 'undefined' ? Difficulty.price(list) : list;
    return typeof ContractPerks !== 'undefined' ? ContractPerks.priceFor(T.GOVERNOR, base) : base;
  }
  const upkeepEach = () => EntityDefs[T.GOVERNOR].upkeep;

  function fit(gen) {
    if (!isGovernable(gen) || gen._governor || !unlocked()) return false;
    const price = cost();
    if (!Economy.canAfford(price)) {
      showToast(`⚠ A Throttle Governor costs ${formatMoney(price)}`, '#ff6040', '#140800', '#602010');
      return false;
    }
    Economy.spend(price);
    gen._governor = true;
    // Folded into what the generator cost (`_paid`), so removing it refunds
    // part of the governor with it.
    gen._paid = (gen._paid !== undefined ? gen._paid : (gen.def?.cost ?? EntityDefs[gen.type]?.cost ?? 0)) + Math.round(price * REFUND_SHARE);
    SFX.click?.();
    showToast('⚙ Throttle Governor fitted: Overdrive is now safe', '#ffd080', '#140c02', '#604010');
    return true;
  }

  // Upkeep for every fitted governor; Economy adds it to the running costs.
  function upkeep() {
    let n = 0;
    for (const t of GOVERNABLE) for (const e of EntityRegistry.getByType(t)) if (e._governor) n++;
    return n * upkeepEach();
  }

  // Distinct entities accepted by `accept` sharing an edge with e's footprint.
  function _touching(e, accept) {
    const found = new Set();
    const w = e.width || 1, h = e.height || 1;
    const check = (c, r) => {
      const n = GridManager.getEntity(c, r);
      if (n && n !== e && accept(n)) found.add(n);
    };
    for (let c = e.col; c < e.col + w; c++) { check(c, e.row - 1); check(c, e.row + h); }
    for (let r = e.row; r < e.row + h; r++) { check(e.col - 1, r); check(e.col + w, r); }
    return [...found];
  }

  // An older save's cabinets: each becomes a governor fitted to every
  // generator it touched (the first carries its refund share), and one that
  // touched none is sold back at what it cost. Run by SaveSystem once a
  // save's entities are back (its balance already is), and again from each
  // generator tick in case a cabinet came back some other way.
  function migrateLegacy() {
    const old = EntityRegistry.getByType(T.GOVERNOR);
    if (!old.size) return;
    let fitted = 0, refunded = 0;
    for (const g of [...old]) {
      const paid = g._paid !== undefined ? g._paid : EntityDefs[T.GOVERNOR].cost;
      const gens = _touching(g, isGovernable).filter(n => !n._governor);
      gens.forEach((n, i) => {
        n._governor = true; fitted++;
        if (i === 0) n._paid = (n._paid !== undefined ? n._paid : (n.def?.cost ?? EntityDefs[n.type]?.cost ?? 0)) + Math.round(paid * REFUND_SHARE);
      });
      if (!gens.length) { Economy.spend(-paid); refunded += paid; }
      GridManager.removeEntityFootprint(g);
    }
    if (fitted || refunded) showToast(`⚙ Throttle Governors now fit inside the generator: ${fitted} fitted${refunded ? `, ${formatMoney(refunded)} refunded for idle cabinets` : ''}`, '#ffd080', '#140c02', '#604010');
  }

  // The throttle a generator actually runs at this tick. `level` is its heat
  // (fuel) or boiler pressure (coal). Also stamps _governed / _govTrim on the
  // generator for the panels and sprites.
  function effectiveMode(gen, modes, key, level) {
    migrateLegacy();
    gen._governed = !!gen._governor;
    gen._govTrim = 0;
    if (key !== 'overdrive' || !gen._governed) return modes[key];
    const def = EntityDefs[T.GOVERNOR];
    const k = Math.max(0, Math.min(1, (def.trimLimit - level) / (def.trimLimit - def.trimStart)));
    gen._govTrim = 1 - k;
    if (k >= 1) return modes.overdrive;
    const lo = modes.normal, hi = modes.overdrive, out = { ...hi };
    for (const f in hi) {
      if (typeof hi[f] === 'number' && typeof lo[f] === 'number') out[f] = lo[f] + (hi[f] - lo[f]) * k;
    }
    return out;
  }

  // The panel row: the FIT button with its price, or the fitted governor's
  // state and upkeep. Handled by a delegated listener (below), since the
  // generator panels rebuild their body every refresh.
  function panelHtml(gen, throttleKey) {
    if (!isGovernable(gen)) return '';
    if (gen._governor) {
      const trim = gen._govTrim || 0;
      const [txt, col] = throttleKey !== 'overdrive' ? ['Standby', 'var(--text-dim)']
        : trim > 0.02 ? [`Trimming ${Math.round(trim * 100)}%`, '#ffb040']
        : ['Holding', '#60d040'];
      return `
      <div class="sp-row">
        <div class="sp-row-header"><span class="sp-label">⚙ Governor</span><span class="sp-value" style="color:${col}">${txt}</span></div>
        <div class="sp-row-header" style="margin-top:2px"><span class="sp-label" style="font-size:7px">Governor upkeep</span><span class="sp-label" style="color:#ff6040">-$${upkeepEach()}/s</span></div>
      </div>`;
    }
    if (!unlocked()) return '';
    return `
      <div class="sp-row">
        <button data-governor="1" style="width:100%;padding:4px 0;font:inherit;font-size:8px;cursor:pointer;border-radius:3px;border:1px solid #6a5020;background:rgba(255,190,60,0.08);color:#ffd080">FIT THROTTLE GOVERNOR · ${formatMoney(cost())} · SAFE OVERDRIVE · +$${upkeepEach()}/s</button>
      </div>`;
  }

  return { isGovernable, unlocked, cost, fit, upkeep, migrateLegacy, effectiveMode, panelHtml,
    // for a legacy cabinet still standing before migrateLegacy has run
    generatorsFor: g => _touching(g, isGovernable), isActive: g => !!g.powered && !g._lightningDamaged };
})();

// Delegated: the generator panels rebuild their body every refresh, so a
// listener bound to the button itself would be gone by mouseup.
document.addEventListener('pointerdown', ev => {
  const btn = ev.target.closest?.('[data-governor]');
  if (!btn) return;
  const owner = [['coalgen-panel', CoalGenPanel], ['fuelgen-panel', FuelGenPanel]]
    .find(([id, p]) => p.isOpen() && document.getElementById(id)?.contains(btn));
  if (!owner) return;
  ev.preventDefault(); ev.stopPropagation();
  if (GovernorSystem.fit(owner[1].target)) owner[1].tick();
}, true);

// The fitted governor's moving parts, over its rendered standing parts
// (render_coal_water.py / render_fuel.py gov_head): the brass balls on their
// arms swinging round the spindle, the links down to the sliding collar and
// the status lens. P projects metres to screen, M is px per metre; fly is the
// layout's [x, y, z of the arms' pivot, arm length]. `run` 0..1 is how hard the
// engine is turning (0 = stopped), `trim` how hard the governor is easing it.
function drawGovernorFly(P, M, G, t, run, trim, overdrive) {
  const [gx, gy, gz, armL] = G.fly;
  ctx.save();
  // spread: hanging slack when stopped, flung out with speed and harder still while trimming
  const ang = (run > 0 ? 0.55 + 0.25 * run + 0.35 * trim : 0.18);
  const r = Math.sin(ang) * armL, drop = Math.cos(ang) * armL;
  const spin = run > 0 ? t * (overdrive ? 9 : 5) * (0.5 + 0.5 * run) : 0.6;
  // links from mid-arm (half its length) to the collar: it rides at the balls' height, rising as they fly out
  const [hx, hy] = P(gx, gy, gz), [kx, ky] = P(gx, gy, gz - drop);
  const balls = [0, 1].map(i => {
    const a = spin + i * Math.PI;
    return { s: Math.sin(a), p: P(gx + Math.cos(a) * r, gy + Math.sin(a) * r, gz - drop) };
  }).sort((u, v) => v.s - u.s);                                       // the far ball first
  const lw = Math.max(1, 0.035 * M);
  const ball = ([bx, by]) => {
    ctx.strokeStyle = '#b08838'; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(bx, by); ctx.stroke();               // arm
    ctx.strokeStyle = '#8a6a2a'; ctx.lineWidth = lw * 0.8;
    ctx.beginPath(); ctx.moveTo((hx + bx) / 2, (hy + by) / 2); ctx.lineTo(kx, ky); ctx.stroke();   // link to the collar
    const rr = 0.27 * armL * M, g = ctx.createRadialGradient(bx - rr * 0.35, by - rr * 0.4, 0, bx, by, rr);
    g.addColorStop(0, '#fff2c8'); g.addColorStop(0.45, '#e0b048'); g.addColorStop(1, '#5a4010');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bx, by, rr, 0, Math.PI * 2); ctx.fill();
  };
  ball(balls[0].p);
  ctx.fillStyle = '#c8a050'; ctx.fillRect(kx - 0.16 * armL * M, ky - 0.09 * armL * M, 0.32 * armL * M, 0.18 * armL * M);   // sliding collar
  ball(balls[1].p);
  ctx.fillStyle = '#d8b060'; ctx.beginPath(); ctx.arc(hx, hy, 0.05 * M, 0, Math.PI * 2); ctx.fill();
  // status lens: green holding, amber trimming, dark at rest
  const [lx, ly] = P(...G.lamp), rgb = run <= 0 ? null : trim > 0.02 ? '255,176,32' : '64,224,112';
  ctx.fillStyle = rgb ? `rgb(${rgb})` : '#2a2e30'; ctx.beginPath(); ctx.arc(lx, ly, 0.045 * M, 0, Math.PI * 2); ctx.fill();
  if (rgb && typeof _amLed === 'function') _amLed(lx, ly, 0.22 * M, rgb, 0.45);
  ctx.restore();
}

// The same governor in paint, for the generators' painted fallback art (an
// older, smaller footprint, or before the rendered sprites have loaded):
// foot at screen (x, y), S = TILE / 40.
function drawGovernorPainted(x, y, S, t, run, trim, overdrive) {
  const M = 20 * S, TN = Math.tan(Math.PI / 6), P = (mx, my, mz) => [x + mx * M, y - (my + mz * TN) * M];
  const k = 1.4, [hx0] = P(-0.18 * k, 0, 0), [hx1] = P(0.18 * k, 0, 0), [, hy0] = P(0, 0, 0.44 * k), [, hy1] = P(0, 0, 0.08 * k);
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x + 0.3 * M, y + 0.05 * M, 0.4 * M, 0.14 * M, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#26503a'; ctx.fillRect(hx0, hy0, hx1 - hx0, hy1 - hy0);                       // gear housing
  ctx.fillStyle = '#a8843a'; ctx.fillRect(hx0, P(0, 0, 0.38 * k)[1], hx1 - hx0, 0.05 * M);        // brass band
  ctx.strokeStyle = '#a8b0b4'; ctx.lineWidth = Math.max(1, 0.05 * M);
  ctx.beginPath(); ctx.moveTo(x, hy0); ctx.lineTo(...P(0, 0, 1.45 * k)); ctx.stroke();           // spindle
  ctx.restore();
  drawGovernorFly(P, M, { fly: [0, 0, 1.38 * k, 0.55 * k], lamp: [0, -0.2 * k, 0.24 * k] }, t, run, trim, overdrive);
}

// ── Sprite ─────────────────────────────────────────────────────────
// A steel control cabinet on a hazard-marked pad, crowned by a brass
// flyball (Watt) governor: the balls spin while it's working and swing
// further out the harder it's trimming. Conduits run out to each side that
// touches a governed generator, a dial shows the hottest attached
// generator's heat/pressure against its red trip zone, and a lamp gives
// the state at a glance (green holding, amber trimming, red unpowered,
// grey idle).
function renderGovernor(e, px, py, t) {
  if (e.col * TILE !== px || e.row * TILE !== py) return;
  const S = TILE / 40, W = TILE * 2, H = TILE * 2, cx = px + W / 2;

  // Attached generators and the side(s) they touch
  const sides = { N: false, S: false, W: false, E: false };
  let gens = 0, working = 0, trim = 0, level = 0, overdrive = false;
  {
    const seen = new Set();
    const look = (c, r, side) => {
      const n = GridManager.getEntity(c, r);
      if (!n || !GovernorSystem.isGovernable(n)) return;
      sides[side] = true;
      if (seen.has(n)) return;
      seen.add(n); gens++;
      level = Math.max(level, n.type === T.FUELGEN ? (n._fgHeat || 0) : (n._cgPressure || 0));
      // Only a generator that's actually burning gives the governor work.
      const running = n.type === T.FUELGEN
        ? !!n._fuelled && n._fgState !== 'coasting'
        : !!n._fuelled && !!n._hasWater && !!n.powered;
      if (!running) return;
      working++;
      trim  = Math.max(trim, n._govTrim || 0);
      if ((n.type === T.FUELGEN ? n._fgThrottle : n._cgThrottle) === 'overdrive') overdrive = true;
    };
    for (let k = 0; k < 2; k++) {
      look(e.col + k, e.row - 1, 'N'); look(e.col + k, e.row + 2, 'S');
      look(e.col - 1, e.row + k, 'W'); look(e.col + 2, e.row + k, 'E');
    }
  }
  const powered = !!e.powered && !e._lightningDamaged;
  const active  = powered && working > 0;   // spins / flows only while governing a running generator
  const trimming = active && overdrive && trim > 0.02;
  if (typeof _opsOK !== 'undefined' && _opsOK(e, 'gov', 2, 2, ['gov_base'])) return _govArt(e, px, py, t, { sides, gens, trim, level, overdrive, powered, active, trimming });   // rendered (below)

  ctx.save();

  // ── Pad ──
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.roundRect(px + 5*S, py + 6*S, W - 8*S, H - 8*S, 4*S); ctx.fill();
  ctx.fillStyle = '#44474a';
  ctx.beginPath(); ctx.roundRect(px + 3*S, py + 3*S, W - 6*S, H - 6*S, 4*S); ctx.fill();
  ctx.strokeStyle = '#26282a'; ctx.lineWidth = S; ctx.stroke();
  // hazard chevrons in the corners
  ctx.fillStyle = '#e0b020';
  for (const [hx, hy, sx, sy] of [[px + 3*S, py + 3*S, 1, 1], [px + W - 3*S, py + 3*S, -1, 1], [px + 3*S, py + H - 3*S, 1, -1], [px + W - 3*S, py + H - 3*S, -1, -1]]) {
    for (let k = 0; k < 2; k++) {
      const o = (2 + k*4) * S;
      ctx.beginPath();
      ctx.moveTo(hx + sx*o, hy); ctx.lineTo(hx + sx*(o + 2.2*S), hy);
      ctx.lineTo(hx, hy + sy*(o + 2.2*S)); ctx.lineTo(hx, hy + sy*o);
      ctx.closePath(); ctx.fill();
    }
  }

  // ── Conduits out to attached generators ──
  const kx = px + 12*S, ky = py + 12*S, kw = W - 24*S, kh = H - 22*S;
  const conduit = (x1, y1, x2, y2) => {
    ctx.lineCap = 'butt';
    ctx.strokeStyle = '#1a1c1e'; ctx.lineWidth = 6*S;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = '#6a6e72'; ctx.lineWidth = 4*S; ctx.stroke();
    if (active) {
      ctx.strokeStyle = trimming ? 'rgba(255,190,80,0.95)' : 'rgba(120,230,255,0.9)';
      ctx.lineWidth = 1.5*S; ctx.setLineDash([2.5*S, 3*S]); ctx.lineDashOffset = -t*14*S;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.setLineDash([]); ctx.lineDashOffset = 0;
    }
    ctx.fillStyle = '#8a8e92';
    ctx.beginPath(); ctx.arc(x2, y2, 2.4*S, 0, Math.PI*2); ctx.fill();
  };
  if (sides.N) conduit(cx, ky, cx, py + 1*S);
  if (sides.S) conduit(cx, ky + kh, cx, py + H - 1*S);
  if (sides.W) conduit(kx, py + H/2, px + 1*S, py + H/2);
  if (sides.E) conduit(kx + kw, py + H/2, px + W - 1*S, py + H/2);

  // ── Cabinet ──
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.roundRect(kx + 3*S, ky + 4*S, kw, kh, 3*S); ctx.fill();
  ctx.fillStyle = '#56606a';
  ctx.beginPath(); ctx.roundRect(kx, ky, kw, kh, 3*S); ctx.fill();
  ctx.fillStyle = '#6c7680'; ctx.fillRect(kx + 1.5*S, ky + 1.5*S, kw*0.5 - 2*S, kh - 3*S);   // lit door leaf
  ctx.strokeStyle = '#1a1e24'; ctx.lineWidth = S;
  ctx.beginPath(); ctx.roundRect(kx, ky, kw, kh, 3*S); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, ky + 2*S); ctx.lineTo(cx, ky + kh - 2*S); ctx.stroke();   // door seam
  ctx.strokeStyle = 'rgba(20,24,28,0.6)'; ctx.lineWidth = 0.8*S;
  for (let v = 0; v < 3; v++) {                                                            // vent louvres
    const vy = ky + kh - 5*S - v*2.4*S;
    ctx.beginPath(); ctx.moveTo(kx + kw*0.58, vy); ctx.lineTo(kx + kw - 3*S, vy); ctx.stroke();
  }

  // ── Heat / pressure dial ──
  const dx = kx + kw*0.27, dy = ky + kh - 6.5*S, dr = 4.6*S;
  ctx.fillStyle = '#ece6d6'; ctx.beginPath(); ctx.arc(dx, dy, dr, 0, Math.PI*2); ctx.fill();
  ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 0.8*S; ctx.stroke();
  const a0 = Math.PI*0.75, span = Math.PI*1.5;
  ctx.strokeStyle = '#d03020'; ctx.lineWidth = 1.4*S;
  ctx.beginPath(); ctx.arc(dx, dy, dr - 1.2*S, a0 + span*0.8, a0 + span); ctx.stroke();   // trip zone from 80%
  const na = a0 + span*Math.min(1, gens ? level : 0);
  ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 0.9*S;
  ctx.beginPath(); ctx.moveTo(dx, dy); ctx.lineTo(dx + Math.cos(na)*(dr - 1.2*S), dy + Math.sin(na)*(dr - 1.2*S)); ctx.stroke();

  // ── Status lamp ──
  const lx = kx + kw*0.78, ly = ky + 5*S;
  const lamp = !gens ? '#5a5e62' : !powered ? (Math.sin(t*4) > 0 ? '#e03020' : '#601810') : trimming ? '#ffb020' : '#40e070';
  if (gens && (powered || Math.sin(t*4) > 0)) {
    ctx.fillStyle = lamp; ctx.globalAlpha = 0.3;
    ctx.beginPath(); ctx.arc(lx, ly, 4*S, 0, Math.PI*2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = lamp; ctx.beginPath(); ctx.arc(lx, ly, 1.8*S, 0, Math.PI*2); ctx.fill();

  // ── Flyball governor ──
  const sx = cx, sy = ky + kh*0.40;
  const spin   = active ? t * (overdrive ? 7 : 3) : 0.7;
  const spread = (6.5 + (active ? 2 + trim*5 : 0)) * S;
  ctx.fillStyle = '#2a2e34'; ctx.beginPath(); ctx.arc(sx, sy, spread + 2*S, 0, Math.PI*2); ctx.fill();   // base plate
  ctx.strokeStyle = '#8a7040'; ctx.lineWidth = 0.8*S;
  ctx.beginPath(); ctx.arc(sx, sy, spread + 2*S, 0, Math.PI*2); ctx.stroke();
  for (let i = 0; i < 2; i++) {
    const a = spin + i*Math.PI;
    const bx = sx + Math.cos(a)*spread, by = sy + Math.sin(a)*spread*0.85;
    ctx.strokeStyle = '#b08838'; ctx.lineWidth = 1.2*S;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(bx, by); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(bx + 1*S, by + 1.4*S, 3*S, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = powered ? '#e0b048' : '#8a7040'; ctx.beginPath(); ctx.arc(bx, by, 3*S, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = 'rgba(255,245,210,0.7)'; ctx.beginPath(); ctx.arc(bx - 0.9*S, by - 1*S, 1*S, 0, Math.PI*2); ctx.fill();
  }
  ctx.fillStyle = '#3a3e44'; ctx.beginPath(); ctx.arc(sx, sy, 2.4*S, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle = '#c8a050'; ctx.beginPath(); ctx.arc(sx, sy, 1*S, 0, Math.PI*2); ctx.fill();

  ctx.restore();
}


// The rendered governor (scripts/render_ops.py gov): cabinet, pad and the
// flyball's spindle are the sprite; the conduits, dial needle, lamp and the
// spinning balls are drawn here.
function _govArt(e, px, py, t, g) {
  const L = OPS_LAYOUT.gov, F = _anFrame(e, px, py), { P, M } = F, W = F.W, H = F.H, S = TILE / 40, TN = Math.tan(Math.PI / 6);
  ctx.save();
  // conduits out to the attached generators (under the cabinet)
  const [ccx, ccy] = P(0, -0.2, 0.25);
  const conduit = (x2, y2) => {
    ctx.lineCap = 'butt'; ctx.strokeStyle = '#1a1c1e'; ctx.lineWidth = 6 * S; ctx.beginPath(); ctx.moveTo(ccx, ccy); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = '#6a6e72'; ctx.lineWidth = 4 * S; ctx.stroke();
    if (g.active) { ctx.strokeStyle = g.trimming ? 'rgba(255,190,80,0.95)' : 'rgba(120,230,255,0.9)'; ctx.lineWidth = 1.5 * S; ctx.setLineDash([2.5 * S, 3 * S]); ctx.lineDashOffset = -t * 14 * S;
      ctx.beginPath(); ctx.moveTo(ccx, ccy); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0; }
  };
  if (g.sides.N) conduit(ccx, py + 1 * S);
  if (g.sides.S) conduit(ccx, py + H - 1 * S);
  if (g.sides.W) conduit(px + 1 * S, ccy);
  if (g.sides.E) conduit(px + W - 1 * S, ccy);
  F.draw(AdvNukeArt.get('gov_base'), L.rect);
  // dial needle on the cabinet face (the face is upright: its circle is squashed)
  { const [x, y, z, r] = L.dial, [dx, dy] = P(x, y, z), a0 = Math.PI * 0.75, span = Math.PI * 1.5, rx = r * M, ry = r * M * TN * 1.6;
    ctx.strokeStyle = '#d03020'; ctx.lineWidth = Math.max(1, 0.05 * M); ctx.beginPath(); ctx.ellipse(dx, dy, rx * 0.85, ry * 0.85, 0, a0 + span * 0.8, a0 + span); ctx.stroke();
    const na = a0 + span * Math.min(1, g.gens ? g.level : 0);
    ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = Math.max(0.8, 0.035 * M); ctx.beginPath(); ctx.moveTo(dx, dy); ctx.lineTo(dx + Math.cos(na) * rx * 0.85, dy + Math.sin(na) * ry * 0.85); ctx.stroke(); }
  { const [lx, ly] = P(...L.lamp), rgb = !g.gens ? null : !g.powered ? (Math.sin(t * 4) > 0 ? '224,48,32' : null) : g.trimming ? '255,176,32' : '64,224,112';
    ctx.fillStyle = rgb ? `rgb(${rgb})` : '#5a5e62'; ctx.beginPath(); ctx.arc(lx, ly, 0.08 * M, 0, Math.PI * 2); ctx.fill();
    if (rgb) _amLed(lx, ly, 0.3 * M, rgb, 0.5); }
  // flyballs on their arms, flung further out the harder it's trimming
  { const [gx, gy, gz, armL] = L.fly, spin = g.active ? t * (g.overdrive ? 7 : 3) : 0.7, spread = 0.3 + (g.active ? 0.12 + g.trim * 0.25 : 0);
    const drop = Math.sqrt(Math.max(0.05, 0.36 - spread * spread)), [hx, hy] = P(gx, gy, gz);
    const balls = [0, 1].map(i => { const a = spin + i * Math.PI; return { a, p: P(gx + Math.cos(a) * spread, gy + Math.sin(a) * spread, gz - drop) }; })
      .sort((u, v) => Math.sin(v.a) - Math.sin(u.a));
    balls.forEach(({ p: [bx, by] }) => {
      ctx.strokeStyle = '#b08838'; ctx.lineWidth = Math.max(1, 0.04 * M); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(bx, by); ctx.stroke();
      const r = 0.13 * M, bg = ctx.createRadialGradient(bx - r * 0.35, by - r * 0.35, 0, bx, by, r);
      bg.addColorStop(0, g.powered ? '#fff0c0' : '#b0a070'); bg.addColorStop(0.45, g.powered ? '#e0b048' : '#8a7040'); bg.addColorStop(1, '#5a4010');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillStyle = '#c8a050'; ctx.beginPath(); ctx.arc(hx, hy, 0.06 * M, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
