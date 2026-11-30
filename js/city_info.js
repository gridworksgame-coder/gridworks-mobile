/* ═══════════════════════════════════════════════════════════════════
   CITY INFO
   Player-chosen city name and power company name, set once via the
   naming modal at New Game (see MenuSystem's citynaming-modal wiring)
   and displayed in the topbar subtitle for the rest of the session.
   ═══════════════════════════════════════════════════════════════════ */

const CityInfo = (() => {
  const DEFAULT_CITY    = 'New Haven';
  const DEFAULT_COMPANY = 'Gridworks Power Co.';

  let cityName    = DEFAULT_CITY;
  let companyName = DEFAULT_COMPANY;
  let flag        = 'gridline';
  let hallStyle   = 'beaux';

  // Civic identity picked at New Game. The flag flies from every City Hall;
  // the hall style picks City Hall's architecture (see renderGovBuilding).
  const FLAGS = [
    { id: 'gridline',  name: 'Gridline' },
    { id: 'voltage',   name: 'Circuit' },
    { id: 'sunrise',   name: 'Turbine' },
    { id: 'nordic',    name: 'Tidewater' },
    { id: 'peaks',     name: 'Keystone' },
    { id: 'storm',     name: 'Stormfront' },
    { id: 'isotope',   name: 'Isotope' },
    { id: 'harbor',    name: 'Harbor' },
    { id: 'solstice',  name: 'Solstice' },
    { id: 'evergreen', name: 'Evergreen' },
    { id: 'aurora',    name: 'Aurora' },
    { id: 'mesa',      name: 'Mesa' },
    { id: 'foundry',   name: 'Foundry' },
    { id: 'beacon',    name: 'Beacon' },
    { id: 'stargazer', name: 'Stargazer' },
    { id: 'harvest',   name: 'Harvest' },
    { id: 'junction',  name: 'Junction' },
    { id: 'ember',     name: 'Ember' },
    { id: 'kite',      name: 'Kite' },
    { id: 'span',      name: 'Span' },
  ];
  // Retired flag ids, and the flag a save that picked one flies instead.
  const RETIRED_FLAGS = { kake: 'gridline' };
  const HALLS = [
    { id: 'beaux',     name: 'Beaux-Arts',  desc: 'Limestone, columns, verdigris dome' },
    { id: 'gothic',    name: 'Gothic',      desc: 'Dark stone and a soaring spire' },
    { id: 'deco',      name: 'Art Deco',    desc: 'Cream and gold, stepped tower' },
    { id: 'byzantine', name: 'Byzantine',   desc: 'Sandstone under a gilded onion dome' },
    { id: 'modern',    name: 'Modernist',   desc: 'Concrete, glass and a radio mast' },
    { id: 'colonial',  name: 'Colonial',    desc: 'Red brick, white columns and a cupola' },
    { id: 'chateau',   name: 'Château',     desc: 'Pale stone, slate roofs and corner turrets' },
    { id: 'pagoda',    name: 'Pagoda',      desc: 'Red lacquer, lattice screens and tiered eaves' },
    { id: 'mission',   name: 'Mission',     desc: 'White stucco, clay tile and a bell tower' },
    { id: 'solarpunk', name: 'Solarpunk',   desc: 'Timber, green roofs and its own wind turbine' },
    { id: 'tudor',     name: 'Tudor',       desc: 'Half-timbered plaster under steep tiled gables' },
    { id: 'brutalist', name: 'Brutalist',   desc: 'Raw concrete cantilevered over a sunken plaza' },
    { id: 'stave',     name: 'Stave',       desc: 'Tarred timber, shingle tiers and dragon-head eaves' },
    { id: 'prairie',   name: 'Prairie',     desc: 'Long low brick with deep overhanging eaves' },
    { id: 'atomic',    name: 'Atomic Age',  desc: 'White curves, a butterfly roof and a flying saucer' },
  ];

  // Paint flag `id` into the rect (x, y, w, h) on `c`. The caller may have
  // already clipped to a waving outline; this just fills the design.
  // Each design is painted once per size into a small canvas and reused:
  // the waving flags on City Hall and the government buildings draw the
  // flag several times a frame (once per strip of cloth).
  const _flagCache = new Map();
  function drawFlag(c, id, x, y, w, h) {
    if (!(w > 0 && h > 0)) return;
    if (typeof document === 'undefined') { paintFlag(c, id, x, y, w, h); return; }
    let sc = 1;
    try { const m = c.getTransform(); sc = Math.hypot(m.a, m.b) || 1; } catch (_e) {}
    const pw = Math.min(600, Math.max(4, Math.round(w*sc/4)*4)), ph = Math.min(360, Math.max(3, Math.round(h*sc/3)*3));
    const key = `${id}|${pw}|${ph}`;
    let cv = _flagCache.get(key);
    if (!cv) {
      cv = document.createElement('canvas'); cv.width = pw; cv.height = ph;
      paintFlag(cv.getContext('2d'), id, 0, 0, pw, ph);
      if (_flagCache.size > 48) _flagCache.delete(_flagCache.keys().next().value);
      _flagCache.set(key, cv);
    }
    c.drawImage(cv, x, y, w, h);
  }
  // None of these may read as a real country's flag: no tricolours, no
  // crosses, no stars-and-stripes, no rising-sun rays, no crescents, no
  // sun over the sea. Each is a city emblem on a shaded field, finished
  // with a cloth sheen. Fine detail only appears when the flag is big
  // enough to show it (`big`), so the small flags on City Hall stay bold.
  function paintFlag(c, id, x, y, w, h) {
    const big = h >= 40;
    const X_ = fx => x + fx*w, Y_ = fy => y + fy*h;
    // Gradients: linear between two fractional points; radial with the
    // radius a fraction of the height. `stops` is [[offset, colour], ...].
    const LG = (x0, y0, x1, y1, stops) => { const g = c.createLinearGradient(X_(x0), Y_(y0), X_(x1), Y_(y1)); for (const [o, col] of stops) g.addColorStop(o, col); return g; };
    const RG = (cx, cy, r, stops) => { const g = c.createRadialGradient(X_(cx), Y_(cy), 0, X_(cx), Y_(cy), Math.max(0.5, r*h)); for (const [o, col] of stops) g.addColorStop(o, col); return g; };
    // A soft round glow of colour `rgb` ('r,g,b') at alpha `a`.
    const GLOW = (cx, cy, r, rgb, a) => { c.fillStyle = RG(cx, cy, r, [[0, `rgba(${rgb},${a})`], [1, `rgba(${rgb},0)`]]); c.fillRect(x, y, w, h); };
    const R = (fx, fy, fw, fh, col) => { c.fillStyle = col; c.fillRect(x + fx*w, y + fy*h, fw*w, fh*h); };
    const P = (pts, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(X_(pts[0][0]), Y_(pts[0][1])); for (let i = 1; i < pts.length; i++) c.lineTo(X_(pts[i][0]), Y_(pts[i][1])); c.closePath(); c.fill(); };
    const C = (cx, cy, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(X_(cx), Y_(cy), Math.max(0.3, r*h), 0, Math.PI*2); c.fill(); };
    const E = (cx, cy, rx, ry, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(X_(cx), Y_(cy), rx*h, ry*h, 0, 0, Math.PI*2); c.fill(); };
    // Stroked polyline; `lw` is a fraction of the flag's height.
    const L = (pts, col, lw) => {
      c.strokeStyle = col; c.lineWidth = Math.max(1, lw*h); c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(X_(pts[0][0]), Y_(pts[0][1]));
      for (let i = 1; i < pts.length; i++) c.lineTo(X_(pts[i][0]), Y_(pts[i][1]));
      c.stroke();
    };
    // Stroked quadratic curve.
    const Q = (x0, y0, cx, cy, x1, y1, col, lw) => {
      c.strokeStyle = col; c.lineWidth = Math.max(1, lw*h); c.lineCap = 'round';
      c.beginPath(); c.moveTo(X_(x0), Y_(y0)); c.quadraticCurveTo(X_(cx), Y_(cy), X_(x1), Y_(y1)); c.stroke();
    };
    // Star / gear: `n` points alternating between radii ro and ri
    // (fractions of the height, so it stays round on the 5:3 cloth).
    const S = (cx, cy, n, ro, ri, rot, col) => {
      const pts = [];
      for (let k = 0; k < n*2; k++) {
        const a = rot + k*Math.PI/n, r = k % 2 ? ri : ro;
        pts.push([cx + Math.cos(a)*r*h/w, cy + Math.sin(a)*r]);
      }
      P(pts, col);
    };
    // A four-point twinkle, the house star of these flags.
    const TW = (cx, cy, r, col) => S(cx, cy, 4, r, r*0.28, -Math.PI/2, col);
    const hx = h/w;   // converts a height fraction to a width fraction

    c.save();
    c.beginPath(); c.rect(x, y, w, h); c.clip();
    switch (id) {
      case 'gridline': {
        // Gridline: a white transmission pylon carrying glowing gold lines
        // across a deep blue night, a halo around its crown
        R(0, 0, 1, 1, LG(0, 0, 0, 1, [[0, '#1f4e86'], [0.6, '#10305c'], [1, '#081a36']]));
        GLOW(0.5, 0.3, 0.6, '255,214,110', 0.32);
        P([[0, 1], [0, 0.86], [0.25, 0.8], [0.5, 0.78], [0.75, 0.8], [1, 0.86], [1, 1]], '#061430');
        for (const [ay, sag] of [[0.3, 0.1], [0.46, 0.1]]) {
          Q(0, ay + 0.06, 0.18, ay + sag, 0.37, ay, 'rgba(242,193,78,0.28)', 0.07);
          Q(0.63, ay, 0.82, ay + sag, 1, ay + 0.06, 'rgba(242,193,78,0.28)', 0.07);
          Q(0, ay + 0.06, 0.18, ay + sag, 0.37, ay, '#f2c14e', 0.025);
          Q(0.63, ay, 0.82, ay + sag, 1, ay + 0.06, '#f2c14e', 0.025);
        }
        const W_ = '#f6f3ec';
        L([[0.43, 0.84], [0.49, 0.12]], W_, 0.045);
        L([[0.57, 0.84], [0.51, 0.12]], W_, 0.045);
        P([[0.485, 0.13], [0.5, 0.05], [0.515, 0.13]], W_);
        L([[0.37, 0.3], [0.63, 0.3]], W_, 0.04);
        L([[0.38, 0.46], [0.62, 0.46]], W_, 0.04);
        L([[0.475, 0.3], [0.525, 0.46], [0.465, 0.6], [0.535, 0.72], [0.45, 0.84]], W_, 0.022);
        L([[0.525, 0.3], [0.475, 0.46], [0.535, 0.6], [0.465, 0.72], [0.55, 0.84]], W_, 0.022);
        for (const [nx, ny] of [[0.37, 0.3], [0.63, 0.3], [0.38, 0.46], [0.62, 0.46]]) { C(nx, ny + 0.035, 0.035, '#f2c14e'); if (big) C(nx, ny + 0.035, 0.014, '#fff4cc'); }
        TW(0.5, 0.05, 0.08, '#fff3c8');
        break;
      }
      case 'voltage': {
        // Circuit: glowing gold traces running into a chip, on a teal board
        // split diagonally
        R(0, 0, 1, 1, LG(0, 0, 1, 1, [[0, '#0d3a39'], [1, '#08201f']]));
        P([[0.62, 0], [1, 0], [1, 1], [0.38, 1]], LG(0.5, 0, 1, 1, [[0, '#17605a'], [1, '#0e3e3b']]));
        if (big) { for (let k = 1; k < 10; k++) R(k*0.1, 0, 0.004, 1, 'rgba(140,255,225,0.06)'); for (let k = 1; k < 6; k++) R(0, k*0.166, 1, 0.006, 'rgba(140,255,225,0.06)'); }
        const path = [[0, 0.72], [0.22, 0.72], [0.34, 0.5], [0.58, 0.5], [0.7, 0.28], [1, 0.28]];
        const branch = [[0.46, 0.5], [0.46, 0.84], [0.72, 0.84]];
        const branch2 = [[0.12, 0.72], [0.12, 0.22], [0.3, 0.22]];
        for (const p of [path, branch, branch2]) L(p, 'rgba(255,205,90,0.22)', 0.17);
        L(path, '#f0c050', 0.07);
        L(branch, '#f0c050', 0.04);
        L(branch2, '#f0c050', 0.04);
        if (big) L(path, '#fff0b8', 0.018);
        const cw = 0.3*hx;
        for (let k = 0; k < 4; k++) { const px = 0.46 - cw/2 + (k + 0.5)*cw/4; R(px - 0.012, 0.3, 0.024, 0.06, '#d9a63a'); R(px - 0.012, 0.64, 0.024, 0.06, '#d9a63a'); }
        R(0.46 - cw/2, 0.35, cw, 0.3, '#0a1c1c');
        c.strokeStyle = '#f0c050'; c.lineWidth = Math.max(1, h*0.025); c.strokeRect(X_(0.46 - cw/2), Y_(0.35), cw*w, 0.3*h);
        C(0.46, 0.5, 0.06, '#5dffd0'); GLOW(0.46, 0.5, 0.16, '93,255,208', 0.5);
        for (const [nx, ny, r] of [[0.22, 0.72, 0.075], [0.72, 0.84, 0.055], [0.7, 0.28, 0.075], [0.3, 0.22, 0.055]]) {
          C(nx, ny, r, '#f0c050'); C(nx, ny, r*0.45, '#0d3a39');
        }
        break;
      }
      case 'sunrise': {
        // Turbine: a three-blade rotor spinning on a plum field, its sweep
        // traced in amber, wind chevrons streaming to the fly
        R(0, 0, 1, 1, LG(0, 0, 0, 1, [[0, '#55285c'], [1, '#2a1430']]));
        GLOW(0.36, 0.48, 0.5, '240,140,70', 0.28);
        const hcx = X_(0.36), hcy = Y_(0.48), rr = h*0.36;
        c.lineCap = 'round';
        for (const [a0, a1, al, lw] of [[-2.6, -1.2, 0.9, 0.05], [-0.6, 0.8, 0.7, 0.04], [1.4, 2.6, 0.5, 0.03]]) {
          c.strokeStyle = `rgba(240,140,70,${al})`; c.lineWidth = Math.max(1, lw*h);
          c.beginPath(); c.arc(hcx, hcy, rr, a0, a1); c.stroke();
        }
        const blade = LG(0.2, 0.2, 0.5, 0.8, [[0, '#fff4dc'], [1, '#e8c89a']]);
        for (let k = 0; k < 3; k++) {
          const a = -Math.PI/2 + 0.3 + k*Math.PI*2/3, r = h*0.32;
          c.fillStyle = blade; c.beginPath(); c.moveTo(hcx, hcy);
          c.quadraticCurveTo(hcx + Math.cos(a + 0.45)*r*0.6, hcy + Math.sin(a + 0.45)*r*0.6, hcx + Math.cos(a)*r, hcy + Math.sin(a)*r);
          c.quadraticCurveTo(hcx + Math.cos(a - 0.1)*r*0.55, hcy + Math.sin(a - 0.1)*r*0.55, hcx, hcy);
          c.fill();
        }
        C(0.36, 0.48, 0.075, '#f0a24a'); C(0.36, 0.48, 0.035, '#55285c');
        for (const [cx, al] of [[0.72, 1], [0.8, 0.75], [0.88, 0.5]]) L([[cx, 0.34], [cx + 0.05, 0.48], [cx, 0.62]], `rgba(244,166,74,${al})`, 0.055);
        R(0, 0.88, 1, 0.12, LG(0, 0.88, 0, 1, [[0, '#f2a64a'], [1, '#c85a2a']]));
        break;
      }
      case 'nordic': {
        // Tidewater: rolling swells with white foam crests on a pale sky,
        // a red hexagon in a gold ring riding them at the hoist
        R(0, 0, 1, 1, LG(0, 0, 0, 1, [[0, '#f6eed8'], [1, '#e2d4b0']]));
        const band = (y0, amp, col, ph) => {
          c.fillStyle = col; c.beginPath(); c.moveTo(x, y + h);
          for (let i = 0; i <= 32; i++) { const fx = i/32; c.lineTo(X_(fx), Y_(y0 + Math.sin(fx*Math.PI*3 + ph)*amp)); }
          c.lineTo(x + w, y + h); c.closePath(); c.fill();
          c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = Math.max(1, h*0.018); c.beginPath();
          for (let i = 0; i <= 32; i++) { const fx = i/32; const py = Y_(y0 + Math.sin(fx*Math.PI*3 + ph)*amp); i ? c.lineTo(X_(fx), py) : c.moveTo(X_(fx), py); }
          c.stroke();
        };
        band(0.36, 0.05, LG(0, 0.3, 0, 0.6, [[0, '#3aa3ae'], [1, '#22707e']]), 0);
        band(0.58, 0.05, LG(0, 0.52, 0, 0.8, [[0, '#235f80'], [1, '#173f5a']]), 0.8);
        band(0.8, 0.04, LG(0, 0.76, 0, 1, [[0, '#123553'], [1, '#081c2e']]), 1.6);
        const hex = (s, col) => { const pts = []; for (let k = 0; k < 6; k++) { const a = Math.PI/6 + k*Math.PI/3; pts.push([0.2 + Math.cos(a)*s*hx, 0.5 + Math.sin(a)*s]); } P(pts, col); };
        hex(0.25, '#e0b040');
        hex(0.21, LG(0.1, 0.3, 0.3, 0.7, [[0, '#e05a48'], [1, '#a8302a']]));
        hex(0.1, '#f6eed8');
        C(0.2, 0.5, 0.04, '#e0b040');
        break;
      }
      case 'peaks': {
        // Keystone: rust and gold chevrons driving to the fly, a cobalt
        // keystone set with a star, inside a stitched border
        R(0, 0, 1, 1, LG(0, 0, 1, 1, [[0, '#f6f0e0'], [1, '#e4d8bc']]));
        P([[0, 0], [0.18, 0], [0.62, 0.5], [0.18, 1], [0, 1], [0.44, 0.5]], LG(0, 0, 0.6, 1, [[0, '#cc5a32'], [1, '#8e3420']]));
        P([[0.3, 0], [0.4, 0], [0.84, 0.5], [0.4, 1], [0.3, 1], [0.74, 0.5]], LG(0.3, 0, 0.8, 1, [[0, '#f0c050'], [1, '#c08a26']]));
        P([[0.78, 0.26], [0.94, 0.26], [0.9, 0.74], [0.82, 0.74]], '#e0b040');
        P([[0.795, 0.29], [0.925, 0.29], [0.885, 0.71], [0.835, 0.71]], LG(0.8, 0.3, 0.9, 0.7, [[0, '#3458b0'], [1, '#1a2f6a']]));
        TW(0.86, 0.48, 0.09, '#f6f0e0');
        c.strokeStyle = '#23408e'; c.lineWidth = Math.max(1, h*0.03);
        c.setLineDash([Math.max(1, h*0.06), Math.max(1, h*0.05)]);
        c.strokeRect(x + h*0.06, y + h*0.06, w - h*0.12, h - h*0.12);
        c.setLineDash([]);
        break;
      }
      case 'storm': {
        // Stormfront: a glowing bolt tearing down out of a cloud bank,
        // rain driving across a night-blue field
        R(0, 0, 1, 1, LG(0, 0, 0, 1, [[0, '#24305a'], [1, '#0a1124']]));
        GLOW(0.52, 0.55, 0.55, '255,214,80', 0.3);
        if (big) for (let k = 0; k < 14; k++) { const rx = (k*0.137) % 1, ry = 0.3 + ((k*0.29) % 0.6); L([[rx, ry], [rx - 0.04, ry + 0.12]], 'rgba(170,195,240,0.25)', 0.012); }
        for (const [ex, ey, rx, ry, col] of [[0.1, 0.06, 0.3, 0.16, '#3a4670'], [0.42, 0.02, 0.36, 0.18, '#46527c'], [0.78, 0.06, 0.32, 0.17, '#3a4670'], [0.26, 0.14, 0.26, 0.12, '#2c3760'], [0.64, 0.16, 0.28, 0.12, '#2c3760']]) E(ex, ey, rx, ry, col);
        const bolt = [[0.6, 0.08], [0.32, 0.56], [0.48, 0.56], [0.36, 0.98], [0.74, 0.42], [0.56, 0.42], [0.7, 0.08]];
        P(bolt, LG(0.5, 0.08, 0.5, 0.98, [[0, '#fff8d0'], [0.45, '#f8cc20'], [1, '#e8900e']]));
        if (big) L([[0.64, 0.12], [0.42, 0.52]], 'rgba(255,255,255,0.6)', 0.012);
        TW(0.14, 0.42, 0.07, '#f4f1ea'); TW(0.86, 0.78, 0.07, '#f4f1ea'); TW(0.88, 0.42, 0.04, '#f4f1ea'); TW(0.12, 0.82, 0.04, '#f4f1ea');
        break;
      }
      case 'isotope': {
        // Isotope: a glowing green atom on charcoal between hazard-striped
        // bars
        R(0, 0, 1, 1, RG(0.5, 0.5, 0.9, [[0, '#2c383c'], [1, '#13191c']]));
        for (const y0 of [0, 0.86]) {
          R(0, y0, 1, 0.14, '#f2c200');
          c.save(); c.beginPath(); c.rect(x, Y_(y0), w, 0.14*h); c.clip();
          const dx = 0.14*hx;
          for (let k = -2; k < 16; k++) { const a = k*0.09; P([[a, y0 + 0.14], [a + 0.045, y0 + 0.14], [a + 0.045 + dx, y0], [a + dx, y0]], '#1c2327'); }
          c.restore();
        }
        GLOW(0.5, 0.5, 0.42, '93,255,154', 0.35);
        for (const a of [0, Math.PI/3, -Math.PI/3]) {
          for (const [col, lw] of [['rgba(93,255,154,0.25)', 0.1], ['#5dff9a', 0.04]]) {
            c.strokeStyle = col; c.lineWidth = Math.max(1, h*lw);
            c.beginPath(); c.ellipse(X_(0.5), Y_(0.5), h*0.31, h*0.11, a, 0, Math.PI*2); c.stroke();
          }
          const ea = a + 0.9;
          const ex = 0.5 + (Math.cos(a)*Math.cos(ea)*0.31 - Math.sin(a)*Math.sin(ea)*0.11)*hx;
          const ey = 0.5 + (Math.sin(a)*Math.cos(ea)*0.31 + Math.cos(a)*Math.sin(ea)*0.11);
          C(ex, ey, 0.03, '#e8fff0');
        }
        C(0.5, 0.5, 0.075, LG(0.45, 0.43, 0.55, 0.57, [[0, '#fff2a0'], [1, '#e0a800']]));
        break;
      }
      case 'harbor': {
        // Harbor: a gold anchor inside a rope ring over deep teal, rolling
        // surf along the foot
        R(0, 0, 1, 1, LG(0, 0, 0, 1, [[0, '#13707f'], [1, '#093540']]));
        GLOW(0.5, 0.45, 0.5, '120,220,230', 0.18);
        c.strokeStyle = 'rgba(244,241,234,0.35)'; c.lineWidth = Math.max(1, h*0.03);
        if (big) c.setLineDash([h*0.04, h*0.025]);
        c.beginPath(); c.arc(X_(0.5), Y_(0.46), h*0.34, 0, Math.PI*2); c.stroke(); c.setLineDash([]);
        const wave = (y0, amp, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x, y + h); for (let i = 0; i <= 32; i++) { const fx = i/32; c.lineTo(X_(fx), Y_(y0 + Math.sin(fx*Math.PI*4)*amp)); } c.lineTo(x + w, y + h); c.closePath(); c.fill(); };
        wave(0.82, 0.03, '#2a8e9a');
        wave(0.88, 0.03, '#f4f1ea');
        const ax = X_(0.5), gold = LG(0.4, 0.1, 0.6, 0.8, [[0, '#ffe08a'], [1, '#c8902a']]);
        for (const [col, lw] of [['#06303a', 0.1], [gold, 0.06]]) {
          c.strokeStyle = col; c.lineWidth = Math.max(1, h*lw); c.lineCap = 'round';
          c.beginPath(); c.moveTo(ax, Y_(0.25)); c.lineTo(ax, Y_(0.72)); c.stroke();
          c.beginPath(); c.moveTo(ax - h*0.12, Y_(0.32)); c.lineTo(ax + h*0.12, Y_(0.32)); c.stroke();
          c.beginPath(); c.arc(ax, Y_(0.18), h*0.055, 0, Math.PI*2); c.stroke();
          c.beginPath(); c.arc(ax, Y_(0.48), h*0.24, Math.PI*0.18, Math.PI*0.82); c.stroke();
        }
        for (const s of [-1, 1]) P([[0.5 + s*0.22*hx*1.02, 0.6], [0.5 + s*0.27*hx, 0.66], [0.5 + s*0.17*hx, 0.66]], '#ffe08a');
        break;
      }
      case 'solstice': {
        // Solstice: night and day meeting along a sweeping curve, stars on
        // the dark side, and on the seam a disc half silver, half gold
        R(0, 0, 1, 1, LG(0.5, 0, 1, 1, [[0, '#ffd35e'], [1, '#ee7e36']]));
        c.fillStyle = LG(0, 0, 0.5, 1, [[0, '#33276a'], [1, '#120c30']]);
        c.beginPath(); c.moveTo(x, y); c.lineTo(X_(0.62), y);
        c.bezierCurveTo(X_(0.38), Y_(0.35), X_(0.62), Y_(0.65), X_(0.38), y + h);
        c.lineTo(x, y + h); c.closePath(); c.fill();
        c.strokeStyle = '#fff3d0'; c.lineWidth = Math.max(1, h*0.02);
        c.beginPath(); c.moveTo(X_(0.62), y); c.bezierCurveTo(X_(0.38), Y_(0.35), X_(0.62), Y_(0.65), X_(0.38), y + h); c.stroke();
        for (const [sx, sy, r] of [[0.1, 0.16, 0.05], [0.28, 0.1, 0.03], [0.18, 0.4, 0.035], [0.08, 0.66, 0.03], [0.24, 0.84, 0.045], [0.34, 0.62, 0.025]]) TW(sx, sy, r, '#f4ecd0');
        GLOW(0.5, 0.5, 0.42, '255,240,190', 0.45);
        for (let k = 0; k < 7; k++) {
          const a = -Math.PI/2 + (k + 0.5)*Math.PI/7;
          L([[0.5 + Math.cos(a)*0.27*hx, 0.5 + Math.sin(a)*0.27], [0.5 + Math.cos(a)*0.35*hx, 0.5 + Math.sin(a)*0.35]], '#fff0b0', 0.03);
        }
        C(0.5, 0.5, 0.235, '#fff7dc');
        c.fillStyle = LG(0.4, 0.3, 0.6, 0.7, [[0, '#ffe680'], [1, '#f0a020']]);
        c.beginPath(); c.arc(X_(0.5), Y_(0.5), h*0.2, -Math.PI/2, Math.PI/2); c.closePath(); c.fill();
        c.fillStyle = LG(0.4, 0.3, 0.5, 0.7, [[0, '#eef1fa'], [1, '#a8b0cc']]);
        c.beginPath(); c.arc(X_(0.5), Y_(0.5), h*0.2, Math.PI/2, Math.PI*1.5); c.closePath(); c.fill();
        if (big) { C(0.46, 0.42, 0.03, 'rgba(120,130,170,0.5)'); C(0.44, 0.58, 0.02, 'rgba(120,130,170,0.5)'); }
        break;
      }
      case 'evergreen': {
        // Evergreen: three pines before a snow-capped peak under a guiding
        // star, deep green sky fading to the snowline
        R(0, 0, 1, 1, LG(0, 0, 0, 1, [[0, '#123824'], [1, '#2e7a50']]));
        GLOW(0.84, 0.2, 0.3, '240,250,230', 0.3);
        TW(0.84, 0.2, 0.11, '#f6f3e4');
        P([[0.28, 0.78], [0.56, 0.26], [0.86, 0.78]], LG(0.4, 0.3, 0.8, 0.7, [[0, '#2a6a48'], [1, '#174a30']]));
        P([[0.49, 0.39], [0.56, 0.26], [0.63, 0.39], [0.6, 0.37], [0.57, 0.42], [0.54, 0.37], [0.52, 0.41]], '#f2efe4');
        P([[0, 1], [0, 0.78], [0.3, 0.66], [0.62, 0.74], [1, 0.64], [1, 1]], LG(0, 0.64, 0, 1, [[0, '#ffffff'], [1, '#cfd8d8']]));
        const pine = (px, base, s) => {
          const g = LG(px - 0.1, 0, px + 0.1, 0, [[0, '#0b2c1a'], [1, '#1c4d32']]);
          for (const [ty, hw] of [[0, 0.06], [0.14, 0.085], [0.28, 0.11]]) {
            P([[px, base - 0.52*s + ty*s], [px - hw*s*hx*2.2, base - 0.22*s + ty*s], [px + hw*s*hx*2.2, base - 0.22*s + ty*s]], g);
            if (big) P([[px, base - 0.52*s + ty*s], [px - hw*s*hx*0.8, base - 0.42*s + ty*s], [px + hw*s*hx*0.8, base - 0.42*s + ty*s]], 'rgba(255,255,255,0.75)');
          }
          R(px - 0.01*s, base + 0.06*s, 0.02*s, 0.06*s, '#6b4a2b');
        };
        pine(0.2, 0.68, 1);
        pine(0.36, 0.72, 0.78);
        pine(0.72, 0.64, 1.15);
        break;
      }
      case 'aurora': {
        // Aurora: green and violet curtains of light rippling over a dark
        // range and its snowy foothills
        R(0, 0, 1, 1, LG(0, 0, 0, 1, [[0, '#050c1a'], [1, '#132a44']]));
        for (const [sx, sy] of [[0.08, 0.1], [0.3, 0.06], [0.6, 0.08], [0.86, 0.14], [0.94, 0.4], [0.06, 0.44], [0.46, 0.18]]) C(sx, sy, 0.016, '#f4f1ea');
        TW(0.74, 0.06, 0.06, '#ffffff');
        const ribbon = (y0, amp, th, rgb, a) => {
          c.fillStyle = LG(0, y0 - amp, 0, y0 + th + amp, [[0, `rgba(${rgb},0)`], [0.35, `rgba(${rgb},${a})`], [1, `rgba(${rgb},0.05)`]]);
          c.beginPath();
          for (let i = 0; i <= 32; i++) { const fx = i/32; c.lineTo(X_(fx), Y_(y0 + Math.sin(fx*Math.PI*2 + y0*9)*amp)); }
          for (let i = 32; i >= 0; i--) { const fx = i/32; c.lineTo(X_(fx), Y_(y0 + th + Math.sin(fx*Math.PI*2 + y0*9 + 0.6)*amp)); }
          c.closePath(); c.fill();
        };
        ribbon(0.12, 0.08, 0.2, '150,110,255', 0.85);
        ribbon(0.3, 0.09, 0.26, '61,240,160', 0.95);
        ribbon(0.48, 0.06, 0.12, '120,255,200', 0.55);
        P([[0, 0.86], [0, 0.72], [0.14, 0.6], [0.24, 0.68], [0.4, 0.52], [0.56, 0.7], [0.7, 0.58], [0.84, 0.68], [1, 0.6], [1, 0.86]], '#0a1626');
        P([[0, 1], [0, 0.84], [0.28, 0.76], [0.52, 0.86], [0.78, 0.76], [1, 0.82], [1, 1]], LG(0, 0.76, 0, 1, [[0, '#f0f5fa'], [1, '#a8bcd0']]));
        break;
      }
      case 'mesa': {
        // Mesa: a flat-topped butte black against a blazing desert dusk,
        // the sun settling behind it, banded strata below
        R(0, 0, 1, 1, LG(0, 0, 0, 0.58, [[0, '#d85a3a'], [0.55, '#f4a05a'], [1, '#ffe0a0']]));
        GLOW(0.66, 0.46, 0.4, '255,240,200', 0.55);
        C(0.66, 0.46, 0.15, '#fff4d4');
        P([[0.08, 0.58], [0.15, 0.3], [0.48, 0.3], [0.56, 0.58]], LG(0.08, 0, 0.56, 0, [[0, '#b04a2a'], [0.6, '#7a2e1c'], [1, '#5a2014']]));
        R(0.15, 0.3, 0.33, 0.025, '#d0683a');
        P([[0.6, 0.58], [0.65, 0.42], [0.78, 0.42], [0.84, 0.58]], LG(0.6, 0, 0.84, 0, [[0, '#a8452a'], [1, '#6e2a1e']]));
        R(0, 0.56, 1, 0.15, LG(0, 0.56, 0, 0.71, [[0, '#e8884a'], [1, '#c8642e']]));
        R(0, 0.71, 1, 0.15, LG(0, 0.71, 0, 0.86, [[0, '#b04a2c'], [1, '#8e3822']]));
        R(0, 0.86, 1, 0.14, '#5e2418');
        if (big) for (const ly of [0.62, 0.76, 0.91]) R(0, ly, 1, 0.008, 'rgba(255,230,190,0.3)');
        break;
      }
      case 'foundry': {
        // Foundry: a burnished orange cog holding a white-hot flame, on
        // iron grey between molten bars
        R(0, 0, 1, 1, LG(0, 0, 0, 1, [[0, '#3a414b'], [1, '#1c2026']]));
        for (const y0 of [0, 0.88]) {
          R(0, y0, 1, 0.12, LG(0, y0, 0, y0 + 0.12, y0 ? [[0, '#ffd070'], [0.4, '#f08030'], [1, '#b8401c']] : [[0, '#b8401c'], [0.6, '#f08030'], [1, '#ffd070']]));
        }
        GLOW(0.5, 0.5, 0.45, '255,140,50', 0.25);
        S(0.5, 0.5, 10, 0.34, 0.26, 0, LG(0.3, 0.15, 0.7, 0.85, [[0, '#ffb060'], [0.5, '#e8742a'], [1, '#a8461a']]));
        C(0.5, 0.5, 0.2, '#252a31');
        c.fillStyle = LG(0.5, 0.36, 0.5, 0.64, [[0, '#fff6d0'], [0.5, '#ffc040'], [1, '#f07020']]);
        c.beginPath(); c.moveTo(X_(0.5), Y_(0.33));
        c.bezierCurveTo(X_(0.5 + 0.16*hx), Y_(0.5), X_(0.5 + 0.12*hx), Y_(0.64), X_(0.5), Y_(0.64));
        c.bezierCurveTo(X_(0.5 - 0.12*hx), Y_(0.64), X_(0.5 - 0.16*hx), Y_(0.5), X_(0.5), Y_(0.33));
        c.fill();
        if (big) for (const [rx, ry] of [[0.06, 0.2], [0.94, 0.2], [0.06, 0.8], [0.94, 0.8]]) { C(rx, ry, 0.025, '#5a626e'); C(rx - 0.004, ry - 0.008, 0.01, '#8a94a2'); }
        break;
      }
      case 'beacon': {
        // Beacon: a striped lighthouse throwing two beams across a starry
        // night sea
        R(0, 0, 1, 1, LG(0, 0, 0, 0.8, [[0, '#0e1830'], [1, '#22345a']]));
        for (const [sx, sy] of [[0.5, 0.08], [0.7, 0.5], [0.9, 0.6], [0.14, 0.56], [0.62, 0.62]]) C(sx, sy, 0.014, '#e8ecf4');
        P([[0.3, 0.3], [1, 0.04], [1, 0.34]], LG(0.3, 0, 1, 0, [[0, 'rgba(255,230,150,0.75)'], [1, 'rgba(255,230,150,0.05)']]));
        P([[0.3, 0.3], [0, 0.14], [0, 0.36]], LG(0.3, 0, 0, 0, [[0, 'rgba(255,230,150,0.6)'], [1, 'rgba(255,230,150,0.05)']]));
        R(0, 0.78, 1, 0.22, LG(0, 0.78, 0, 1, [[0, '#145a6c'], [1, '#08303c']]));
        if (big) for (const [wy, x0, x1] of [[0.86, 0.5, 0.7], [0.92, 0.66, 0.9], [0.84, 0.04, 0.16]]) R(x0, wy, x1 - x0, 0.015, 'rgba(255,255,255,0.3)');
        P([[0.25, 0.82], [0.27, 0.34], [0.33, 0.34], [0.35, 0.82]], LG(0.25, 0, 0.35, 0, [[0, '#ffffff'], [1, '#c8ccd4']]));
        for (const by of [0.44, 0.6, 0.74]) P([[0.27 - (by - 0.34)*0.04, by], [0.33 + (by - 0.34)*0.04, by], [0.33 + (by + 0.06 - 0.34)*0.04, by + 0.06], [0.27 - (by + 0.06 - 0.34)*0.04, by + 0.06]], '#c8323a');
        GLOW(0.3, 0.29, 0.14, '255,230,150', 0.9);
        R(0.265, 0.25, 0.07, 0.09, '#fff0b0');
        P([[0.25, 0.26], [0.3, 0.16], [0.35, 0.26]], '#c8323a');
        P([[0.16, 0.86], [0.44, 0.86], [0.39, 0.8], [0.21, 0.8]], '#1c2630');
        break;
      }
      case 'stargazer': {
        // Stargazer: an observatory dome, slit open to a ringed planet,
        // the Milky Way arching across an indigo sky
        R(0, 0, 1, 1, LG(0, 0, 0, 1, [[0, '#1a1240'], [1, '#3a2a6a']]));
        c.save(); c.translate(X_(0.5), Y_(0.4)); c.rotate(-0.35);
        { const g = c.createLinearGradient(0, -h*0.14, 0, h*0.14);
          g.addColorStop(0, 'rgba(220,200,255,0)'); g.addColorStop(0.5, 'rgba(220,200,255,0.3)'); g.addColorStop(1, 'rgba(220,200,255,0)');
          c.fillStyle = g; }
        c.fillRect(-w, -h*0.14, w*2, h*0.28); c.restore();
        for (const [sx, sy, r] of [[0.1, 0.15, 0.02], [0.22, 0.4, 0.014], [0.36, 0.12, 0.016], [0.52, 0.28, 0.02], [0.7, 0.1, 0.014], [0.92, 0.12, 0.012], [0.62, 0.46, 0.012], [0.14, 0.6, 0.012], [0.44, 0.36, 0.01]]) C(sx, sy, r, '#f4ecd0');
        TW(0.86, 0.34, 0.07, '#ffffff');
        C(0.24, 0.24, 0.1, LG(0.18, 0.16, 0.3, 0.32, [[0, '#ffd8a0'], [1, '#c87a4a']]));
        c.strokeStyle = '#f4e0c0'; c.lineWidth = Math.max(1, h*0.02);
        c.beginPath(); c.ellipse(X_(0.24), Y_(0.24), h*0.17, h*0.045, -0.3, 0, Math.PI*2); c.stroke();
        P([[0, 1], [0, 0.82], [0.3, 0.78], [0.7, 0.8], [1, 0.76], [1, 1]], LG(0, 0.76, 0, 1, [[0, '#3a8a6a'], [1, '#1e5a44']]));
        R(0.54, 0.62, 0.24, 0.18, LG(0.54, 0, 0.78, 0, [[0, '#e8ebf0'], [1, '#a8b0bc']]));
        c.fillStyle = LG(0.54, 0.42, 0.78, 0.62, [[0, '#ffffff'], [1, '#b8c0cc']]); c.beginPath(); c.ellipse(X_(0.66), Y_(0.62), 0.12*w, 0.2*h, 0, Math.PI, 0); c.fill();
        P([[0.645, 0.62], [0.655, 0.43], [0.675, 0.43], [0.685, 0.62]], '#1a1240');
        L([[0.665, 0.5], [0.58, 0.3]], '#c0c8d4', 0.045);
        if (big) R(0.6, 0.7, 0.04, 0.1, '#ffd870');
        break;
      }
      case 'harvest': {
        // Harvest: a bound sheaf of wheat glowing on gold above rolling
        // furrowed fields
        R(0, 0, 1, 1, LG(0, 0, 0, 1, [[0, '#f8d468'], [1, '#e09a2a']]));
        GLOW(0.5, 0.42, 0.5, '255,250,220', 0.6);
        P([[0, 1], [0, 0.84], [0.3, 0.8], [0.6, 0.86], [1, 0.8], [1, 1]], LG(0, 0.8, 0, 1, [[0, '#7a9a3a'], [1, '#3e5a1e']]));
        if (big) for (const fy of [0.88, 0.94]) Q(0, fy, 0.5, fy - 0.05, 1, fy, 'rgba(255,255,200,0.3)', 0.012);
        // seven stalks gathered at the binding, ears fanning out above it
        // and the cut stems splaying below
        const stem = '#7a4a16', ear = LG(0.3, 0.08, 0.7, 0.5, [[0, '#9a5e1c'], [1, '#6a3e10']]);
        const bx = 0.5, by = 0.64;
        for (const a of [-0.62, -0.42, -0.21, 0, 0.21, 0.42, 0.62]) {
          L([[bx, by], [bx + Math.sin(a*0.35)*0.26*hx, 0.9]], stem, 0.018);
          const len = 0.5 - Math.abs(a)*0.12;
          const tx = bx + Math.sin(a)*len*hx, ty = by - Math.cos(a)*len;
          L([[bx, by], [tx, ty]], stem, 0.018);
          for (let g = 0; g < 5; g++) {
            const f = 0.5 + g*0.11, gx = bx + (tx - bx)*f, gy = by + (ty - by)*f;
            for (const s of [-1, 1]) {
              c.fillStyle = ear; c.beginPath();
              c.ellipse(X_(gx) + s*Math.cos(a)*h*0.022, Y_(gy) + s*Math.sin(a)*h*0.022, h*0.017, h*0.04, a + s*0.45, 0, Math.PI*2);
              c.fill();
            }
          }
          L([[tx, ty], [tx + Math.sin(a)*0.06*hx, ty - Math.cos(a)*0.06]], stem, 0.008);
        }
        R(0.455, 0.615, 0.09, 0.055, '#c8323a');
        if (big) R(0.455, 0.615, 0.09, 0.016, '#f06a5a');
        break;
      }
      case 'junction': {
        // Junction: three roads meeting at a roundabout, kerbed and lane-
        // marked, a green island at its heart
        R(0, 0, 1, 1, RG(0.5, 0.5, 0.9, [[0, '#3a5a62'], [1, '#1e343a']]));
        const arms = [Math.PI*0.88, -Math.PI*0.28, Math.PI*0.36];
        const arm = a => [[0.5 + Math.cos(a)*0.2*hx, 0.5 + Math.sin(a)*0.2], [0.5 + Math.cos(a)*1.2*hx, 0.5 + Math.sin(a)*1.2]];
        for (const a of arms) L(arm(a), '#16282c', 0.18);
        C(0.5, 0.5, 0.29, '#16282c');
        for (const a of arms) L(arm(a), LG(0, 0, 1, 1, [[0, '#f6b44a'], [1, '#e08a2a']]), 0.13);
        C(0.5, 0.5, 0.26, '#f0a63a');
        if (big) {
          c.setLineDash([h*0.04, h*0.035]);
          for (const a of arms) { const p = arm(a); p[0] = [0.5 + Math.cos(a)*0.27*hx, 0.5 + Math.sin(a)*0.27]; L(p, 'rgba(255,248,220,0.85)', 0.012); }
          c.setLineDash([]);
        }
        C(0.5, 0.5, 0.15, '#1e343a');
        C(0.5, 0.5, 0.12, LG(0.45, 0.4, 0.55, 0.6, [[0, '#9ad09a'], [1, '#4a8a4a']]));
        C(0.5, 0.5, 0.045, '#2e6a3a');
        break;
      }
      case 'ember': {
        // Ember: a volcano glowing from within on black, lava running down
        // its flanks and sparks rising
        R(0, 0, 1, 1, LG(0, 0, 0, 1, [[0, '#2a1612'], [1, '#0e0a0a']]));
        GLOW(0.5, 0.38, 0.55, '255,110,30', 0.45);
        P([[0.1, 0.92], [0.4, 0.4], [0.6, 0.4], [0.9, 0.92]], LG(0.1, 0, 0.9, 0, [[0, '#5a3e34'], [0.5, '#3a2a24'], [1, '#221815']]));
        P([[0.1, 0.92], [0.4, 0.4], [0.6, 0.4], [0.9, 0.92]], LG(0.1, 0, 0.9, 0, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.45)']]));
        R(0, 0.9, 1, 0.1, '#241a16');
        P([[0.4, 0.4], [0.5, 0.48], [0.6, 0.4]], '#ffb030');
        const lava1 = [[0.48, 0.46], [0.44, 0.6], [0.46, 0.72], [0.4, 0.9]], lava2 = [[0.54, 0.46], [0.58, 0.62], [0.63, 0.9]];
        L(lava1, 'rgba(255,120,30,0.35)', 0.09); L(lava2, 'rgba(255,120,30,0.35)', 0.08);
        L(lava1, '#ff6a1a', 0.035); L(lava2, '#ff6a1a', 0.03);
        if (big) { L(lava1, '#ffd060', 0.012); L(lava2, '#ffd060', 0.01); }
        for (const [sx, sy, r] of [[0.5, 0.3, 0.035], [0.44, 0.2, 0.025], [0.57, 0.15, 0.03], [0.5, 0.07, 0.02], [0.64, 0.27, 0.02], [0.38, 0.1, 0.015]]) { C(sx, sy, r*1.8, 'rgba(255,150,40,0.3)'); C(sx, sy, r, '#ffc04a'); }
        break;
      }
      case 'kite': {
        // Kite: a red diamond kite riding high on its bowed tail, clouds
        // drifting across a bright sky
        R(0, 0, 1, 1, LG(0, 0, 0, 1, [[0, '#3e9ad8'], [1, '#a8def6']]));
        GLOW(0.68, 0.32, 0.4, '255,255,255', 0.35);
        for (const [cx, cy, r] of [[0.12, 0.8, 0.09], [0.2, 0.75, 0.11], [0.3, 0.81, 0.08], [0.78, 0.87, 0.08], [0.87, 0.83, 0.1], [0.12, 0.24, 0.05], [0.2, 0.22, 0.06]]) { C(cx, cy + 0.02, r, 'rgba(120,160,200,0.35)'); C(cx, cy, r, '#f6fafc'); }
        L([[0.68, 0.54], [0.55, 0.66], [0.62, 0.76], [0.5, 0.86], [0.56, 0.98]], '#3a4a5a', 0.015);
        for (const [bx, by, col] of [[0.6, 0.62, '#f2c14e'], [0.585, 0.75, '#3a8ad0'], [0.52, 0.85, '#f2c14e']]) P([[bx - 0.025, by - 0.035], [bx + 0.025, by + 0.035], [bx + 0.025, by - 0.035], [bx - 0.025, by + 0.035]], col);
        P([[0.68, 0.08], [0.79, 0.3], [0.68, 0.54], [0.57, 0.3]], '#d8402e');
        P([[0.68, 0.08], [0.79, 0.3], [0.68, 0.3]], '#ff7a5a');
        P([[0.57, 0.3], [0.68, 0.3], [0.68, 0.54]], '#a82818');
        P([[0.68, 0.08], [0.57, 0.3], [0.68, 0.3]], '#f0563e');
        L([[0.68, 0.08], [0.68, 0.54]], '#5a2a1a', 0.014);
        L([[0.57, 0.3], [0.79, 0.3]], '#5a2a1a', 0.014);
        if (big) TW(0.68, 0.3, 0.05, '#f2c14e');
        break;
      }
      case 'span': {
        // Span: a suspension bridge strung between two towers against a
        // sunset, its deck reflected in the water
        R(0, 0, 1, 1, LG(0, 0, 0, 0.7, [[0, '#e0705a'], [0.6, '#f4b070'], [1, '#fbe0a8']]));
        R(0, 0.7, 1, 0.3, LG(0, 0.7, 0, 1, [[0, '#2f7f9a'], [1, '#123e52']]));
        for (const [wy, x0, x1] of [[0.78, 0.08, 0.4], [0.86, 0.5, 0.86], [0.93, 0.2, 0.5]]) R(x0, wy, x1 - x0, 0.018, 'rgba(255,220,170,0.4)');
        for (const tx of [0.3, 0.7]) R(tx - 0.02, 0.72, 0.04, 0.14, 'rgba(20,30,40,0.35)');
        const T_ = '#2e323e';
        for (const tx of [0.3, 0.7]) { R(tx - 0.025, 0.2, 0.05, 0.52, T_); R(tx - 0.035, 0.34, 0.07, 0.03, T_); R(tx - 0.035, 0.2, 0.07, 0.025, T_); if (big) C(tx, 0.18, 0.02, '#ff5040'); }
        c.strokeStyle = T_; c.lineWidth = Math.max(1, h*0.025);
        c.beginPath(); c.moveTo(x, Y_(0.42));
        c.quadraticCurveTo(X_(0.15), Y_(0.28), X_(0.3), Y_(0.22));
        c.quadraticCurveTo(X_(0.5), Y_(0.62), X_(0.7), Y_(0.22));
        c.quadraticCurveTo(X_(0.85), Y_(0.28), x + w, Y_(0.42));
        c.stroke();
        c.lineWidth = Math.max(1, h*0.01);
        for (let k = 1; k < 10; k++) { const fx = 0.3 + k*0.04, dip = 0.22 + 0.4*(1 - Math.pow((fx - 0.5)/0.2, 2))*0.5; c.beginPath(); c.moveTo(X_(fx), Y_(dip)); c.lineTo(X_(fx), Y_(0.6)); c.stroke(); }
        R(0, 0.6, 1, 0.055, LG(0, 0.6, 0, 0.655, [[0, '#e04a3a'], [1, '#982a22']]));
        break;
      }
    }

    // Cloth finish: light catching the hoist, the fly falling into shade,
    // and a darker hem where the flag is sewn to its pole.
    c.fillStyle = LG(0, 0, 1, 0, [[0, 'rgba(255,255,255,0.14)'], [0.1, 'rgba(255,255,255,0)'], [0.55, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.18)']]);
    c.fillRect(x, y, w, h);
    c.fillStyle = LG(0, 0, 0, 1, [[0, 'rgba(255,255,255,0.08)'], [0.3, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,0.12)']]);
    c.fillRect(x, y, w, h);
    if (big) R(0, 0, 0.022, 1, 'rgba(0,0,0,0.28)');
    c.restore();
  }

  function render() {
    // Top-left of the HUD: the city, with the company under it.
    const cityEl = document.getElementById('city-name-display');
    if (cityEl) { cityEl.textContent = cityName; cityEl.title = cityName; }
    const el = document.getElementById('city-info-display');
    if (el) { el.textContent = companyName; el.title = companyName; }
  }

  function setNames(city, company) {
    cityName    = (city    || '').trim().slice(0, 25) || DEFAULT_CITY;
    companyName = (company || '').trim().slice(0, 25) || DEFAULT_COMPANY;
    render();
  }

  function setIdentity(f, hs) {
    if (RETIRED_FLAGS[f]) f = RETIRED_FLAGS[f];
    flag      = FLAGS.some(x => x.id === f)  ? f  : 'gridline';
    hallStyle = HALLS.some(x => x.id === hs) ? hs : 'beaux';
  }

  function serialise() {
    return { cityName, companyName, flag, hallStyle };
  }

  function loadState(d) {
    cityName    = (d && d.cityName)    || DEFAULT_CITY;
    companyName = (d && d.companyName) || DEFAULT_COMPANY;
    setIdentity(d && d.flag, d && d.hallStyle);
    render();
  }

  return {
    setNames, setIdentity, serialise, loadState, render, drawFlag,
    FLAGS, HALLS,
    getFlag:        () => flag,
    getHallStyle:   () => hallStyle,
    getCityName:    () => cityName,
    getCompanyName: () => companyName,
    DEFAULT_CITY, DEFAULT_COMPANY,
  };
})();
