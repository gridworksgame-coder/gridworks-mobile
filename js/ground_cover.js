/* ═══════════════════════════════════════════════════════════════════
   GROUND COVER (2026-12-19)
   Pierce: the open landscape "is still a bit too plain ... make it look
   great". What grows on the open land between the trees, by biome, near
   woods and by season: tall grass tufts, bracken, heather, gorse,
   wildflower drifts, fallen logs, stumps and brush piles. Blender renders
   (scripts/render_groundcover.py, packed by scripts/pack_groundcover.py
   into img/groundcover.png + js/ground_cover_art.js), same camera and sun
   as the buildings, never rotated.

   Baked into the cached ground with the grass (render_core.js,
   drawStaticBackgroundLayer), so it costs nothing per frame. Where a piece
   goes is a pure function of its 2×2-tile block, so a pan strip and a full
   repaint lay exactly the same pieces. Nothing on water, entities (trees,
   buildings, poles...), zones, deposits, geothermal fields or islands.
   ═══════════════════════════════════════════════════════════════════ */
const GroundCover = (() => {
  const B = 2;                           // block size in tiles
  let _im = null, _ok = false;
  function _load() {
    if (_im || typeof GROUND_COVER_ART === 'undefined') return;
    _im = new Image();
    _im.onload = () => { _ok = true; };
    _im.src = GROUND_COVER_ART.src;
  }
  const _h = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.3) * 43758.5453; return v - Math.floor(v); };
  const _vn = (c, r, cell, s) => {
    const x = c / cell, y = r / cell, x0 = Math.floor(x), y0 = Math.floor(y);
    const fx = x - x0, fy = y - y0, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = _h(x0, y0, s), b = _h(x0 + 1, y0, s), c2 = _h(x0, y0 + 1, s), d = _h(x0 + 1, y0 + 1, s);
    const top = a + (b - a) * ux;
    return top + (c2 + (d - c2) * ux - top) * uy;
  };
  const pick = (arr, u) => arr[Math.min(arr.length - 1, Math.floor(u * arr.length))];

  // Wild trees within 3 tiles (0..1).
  function _woods(c, r) {
    let n = 0;
    for (let dr = -3; dr <= 3; dr += 2) for (let dc = -3; dc <= 3; dc += 2) {
      const e = GridManager.getEntity(c + dc, r + dr);
      if (e && (e.type === T.TREE || e.type === T.BUSH)) n++;
    }
    return Math.min(1, n / 5);
  }
  function _free(c, r) {
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return false;
    if (WaterSystem.isWater(c, r) || GridManager.getEntity(c, r)) return false;
    if (_trkMask && _trkMask.length === COLS * ROWS && _trkMask[r * COLS + c]) return false;   // on a track
    if (typeof ZoneSystem !== 'undefined' && ZoneSystem.getZoneAt && ZoneSystem.getZoneAt(c, r)) return false;
    if (typeof IslandGround !== 'undefined' && IslandGround.isIsland(c, r)) return false;
    return true;
  }

  // What stands in a block, or null: [name, x, y, scale].
  function _piece(bc, br, fol, fields, n) {
    const S = n * 100;                                       // second piece in a block: its own hashes
    const h = (s) => _h(bc, br, s + S);
    const c = bc * B + Math.floor(h(1) * B), r = br * B + Math.floor(h(2) * B);
    const b = TerrainSystem.biome(c, r);
    const grow = LandCover.growth(c, r);
    const wood = _woods(c, r);
    // Clusters: some stretches are thick with cover, most have a little.
    const rk = b[2], lush = b[0], dryW = b[1];
    // Scree: at the foot of rocky ground, where rock lies a few tiles off
    // (any side) and this tile is lower and less rocky.
    let foot = 0;
    if (rk < 0.6) for (const [dc, dr] of [[0, -3], [3, 0], [-3, 0], [0, 3], [0, -5]]) foot = Math.max(foot, TerrainSystem.biome(c + dc, r + dr)[2] - rk);
    const scree = foot > 0.16;
    const wet = _wetD(c, r) < 2.2;
    const dens = (0.14 + Math.max(0, _vn(c, r, 9, 3) - 0.4) * 1.6 + wood * 0.35 + dryW * 0.1 + (scree ? 0.25 + foot : 0) + (wet ? 0.2 : 0)) * (n ? 0.45 : 1);
    const roll = h(4);
    if (roll > dens) return null;
    if (!_free(c, r) || LandCover.bare(c, r) && rk < 0.3 && !scree) return null;
    if (fields.some(f => f(c, r))) return null;
    const u = h(5), v = h(6);
    const autumn = Math.max(fol.turned, fol.bare);           // 0 in leaf, 1 turned / bare
    const turned = h(7) < autumn;                   // this piece has turned yet
    const flowers = 1 - autumn;
    let name;
    if (scree && u < 0.75) name = pick(['scree_0', 'scree_1', 'scree_2', 'scree_3'], v);
    else if (wet && wood < 0.25 && u < 0.6) {                // rushes and lush tufts on the wet bank
      name = u < 0.3 ? (turned ? 'reed_b' : 'reed_g') + Math.floor(v * 3) : pick(turned ? ['tuft_s0', 'tuft_s1'] : ['tuft_g0', 'tuft_g1', 'tuft_g2', 'tuft_g3'], v);
    } else if (wood > 0.25) {                                       // woodland edge and floor
      if (u < 0.45) name = pick(turned ? ['fern_b0', 'fern_b1', 'fern_b2'] : ['fern_g0', 'fern_g1', 'fern_g2'], v);
      else if (u < 0.6) name = pick(['log_0', 'log_1', 'log_2'], v);
      else if (u < 0.7) name = v < 0.5 ? 'stump' : 'brush';
      else name = pick(turned ? ['tuft_s0', 'tuft_s1', 'tuft_s2'] : ['tuft_g0', 'tuft_g1', 'tuft_g2', 'tuft_g3'], v);
    } else if (b[2] > 0.25) {                                // stony uplands: heather, wiry grass
      if (grow <= 0 && u < 0.5) return null;
      name = u < 0.6 ? pick(['heath_0', 'heath_1', 'heath_2'], v) : pick(['tuft_s0', 'tuft_s1', 'tuft_s2'], v);
    } else if (b[1] > b[0] && b[1] > 0.3) {                  // dry, golden slopes
      if (u < 0.3) name = pick(['gorse_0', 'gorse_1'], v);
      else if (u < 0.5) name = pick(['heath_0', 'heath_1', 'heath_2'], v);
      else if (u < 0.62 && h(8) < flowers) name = 'drift_3';
      else name = pick(['tuft_s0', 'tuft_s1', 'tuft_s2'], v);
    } else {                                                 // meadow and lush ground
      if (u < 0.3 && h(8) < flowers * (0.4 + _vn(c, r, 14, 9))) {
        name = fol.blossom > 0.3 ? pick(['drift_0', 'drift_3'], v) : pick(['drift_1', 'drift_2', 'drift_0'], v);
      } else if (u < 0.42 && b[0] > 0.35) name = pick(turned ? ['fern_b0', 'fern_b1'] : ['fern_g0', 'fern_g1'], v);
      else name = pick(turned ? ['tuft_s0', 'tuft_s1', 'tuft_s2'] : ['tuft_g0', 'tuft_g1', 'tuft_g2', 'tuft_g3'], v);
    }
    const x = (c + 0.2 + h(9) * 0.6) * TILE, y = (r + 0.35 + h(10) * 0.55) * TILE;
    return [name, x, y, (name.startsWith('reed') ? 0.55 : name.startsWith('scree') ? 1.1 : 0.8) + h(11) * 0.4];
  }

  // ── Tracks (2026-12-19) ────────────────────────────────────────
  // Worn earth leading out of every settlement: cart tracks (two ruts and a
  // grass crown) and footpaths, some running to the next settlement as a
  // desire line, the rest wandering off into the country and fading out.
  // Built once per zone/water change; drawn into the ground cache with the
  // lit `stony_dirt_path` scan (img/land_track.jpg) as a world pattern.
  let _trk = null, _trkKey = '', _trkMask = null, _tex = null, _pat = null;
  let _found = [], _given = null;      // the routes: worked out here, or sent (a painter in a thread of its own)
  function _loadTex() {
    if (_tex) return;
    _tex = new Image();
    _tex.onload = () => {
      const cv = document.createElement('canvas'); cv.width = cv.height = 512;
      cv.getContext('2d').drawImage(_tex, 0, 0, 512, 512);
      _pat = cv.getContext('2d').createPattern(cv, 'repeat');
    };
    _tex.src = 'img/land_track.jpg';
  }
  const _land = (c, r) => {
    if (c < 1 || r < 1 || c >= COLS - 1 || r >= ROWS - 1 || WaterSystem.isWater(c, r)) return false;
    if (typeof IslandGround !== 'undefined' && IslandGround.isIsland(c, r)) return false;
    const e = GridManager.getEntity(c, r);                   // round anything built, not under it
    return !e || e.type === T.TREE || e.type === T.BUSH;
  };
  // Where they run: [{ s, j, pts, reached }], in tiles. They go round whatever
  // stands there at the time, so where they run is worked out in one place, on
  // the page, and the ground's painters in other threads are sent it
  // (ground_painters.js).
  function _route() {
    const out = [], rects = [];
    for (const k of ['residential', 'commercial', 'industrial', 'government']) for (const z of ZoneSystem.getZoneRects(k)) rects.push(z);
    const cen = rects.map(z => [(z.minC + z.maxC) / 2, (z.minR + z.maxR) / 2]);
    const inZone = (c, r) => !!ZoneSystem.getZoneAt(Math.floor(c), Math.floor(r));
    rects.forEach((z, i) => {
      const s = z.minC * 7.13 + z.minR * 3.71;
      const near = cen.map((p, j) => [j, Math.hypot(p[0] - cen[i][0], p[1] - cen[i][1])])
        .filter(q => q[0] !== i && q[1] > 15 && q[1] < 150).sort((a, b) => a[1] - b[1]).slice(0, 3);
      const n = 1 + (_h(s, 0, 1) < 0.6 ? 1 : 0) + (_h(s, 0, 2) < 0.25 ? 1 : 0);
      for (let j = 0; j < n; j++) {
        const side = (Math.floor(_h(s, 0, 3) * 4) + j * (1 + Math.floor(_h(s, 0, 9) * 2))) % 4, f = 0.25 + _h(s, j, 4) * 0.5;
        const D = [[0, -1], [1, 0], [0, 1], [-1, 0]][side];
        let x = side === 1 ? z.maxC : side === 3 ? z.minC : z.minC + (z.maxC - z.minC) * f;
        let y = side === 2 ? z.maxR : side === 0 ? z.minR : z.minR + (z.maxR - z.minR) * f;
        for (let k = 0; k < 16 && inZone(x, y); k++) { x += D[0]; y += D[1]; }
        if (inZone(x, y) || !_land(Math.floor(x), Math.floor(y))) continue;
        const tg = near.length && _h(s, j, 5) < 0.55 ? cen[near[Math.floor(_h(s, j, 6) * near.length)][0]] : null;
        const base = Math.atan2(D[1], D[0]);
        let ang = tg ? Math.atan2(tg[1] - y, tg[0] - x) : base;
        const L = tg ? 260 : 35 + _h(s, j, 7) * 80;
        const pts = [[x, y]];
        let reached = false, off = 0;
        for (let st = 0; st < L; st++) {
          const want = tg ? Math.atan2(tg[1] - y, tg[0] - x) : base + (_vn(st, j, 25, s) - 0.5) * 1.6;
          // Meanders about the way it's heading, never more than ~50°
          // off it, so it can't curl back into a loop.
          off = Math.max(-0.9, Math.min(0.9, off + (_vn(x, y, 5, s + j) - 0.5) * 0.35));
          ang = want + off;
          let ok = false;
          for (const tw of [0, 0.6, -0.6, 1.2, -1.2]) {
            const a2 = ang + tw, nx = x + Math.cos(a2), ny = y + Math.sin(a2);
            if (_land(Math.floor(nx), Math.floor(ny))) { ang = a2; x = nx; y = ny; ok = true; break; }
          }
          if (!ok) break;
          if (st > 3 && inZone(x, y)) { reached = true; break; }
          pts.push([x, y]);
        }
        out.push({ s, j, pts, reached });
      }
    });
    return out;
  }
  function _tracks() {
    if (typeof ZoneSystem === 'undefined') return [];
    const key = ZoneSystem.getVersion() + ':' + (WaterSystem.version ? WaterSystem.version() : 0);
    if (_trk && key === _trkKey) return _trk;
    _trkKey = key; _trk = []; _trkMask = new Uint8Array(COLS * ROWS);
    _found = _given || _route();
    for (const { s, j, pts, reached } of _found) {
      for (let k = 1; k < pts.length; k++) _trkMask[Math.floor(pts[k][1]) * COLS + Math.floor(pts[k][0])] = 1;
      if (pts.length < 8) continue;
      const cart = _h(s, j, 8) < 0.45;
      const px = pts.map(p => [p[0] * TILE, p[1] * TILE]);
      // Fades out where it peters out (a desire line that never arrives).
      const segs = [], SEG = 10;
      for (let a0 = 0; a0 < px.length - 1; a0 += SEG) {
        const sl = px.slice(a0, Math.min(px.length, a0 + SEG + 1)), u = a0 / px.length;
        const al = reached ? 1 : Math.max(0.15, 1 - Math.max(0, u - 0.35) * 1.3);
        const mk = (off) => {
          const P = new Path2D();
          const q = sl.map((p, k) => {
            const a = sl[Math.max(0, k - 1)], b = sl[Math.min(sl.length - 1, k + 1)];
            const dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1;
            return [p[0] - dy / m * off, p[1] + dx / m * off];
          });
          P.moveTo(q[0][0], q[0][1]);
          for (let k = 1; k < q.length - 1; k++) P.quadraticCurveTo(q[k][0], q[k][1], (q[k][0] + q[k + 1][0]) / 2, (q[k][1] + q[k + 1][1]) / 2);
          P.lineTo(q[q.length - 1][0], q[q.length - 1][1]);
          return P;
        };
        segs.push({ w: 0.8 + _h(s, j * 31 + a0, 12) * 0.45, a: al, mid: mk(0), l: cart ? mk(-0.26 * TILE) : null, r: cart ? mk(0.26 * TILE) : null });
      }
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const p of px) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
      _trk.push({ cart, segs, box: [x0 - TILE, y0 - TILE, x1 + TILE, y1 + TILE] });
    }
    return _trk;
  }
  // The routes as they are now; given some, those are used from here on.
  function routes(list) {
    if (list) { _given = list; _trk = null; return; }
    _tracks();
    return _found;
  }
  function drawTracks(tc, c0, c1, r0, r1, dark) {
    _loadTex();
    if (!_pat) return;
    const T_ = _tracks(); if (!T_.length) return;
    const X0 = c0 * TILE, Y0 = r0 * TILE, X1 = c1 * TILE, Y1 = r1 * TILE, k = 1 - dark * 0.45;
    tc.save();
    tc.lineCap = 'round'; tc.lineJoin = 'round'; tc.strokeStyle = _pat;
    for (const t of T_) {
      const b = t.box;
      if (b[2] < X0 || b[0] > X1 || b[3] < Y0 || b[1] > Y1) continue;
      for (const g of t.segs) {
        if (t.cart) {
          tc.globalAlpha = 0.3 * g.a * k; tc.lineWidth = 1.15 * TILE * g.w; tc.stroke(g.mid);   // worn verge
          tc.globalAlpha = 0.9 * g.a * k; tc.lineWidth = 0.22 * TILE * g.w; tc.stroke(g.l); tc.stroke(g.r);
        } else {
          tc.globalAlpha = 0.35 * g.a * k; tc.lineWidth = 1.0 * TILE * g.w; tc.stroke(g.mid);
          tc.globalAlpha = 0.9 * g.a * k; tc.lineWidth = 0.5 * TILE * g.w; tc.stroke(g.mid);
        }
      }
    }
    tc.restore();
  }

  // ── Wet ground (2026-12-19) ────────────────────────────────────
  // Beyond the shore band: darker, greener grass for ~3 tiles along natural
  // rivers and lakes (TerrainSystem.waterDist: the water the land was carved
  // with, so not reservoirs), with patches of wet mud (img/land_wet.jpg, Poly
  // Haven `brown_mud_03`, lit) nearest the water. Union-of-circles masks, as
  // the land detail (render_core.js _landDetailDraw), in rings so the edges
  // fade. Baked into the ground.
  let _wetIm = null, _wetPat = null;
  function _loadWet() {
    if (_wetIm) return;
    _wetIm = new Image();
    _wetIm.onload = () => {
      const cv = document.createElement('canvas'); cv.width = cv.height = 512;
      cv.getContext('2d').drawImage(_wetIm, 0, 0, 512, 512);
      _wetPat = cv.getContext('2d').createPattern(cv, 'repeat');
    };
    _wetIm.src = 'img/land_wet.jpg';
  }
  const WET_MAX = 1800;
  function _wetD(c, r) {
    if (typeof TerrainSystem === 'undefined' || !TerrainSystem.waterDist) return 99;
    return TerrainSystem.waterDist(c, r);
  }
  function drawWet(tc, c0, c1, r0, r1, dark) {
    _loadWet();
    if (!_wetPat || typeof TerrainSystem === 'undefined' || !TerrainSystem.active()) return;
    const RINGS = [1, 0.7];
    const green = RINGS.map(() => new Path2D()), mud = RINGS.map(() => new Path2D());
    let nG = 0, nM = 0;
    for (let r = r0 - 2; r < r1 + 2; r++) for (let c = c0 - 2; c < c1 + 2; c++) {
      const d = _wetD(c, r);
      if (d > 3.2 || d < 0.01 || WaterSystem.isWater(c, r)) continue;
      if (ZoneSystem.getZoneAt(c, r)) continue;
      const x = (c + 0.5 + (_h(c, r, 61) - 0.5) * 0.7) * TILE, y = (r + 0.5 + (_h(c, r, 62) - 0.5) * 0.7) * TILE;
      if (nG < WET_MAX && _h(c, r, 63) < 1.15 - d * 0.25) {
        const rad = TILE * (1.25 - d * 0.18) * (0.75 + _h(c, r, 64) * 0.5);
        RINGS.forEach((k, i) => { green[i].moveTo(x + rad * k, y); green[i].arc(x, y, rad * k, 0, Math.PI * 2); });
        nG++;
      }
      // Mud where the bank is low and wet: patchy, never a ribbon.
      if (d < 2.2 && nM < WET_MAX && _vn(c, r, 4, 65) > 0.45) {
        // A few small spots a tile, so a patch has a ragged edge.
        for (let q = 0; q < 3; q++) {
          if (_h(c, r, 70 + q) > 0.8 - d * 0.2) continue;
          const sx = (c + _h(c, r, 73 + q)) * TILE, sy = (r + _h(c, r, 76 + q)) * TILE;
          const rad = TILE * (0.22 + _h(c, r, 79 + q) * 0.3) * (1.2 - d * 0.25);
          RINGS.forEach((k, i) => { mud[i].moveTo(sx + rad * k, sy); mud[i].arc(sx, sy, rad * k, 0, Math.PI * 2); });
          nM++;
        }
      }
    }
    if (!nG && !nM) return;
    const k = 1 - dark * 0.45;
    tc.save();
    tc.fillStyle = 'rgb(16,40,14)';
    for (const P of green) { tc.globalAlpha = 0.2 * k; tc.fill(P); }
    tc.fillStyle = _wetPat;
    for (const P of mud) { tc.globalAlpha = 0.38 * k; tc.fill(P); }
    tc.restore();
  }

  // ── Shore reeds and lilies (2026-12-19) ────────────────────────
  // Reed beds and bulrushes in the shallows along natural shores, lily pads
  // a little way out on still water. The water is painted live over the
  // ground, so these are drawn live right after it (render_main_loop.js,
  // after renderWaterBaseFill), from a per-chunk list built once per water
  // change. Brown from autumn, lilies gone in winter and under ice.
  const CH = 16, _shore = new Map();
  let _shoreVer = -1;
  function _chunk(cx, cy) {
    const v = WaterSystem.version ? WaterSystem.version() : 0;
    if (v !== _shoreVer) { _shore.clear(); _shoreVer = v; }
    const key = cx * 100003 + cy;
    let L = _shore.get(key);
    if (L) return L;
    L = [];
    const lil = [];
    for (let r = cy * CH; r < cy * CH + CH && r < ROWS; r++) for (let c = cx * CH; c < cx * CH + CH && c < COLS; c++) {
      if (!WaterSystem.isWater(c, r)) continue;
      const e = GridManager.getEntity(c, r);
      if (!e || e.type !== T.WATER || e._reservoirId !== undefined) continue;
      let lx = 0, ly = 0, n = 0, built = false;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if (!dc && !dr) continue;
        const c2 = c + dc, r2 = r + dr;
        if (c2 < 0 || r2 < 0 || c2 >= COLS || r2 >= ROWS || WaterSystem.isWater(c2, r2)) continue;
        lx += dc; ly += dr; n++;
        const le = GridManager.getEntity(c2, r2);
        if (le && le.type !== T.TREE && le.type !== T.BUSH) built = true;
        else if (ZoneSystem.getZoneAt(c2, r2)) built = true;
      }
      if (n) {
        if (built) continue;
        // Beds along a third or so of the shore, thick in their middle,
        // thinning to stragglers, open water between.
        const bed = _vn(c, r, 6, 41) * 0.7 + _vn(c, r, 17, 39) * 0.3;
        const dens = (bed - 0.45) * 2.6;
        if (_h(c, r, 42) >= dens) continue;
        const m = Math.hypot(lx, ly) || 1;
        const big = Math.min(1, Math.max(0, dens));
        for (let q = 0; q < (big > 0.7 && _h(c, r, 55) < 0.5 ? 2 : 1); q++) {
          const S = q * 20;
          L.push([0, (c + 0.5 + lx / m * 0.38 + (_h(c, r, 43 + S) - 0.5) * 0.9) * TILE, (r + 0.55 + ly / m * 0.38 + (_h(c, r, 46 + S) - 0.5) * 0.8) * TILE,
            (0.55 + _h(c, r, 47 + S) * 0.35) * (0.7 + big * 0.5), _h(c, r, 48 + S), _h(c, r, 49 + S)]);
        }
      } else if (!e._isRiver && _vn(c, r, 9, 45) > 0.8 && _h(c, r, 44) < 0.3) {
        let shore = false;
        for (let dr = -3; dr <= 3 && !shore; dr++) for (let dc = -3; dc <= 3; dc++) if (!WaterSystem.isWater(c + dc, r + dr)) { shore = true; break; }
        if (shore) lil.push([1, (c + 0.25 + _h(c, r, 50) * 0.5) * TILE, (r + 0.3 + _h(c, r, 51) * 0.5) * TILE, 0.8 + _h(c, r, 52) * 0.5, _h(c, r, 53), _h(c, r, 54)]);
      }
    }
    L = lil.concat(L.sort((a, b) => a[2] - b[2]));
    _shore.set(key, L);
    return L;
  }
  function drawShore(ctx, c0, c1, r0, r1, zoom) {
    _load();
    if (!_ok || zoom < 0.28 || typeof WaterSystem === 'undefined') return;
    const R = GROUND_COVER_ART.r, M = TILE / 2;
    const fol = typeof Seasons !== 'undefined' ? Seasons.groundFoliage() : { turned: 0, bare: 0, blossom: 0 };
    const ice = typeof FrostSystem !== 'undefined' && FrostSystem.ice ? FrostSystem.ice() : 0;
    const autumn = Math.max(fol.turned, fol.bare), lilies = ice < 0.15 && fol.bare < 0.5;
    const pa = ctx.globalAlpha;
    ctx.globalAlpha = pa * Math.min(1, (zoom - 0.28) / 0.15);
    for (let cy = Math.floor((r0 - 2) / CH); cy <= Math.floor((r1 + 2) / CH); cy++)
      for (let cx = Math.floor((c0 - 2) / CH); cx <= Math.floor((c1 + 2) / CH); cx++) {
        if (cx < 0 || cy < 0) continue;
        for (const p of _chunk(cx, cy)) {
          let name;
          if (p[0] === 1) { if (!lilies) continue; name = p[5] < 0.35 && fol.bare < 0.2 && fol.turned < 0.5 ? 'lily_1' : 'lily_0'; }
          else name = (p[4] < autumn ? 'reed_b' : 'reed_g') + Math.floor(p[5] * 3);
          const r = R[name]; if (!r) continue;
          const k = M * p[3];
          ctx.drawImage(_im, r[0], r[1], r[2], r[3], p[1] + r[4] * k, p[2] - r[7] * k, (r[5] - r[4]) * k, (r[7] - r[6]) * k);
        }
      }
    ctx.globalAlpha = pa;
  }

  return {
    drawTracks, drawShore, drawWet, _tracks, routes,
    // Ground cache key part: the sheet and the track texture have loaded.
    ready() { _load(); _loadTex(); _loadWet(); return (_ok ? 1 : 0) + (_pat ? 2 : 0) + (_wetPat ? 4 : 0); },
    // Into the ground layer, for the redraw area (tiles), at lod 0..1
    // (the grass fade: nothing from zoom 0.35 out). `fields`: tests that a
    // tile is on a deposit's or a geothermal field's ground.
    draw(tc, cStart, cEnd, rStart, rEnd, lod, fields) {
      _load();
      if (!_ok || lod <= 0 || typeof TerrainSystem === 'undefined' || typeof LandCover === 'undefined') return;
      _tracks();
      const M = TILE / 2;                    // world px a metre (1 tile = 2 m)
      const R = GROUND_COVER_ART.r, fol = typeof Seasons !== 'undefined' ? Seasons.groundFoliage() : { turned: 0, bare: 0, blossom: 0 };
      // A piece's sprite reaches past its block (shadow, fronds): take in
      // the blocks round the area too, the band's clip cuts them.
      const bc0 = Math.floor(cStart / B) - 2, bc1 = Math.floor(cEnd / B) + 2;
      const br0 = Math.floor(rStart / B) - 2, br1 = Math.floor(rEnd / B) + 3;
      const pa = tc.globalAlpha;
      tc.globalAlpha = pa * Math.min(1, lod * 2.5);
      for (let br = br0; br <= br1; br++) for (let bc = bc0; bc <= bc1; bc++) {
        for (let n = 0; n < 2; n++) {                        // up to two pieces a block where it's thick
          const p = _piece(bc, br, fol, fields || [], n);
          if (!p) continue;
          const r = R[p[0]];
          if (!r) continue;
          const k = M * p[3];
          tc.drawImage(_im, r[0], r[1], r[2], r[3], p[1] + r[4] * k, p[2] - r[7] * k, (r[5] - r[4]) * k, (r[7] - r[6]) * k);
        }
      }
      tc.globalAlpha = pa;
    },
  };
})();
