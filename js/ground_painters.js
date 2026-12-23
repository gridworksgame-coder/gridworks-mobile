/* ═══════════════════════════════════════════════════════════════════
   GROUND PAINTERS (2026-12-22)
   The ground painted in threads of its own, a few at once.

   A piece of built-up ground (256 x 256 px: paving, roads, gardens, trees'
   shade, wildflowers) is ~3 ms of the page's time to draw and as much again
   of the graphics card's thread. A quick pan at a zoom it hasn't been at
   before needs over 200 of them a second, so they took both threads whole.
   Now ground_painter_worker.js paints them, with the game's own code, and
   hands over finished pictures; the page lays them into its tiles
   (ground_tiles.js, which decides what is painted when) and only paints for
   itself what the screen lacks this very frame.

   The painters don't follow the game. Every job is sent with what stands
   on and round its piece of the map as it is then (patch), and ahead of it
   whatever else of the world has changed since that painter was last told
   (news): the water, the land, zones and their plans, deposits, tracks.

     GroundPainters.ready     they are up and keeping up. False on a contract
                              site, where there are none (file://, few cores,
                              an old browser), and for good after an error:
                              the page then paints, as it always did.
     GroundPainters.room()    one of them has room for another job
     GroundPainters.ask(job, done)
                              job: { x, y, S, C, bits, zoom, rs, dark }, a tile
                              of the ground at (x, y) px of the world at that
                              zoom, S px a side, and which of its C px cells to
                              paint, a bit each. done({ bm }): the picture
                              of the whole tile, the other cells empty (close
                              it when done with it); or done(null).
     GroundPainters.pace()    cells a second they paint between them, lately
     GroundPainters.reset()   another world: they are told everything anew
   ═══════════════════════════════════════════════════════════════════ */
const GroundPainters = (() => {
  // What the ground is drawn with, in the page's own order (those this
  // version of the game has).
  const FILES = ['constants_core', 'core', 'daynight', 'ground_textures', 'canvas_pool', 'render_core', 'flora_art', 'building_water',
    'zone_setpieces_art', 'zone_setpieces', 'photo_ground', 'deposit_ground', 'island_ground', 'land_cover', 'ground_cover_art', 'ground_cover', 'weather_state', 'terrain_system'];
  const KEYS = ['residential', 'commercial', 'industrial', 'government'];
  const HOLD_MS = 40;                  // work a painter is kept in hand
  const LATE_MS = 400;                 // an answer this long in coming: the page does its own meanwhile
  const LOST_MS = 20000;               // ...and this long: something is wrong
  const list = [];                     // { w, in, up, n, ms, what it was last told: water, terrain, ... }
  const waiting = new Map();           // id -> { k, m, job, done, at, ms }
  let state = null;                    // null: not started, true, false: none here
  let crewN = 0;                       // (checks: so many of them)
  let seq = 0, cost = 8;               // ms a cell, lately
  const stats = { jobs: 0, cells: 0, ms: 0, askMs: 0, needs: 0, late: 0 };

  function off(why) {
    if (why) console.warn('[ground painters] off:', why);
    state = false;
    for (const k of list) { try { k.w.terminate(); } catch (_e) { /* gone */ } }
    list.length = 0;
    const l = [...waiting.values()];
    waiting.clear();
    for (const a of l) a.done(null);
  }
  function start() {
    state = false;
    const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 8;
    const n = cores >= 8 ? 2 : cores >= 4 ? 1 : 0;   // (a third brought a pan nothing on 16: it takes clock and cache from the page)
    if (!n || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap !== 'function' || location.protocol === 'file:') return;
    const files = [];
    for (const f of FILES) { const s = document.querySelector(`script[src^="js/${f}.js"]`); if (s) files.push(s.src); }
    try {
      const url = URL.createObjectURL(new Blob([`importScripts(${JSON.stringify(new URL('js/ground_painter_worker.js', location.href).href)});`], { type: 'text/javascript' }));
      state = true;
      for (let i = 0; i < (crewN || (mem < 8 ? 1 : n)); i++) add(url, files);
    } catch (e) { off(String(e)); }
  }
  function add(url, files) {
    const k = { w: new Worker(url), in: false, up: false, n: 0, ms: 0 };
    forget(k);
    k.w.onerror = e => off(e.message || 'worker error');
    k.w.onmessage = ev => answer(k, ev.data);
    // packs: where the itch build keeps its pictures (js/itch_packs.js, made by
    // make_itch_zip.py), for the painters to read them out of as the page does.
    k.w.postMessage({ files, base: new URL('.', location.href).href, session: { gw_world_size: WORLD_SIZE }, local: {}, packs: typeof __gwPacks !== 'undefined' ? __gwPacks : null });
    list.push(k);
  }
  function answer(k, m) {
    if (m.up) { k.in = true; return; }
    const a = waiting.get(m.id);
    if (!a) return;
    if (m.need) {                      // a zone it wasn't sent the plan of
      stats.needs++;
      (a.job.more = a.job.more || []).push(m.need);
      if (a.job.more.length > 40) { off('always another plan: ' + m.need); return; }
      send(k, a);
      return;
    }
    waiting.delete(m.id); k.n--; k.ms = k.n ? Math.max(0, k.ms - a.ms) : 0;
    if (m.err) { a.done(null); off(m.err); return; }
    k.up = true;
    if (m.say !== undefined) { a.done(m.say); return; }
    const n = bitsOf(a.job.bits);
    cost += (m.ms / n - cost) * 0.05;
    stats.jobs++; stats.cells += n; stats.ms += m.ms;
    if (m.loose) ZoneSetPieces.looseIn(m.zoneVer, m.loose);
    a.done(m);
  }
  const bitsOf = b => { let n = 0; for (; b; b &= b - 1) n++; return n; };

  // ── What they are told ────────────────────────────────────────────
  const forget = k => { k.water = k.terrain = k.zones = k.taken = k.deposits = k.routes = k.now = null; k.plans = new Map(); k.rev = k.types = 0; };
  const _at = (key, R) => key + ':' + R.minC + ',' + R.minR + ',' + R.maxC + ',' + R.maxR;
  const DEPOSITS = () => { const l = []; for (const t of new Set([...DepositGround.types, T.GEODEPOSIT])) for (const e of EntityRegistry.getByType(t)) l.push([t, e.col, e.row, e.width, e.height]); return l; };
  // Into the message `m`: whatever is new to painter `k`, for a job on the
  // tiles c0..c1, r0..r1.
  function news(k, m, job, c0, r0, c1, r1) {
    const wv = WaterSystem.version(), F = TerrainSystem.fields(), zv = ZoneSystem.getVersion(), boxes = ZoneSystem.takenBoxes();
    if (k.water !== wv) { k.water = wv; m.water = { mask: WaterSystem.mask(), ver: wv, n: WaterSystem.getWaterTiles().size }; }
    if (k.terrain !== F.H || k.terrainVer !== F.ver) { k.terrain = F.H; k.terrainVer = F.ver; m.terrain = F; }
    if (k.zones !== zv) {
      k.zones = zv; k.plans.clear();
      const rects = {}; for (const key of KEYS) rects[key] = ZoneSystem.getZoneRects(key) || [];
      m.zones = { rects, ver: zv, gov: ZoneSystem.govZoneCentre() };
    }
    if (k.taken !== boxes) { k.taken = boxes; m.taken = boxes; }
    const dv = GeoField.version() + ':' + DepositGround.places();
    if (k.deposits !== dv) { k.deposits = dv; m.deposits = DEPOSITS(); }
    const tr = GroundCover.routes();
    if (k.routes !== tr) { k.routes = tr; m.routes = tr; }
    const rev = typeof ZoneSetPieces !== 'undefined' ? ZoneSetPieces.rev() : 0;
    if (k.rev !== rev) { k.rev = rev; k.plans.clear(); }
    for (const key of KEYS) for (const R of ZoneSystem.getZoneRects(key) || []) {
      const at = _at(key, R);
      if (!(R.maxC + 6 >= c0 && R.minC - 6 <= c1 && R.maxR + 6 >= r0 && R.minR - 6 <= r1) && !(job.more && job.more.includes(at))) continue;
      const plan = _zoneGroundPlan(key, R);
      if (k.plans.get(at) === plan) continue;
      k.plans.set(at, plan);
      (m.plans = m.plans || []).push({ at, key, plan, kits: typeof ZoneSetPieces !== 'undefined' ? ZoneSetPieces.kits(key, plan) : null });
    }
    m.now = { gfx: GfxQuality.level(), city: typeof CityInfo !== 'undefined' ? CityInfo.getCityName() : '', waterLook: typeof WaterLook !== 'undefined' && !!WaterLook.enabled, dark: DayNight.darkness() };
    m.season = { fol: { ...Seasons.foliage() }, ground: { ...Seasons.ground() }, dormancy: Seasons.dormancy(), ice: FrostSystem.ice(), cover: FrostSystem.cover() };
  }
  // The tiles c0..c1, r0..r1 as they are now, a code each: 0 nothing, else 1 +
  // its place in `types`; but for what more is asked of than its kind (a
  // lot's building, anything bigger than a tile), BIG + its place in `list`.
  const BIG = 1024, types = [], typeNo = new Map();
  function _type(t) { let n = typeNo.get(t); if (!n) { types.push(t); typeNo.set(t, n = types.length); } return n; }
  function patch(c0, r0, c1, r1) {
    c0 = Math.max(0, c0); r0 = Math.max(0, r0); c1 = Math.min(COLS - 1, c1); r1 = Math.min(ROWS - 1, r1);
    const w = c1 - c0 + 1, h = r1 - r0 + 1, grid = new Uint16Array(w * h), big = [], at = new Map(), tiles = GridManager.tiles;
    for (let y = 0, i = 0; y < h; y++) {
      const row = tiles[r0 + y];
      for (let x = 0; x < w; x++, i++) {
        const e = row[c0 + x];
        if (!e) continue;
        if (e.width > 1 || e.height > 1 || e.fromRequest) {
          let n = at.get(e);
          if (n === undefined) { at.set(e, n = BIG + big.length); big.push([e.type, e.col, e.row, e.width, e.height, !!e.fromRequest, e.commercialSubtype, e.houseWealthTier, !!e.isIndustrial]); }
          grid[i] = n;
        } else grid[i] = _type(e.type);
      }
    }
    return { c0, r0, w, h, grid, list: big };
  }

  function send(k, a) {
    const t0 = performance.now(), { x, y, S, C, bits, zoom, rs, dark } = a.job, cz = zoom * rs, K = S / C;
    let i0 = K, j0 = K, i1 = -1, j1 = -1;
    for (let i = 0; i < K * K; i++) if (bits >> i & 1) { const q = i % K, j = (i / K) | 0; i0 = Math.min(i0, q); i1 = Math.max(i1, q); j0 = Math.min(j0, j); j1 = Math.max(j1, j); }
    const c0 = Math.floor((x + i0 * C) / cz / TILE), r0 = Math.floor((y + j0 * C) / cz / TILE), c1 = Math.ceil((x + (i1 + 1) * C) / cz / TILE), r1 = Math.ceil((y + (j1 + 1) * C) / cz / TILE);
    // As far as the drawing looks round a piece: the woods it takes its leaf
    // litter from (_landWoods, by the block), the trees round a clearing.
    const far = Math.max(15, 5 + Math.ceil(2.5 * _landBlock(zoom))), m = { id: a.id, x, y, S, C, bits, zoom, rs, dark };
    news(k, m, a.job, c0, r0, c1, r1);
    m.patch = patch(c0 - far, r0 - far, c1 + far, r1 + far);
    if (k.types !== types.length) { k.types = types.length; m.types = types; }
    k.w.postMessage(m);
    stats.askMs += performance.now() - t0;
  }
  // The next to be given a job: the one with the least in hand. A new one
  // gets a single job until that is done: its pictures are still to come.
  function _next() {
    let k = null;
    for (const o of list) {
      if (!o.in || (o.up ? o.n > 1 && o.ms >= HOLD_MS || o.n > 7 : o.n > 0)) continue;
      if (!k || o.ms < k.ms) k = o;
    }
    return k;
  }
  const home = () => !(typeof ContractSystem !== 'undefined' && ContractSystem.isAway && ContractSystem.isAway());
  function room() {
    if (state === null && document.readyState !== 'loading') start();
    return state === true && home() && _next() !== null;
  }
  function ask(job, done) {
    const k = _next(), ms = cost * bitsOf(job.bits), a = { id: ++seq, k, job, done, at: performance.now(), ms };
    waiting.set(a.id, a); k.n++; k.ms += ms;
    send(k, a);
  }

  return {
    room, ask,
    get ready() {
      if (state !== true || !home()) return false;
      const now = performance.now();
      for (const a of waiting.values()) {
        if (now - a.at < LATE_MS || !a.k.up) break;            // (in the order they were asked)
        if (now - a.at > LOST_MS) { off('no answer'); return false; }
        stats.late++; return false;
      }
      return list.some(k => k.up);
    },
    pace: () => list.length * 1000 / cost,
    reset() { for (const k of list) forget(k); },
    // For checks (perf/): what a painter answers to a line of script, and how
    // many there are.
    _dev: {
      list, stats, off, patch, get cost() { return cost; },
      say: (i, ask) => new Promise(done => { const k = list[i], a = { id: ++seq, k, job: { bits: 0 }, done, at: performance.now(), ms: 0 }; waiting.set(a.id, a); k.n++; k.w.postMessage({ id: a.id, ask }); }),
      job(i, job, done) { const k = list[i], a = { id: ++seq, k, job, done, at: performance.now(), ms: 0 }; waiting.set(a.id, a); k.n++; send(k, a); },
      crew(n) { if (state === null) start(); while (list.length > n) { const k = list.pop(); k.w.terminate(); for (const [id, a] of [...waiting]) if (a.k === k) { waiting.delete(id); a.done(null); } } },
      again(n) { off(); crewN = n; state = null; },
    },
  };
})();
