// ── FireSim: burning buildings as a simulated fire, not stacked sprites ──
// Each burning building in view gets a small 2-D fluid grid laid over it
// (screen space: up the screen is up). Every step:
//   · the seats of fire feed fuel and heat in at their spots, flickering
//     and wandering, and kick the air sideways a little;
//   · fuel burns where it is hot enough, giving off heat and soot;
//   · hot gas rises (buoyancy), soot sinks a touch, the wind leans it;
//   · vorticity confinement keeps the swirls curling instead of smearing;
//   · the velocity is made incompressible (pressure solve, warm-started),
//     so rising gas pulls air in at the root and the flames neck, lick
//     and tear the way real ones do;
//   · velocity, heat, fuel and soot are carried along it (semi-Lagrangian),
//     the heat cooling as it goes, so the flame ends where the gas cools.
// Drawn by temperature through FireFx's flame ramp (white-yellow core,
// orange, red, gone), with soot as dark smoke lit by the heat under it,
// upscaled smoothly, plus a faint additive bloom. One continuous fire per
// building: tongues merge, split and pinch off on their own.
//
// The grids are pooled (a budget by graphics quality); a building that
// doesn't get one, or a fire too small on screen to matter, falls back to
// FireFx's tongues. A grid stays with its building while it is drawn and is
// freed a couple of seconds after it goes out of view.
const FireSim = (() => {
  const MAX_W = 60, MAX_H = 96;       // grid cells, at most
  const MIN_CELL = TILE * 0.1;        // world px per cell, at least
  const STEP = 1 / 30;                // sim step, seconds
  const JACOBI = 14;
  const VORT = 0.32;                  // vorticity confinement strength
  const BUOY = 0.11;                  // cells/step² of lift per unit heat
  const FREE_AFTER = 2500;            // ms unused before a grid is freed

  const pool = new Map();             // entity → sim
  let _frame = -1, _made = 0, _cellsUsed = 0;

  // The budget is in grid cells, not fires: a sim's cost is its cell count.
  // One building alight up close gets a fine grid; a whole city burning on
  // screen gets many coarse ones (each fire is only a few dozen screen px
  // across then, so a fine grid would be wasted), for about the same cost.
  // The fire count stays capped too, for the per-fire draw and bookkeeping.
  function _lv() { return typeof GfxQuality !== 'undefined' && GfxQuality.level ? GfxQuality.level() : 2; }
  function _cap() { const lv = _lv(); return lv >= 2 ? 260 : lv === 1 ? 130 : 40; }
  function _cells() { const lv = _lv(); return lv >= 2 ? 30000 : lv === 1 ? 16000 : 7000; }
  function _drop(key) { const s = pool.get(key); if (s) { _cellsUsed -= s.N; pool.delete(key); } }

  // Flame colour from FireFx's ramp (so a sim fire and a sprite fire match).
  let LUT = null;
  function _lut() {
    if (LUT) return LUT;
    LUT = new Uint8ClampedArray(256 * 4);
    for (let i = 0; i < 256; i++) {
      const c = FireFx.ramp(i / 255);
      LUT[i * 4] = c[0]; LUT[i * 4 + 1] = c[1]; LUT[i * 4 + 2] = c[2]; LUT[i * 4 + 3] = c[3];
    }
    return LUT;
  }

  // ── A grid ────────────────────────────────────────────────────────
  // box: world px { x0, y0, x1, y1 }. sources: [{ x, y, r, w, at, seed }]
  // in world px; `at` 0..1 is when in the fire's spread it catches.
  // A grid's cell size and dimensions for a box (also used to check the
  // budget before anything is allocated).
  function _dims(box, maxW = MAX_W, maxH = MAX_H, minCell = MIN_CELL) {
    const cs = Math.max(MIN_CELL, minCell, (box.x1 - box.x0) / maxW, (box.y1 - box.y0) / maxH);
    const W = Math.max(8, Math.ceil((box.x1 - box.x0) / cs)), H = Math.max(12, Math.ceil((box.y1 - box.y0) / cs));
    return { cs, W, H };
  }
  function _make(box, sources, scale, maxW = MAX_W, maxH = MAX_H, minCell = MIN_CELL) {
    const { cs, W, H } = _dims(box, maxW, maxH, minCell);
    const N = W * H, F32 = () => new Float32Array(N);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    // Soft edges, so the grid's box never shows: the sides and top fade out.
    const edge = F32();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const ex = Math.min(1, Math.min(x, W - 1 - x) / Math.max(4, W * 0.14));
      const ey = Math.min(1, y / (H * 0.3)) * Math.min(1, (H - 1 - y) / 2);
      edge[y * W + x] = ex * ex * (3 - 2 * ex) * ey * ey * (3 - 2 * ey);
    }
    const src = sources.map(s => ({
      gx: (s.x - box.x0) / cs, gy: (s.y - box.y0) / cs,
      r: Math.max(1.3, s.r / cs), w: s.w, at: s.at || 0, seed: s.seed >>> 0,
    }));
    return {
      W, H, N, cs, ox: box.x0, oy: box.y0, cv, g, img: g.createImageData(W, H), edge, src,
      // the flame's reach, in cells: cooling is set from it
      reach: Math.max(8, (Math.max(...src.map(s => s.gy)) - 0) * 0.92), scale,
      u: F32(), v: F32(), u2: F32(), v2: F32(), T: F32(), T2: F32(), F: F32(), F2: F32(),
      S: F32(), S2: F32(), p: F32(), div: F32(), curl: F32(),
      t: -1, used: 0, rng: (sources.length * 2654435761 + (box.x0 | 0) * 97 + (box.y0 | 0)) >>> 0 || 1,
    };
  }
  const _rand = s => { s.rng ^= s.rng << 13; s.rng ^= s.rng >>> 17; s.rng ^= s.rng << 5; return (s.rng >>> 0) / 4294967296; };

  function _advect(dst, src, u, v, W, H, keep) {
    const xm = W - 1.001, ym = H - 1.001;
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      let px = x - u[i], py = y - v[i];
      if (px < 0) px = 0; else if (px > xm) px = xm;
      if (py < 0) py = 0; else if (py > ym) py = ym;
      const x0 = px | 0, y0 = py | 0, fx = px - x0, fy = py - y0, j = y0 * W + x0;
      dst[i] = ((src[j] * (1 - fx) + src[j + 1] * fx) * (1 - fy) + (src[j + W] * (1 - fx) + src[j + W + 1] * fx) * fy) * keep;
    }
  }

  function _project(s) {
    const { W, H, u, v, p, div } = s;
    for (let y = 1; y < H - 1; y++) for (let x = 1, i = y * W + 1; x < W - 1; x++, i++)
      div[i] = -0.5 * (u[i + 1] - u[i - 1] + v[i + W] - v[i - W]);
    // Open on every side (p = 0 round the edge): gas leaves at the top and
    // air is drawn in at the root and sides. Warm-started from last step.
    // A coarse grid (a crowd of small fires) settles with fewer passes: the
    // detail they'd add is below a screen pixel there.
    const it = s.cs > MIN_CELL * 1.5 ? 8 : JACOBI;
    for (let k = 0; k < it; k++)
      for (let y = 1; y < H - 1; y++) for (let x = 1, i = y * W + 1; x < W - 1; x++, i++)
        p[i] = (div[i] + p[i - 1] + p[i + 1] + p[i - W] + p[i + W]) * 0.25;
    for (let y = 1; y < H - 1; y++) for (let x = 1, i = y * W + 1; x < W - 1; x++, i++) {
      u[i] -= 0.5 * (p[i + 1] - p[i - 1]);
      v[i] -= 0.5 * (p[i + W] - p[i - W]);
    }
  }

  // One step. fire: 0..1 strength; lean: wind, cells/step at full heat;
  // spread: 0..1, how far the fire has caught; t: seconds (for flicker).
  function _step(s, fire, lean, spread, t) {
    const { W, H, N, u, v, T, F, S, curl, src } = s;
    // ── Feed the seats ──
    for (const q of src) {
      if (q.at > spread) continue;
      const fl = FireFx.flicker(t * (2.2 + (q.seed & 7) * 0.15), q.seed);
      const fl2 = FireFx.flicker(t * 0.9 + 3, q.seed + 7);
      const k0 = fire * q.w * (0.55 + 0.6 * fl);
      if (k0 < 0.01) continue;
      const cx = q.gx + (fl2 - 0.5) * q.r * 0.7, cy = q.gy;
      const rx = q.r, ry = q.r * 0.55;
      const xa = Math.max(1, Math.floor(cx - rx)), xb = Math.min(W - 2, Math.ceil(cx + rx));
      const ya = Math.max(1, Math.floor(cy - ry)), yb = Math.min(H - 2, Math.ceil(cy + ry));
      for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
        const dx = (x - cx) / rx, dy = (y - cy) / ry, d = dx * dx + dy * dy;
        if (d >= 1) continue;
        const i = y * W + x, f = (1 - d) * k0, n = _rand(s);
        // Fuel in clumps, not a smooth blob: that's what tears the flame.
        const fu = f * (0.35 + 0.9 * n * n);
        if (F[i] < fu) F[i] = fu;
        if (T[i] < f * 0.7) T[i] = f * 0.7;
        v[i] -= f * 0.09;
        u[i] += (_rand(s) - 0.5) * f * 0.55;
      }
    }
    // ── Burn, lift, lean ──
    for (let i = 0; i < N; i++) {
      let t_ = T[i];
      const f = F[i];
      if (f > 0.004 && t_ > 0.2) {
        const b = f * 0.22 + 0.006 < f ? f * 0.22 + 0.006 : f;
        F[i] = f - b; t_ += b * 1.9; S[i] += b * 0.32;
        if (t_ > 1.6) t_ = 1.6;
        T[i] = t_;
      }
      v[i] -= BUOY * t_ - 0.012 * S[i];
      u[i] += lean * t_ * 0.05;
      u[i] *= 0.985; v[i] *= 0.985;
    }
    // ── Vorticity confinement ──
    for (let y = 1; y < H - 1; y++) for (let x = 1, i = y * W + 1; x < W - 1; x++, i++)
      curl[i] = 0.5 * ((v[i + 1] - v[i - 1]) - (u[i + W] - u[i - W]));
    for (let y = 2; y < H - 2; y++) for (let x = 2, i = y * W + 2; x < W - 2; x++, i++) {
      const nx = 0.5 * (Math.abs(curl[i + 1]) - Math.abs(curl[i - 1]));
      const ny = 0.5 * (Math.abs(curl[i + W]) - Math.abs(curl[i - W]));
      const l = Math.sqrt(nx * nx + ny * ny) + 1e-5, c = curl[i] * VORT * Math.min(1, T[i] * 2 + 0.15);
      u[i] += (ny / l) * c;
      v[i] -= (nx / l) * c;
    }
    // ── Move the air ──
    _advect(s.u2, u, u, v, W, H, 1); _advect(s.v2, v, u, v, W, H, 1);
    s.u.set(s.u2); s.v.set(s.v2);
    _project(s);
    // keep it from running away
    for (let i = 0; i < N; i++) {
      if (u[i] > 3) u[i] = 3; else if (u[i] < -3) u[i] = -3;
      if (v[i] > 2) v[i] = 2; else if (v[i] < -3.5) v[i] = -3.5;
    }
    // ── Carry heat, fuel and soot; cool ──
    // Cooling scaled to the grid, so the flame tops out about where the
    // fire was meant to reach whatever the cell size.
    const cool = 1 - 1.6 / s.reach, coolK = 0.9 / s.reach;
    _advect(s.T2, T, u, v, W, H, cool); _advect(s.F2, F, u, v, W, H, 0.93); _advect(s.S2, S, u, v, W, H, 0.975);
    for (let i = 0; i < N; i++) {
      let t_ = s.T2[i] - coolK * s.T2[i] * s.T2[i];
      T[i] = t_ > 0 ? t_ : 0;
    }
    s.F.set(s.F2); s.S.set(s.S2);
    // Nothing leaves the grid's edge row: it fades there instead.
    for (let x = 0; x < W; x++) { T[x] = F[x] = S[x] = 0; }
  }

  function _paint(s, smokeK) {
    const { W, H, N, T, S, edge, img } = s, d = img.data, L = _lut();
    for (let i = 0, o = 0; i < N; i++, o += 4) {
      const e = edge[i];
      let h = T[i] * 0.78; if (h > 1) h = 1;
      const li = (h * 255) | 0, la = L[li * 4 + 3] / 255 * e;
      let sa = S[i] * 1.3 * smokeK * e; if (sa > 0.7) sa = 0.7;
      if (la < 0.004 && sa < 0.004) { d[o + 3] = 0; continue; }
      // soot, lit from under by the heat in it
      const glow = T[i] * 1.4 > 1 ? 1 : T[i] * 1.4;
      const sr = 30 + 120 * glow, sg = 24 + 44 * glow, sb = 20 + 10 * glow;
      const a = la + sa * (1 - la);
      d[o]     = (L[li * 4] * la + sr * sa * (1 - la)) / a;
      d[o + 1] = (L[li * 4 + 1] * la + sg * sa * (1 - la)) / a;
      d[o + 2] = (L[li * 4 + 2] * la + sb * sa * (1 - la)) / a;
      d[o + 3] = a * 255;
    }
    s.g.putImageData(img, 0, 0);
  }

  // ── Public ────────────────────────────────────────────────────────
  // The building's fire grid, made on first ask if the budget allows.
  // build() → { box, sources, maxW?, maxH? } (world px) is only called to
  // make one. Returns null when the caller should draw its own flames.
  // o (optional): { cap: grids at most, perFrame: new grids a frame,
  // cold: start from nothing (a fire catching) instead of run ahead,
  // minCell: world px per cell at least (coarser grids for a crowd of fires;
  // a grid much coarser than asked for, made while zoomed out, is remade
  // finer when the budget allows) }. A caller that sets its own cap (the
  // intro) isn't held to the cell budget.
  function get(key, build, o) {
    const now = performance.now();
    if (now !== _frame) {
      _frame = now; _made = 0;
      for (const [k, s] of pool) if (now - s.used > FREE_AFTER) _drop(k);
    }
    const cap = (o && o.cap) || _cap(), cells = o && o.cap ? Infinity : _cells();
    const want = Math.max(MIN_CELL, (o && o.minCell) || 0);
    let s = pool.get(key);
    // Zoomed in on a fire whose grid was made coarse for a crowd: remake it
    // finer, if there's room for the finer one (the old one's cells count as
    // freed). Otherwise it keeps its coarse grid.
    if (s && s.cs > want * 2.2 && _made < ((o && o.perFrame) || 1) && !(now - s.triedAt < 2000)
        && _cellsUsed - s.N + s.N * (s.cs / want) ** 2 <= cells * 1.1) {
      const b = build(), d = b && b.sources.length ? _dims(b.box, b.maxW, b.maxH, want) : null;
      const n = d && _cellsUsed - s.N + d.W * d.H <= cells ? _make(b.box, b.sources, b.scale || 1, b.maxW, b.maxH, want) : null;
      _made++;
      if (n) {
        n.cold = s.cold; _drop(key); pool.set(key, n); _cellsUsed += n.N; s = n;
      } else s.triedAt = now;      // no room yet: try again in a while
    }
    if (!s) {
      if (pool.size >= cap || _made >= ((o && o.perFrame) || 1) || typeof FireFx === 'undefined' || !FireFx.ramp) return null;
      const b = build();
      if (!b || !b.sources.length) return null;
      const d = _dims(b.box, b.maxW, b.maxH, want);
      if (_cellsUsed + d.W * d.H > cells) return null;
      s = _make(b.box, b.sources, b.scale || 1, b.maxW, b.maxH, want);
      s.cold = !!(o && o.cold);
      pool.set(key, s);
      _cellsUsed += s.N;
      _made++;
    }
    s.used = now;
    return s;
  }

  // Advance to time t (seconds) and draw. Steps at a fixed rate whatever
  // the frame rate; a new grid is run ahead so the fire is already going.
  function draw(ctx, s, t, o) {
    const fire = o.fire, lean = o.lean || 0, spread = o.spread == null ? 1 : o.spread;
    if (s.t < 0 || t < s.t || t - s.t > 1) {
      if (s.t < 0 && !s.cold) for (let k = 0; k < 40; k++) _step(s, fire, lean, spread, t - (40 - k) * STEP);
      s.t = t;
    }
    let n = 0;
    while (t - s.t >= STEP && n < 3) { _step(s, fire, lean, spread, s.t); s.t += STEP; n++; }
    if (n === 3) s.t = t;
    if (n || !s.painted) { _paint(s, o.smoke == null ? 1 : o.smoke); s.painted = true; }
    const a0 = ctx.globalAlpha, op = ctx.globalCompositeOperation;
    const sm = ctx.imageSmoothingEnabled, sq = ctx.imageSmoothingQuality;
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = o.fast ? 'low' : 'high';
    // o.box { x, y, w, h }: drawn there instead of where it was made (a
    // stand-in over another building); o.flip mirrors it.
    let X = s.ox, Y = s.oy, Wd = s.W * s.cs, Hd = s.H * s.cs;
    if (o.box) { X = o.box.x; Y = o.box.y; Wd = o.box.w; Hd = o.box.h; }
    if (o.flip) { ctx.save(); ctx.translate(X * 2 + Wd, 0); ctx.scale(-1, 1); }
    ctx.globalAlpha = a0 * (o.alpha == null ? 1 : o.alpha);
    ctx.drawImage(s.cv, X, Y, Wd, Hd);
    // Bloom: the same fire, spread a little and added, so the core glows.
    const bl = o.bloom == null ? 0.35 : o.bloom;
    if (bl > 0.01) {
      const p = s.cs * 1.5 * (Wd / (s.W * s.cs));
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a0 * bl;
      ctx.drawImage(s.cv, X - p, Y - p * 1.4, Wd + p * 2, Hd + p * 2);
    }
    ctx.globalCompositeOperation = op; ctx.globalAlpha = a0;
    ctx.imageSmoothingEnabled = sm; if (sq) ctx.imageSmoothingQuality = sq;
    if (o.flip) ctx.restore();
  }

  // ── Stand-ins ─────────────────────────────────────────────────────
  // A few shared fires for buildings the budget has no grid for (a meltdown,
  // a whole city alight). Each is a generic blaze of four seats, simulated
  // once a frame and drawn, stretched and mirrored, over any number of
  // buildings: every fire on screen is the same blended flame, for a draw
  // apiece. Small (24 x 36 cells) and outside the budget.
  const _stand = [];
  function standIn(seed) {
    const lv = _lv(), n = lv >= 2 ? 6 : lv === 1 ? 4 : 3;
    const k = (seed >>> 0) % n;
    if (_stand[k]) return _stand[k];
    if (typeof FireFx === 'undefined' || !FireFx.ramp) return null;
    const src = [];
    for (let i = 0; i < 4; i++) {
      const sd = (Math.imul(k + 1, 2654435761) + i * 40503) >>> 0;
      src.push({ x: TILE * (0.95 + 0.37 * i + 0.12 * ((sd & 255) / 255 - 0.5)), y: TILE * 3.6,
                 r: TILE * (0.36 + 0.12 * (((sd >>> 8) & 255) / 255)), w: 0.8, at: 0, seed: sd });
    }
    return (_stand[k] = _make({ x0: 0, x1: TILE * 3, y0: 0, y1: TILE * 4 }, src, 1, 24, 36));
  }

  function release(key) { _drop(key); }
  return { get, draw, release, standIn, size: () => pool.size, cells: () => _cellsUsed };
})();
