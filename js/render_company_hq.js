/* ═══════════════════════════════════════════════════════════════════
   COMPANY HEADQUARTERS (40×32)
   The player's own head office, a gift from the city's government for
   lighting the Advanced Fusion Reactor (CompanyHQ, GovernmentSystem).
   Authored at 1600×1280 units (_nKit, 40 a tile) and scaled to the
   footprint. Like the other landmarks the ground is seen from above and
   the buildings in elevation, rising up the sprite.

   From the back: a solar garden and the campus's own switchyard, then
   three glass towers on a shared podium. The middle one steps back three
   times to a lattice crown and a spire, carries the company's bolt emblem
   near the top, and has a pair of plasma rings turning round the spire (the
   stellarator that earned it). Skybridges join the flanking towers to it.
   The podium has the company's name in lights and a ticker. In front: the
   forecourt with the emblem inlaid in a ring fountain, two reflecting
   pools, flags, a plasma arch over the steps, and the boulevard. To the
   sides, the fleet yard and a helipad.

   The towers are the company's dashboard, and every figure on them is the
   live one (_hqStats): the main tower's media wall shows what the grid is
   generating right now, against demand, over the last minute; the west
   tower shows what that generation is made of; the east tower the city it
   serves. The ring round the emblem is a load gauge, and the ticker reads
   the same numbers out.

   Until CompanyHQ has revealed it the whole plot is blacked out: only the
   massing shows, black on black, behind a hoarding.
   ═══════════════════════════════════════════════════════════════════ */

// The towers and podium as plain boxes [x, y, w, h]: what shows under wraps.
const _HQ_MASS = [
  [290, 838, 1020, 122],                                   // podium
  [650, 540, 300, 300], [680, 330, 240, 210], [708, 190, 184, 140],   // main tower
  [340, 520, 200, 320], [362, 420, 156, 100],              // west tower
  [1060, 560, 200, 280], [1082, 470, 156, 90],             // east tower
  [540, 640, 110, 22], [950, 690, 110, 22],                // skybridges
];
const _HQ_CROWN = [[712, 190], [888, 190], [848, 118], [752, 118]];
const _HQ_BOLT  = [[6, -30], [-16, 4], [-2, 4], [-8, 30], [16, -6], [2, -6]];

// What the screens show, gathered at most twice a second however often the
// sprite is drawn. The mix is PowerNetwork's own per-source record of what
// it summed this tick, grouped the way a visitor would read it.
let _hqStat = null, _hqStatAt = -1e9, _hqGroups = null;
function _hqStats() {
  const now = performance.now();
  if (_hqStat && now - _hqStatAt < 500) return _hqStat;
  _hqStatAt = now;
  if (!_hqGroups) {
    const G = { wind: ['WIND', '#8fe0ff'], solar: ['SOLAR', '#ffd84a'], hydro: ['HYDRO', '#4a9cff'], geo: ['GEOTHERMAL', '#ff8a4a'],
                fossil: ['COAL & OIL', '#b09a86'], steam: ['REACTOR STEAM', '#7dffa8'], fusion: ['FUSION DIRECT', '#ff8ae0'], storage: ['STORAGE', '#b8c2d0'] };
    _hqGroups = new Map();
    const put = (g, ...types) => { for (const ty of types) if (ty !== undefined) _hqGroups.set(ty, G[g]); };
    put('wind', T.WIND, T.WIND2, T.WIND3); put('solar', T.SOLAR, T.SOLAR2, T.SOLAR3);
    put('hydro', T.HYDROGENERATOR, T.HYDROTURBINE); put('geo', T.GEOTURBINE);
    put('fossil', T.BIOFUELGEN, T.COALGENERATOR, T.FUELGEN);
    put('steam', T.STEAMTURBINE, T.STEAMTURBINE2); put('fusion', T.MHDRING); put('storage', 'storage');
  }
  const ps = (typeof PowerNetwork !== 'undefined' && PowerNetwork.stats) || {};
  const gen = ps.totalGenerated || 0, con = ps.totalConsumed || 0;
  const sums = new Map();
  let total = 0;
  for (const net of (ps.genSources || [])) {
    if (!net.sources || !net.sources.forEach) continue;
    net.sources.forEach((src, key) => {
      const g = _hqGroups.get(key);
      if (!g || !(src.w > 0)) return;
      sums.set(g, (sums.get(g) || 0) + src.w); total += src.w;
    });
  }
  const mix = [...sums].map(([g, w]) => ({ label: g[0], col: g[1], share: w / total })).sort((a, b) => b.share - a.share).slice(0, 6);
  let pop = 0;
  for (const ty of [T.HOUSE, T.COMMERCIAL, T.INDUSTRIAL]) for (const b of EntityRegistry.getByType(ty)) if (b.fromRequest) pop += (b._population || 0);
  const n = v => Math.round(v).toLocaleString('en-US');
  _hqStat = {
    gen, con, mix, pop,
    load: gen > 0 ? Math.min(1, con / gen) : 0,
    reserve: gen > 0 ? Math.round((gen - con) / gen * 100) : 0,
    hist: (typeof PowerHistory !== 'undefined' && PowerHistory.samples) || [],
    rows: [
      ['POPULATION', n(pop)],
      ['CUSTOMERS LIT', `${n(ps.poweredCount || 0)} / ${n(ps.totalConsumers || 0)}`],
      ['INCOME', `$${n((typeof Economy !== 'undefined' && Economy.income) || 0)}/s`],
      ['APPROVAL', `${typeof GovernmentSystem !== 'undefined' ? GovernmentSystem.getApproval() : 0}%`],
      ['CITY SCORE', typeof CityScore !== 'undefined' ? String(Math.round(CityScore.score || 0)) : '—'],
      ['DAY', n(DayNight.day())],
    ],
  };
  return _hqStat;
}

/* ── The HQ rendered in Blender ──────────────────────────────────────────
   scripts/render_hq.py builds the campus in metres (origin the plot's centre,
   x east, y north, z up; 1 tile = 2 m) and renders it with every other
   building's camera: hq_base.png by day, and hq_lit.png, only the glass that
   lights up at night (office bays, lobby, atria, sky lobby, crown,
   skybridges). Everything that moves or shows data stays live and is placed
   from HQ_LAYOUT (the script's hq_layout.json, re-pasted after a re-render):
   the three media walls, the ticker and the name, the emblem and its load
   gauge, the crown's core, the plasma on the spire, beacons, risers, lifts,
   floodlights, fountains, flags, the helicopter's rotor, the switchyard,
   people and traffic. Lights and screens are queued above the night overlay
   (IndNightLights) so the HQ glows at night.

   Anything on a facade is drawn in that face's plane (onFace): x along the
   face, heights foreshortened by tan 30 deg exactly as the model's are, so
   lettering and charts sit on the glass instead of floating flat in front
   of it. Things lying on the ground (the helipad, the fountain's emblem, the
   traffic) are drawn true, as the ground is in this view.
   Until the images load (or with image fills off, ghosted, or another size)
   the painted HQ below draws. */
const HQ_LAYOUT = {"roads":{"boulevard":[-27.3,-29.9],"lanes":[-29.25,-28.0],"drives":[-30.4,30.4]},"solar":[[-22.8,26.75,1.0],[-22.8,24.4,1.0],[-22.8,22.05,1.0],[-22.8,19.7,1.0],[-22.8,17.35,1.0],[-22.8,15.0,1.0]],"trafoLeds":[[13.1,16.94,0.6],[19.5,16.94,0.6],[25.9,16.94,0.6]],"bus":[[8.6,27.2,26.4,5.2],[8.6,27.2,23.2,5.2]],"trucks":[[-26.15,0.55],[-26.15,-1.75],[-26.15,-4.05],[-26.15,-6.35],[-26.15,-8.65],[-26.15,-10.95]],"heli":[26.1,-2.5,2.1,3.2],"pad":[26.1,-2.5,0.42,2.25],"pools":[[-26.9,-10.9,-24.5,-19.0,0.44],[10.9,26.9,-24.5,-19.0,0.44]],"fountain":[0.0,-21.9,0.68,2.9,4.5,0.49],"strips":[[-5.3,-27.2,-17.2,0.14],[5.3,-27.2,-17.2,0.14]],"lamps":[[-27.5,-17.2,4.35],[-7.5,-17.2,4.35],[7.5,-17.2,4.35],[27.5,-17.2,4.35],[-27.5,-26.2,4.35],[-7.5,-26.2,4.35],[7.5,-26.2,4.35],[27.5,-26.2,4.35]],"flags":[[-26.9,-26.9,6.9],[-22.1,-26.9,6.9],[-17.3,-26.9,6.9],[-12.5,-26.9,6.9],[-7.7,-26.9,6.9],[7.7,-26.9,6.9],[12.5,-26.9,6.9],[17.3,-26.9,6.9],[22.1,-26.9,6.9],[26.9,-26.9,6.9]],"pylons":[[-6.4,-20.3,4.35],[6.4,-20.3,4.35]],"name":[-13.2,13.2,-16.27,4.1,5.85],"ticker":[-25.3,25.3,-16.33,6.35,7.0],"doors":[-4.2,4.2,-16.1,0.1,2.9],"podium":[-25.5,25.5,-16.0,4.0,7.2],"lobby":[[-24.0,-16.1,1.6],[-21.0,-16.1,1.6],[-18.0,-16.1,1.6],[-15.0,-16.1,1.6],[-12.0,-16.1,1.6],[-9.0,-16.1,1.6],[-6.0,-16.1,1.6],[6.0,-16.1,1.6],[9.0,-16.1,1.6],[12.0,-16.1,1.6],[15.0,-16.1,1.6],[18.0,-16.1,1.6],[21.0,-16.1,1.6],[24.0,-16.1,1.6]],"wallW":[-20.6,-13.4,-12.39,15.0,35.0],"beaconW":[-17.0,-7.0,51.6],"wallE":[13.4,20.6,-12.39,15.0,32.0],"beaconE":[15.0,-6.5,49.35],"wallM":[-6.6,6.6,-13.64,16.0,42.0],"skyLobby":[-6.3,6.3,-11.07,61.85,64.6],"spine":[[-0.75,0.75,-11.11,58.4,72.0],[-0.75,0.75,-9.11,74.0,84.0]],"emblem":[0.0,-9.45,79.0,2.6],"risers":[[-22.0,-12.0,7.2,44.0],[-12.0,-12.0,7.2,44.0],[12.0,-12.0,7.2,40.0],[22.0,-12.0,7.2,40.0],[-8.0,-13.0,7.2,56.0],[8.0,-13.0,7.2,56.0],[-6.4,-11.0,58.4,72.0],[6.4,-11.0,58.4,72.0],[-5.0,-9.0,74.0,84.0],[5.0,-9.0,74.0,84.0]],"core":[0.0,-8.4,87.75],"crown":[[[-5.2,-9.2,84.0],[5.2,-9.2,84.0],[5.2,-2.8,84.0],[-5.2,-2.8,84.0]],[[-2.2,-7.2,91.5],[2.2,-7.2,91.5],[2.2,-4.6,91.5],[-2.2,-4.6,91.5]]],"spire":[0.0,-5.9,92.3,102.5,3.4],"beaconM":[0.0,-5.9,102.6],"bridges":[[-12.0,-8.0,-9.05,28.0,30.4],[8.0,12.0,-10.05,24.0,26.4]],"floods":[[-23.5,-15.2,7.8],[-12.0,-15.2,7.8],[12.0,-15.2,7.8],[23.5,-15.2,7.8]],"masses":[[-25.5,25.5,-16.0,8.446],[-22.0,-12.0,-12.0,27.156],[12.0,22.0,-12.0,23.269],[-8.0,8.0,-13.0,33.332],[-6.4,6.4,-11.0,40.569],[-5.0,5.0,-9.0,49.828]],"rect":[-40.3,40.3,-32.3,55.478],"litRect":[-40.3,40.3,-32.3,55.478]};   // from render_hq.py ("blender stuff"/hq_layout.json)
const HqArt = (() => {
  const ims = new Map();
  function get(name) {
    let im = ims.get(name);
    if (!im) { im = new Image(); im._bad = false; im.onerror = () => { im._bad = true; }; im.src = `img/${name}.png`; ims.set(name, im); }
    return !im._bad && im.complete && im.naturalWidth ? im : null;
  }
  return { get };
})();
let _hqVeilCv = null;
// The base sprite blacked out, for the plot under wraps (no read-back). The
// art has its grounds painted in, so a flat silhouette of it was one black
// rectangle, with old box outlines on it (2026-12-04). Instead the real model
// is dimmed nearly to black and cooled, so its towers, crown and spire read
// as dark shapes and the reveal shows the same building lit.
function _hqVeil(base) {
  if (_hqVeilCv) return _hqVeilCv;
  const c = document.createElement('canvas'); c.width = base.naturalWidth; c.height = base.naturalHeight;
  const g = c.getContext('2d');
  g.filter = 'grayscale(1) brightness(0.32) contrast(1.35)';
  g.drawImage(base, 0, 0);
  g.filter = 'none';
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = 'rgba(6,12,24,0.55)'; g.fillRect(0, 0, c.width, c.height);
  return (_hqVeilCv = c);
}
// Where the drawn building stands, in world pixels: the 3D art reaches well
// above its plot (the towers rise up the sprite), so the reveal scene frames
// and lights this rather than the plot. Null when the flat fallback draws it
// (art not loaded, or image fills off): that one fills its plot.
function hqVisualBox(e) {
  const L = typeof HQ_LAYOUT !== 'undefined' ? HQ_LAYOUT : null;
  if (!L || (typeof _imageFillsOff !== 'undefined' && _imageFillsOff)) return null;
  if ((e.width || 40) !== 40 || (e.height || 32) !== 32 || typeof HqArt === 'undefined' || !HqArt.get('hq_base')) return null;
  const W = 40 * TILE, H = 32 * TILE, cx = e.col * TILE + W / 2, cy = e.row * TILE + H / 2;
  const M = 20 * (TILE / 40), TN = Math.tan(Math.PI / 6);
  const P = (x, y, z = 0) => ({ x: cx + x * M, y: cy - (y + z * TN) * M });
  const top = P(...L.beaconM), foot = P(0, L.podium[2], 0), r = L.rect;
  return { x0: cx + r[0] * M, x1: cx + r[1] * M, y0: cy - r[3] * M, y1: cy - r[2] * M,
           crown: top, mid: { x: cx, y: (top.y + foot.y) / 2 } };
}
const _HQ_FLAGCOL = ['#f0c040', '#1e6a9a'];
const _hqLiftCycles = [];   // each lift car's trip cycle, made once (see drawLifts)
function _hqArt(e, px, py, t, v) {
  const L = HQ_LAYOUT;
  if (!L || (typeof _imageFillsOff !== 'undefined' && _imageFillsOff)) return false;
  if ((e.width || 40) !== 40 || (e.height || 32) !== 32) return false;
  const base = HqArt.get('hq_base'), litIm = HqArt.get('hq_lit');
  if (!base || !litIm) return false;
  const W = 40 * TILE, H = 32 * TILE, cx = px + W / 2, cy = py + H / 2;
  const M = 20 * (TILE / 40), TN = Math.tan(Math.PI / 6);
  const P = (x, y, z = 0) => [cx + x * M, cy - (y + z * TN) * M];
  const img = (im, r) => ctx.drawImage(im, cx + r[0] * M, cy - r[3] * M, (r[1] - r[0]) * M, (r[3] - r[2]) * M);
  const S = SplitPhase.wantStatic(), A = SplitPhase.wantOver();
  const zoom = Camera.zoom, detail = zoom > 0.3, fine = zoom > 0.55;

  // ── Under wraps: the real model, blacked out, behind a hoarding ──
  if (v.veiled) {
    if (S) {
      img(_hqVeil(base), L.rect);
      // the hoarding round the plot: dark boards with a dashed amber safety band
      ctx.strokeStyle = 'rgba(8,10,14,0.9)'; ctx.lineWidth = 12;
      ctx.strokeRect(px + 6, py + 6, W - 12, H - 12);
      ctx.strokeStyle = 'rgba(255,190,60,0.55)'; ctx.lineWidth = 4; ctx.setLineDash([26, 22]);
      ctx.strokeRect(px + 6, py + 6, W - 12, H - 12); ctx.setLineDash([]);
    }
    // a few warning lamps on the hoarding, blinking (the moving pass, not baked)
    if (A) {
      {
        const on = Math.floor(t * 1.6) % 2 === 0;
        for (const [fx, fy] of [[0, 0], [0.5, 0], [1, 0], [0, 1], [0.5, 1], [1, 1], [0, 0.5], [1, 0.5]]) {
          const x = px + 6 + fx * (W - 12), y = py + 6 + fy * (H - 12);
          ctx.fillStyle = on ? 'rgba(255,170,60,0.95)' : 'rgba(110,60,20,0.8)';
          ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    return true;
  }

  const on = e.powered || v.showcase, dark = DayNight.darkness(), hr = DayNight.hour();
  const night = v.showcase || dark > 0.3, open = on && !night && hr >= 7 && hr < 19;
  const tt = on ? t : 0;
  const ACC = '90,220,255', GOLD = '255,206,110', MONO = 'Courier New, monospace';
  if (S) {
    img(base, L.rect);
    if (!on) dimPainted('rgba(6,8,12,0.5)', L.masses.map(([x0, x1, v0, v1]) => [cx + x0 * M, cy - v1 * M, (x1 - x0) * M, (v1 - v0) * M]));
  }
  if (!A) return true;

  const st = _hqStats();
  const CO = ((typeof CityInfo !== 'undefined' && CityInfo.getCompanyName?.()) || 'Gridworks Power Co.').toUpperCase();
  const CITY = ((typeof CityInfo !== 'undefined' && CityInfo.getCityName?.()) || 'the city').toUpperCase();
  const glow = (x, y, r, rgb, a) => _anGlow(x, y, r, rgb, a);
  const glowAt = (p, r, rgb, a) => { const [x, y] = P(...p); glow(x, y, r * M, rgb, a); };
  const dotAt = (p, r, col) => { const [x, y] = P(...p); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, Math.max(0.5, r * M), 0, Math.PI * 2); ctx.fill(); };
  const line3 = (a, b, col, w) => { const [ax, ay] = P(...a), [bx, by] = P(...b); ctx.strokeStyle = col; ctx.lineWidth = Math.max(0.5, w * M); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); };
  // In the plane of a south face [x0, x1, y, z0, z1]: fn(w, h) in decimetres,
  // origin the face's top-left, down the face; heights foreshortened as the model's.
  const onFace = ([x0, x1, y, z0, z1], fn) => {
    const [ax, ay] = P(x0, y, z1);
    ctx.save(); ctx.translate(ax, ay); ctx.scale(M / 10, M * TN / 10);
    try { fn((x1 - x0) * 10, (z1 - z0) * 10); } finally { ctx.restore(); }
  };
  const ftext = (s, x, y, size, col, align = 'center', fam = 'Arial Black, Arial, sans-serif', maxW = 0) => {
    ctx.font = `bold ${size}px ${fam}`;
    if (maxW) { const w = ctx.measureText(s).width; if (w > maxW) { size *= maxW / w; ctx.font = `bold ${size}px ${fam}`; } }
    ctx.fillStyle = col; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y);
  };
  const lights = (fn) => (typeof IndNightLights !== 'undefined' ? IndNightLights.add(fn) : fn());

  // ── Ground level ──
  // the switchyard: corona creeping along the bus, the transformers' status lights
  if (on && detail) {
    L.bus.forEach(([x0, x1, y, z], g) => {
      for (let k = 0; k < 3; k++) {
        const u = (tt * 0.7 + k * 0.37 + g * 0.2) % 1;
        dotAt([x0 + u * (x1 - x0), y + (k - 1) * 0.8, z], 0.09, `rgba(${ACC},${(0.9 * Math.sin(u * Math.PI)).toFixed(3)})`);
      }
    });
    L.trafoLeds.forEach((p, k) => dotAt(p, 0.12, Math.sin(tt * 3 + k) > 0 ? '#60ff90' : '#1c6a34'));
  }
  // the light strips in the forecourt paving, chasing toward the doors
  if (on) for (const [sx, y0, y1, z] of L.strips) for (let k = 0; k < 5; k++) {
    const u = (tt * 0.35 + k / 5) % 1, y = y0 + (y1 - y0) * u, a = 0.95 * Math.sin(u * Math.PI);
    line3([sx, y - 0.7, z], [sx, y, z], `rgba(${ACC},${a.toFixed(3)})`, 0.16);
  }
  // reflecting pools: a row of jets dancing in a wave, lit from below at night
  if (on) for (const [x0, x1, y0, y1, z] of L.pools) {
    const yc = (y0 + y1) / 2;
    for (let j = 0; j < 9; j++) {
      const jx = x0 + (j + 0.5) * (x1 - x0) / 9, h = 0.5 + 0.45 * Math.sin(tt * 1.6 + j * 0.7);
      line3([jx, yc, z], [jx, yc, z + h], 'rgba(235,248,255,0.8)', 0.1);
      for (let d = 0; d < 3; d++) { const u = (tt * 1.3 + d / 3 + j * 0.21) % 1; dotAt([jx + (d - 1) * 0.25 * u, yc, z + h * (1 - u * u)], 0.05, `rgba(230,246,255,${(0.8 * (1 - u)).toFixed(3)})`); }
    }
  }
  // the ring fountain: jets arcing inward over the water
  const [fx, fy, fz, fr, fw, fwz] = L.fountain;
  if (on) for (let d = 0; d < 20; d++) {
    const a = d / 20 * Math.PI * 2, u = (tt * 0.9 + d * 0.13) % 1, r = fw - 0.3 - u * 0.8;
    dotAt([fx + Math.cos(a) * r, fy + Math.sin(a) * r, fwz + Math.sin(u * Math.PI) * 0.45], 0.06, `rgba(225,245,255,${(0.85 * (1 - u * 0.6)).toFixed(3)})`);
  }
  // the player's chosen flag (CityInfo) on every pole along the boulevard, in
  // the plane of the boulevard, waving, laid on in thin strips like City
  // Hall's, each lit or shaded by the wave's slope (Pierce, 2026-12-22: they
  // were plain gold and blue). Dimmed without power.
  const flagId = typeof CityInfo !== 'undefined' && CityInfo.drawFlag ? (e._flag || CityInfo.getFlag()) : null;
  if (detail) L.flags.forEach(([x, y, z], f) => {
    onFace([x, x + 1.8, y, z - 1.1, z], (w, h) => {
      const wave = (u) => Math.sin(tt * 4 + u * 4 + f) * 0.9 * u;
      if (!flagId) {
        ctx.fillStyle = on ? _HQ_FLAGCOL[f % 2] : '#3a3630';
        ctx.beginPath();
        for (let k = 0; k <= 6; k++) { const u = k / 6; k ? ctx.lineTo(u * w, wave(u)) : ctx.moveTo(0, 0); }
        for (let k = 6; k >= 0; k--) { const u = k / 6; ctx.lineTo(u * w, h + wave(u)); }
        ctx.closePath(); ctx.fill(); return;
      }
      let sc = 1; try { const m = ctx.getTransform(); sc = Math.hypot(m.a, m.b) || 1; } catch (_e) {}
      const N = Math.max(4, Math.min(16, Math.round(w * sc / 1.5)));
      for (let i = 0; i < N; i++) {
        const u = (i + 0.5) / N, dy = wave(u), sh = Math.max(-1, Math.min(1, (wave(u + 0.03) - wave(u - 0.03)) / 0.06 / 2));
        ctx.save(); ctx.beginPath(); ctx.rect(w * i / N - 0.3 / sc, -h, w / N + 0.6 / sc, h * 3); ctx.clip();
        CityInfo.drawFlag(ctx, flagId, 0, dy, w, h);
        if (sh > 0.05) { ctx.fillStyle = `rgba(0,0,0,${(0.28 * sh).toFixed(3)})`; ctx.fillRect(0, dy, w, h); }
        else if (sh < -0.05) { ctx.fillStyle = `rgba(255,255,255,${(-0.14 * sh).toFixed(3)})`; ctx.fillRect(0, dy, w, h); }
        if (!on) { ctx.fillStyle = 'rgba(8,8,12,0.6)'; ctx.fillRect(0, dy, w, h); }
        ctx.restore();
      }
    });
  });
  // the helicopter's rotor, and the pad lights after dark. The pad sits right
  // against the podium's east wall (the model has its west edge inside it), so
  // the rotor disc and blade are clipped to the ground east of the wall: they
  // swept across the podium roof (Pierce, 2026-12-22).
  const eastOfPodium = (fn) => {
    ctx.save(); ctx.beginPath(); ctx.rect(cx + (L.podium[1] + 0.05) * M, cy - 60 * M, 40 * M, 120 * M); ctx.clip();
    try { fn(); } finally { ctx.restore(); }
  };
  eastOfPodium(() => {
    const [hx, hy, hz, hr0] = L.heli, a = tt * 22;
    if (on) { ctx.fillStyle = 'rgba(220,230,240,0.12)'; ctx.beginPath(); const [ox, oy] = P(hx, hy, hz); ctx.arc(ox, oy, hr0 * M, 0, Math.PI * 2); ctx.fill(); }
    line3([hx - Math.cos(a) * hr0, hy - Math.sin(a) * hr0, hz], [hx + Math.cos(a) * hr0, hy + Math.sin(a) * hr0, hz], 'rgba(40,44,50,0.6)', 0.14);
  });
  // staff and visitors crossing the forecourt by day
  if (open && fine) for (let p = 0; p < 22; p++) {
    const u = (t * (0.008 + _cmFrac(p) * 0.012) + _cmFrac(p * 5)) % 1;
    const x = -27 + (p % 2 ? u : 1 - u) * 54, y = L.podium[2] - 1.2 - _cmFrac(p * 9) * 1.8 - (p % 3 === 0 ? 8.5 : 0);
    const bob = Math.abs(Math.sin(t * 6 + p)) * 0.05;
    line3([x, y, 0.15], [x, y, 1.25 + bob], _N_SHIRT[p % 8], 0.36);
    dotAt([x, y, 1.55 + bob], 0.16, _N_SKIN[p % 6]);
  }
  // traffic on the boulevard: four cars a lane, evenly spaced so they never
  // overlap, sized to the lanes (the road is 2.6 m: two 1.3 m lanes)
  if (on) {
    const CAR = ['#e8e8e8', '#c03a30', '#2a5a9a', '#141418', '#f0b820', '#3a8a5a', '#8a8f98', '#7a3a8a'];
    const cl = 2.3, cw = 0.92, ch = 0.42, rz = 0.72;            // length, width, body and roof height (m)
    L.roads.lanes.forEach((y, lane) => {
      const dir = lane ? -1 : 1, sp = lane ? 0.017 : 0.021;
      for (let k = 0; k < 4; k++) {
        const u = (tt * sp + k / 4 + lane * 0.13) % 1, x = dir > 0 ? -42 + u * 84 : 42 - u * 84;
        const col = CAR[(k * 2 + lane) % 8], x0 = x - cl / 2, x1 = x + cl / 2, y0 = y - cw / 2, y1 = y + cw / 2;
        const q = (pts, c) => { ctx.fillStyle = c; ctx.beginPath(); pts.forEach((p, i) => { const [sx, sy] = P(...p); i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy); }); ctx.closePath(); ctx.fill(); };
        q([[x0 + 0.25, y0 - 0.12, 0], [x1 + 0.25, y0 - 0.12, 0], [x1 + 0.45, y1 - 0.35, 0], [x0 + 0.45, y1 - 0.35, 0]], 'rgba(0,0,0,0.3)');   // shadow
        q([[x0, y0, 0.12], [x1, y0, 0.12], [x1, y0, ch], [x0, y0, ch]], '#20242a');                                       // the near side, in shade
        q([[x0, y0, ch], [x1, y0, ch], [x1, y1, ch], [x0, y1, ch]], col);                                                 // bonnet, boot and roofline
        const c0 = x - dir * 0.15 - 0.55, c1 = x - dir * 0.15 + 0.55;                                                      // the cabin, a little to the back
        q([[c0, y0 + 0.08, ch], [c1, y0 + 0.08, ch], [c1, y0 + 0.08, rz], [c0, y0 + 0.08, rz]], night ? '#3a4a5a' : '#2a3440');   // side windows
        q([[c0 + 0.12, y0 + 0.1, rz], [c1 - 0.12, y0 + 0.1, rz], [c1 - 0.12, y1 - 0.1, rz], [c0 + 0.12, y1 - 0.1, rz]], col);       // roof
        const wx = dir > 0 ? c1 : c0;                                                                                      // windscreen
        q([[wx, y0 + 0.1, ch], [wx + dir * 0.35, y0 + 0.1, ch], [wx + dir * 0.35, y1 - 0.1, ch], [wx, y1 - 0.1, rz], [wx, y0 + 0.1, rz]], night ? '#4a5a6a' : '#1c2430');
        if (night) lights(() => {
          glowAt([x + dir * (cl / 2 + 1.4), y, 0.3], 1.6, '255,244,210', 0.45);
          for (const yy of [y0 + 0.15, y1 - 0.15]) { dotAt([x + dir * cl / 2, yy, 0.3], 0.07, '#fff6d8'); dotAt([x - dir * cl / 2, yy, 0.3], 0.07, '#ff3030'); }
        });
      }
    });
  }

  // ── Towers, live ──
  // pulses climbing the towers' corners
  if (on) L.risers.forEach(([x, y, z0, z1], i) => {
    const u = (tt * 0.28 + i * 0.37) % 1, z = z0 + (z1 - z0) * u, a = 0.95 * Math.sin(u * Math.PI);
    const rgb = i >= 4 ? GOLD : ACC;
    line3([x, y - 0.3, z], [x, y - 0.3, Math.min(z1, z + 2.2)], `rgba(${rgb},${a.toFixed(3)})`, 0.22);
    if (night) lights(() => glowAt([x, y - 0.3, z + 1], 1.6, rgb, 0.5 * a));
  });
  // the glass lifts in the spine. Only the lower spine: the upper one carries
  // the crown's lightning emblem, and cars ran across it (Pierce, 2026-12-22).
  // Each car rides between guide rails on its ropes, stops at a floor, waits
  // with its doors open, then eases to the next; a glass cabin in a dark steel
  // frame with a crosshead, lit ceiling, handrail and bronze sill, not a white
  // block. The sky lobby and skybridge stick figures are gone (same day).
  // Drawn in the lights pass, after the lit glass, or the night layer covers them.
  // `simple` (zoomed out, cars a few pixels wide): frame and lit glass only.
  const drawLifts = (simple) => L.spine.slice(0, 1).forEach(([x0, x1, y, z0, z1], s) => {
    // The cars serve the whole tower, lobby to top floor (Pierce: they only went
    // up and down the glass strip); the strip is just where they can be seen,
    // so a car slides into it, stops at one of its floors or passes through,
    // and slides out again. Each car runs a fixed cycle of trips between
    // random floors (made once), with travel time by distance: accel/decel
    // plus cruise at LIFT_V m/s.
    const CW = 0.58, CH = 2.6, GAP = (x1 - x0 - 2 * CW) / 3, FL = 3.4, LIFT_V = 5;
    const ZLO = 0.3, ZHI = (L.crown ? L.crown[0][0][2] : z1 + 12) - CH - 0.3;
    const n = Math.max(2, Math.floor((ZHI - ZLO) / FL) + 1);
    const stopZ = (i) => ZLO + i * (ZHI - ZLO) / (n - 1);
    for (let k = 0; k < 2; k++) {
      const cx0 = x0 + GAP + k * (CW + GAP), cx1 = cx0 + CW;
      const key = s * 2 + k;
      let cyc = _hqLiftCycles[key];
      if (!cyc || cyc.n !== n) {
        const hops = [], DW = 2.8; let at = (k * 7 + 3) % n, T = 0;
        for (let i = 0; i < 28; i++) {
          const h = (Math.imul(i + 7, 73856093) ^ Math.imul(key + 3, 19349663)) >>> 0;
          // every other trip calls at a floor in the glass strip, so the cars
          // are seen stopping there as well as passing
          let to = i % 2 ? h % n : Math.round(((z0 + 0.3) + (h % 1000) / 1000 * (z1 - z0 - CH - 0.6) - ZLO) / (ZHI - ZLO) * (n - 1));
          to = Math.max(0, Math.min(n - 1, to)); if (to === at) to = (to + 3) % n;
          const d = Math.abs(stopZ(to) - stopZ(at)), mv = 1.6 + d / LIFT_V;
          hops.push({ a: at, b: to, t0: T, dw: DW, mv }); T += DW + mv; at = to;
        }
        if (hops[0].a !== at) hops.push({ a: at, b: hops[0].a, t0: T, dw: DW, mv: 1.6 + Math.abs(stopZ(hops[0].a) - stopZ(at)) / LIFT_V }), T += hops[hops.length - 1].dw + hops[hops.length - 1].mv;
        cyc = _hqLiftCycles[key] = { n, hops, T };
      }
      const tk = ((tt + k * 37) % cyc.T + cyc.T) % cyc.T;
      let hp = cyc.hops[0]; for (const q of cyc.hops) { if (q.t0 <= tk) hp = q; else break; }
      const a = hp.a, b = hp.b, f = tk - hp.t0;
      const p = Math.min(1, Math.max(0, (f - hp.dw) / hp.mv)), e = p * p * (3 - 2 * p);
      const z = stopZ(a) + (stopZ(b) - stopZ(a)) * e, moving = p > 0 && p < 1;
      const doors = moving ? 0 : Math.min(1, Math.min(f, hp.dw - f) / 0.5);   // 0 shut .. 1 open
      // shaft: guide rails the length of the spine, ropes from its head down to
      // the car (all the way through when the car is below the strip)
      if (!simple) onFace([cx0 - 0.04, cx1 + 0.04, y - 0.015, z0, z1], (w, h) => {
        ctx.fillStyle = 'rgba(28,34,44,0.55)'; ctx.fillRect(0, 0, 0.5, h); ctx.fillRect(w - 0.5, 0, 0.5, h);
        const top = (z1 - Math.max(z0, Math.min(z1, z + CH))) * 10;
        if (top > 0) {
          ctx.strokeStyle = 'rgba(190,200,212,0.55)'; ctx.lineWidth = 0.35;
          ctx.beginPath(); for (const rx of [w * 0.4, w * 0.6]) { ctx.moveTo(rx, 0); ctx.lineTo(rx, top); } ctx.stroke();
        }
      });
      if (z > z1 || z + CH < z0) continue;                  // out of sight behind the facade
      ctx.save();
      { const [ax, ay] = P(x0, y, z1), [bx, by] = P(x1, y, z0); ctx.beginPath(); ctx.rect(ax, ay, bx - ax, by - ay); ctx.clip(); }
      onFace([cx0, cx1, y - 0.03, z, z + CH], (w, h) => {
        const capH = 2.4, sillH = 2.2, gx = 0.8, gy0 = capH + 0.3, gy1 = h - sillH;
        if (simple) {
          ctx.fillStyle = '#2a3039'; ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = night ? '#f6dca6' : '#d6e2ec'; ctx.fillRect(gx, gy0, w - 2 * gx, gy1 - gy0);
          return;
        }
        ctx.fillStyle = '#2a3039'; ctx.beginPath(); ctx.roundRect(0, 0, w, h, 0.9); ctx.fill();   // frame
        ctx.fillStyle = '#3d4552'; ctx.fillRect(0.3, 0, w - 0.6, capH);                          // crosshead
        ctx.fillStyle = 'rgba(220,228,238,0.55)'; ctx.fillRect(0.3, 0, w - 0.6, 0.35);
        ctx.fillStyle = moving ? (b > a ? '#7dff9a' : '#ffb44a') : '#5c6470';                    // travel lamp
        ctx.beginPath(); ctx.arc(w / 2, capH * 0.55, 0.55, 0, Math.PI * 2); ctx.fill();
        // the cabin through the glass: lit ceiling falling off to the floor
        const gr = ctx.createLinearGradient(0, gy0, 0, gy1);
        if (night) { gr.addColorStop(0, '#fff3cf'); gr.addColorStop(0.5, '#f0d39a'); gr.addColorStop(1, '#a8834e'); }
        else { gr.addColorStop(0, '#eef4f9'); gr.addColorStop(0.55, '#b9c9d6'); gr.addColorStop(1, '#7d8e9c'); }
        ctx.fillStyle = gr; ctx.fillRect(gx, gy0, w - 2 * gx, gy1 - gy0);
        ctx.fillStyle = night ? 'rgba(255,250,235,0.95)' : 'rgba(255,255,255,0.9)';
        ctx.fillRect(gx + 0.5, gy0 + 0.2, w - 2 * gx - 1, 0.6);                                  // ceiling light
        ctx.fillStyle = 'rgba(70,58,44,0.6)'; ctx.fillRect(gx, gy0 + (gy1 - gy0) * 0.62, w - 2 * gx, 0.35); // handrail
        // doors: two leaves sliding apart at a stop, a dark seam when shut
        const leaf = (w / 2 - gx) * (1 - 0.75 * doors);
        ctx.fillStyle = 'rgba(42,50,60,0.75)';
        ctx.fillRect(gx, gy0 + 0.9, 0.25, gy1 - gy0 - 0.9); ctx.fillRect(w - gx - 0.25, gy0 + 0.9, 0.25, gy1 - gy0 - 0.9);
        if (doors < 0.98) { ctx.fillRect(gx + leaf - 0.15, gy0 + 0.9, 0.3, gy1 - gy0 - 0.9); ctx.fillRect(w - gx - leaf - 0.15, gy0 + 0.9, 0.3, gy1 - gy0 - 0.9); }
        // glass sheen
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.beginPath(); ctx.moveTo(gx, gy0 + 3); ctx.lineTo(gx + (w - 2 * gx) * 0.55, gy0); ctx.lineTo(gx + (w - 2 * gx) * 0.8, gy0);
        ctx.lineTo(gx, gy0 + 6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#1e232b'; ctx.fillRect(0, gy1, w, sillH);                               // sill
        ctx.fillStyle = '#b48c52'; ctx.fillRect(0.3, gy1, w - 0.6, 0.4);
      });
      if (night) glowAt([(cx0 + cx1) / 2, y - 0.05, z + CH * 0.55], 1.3, '255,226,170', 0.32);
      ctx.restore();
    }
  });
  // the doormen
  if (on && fine) for (const dx of [-5.6, 5.6]) { line3([dx, L.podium[2] - 2.4, 0.15], [dx, L.podium[2] - 2.4, 1.3], '#1a1a2a', 0.4); dotAt([dx, L.podium[2] - 2.4, 1.6], 0.17, _N_SKIN[1]); }

  // ── Everything that gives light, above the night overlay ──
  lights(() => {
    // the lit glass: random office bays, lobby, atria, sky lobby, crown, bridges
    const litA = !on ? 0 : v.showcase ? 1 : Math.max(0, Math.min(1, (dark - 0.12) / 0.33));
    if (litA > 0.01) { ctx.save(); ctx.globalAlpha *= litA; img(litIm, L.litRect || L.rect); ctx.restore(); }
    if (on) drawLifts(!fine);
    // floodlights sweeping up from the podium roof
    if (on && night) for (let k = 0; k < L.floods.length; k++) {
      const [x, y, z] = L.floods[k], [bx, by] = P(x, y, z), a = -Math.PI / 2 + Math.sin(tt * 0.35 + k * 1.7) * 0.5, len = 46 * M;
      ctx.fillStyle = 'rgba(170,225,255,0.07)'; ctx.beginPath(); ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(a - 0.045) * len, by + Math.sin(a - 0.045) * len); ctx.lineTo(bx + Math.cos(a + 0.045) * len, by + Math.sin(a + 0.045) * len); ctx.closePath(); ctx.fill();
    }
    if (on && night) {
      L.lamps.forEach(p => { dotAt(p, 0.12, '#fff0c0'); glowAt(p, 1.6, '255,236,190', 0.45); });
      L.lobby.forEach(p => glowAt(p, 1.8, '255,220,160', 0.22));
      const [hx, hy, hz, pr] = L.pad;
      eastOfPodium(() => { for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; dotAt([hx + Math.cos(a) * pr, hy + Math.sin(a) * pr, hz], 0.1, Math.floor(tt * 2 + k) % 2 ? '#60ff90' : '#1c6a34'); } });
      glowAt([fx, fy, fz], 6, GOLD, 0.25);
      for (const [x0, x1, y0, y1, z] of L.pools) for (let j = 0; j < 9; j += 2) glowAt([x0 + (j + 0.5) * (x1 - x0) / 9, (y0 + y1) / 2, z], 1.2, j % 4 ? ACC : GOLD, 0.45);
    }
    // round the gold bolt inlaid in the fountain (modelled), the load gauge
    {
      const [ox, oy] = P(fx, fy, fz), r = (fr - 0.75) * M;   // just inside the gold ring
      ctx.save(); ctx.translate(ox, oy);
      if (on) {
        ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 0.22 * M; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = st.load > 0.95 ? '#ff6a4a' : `rgba(${ACC},0.95)`; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.02, st.load)); ctx.stroke(); ctx.lineCap = 'butt';
      }
      ctx.restore();                                     // the gold bolt inside it is modelled (render_hq.py)
    }
    // beacons on the roofs and the spire
    for (const [p, ph] of [[L.beaconW, 2.6], [L.beaconE, 1.3], [L.beaconM, 0]]) {
      const b = on && Math.sin(t * 2.4 + ph) > 0.5;
      dotAt(p, 0.2, b ? '#ff4040' : '#5a1a1a');
      if (b) glowAt(p, 2.2, '255,60,60', night ? 0.7 : 0.35);
    }
    // the crown's core: a small sun beating with the grid
    if (on) {
      const beat = 0.8 + 0.2 * Math.sin(tt * 3.2);
      glowAt(L.core, 3.6 * beat, '255,250,230', night ? 0.95 : 0.7);
      glowAt(L.core, 7, '255,140,230', night ? 0.35 : 0.16);
      dotAt(L.core, 0.7 * beat, '#ffffff');
    } else dotAt(L.core, 0.5, '#2a2c30');
    // two plasma rings turning round the spire, a bunch running round each
    if (on) {
      const [sx, sy, z0, z1, R] = L.spire, zc = z0 + (z1 - z0) * 0.45;
      const ring = (tilt, spin, rgb, ph) => {
        const pt = (a) => { const x = Math.cos(a) * R, yy = Math.sin(a) * R; return [sx + x * Math.cos(spin) - yy * Math.sin(spin) * Math.cos(tilt), sy + x * Math.sin(spin) + yy * Math.cos(spin) * Math.cos(tilt), zc + yy * Math.sin(tilt)]; };
        ctx.strokeStyle = `rgba(${rgb},${night ? 0.85 : 0.6})`; ctx.lineWidth = Math.max(0.8, 0.16 * M); ctx.beginPath();
        for (let k = 0; k <= 40; k++) { const [x, y] = P(...pt(k / 40 * Math.PI * 2)); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.stroke();
        const p = pt(tt * 2.2 + ph); glowAt(p, 1.5, rgb, 0.85); dotAt(p, 0.18, '#ffffff');
      };
      ring(1.1, 0.5, ACC, 0); ring(1.1, -0.5, '255,140,230', 2);
      glowAt([sx, sy, zc], 5, ACC, night ? 0.3 : 0.14);
    }
    // the arc between the pylons, crackling
    if (on) {
      const [[ax, ay, az], [bx, by, bz]] = L.pylons;
      for (let pass = 0; pass < 2; pass++) {
        ctx.strokeStyle = pass ? 'rgba(255,255,255,0.9)' : 'rgba(255,140,230,0.55)'; ctx.lineWidth = Math.max(0.6, (pass ? 0.08 : 0.24) * M);
        ctx.beginPath();
        for (let k = 0; k <= 16; k++) {
          const u = k / 16, edge = Math.sin(u * Math.PI), jit = Math.sin(tt * 9 + k * 1.9 + pass) * 0.22 * edge + Math.sin(tt * 23 + k * 4.1) * 0.1 * edge;
          const [x, y] = P(ax + (bx - ax) * u, ay, az + edge * 1.6 + jit);
          k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
      for (const p of L.pylons) glowAt(p, 1.6, ACC, night ? 0.8 : 0.45);
    }

    // ── The screens and signs, each in its face's plane ──
    const panel = (b, fn) => onFace(b, (w, h) => {
      ctx.fillStyle = on ? '#03070d' : '#0c0d0f'; ctx.fillRect(0, 0, w, h);
      if (!on) return;
      ctx.strokeStyle = `rgba(${ACC},${night ? 0.9 : 0.6})`; ctx.lineWidth = 1.2; ctx.strokeRect(0, 0, w, h);
      fn(w, h);
      const sh = (tt * 0.12) % 1.6 - 0.3;                                                 // a slow sheen crossing the glass
      if (sh > -0.2 && sh < 1.1) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.beginPath(); ctx.moveTo(w * sh, 0); ctx.lineTo(w * sh + 12, 0); ctx.lineTo(w * sh - 20, h); ctx.lineTo(w * sh - 32, h); ctx.fill(); ctx.restore(); }
    });
    if (night && on) for (const b of [L.wallM, L.wallW, L.wallE]) { const [x0, x1, y, z0, z1] = b; glowAt([(x0 + x1) / 2, y, (z0 + z1) / 2], (x1 - x0) * 0.9, ACC, 0.13); }
    // Main tower: what the company is generating, live
    panel(L.wallM, (w, h) => {
      const blink = Math.sin(t * 5) > 0, pad = w * 0.05;
      ctx.fillStyle = blink ? '#ff4a4a' : '#5a1c1c'; ctx.beginPath(); ctx.arc(pad + 3, 12, 3, 0, Math.PI * 2); ctx.fill();
      ftext('LIVE', pad + 9, 12.5, 8.5, '#ff8a8a', 'left', MONO);
      ftext('GRID OUTPUT', w - pad, 12.5, 8.5, `rgba(${ACC},0.95)`, 'right', MONO);
      ctx.fillStyle = `rgba(${ACC},0.4)`; ctx.fillRect(pad, 22, w - 2 * pad, 0.8);
      ftext(formatPower(st.gen), w / 2, h * 0.2, h * 0.13, '#fff1c4', 'center', 'Arial Black, Arial, sans-serif', w - 2 * pad);
      ftext(`DEMAND ${formatPower(st.con)}   RESERVE ${st.reserve >= 0 ? '+' : ''}${st.reserve}%`, w / 2, h * 0.31, 8, st.reserve < 5 ? '#ff8a6a' : '#9fe8ff', 'center', MONO, w - 2 * pad);
      const by = h * 0.36;
      ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(pad, by, w - 2 * pad, 6);
      ctx.fillStyle = st.load > 0.95 ? '#ff6a4a' : st.load > 0.8 ? '#ffc04a' : '#5ae0a0'; ctx.fillRect(pad, by, (w - 2 * pad) * st.load, 6);
      // the last minute: generation filled gold, demand a line over it
      const gx = pad, gy = h * 0.43, gw = w - 2 * pad, gh = h * 0.52, H0 = st.hist, n = H0.length;
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; for (let k = 1; k < 4; k++) ctx.fillRect(gx, gy + gh * k / 4, gw, 0.6);
      if (n > 1) {
        let top = 1; for (const smp of H0) top = Math.max(top, smp.gen, smp.con); top *= 1.12;
        const X2 = i => gx + gw * i / (n - 1), Y2 = val => gy + gh * (1 - val / top);
        ctx.beginPath(); ctx.moveTo(gx, gy + gh); H0.forEach((smp, i) => ctx.lineTo(X2(i), Y2(smp.gen))); ctx.lineTo(gx + gw, gy + gh); ctx.closePath();
        const gr = ctx.createLinearGradient(0, gy, 0, gy + gh); gr.addColorStop(0, `rgba(${GOLD},0.75)`); gr.addColorStop(1, `rgba(${GOLD},0.08)`);
        ctx.fillStyle = gr; ctx.fill();
        ctx.strokeStyle = '#fff1c4'; ctx.lineWidth = 1.4; ctx.beginPath(); H0.forEach((smp, i) => i ? ctx.lineTo(X2(i), Y2(smp.gen)) : ctx.moveTo(X2(i), Y2(smp.gen))); ctx.stroke();
        ctx.strokeStyle = `rgba(${ACC},0.95)`; ctx.lineWidth = 1.2; ctx.beginPath(); H0.forEach((smp, i) => i ? ctx.lineTo(X2(i), Y2(smp.con)) : ctx.moveTo(X2(i), Y2(smp.con))); ctx.stroke();
      }
      ctx.fillStyle = `rgba(${ACC},0.5)`; ctx.fillRect(gx, gy + gh, gw, 0.8);
    });
    // West tower: what the grid's power is made of, right now
    panel(L.wallW, (w, h) => {
      const pad = w * 0.08;
      ftext('GENERATION MIX', w / 2, 11, 7, `rgba(${ACC},0.95)`, 'center', MONO, w - 2 * pad);
      ctx.fillStyle = `rgba(${ACC},0.4)`; ctx.fillRect(pad, 19, w - 2 * pad, 0.8);
      if (!st.mix.length) ftext('NO GENERATION', w / 2, h / 2, 8, '#ff7a6a', 'center', MONO, w - 2 * pad);
      let bx = pad;
      for (const m of st.mix) { const bw = (w - 2 * pad) * m.share; ctx.fillStyle = m.col; ctx.fillRect(bx, 25, Math.max(0.5, bw - 0.6), 10); bx += bw; }
      const row = (h - 50) / 6;
      st.mix.forEach((m, i) => {
        const y = 52 + i * row;
        ctx.fillStyle = 'rgba(255,255,255,0.09)'; ctx.fillRect(pad, y + 8, w - 2 * pad, 4);
        ctx.fillStyle = m.col; ctx.fillRect(pad, y + 8, (w - 2 * pad) * m.share, 4);
        if (!fine) return;
        ctx.fillRect(pad, y - 4, 5, 5);
        ftext(m.label, pad + 8, y - 1.5, 6, '#e4edf6', 'left', MONO, w * 0.62);
        ftext(`${Math.round(m.share * 100)}%`, w - pad, y - 1.5, 7.5, m.col, 'right', MONO);
      });
    });
    // East tower: the city it all goes to
    panel(L.wallE, (w, h) => {
      const pad = w * 0.08;
      ftext(CITY, w / 2, 11, 7, `rgba(${ACC},0.95)`, 'center', MONO, w - 2 * pad);
      ctx.fillStyle = `rgba(${ACC},0.4)`; ctx.fillRect(pad, 19, w - 2 * pad, 0.8);
      const row = (h - 26) / st.rows.length;
      st.rows.forEach(([k, val], i) => {
        const y = 26 + i * row;
        if (fine) ftext(k, pad, y + row * 0.22, 5.5, 'rgba(160,200,230,0.85)', 'left', MONO, w - 2 * pad);
        ftext(val, w / 2, y + row * 0.62, Math.min(12, row * 0.42), i === 2 ? '#7dffa8' : '#ffe9a8', 'center', 'Arial Black, Arial, sans-serif', w - 2 * pad);
        if (i < st.rows.length - 1) { ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(pad, y + row - 1, w - 2 * pad, 0.5); }
      });
    });
    // the emblem high on the main tower, ringed by the load gauge
    {
      const [ex, ey, ez, er] = L.emblem;
      onFace([ex - er * 1.3, ex + er * 1.3, ey, ez - er * 1.3, ez + er * 1.3], (w, h) => {
        const c = w / 2, r = er * 10;
        if (on && night) { const g = ctx.createRadialGradient(c, c, 0, c, c, r * 2.2); g.addColorStop(0, `rgba(${GOLD},0.42)`); g.addColorStop(1, `rgba(${GOLD},0)`); ctx.fillStyle = g; ctx.fillRect(c - r * 2.2, c - r * 2.2, r * 4.4, r * 4.4); }
        if (on) {
          ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(c, c, r * 1.12, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = st.load > 0.95 ? '#ff6a4a' : `rgba(${ACC},0.95)`; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(c, c, r * 1.12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.02, st.load)); ctx.stroke(); ctx.lineCap = 'butt';
          const a = tt * 0.9; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(c + Math.cos(a) * r * 1.12, c + Math.sin(a) * r * 1.12, 1.8, 0, Math.PI * 2); ctx.fill();
        }
        // the gold bolt itself is modelled (render_hq.py); after dark it glows
        if (on && night) { const k = r / 40; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(${GOLD},0.35)`; ctx.beginPath(); _HQ_BOLT.forEach(([x, y], i) => i ? ctx.lineTo(c + x * k, c + y * k) : ctx.moveTo(c + x * k, c + y * k)); ctx.closePath(); ctx.fill(); ctx.restore(); }
      });
    }
    // the ticker along the podium
    onFace(L.ticker, (w, h) => {
      ctx.fillStyle = '#05080c'; ctx.fillRect(0, 0, w, h);
      if (!on) return;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
      const msg = `${CO}  ◆  GENERATING ${formatPower(st.gen)}  ◆  POWERING ${st.pop.toLocaleString('en-US')} PEOPLE IN ${CITY}  ◆  ADVANCED FUSION ONLINE  ◆  `;
      const size = h * 0.78; ctx.font = `bold ${size}px ${MONO}`;
      const mw = Math.max(40, ctx.measureText(msg).width), off = (tt * 30) % mw;
      for (let x = -off; x < w; x += mw) ftext(msg, x, h / 2 + 0.5, size, `rgba(${ACC},0.95)`, 'left', MONO);
      ctx.restore();
    });
    // the name, in lights
    onFace(L.name, (w, h) => {
      if (on && night) { const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.6); g.addColorStop(0, `rgba(${GOLD},0.18)`); g.addColorStop(1, `rgba(${GOLD},0)`); ctx.fillStyle = g; ctx.fillRect(-w * 0.1, -h, w * 1.2, h * 3); }
      ftext(CO, w / 2, h * 0.4, h * 0.56, on ? (night ? '#ffe9a8' : '#ffd66e') : '#4a4436', 'center', 'Arial Black, Arial, sans-serif', w * 0.94);
      ftext('H E A D Q U A R T E R S', w / 2, h * 0.83, h * 0.2, on ? `rgba(${ACC},0.95)` : '#3a4046', 'center', 'Arial, sans-serif', w * 0.6);
    });
    // the doors, lit from inside after dark
    if (on && night) { const [x0, x1, y, z0, z1] = L.doors; glowAt([(x0 + x1) / 2, y - 1, z0 + 1.4], 6, '255,226,160', 0.32); }
    if (!on) {
      const [ox, oy] = P(0, L.podium[2] - 4, 0);
      ctx.fillStyle = 'rgba(255,90,70,0.9)'; ctx.font = `bold ${1.4 * M}px Courier New`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('NO POWER: HEADQUARTERS DARK', ox, oy);
    }
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  });
  return true;
}

function renderCompanyHQ(e, px, py, t) {
  const AW = 1600, AH = 1280;
  const W = (e.width || 40) * TILE, H = (e.height || 32) * TILE;
  const v = typeof CompanyHQ !== 'undefined' ? CompanyHQ.visual(e) : { veiled: false, showcase: false };
  if (_hqArt(e, px, py, t, v)) return;
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(W / (AW * TILE / 40), H / (AH * TILE / 40));
  const K = _nKit(0, 0), { S, X, Y, R, RR, dot, ell, poly, ln, text, glow, person } = K;
  ctx.beginPath(); ctx.rect(0, 0, AW * S, AH * S); ctx.clip();

  // ── Under wraps ──
  if (v.veiled) {
    R(0, 0, AW, AH, '#06080e');
    for (const [x, y, w, h] of _HQ_MASS) R(x, y, w, h, '#000');
    poly(_HQ_CROWN, '#000');
    poly([[796, 118], [804, 118], [801, 30], [799, 30]], '#000');
    ctx.strokeStyle = 'rgba(110,160,220,0.3)'; ctx.lineWidth = 1.5 * S;
    for (const [x, y, w, h] of _HQ_MASS) ctx.strokeRect(X(x), Y(y), w * S, h * S);
    // the hoarding round the plot
    ctx.strokeStyle = 'rgba(255,190,60,0.4)'; ctx.lineWidth = 5 * S; ctx.setLineDash([26 * S, 22 * S]);
    ctx.strokeRect(X(6), Y(6), (AW - 12) * S, (AH - 12) * S);
    ctx.setLineDash([]);
    ctx.restore();
    return;
  }

  // The reveal shows it lit and at its night best whatever the hour, and
  // whether or not the line out to it has been run yet.
  const on = e.powered || v.showcase, hr = DayNight.hour();
  const night = v.showcase || DayNight.darkness() > 0.3;
  const open = on && !night && hr >= 7 && hr < 19;
  const detail = Camera.zoom > 0.3;
  const L = (d, n, o) => on ? (night ? n : d) : o;
  const tt = on ? t : 0;                                    // nothing moves without power
  const CO   = ((typeof CityInfo !== 'undefined' && CityInfo.getCompanyName?.()) || 'Gridworks Power Co.').toUpperCase();
  const CITY = ((typeof CityInfo !== 'undefined' && CityInfo.getCityName?.()) || 'the city').toUpperCase();
  const ACC = '90,220,255', GOLD = '255,206,110';
  // Text shrunk to fit a width (company names run up to 25 letters).
  const fit = (txt, x, y, size, maxW, c, font) => {
    ctx.font = `bold ${Math.max(1, size * S)}px ${font || 'Arial Black, Arial, sans-serif'}`;
    const w = ctx.measureText(txt).width / S;
    text(txt, x, y, w > maxW ? size * maxW / w : size, c, font);
  };

  const st = _hqStats();
  const MONO = 'Courier New, monospace';
  // An LED wall set into a tower's face: dark by itself, the caller draws on it.
  const screen = (x, y, w, h) => {
    RR(x - 4, y - 4, w + 8, h + 8, 4, on ? (night ? '#0c1a2a' : '#2c4a66') : '#17191c');
    R(x, y, w, h, on ? '#03070d' : '#0c0d0f');
    if (!on) return;
    ctx.strokeStyle = `rgba(${ACC},${night ? 0.9 : 0.6})`; ctx.lineWidth = 1.4 * S; ctx.strokeRect(X(x), Y(y), w * S, h * S);
    if (night) glow(x + w / 2, y + h / 2, Math.max(w, h) * 0.9, ACC, 0.13);
  };

  const LAWN = L('#5a9246', '#1a2a1c', '#171f17'), LAWN_D = L('#4a8438', '#162416', '#131a13');
  const PAVE = L('#d8d4ca', '#5e5c58', '#2a2927'), PAVE_D = L('#bfbaae', '#4a4844', '#222120');
  const GRAN = L('#8f949c', '#3a3e46', '#232427');
  const ROAD = L('#4a4c50', '#1e2024', '#141517');
  const STEEL = L('#aab2bc', '#565e6a', '#303338'), STEEL_D = L('#7c8692', '#3e4650', '#242629');
  const ROOF_T = L('#c4c8ce', '#5a606a', '#2a2c30');
  const WATER = L('#4a94bc', '#0e2236', '#141c22');
  const SHADOW = 'rgba(0,0,0,0.24)';
  const tree = (x, y, r) => {
    ell(x + r * 0.35, y + r * 0.45, r, r * 0.55, 'rgba(0,0,0,0.25)');
    dot(x, y, r, L('#2e6a2a', '#142414', '#101a0e')); dot(x - r * 0.28, y - r * 0.28, r * 0.55, L('#3e8a36', '#1c3220', '#141c10'));
  };
  const lamp = (x, y) => {
    ln(x, y, x, y - 14, L('#3a3a38', '#222220', '#141412'), 1.6);
    dot(x, y - 15, 3, on && night ? '#fff0c0' : L('#e8e4d8', '#6a665c', '#2a2824'));
    if (on && night) glow(x, y - 15, 30, '255,236,190', 0.4);
  };

  // ── Grounds ──
  R(0, 0, AW, AH, LAWN);
  if (detail) for (let x = 0; x < AW; x += 28) R(x, 0, 14, AH, L('rgba(255,255,255,0.03)', 'rgba(255,255,255,0.01)', 'rgba(0,0,0,0)'));
  R(0, 24, AW, 30, ROAD);                                                                   // service road behind
  R(0, 1186, AW, 52, ROAD);                                                                 // the boulevard
  R(0, 1210.5, AW, 3, L('rgba(240,200,80,0.8)', 'rgba(240,200,80,0.35)', 'rgba(90,80,50,0.4)'));
  if (detail) for (let x = 12; x < AW; x += 40) { R(x, 1198, 20, 2, L('rgba(255,255,255,0.75)', 'rgba(255,255,255,0.3)', 'rgba(100,100,100,0.4)')); R(x, 1224, 20, 2, L('rgba(255,255,255,0.75)', 'rgba(255,255,255,0.3)', 'rgba(100,100,100,0.4)')); }
  R(0, 1238, AW, 42, PAVE);                                                                 // outer pavement
  if (detail) for (let x = 0; x < AW; x += 32) R(x, 1238, 1, 42, 'rgba(0,0,0,0.07)');
  // side drives from the boulevard round to the service road
  for (const dx of [176, 1392]) { R(dx, 54, 32, 1132, ROAD); if (detail) for (let y = 70; y < 1180; y += 36) R(dx + 15, y, 2, 16, L('rgba(255,255,255,0.6)', 'rgba(255,255,255,0.25)', 'rgba(100,100,100,0.3)')); }

  // ── Solar garden (back left) ──
  R(232, 76, 420, 300, LAWN_D);
  for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) {
    const x = 246 + c * 67, y = 90 + r * 47;
    R(x + 3, y + 5, 56, 30, 'rgba(0,0,0,0.22)');
    R(x, y, 56, 30, L('#1e3f7a', '#0e1c36', '#15171c'));
    if (detail) { R(x, y + 14.5, 56, 1, L('#8ab0e0', '#2a4470', '#26282e')); for (let k = 1; k < 4; k++) R(x + k * 14, y, 1, 30, L('#8ab0e0', '#2a4470', '#26282e')); }
    if (on && !night) poly([[x + 6, y], [x + 22, y], [x + 8, y + 30], [x, y + 30], [x, y + 12]], 'rgba(255,255,255,0.10)');
  }

  // ── The campus's own switchyard (back right) ──
  R(948, 76, 420, 300, L('#9a968c', '#3c3a36', '#24231f'));                               // gravel
  ctx.strokeStyle = L('#5a5e64', '#2c3036', '#1c1d20'); ctx.lineWidth = 2 * S; ctx.strokeRect(X(952), Y(80), 412 * S, 292 * S);
  for (let k = 0; k < 3; k++) {
    const x = 990 + k * 128, y = 240;
    R(x + 5, y + 7, 84, 70, SHADOW);
    RR(x, y, 84, 70, 4, STEEL_D); RR(x + 6, y + 6, 72, 46, 3, STEEL);
    for (let f = 0; f < 7; f++) R(x + 8 + f * 10, y + 54, 6, 14, L('#646e7a', '#343a44', '#1e2023'));   // radiator fins
    for (let b = 0; b < 3; b++) { dot(x + 20 + b * 22, y + 20, 5, L('#d8d2c2', '#6a665c', '#33312c')); dot(x + 20 + b * 22, y + 20, 2.4, L('#7a5a3a', '#3c2c1c', '#1c1610')); }
    if (on) dot(x + 74, y + 60, 2.4, Math.sin(tt * 3 + k) > 0 ? '#60ff90' : '#1c6a34');
    if (on && night) glow(x + 42, y + 30, 70, ACC, 0.12);
  }
  for (const gy of [112, 176]) {                                                           // bus gantries
    ln(972, gy, 1344, gy, STEEL_D, 3);
    for (let k = 0; k < 7; k++) { const x = 980 + k * 60; ln(x, gy - 14, x, gy + 22, STEEL, 2.4); dot(x, gy, 3.4, L('#d8d2c2', '#6a665c', '#33312c')); }
    if (detail) for (let k = 0; k < 3; k++) ln(972, gy - 8 + k * 8, 1344, gy - 8 + k * 8, L('rgba(40,40,40,0.5)', 'rgba(0,0,0,0.5)', 'rgba(0,0,0,0.4)'), 0.8);
  }
  if (on && detail) for (let k = 0; k < 3; k++) {                                          // corona on the bus
    const u = (tt * 0.7 + k * 0.37) % 1;
    dot(980 + u * 360, 112 + (k % 2) * 64, 1.8, `rgba(${ACC},${(0.9 * Math.sin(u * Math.PI)).toFixed(3)})`);
  }

  // ── Tree belts and the garden walk between the two yards ──
  R(676, 76, 248, 300, LAWN_D);
  R(790, 76, 20, 300, PAVE_D);
  for (let y = 100; y <= 360; y += 44) { tree(730, y, 15); tree(870, y, 15); }
  for (let y = 90; y <= 1160; y += 52) { tree(60, y, 17); tree(124, y + 26, 15); tree(1476, y + 26, 15); tree(1540, y, 17); }
  for (let x = 250; x <= 1350; x += 58) if (x < 640 || x > 960) tree(x, 410 + (x % 3) * 4, 13);

  // ── Fleet yard (west) ──
  R(232, 596, 92, 300, L('#5a5c60', '#26282c', '#18191b'));
  if (detail) for (let k = 0; k <= 6; k++) R(236, 606 + k * 46, 84, 1.4, L('rgba(255,255,255,0.6)', 'rgba(255,255,255,0.25)', 'rgba(100,100,100,0.3)'));
  for (let k = 0; k < 6; k++) {
    if (k === 2 && open) continue;                                                         // one out on a call by day
    const y = 612 + k * 46;
    RR(246, y + 3, 66, 34, 4, SHADOW);
    RR(244, y, 66, 34, 4, L('#f0b820', '#7a5c14', '#33291a'));                              // a bucket truck, from above
    R(292, y + 4, 14, 26, L('#1e2a36', '#0c1218', '#101214'));                             // cab glass
    R(250, y + 13, 36, 8, L('#e8e8e4', '#6a6a66', '#2c2c2a'));                             // boom
    dot(252, y + 17, 6, L('#e8e8e4', '#6a6a66', '#2c2c2a'));
  }

  // ── Helipad (east) ──
  R(1276, 596, 92, 300, L('#5a5c60', '#26282c', '#18191b'));
  {
    const hx = 1322, hy = 690;
    dot(hx, hy, 40, L('#3e4044', '#1a1c20', '#131416'));
    ctx.strokeStyle = L('#f0d040', '#7a6a20', '#33301a'); ctx.lineWidth = 3 * S;
    ctx.beginPath(); ctx.arc(X(hx), Y(hy), 34 * S, 0, 6.283); ctx.stroke();
    text('H', hx, hy + 1, 34, L('rgba(255,255,255,0.85)', 'rgba(255,255,255,0.35)', 'rgba(120,120,120,0.4)'));
    if (on && night) for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; dot(hx + Math.cos(a) * 40, hy + Math.sin(a) * 40, 1.8, Math.floor(tt * 2 + k) % 2 ? '#60ff90' : '#1c6a34'); }
    // the company helicopter
    ell(hx + 6, hy + 8, 22, 9, 'rgba(0,0,0,0.3)');
    ell(hx, hy, 17, 8, L('#f4f4f0', '#8a8a86', '#3a3a38'));
    R(hx + 12, hy - 1.5, 26, 3, L('#f4f4f0', '#8a8a86', '#3a3a38'));
    R(hx - 12, hy - 2.5, 24, 5, `rgba(${GOLD},${on ? 0.95 : 0.3})`);
    ell(hx - 10, hy, 5, 5, L('#1e2a36', '#0c1218', '#101214'));
    if (on) { ell(hx, hy, 34, 34, 'rgba(220,230,240,0.10)'); const a = tt * 22; ln(hx - Math.cos(a) * 34, hy - Math.sin(a) * 34, hx + Math.cos(a) * 34, hy + Math.sin(a) * 34, 'rgba(40,44,50,0.55)', 2); }
    else ln(hx - 30, hy - 14, hx + 30, hy + 14, '#26282c', 2);
    // a hangar behind the pad
    R(1284, 778, 80, 8, ROOF_T); R(1284, 786, 80, 96, STEEL); R(1292, 812, 64, 70, L('#3a4450', '#161c24', '#1a1c1f'));
    if (detail) for (let k = 0; k < 7; k++) R(1292, 818 + k * 9, 64, 1, 'rgba(0,0,0,0.25)');
  }

  // ── Forecourt ──
  R(232, 960, 1136, 226, PAVE);
  if (detail) { for (let x = 232; x < 1368; x += 36) R(x, 960, 1, 226, 'rgba(0,0,0,0.06)'); for (let y = 960; y < 1186; y += 36) R(232, y, 1136, 1, 'rgba(0,0,0,0.06)'); }
  R(700, 960, 200, 226, GRAN);                                                             // the carpet of dark granite up to the doors
  // reflecting pools, with the towers standing in them
  for (const [x0, cx] of [[262, 440], [1018, 1160]]) {
    R(x0 - 8, 1012, 336, 126, PAVE_D);
    R(x0, 1020, 320, 110, WATER);
    BldWater.draw(ctx, 'rect', X(x0), Y(1020), 320 * S, 110 * S, tt, { still: !on, lights: night && on ? [[X(cx - 34), Y(1020), GOLD], [X(cx + 34), Y(1020), GOLD]] : null });
    if (on) for (let k = 0; k < 3; k++) R(cx - 46 + k * 34, 1024, 24, 102, night ? `rgba(${GOLD},${0.16 - k * 0.03})` : `rgba(255,255,255,${0.16 - k * 0.03})`);   // the tower above, standing in it
    // a row of jets down the middle, dancing in a wave, lit from below at night
    if (on) for (let j = 0; j < 9; j++) {
      const jx = x0 + 32 + j * 32, hgt = 10 + 9 * Math.sin(tt * 1.6 + j * 0.7);
      if (night) glow(jx, 1076, 20, j % 2 ? ACC : GOLD, 0.5);
      ell(jx, 1077, 7, 2.6, 'rgba(255,255,255,0.3)');
      poly([[jx - 2.2, 1076], [jx + 2.2, 1076], [jx + 0.6, 1076 - hgt], [jx - 0.6, 1076 - hgt]], 'rgba(235,248,255,0.8)');
      for (let d = 0; d < 3; d++) { const u = (tt * 1.3 + d / 3 + j * 0.21) % 1; dot(jx + (d - 1) * 5 * u, 1076 - hgt + u * u * hgt, 1.2, `rgba(230,246,255,${(0.8 * (1 - u)).toFixed(3)})`); }
    }
  }
  // light set into the paving: strips either side of the granite, chasing toward the doors
  for (const sx of [694, 906]) {
    R(sx - 1.5, 984, 3, 200, L('#5a6470', '#1c2630', '#1a1b1e'));
    if (on) for (let k = 0; k < 5; k++) {
      const u = (tt * 0.35 + k / 5) % 1, y = 1184 - u * 200;
      R(sx - 1.5, y - 14, 3, 14, `rgba(${ACC},${(0.95 * Math.sin(u * Math.PI)).toFixed(3)})`);
      if (night) glow(sx, y - 7, 14, ACC, 0.45 * Math.sin(u * Math.PI));
    }
  }
  // flower beds in the company's colours, between the flags
  if (detail) for (let b = 0; b < 10; b++) {
    const bx = 290 + b * 96 + (b > 4 ? 44 : 0);
    if (b === 4 || b === 5) continue;
    RR(bx, 1156, 56, 14, 5, L('#3a7a30', '#162616', '#141a14'));
    for (let k = 0; k < 7; k++) dot(bx + 6 + k * 7.4, 1163 + (k % 2 ? 2 : -2), 2.6, (b + k) % 2 ? L('#ffd040', '#7a6420', '#2e2a1a') : L('#40c8f0', '#1c5870', '#1a262a'));
  }
  // the ring fountain and the emblem inlaid in it
  {
    const fx = 800, fy = 1078;
    dot(fx, fy, 96, PAVE_D); dot(fx, fy, 90, WATER);
    BldWater.draw(ctx, 'ell', X(fx - 90), Y(fy - 90), 180 * S, 180 * S, tt, { still: !on, glow: on ? GOLD : null });
    dot(fx, fy, 66, GRAN);
    dot(fx, fy, 58, L('#2a2e36', '#14161c', '#18191c'));
    ctx.strokeStyle = `rgba(${GOLD},${on ? (night ? 1 : 0.85) : 0.25})`; ctx.lineWidth = 5 * S;
    ctx.beginPath(); ctx.arc(X(fx), Y(fy), 48 * S, 0, 6.283); ctx.stroke();
    poly(_HQ_BOLT.map(([x, y]) => [fx + x * 1.25, fy + y * 1.25]), `rgba(${GOLD},${on ? 1 : 0.3})`);
    if (on && night) glow(fx, fy, 120, GOLD, 0.28);
    if (on) for (let d = 0; d < 20; d++) {                                                  // jets, arcing inward
      const a = d / 20 * 6.283, u = (tt * 0.9 + d * 0.13) % 1, r = 86 - u * 16;
      dot(fx + Math.cos(a) * r, fy + Math.sin(a) * r - Math.sin(u * Math.PI) * 9, 1.7, `rgba(225,245,255,${(0.85 * (1 - u * 0.6)).toFixed(3)})`);
    }
  }
  for (const [x, y] of [[250, 984], [650, 984], [950, 984], [1350, 984], [250, 1164], [650, 1164], [950, 1164], [1350, 1164]]) lamp(x, y);
  for (const x of [640, 960]) for (let y = 1030; y <= 1150; y += 40) tree(x, y, 12);
  // flags along the boulevard: the company's colours
  for (let f = 0; f < 12; f++) {
    const fx = 262 + f * 96 + (f > 5 ? 20 : 0);
    if (f === 5 || f === 6) continue;
    dot(fx, 1178, 2.4, STEEL_D);
    ln(fx, 1178, fx, 1134, L('#e0e0dc', '#8a8a86', '#3a3a38'), 1.6);
    const pts = [];
    for (let k = 0; k <= 5; k++) pts.push([fx + k * 4.4, 1135 + Math.sin(tt * 4 + k * 0.8 + f) * 1.6 * (k / 5)]);
    for (let k = 5; k >= 0; k--) pts.push([fx + k * 4.4, 1149 + Math.sin(tt * 4 + k * 0.8 + f) * 1.6 * (k / 5)]);
    poly(pts, f % 2 ? L('#f0c040', '#8a6c20', '#3a3220') : L('#1e6a9a', '#123a56', '#1c262c'));
  }
  if (open) for (let p = 0; p < 22; p++) {                                                  // staff and visitors
    const u = (t * (0.008 + _cmFrac(p) * 0.012) + _cmFrac(p * 5)) % 1;
    const vx = 250 + (p % 2 ? u : 1 - u) * 1100, vy = 968 + _cmFrac(p * 9) * 36 + (p % 3 === 0 ? 172 : 0);
    person(vx, vy, _N_SHIRT[p % 8], _N_SKIN[p % 6], Math.abs(Math.sin(t * 6 + p)) * 0.3, 1.7);
  }

  // ── Shadows the towers throw on the ground (sun from the upper left) ──
  // Every stage drops one down its right-hand side, onto the lawn and the
  // yards beside it, and the podium one across the forecourt. All one path,
  // filled once, so where two overlap the ground is no darker.
  {
    const D = 38;                                                                           // how far a shadow reaches
    ctx.fillStyle = on && night ? 'rgba(0,0,0,0.42)' : 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    const quad = pts => { pts.forEach(([x, y], i) => i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))); ctx.closePath(); };
    for (const [x, y, w, h] of _HQ_MASS) quad([[x + w, y], [x + w + D, y + D * 0.8], [x + w + D, y + h + D * 0.8], [x + w, y + h]]);
    quad([[888, 190], [848, 118], [848 + D, 118 + D * 0.8], [888 + D, 190 + D * 0.8]]);                // the crown
    quad([[801, 30], [801 + D, 30 + D * 0.8], [805 + D, 118 + D * 0.8], [805, 118]]);                  // the spire
    quad([[290, 960], [1310, 960], [1310 + D, 960 + D * 0.8], [290 + D, 960 + D * 0.8]]);              // the podium, on the forecourt
    ctx.fill();
  }

  // ── Glass ──
  const GL = on ? (night ? ['#1c3050', '#10203a', '#091626'] : ['#a8d8f2', '#62a2cc', '#2f6690']) : ['#26292e', '#1c1e22', '#141518'];
  const MULL = L('rgba(16,46,76,0.34)', 'rgba(0,0,0,0.5)', 'rgba(0,0,0,0.4)');
  const FH = 11;                                                                            // a storey
  const seg = (cx, y0, y1, hw, id, grid) => {
    const g = ctx.createLinearGradient(X(cx - hw), 0, X(cx + hw), 0);
    g.addColorStop(0, GL[0]); g.addColorStop(0.42, GL[1]); g.addColorStop(1, GL[2]);
    ctx.fillStyle = g; ctx.fillRect(X(cx - hw), Y(y0), 2 * hw * S, (y1 - y0) * S);
    if (on && !night) {                                                                     // the sky in it
      const h = y1 - y0;
      poly([[cx - hw, y0 + h * 0.20], [cx - hw * 0.25, y0], [cx + hw * 0.15, y0], [cx - hw, y0 + h * 0.46]], 'rgba(255,255,255,0.13)');
      poly([[cx - hw, y0 + h * 0.62], [cx + hw * 0.7, y0], [cx + hw, y0], [cx + hw, y0 + h * 0.06], [cx - hw, y0 + h * 0.82]], 'rgba(255,255,255,0.07)');
    }
    if (detail) {
      for (let y = y0 + FH; y < y1; y += FH) R(cx - hw, y, 2 * hw, 1, MULL);
      for (let x = cx - hw + 12; x < cx + hw - 2; x += 12) R(x, y0, 0.8, y1 - y0, MULL);
    }
    if (on && night) {                                                                      // floors working late, in runs
      const n = detail ? 3 : 1;
      let f = 0;
      for (let y = y0 + 2.5; y < y1 - FH + 3; y += FH, f++) for (let k = 0; k < n; k++) {
        const h1 = _cmFrac(id * 31 + f * 7 + k * 13.7), h2 = _cmFrac(id * 17 + f * 3.3 + k * 29 + 5);
        if (h1 < 0.2) continue;
        const x = cx - hw + 3 + h2 * (2 * hw - 16), w = Math.min(cx + hw - 3 - x, 10 + h1 * hw * 0.8);
        R(x, y, w, FH - 4, h1 > 0.82 ? 'rgba(175,228,255,0.9)' : h1 > 0.5 ? 'rgba(255,220,150,0.9)' : 'rgba(255,200,120,0.62)');
      }
    }
    if (grid) {                                                                             // the diagrid: one path of crossing braces
      const h = y1 - y0, step = 2 * hw / grid;
      ctx.save(); ctx.beginPath(); ctx.rect(X(cx - hw), Y(y0), 2 * hw * S, h * S); ctx.clip();
      ctx.strokeStyle = on ? (night ? `rgba(${GOLD},0.34)` : 'rgba(255,255,255,0.42)') : 'rgba(0,0,0,0.3)'; ctx.lineWidth = 2 * S;
      ctx.beginPath();
      for (let x = cx - hw - h; x <= cx + hw; x += step) { ctx.moveTo(X(x), Y(y1)); ctx.lineTo(X(x + h), Y(y0)); ctx.moveTo(X(x + h), Y(y1)); ctx.lineTo(X(x), Y(y0)); }
      ctx.stroke(); ctx.restore();
    }
    R(cx - hw - 3, y0, 3, y1 - y0, STEEL); R(cx + hw, y0, 3, y1 - y0, STEEL_D);          // corner fins
    if (on) { R(cx - hw - 1, y0, 1.6, y1 - y0, `rgba(${ACC},${night ? 0.95 : 0.4})`); R(cx + hw - 0.6, y0, 1.6, y1 - y0, `rgba(${ACC},${night ? 0.8 : 0.3})`); }
  };
  // A setback: the roof of the storey below, seen from above, with its rail.
  const ledge = (cx, y, hw, garden) => {
    R(cx - hw - 5, y - 7, 2 * hw + 10, 9, ROOF_T);
    R(cx - hw - 5, y + 2, 2 * hw + 10, 2, STEEL_D);
    if (garden && detail) for (let x = cx - hw + 6; x < cx + hw - 4; x += 16) dot(x, y - 3, 3.4, L('#3e8a36', '#1c3220', '#141c10'));
    if (on && night) R(cx - hw - 5, y - 8, 2 * hw + 10, 1.2, `rgba(${ACC},0.8)`);
  };
  const beacon = (x, y, ph) => {
    const b = on && Math.sin(t * 2.4 + ph) > 0.5;
    dot(x, y, 2.4, b ? '#ff4040' : L('#7a2020', '#4a1414', '#2a1010'));
    if (b) glow(x, y, 26, '255,60,60', night ? 0.7 : 0.35);
  };
  // A pulse of light climbing an edge.
  const riser = (x, y0, y1, ph, rgb) => {
    if (!on) return;
    const u = (tt * 0.28 + ph) % 1, y = y1 - (y1 - y0) * u;
    R(x - 1.2, y, 2.4, Math.min(34, y1 - y), `rgba(${rgb},${(0.95 * Math.sin(u * Math.PI)).toFixed(3)})`);
    if (night) glow(x, y, 16, rgb, 0.5 * Math.sin(u * Math.PI));
  };

  // floodlights behind everything, sweeping up from the podium roof
  if (on && night) for (const [bx, ph] of [[330, 0], [1270, 2.1], [560, 4.0], [1040, 5.3]]) {
    const a = -Math.PI / 2 + Math.sin(tt * 0.35 + ph) * 0.5, len = 780;
    poly([[bx, 838], [bx + Math.cos(a - 0.045) * len, 838 + Math.sin(a - 0.045) * len], [bx + Math.cos(a + 0.045) * len, 838 + Math.sin(a + 0.045) * len]], 'rgba(170,225,255,0.07)');
  }
  if (on && night) { glow(800, 300, 420, ACC, 0.16); glow(800, 150, 190, GOLD, 0.22); }

  // ── West and east towers ──
  seg(440, 520, 840, 100, 1); seg(440, 420, 520, 78, 2);
  ledge(440, 520, 100, true);
  R(362, 412, 156, 9, ROOF_T);
  if (detail) for (let x = 372; x < 512; x += 14) dot(x, 414, 4.4, L('#3e8a36', '#1c3220', '#141c10'));   // roof garden
  seg(1160, 560, 840, 100, 3); seg(1160, 470, 560, 78, 4);
  ledge(1160, 560, 100, false);
  R(1082, 462, 156, 9, ROOF_T);
  ln(1130, 462, 1130, 418, STEEL, 2); ln(1150, 462, 1150, 434, STEEL, 1.6); ln(1196, 462, 1196, 428, STEEL, 1.6);   // masts
  ell(1196, 440, 12, 7, STEEL); dot(1196, 440, 2.4, STEEL_D);
  beacon(1130, 416, 1.3); beacon(440, 410, 2.6);
  riser(340, 520, 840, 0.0, ACC); riser(540, 520, 840, 0.5, ACC); riser(1060, 560, 840, 0.25, ACC); riser(1260, 560, 840, 0.75, ACC);

  // West tower's wall: what the grid's power is made of, right now.
  {
    const x0 = 356, y0 = 556, w = 168, h = 262;
    screen(x0, y0, w, h);
    if (on) {
      text('GENERATION MIX', x0 + w / 2, y0 + 14, 10, `rgba(${ACC},0.95)`, MONO);
      R(x0 + 8, y0 + 24, w - 16, 1, `rgba(${ACC},0.4)`);
      if (!st.mix.length) text('NO GENERATION', x0 + w / 2, y0 + h / 2, 11, '#ff7a6a', MONO);
      // the whole mix as one stacked bar, then a row a source
      let bx = x0 + 8;
      for (const m of st.mix) { const bw = (w - 16) * m.share; R(bx, y0 + 31, Math.max(0.5, bw - 1), 12, m.col); bx += bw; }
      st.mix.forEach((m, i) => {
        const y = y0 + 64 + i * 33;
        R(x0 + 8, y + 9, w - 16, 5, 'rgba(255,255,255,0.09)');
        R(x0 + 8, y + 9, (w - 16) * m.share, 5, m.col);
        if (!detail) return;
        R(x0 + 8, y - 5, 7, 7, m.col);
        text(m.label, x0 + 20, y - 1, 8.5, '#e4edf6', MONO, 'left');
        text(`${Math.round(m.share * 100)}%`, x0 + w - 8, y - 1, 10, m.col, MONO, 'right');
      });
    }
  }
  // East tower's wall: the city it all goes to.
  {
    const x0 = 1076, y0 = 596, w = 168, h = 222;
    screen(x0, y0, w, h);
    if (on) {
      text(CITY, x0 + w / 2, y0 + 14, 10, `rgba(${ACC},0.95)`, MONO);
      R(x0 + 8, y0 + 24, w - 16, 1, `rgba(${ACC},0.4)`);
      st.rows.forEach(([k, val], i) => {
        const y = y0 + 44 + i * 31;
        if (detail) text(k, x0 + 10, y - 8, 7, 'rgba(160,200,230,0.85)', MONO, 'left');
        fit(val, x0 + w / 2, y + 6, 15, w - 20, i === 2 ? '#7dffa8' : '#ffe9a8');
        if (i < 5) R(x0 + 8, y + 17, w - 16, 0.6, 'rgba(255,255,255,0.1)');
      });
    }
  }

  // ── Skybridges ──
  for (const [x, y] of [[540, 640], [950, 690]]) {
    R(x, y + 22, 110, 4, SHADOW);
    R(x, y, 110, 22, on ? (night ? '#15263c' : '#7ab4d8') : '#1c1e22');
    R(x, y, 110, 3, STEEL); R(x, y + 19, 110, 3, STEEL_D);
    if (detail) for (let k = 1; k < 9; k++) R(x + k * 12.2, y + 3, 0.8, 16, MULL);
    if (on && night) { R(x + 2, y + 7, 106, 8, 'rgba(255,220,150,0.85)'); glow(x + 55, y + 11, 60, GOLD, 0.2); }
    if (on) { const u = (tt * 0.12 + x * 0.01) % 1; person(x + 8 + (u < 0.5 ? u * 2 : 2 - u * 2) * 94, y + 17, _N_SHIRT[x % 8], _N_SKIN[x % 6], 0, 1.3); }
  }

  // ── The main tower ──
  seg(800, 540, 840, 150, 5, 5); seg(800, 330, 512, 120, 6, 4); seg(800, 190, 304, 92, 7, 3);
  // Each setback is a sloped glass atrium rather than a flat roof, lit from inside.
  for (const [yb, hb, yt, ht] of [[540, 150, 512, 120], [330, 120, 304, 92]]) {
    const g = ctx.createLinearGradient(0, Y(yt), 0, Y(yb));
    g.addColorStop(0, on ? (night ? '#ffe2a0' : '#e8f6ff') : '#2a2c30'); g.addColorStop(1, on ? (night ? '#b8823a' : '#8cc4e8') : '#1c1e22');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(X(800 - hb - 3), Y(yb)); ctx.lineTo(X(800 + hb + 3), Y(yb)); ctx.lineTo(X(800 + ht), Y(yt)); ctx.lineTo(X(800 - ht), Y(yt)); ctx.closePath(); ctx.fill();
    for (let k = 0; k <= 10; k++) { const u = k / 10; ln(800 - hb + u * 2 * hb, yb, 800 - ht + u * 2 * ht, yt, STEEL_D, 0.9); }
    R(800 - hb - 5, yb - 1.5, 2 * hb + 10, 3, STEEL); R(800 - ht - 2, yt - 1.5, 2 * ht + 4, 2.5, STEEL);
    if (on && night) glow(800, (yb + yt) / 2, hb * 1.2, GOLD, 0.22);
  }
  // the sky lobby: a double-height floor lit right across
  R(680, 414, 240, 20, on ? (night ? 'rgba(255,226,160,0.92)' : 'rgba(235,248,255,0.5)') : 'rgba(0,0,0,0.25)');
  R(680, 412, 240, 2, STEEL); R(680, 434, 240, 2, STEEL);
  if (detail && on) for (let p = 0; p < 7; p++) person(696 + p * 34 + Math.sin(tt * 0.5 + p * 2) * 8, 433, _N_SHIRT[(p + 2) % 8], _N_SKIN[p % 6], 0, 1.2);
  if (on && night) glow(800, 424, 170, GOLD, 0.2);
  // the spine: a strip of brighter glass up the middle of the upper stages, with the lifts in it
  for (const [y0, y1] of [[196, 300], [336, 410], [438, 508]]) {
    R(786, y0, 28, y1 - y0, on ? (night ? 'rgba(120,220,255,0.16)' : 'rgba(255,255,255,0.18)') : 'rgba(0,0,0,0.2)');
    R(786, y0, 1.2, y1 - y0, STEEL); R(812.8, y0, 1.2, y1 - y0, STEEL);
  }
  if (on) for (let k = 0; k < 2; k++) {
    const u = 0.5 + 0.5 * Math.sin(tt * (0.22 + k * 0.07) + k * 2.4), y = 496 - u * 150;
    RR(789 + k * 13, y, 9, 12, 2, night ? '#fff4d0' : '#f4f8fc');
    if (night) glow(793.5 + k * 13, y + 6, 18, '255,240,200', 0.55);
  }
  // light fins up the faces
  if (on) for (const [fx, y0, y1] of [[725, 546, 600], [875, 546, 600], [740, 336, 410], [860, 336, 410], [754, 196, 300], [846, 196, 300]]) {
    R(fx - 1, y0, 2, y1 - y0, `rgba(${GOLD},${night ? 0.85 : 0.4})`);
  }

  // ── The media wall: what the company is generating, live ──
  {
    const x0 = 668, y0 = 600, w = 264, h = 214, cx = 800;
    screen(x0, y0, w, h);
    if (on) {
      const blink = Math.sin(t * 5) > 0;
      dot(x0 + 14, y0 + 15, 3.2, blink ? '#ff4a4a' : '#5a1c1c');
      text('LIVE', x0 + 22, y0 + 15.5, 9, '#ff8a8a', MONO, 'left');
      text('GRID OUTPUT', x0 + w - 10, y0 + 15.5, 9, `rgba(${ACC},0.95)`, MONO, 'right');
      R(x0 + 8, y0 + 26, w - 16, 1, `rgba(${ACC},0.4)`);
      // the number
      if (night) glow(cx, y0 + 62, 150, GOLD, 0.22);
      fit(formatPower(st.gen), cx, y0 + 62, 50, w - 30, '#fff1c4');
      fit(`DEMAND ${formatPower(st.con)}   RESERVE ${st.reserve >= 0 ? '+' : ''}${st.reserve}%`, cx, y0 + 100, 9.5, w - 24, st.reserve < 5 ? '#ff8a6a' : '#9fe8ff', MONO);
      // the load bar: how much of that is spoken for
      R(x0 + 12, y0 + 112, w - 24, 7, 'rgba(255,255,255,0.1)');
      R(x0 + 12, y0 + 112, (w - 24) * st.load, 7, st.load > 0.95 ? '#ff6a4a' : st.load > 0.8 ? '#ffc04a' : '#5ae0a0');
      // the last minute: generation filled in gold, demand a line over it
      const gx = x0 + 12, gy = y0 + 130, gw = w - 24, gh = h - 142, H0 = st.hist, n = H0.length;
      if (detail) for (let k = 1; k < 4; k++) R(gx, gy + gh * k / 4, gw, 0.6, 'rgba(255,255,255,0.08)');
      if (n > 1) {
        let top = 1;
        for (const smp of H0) top = Math.max(top, smp.gen, smp.con);
        top *= 1.12;
        const px2 = i => gx + gw * i / (n - 1), py2 = val => gy + gh * (1 - val / top);
        ctx.beginPath(); ctx.moveTo(X(gx), Y(gy + gh));
        H0.forEach((smp, i) => ctx.lineTo(X(px2(i)), Y(py2(smp.gen))));
        ctx.lineTo(X(gx + gw), Y(gy + gh)); ctx.closePath();
        const gr = ctx.createLinearGradient(0, Y(gy), 0, Y(gy + gh));
        gr.addColorStop(0, `rgba(${GOLD},0.75)`); gr.addColorStop(1, `rgba(${GOLD},0.08)`);
        ctx.fillStyle = gr; ctx.fill();
        ctx.strokeStyle = '#fff1c4'; ctx.lineWidth = 1.6 * S; ctx.beginPath();
        H0.forEach((smp, i) => i ? ctx.lineTo(X(px2(i)), Y(py2(smp.gen))) : ctx.moveTo(X(px2(i)), Y(py2(smp.gen)))); ctx.stroke();
        ctx.strokeStyle = `rgba(${ACC},0.95)`; ctx.lineWidth = 1.4 * S; ctx.beginPath();
        H0.forEach((smp, i) => i ? ctx.lineTo(X(px2(i)), Y(py2(smp.con))) : ctx.moveTo(X(px2(i)), Y(py2(smp.con)))); ctx.stroke();
        dot(gx + gw, py2(H0[n - 1].gen), 2.6, '#ffffff');
      }
      R(gx, gy + gh, gw, 1, `rgba(${ACC},0.5)`);
      // a slow sheen crossing the glass over it
      const sh = (tt * 0.12) % 1.6 - 0.3;
      if (sh > -0.2 && sh < 1.1) { ctx.save(); ctx.beginPath(); ctx.rect(X(x0), Y(y0), w * S, h * S); ctx.clip(); poly([[x0 + w * sh, y0], [x0 + w * sh + 26, y0], [x0 + w * sh - 34, y0 + h], [x0 + w * sh - 60, y0 + h]], 'rgba(255,255,255,0.05)'); ctx.restore(); }
    }
  }
  riser(650, 540, 840, 0.1, GOLD); riser(950, 540, 840, 0.6, GOLD);
  riser(680, 330, 512, 0.35, GOLD); riser(920, 330, 512, 0.85, GOLD);
  riser(708, 190, 304, 0.2, GOLD); riser(892, 190, 304, 0.7, GOLD);
  // the emblem, high on the face
  {
    const ex = 800, ey = 258;
    if (on && night) glow(ex, ey, 110, GOLD, 0.42);
    dot(ex, ey, 46, L('#16324e', '#0a1626', '#151619'));
    ctx.strokeStyle = `rgba(${GOLD},${on ? 1 : 0.25})`; ctx.lineWidth = 4.5 * S;
    ctx.beginPath(); ctx.arc(X(ex), Y(ey), 40 * S, 0, 6.283); ctx.stroke();
    if (on) {                                                                               // the ring round it is the load gauge
      ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 3 * S; ctx.beginPath(); ctx.arc(X(ex), Y(ey), 47 * S, 0, 6.283); ctx.stroke();
      ctx.strokeStyle = st.load > 0.95 ? '#ff6a4a' : `rgba(${ACC},0.95)`; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(X(ex), Y(ey), 47 * S, -Math.PI / 2, -Math.PI / 2 + 6.283 * Math.max(0.02, st.load)); ctx.stroke(); ctx.lineCap = 'butt';
      const a = tt * 0.9; dot(ex + Math.cos(a) * 47, ey + Math.sin(a) * 47, 2.2, '#ffffff');
    }
    poly(_HQ_BOLT.map(([x, y]) => [ex + x, ey + y]), on ? '#ffe9a8' : '#4a4436');
  }
  // the crown: a lattice of glass and gold, lit from inside
  {
    const g = ctx.createLinearGradient(X(712), 0, X(888), 0);
    g.addColorStop(0, GL[0]); g.addColorStop(0.42, on && night ? '#2a4a70' : GL[1]); g.addColorStop(1, GL[2]);
    ctx.fillStyle = g; ctx.beginPath(); _HQ_CROWN.forEach(([x, y], i) => i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))); ctx.closePath(); ctx.fill();
    const gc = `rgba(${GOLD},${on ? (night ? 0.95 : 0.7) : 0.2})`;
    for (let k = 0; k <= 8; k++) { const u = k / 8; ln(712 + u * 176, 190, 752 + u * 96, 118, gc, 1.2); }
    if (detail) for (let k = 1; k < 4; k++) { const u = k / 4; ln(712 + 40 * u, 190 - 72 * u, 888 - 40 * u, 190 - 72 * u, gc, 1); }
    ln(712, 190, 752, 118, gc, 2.2); ln(888, 190, 848, 118, gc, 2.2); ln(752, 118, 848, 118, gc, 2.2);
    R(706, 188, 188, 4, STEEL);
    if (on && night) glow(800, 150, 90, '255,240,200', 0.3);
    // the core held in it: a small sun, beating with the grid
    if (on) {
      const beat = 0.8 + 0.2 * Math.sin(tt * 3.2), cy = 156;
      glow(800, cy, 46 * beat, '255,250,230', night ? 0.95 : 0.7);
      glow(800, cy, 90, '255,140,230', night ? 0.35 : 0.16);
      dot(800, cy, 12 * beat, '#ffffff'); dot(800, cy, 18 * beat, 'rgba(255,220,250,0.35)');
      for (let k = 0; k < 3; k++) { const a = tt * 1.4 + k * 2.094; ln(800 + Math.cos(a) * 12, cy + Math.sin(a) * 12, 800 + Math.cos(a) * 26, cy + Math.sin(a) * 26, 'rgba(255,240,255,0.7)', 1.2); }
    } else dot(800, 156, 8, '#2a2c30');
  }
  // the spire, and the plasma turning round it
  {
    const cx = 800, cy = 74;
    const ring = (rot, front) => {
      if (!on) return;
      ctx.strokeStyle = `rgba(${front ? ACC : '255,140,230'},${night ? 0.85 : 0.6})`; ctx.lineWidth = 2.2 * S;
      ctx.beginPath(); ctx.ellipse(X(cx), Y(cy), 52 * S, 13 * S, rot, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2); ctx.stroke();
    };
    ring(0.38, false); ring(-0.38, false);
    poly([[795, 118], [805, 118], [801.2, 30], [798.8, 30]], STEEL);
    R(799.4, 30, 1.2, 88, L('rgba(255,255,255,0.6)', 'rgba(255,255,255,0.25)', 'rgba(0,0,0,0)'));
    ring(0.38, true); ring(-0.38, true);
    if (on) for (let k = 0; k < 2; k++) {                                                   // a bunch on each ring
      const rot = k ? -0.38 : 0.38, a = tt * (k ? -2.6 : 2.2) + k * 2;
      const ex = Math.cos(a) * 52, ey = Math.sin(a) * 13;
      const x = cx + ex * Math.cos(rot) - ey * Math.sin(rot), y = cy + ex * Math.sin(rot) + ey * Math.cos(rot);
      glow(x, y, 20, k ? '255,140,230' : ACC, 0.85); dot(x, y, 2.6, '#ffffff');
    }
    if (on) glow(cx, cy, 70, ACC, night ? 0.3 : 0.14);
    beacon(800, 29, 0);
  }

  // ── The podium ──
  R(290, 838, 1020, 24, ROOF_T);                                                          // its roof, from above
  if (detail) for (let x = 304; x < 1296; x += 44) if (Math.abs(x - 440) > 110 && Math.abs(x - 800) > 160 && Math.abs(x - 1160) > 110) RR(x, 843, 30, 13, 2, L('#7ab4d8', '#1a2c44', '#1c1e22'));   // skylights
  R(290, 860, 1020, 4, STEEL_D);
  {
    const g = ctx.createLinearGradient(X(290), 0, X(1310), 0);
    g.addColorStop(0, GL[0]); g.addColorStop(0.5, GL[1]); g.addColorStop(1, GL[2]);
    ctx.fillStyle = g; ctx.fillRect(X(290), Y(864), 1020 * S, 96 * S);
  }
  for (let x = 290; x <= 1310; x += 60) R(x - 3, 864, 6, 96, STEEL);                        // piers
  if (on && night) for (let k = 0; k < 17; k++) if (k < 7 || k > 9) R(296 + k * 60, 930, 48, 26, _cmFrac(k * 3.1) > 0.2 ? 'rgba(255,220,150,0.85)' : 'rgba(170,225,255,0.5)');   // the lobby, lit
  // the ticker
  R(290, 866, 1020, 16, '#05080c');
  if (on) {
    ctx.save(); ctx.beginPath(); ctx.rect(X(292), Y(866), 1016 * S, 16 * S); ctx.clip();
    const msg = `${CO}  ◆  GENERATING ${formatPower(st.gen)}  ◆  POWERING ${st.pop.toLocaleString('en-US')} PEOPLE IN ${CITY}  ◆  ADVANCED FUSION ONLINE  ◆  `;
    ctx.font = `bold ${11 * S}px Courier New, monospace`;
    const mw = Math.max(40, ctx.measureText(msg).width / S), off = (tt * 46) % mw;
    for (let x = 292 - off; x < 1310; x += mw) text(msg, x, 874.5, 11, `rgba(${ACC},0.95)`, 'Courier New, monospace', 'left');
    ctx.restore();
  }
  // the name, in lights
  RR(530, 886, 540, 40, 4, L('#1a2634', '#0a1018', '#161719'));
  if (on && night) glow(800, 904, 300, GOLD, 0.16);
  fit(CO, 800, 901, 24, 500, on ? (night ? '#ffe9a8' : '#ffd66e') : '#4a4436');
  fit('H E A D Q U A R T E R S', 800, 918, 7.5, 300, on ? `rgba(${ACC},0.95)` : '#3a4046', 'Arial, sans-serif');
  // the doors, under a canopy
  R(716, 930, 168, 30, L('#22303e', '#0c141c', '#131416'));
  for (let k = 0; k < 4; k++) { R(724 + k * 40, 932, 32, 28, on ? (night ? '#ffe2a0' : '#9cc8e4') : '#1c1e22'); R(739.5 + k * 40, 932, 1, 28, STEEL_D); }
  R(700, 924, 200, 7, STEEL); R(700, 931, 200, 2, SHADOW);
  if (on && night) { glow(800, 950, 150, '255,226,160', 0.32); for (const lx of [706, 894]) glow(lx, 934, 30, '255,236,190', 0.5); }
  for (let s = 0; s < 4; s++) R(708 - s * 6, 960 + s * 6, 184 + s * 12, 6, s % 2 ? PAVE : PAVE_D);   // steps
  if (on) { person(730, 986, '#1a1a2a', _N_SKIN[1], 0, 1.8); person(870, 986, '#1a1a2a', _N_SKIN[3], 0, 1.8); }   // doormen
  // Two pylons either side of the steps, and the arc that stands between them.
  for (const ax of [672, 928]) {
    R(ax + 3, 1046, 9, 4, SHADOW);
    poly([[ax - 5, 1048], [ax + 5, 1048], [ax + 2.4, 998], [ax - 2.4, 998]], STEEL);
    R(ax - 7, 1046, 14, 4, STEEL_D);
    dot(ax, 994, 6, on ? '#eaf8ff' : '#3a3e44');
    if (on) glow(ax, 994, 26, ACC, night ? 0.8 : 0.45);
  }
  if (on) {
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass ? 'rgba(255,255,255,0.9)' : `rgba(${pass ? ACC : '255,140,230'},0.55)`; ctx.lineWidth = (pass ? 1.2 : 3.4) * S;
      ctx.beginPath();
      for (let k = 0; k <= 16; k++) {
        const u = k / 16, edge = Math.sin(u * Math.PI);
        const x = 672 + u * 256, y = 994 - edge * 22 + Math.sin(tt * 9 + k * 1.9 + pass) * 3.2 * edge + Math.sin(tt * 23 + k * 4.1) * 1.4 * edge;
        k ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y));
      }
      ctx.stroke();
    }
    if (night) glow(800, 982, 150, ACC, 0.14);
  }

  // ── Traffic on the boulevard ──
  if (on) for (let k = 0; k < 7; k++) {
    const dir = k % 2 ? 1 : -1, u = (tt * (0.022 + _cmFrac(k * 3) * 0.012) + _cmFrac(k * 7)) % 1;
    const x = dir > 0 ? -60 + u * (AW + 120) : AW + 60 - u * (AW + 120), y = dir > 0 ? 1218 : 1193;
    const col = ['#e8e8e8', '#c03a30', '#2a5a9a', '#141418', '#f0b820', '#3a8a5a', '#8a8f98'][k];
    RR(x - 13, y + 2, 30, 14, 3, 'rgba(0,0,0,0.3)'); RR(x - 15, y, 30, 14, 3, col);
    R(x + (dir > 0 ? 2 : -9), y + 2, 7, 10, night ? '#6a8aa0' : '#2a3440');
    if (night) { glow(x + dir * 22, y + 7, 22, '255,244,210', 0.5); dot(x - dir * 15, y + 3, 1.3, '#ff3030'); dot(x - dir * 15, y + 11, 1.3, '#ff3030'); }
  }

  if (!on) {
    ctx.fillStyle = 'rgba(255,90,70,0.9)'; ctx.font = `bold ${28 * S}px Courier New`; ctx.textAlign = 'center';
    ctx.fillText('NO POWER: HEADQUARTERS DARK', X(800), Y(1010)); ctx.textAlign = 'left';
  }
  ctx.restore();
}
