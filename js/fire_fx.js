// ── FireFx: realistic flames, embers, sparks, smoke and firelight ─────────
// Every fire in the game (burning buildings and ruins, burning cable, the
// apocalypse's burning water and its wall of fire) draws its flames here.
//
// Flames: an atlas baked once, in the background, from turbulent noise —
// FLAME_VARIANTS different flames (each its own width, number of tongues,
// tear and sway), FLAME_FRAMES frames each, looping seamlessly (the noise
// is periodic in the direction it scrolls, so the turbulence rises through
// the flame and the last frame runs into the first). Each pixel's heat runs
// through a blackbody-ish ramp: white-yellow in the core at the root,
// yellow, orange, then deep red and transparent at the torn tips.
//
// Drawn, every tongue picks its own variant, phase and playback speed from
// its seed, stretches and breathes with an irregular flicker (value noise,
// not a sine), leans with the wind plus a gust of its own, and is cross-
// faded between frames. So no two fires, nor two tongues of one fire, move
// together.
//
// Embers and sparks are stateless: each one's path is hashed from the fire's
// seed and its own life count, so it is different every time it rises and
// nothing has to be stored per fire. A per-frame budget (by graphics
// quality) caps how many go out with a city alight.
const FireFx = (() => {
  const FW = 64, FH = 128;                 // one flame frame, px
  const FLAME_FRAMES = 24;
  const FLAME_VARIANTS = 8;

  // ── Noise ───────────────────────────────────────────────────────────
  function _hash(x, y, s) {
    let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  const _sm = f => f * f * (3 - 2 * f);
  // Value noise, periodic in y with integer period py.
  function _vn(x, y, py, s) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const fx = _sm(x - xi), fy = _sm(y - yi);
    const y0 = ((yi % py) + py) % py, y1 = (y0 + 1) % py;
    const a = _hash(xi, y0, s), b = _hash(xi + 1, y0, s);
    const c = _hash(xi, y1, s), d = _hash(xi + 1, y1, s);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  function _fbm(x, y, py, s, oct) {
    let v = 0, amp = 0.5, tot = 0;
    for (let o = 0; o < oct; o++) {
      v += amp * _vn(x, y, py, s + o * 17);
      tot += amp; x *= 2; y *= 2; py *= 2; amp *= 0.5;
    }
    return v / tot;
  }
  // A smooth, irregular 0..1 signal over time: two octaves of 1-D value
  // noise. Used for every flicker, so firelight stutters and surges the way
  // a real fire's does instead of breathing on a sine.
  function _n1(x, s) {
    const i = Math.floor(x), f = _sm(x - i);
    const a = _hash(i, 0, s), b = _hash(i + 1, 0, s);
    return a + (b - a) * f;
  }
  function flicker(t, seed) {
    return 0.62 * _n1(t, seed | 0) + 0.38 * _n1(t * 2.7 + 13.1, (seed | 0) + 911);
  }

  // ── Colour ramp: heat 0..1 → rgb + alpha ───────────────────────────
  const RAMP = [
    [0.00,  70,   8,  2],
    [0.12, 140,  22,  5],
    [0.27, 205,  56, 10],
    [0.43, 250, 112, 22],
    [0.60, 255, 168, 50],
    [0.76, 255, 218, 110],
    [0.90, 255, 244, 196],
    [1.00, 255, 253, 236],
  ];
  const LUT = new Uint8ClampedArray(256 * 4);
  for (let i = 0; i < 256; i++) {
    const T = i / 255;
    let k = 0;
    while (k < RAMP.length - 2 && T > RAMP[k + 1][0]) k++;
    const A = RAMP[k], B = RAMP[k + 1];
    const u = Math.max(0, Math.min(1, (T - A[0]) / (B[0] - A[0])));
    LUT[i * 4]     = A[1] + (B[1] - A[1]) * u;
    LUT[i * 4 + 1] = A[2] + (B[2] - A[2]) * u;
    LUT[i * 4 + 2] = A[3] + (B[3] - A[3]) * u;
    // The torn red tips are thin gas: partly see-through.
    const a = Math.max(0, Math.min(1, (T - 0.035) / 0.34));
    LUT[i * 4 + 3] = 255 * Math.pow(a, 0.85);
  }

  // ── Flame atlas ─────────────────────────────────────────────────────
  // One canvas per variant, its frames side by side. Baked one variant per
  // call to _bakeNext (a frame's worth of work, ~15 ms), started on load
  // from idle time so the first fire doesn't stall a frame.
  const _atlas = new Array(FLAME_VARIANTS).fill(null);
  const _wip = [];                          // variants part-baked: {cv, g, im, f, p}
  let _baked = 0;
  function _params(v) {
    const r = k => _hash(v, k, 4242);
    return {
      w0:    0.52 + 0.3 * r(1),          // half-width at the root
      fx:    2.2 + 2.2 * r(2),           // tongues across: more = more forked
      tear:  1.7 + 0.9 * r(3),           // how hard the turbulence tears the top
      sway:  0.10 + 0.16 * r(4),         // how far the body snakes
      belly: 0.12 + 0.14 * r(5),         // where it is widest
      tall:  0.86 + 0.14 * r(6),         // how far up the frame it reaches
      s0: v * 101 + 7,
    };
  }
  // Bake frame f of variant v into its ImageData and onto its canvas.
  function _bakeFrame(w, v, f) {
    const p = w.p, d = w.im.data, P = 3, fy = 2.6;
    const s = f / FLAME_FRAMES;
    const swayRow = _swayRow;
    for (let py = 0; py < FH; py++) {
      const y = (1 - (py + 0.5) / FH) / p.tall;
      swayRow[py] = (_fbm(y * 1.3 - s * 2, 0.5 + v * 3.1, 2, p.s0 + 5, 2) - 0.5) * 2 * p.sway * Math.pow(Math.max(0, y), 1.25);
    }
    for (let py = 0; py < FH; py++) {
      const y = (1 - (py + 0.5) / FH) / p.tall;            // 0 root .. 1 tip
      const row = py * FW * 4;
      if (y >= 1.08) { for (let px = 0; px < FW; px++) d[row + px * 4 + 3] = 0; continue; }
      const yc = Math.max(0, Math.min(1, y));
      const hw = p.w0 * Math.pow(1 - yc, 0.5) * (1 + 0.3 * Math.exp(-((y - p.belly) * (y - p.belly)) / 0.03)) + 0.03;
      for (let px = 0; px < FW; px++) {
        const x = (px + 0.5) / FW * 2 - 1;
        const xs = x - swayRow[py];
        const o = row + px * 4;
        if (Math.abs(xs) > hw * 1.6 + 0.1) { d[o + 3] = 0; continue; }
        // Swirl: the turbulence warped by a slower noise of its own.
        const q = _fbm(xs * p.fx * 0.6, y * fy - s * P, P, p.s0, 2);
        const n = _fbm(xs * p.fx + q * 2.0, y * fy * 1.3 - s * P * 2, P, p.s0 + 31, 3);
        const dd = Math.abs(xs + (q - 0.5) * 0.55 * y) / hw;
        let I = 1 - dd * dd;
        I -= (n - 0.4) * p.tear * (0.18 + y * 1.25);
        // A ragged, soft root: it fades in over the bottom tenth, by more
        // or less across it, so the foot isn't a straight cut.
        I *= Math.min(1, Math.max(0, y + (q - 0.5) * 0.08) / 0.13);
        let T = I * (1.16 - 0.66 * y);
        if (T <= 0.02) { d[o + 3] = 0; continue; }
        if (T > 1) T = 1;
        const li = (T * 255) | 0;
        d[o] = LUT[li * 4]; d[o + 1] = LUT[li * 4 + 1]; d[o + 2] = LUT[li * 4 + 2]; d[o + 3] = LUT[li * 4 + 3];
      }
    }
    w.g.putImageData(w.im, f * FW, 0);
  }
  const _swayRow = new Float32Array(FH);
  // One frame of the next unfinished variant (~3 ms): a variant is used
  // once all its frames are in.
  function _bakeNext() {
    if (_baked >= FLAME_VARIANTS || typeof document === 'undefined') return false;
    let v = 0;
    while (v < FLAME_VARIANTS && _atlas[v]) v++;
    let w = _wip[v];
    if (!w) {
      const cv = document.createElement('canvas');
      cv.width = FW * FLAME_FRAMES; cv.height = FH;
      const g = cv.getContext('2d');
      w = _wip[v] = { cv, g, im: g.createImageData(FW, FH), f: 0, p: _params(v) };
    }
    _bakeFrame(w, v, w.f++);
    if (w.f >= FLAME_FRAMES) { _atlas[v] = w.cv; _wip[v] = null; _baked++; }
    return true;
  }
  // In the background from load, a few frames per idle slot.
  if (typeof document !== 'undefined') {
    const step = dl => {
      do { if (!_bakeNext()) return; } while (dl && dl.timeRemaining && dl.timeRemaining() > 6);
      (window.requestIdleCallback || (f => setTimeout(f, 20)))(step);
    };
    setTimeout(step, 400);
  }
  const ready = () => _baked > 0;

  // ── Per-frame budget ────────────────────────────────────────────────
  let _frameT = -1, _emberLeft = 0, _tongueLeft = 0;
  function _q() { return typeof GfxQuality !== 'undefined' && GfxQuality.level ? GfxQuality.level() : 2; }
  function _budget(t) {
    if (t === _frameT) return;
    _frameT = t;
    const lv = _q();
    _emberLeft  = lv >= 2 ? 700 : lv === 1 ? 360 : 140;
    _tongueLeft = lv >= 2 ? 900 : lv === 1 ? 520 : 260;
    // A fire before any flame is baked: hurry the first one (a few
    // frames' worth per frame, rather than waiting on idle time).
    if (_baked === 0) for (let k = 0; k < 6; k++) _bakeNext();
  }
  // How many tongues a seat gets at this graphics level (out of `n`).
  function tongues(n) { const lv = _q(); return Math.max(1, Math.round(n * (lv >= 2 ? 1 : lv === 1 ? 0.75 : 0.5))); }

  // ── A tongue of flame ───────────────────────────────────────────────
  // Foot at (x, y), w wide and h tall at rest. seed: its own variant,
  // phase, speed and flicker. lean: shear of the top per unit height
  // (wind), on top of a gusting lean of its own. rate: frames a second
  // (small fires flicker faster). alpha: overall strength.
  function flame(ctx, x, y, w, h, t, seed, lean = 0, rate = 0, alpha = 1) {
    _budget(t);
    if (_tongueLeft <= 0) return true;
    let v = seed % FLAME_VARIANTS;
    if (!_atlas[v]) { for (let k = 0; k < FLAME_VARIANTS; k++) if (_atlas[k]) { v = k; break; } }
    const at = _atlas[v];
    if (!at) return false;
    _tongueLeft--;
    const r1 = _hash(seed, 1, 77), r2 = _hash(seed, 2, 77);
    // Breathing: an irregular surge and drop in height, the width barely.
    const b = flicker(t * (1.6 + 1.4 * r1), seed);
    const hh = h * (0.74 + 0.5 * b);
    const ww = w * (0.92 + 0.16 * flicker(t * 1.1 + 5, seed + 3));
    const gust = (flicker(t * (0.55 + 0.5 * r2), seed + 9) - 0.5) * 0.26;
    const sh = lean + gust;
    const fr = t * (rate || (20 + 10 * r1)) + r2 * FLAME_FRAMES;
    const f0 = Math.floor(fr), u = fr - f0;
    const k0 = ((f0 % FLAME_FRAMES) + FLAME_FRAMES) % FLAME_FRAMES, k1 = (k0 + 1) % FLAME_FRAMES;
    const flip = r1 > 0.5 ? -1 : 1;
    const a0 = ctx.globalAlpha;
    ctx.save();
    ctx.transform(flip, 0, sh * flip, 1, x, y);
    ctx.globalAlpha = a0 * alpha;
    ctx.drawImage(at, k0 * FW, 0, FW, FH, -ww / 2, -hh, ww, hh);
    if (u > 0.04) {
      ctx.globalAlpha = a0 * alpha * u;
      ctx.drawImage(at, k1 * FW, 0, FW, FH, -ww / 2, -hh, ww, hh);
    }
    ctx.restore();
    ctx.globalAlpha = a0;
    return true;
  }

  // A fire of several tongues on one seat, spread over `spread` wide: the
  // tallest near the middle, the side ones shorter and leaning out a little,
  // so it reads as one blaze with a ragged crown instead of a row of
  // identical spikes. n: tongues (scaled by graphics quality).
  function blaze(ctx, x, y, spread, h, t, seed, n, lean = 0, alpha = 1, rate = 0) {
    n = tongues(n);
    let ok = true;
    // A low bed of short, wide flame along the seat first, so the root is
    // one continuous burn and the tongues rise out of it.
    if (spread > h * 0.3) {
      const beds = Math.max(1, Math.min(4, Math.round(spread / (h * 0.45))));
      for (let k = 0; k < beds; k++) {
        const off = beds === 1 ? 0 : (k / (beds - 1) - 0.5);
        const j = _hash(seed, k, 8);
        ok = flame(ctx, x + off * spread * 0.9, y + h * 0.02, Math.max(spread / beds * 1.9, h * 0.5), h * (0.32 + 0.12 * j),
                   t, (seed + 104729 + k * 613) >>> 0, lean * 0.5, rate * 0.8 || 0, alpha) && ok;
      }
    }
    for (let k = 0; k < n; k++) {
      const j = _hash(seed, k, 5), j2 = _hash(seed, k, 6);
      // Spread the tongues by a shuffled order, not left to right, so the
      // tallest isn't always in the middle.
      const off = n === 1 ? 0 : ((k * 0.618 + _hash(seed, 0, 9)) % 1 - 0.5) * 0.9;
      const mid = 1 - Math.abs(off) * 1.2;
      const th = h * (0.5 + 0.5 * mid) * (0.75 + 0.5 * j);
      const tw = Math.max(spread / Math.max(1, n * 0.5), h * 0.5) * (0.85 + 0.3 * j2);
      const tx = x + off * spread + (j - 0.5) * spread * 0.12;
      ok = flame(ctx, tx, y + (j2 - 0.5) * h * 0.05, tw, th, t, (seed + k * 7919) >>> 0, lean + off * 0.12, rate, alpha) && ok;
    }
    return ok;
  }

  // ── Embers and sparks ───────────────────────────────────────────────
  const _emb = [];
  function _emberSprite(k) {
    if (_emb[k]) return _emb[k];
    const S = 16, c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    const cols = [[255, 246, 200], [255, 196, 90], [255, 120, 36], [200, 52, 14]];
    const [r, gg, b] = cols[k];
    const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0,    `rgba(${r},${gg},${b},1)`);
    gr.addColorStop(0.28, `rgba(${r},${gg},${b},0.85)`);
    gr.addColorStop(0.55, `rgba(${Math.round(r * 0.9)},${Math.round(gg * 0.55)},${Math.round(b * 0.4)},0.25)`);
    gr.addColorStop(1,    `rgba(${r},${gg},${b},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    return (_emb[k] = c);
  }
  // n embers off a fire at (x, y): each rises `rise` (±), drifts with the
  // wind (windX: world px per px risen), wanders, cools from yellow to red
  // and winks out. size: world px. Every fifth one is a spark — faster,
  // shorter-lived, drawn as a streak.
  function embers(ctx, x, y, t, seed, n, rise, spread, windX, alpha = 1, size = 2.2) {
    _budget(t);
    if (n <= 0 || _emberLeft <= 0) return;
    n = Math.min(n, _emberLeft);
    _emberLeft -= n;
    const a0 = ctx.globalAlpha, op = ctx.globalCompositeOperation;
    // Bright bits that read on a sunlit street as well as at night: drawn
    // over, not added (added to a pale pavement they vanish).
    ctx.globalCompositeOperation = 'source-over';
    let sparks = false;
    for (let k = 0; k < n; k++) {
      const spark = k % 5 === 4;
      const hk = _hash(seed, k, 11);
      const life = spark ? 0.45 + 0.4 * hk : 1.5 + 1.8 * hk;
      const tt = t / life + _hash(seed, k, 12) * 7;
      const cyc = Math.floor(tt), u = tt - cyc;
      const r1 = _hash(seed + cyc * 131, k, 13), r2 = _hash(seed + cyc * 131, k, 14), r3 = _hash(seed + cyc * 131, k, 15);
      const rk = rise * (spark ? 0.7 + 0.6 * r2 : 0.55 + 0.75 * r2);
      const climb = 1 - Math.pow(1 - u, spark ? 1.2 : 1.7);
      const px = x + (r1 - 0.5) * spread
               + windX * rk * climb * climb
               + Math.sin(u * (4 + 5 * r3) + r1 * 6.283) * spread * 0.3 * u
               + (spark ? (r3 - 0.5) * rk * 0.8 * climb : 0);
      const py = y - rk * climb;
      const tw = 0.55 + 0.45 * flicker(t * 7 + k * 3.1, seed + k);
      const a = alpha * Math.min(1, u * 10) * Math.pow(1 - u, spark ? 0.8 : 1.3) * tw;
      if (a < 0.02) continue;
      if (spark) { sparks = true; continue; }
      const sz = size * (0.55 + 0.9 * r3) * (1 - 0.45 * u);
      ctx.globalAlpha = a0 * a;
      const ci = u < 0.15 ? 0 : u < 0.38 ? 1 : u < 0.68 ? 2 : 3;
      ctx.drawImage(_emberSprite(ci), px - sz, py - sz, sz * 2, sz * 2);
    }
    // Sparks: one path, one stroke, for all of this fire's.
    if (sparks) {
      ctx.beginPath();
      for (let k = 4; k < n; k += 5) {
        const hk = _hash(seed, k, 11);
        const life = 0.45 + 0.4 * hk;
        const tt = t / life + _hash(seed, k, 12) * 7;
        const cyc = Math.floor(tt), u = tt - cyc;
        if (u < 0.05 || u > 0.92) continue;
        const r1 = _hash(seed + cyc * 131, k, 13), r2 = _hash(seed + cyc * 131, k, 14), r3 = _hash(seed + cyc * 131, k, 15);
        const rk = rise * (0.7 + 0.6 * r2);
        const at = uu => {
          const c = 1 - Math.pow(1 - uu, 1.2);
          return [x + (r1 - 0.5) * spread + windX * rk * c * c + (r3 - 0.5) * rk * 0.8 * c, y - rk * c];
        };
        const [ax, ay] = at(u - 0.06), [bx, by] = at(u);
        ctx.moveTo(ax, ay); ctx.lineTo(bx, by);
      }
      ctx.globalAlpha = a0 * alpha * 0.9;
      ctx.strokeStyle = 'rgb(255,214,140)';
      ctx.lineWidth = size * 0.45;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    ctx.globalCompositeOperation = op;
    ctx.globalAlpha = a0;
  }

  // ── Smoke column ────────────────────────────────────────────────────
  // Billows streaming up off a fire: thin and lit from below just over the
  // flames, then thick, dark soot, then spreading wide, greyer and thinner
  // as it climbs and the wind takes it. Each billow has its own life count,
  // so its shape, size and path change every time it goes round instead of
  // the column repeating. Walked oldest (highest) first so the young
  // billows low down sit over the column they push up.
  // billow(heat, steam, v): a smoke sprite (LightningDamageSystem's).
  // o: { puffs, climb, grow, dens, heat (0-1 fire), steam (0-1), wind {s,dx,dy} }
  function smokeColumn(ctx, sx, sy, t, seed, billow, o) {
    const puffs = o.puffs, wind = o.wind;
    const rate = 0.2 + 0.06 * _hash(seed, 1, 21);
    const gustX = (flicker(t * 0.35, seed + 41) - 0.5) * 0.6;
    const a0 = ctx.globalAlpha;
    const base = t * rate + _hash(seed, 2, 21) * 10;
    const bf = base - Math.floor(base);
    const k0 = Math.ceil((1 - bf) * puffs) - 1;   // the one furthest up
    for (let s = 0; s < puffs; s++) {
      const kk = (k0 - s + puffs) % puffs;
      const tt = base + kk / puffs;
      const cyc = Math.floor(tt);
      const u = tt - cyc;
      const j = _hash(seed + cyc * 17, kk, 22), j2 = _hash(seed + cyc * 17, kk, 23);
      const ws = 0.3 + wind.s + gustX;
      const drift = ws * u * u * TILE * 2.6;
      const curl = Math.sin(u * 4.2 + j * 6.283) * TILE * 0.22 * u;
      const bx = sx + wind.dx * drift + curl + (j - 0.5) * TILE * 0.35 * u;
      const by = sy - u * o.climb + wind.dy * drift * 0.5;
      // Spreads as it rises: slow at first, then fast.
      const r = TILE * (0.26 + 1.25 * Math.pow(u, 0.8)) * (0.8 + 0.4 * j2) * o.grow;
      // Thin just over the flames (hot, clear gas), densest a third of the
      // way up, then diluting.
      const a = o.dens * Math.min(1, u * 5) * (0.55 + 0.45 * Math.min(1, u * 3)) * Math.pow(1 - u, 1.25);
      if (a <= 0.01) continue;
      ctx.globalAlpha = a0 * a;
      // Soot first, greying as it thins out; steam while it is being put out.
      const tint = Math.max(o.steam * (1 - 0.2 * u), Math.max(0, u - 0.35) * 0.55);
      const heat = o.heat * Math.max(0, 1 - u * 2.4);
      const im = billow(heat, tint, (cyc * 3 + kk) & 3);
      if (!im) continue;
      // A billow turned its own way, so the lobes don't line up.
      const rot = (j - 0.5) * 1.2 + u * (j2 - 0.5) * 0.8;
      // (undone by hand: cheaper than a save/restore per billow)
      ctx.translate(bx, by); ctx.rotate(rot);
      ctx.drawImage(im, -r, -r, r * 2, r * 2);
      ctx.rotate(-rot); ctx.translate(-bx, -by);
    }
    ctx.globalAlpha = a0;
  }

  // The flame colour ramp at heat T (0..1): [r, g, b, a 0..255].
  function ramp(T) {
    const i = Math.max(0, Math.min(255, (T * 255) | 0)) * 4;
    return [LUT[i], LUT[i + 1], LUT[i + 2], LUT[i + 3]];
  }

  return { flame, blaze, ramp, embers, smokeColumn, flicker, tongues, ready, FLAME_VARIANTS,
           // dev: bake everything now
           bakeAll() { while (_baked < FLAME_VARIANTS) _bakeNext(); } };
})();
