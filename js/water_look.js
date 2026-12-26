/* ═══════════════════════════════════════════════════════════════════
   WATER LOOK
   ─────────────────────────────────────────────────────────────────
   The static look of open water and its banks: depth shading (pale
   shallows running down to deep navy), an organic shoreline in place of
   the tile grid's square one, and the damp soil and wet sand that follow
   that shoreline up onto the land.

   None of it is drawn per frame. Everything that does not move is baked
   once into chunk images, those are laid once into tiles of the finished
   picture at the zoom on screen, and the frame pays one drawImage per
   visible tile. What moves -- streaks, glints, falls -- stays in
   renderWaterEffects, drawn on top.

   How a chunk is made:
     • DEPTH is distance from the nearest land tile, worked out once for
       the whole map.
     • Depth, the water mask and a "natural bank" flag are written one
       pixel per tile and scaled up with smoothing, which turns the tile
       staircase into continuous fields for free. The shoreline is the
       mask's 0.5 contour, so corners round off and diagonal runs stop
       being steps.
     • World-keyed noise pushes the contour in and out by a few pixels, so
       a straight bank wobbles. Keyed on world position, never on the
       chunk, so neighbouring chunks agree along their seam.
     • The bank is shaded off the same field on the land side of the
       contour, so soil and sand hug the waterline wherever it goes.
     • Inside a water tile the bake is opaque (the ground layer skips water
       tiles, so there is nothing underneath to reveal); on a land tile it
       has alpha and lies over the ground.

   HARD EDGES. Where the land beside the water is a paved zone with its
   quay wall, or a dam, the waterline stays exactly
   on the tile boundary, dead straight, with no bank: a wobbling shore
   would put a strip of mud between a quay and its water. The natural-bank
   field carries that, and fades the wobble out towards such a tile.

   FOAM AND ICE. The same pass writes, beside the water, two masks of a
   band just off the waterline and (coarse bakes only) a mask of the water
   itself. Foam is the two masks faded in and out against each other; ice is
   the third laid over in winter. Both follow the baked shoreline for the
   price of a drawImage or two per tile.

   WHO BAKES (2026-12-22). The pixels are made in the shared workers
   (bake_workers.js; bakeCore is sent there as text), 2-5 ms a chunk that
   used to come out of the frame: up to 16 ms of every frame of a pan over
   new water. The page only looks up the depths (job(), tileJob()) and
   hands them over. Two ways:
     A tile (below) with nothing on it yet is made whole in one worker
   (tileCore): its ~45 chunks baked and laid out there, one picture back.
     A tile that lacks a few chunks (a building went up beside the water,
   say) gets those as a list ('water') and lays them itself (update()).
   Each 16-tile chunk is baked coarse first; when the zoom wants more, each
   quarter is baked again at 20 or 40 px a tile, the coarse quarter standing
   in meanwhile. What the camera is heading for is asked for ahead of it.
   Until even the coarse one exists the flat fill from renderWaterBaseFill
   shows through. A camera cut bakes what is on screen in the frame, as does
   a browser without workers.

   TILES (2026-12-22). A screen of lake zoomed out is ~250 chunk images;
   drawing each four times a frame (water, foam twice, the mask the ripples
   are cut with) was ~860 canvas calls a frame. Now they are laid once into
   512 px tiles of the picture on screen, on a grid that starts at the
   world's corner, and only a tile where a chunk has changed is touched
   again. While a zoom moves, the tiles of the zoom it left are stretched
   (as the ground is), with coarse chunks where they do not reach. Over
   TILE_BYTES the ones farthest from the view go first (trimTiles).
     Tiles are kept cut down (2026-12-23, `CROP`): each panel only as far
   as it has pixels in it (crop(), from cropCore; panel() draws a panel
   where the whole one would have gone, so the picture is the same). A
   worker's tile comes back cut; one finished on the page is cut by a
   worker afterwards ('waterCut', dispatchCuts). Most tiles round a lake are
   land: in Pierce City 245 tiles took 865 MB whole, 100 of them with
   nothing in at all. Whole, the tiles one fast pan over the city needs
   didn't fit in TILE_BYTES, so every pass made ~120 of them again (the
   third too); cut, they take ~200 MB and are kept: second and third pass
   44.8 -> 50.2 and 51.4 -> 54.7 fps (perf/pan, PERFORMANCE_HANDOFF.md).
   ═══════════════════════════════════════════════════════════════════ */
const WaterLook = (() => {

  const CH     = 16;            // tiles per chunk side, coarse bakes
  const FCH    = 8;             // tiles per chunk side, fine bakes: a quarter of a coarse chunk
  const LODS   = [40, 20, 10];  // baked pixels per tile; picked by zoom
  const _mem   = (typeof navigator !== 'undefined' && navigator.deviceMemory) || 8;
  const KEEP_BYTES = 64 * 1048576;   // baked chunks on the page: only wanted until they are laid
  const WORKER_KEEP = (_mem >= 8 ? 64 : 24) * 1048576;   // and in each worker, for the tiles next to these
  const TS     = 512;           // a tile of the finished picture, device px a side
  const TILE_BYTES = (_mem >= 8 ? 320 : _mem >= 4 ? 80 : 48) * 1048576;   // tiles, on the graphics card
  const LAY_AHEAD = _mem >= 8;  // tiles round the view and ahead of a pan are laid before they are seen

  const DEPTH_CAP   = 7;        // tiles; deeper than this is all one navy

  // ── The bake itself ──────────────────────────────────────────────
  // Runs in the workers as well as on the page: it is sent there as text, so
  // it uses nothing from outside it but TILE. bake() makes the pixels of one
  // chunk: P baked pixels per tile, CS tiles a side, its first tile (c0, r0),
  // and for each tile of it and MARGIN round it the depth (0 = land) and
  // whether a hard edge stands there.
  function bakeCore(TILE) {
  const MARGIN = 2;             // tiles of surround sampled, so smoothing sees past the seam
  const PAD    = 1;             // baked pixels past each side, for smoothing to sample at the edge
  const COARSE = 10;            // baked pixels per tile for the first, coarse bake
  const DEPTH_SCALE = 18;       // 8-bit steps per tile of depth in the field image
  const MID = 4;                // pixels per tile the fields are blurred at
  const mk = typeof document !== 'undefined'
    ? () => document.createElement('canvas') : () => new OffscreenCanvas(1, 1);
  let small = null, smallCtx = null, mid = null, midCtx = null, big = null, bigCtx = null;

  // Depth (tiles from the true shoreline) -> colour. The flat water fill
  // used to be mixed 16% toward DayNight.skyColorRGB(), which is a dark grey
  // all day (8-23 a channel): that darkening is folded in here rather than
  // laid over as a per-tile overlay, which would put the tile grid back
  // wherever the baked water reaches over a land tile.
  const RAMP = [
    [0.0,  47, 102, 100],
    [0.5,  27,  77,  87],
    [1.5,  15,  52,  73],
    [3.5,  10,  34,  56],
    [6.0,   8,  26,  46],
  ];
  const EDGE  = [150, 190, 182]; // the pale wet line right where water meets the bank
  // The bank, from the waterline outwards. The tones of the square band the
  // ground layer used to paint (_bankGrad in render_core.js), the soil
  // lifted off near-black: as a continuous line round every shore it read
  // as an outline.
  const SOIL  = [32, 30, 21];    // damp soil at the waterline
  const SAND  = [58, 52, 35];    // wet sand
  const SAND2 = [84, 74, 46];    // drying out, and fading into the grass
  const FOAM_RGB = [226, 240, 244];
  const ICE_RGB  = [208, 230, 244]; // as the flat ice renderWaterBaseFill used to lay
  const FOAM_A = 1, FOAM_B = 2, ICE = 3;   // panels of a baked chunk image, after the water

  // ── Noise ────────────────────────────────────────────────────────
  // Value noise on world coordinates, so it is identical whichever chunk
  // asks. The lattice is a 256-square table of hashed values, wrapped: at the
  // finest scale that repeats every 5000-odd pixels, which nobody will spot
  // in a wobble, and a table read is several times cheaper than hashing.
  const NT = 256, ntab = new Float32Array(NT * NT);
  for (let iy = 0; iy < NT; iy++) for (let ix = 0; ix < NT; ix++) {
    let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    ntab[iy * NT + ix] = ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  function noise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    let fx = x - ix, fy = y - iy;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const x0 = ix & 255, x1 = (ix + 1) & 255, y0 = (iy & 255) * NT, y1 = ((iy + 1) & 255) * NT;
    const a = ntab[y0 + x0], b = ntab[y0 + x1], c = ntab[y1 + x0], d = ntab[y1 + x1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  // How far the shoreline is pushed, in mask units (about tiles), and the
  // faint broad mottling that keeps a big lake from being one airbrushed
  // gradient.
  const wobble = (wx, wy) => (noise(wx / 64, wy / 64) - 0.5) * 0.36 + (noise(wx / 21, wy / 21) - 0.5) * 0.16;
  const mottle = (wx, wy) => 1 + (noise(wx / 150, wy / 150) - 0.5) * 0.10 + (noise(wx / 37 + 9, wy / 37) - 0.5) * 0.05;

  function ramp(d, out) {
    let i = 1;
    while (i < RAMP.length - 1 && d > RAMP[i][0]) i++;
    const a = RAMP[i - 1], b = RAMP[i];
    let f = (d - a[0]) / (b[0] - a[0]);
    f = f < 0 ? 0 : f > 1 ? 1 : f;
    out[0] = a[1] + (b[1] - a[1]) * f;
    out[1] = a[2] + (b[2] - a[2]) * f;
    out[2] = a[3] + (b[3] - a[3]) * f;
  }
  // The ramp as a table, LUT_RES steps per tile of depth: the bake reads it
  // for every water pixel and a search per pixel was a real share of the time.
  const LUT_RES = 32, LUT_N = 8 * LUT_RES;
  let lut = null;
  function buildLut() {
    lut = new Float32Array(LUT_N * 3);
    const c = [0, 0, 0];
    for (let i = 0; i < LUT_N; i++) { ramp(i / LUT_RES, c); lut[i * 3] = c[0]; lut[i * 3 + 1] = c[1]; lut[i * 3 + 2] = c[2]; }
  }

  function bake(P, CS, c0, r0, d, hard) {
    const n = CS + MARGIN * 2;

    // 1. The fields, one pixel per tile.
    //    R = signed depth: half a tile under on the water side, half over on
    //        land, so the scaled-up field crosses zero on the tile boundary.
    //    G = water mask.   B = natural bank (0 where the land is built on).
    // All three helpers live on the CPU (willReadFrequently): the result is
    // read back, and a GPU canvas in the chain would mean a readback each.
    if (!small) {
      small = mk(); smallCtx = small.getContext('2d', { willReadFrequently: true });
      mid = mk(); midCtx = mid.getContext('2d', { willReadFrequently: true });
      big = mk(); bigCtx = big.getContext('2d', { willReadFrequently: true });
    }
    if (small.width !== n) { small.width = small.height = n; mid.width = mid.height = n * MID; }
    const field = smallCtx.createImageData(n, n);
    for (let i = 0; i < n * n; i++) {
      const v = d[i], o = i * 4;
      field.data[o]     = 128 + (v ? v - 0.5 : -0.5) * DEPTH_SCALE;
      field.data[o + 1] = v ? 255 : 0;
      field.data[o + 2] = hard[i] ? 0 : 255;
      field.data[o + 3] = 255;
    }
    smallCtx.putImageData(field, 0, 0);

    // 2. Scaled up with smoothing: the staircase becomes continuous fields.
    //    Blurred at a few pixels a tile, where blurring is cheap, then
    //    scaled the rest of the way; a blur run at full size was most of the
    //    cost of a fine bake.
    midCtx.imageSmoothingEnabled = true;
    midCtx.filter = `blur(${(MID * 0.42).toFixed(1)}px)`;
    midCtx.drawImage(small, 0, 0, n * MID, n * MID);
    midCtx.filter = 'none';
    const N = n * P;
    if (big.width !== N) big.width = big.height = N;
    bigCtx.imageSmoothingEnabled = true;
    bigCtx.imageSmoothingQuality = 'low';
    bigCtx.drawImage(mid, 0, 0, N, N);

    // 3. Shade it. PAD extra pixels all round, for smoothing to sample past
    //    the edge. The image is panels side by side, each S square: the
    //    water and bank, then two foam masks (FOAM_A, FOAM_B), then on a
    //    coarse bake the ice mask (ICE), all from the same shoreline.
    const S = CS * P + PAD * 2, K = P === COARSE ? 4 : 3;
    const src = bigCtx.getImageData(MARGIN * P - PAD, MARGIN * P - PAD, S, S).data;
    const data = new Uint8ClampedArray(K * S * S * 4);
    const out32 = new Uint32Array(data.buffer);   // one write a pixel: 0xAABBGGRR
    let foam = false;
    const iceOn = K > ICE, iceRGB = (ICE_RGB[2] << 16) | (ICE_RGB[1] << 8) | ICE_RGB[0];
    const foamRGB = (FOAM_RGB[2] << 16) | (FOAM_RGB[1] << 8) | FOAM_RGB[0];
    const k = TILE / P;
    const wx0 = c0 * TILE, wy0 = r0 * TILE;
    if (!lut) buildLut();

    // Noise is evaluated on a grid every 8 world pixels and interpolated:
    // its finest feature is over twice that, and at full resolution this is
    // a sixty-fourth of the noise a per-pixel evaluation costs. The coarse
    // bake, four times the area and soft anyway, takes every 16.
    const step = Math.max(1, Math.round((P === COARSE ? 16 : 8) / k)), gw = Math.ceil(S / step) + 2;
    const wobG = new Float32Array(gw * gw), motG = new Float32Array(gw * gw);
    for (let j = 0; j < gw; j++) {
      for (let i = 0; i < gw; i++) {
        const wx = wx0 + (i * step - PAD + 0.5) * k, wy = wy0 + (j * step - PAD + 0.5) * k;
        wobG[j * gw + i] = wobble(wx, wy);
        motG[j * gw + i] = mottle(wx, wy);
      }
    }
    // Per column: which local tile (offset by MARGIN into `hard`) and which
    // noise cell each baked pixel falls in.
    const tileOf = new Int32Array(S), gx = new Int32Array(S), fxs = new Float32Array(S);
    for (let x = 0; x < S; x++) {
      tileOf[x] = Math.floor((x - PAD + 0.5) / P) + MARGIN;
      gx[x] = Math.floor(x / step); fxs[x] = x / step - gx[x];
    }
    const wetT = new Uint8Array(n * n);
    for (let i = 0; i < n * n; i++) wetT[i] = field.data[i * 4 + 1] === 255 ? 1 : 0;
    const wobR = new Float32Array(gw), motR = new Float32Array(gw);
    // Field bytes past which the shoreline (and so the wobble) cannot reach.
    const DEEP = 128 + Math.ceil(1.2 * DEPTH_SCALE);

    for (let y = 0; y < S; y++) {
      const rowT = tileOf[y] * n, gj = Math.floor(y / step), fy = y / step - gj;
      const g0 = gj * gw, g1 = g0 + gw;
      for (let i = 0; i < gw; i++) {
        wobR[i] = wobG[g0 + i] + (wobG[g1 + i] - wobG[g0 + i]) * fy;
        motR[i] = motG[g0 + i] + (motG[g1 + i] - motG[g0 + i]) * fy;
      }
      for (let x = 0; x < S; x++) {
        const o = (y * S + x) * 4, q = y * K * S + x;   // src byte, out pixel
        const ti = rowT + tileOf[x];
        const inTile = wetT[ti] === 1;
        const mb = src[o + 1];
        if (!inTile && (mb < 3 || hard[ti])) continue;     // dry land well back, or built on
        const gi = gx[x], fx = fxs[x];
        const mot = motR[gi] + (motR[gi + 1] - motR[gi]) * fx;
        const sb = src[o];

        // Open water: nothing here but depth.
        if (inTile && sb >= DEEP) {
          let li = ((sb - 128) / DEPTH_SCALE * LUT_RES) | 0;
          if (li >= LUT_N) li = LUT_N - 1;
          li *= 3;
          out32[q] = 0xff000000 | ((lut[li + 2] * mot) << 16) | ((lut[li + 1] * mot) << 8) | (lut[li] * mot);
          if (iceOn) out32[q + ICE * S] = 0xff000000 | iceRGB;
          continue;
        }

        // 1 on a natural bank, falling to 0 against anything built.
        let nat = (src[o + 2] / 255 - 0.55) / 0.35;
        nat = nat < 0 ? 0 : nat > 1 ? 1 : nat;
        const sd = (sb - 128) / DEPTH_SCALE;
        const wobRaw = wobR[gi] + (wobR[gi + 1] - wobR[gi]) * fx, wob = wobRaw * nat;
        const exact = inTile ? 1 : 0;
        const mm = exact + (mb / 255 + wob - exact) * nat;

        // Water coverage: 1 in water, 0 on the bank, antialiased over about a pixel.
        let a = (mm - 0.5) * P * 0.7 + 0.5;
        a = a < 0 ? 0 : a > 1 ? 1 : a;

        // The bank under and beside it, by how far up from the waterline.
        let u = (0.5 - mm) / 0.4;
        u = u < 0 ? 0 : u > 1 ? 1 : u;
        let br, bg, bb, ba;
        if (u < 0.3) {
          const f = u / 0.3;
          br = SOIL[0] + (SAND[0] - SOIL[0]) * f; bg = SOIL[1] + (SAND[1] - SOIL[1]) * f; bb = SOIL[2] + (SAND[2] - SOIL[2]) * f;
          ba = 1;
        } else {
          let f = (u - 0.3) / 0.7; f = f * f;
          br = SAND[0] + (SAND2[0] - SAND[0]) * f; bg = SAND[1] + (SAND2[1] - SAND[1]) * f; bb = SAND[2] + (SAND2[2] - SAND[2]) * f;
          ba = u < 0.5 ? 1 : 1 - (u - 0.5) / 0.5;
        }
        if (inTile) ba = 1; else ba *= nat;
        if (a <= 0 && ba <= 0) continue;

        let rr = 0, gg = 0, bl = 0;
        if (a > 0) {
          const d = sd + wob > 0 ? sd + wob : 0;
          let li = (d * LUT_RES) | 0;
          if (li >= LUT_N) li = LUT_N - 1;
          li *= 3;
          rr = lut[li] * mot; gg = lut[li + 1] * mot; bl = lut[li + 2] * mot;
          if (d < 0.1) {
            const e = (1 - d / 0.1) * 0.3 * (0.4 + 0.6 * nat);
            rr += (EDGE[0] - rr) * e; gg += (EDGE[1] - gg) * e; bl += (EDGE[2] - bl) * e;
          }
          // Foam: a band just off the waterline, split between the two
          // masks by the wobble noise so they pulse in patches, not as one.
          const w = mm - 0.5;
          let f = w < 0.03 ? w / 0.03 : 1 - (w - 0.03) / 0.14;
          if (f > 0) {
            f *= a * (0.5 + 0.5 * nat);
            let sp = 0.5 + wobRaw * 3;
            sp = sp < 0 ? 0 : sp > 1 ? 1 : sp;
            foam = true;
            out32[q + FOAM_A * S] = ((f * sp * 255) << 24) | foamRGB;
            out32[q + FOAM_B * S] = ((f * (1 - sp) * 255) << 24) | foamRGB;
          }
          if (iceOn) out32[q + ICE * S] = ((a * 255) << 24) | iceRGB;
        }
        // Water over bank.
        const al = a + (1 - a) * ba;
        const wb = (1 - a) * ba / al;
        out32[q] = ((al * 255) << 24) | ((bl * (1 - wb) + bb * wb) << 16) | ((gg * (1 - wb) + bg * wb) << 8) | (rr * (1 - wb) + br * wb);
      }
    }
    return { S, K, data, foam };
  }
  return { MARGIN, PAD, COARSE, FOAM_A, FOAM_B, ICE, ramp, bake };
  }
  const CORE = bakeCore(TILE);
  const { MARGIN, PAD, COARSE, FOAM_A, FOAM_B, ICE, ramp } = CORE;

  let depth = null;              // Float32Array, 0 = land, 1 = shore tile, rising into open water
  let frame = 0, zoneVer = null;
  // The camera's speed (world px a second, smoothed), so chunks can be baked
  // ahead of a pan: baked only once on screen, a fast pan outran them
  // and a lake showed as its flat tile staircase, a screen-sized block at a
  // time, until they caught up (Pierce, 2026-12-21).
  let panX = null, panY = 0, panT = 0, velX = 0, velY = 0, movedAt = 0;
  const AHEAD_S = 0.6;

  // ── Depth field ──────────────────────────────────────────────────
  // A two-pass chamfer transform (1 across, √2 diagonally) rather than a
  // flood fill: a flood counts in city blocks, and its depth contours come
  // out as diamonds that show straight through the shading as diagonal
  // bands. The map edge is not a shore -- water runs off it -- so only land
  // tiles are sources.
  // Same result as relaxing neighbour by neighbour through wet()/a helper,
  // but reading the water mask straight and inlining the passes: on a Normal
  // map (2.2 million cells) the old form took ~1.5 s on the first frame
  // after a load (2026-12-19, measured for the title screen showcase).
  function buildDepth() {
    buildBridged();
    const N = COLS * ROWS, d = new Float32Array(N), D2 = Math.SQRT2;
    const M = WaterSystem.mask ? WaterSystem.mask() : null;
    if (M) {
      for (let i = 0; i < N; i++) d[i] = M[i] === 1 ? DEPTH_CAP : 0;
      for (const i of bridged) d[i] = DEPTH_CAP;
    } else {
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++)
          d[r * COLS + c] = wet(c, r) ? DEPTH_CAP : 0;
    }
    const L = COLS - 1, B = ROWS - 1;
    for (let r = 0; r < ROWS; r++) {
      const row = r * COLS;
      for (let c = 0; c < COLS; c++) {
        const i = row + c; let x = d[i]; if (!x) continue;
        let v;
        if (c > 0) { v = d[i - 1] + 1; if (v < x) { d[i] = v; x = d[i]; } }
        if (r > 0) {
          v = d[i - COLS] + 1; if (v < x) { d[i] = v; x = d[i]; }
          if (c > 0) { v = d[i - COLS - 1] + D2; if (v < x) { d[i] = v; x = d[i]; } }
          if (c < L) { v = d[i - COLS + 1] + D2; if (v < x) { d[i] = v; x = d[i]; } }
        }
      }
    }
    for (let r = B; r >= 0; r--) {
      const row = r * COLS;
      for (let c = L; c >= 0; c--) {
        const i = row + c; let x = d[i]; if (!x) continue;
        let v;
        if (c < L) { v = d[i + 1] + 1; if (v < x) { d[i] = v; x = d[i]; } }
        if (r < B) {
          v = d[i + COLS] + 1; if (v < x) { d[i] = v; x = d[i]; }
          if (c < L) { v = d[i + COLS + 1] + D2; if (v < x) { d[i] = v; x = d[i]; } }
          if (c > 0) { v = d[i + COLS - 1] + D2; if (v < x) { d[i] = v; x = d[i]; } }
        }
      }
    }
    // Soften what is left of the lattice out in open water. The first tile
    // in from the bank is left exact: that is where the shoreline is read.
    depth = new Float32Array(d);
    for (let r = 1; r < ROWS - 1; r++) for (let c = 1; c < COLS - 1; c++) {
      const i = r * COLS + c;
      if (d[i] < 1.9) continue;
      let s = 0;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) s += Math.max(1, d[i + dr * COLS + dc]);
      depth[i] = s / 9;
    }
  }

  // Water a hydro turbine or a shaft stands over. A turbine takes its tiles
  // out of WaterSystem altogether and a shaft claims them in the grid, but
  // the water is still there under the structure: read as land, the bake
  // drew a bank round each one and the structure repainted the gap as flat
  // squares.
  let bridged = new Set();
  function buildBridged() {
    bridged = new Set();
    for (const ty of [T.HYDROTURBINE, T.SHAFT])
      for (const e of EntityRegistry.getByType(ty))
        for (const w of e._waterTiles || []) bridged.add(w.r * COLS + w.c);
  }
  function wet(c, r) {
    if (WaterSystem.isWater(c, r)) return true;
    return c >= 0 && r >= 0 && c < COLS && r < ROWS && bridged.has(r * COLS + c);
  }

  // Off-map reads as whatever the nearest edge tile is, so a river leaving
  // the map does not grow a bank along the border.
  function depthAt(c, r) {
    c = c < 0 ? 0 : c >= COLS ? COLS - 1 : c;
    r = r < 0 ? 0 : r >= ROWS ? ROWS - 1 : r;
    return depth[r * COLS + c];
  }

  // ── Hard edges ───────────────────────────────────────────────────
  // Paved ground: a zone's rect plus the one-tile apron its cobbles cover
  // (the same PAD=1 drawZoneQuays uses). Not industrial: a gravel yard
  // has no quay wall (QUAY_ZONE_KEYS in render_core.js), and treating it as
  // hard squared off any natural lake one of its corners touched.
  const ZONE_KEYS = ['residential', 'commercial', 'government'];
  function zoneRectsNear(c0, r0, c1, r1) {
    const hit = [];
    if (typeof ZoneSystem === 'undefined') return hit;
    for (const key of ZONE_KEYS) {
      for (const z of (ZoneSystem.getZoneRects(key) || [])) {
        if (z.maxC + 1 >= c0 && z.minC - 1 <= c1 && z.maxR + 1 >= r0 && z.minR - 1 <= r1) hit.push(z);
      }
    }
    return hit;
  }
  // A hard edge stands on this land tile. Only a dam: everything else
  // stands on the bank and is drawn over it, and treating it as hard cut a
  // square bite out of the shore wherever a wire run, a pole or a pipe stub
  // reached the water. (Paved zones are the other hard edge, see above.)
  const hardEntity = e => !!e && e.type === T.DAM;
  function built(c, r) { return hardEntity(GridManager.getEntity(c, r)); }

  // ── What is where ────────────────────────────────────────────────
  // A chunk's square of the map holds: no water in it or lapping at it, a
  // shore, or open water with no shore anywhere near (nothing but smooth
  // gradient, so the coarse bake is all it will ever need).
  const DRY = 0, SHORE = 1, OPEN = 2;
  const cellId = (cx, cy) => cy * 4096 + cx;
  const kinds = [new Map(), new Map()];      // coarse, fine
  function kindOf(fine, cx, cy) {
    const id = cellId(cx, cy), had = kinds[fine].get(id);
    if (had !== undefined) return had;
    const CS = fine ? FCH : CH, n = CS + MARGIN * 2, c0 = cx * CS - MARGIN, r0 = cy * CS - MARGIN;
    let wetN = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (wet(c0 + i, r0 + j)) wetN++;
    const k = !wetN ? DRY : wetN === n * n ? OPEN : SHORE;
    kinds[fine].set(id, k);
    return k;
  }
  // How often what is baked for a coarse chunk's square has been made wrong
  // (its tiles, its banks). A bake or a tile that carries another number than
  // the square's is out of date; it stays on screen until its new one is in.
  const vers = new Map();
  let epoch = 0, waterVer = 0;
  const verOf = (cx, cy) => epoch + (vers.get(cellId(cx, cy)) || 0);
  function bump(cx, cy) { const id = cellId(cx, cy); vers.set(id, (vers.get(id) || 0) + 1); waterVer++; }
  const zoned = new Set();       // coarse chunks baked with paving in reach
  function markStale(c0, r0, c1, r1) {
    for (let cy = Math.max(0, Math.floor(r0 / CH)); cy <= Math.floor(r1 / CH); cy++)
      for (let cx = Math.max(0, Math.floor(c0 / CH)); cx <= Math.floor(c1 / CH); cx++) {
        bump(cx, cy);
        kinds[0].delete(cellId(cx, cy));
        for (let q = 0; q < 4; q++) kinds[1].delete(cellId(cx * 2 + (q & 1), cy * 2 + (q >> 1)));
      }
  }

  // ── Baked chunks ─────────────────────────────────────────────────
  // Several come over in one picture (`pic`, dispatch()), `oy` px down it.
  const chunks = new Map();      // key -> { img, oy, pic, S, foam, ver, used, bytes, P, cx, cy }
  const keyOf = (P, cx, cy) => (P * 4096 + cy) * 4096 + cx;
  let bytes = 0;
  const sizeOf = P => P === COARSE ? CH : FCH;
  const free = (ch) => { if (--ch.pic.n <= 0 && ch.img.close) ch.img.close(); };
  function store(P, cx, cy, ver, r, pic, oy) {
    const key = keyOf(P, cx, cy), old = chunks.get(key);
    if (old) { bytes -= old.bytes; free(old); chunks.delete(key); }
    const b = r.K * r.S * r.S * 4;
    pic.n++;
    chunks.set(key, { img: pic.img, oy, pic, S: r.S, foam: r.foam, ver, used: frame, bytes: b, P, cx, cy });
    bytes += b;
  }
  // Drop the longest unused once over the allowance (never one in view).
  function trim() {
    if (bytes <= KEEP_BYTES) return;
    const l = [];
    for (const [key, ch] of chunks) if (ch.used < frame - 30) l.push([ch.used, key, ch]);
    l.sort((a, b) => a[0] - b[0]);
    for (const [, key, ch] of l) {
      if (bytes <= KEEP_BYTES * 0.85) return;
      chunks.delete(key); bytes -= ch.bytes; free(ch);
    }
  }
  // What the bake needs to know of the map.
  function job(P, cx, cy) {
    const CS = sizeOf(P), n = CS + MARGIN * 2, c0 = cx * CS, r0 = cy * CS;
    const d = new Float32Array(n * n), hard = new Uint8Array(n * n);
    const zones = zoneRectsNear(c0 - MARGIN, r0 - MARGIN, c0 + CS + MARGIN, r0 + CS + MARGIN);
    if (zones.length) zoned.add(P === COARSE ? cellId(cx, cy) : cellId(cx >> 1, cy >> 1));
    for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++, o++) {
      const c = c0 - MARGIN + i, r = r0 - MARGIN + j, v = depthAt(c, r);
      d[o] = v;
      if (!v && (built(c, r) || zones.some(z => c >= z.minC - 1 && c <= z.maxC + 1 && r >= z.minR - 1 && r <= z.maxR + 1))) hard[o] = 1;
    }
    return { P, CS, c0, r0, d, hard };
  }
  const cellVer = (P, cx, cy) => P === COARSE ? verOf(cx, cy) : verOf(cx >> 1, cy >> 1);
  function bakeHere(P, cx, cy) {
    const j = job(P, cx, cy), r = CORE.bake(j.P, j.CS, j.c0, j.r0, j.d, j.hard);
    const cv = document.createElement('canvas'); cv.width = r.K * r.S; cv.height = r.S;
    cv.getContext('2d').putImageData(new ImageData(r.data, r.K * r.S, r.S), 0, 0);
    store(P, cx, cy, cellVer(P, cx, cy), r, { img: cv, n: 0 }, 0);
  }

  // ── The workers (js/bake_workers.js) ─────────────────────────────
  // A few chunks to a picture, one under the other: for the graphics thread a
  // picture handed over is ~0.6 ms of work whatever is on it, and a fast pan
  // along a lake brought 370 a second, a chunk each: a quarter of its time.
  BakeWorkers.add('water', `(() => { const W = (${bakeCore})(${TILE}); return async (l) => {
    const rs = l.map(j => W.bake(j.P, j.CS, j.c0, j.r0, j.d, j.hard)), { S, K } = rs[0], n = S * S * K * 4;
    let data = rs[0].data;
    if (rs.length > 1) { data = new Uint8ClampedArray(n * rs.length); rs.forEach((r, i) => data.set(r.data, i * n)); }
    const bm = onCard(await createImageBitmap(new ImageData(data, K * S, S * rs.length)));
    return [{ S, K, foam: rs.map(r => r.foam), bm }, [bm]]; }; })()`);
  const GROUP = 4;
  const inflight = new Set();    // keys asked for and not in yet
  let world = 0, lastIv = 16, lastDraw = 0;
  // What this frame would like baked: [when, P, cx, cy], the smallest `when`
  // first. Asked again every frame until it is in, so nothing the camera has
  // turned away from is waited for.
  const wants = [];
  function want(when, P, cx, cy) { wants.push([when, P, cx, cy]); }
  function dispatch() {
    // In hand per worker: what it can bake until the page looks again.
    const most = Math.max(5, Math.min(24, Math.ceil(lastIv / 2.5))) * BakeWorkers.count();
    if (wants.length && inflight.size < most) {
      wants.sort((a, b) => a[0] - b[0]);
      const w = world, open = new Map();   // by P: the picture being filled (all on it are one size)
      const send = (g) => {
        const ok = BakeWorkers.ask('water', g.map(p => p.j), g.flatMap(p => [p.j.d.buffer, p.j.hard.buffer]), (r) => {
          for (const p of g) inflight.delete(p.key);
          if (!r) return;
          if (w !== world) { r.bm.close(); return; }
          const pic = { img: r.bm, n: 0 };
          g.forEach((p, i) => store(p.P, p.cx, p.cy, p.ver, { S: r.S, K: r.K, foam: r.foam[i] }, pic, i * r.S));
        });
        if (!ok) for (const p of g) inflight.delete(p.key);
        return ok;
      };
      for (const [, P, cx, cy] of wants) {
        if (inflight.size >= most) break;
        const key = keyOf(P, cx, cy);
        if (inflight.has(key)) continue;   // on its way (asked for again if it comes back out of date)
        inflight.add(key);
        let g = open.get(P);
        if (!g) open.set(P, g = []);
        g.push({ key, P, cx, cy, ver: cellVer(P, cx, cy), j: job(P, cx, cy) });
        if (g.length === GROUP) { open.delete(P); if (!send(g)) break; }
      }
      for (const g of open.values()) send(g);
    }
    wants.length = 0;
  }

  // ── Tiles of the finished picture ────────────────────────────────
  // One canvas each, panels one under the other: the water and banks, the
  // water mask at half size (for the ripples and the ice), and where there
  // is a shore the two foam masks. Each panel goes on a pixel past its edges,
  // for smoothing to sample when the tile is drawn stretched.
  const TW = TS + 2, MW = TS / 2 + 2, MASK_Y = TW, FOAM_Y = TW + MW;
  const PANEL_Y = { w: 0, m: MASK_Y, a: FOAM_Y, b: FOAM_Y + TW };   // where each panel starts, pad included
  // Tiles cut down (header), only where the store can keep the city's lakes
  // once cut: TILE_BYTES 320 MB (244 tiles over the fast pan's route took
  // 198 MB cut, 865 MB whole). With 80 MB they still don't fit, tiles are
  // dropped and made again either way, and cutting them was work for
  // nothing: 2-4 fps slower in later passes (two runs each), so there they
  // stay whole, as before. (perf/: WaterLook._dev.crop(true / false).)
  let CROP = TILE_BYTES >= 256 * 1048576;
  // A tile's panel ('w' the water, 'm' the mask, 'a' and 'b' the foam) into
  // the device rect (x0, y0)-(x1, y1) that its TS px (the mask's TS / 2)
  // stand for. Out of a cut-down picture (t.lay) the box goes where it
  // would have been in the whole panel, at the same scale: drawn 1:1 the
  // same pixels.
  function panel(c, t, p, x0, y0, x1, y1) {
    const n = p === 'm' ? TS / 2 : TS, L = t.lay;
    if (!L) { c.drawImage(t.cv, 1, PANEL_Y[p] + 1, n, n, x0, y0, x1 - x0, y1 - y0); return; }
    const b = L[p];
    if (!b) return;
    const u0 = Math.max(0, b[2] - 1), v0 = Math.max(0, b[3] - 1), u1 = Math.min(n, b[2] - 1 + b[4]), v1 = Math.min(n, b[3] - 1 + b[5]);
    if (u1 <= u0 || v1 <= v0) return;
    const kx = (x1 - x0) / n, ky = (y1 - y0) / n;
    c.drawImage(t.cv, b[0] + u0 + 1 - b[2], b[1] + v0 + 1 - b[3], u1 - u0, v1 - v0, x0 + u0 * kx, y0 + v0 * ky, (u1 - u0) * kx, (v1 - v0) * ky);
  }
  // A cut-down picture laid out whole again in g (a clear canvas), to be drawn on.
  function unpack(g, im, lay) {
    for (const p in PANEL_Y) { const b = lay[p]; if (b) g.drawImage(im, b[0], b[1], b[4], b[5], b[2], PANEL_Y[p] + b[3], b[4], b[5]); }
  }

  // A tile with nothing on it yet is made whole in a worker: baked, laid out
  // there as update() does here, and one picture handed over, not ~45 chunks
  // to be uploaded, looked up and laid on the page. `full` false: out of the
  // coarse bakes alone, for one already on screen. Sent there as text.
  // The cut-down picture of a tile (below), in the workers. Never throws:
  // a worker job that fails turns every worker off for the session.
  function cropCore(TS) {
    const TW = TS + 2, MW = TS / 2 + 2, MASK_Y = TW, FOAM_Y = TW + MW, CROP_M = 2;
    // Each panel cut to the box of its pixels with anything in them, and
    // CROP_M empty ones round it (or the pad, where the box reaches the
    // edge). The boxes, one under the other with a clear row between, are
    // the picture: smoothing a stretched tile reads the same pixels round a
    // box as it did in the whole tile. lay[p]: [x, y of the box in it, x, y,
    // w, h of the box in the panel, pad included]; null: nothing in that
    // panel. A tile with nothing in it at all is 1 x 1. null if it failed.
    return function crop(cv, g, shore) {
      try {
        const u = new Uint32Array(g.getImageData(0, 0, cv.width, cv.height).data.buffer), W0 = cv.width;
        const parts = [['w', 0, TW], ['m', MASK_Y, MW]];
        if (shore) parts.push(['a', FOAM_Y, TW], ['b', FOAM_Y + TW, TW]);
        const lay = { w: null, m: null, a: null, b: null }, got = [];
        let W = 1, Y = 0;
        for (const [p, y0, n] of parts) {
          let a = n, b = -1, A = -1, B = -1;
          for (let y = 0; y < n; y++) {
            const o = (y0 + y) * W0;
            let x = 0;
            while (x < n && !(u[o + x] >>> 24)) x++;       // (alpha, the top byte here)
            if (x === n) continue;
            let X = n - 1;
            while (!(u[o + X] >>> 24)) X--;
            if (x < a) a = x; if (X > A) A = X; if (b < 0) b = y; B = y;
          }
          if (A < 0) continue;
          a = Math.max(0, a - CROP_M); b = Math.max(0, b - CROP_M); A = Math.min(n - 1, A + CROP_M); B = Math.min(n - 1, B + CROP_M);
          const w = A - a + 1, h = B - b + 1;
          if (got.length) Y++;
          lay[p] = [0, Y, a, b, w, h]; got.push([y0, a, b, w, h, Y]);
          Y += h; if (w > W) W = w;
        }
        const out = new OffscreenCanvas(W, Math.max(1, Y)), og = out.getContext('2d', { willReadFrequently: true });
        for (const [y0, a, b, w, h, y] of got) og.drawImage(cv, a, y0 + b, w, h, 0, y, w, h);
        return { bm: out.transferToImageBitmap(), lay };
      } catch (e) { return null; }
    };
  }
  function tileCore(W, TS, CH, FCH, KEEP, TILE, onCard, crop) {
    const { MARGIN, PAD, COARSE, FOAM_A, FOAM_B, ICE } = W;
    const TW = TS + 2, MW = TS / 2 + 2, MASK_Y = TW, FOAM_Y = TW + MW, CW = CH * COARSE, QW = FCH * COARSE, DRY = 0, SHORE = 1;
    const kept = new Map();      // baked chunks, the longest unused first
    let bytes = 0;
    const turn = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
    function chunk(m, P, cx, cy, ver) {
      const key = P + ',' + cx + ',' + cy, had = kept.get(key);
      if (had) { kept.delete(key); if (had.ver === ver) { kept.set(key, had); return had; } bytes -= had.bytes; }
      const CS = P === COARSE ? CH : FCH, n = CS + MARGIN * 2, NX = m.cw * CH + MARGIN * 2, c0 = cx * CS - m.cx0 * CH, r0 = cy * CS - m.cy0 * CH;
      const d = new Float32Array(n * n), hard = new Uint8Array(n * n);
      for (let j = 0; j < n; j++) { const o = (r0 + j) * NX + c0; d.set(m.d.subarray(o, o + n), j * n); hard.set(m.hard.subarray(o, o + n), j * n); }
      const r = W.bake(P, CS, cx * CS, cy * CS, d, hard), cv = new OffscreenCanvas(r.K * r.S, r.S);
      cv.getContext('2d', { willReadFrequently: true }).putImageData(new ImageData(r.data, r.K * r.S, r.S), 0, 0);
      const ch = { cv, S: r.S, foam: r.foam, ver, bytes: r.data.length };
      kept.set(key, ch); bytes += ch.bytes;
      for (const [k, o] of kept) { if (bytes <= KEEP) break; kept.delete(k); bytes -= o.bytes; }
      return ch;
    }
    return async (m) => {
      const { cz, P, x, y, cx0, cy0, cw, ch, full, k0, k1, ver } = m, U = CH * TILE * cz, V = FCH * TILE * cz, ops = [], mops = [];
      let last = performance.now(), shore = false;
      for (let j = 0, ci = 0; j < ch; j++) for (let i = 0; i < cw; i++, ci++) {
        const cx = cx0 + i, cy = cy0 + j, kind = k0[ci];
        const a0 = Math.round(cx * U) - x, b0 = Math.round(cy * U) - y, a1 = Math.round((cx + 1) * U) - x, b1 = Math.round((cy + 1) * U) - y;
        if (a1 < 0 || b1 < 0 || a0 > TS || b0 > TS || kind === DRY) continue;
        if (kind === SHORE) shore = true;
        // (One already on screen does not wait for the rest of another.)
        if (full && performance.now() - last > 6) { await turn(); last = performance.now(); }
        const co = chunk(m, COARSE, cx, cy, ver[ci]);
        mops.push([co, a0, b0, a1, b1]);
        if (P === COARSE || kind !== SHORE || !full) { ops.push([co, PAD, PAD, CW, a0, b0, a1, b1]); continue; }
        for (let q = 0; q < 4; q++) {
          const qx = q & 1, qy = q >> 1, fx = cx * 2 + qx, fy = cy * 2 + qy;
          const c0 = Math.round(fx * V) - x, d0 = Math.round(fy * V) - y, c1 = Math.round((fx + 1) * V) - x, d1 = Math.round((fy + 1) * V) - y;
          if (c1 < 0 || d1 < 0 || c0 > TS || d0 > TS) continue;
          if (k1[(j * 2 + qy) * cw * 2 + i * 2 + qx] !== SHORE) { ops.push([co, PAD + qx * QW, PAD + qy * QW, QW, c0, d0, c1, d1]); continue; }
          if (performance.now() - last > 6) { await turn(); last = performance.now(); }
          ops.push([chunk(m, P, fx, fy, ver[ci]), PAD, PAD, FCH * P, c0, d0, c1, d1]);
        }
      }
      const cv = new OffscreenCanvas(TW, shore ? FOAM_Y + TW * 2 : FOAM_Y), g = cv.getContext('2d', { willReadFrequently: true });
      g.imageSmoothingEnabled = true;
      for (let p = 0; p < (shore ? 3 : 1); p++) {
        g.save(); g.translate(1, (p ? FOAM_Y + (p - 1) * TW : 0) + 1);
        g.beginPath(); g.rect(-1, -1, TW, TW); g.clip();
        const pan = p === 0 ? 0 : p === 1 ? FOAM_A : FOAM_B;
        for (const [c, sx, sy, sw, a0, b0, a1, b1] of ops) if (!p || c.foam) g.drawImage(c.cv, sx + pan * c.S, sy, sw, sw, a0, b0, a1 - a0, b1 - b0);
        g.restore();
      }
      g.save(); g.translate(1, MASK_Y + 1);
      g.beginPath(); g.rect(-1, -1, MW, MW); g.clip();
      for (const [c, x0, y0, x1, y1] of mops) {
        const a0 = Math.round(x0 / 2), b0 = Math.round(y0 / 2);
        g.drawImage(c.cv, PAD + ICE * c.S, PAD, CW, CW, a0, b0, Math.round(x1 / 2) - a0, Math.round(y1 / 2) - b0);
      }
      g.restore();
      const c = m.crop ? crop(cv, g, shore) : null;
      if (c) { const bm = onCard(c.bm); return [{ bm, shore, lay: c.lay }, [bm]]; }
      const bm = onCard(cv.transferToImageBitmap());
      return [{ bm, shore }, [bm]];
    };
  }
  BakeWorkers.add('waterTile', `(${tileCore})((${bakeCore})(${TILE}), ${TS}, ${CH}, ${FCH}, ${WORKER_KEEP}, ${TILE}, onCard, (${cropCore})(${TS}))`);
  // A tile finished on the page, cut down the same way: m.bm a snapshot of
  // its canvas (read back here, off the page), m.shore whether it has foam.
  BakeWorkers.add('waterCut', `((crop) => async (m) => {
    let c = null;
    try { const cv = new OffscreenCanvas(m.bm.width, m.bm.height), g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(m.bm, 0, 0); c = crop(cv, g, m.shore); } catch (e) {}
    try { m.bm.close(); } catch (e) {}
    if (!c) return [null, []];
    const bm = onCard(c.bm);
    return [{ bm, lay: c.lay }, [bm]];
  })((${cropCore})(${TS}))`);
  const sets = new Map();        // scale|lod -> { key, cz, P, tiles }
  let tBytes = 0, maskSeq = 0;
  function setFor(cz, P) {
    const key = cz + '|' + P; let s = sets.get(key);
    if (!s) sets.set(key, s = { key, cz, P, tiles: new Map() });
    return s;
  }
  function wipeTile(t) { if (t.cv) { if (t.g) CanvasPool.put(t.cv, t.g); else t.cv.close(); tBytes -= t.bytes; t.cv = t.g = t.lay = null; } }
  // Those of other zooms go first, the longest unused before the rest; then of
  // the zoom on screen the ones farthest from the view. (The longest unused
  // there too, and a pan that comes round again would find gone just what it
  // comes to next, all the way.) No more than has come in: canvas_pool.js.
  // Zooms' sets kept: 10 (were 6; 2026-12-26). The wheel's zooms are steps
  // on a ladder now (camera.js), so a zoom left comes back. The bytes stay
  // capped as before (TILE_BYTES).
  let SETS_MAX = 10;
  function trimTiles(keep) {
    if (sets.size > SETS_MAX || tBytes > TILE_BYTES) {
      const l = [], v = view;
      for (const s of sets.values()) for (const [id, t] of s.tiles) {
        if (t.used >= frame - 2 || (!t.cv && keep.includes(s) && s.tiles.size < 4000)) continue;
        l.push([s === v.s ? -Math.hypot((t.x + TS / 2) * v.k + v.e - v.W / 2, (t.y + TS / 2) * v.k + v.f - v.H / 2) : -1e7 + t.used, s, id, t]);
      }
      l.sort((a, b) => a[0] - b[0]);
      for (const [, s, id, t] of l) {
        if (tBytes <= TILE_BYTES * 0.985 && (sets.size <= SETS_MAX || keep.includes(s))) continue;
        wipeTile(t); s.tiles.delete(id);
      }
      for (const [k, s] of sets) if (!s.tiles.size && !keep.includes(s)) sets.delete(k);
    }
  }
  function tileAt(s, tx, ty) {
    const id = ty * 65536 + tx; let t = s.tiles.get(id);
    if (!t) {
      const u = s.cz * CH * TILE, NX = Math.ceil(COLS / CH), NY = Math.ceil(ROWS / CH), x = tx * TS, y = ty * TS;
      const cx0 = Math.max(0, Math.floor((x - 2) / u)), cx1 = Math.min(NX - 1, Math.floor((x + TS + 2) / u));
      const cy0 = Math.max(0, Math.floor((y - 2) / u)), cy1 = Math.min(NY - 1, Math.floor((y + TS + 2) / u));
      const cw = Math.max(0, cx1 - cx0 + 1), ch = Math.max(0, cy1 - cy0 + 1);
      // For each quarter of each coarse chunk: how good what is laid there is
      // (0 nothing, 1 coarse for now, 2 another fine size for now, 3 the one
      // wanted, 4 coarse and that is all it needs) and the version it is of.
      t = { x, y, cx0, cy0, cw, ch, lod: new Uint8Array(cw * ch * 4), ver: new Float64Array(cw * ch * 4).fill(-1), mver: new Float64Array(cw * ch).fill(-1),
            cv: null, g: null, lay: null, drawn: 0, cutQ: false, foam: false, bytes: 0, made: false, done: false, wver: -1, used: frame, asked: 0 };
      s.tiles.set(id, t);
    }
    return t;
  }
  // Whether a coarse chunk's square is painted in every tile it reaches (its
  // bake may have been let go since).
  function laid(s, cx, cy) {
    if (!s) return false;
    const u = s.cz * CH * TILE;
    const tx0 = Math.max(0, Math.floor((cx * u - 2) / TS)), tx1 = Math.floor(((cx + 1) * u + 2) / TS), ty0 = Math.max(0, Math.floor((cy * u - 2) / TS)), ty1 = Math.floor(((cy + 1) * u + 2) / TS);
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      const x0 = Math.round(cx * u) - tx * TS, y0 = Math.round(cy * u) - ty * TS, x1 = Math.round((cx + 1) * u) - tx * TS, y1 = Math.round((cy + 1) * u) - ty * TS;
      if (x1 < 0 || y1 < 0 || x0 > TS || y0 > TS) continue;   // (as update() has it)
      const t = s.tiles.get(ty * 65536 + tx);
      if (!t || !t.cv || !(t.mver[(cy - t.cy0) * t.cw + cx - t.cx0] >= 0)) return false;
    }
    return true;
  }
  // How many chunks a tile lacks that the page has no bake of.
  function lacks(s, t) {
    const { cz, P } = s, U = CH * TILE * cz, V = FCH * TILE * cz;
    let n = 0;
    for (let j = 0, ci = 0; j < t.ch; j++) for (let i = 0; i < t.cw; i++, ci++) {
      const cx = t.cx0 + i, cy = t.cy0 + j, kind = kindOf(0, cx, cy);
      if (kind === DRY) continue;
      if (Math.round((cx + 1) * U) < t.x || Math.round((cy + 1) * U) < t.y || Math.round(cx * U) > t.x + TS || Math.round(cy * U) > t.y + TS) continue;
      const v = verOf(cx, cy), cim = chunks.get(keyOf(COARSE, cx, cy));
      if (cim && cim.ver === v) cim.used = frame; else if (t.mver[ci] !== v) n++;
      if (P !== COARSE && kind === SHORE) for (let q = 0; q < 4; q++) {
        const fx = cx * 2 + (q & 1), fy = cy * 2 + (q >> 1), qi = ci * 4 + q;
        if ((t.lod[qi] >= 3 && t.ver[qi] === v) || kindOf(1, fx, fy) !== SHORE) continue;
        if (Math.round((fx + 1) * V) < t.x || Math.round((fy + 1) * V) < t.y || Math.round(fx * V) > t.x + TS || Math.round(fy * V) > t.y + TS) continue;
        const f = chunks.get(keyOf(P, fx, fy));
        if (f && f.ver === v) f.used = frame; else n++;
      }
    }
    return n;
  }

  // Whole tiles from the workers: [when, set, tile, full], the smallest
  // `when` first. Asked again every frame, as the chunks are.
  const tWants = [], tHand = [];           // tHand: how many each worker has in hand
  let FEW = 5;                             // lacking no more than this it is seen to a chunk at a time
  function wantTile(when, s, t, full) { if (!(t.asked & (full ? 2 : 1))) tWants.push([when, s, t, full]); }
  // What the worker needs to know of the map: job() for all of a tile's chunks.
  function tileJob(s, t, full) {
    const nx = t.cw * CH + MARGIN * 2, ny = t.ch * CH + MARGIN * 2, c0 = t.cx0 * CH - MARGIN, r0 = t.cy0 * CH - MARGIN;
    const d = new Float32Array(nx * ny), hard = new Uint8Array(nx * ny), k0 = new Uint8Array(t.cw * t.ch), k1 = new Uint8Array(k0.length * 4), ver = new Float64Array(k0.length);
    const zones = zoneRectsNear(c0, r0, c0 + nx, r0 + ny);
    for (let j = 0, o = 0; j < ny; j++) for (let i = 0; i < nx; i++, o++) {
      const c = c0 + i, r = r0 + j, v = depthAt(c, r);
      d[o] = v;
      if (!v && (built(c, r) || zones.some(z => c >= z.minC - 1 && c <= z.maxC + 1 && r >= z.minR - 1 && r <= z.maxR + 1))) hard[o] = 1;
    }
    for (let j = 0, ci = 0; j < t.ch; j++) for (let i = 0; i < t.cw; i++, ci++) {
      const cx = t.cx0 + i, cy = t.cy0 + j, a = cx * CH - MARGIN, b = cy * CH - MARGIN;
      k0[ci] = kindOf(0, cx, cy); ver[ci] = verOf(cx, cy);
      if (k0[ci] !== DRY) for (let q = 0; q < 4; q++) k1[(j * 2 + (q >> 1)) * t.cw * 2 + i * 2 + (q & 1)] = kindOf(1, cx * 2 + (q & 1), cy * 2 + (q >> 1));
      if (zones.some(z => z.maxC + 1 >= a && z.minC - 1 <= a + CH + MARGIN * 2 && z.maxR + 1 >= b && z.minR - 1 <= b + CH + MARGIN * 2)) zoned.add(cellId(cx, cy));
    }
    return { cz: s.cz, P: s.P, x: t.x, y: t.y, cx0: t.cx0, cy0: t.cy0, cw: t.cw, ch: t.ch, full, d, hard, k0, k1, ver, crop: CROP };
  }
  function dispatchTiles() {
    if (tWants.length) {
      tWants.sort((a, b) => a[0] - b[0]);
      const n = BakeWorkers.count(), w = world;
      for (const [, s, t, full] of tWants) {
        // Neighbours to the same worker, which has the chunks they share; two
        // in hand each at most, so what turns up on screen is not kept waiting.
        let k = (Math.floor(t.x / TS / 2) + Math.floor(t.y / TS / 2) * 2) % n;
        if ((tHand[k] || 0) >= 2) for (let i = 0; i < n; i++) if ((tHand[i] || 0) < (tHand[k] || 0)) k = i;
        if ((tHand[k] || 0) >= 2) break;
        const bit = full ? 2 : 1;
        if (t.asked & bit) continue;
        const m = tileJob(s, t, full), wv = waterVer;
        const ok = BakeWorkers.ask('waterTile', m, [m.d.buffer, m.hard.buffer], (r) => {
          tHand[k]--; t.asked &= ~bit;
          if (!r) return;
          if (w !== world || s.tiles.get(t.y / TS * 65536 + t.x / TS) !== t || (!full && !gaps(t))) { r.bm.close(); return; }
          wipeTile(t);
          t.cv = r.bm; t.lay = r.lay || null; t.bytes = r.bm.width * r.bm.height * 4; tBytes += t.bytes; t.foam = r.shore; maskSeq++;
          for (let ci = 0; ci < m.k0.length; ci++) {
            const wetHere = m.k0[ci] !== DRY, all = s.P === COARSE || m.k0[ci] === OPEN;
            t.mver[ci] = wetHere ? m.ver[ci] : -1;
            for (let q = 0; q < 4; q++) {
              const shore = m.k1[(Math.floor(ci / t.cw) * 2 + (q >> 1)) * t.cw * 2 + (ci % t.cw) * 2 + (q & 1)] === SHORE;
              t.lod[ci * 4 + q] = !wetHere ? 0 : all || !shore ? 4 : full ? 3 : 1; t.ver[ci * 4 + q] = wetHere ? m.ver[ci] : -1;
            }
          }
          t.made = true; t.done = full || s.P === COARSE; t.wver = wv;
        }, k);
        if (!ok) break;
        t.asked |= bit; tHand[k] = (tHand[k] || 0) + 1;
      }
    }
    tWants.length = 0;
  }
  // A tile finished on the page is cut down too, as the workers' are
  // (2026-12-23: in a fast pan over Pierce City a third of the tiles kept,
  // and more than half of their memory, were these): a snapshot of its
  // canvas goes to a worker that has nothing in hand, one at a time, and
  // comes back as a worker's tile does. Let go if anything was drawn on the
  // tile meanwhile (t.drawn), or it was let go itself.
  const cutQ = [];
  let cutBusy = false;
  function cutLater(t) { if (CROP && !t.cutQ && t.g) { t.cutQ = true; cutQ.push(t); } }
  function dispatchCuts() {
    if (cutBusy || !cutQ.length) return;
    let k = -1;
    for (let i = 0, n = BakeWorkers.count(); i < n; i++) if (!(tHand[i] > 0)) { k = i; break; }
    if (k < 0) return;
    while (cutQ.length) {
      const t = cutQ.shift();
      t.cutQ = false;
      if (!t.g || !t.done) continue;
      const cv = t.cv, drawn = t.drawn, w = world;
      const same = () => w === world && t.cv === cv && t.drawn === drawn;
      const back = () => { cutBusy = false; tHand[k]--; };
      cutBusy = true; tHand[k] = (tHand[k] || 0) + 1;
      createImageBitmap(cv).then((bm) => {
        if (same() && BakeWorkers.ask('waterCut', { bm, shore: t.foam }, [bm], (r) => {
          back();
          if (!r) return;
          if (!same()) { r.bm.close(); return; }
          wipeTile(t);
          t.cv = r.bm; t.lay = r.lay; t.bytes = r.bm.width * r.bm.height * 4; tBytes += t.bytes;
        }, k)) return;
        bm.close(); back();
      }, back);
      return;
    }
  }
  // How many of a tile's chunks have nothing laid at all.
  function gaps(t) {
    let n = 0;
    for (let i = 0; i < t.mver.length; i++) if (t.mver[i] < 0 && kindOf(0, t.cx0 + i % t.cw, t.cy0 + Math.floor(i / t.cw)) !== DRY) n++;
    return n;
  }
  // A tile that is not finished: laid from what the page has, a few chunks
  // asked for, or made whole. In sight, whatever there is goes down at once.
  function see(s, t, when, sight) {
    if (!sight && t.asked & 2) return;
    const n = lacks(s, t);
    if (n > FEW && BakeWorkers.ready()) {
      if (sight) update(s, t, null);
      if (sight && s.P !== COARSE && gaps(t)) wantTile(when, s, t, false);
      wantTile(sight ? when + 0.5 : when, s, t, true);
    } else update(s, t, when);
  }
  const ops = [], mops = [];
  // Lay in what has been baked since, and ask for what is still to come
  // (`when` null: it has been asked for another way).
  function update(s, t, when) {
    const { cz, P } = s, U = CH * TILE * cz, V = FCH * TILE * cz, CW = CH * COARSE, QW = FCH * COARSE;
    let done = true, shore = false;
    ops.length = mops.length = 0;
    for (let j = 0, ci = 0; j < t.ch; j++) for (let i = 0; i < t.cw; i++, ci++) {
      const cx = t.cx0 + i, cy = t.cy0 + j, kind = kindOf(0, cx, cy), v = verOf(cx, cy), q0 = ci * 4;
      const x0 = Math.round(cx * U) - t.x, y0 = Math.round(cy * U) - t.y, x1 = Math.round((cx + 1) * U) - t.x, y1 = Math.round((cy + 1) * U) - t.y;
      if (x1 < 0 || y1 < 0 || x0 > TS || y0 > TS) continue;
      if (kind === DRY) {
        if (t.lod[q0] || t.lod[q0 + 1] || t.lod[q0 + 2] || t.lod[q0 + 3]) {   // the water went
          ops.push([null, 0, 0, 0, x0, y0, x1, y1, 1]); mops.push([null, x0, y0, x1, y1, 1]);
          t.lod.fill(0, q0, q0 + 4); t.ver.fill(-1, q0, q0 + 4); t.mver[ci] = -1;
        }
        continue;
      }
      if (kind === SHORE) shore = true;
      const cim = chunks.get(keyOf(COARSE, cx, cy)), cv = cim ? cim.ver : -1;
      if (cim) cim.used = frame;
      // (Its mask is of the square as it is: the coarse bake has been laid
      // and may have been let go since.)
      if (cv !== v && t.mver[ci] !== v) { if (when !== null) want(when, COARSE, cx, cy); done = false; }
      // (A tile made in a worker can be newer than the bake the page has.)
      if (cim && t.mver[ci] < cv) { mops.push([cim, x0, y0, x1, y1, t.mver[ci] >= 0]); t.mver[ci] = cv; }
      if (P === COARSE || kind === OPEN) {
        if (cim && (t.ver[q0] < cv || (t.ver[q0] === cv && t.lod[q0] !== 4))) {
          ops.push([cim, PAD, PAD, CW, x0, y0, x1, y1, t.lod[q0] | t.lod[q0 + 1] | t.lod[q0 + 2] | t.lod[q0 + 3]]);
          t.lod.fill(4, q0, q0 + 4); t.ver.fill(cv, q0, q0 + 4);
        }
        continue;
      }
      for (let q = 0; q < 4; q++) {
        const fx = cx * 2 + (q & 1), fy = cy * 2 + (q >> 1), qi = q0 + q;
        const a0 = Math.round(fx * V) - t.x, b0 = Math.round(fy * V) - t.y, a1 = Math.round((fx + 1) * V) - t.x, b1 = Math.round((fy + 1) * V) - t.y;
        if (a1 < 0 || b1 < 0 || a0 > TS || b0 > TS) continue;
        const csx = PAD + (q & 1) * QW, csy = PAD + (q >> 1) * QW, had = t.lod[qi], hv = t.ver[qi];
        if (had >= 3 && hv === v) continue;   // laid, and all it will be
        if (kindOf(1, fx, fy) !== SHORE) {   // a quarter with no shore in it: the coarse one stands
          if (cim && (hv < cv || (hv === cv && had !== 4))) { ops.push([cim, csx, csy, QW, a0, b0, a1, b1, had]); t.lod[qi] = 4; t.ver[qi] = cv; }
          continue;
        }
        let f = chunks.get(keyOf(P, fx, fy)), L = 3;
        if (!f || f.ver !== v) {
          if (when !== null) want(when + 0.5, P, fx, fy);
          done = false;
          const o = chunks.get(keyOf(P === 40 ? 20 : 40, fx, fy));
          if (o && o.ver === v) { f = o; L = 2; }
        }
        if (f) f.used = frame; else { f = cim; L = 1; }
        if (!f) continue;
        // Newer always goes down; as good or better of the same age too.
        if (had === 0 || (f.ver === v && hv !== v) || (L > had && f.ver === hv)) {
          if (L === 1) ops.push([f, csx, csy, QW, a0, b0, a1, b1, had]);
          else ops.push([f, PAD, PAD, FCH * f.P, a0, b0, a1, b1, had]);
          t.lod[qi] = L; t.ver[qi] = f.ver;
        }
      }
    }
    if (when !== null || done || t.cv || ops.length) t.made = true;
    t.done = done; t.wver = waterVer;
    if (!ops.length && !mops.length) { if (done && t.g) cutLater(t); return; }
    t.drawn++;
    // Its canvas: a new one, or one with room for foam where there is a shore
    // now, or to draw on where it is a worker's picture. What it has comes along.
    if (!t.g || (shore && !t.foam)) {
      const old = t.cv, lay = t.lay;
      t.foam = shore || t.foam;
      const { cv, g } = CanvasPool.get(TW, t.foam ? FOAM_Y + TW * 2 : FOAM_Y);
      if (old) { if (lay) unpack(g, old, lay); else g.drawImage(old, 0, 0); wipeTile(t); }
      t.cv = cv; t.g = g; t.bytes = cv.width * cv.height * 4; tBytes += t.bytes;
      g.imageSmoothingEnabled = true;
    }
    const g = t.g;
    if (ops.length) for (let p = 0; p < (t.foam ? 3 : 1); p++) {
      g.save(); g.translate(1, (p ? FOAM_Y + (p - 1) * TW : 0) + 1);
      g.beginPath(); g.rect(-1, -1, TW, TW); g.clip();
      const pan = p === 0 ? 0 : p === 1 ? FOAM_A : FOAM_B;
      for (const [im, sx, sy, sw, a0, b0, a1, b1, had] of ops) {
        if (had) g.clearRect(a0, b0, a1 - a0, b1 - b0);
        if (im && (!p || im.foam)) g.drawImage(im.img, sx + pan * im.S, im.oy + sy, sw, sw, a0, b0, a1 - a0, b1 - b0);
      }
      g.restore();
    }
    if (mops.length) {
      maskSeq++;
      g.save(); g.translate(1, MASK_Y + 1);
      g.beginPath(); g.rect(-1, -1, MW, MW); g.clip();
      for (const [im, x0, y0, x1, y1, had] of mops) {
        const a0 = Math.round(x0 / 2), b0 = Math.round(y0 / 2), w = Math.round(x1 / 2) - a0, h = Math.round(y1 / 2) - b0;
        if (had) g.clearRect(a0, b0, w, h);
        if (im) g.drawImage(im.img, PAD + ICE * im.S, im.oy + PAD, CW, CW, a0, b0, w, h);
      }
      g.restore();
    }
    if (done) cutLater(t);
  }

  // ── Ripples ──────────────────────────────────────────────────────
  // The surface moving: two layers of small light crests drifting at
  // different speeds and headings, so they slide through each other. A
  // tileable texture is laid in plain drawImage calls into a half-size
  // offscreen canvas, cut to the water by the baked coverage masks there
  // (destination-in), and the result goes onto the screen in one drawImage.
  // No patterns and no 'lighter' anywhere near the main canvas: that
  // combination is what the old caustics were cut for (render_main_loop.js).
  const RIP = 256;              // world pixels per texture tile (keep a power of two: an
                                // odd-sized repeating image is far slower on some GPUs)
  let ripTex = null, ripCv = null, ripCtx = null, ripPat = null;
  // The surface itself: real waves from Blender (scripts/render_water_tile.py
  // — an Ocean-modifier patch, periodic so it tiles), its normals shaded
  // offline by scripts/water_surface_png.py into pale lit slopes, dark-blue
  // shaded ones and a few sun glints, all in alpha, 256 px. Until it has
  // loaded the drawn strokes below stand in; its arrival rebuilds the tile.
  // Only drawn, never read back (fine opened from the folder, file://).
  const _ripImg = new Image();
  _ripImg.onload = () => { ripTex = null; };
  _ripImg.src = 'img/water_surface.png';
  function buildRipples() {
    ripTex = document.createElement('canvas');
    ripTex.width = ripTex.height = RIP;
    ripCv = document.createElement('canvas');
    ripCtx = ripCv.getContext('2d');
    const g = ripTex.getContext('2d');
    if (_ripImg.complete && _ripImg.naturalWidth) { g.drawImage(_ripImg, 0, 0, RIP, RIP); return; }
    g.lineCap = 'round';
    let seed = 7;
    const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296;
    for (let i = 0; i < 42; i++) {
      const x = rnd() * RIP, y = rnd() * RIP, len = 6 + rnd() * 14, bow = 1 + rnd() * 2.5;
      const a = 0.25 + rnd() * 0.55;
      // Drawn at every wrap so the tile has no seam.
      for (const dx of [-RIP, 0, RIP]) for (const dy of [-RIP, 0, RIP]) {
        const cx = x + dx, cy = y + dy;
        if (cx + len < 0 || cx - len > RIP || cy + 6 < 0 || cy - 6 > RIP) continue;
        g.strokeStyle = `rgba(190,226,236,${a.toFixed(2)})`; g.lineWidth = 1.3;
        g.beginPath(); g.moveTo(cx - len, cy + bow); g.quadraticCurveTo(cx, cy - bow, cx + len, cy + bow); g.stroke();
        g.strokeStyle = `rgba(0,10,20,${(a * 0.5).toFixed(2)})`; g.lineWidth = 1.1;     // the trough behind it
        g.beginPath(); g.moveTo(cx - len * 0.8, cy + bow + 2); g.quadraticCurveTo(cx, cy - bow + 2, cx + len * 0.8, cy + bow + 2); g.stroke();
      }
    }
  }
  // What draw() put on screen: tiles with water in them, [tile, x0, y0, x1, y1]
  // in device px, and (while a zoom moves) the squares its tiles do not reach.
  // `a, e, f` is the world->device transform.
  const view = { s: null, k: 1, a: 1, e: 0, f: 0, list: [], holes: [], W: 0, H: 0, n: 0 };
  // The coarse chunks over the holes, at H times device size.
  function overHoles(g, H, each) {
    const v = view;
    if (!v.holes.length) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    g.save(); g.beginPath();
    for (const h of v.holes) {
      const a = Math.round(h[0] * H), b = Math.round(h[1] * H);
      g.rect(a, b, Math.round(h[2] * H) - a, Math.round(h[3] * H) - b);
      if (h[0] < x0) x0 = h[0]; if (h[1] < y0) y0 = h[1]; if (h[2] > x1) x1 = h[2]; if (h[3] > y1) y1 = h[3];
    }
    g.clip();
    const U = CH * TILE * v.a;
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(v.W, x1); y1 = Math.min(v.H, y1);
    for (let cy = Math.max(0, Math.floor((y0 - v.f) / U)); cy * U + v.f < y1 && cy * CH < ROWS; cy++)
      for (let cx = Math.max(0, Math.floor((x0 - v.e) / U)); cx * U + v.e < x1 && cx * CH < COLS; cx++) {
        if (kindOf(0, cx, cy) === DRY) continue;
        const im = chunks.get(keyOf(COARSE, cx, cy));
        if (!im || im.ver !== verOf(cx, cy)) want(0, COARSE, cx, cy);
        if (!im) continue;
        im.used = frame;
        const a = Math.round((cx * U + v.e) * H), b = Math.round((cy * U + v.f) * H);
        each(im, a, b, Math.round(((cx + 1) * U + v.e) * H) - a, Math.round(((cy + 1) * U + v.f) * H) - b);
      }
    g.restore();
  }
  // The water's coverage over the whole view, at H times device size: laid
  // from the tiles' masks and kept while the view stands still.
  const _masks = {};                    // by H: { cv, g, sig }
  function viewMask(H, W, Hh) {
    let cm = _masks[H];
    if (!cm) { const cv = document.createElement('canvas'); cm = _masks[H] = { cv, g: cv.getContext('2d'), sig: null }; }
    const v = view, sig = W + 'x' + Hh + '|' + v.s.key + '|' + v.a + '|' + v.e + ',' + v.f + '|' + maskSeq + '|' + v.list.length + (v.holes.length ? '|' + frame : '');
    if (cm.sig === sig) return cm.cv;
    cm.sig = sig;
    if (cm.cv.width !== W || cm.cv.height !== Hh) { cm.cv.width = W; cm.cv.height = Hh; }
    const g = cm.g;
    g.clearRect(0, 0, W, Hh);
    for (const [t, x0, y0, x1, y1] of v.list) {
      const a = Math.round(x0 * H), b = Math.round(y0 * H);
      panel(g, t, 'm', a, b, Math.round(x1 * H), Math.round(y1 * H));
    }
    overHoles(g, H, (im, x, y, w, h) => g.drawImage(im.img, PAD + ICE * im.S, im.oy + PAD, CH * COARSE, CH * COARSE, x, y, w, h));
    return cm.cv;
  }
  // Keep only what lies on water in `g`, an offscreen at H times device size.
  function cutToWater(g, H) {
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(viewMask(H, g.canvas.width, g.canvas.height), 0, 0);
    g.restore();
  }
  // m the world->device transform. `shades` maps an alpha to a world-space
  // Path2D to darken by it first (how full each reservoir is), so it is cut
  // to the water by the same masks.
  function drawSurface(ctx, m, t, alpha, shades) {
    if (!ripTex) buildRipples();
    const H = 0.5, W = Math.ceil(ctx.canvas.width * H), Hh = Math.ceil(ctx.canvas.height * H);
    if (ripCv.width !== W || ripCv.height !== Hh) { ripCv.width = W; ripCv.height = Hh; }
    const g = ripCtx;
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.clearRect(0, 0, W, Hh);
    g.imageSmoothingEnabled = true;
    if (shades.size) {
      g.setTransform(m.a * H, 0, 0, m.d * H, m.e * H, m.f * H);
      for (const [a, path] of shades) { g.fillStyle = `rgba(4,12,24,${a})`; g.fill(path); }
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
    // Only the box the water on screen covers: cutToWater clears everything
    // outside it anyway.
    let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
    const grow = (x0, y0, x1, y1) => { if (x0 < bx0) bx0 = x0; if (y0 < by0) by0 = y0; if (x1 > bx1) bx1 = x1; if (y1 > by1) by1 = y1; };
    for (const v of view.list) grow(v[1] * H, v[2] * H, v[3] * H, v[4] * H);
    for (const h of view.holes) grow(h[0] * H, h[1] * H, h[2] * H, h[3] * H);
    bx0 = Math.max(0, bx0); by0 = Math.max(0, by0); bx1 = Math.min(W, bx1); by1 = Math.min(Hh, by1);
    // Two layers: [speed x, speed y, scale, opacity] in world pixels / second.
    for (const [vx, vy, sc, op] of alpha > 0.02 && bx1 > bx0 && by1 > by0 ? [[7, 2.5, 1, 1], [-4.5, 4, 1.6, 0.7]] : []) {
      const ts = RIP * sc * m.a * H;               // tile size on the offscreen
      if (ts < 24) continue;                       // too small to read: skip
      let ox = ((m.e + t * vx * m.a) * H) % ts, oy = ((m.f + t * vy * m.d) * H) % ts;
      if (ox > 0) ox -= ts;
      if (oy > 0) oy -= ts;
      // First tile of the grid that reaches into the box, same grid as before.
      const x0 = ox + Math.max(0, Math.floor((bx0 - ox) / ts)) * ts;
      const y0 = oy + Math.max(0, Math.floor((by0 - oy) / ts)) * ts;
      g.globalAlpha = op * alpha;
      // One repeating-pattern fill over the same tiles (2026-12-22): it was
      // a drawImage per tile, ~340 a frame zoomed out over Pierce City.
      if (!ripPat || ripPat.tex !== ripTex) ripPat = { tex: ripTex, p: g.createPattern(ripTex, 'repeat') };
      if (ripPat.p && typeof DOMMatrix !== 'undefined') {
        ripPat.p.setTransform(new DOMMatrix([ts / RIP, 0, 0, ts / RIP, ox, oy]));
        g.fillStyle = ripPat.p;
        g.fillRect(x0, y0, Math.ceil((bx1 - x0) / ts) * ts, Math.ceil((by1 - y0) / ts) * ts);
      } else for (let y = y0; y < by1; y += ts) for (let x = x0; x < bx1; x += ts) g.drawImage(ripTex, x, y, ts, ts);
    }
    cutToWater(g, H);
    ctx.globalAlpha = 1;
    ctx.drawImage(ripCv, 0, 0, W, Hh, 0, 0, ctx.canvas.width, ctx.canvas.height);
  }
  const tmp = [0, 0, 0];
  let viewUsed = 0, viewKept = 0;   // the frames whose water paintOnWater() has used
  const glowCvs = {};   // offscreens for paintOnWater, half and full size

  // Which tiles are on screen: those of the zoom as it is, once a zoom has
  // come to rest and they are laid; until then those of the zoom it left.
  let shown = null, next = null, nextAt = 0, liveA = 0, stillAt = 0;
  const STILL_MS = 130, MAKE = 6, WAIT_MS = 500, REFRESH = Math.log(1.25);
  const SEE = 2;                // chunks round the view asked for when nothing else is waiting

  return {
    enabled: true,

    // Paints the visible water, then its shore foam and any ice. World
    // space, after the flat base fill and before anything that stands on the
    // water. `t` is the render time, `day` 0..1 daylight, `ice` 0..1 how far
    // winter has frozen it (FrostSystem.ice).
    draw(ctx, cStart, cEnd, rStart, rEnd, t = 0, day = 1, ice = 0) {
      const off = BakeWorkers.ready();   // the workers take the baking off the page
      if (!depth) buildDepth();
      frame++;
      const now = performance.now();
      if (lastDraw) lastIv += (Math.min(200, now - lastDraw) - lastIv) * 0.25;
      lastDraw = now;
      // Paving moved: the hard edges may have. Only chunks paving reaches,
      // or reached, need another look.
      const zv = typeof ZoneSystem !== 'undefined' ? ZoneSystem.getVersion() : 0;
      if (zv !== zoneVer) {
        if (zoneVer !== null) {
          const again = new Set(zoned);
          zoned.clear();
          for (const key of ZONE_KEYS) for (const z of (ZoneSystem.getZoneRects(key) || []))
            for (let cy = Math.max(0, Math.floor((z.minR - 1 - MARGIN) / CH)); cy * CH <= z.maxR + 1 + MARGIN; cy++)
              for (let cx = Math.max(0, Math.floor((z.minC - 1 - MARGIN) / CH)); cx * CH <= z.maxC + 1 + MARGIN; cx++) again.add(cellId(cx, cy));
          for (const id of again) bump(id % 4096, Math.floor(id / 4096));
        }
        zoneVer = zv;
      }
      const wantP = TILE * Camera.zoom;
      let P = LODS[0];
      for (const p of LODS) if (p >= wantP * 0.75) P = p;
      const m = ctx.getTransform(), W = ctx.canvas.width, H = ctx.canvas.height;
      const cut = !shown || (typeof RenderCut !== 'undefined' && RenderCut.active);
      if (m.a !== liveA) { liveA = m.a; stillAt = now + STILL_MS; }
      if (cut) stillAt = now;
      // The tiles of a set the view reaches: [tx0, tx1, ty0, ty1].
      const span = (s) => {
        const k = m.a / s.cz, e = k === 1 ? Math.round(m.e) : m.e, f = k === 1 ? Math.round(m.f) : m.f;
        return [Math.floor(-e / k / TS), Math.floor((W - 0.01 - e) / k / TS), Math.floor(-f / k / TS), Math.floor((H - 0.01 - f) / k / TS)];
      };
      // The set wanted: this zoom's once it is still; while it moves, one of
      // the zoom it has got to when that is far from the one on screen.
      let goal = now >= stillAt ? setFor(m.a, P)
               : next && next !== shown ? next
               : Math.abs(Math.log(m.a / shown.cz)) > REFRESH ? setFor(m.a, P) : shown;
      if (goal !== shown) {
        if (goal !== next) { next = goal; nextAt = now; }
        // Laid a few tiles a frame, then shown (all at once on a camera cut).
        // Better a moment longer of the old than a coarse stand-in: it waits
        // for its fine bakes, WAIT_MS at most.
        const [x0, x1, y0, y1] = span(goal);
        let left = cut ? Infinity : MAKE, all = true, fine = true;
        for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
          const tl = tileAt(goal, tx, ty); tl.used = frame;
          if (!tl.made || !tl.done || tl.wver !== waterVer) { if (cut) update(goal, tl, 0.2); else if (left > 0) { if (!tl.made) left--; see(goal, tl, 0.2, false); } }
          if (!tl.made) all = false; else if (!tl.done) fine = false;
        }
        if (all && (fine || cut || now - nextAt > WAIT_MS)) { shown = goal; next = null; }
      } else next = null;
      // A camera cut, or a browser without workers: bake on the page, what is
      // on screen first, for as long as a frame can spare.
      const here = (coarseMs, fineMs) => {
        const [x0, x1, y0, y1] = span(shown);
        for (const [fineToo, ms] of [[false, coarseMs], [true, fineMs]]) {
          if (ms <= 0) continue;
          const until = performance.now() + ms;
          wants.length = 0;
          for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) { const tl = tileAt(shown, tx, ty); if (!tl.made || !tl.done || tl.wver !== waterVer) update(shown, tl, 0); }
          const l = wants.slice().sort((a, b) => a[0] - b[0]);
          wants.length = 0;
          for (const [, BP, cx, cy] of l) {
            if ((BP !== COARSE) !== fineToo) continue;
            if (performance.now() >= until) break;
            const im = chunks.get(keyOf(BP, cx, cy));
            if (!im || im.ver !== cellVer(BP, cx, cy)) bakeHere(BP, cx, cy);
          }
        }
      };
      if (cut) here(24, 0); else if (!off) here(8, 5);

      // What is on screen.
      const v = view, k = m.a / shown.cz;
      v.s = shown; v.k = k; v.a = m.a; v.e = k === 1 ? Math.round(m.e) : m.e; v.f = k === 1 ? Math.round(m.f) : m.f; v.W = W; v.H = H; v.n = frame;
      v.list.length = v.holes.length = 0;
      {
        const [x0, x1, y0, y1] = span(shown), live = goal === shown;
        for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
          const a = Math.round(tx * TS * k + v.e), b = Math.round(ty * TS * k + v.f), c = Math.round((tx + 1) * TS * k + v.e), d = Math.round((ty + 1) * TS * k + v.f);
          const tl = live && now >= stillAt ? tileAt(shown, tx, ty) : shown.tiles.get(ty * 65536 + tx);
          if (!tl || (!tl.made && now < stillAt)) { v.holes.push([a, b, c, d]); continue; }
          tl.used = frame;
          if (!tl.made || !tl.done || tl.wver !== waterVer) { if (live && now >= stillAt) see(shown, tl, 0, true); else update(shown, tl, null); }
          if (tl.cv) v.list.push([tl, a, b, c, d]);
        }
      }
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingEnabled = true;
      // Foam laps at the shore: the two masks fade in and out against each
      // other, so it comes and goes in patches. None on ice.
      const foam = 0.42 * (0.35 + 0.65 * day) * (1 - ice), ph = Math.sin(t * 1.3);
      const panels = foam > 0.01 && Camera.zoom > 0.22 ? [[0, FOAM_A, 0.5 + 0.5 * ph], [1, FOAM_B, 0.5 - 0.5 * ph]] : [];
      const lap = al => foam * (0.25 + 0.75 * al);
      // A tile's water, then its foam, all out of its one picture (tiles never
      // overlap, so the order between them is all the same).
      for (const [tl, x0, y0, x1, y1] of v.list) {
        panel(ctx, tl, 'w', x0, y0, x1, y1);
        if (!tl.foam || !panels.length) continue;
        for (const [i, , al] of panels) { ctx.globalAlpha = lap(al); panel(ctx, tl, i ? 'b' : 'a', x0, y0, x1, y1); }
        ctx.globalAlpha = 1;
      }
      const CW = CH * COARSE;
      overHoles(ctx, 1, (im, x, y, w, h) => ctx.drawImage(im.img, PAD, im.oy + PAD, CW, CW, x, y, w, h));
      const any = v.list.length > 0 || v.holes.length > 0;
      for (const [, panel, al] of panels) {
        ctx.globalAlpha = lap(al);
        overHoles(ctx, 1, (im, x, y, w, h) => { if (im.foam) ctx.drawImage(im.img, PAD + panel * im.S, im.oy + PAD, CW, CW, x, y, w, h); });
      }
      ctx.globalAlpha = 1;
      // The surface moving. Not on ice, and not when zoomed so far out a
      // crest would be under a pixel.
      const rip = Camera.zoom > 0.3 ? 0.4 * (0.3 + 0.7 * day) * (1 - ice) : 0;
      // A reservoir darkens as it drains. Each tile's square reaches half a
      // tile past it, to take in where the water wobbles onto the bank; the
      // masks trim it back to the water. One path per shade, so overlaps
      // never darken twice.
      const shades = new Map();
      if (any && typeof ReservoirSystem !== 'undefined') for (const res of ReservoirSystem.all().values()) {
        const fill = res.capacity > 0 ? res.waterLevel / res.capacity : 0.5;
        const a = (Math.round((0.08 + 0.42 * (1 - fill)) * 50) / 50).toFixed(2);
        for (const { c, r } of res.tiles) {
          if (c < cStart || c >= cEnd || r < rStart || r >= rEnd) continue;
          const e = GridManager.getEntity(c, r);
          if (!e || e._reservoirId !== res.id || e.type !== T.WATER) continue;
          let path = shades.get(a);
          if (!path) shades.set(a, path = new Path2D());
          path.rect((c - 0.5) * TILE, (r - 0.5) * TILE, TILE * 2, TILE * 2);
        }
      }
      if ((rip > 0.02 || shades.size) && any) drawSurface(ctx, m, t, rip, shades);
      // Ice over the water only, off the water masks: it is soft-edged anyway.
      if (ice > 0.01) {
        ctx.globalAlpha = 0.78 * ice;
        for (const [tl, x0, y0, x1, y1] of v.list) panel(ctx, tl, 'm', x0, y0, x1, y1);
        overHoles(ctx, 1, (im, x, y, w, h) => ctx.drawImage(im.img, PAD + ICE * im.S, im.oy + PAD, CW, CW, x, y, w, h));
      }
      ctx.restore();
      // Ahead of a pan: what the view will have swept in AHEAD_S and SEE
      // chunks round it, nearest where it is heading first.
      {
        const dt = (now - panT) / 1000;
        if (panX === null || dt <= 0 || dt > 0.5 || cut) velX = velY = 0;
        else { const q = Math.min(1, dt * 8); velX += ((Camera.x - panX) / dt - velX) * q; velY += ((Camera.y - panY) / dt - velY) * q; }
        panX = Camera.x; panY = Camera.y; panT = now;
        const settled = goal === shown && k === 1, moving = (Math.abs(velX) + Math.abs(velY)) * Camera.zoom > 240;
        // The tiles it is coming to (a screen ahead at most: a very fast pan
        // has turned by then), standing still one all round. A tile once laid
        // asks for nothing more: a pan back over a lake had every chunk of it
        // baked again.
        if (settled) {
          const [x0, x1, y0, y1] = span(shown), ring = moving ? 0 : 1;
          const ox = Math.max(-W, Math.min(W, velX * m.a * AHEAD_S)), oy = Math.max(-H, Math.min(H, velY * m.d * AHEAD_S));
          const tx0 = Math.max(0, Math.floor((Math.min(0, ox) - v.e) / TS) - ring), tx1 = Math.min(Math.floor(COLS * TILE * shown.cz / TS), Math.floor((W + Math.max(0, ox) - v.e) / TS) + ring);
          const ty0 = Math.max(0, Math.floor((Math.min(0, oy) - v.f) / TS) - ring), ty1 = Math.min(Math.floor(ROWS * TILE * shown.cz / TS), Math.floor((H + Math.max(0, oy) - v.f) / TS) + ring);
          const mx = (W / 2 + ox - v.e) / TS - 0.5, my = (H / 2 + oy - v.f) / TS - 0.5;
          for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
            if (tx >= x0 && tx <= x1 && ty >= y0 && ty <= y1) continue;
            const when = 2 + Math.hypot(tx - mx, ty - my);
            if (!off || !LAY_AHEAD) {   // no room for them, or nobody to make them: their coarse chunks at least
              const u = shown.cz * CH * TILE, nx = Math.ceil(COLS / CH) - 1, ny = Math.ceil(ROWS / CH) - 1;
              for (let cy = Math.floor(ty * TS / u); cy <= ny && cy * u < (ty + 1) * TS; cy++) for (let cx = Math.floor(tx * TS / u); cx <= nx && cx * u < (tx + 1) * TS; cx++) {
                if (kindOf(0, cx, cy) === DRY) continue;
                const im = chunks.get(keyOf(COARSE, cx, cy));
                if (im) im.used = frame;
                if (!im || im.ver !== verOf(cx, cy)) want(when, COARSE, cx, cy);
              }
              continue;
            }
            const tl = tileAt(shown, tx, ty);
            tl.used = frame;
            if (tl.made && tl.done && tl.wver === waterVer) continue;
            see(shown, tl, when, false);
          }
        }
        // And once it rests, in no hurry, the coarse chunks round about: for
        // a zoom out.
        if (moving) movedAt = now;
        else if (now - movedAt > 600) {
          const S = CH * TILE, mx = Math.ceil(COLS / CH) - 1, my = Math.ceil(ROWS / CH) - 1;
          const ax0 = Math.max(0, Math.floor(cStart / CH) - SEE), ax1 = Math.min(mx, Math.floor((cEnd - 1) / CH) + SEE), ay0 = Math.max(0, Math.floor(rStart / CH) - SEE), ay1 = Math.min(my, Math.floor((rEnd - 1) / CH) + SEE);
          const px = (cStart + cEnd) / 2 * TILE, py = (rStart + rEnd) / 2 * TILE;
          for (let cy = ay0; cy <= ay1; cy++) for (let cx = ax0; cx <= ax1; cx++) {
            if (kindOf(0, cx, cy) === DRY) continue;
            const im = chunks.get(keyOf(COARSE, cx, cy));
            if (im) im.used = frame;
            if (!im || im.ver !== verOf(cx, cy)) want(20 + Math.hypot((cx + 0.5) * S - px, (cy + 0.5) * S - py) / S, COARSE, cx, cy);
          }
        }
        if (off) { dispatchTiles(); dispatchCuts(); dispatch(); }
        else {
          // No workers: coarse ones only, a few milliseconds a frame.
          const until = performance.now() + 3;
          wants.sort((a, b) => a[0] - b[0]);
          for (const [, BP, cx, cy] of wants) { if (performance.now() >= until) break; if (BP === COARSE) { const im = chunks.get(keyOf(BP, cx, cy)); if (!im || im.ver !== verOf(cx, cy)) bakeHere(BP, cx, cy); } }
          wants.length = 0;
        }
      }
      trim();
      trimTiles([shown, next]);
    },

    // Paint something over the water only, with the same soft shoreline the
    // water has: `paint(g, m, H)` draws into a half-size offscreen (m the
    // world->device transform; set g's transform from it to work in world
    // px), which is then cut to the water this frame's draw() put down and
    // laid on `ctx` (world transform) as one image. For overlays drawn later
    // in the frame, such as the aurora's reflection. No-op if the water was
    // not drawn this frame. Returns true if it painted.
    // opts.keep: leave this frame's water for a later caller (the animals'
    // wakes go down before the aurora); it is still used at most once per
    // keep-caller per draw(), so a frame without water can't reuse old ones.
    // opts.full: work at full resolution, for fine lines such as wakes.
    paintOnWater(ctx, paint, opts) {
      const keep = !!(opts && opts.keep), full = !!(opts && opts.full), v = view;
      if (!v.s || viewUsed === v.n || (!v.list.length && !v.holes.length)) return false;
      if (keep) { if (viewKept === v.n) return false; viewKept = v.n; }
      else viewUsed = v.n;
      const H = full ? 1 : 0.5, W = Math.ceil(ctx.canvas.width * H), Hh = Math.ceil(ctx.canvas.height * H);
      const cv = full ? 'fullCv' : 'glowCv';
      if (!glowCvs[cv]) { const c = document.createElement('canvas'); glowCvs[cv] = { canvas: c, ctx: c.getContext('2d') }; }
      const glowCv = glowCvs[cv].canvas, glowCtx = glowCvs[cv].ctx;
      if (glowCv.width !== W || glowCv.height !== Hh) { glowCv.width = W; glowCv.height = Hh; }
      const g = glowCtx, m = ctx.getTransform();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
      g.clearRect(0, 0, W, Hh);
      g.save(); paint(g, m, H); g.restore();
      cutToWater(g, H);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(glowCv, 0, 0, W, Hh, 0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.restore();
      return true;
    },

    // Is this water tile painted by a baked chunk right now? Callers that
    // repaint the water under something (a wire, a pipe, a barge) ask this
    // before falling back to a flat fill.
    covers(c, r) {
      return wet(c, r) && this.chunkReady(Math.floor(c / CH), Math.floor(r / CH));
    },
    // covers() for a whole chunk (chunk coordinates, CHUNK tiles a side):
    // its coarse bake exists, so every water tile in it is painted, or it is
    // painted already.
    CHUNK: CH,
    chunkReady(cx, cy) { return chunks.has(keyOf(COARSE, cx, cy)) || laid(shown, cx, cy); },
    // Nothing for the flat fill to paint in this chunk: baked opaque over all
    // its water (chunkReady), or dry.
    chunkSettled(cx, cy) { return kindOf(0, cx, cy) === DRY || this.chunkReady(cx, cy); },

    // The colour a flat fill should use while the look is on: mid shallows,
    // which is what a river tile mostly is.
    flatRGB() { ramp(1.0, tmp); return tmp; },

    // Water changed somewhere: start again. Depth is a whole-map transform
    // and one changed tile can move it a long way, so nothing here tries to
    // be local about it. `soft` (a dam filling, a tile restored) keeps the
    // old chunks on screen until each is re-baked, rather than flashing the
    // flat fill; a new or loaded world drops them.
    invalidate(soft) {
      depth = null; epoch++; waterVer++;
      kinds[0].clear(); kinds[1].clear();
      if (soft) return;
      world++;
      for (const ch of chunks.values()) free(ch);
      chunks.clear(); bytes = 0; zoned.clear();
      for (const s of sets.values()) for (const tl of s.tiles.values()) wipeTile(tl);
      sets.clear(); shown = next = null; view.list.length = view.holes.length = 0; view.s = null;
    },

    // One tile just turned from land to water or back (a building filling
    // it, or removed and handing it back). Its depth shading reaches
    // DEPTH_CAP tiles out, so only chunks that close need baking again; what
    // is on screen is asked for first (update()).
    waterChanged(c, r) {
      depth = null;
      const R = DEPTH_CAP + MARGIN;
      markStale(c - R, r - R, c + R, r + R);
    },

    // Something was built on, or cleared from, this footprint. If it is
    // beside water its bank just changed between natural and hard.
    touch(c, r, w, h) {
      if (!chunks.size) return;
      const c0 = c - MARGIN, r0 = r - MARGIN, c1 = c + (w || 1) - 1 + MARGIN, r1 = r + (h || 1) - 1 + MARGIN;
      // Only land within reach of the water has a bank to change.
      let near = false;
      for (let y = r0; y <= r1 && !near; y++) for (let x = c0; x <= c1; x++) if (wet(x, y)) { near = true; break; }
      if (near) markStale(c0, r0, c1, r1);
    },

    _dev: { few: n => { FEW = n; }, shown: () => shown, setsMax: n => { SETS_MAX = n; }, crop: v => { const was = CROP; if (v !== undefined) CROP = !!v; return was; }, sets: () => sets },
    // For checks: how many chunks of the tiles on screen have nothing laid yet,
    // and how many of those tiles are not finished.
    bare() {
      let n = 0, late = 0;
      const v = view, u = TS * v.k;
      if (v.s) for (let ty = Math.max(0, Math.floor(-v.f / u)); ty * u + v.f < v.H; ty++) for (let tx = Math.max(0, Math.floor(-v.e / u)); tx * u + v.e < v.W; tx++) {
        const t = v.s.tiles.get(ty * 65536 + tx);
        if (!t) continue;
        n += gaps(t);
        if (!t.done) late++;
      }
      return [n, late];
    },
    stats: () => { let n = 0; for (const s of sets.values()) for (const t of s.tiles.values()) if (t.cv) n++;
      return { chunks: chunks.size, mb: +(bytes / 1048576).toFixed(1), tiles: n, tileMb: +(tBytes / 1048576).toFixed(1), sets: sets.size, inHand: inflight.size,
               shown: shown && shown.key, next: next && next.key, holes: view.holes.length, on: view.list.length }; },
  };
})();
