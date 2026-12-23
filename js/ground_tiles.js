/* ═══════════════════════════════════════════════════════════════════
   GROUND TILES (2026-12-22)
   The painted ground, remembered.

   The ground on screen is one bitmap a little larger than the view
   (bgCache, render_core.js) that is scrolled as the camera moves, with the
   strips that come in painted afresh. Painting costs ~50 ms a megapixel, so
   a fast pan (5,000 px a second) spent 10-15 ms of every frame on it, and
   the same again on the way back over ground it had just left.

   Now every piece of ground is painted once, into world-anchored tiles kept
   here, and the bitmap's strips are copied out of them. Going back over
   ground costs a copy, and ground round the view is painted ahead while
   there is time to spare (ahead()), so a pan mostly finds it done.

   A tile is S x S pixels of the ground at one zoom, resolution and darkness
   keyframe (a "set"), on a grid that starts at the world's corner, so pieces
   painted at different times meet exactly. It is painted in cells of C x C
   pixels, the most one go of painting takes on (~3 ms zoomed out).

   When the ground's version changes, what is held is out of date but stays:
   it goes on being drawn where it is on screen and is painted again a few
   ms a frame, or as the rebuild at rest gets to it. The version comes in four
   parts (render_main_loop.js):
     place  what is where: every piece is out of date, and one that comes on
            screen is painted first
     base   the textures all of it uses: the same, but it may be shown as it is
     art    pictures some of it uses: only the pieces that were painted
            without one (GroundArt.missing, core.js)
     look   the season's step, a shade at a time: nothing to see from one step
            to the next, so a pan leaves it for later (LAG steps at most)
   A pan over ground it has been over finds it done: until 2026-12-22 every
   picture that came in had all of it painted again.

     begin(ver, parts, now)  once a frame
     prepare(...)      paint what a rectangle still lacks, up to a deadline
     copy(...)         lay the rectangle into the ground bitmap
     ahead(until)      paint on round the view, where the camera is heading
     touch(e)          something was built or cleared there: paint it again
                       the next time it comes on screen (what is already
                       there stays as it is, as it always has)
     clear()           another world
     fillGap(...)      a fast zoom out past the bitmap's edge: the ground
                       round it at the zoom it left

   While the camera pans the bitmap is left behind and the tiles are drawn
   on screen themselves: only what comes into view is painted (the bitmap is
   half as high again as the screen), nothing is copied and nothing shifted.
     view(...)         paint what the screen lacks, then what it is heading for
     draw(...)         the tiles on screen, 1:1
     covers(...)       whether they hold all of the screen
     lay(...)          the bitmap brought up to date again (bgSync,
                       render_core.js); laidStale: some of it is out of date

   With the painters up (ground_painters.js: threads that paint the ground in
   the background) the page only paints what the screen lacks this very
   frame. The rest is noted as it comes up (_want) and given to them in one go
   once the frame's ground is done, soonest needed first:
     feed()            hand out what is wanted, then what is round the view
     bg                they are up and keeping up; without them all of it is
                       painted here, a few ms a frame, as before
   GroundTiles.on = false paints straight into the bitmap, as before.
   ═══════════════════════════════════════════════════════════════════ */
const GroundTiles = (() => {
  const S = 512, C = 256, K = S / C, FULL = (1 << K * K) - 1;
  const mem = (typeof navigator !== 'undefined' && navigator.deviceMemory) || 8;
  // (Graphics with memory of their own hold more: a pan over a whole city and
  // back is ~400 MB zoomed out, and what didn't fit was painted again.)
  let _cap = 0;
  const CAP = () => _cap || (_cap = (mem < 4 ? 48 : mem < 8 ? 96 : typeof GfxQuality !== 'undefined' && GfxQuality.weakGpu ? 320 : 512) * 1048576);
  const TILE_BYTES = S * S * 4;
  const HOLD_FRAMES = 90;              // a tile used this lately is never dropped
  const sets = new Map();              // key -> { key, zoom, dark, cz, tiles }
  let bytes = 0, count = 0, frameNo = 0, ver = '', on = true, laidStale = false;
  let had = { place: '', base: '', art: '', look: '' }, lookNo = 0;
  const LAG = 3;                       // steps of the look a piece may be behind while the camera moves
  const SLOW = 240;                    // px a second: below it there is time to catch up
  let painted = 0;                     // cells painted, for stats()
  // The camera's speed, screen px a second (smoothed): where to paint next.
  let lx = null, ly = 0, lz = 0, lt = 0, vx = 0, vy = 0;
  // The view of the frame before, world px (pz 0: none, or another zoom).
  let px0 = 0, py0 = 0, px1 = 0, py1 = 0, pz = 0;
  const _idx = (cx, cy, tx, ty) => (cy - ty * K) * K + cx - tx * K;
  const _bit = (cx, cy, tx, ty) => 1 << _idx(cx, cy, tx, ty);

  function _set(zoom, dark, make) {
    const key = zoom + '|' + RENDER_SCALE + '|' + dark;
    let s = sets.get(key);
    if (!s && make) sets.set(key, s = { key, zoom, dark, rs: RENDER_SCALE, cz: zoom * RENDER_SCALE, tiles: new Map() });
    return s;
  }
  // A tile's cells, a bit each: `done` up to date, `was` painted at all,
  // `stale` painted for an older version, `soft` those of them that may
  // still be shown when they come on screen, `miss` painted without some
  // picture that was still loading, `whole` painted by the painters, who wait
  // for theirs, `asks` with the painters now, `wish` wanted of them this
  // frame. `look`: the look's step each is of. `seen`: it has been on screen.
  // Its picture: `bm`, as a painter handed it over (it is on the graphics card
  // already, and the page has nothing to do with it but draw it), or a canvas
  // of the page's own once it has painted in it (_canvas). Neither: empty yet.
  function _tile(s, tx, ty) {
    const id = tx * 65536 + ty;
    let t = s.tiles.get(id);
    if (!t) {
      t = { cv: null, g: null, bm: null, x: tx * S, y: ty * S, done: 0, was: 0, stale: 0, soft: 0, miss: 0, whole: 0, asks: 0, wish: 0, wishNo: 0, look: new Array(K * K).fill(0), used: 0, seen: false };
      s.tiles.set(id, t); bytes += TILE_BYTES; count++;
    }
    t.used = frameNo;
    return t;
  }
  function _canvas(t) {
    if (t.cv) return t.g;
    const { cv, g } = CanvasPool.get(S, S);
    t.cv = cv; t.g = g;
    if (t.bm) { g.drawImage(t.bm, 0, 0); t.bm.close(); t.bm = null; }
    return g;
  }
  function _empty(t) { if (t.cv) CanvasPool.put(t.cv, t.g); if (t.bm) t.bm.close(); t.cv = t.g = t.bm = null; }
  function _free(s, id, t) { if (t.asks) _unask(t, FULL); _empty(t); s.tiles.delete(id); bytes -= TILE_BYTES; count--; }
  function _dropSet(s) { for (const [id, t] of s.tiles) _free(s, id, t); sets.delete(s.key); }
  function clear() { for (const s of [...sets.values()]) _dropSet(s); list = null; live = null; if (typeof GroundPainters !== 'undefined') GroundPainters.reset(); }
  // The store is full: what other zooms and darknesses hold goes first, the
  // longest unused of it before the rest, then what is farthest from the
  // view; what was painted ahead and never came on screen counts as three
  // times as far. (Dropping the longest unused of everything lost a route a
  // little bigger than the store all of itself, every time round. No more than
  // has come in: see canvas_pool.js.)
  let live = null;                     // the set last asked for the screen
  function _trim() {
    const l = [], cz = live ? live.cz : 1, mx = (Camera.x + window.innerWidth / 2 / Camera.zoom) * cz - S / 2, my = (Camera.y + window.innerHeight / 2 / Camera.zoom) * cz - S / 2;
    for (const s of sets.values()) for (const [id, t] of s.tiles) if (t.used < frameNo - HOLD_FRAMES) l.push([s === live ? -Math.hypot(t.x - mx, t.y - my) * (t.seen ? 1 : 3) : -1e9 + t.used, s, id, t]);
    l.sort((a, b) => a[0] - b[0]);
    for (const [, s, id, t] of l) { if (bytes <= CAP() - TILE_BYTES * 2) break; _free(s, id, t); }
    for (const s of [...sets.values()]) if (!s.tiles.size) sets.delete(s.key);
  }

  function begin(v, p, now) {
    frameNo++;
    if (v !== ver) {
      const hard = p.place !== had.place, all = hard || p.base !== had.base;
      if (p.look !== had.look) lookNo++;
      if (all || p.art !== had.art) for (const s of sets.values()) for (const t of s.tiles.values()) {
        if (hard) { t.stale |= t.was; t.soft = t.done = t.asks = 0; }
        else { const m = all ? t.was & ~t.whole : t.miss & t.done; t.stale |= m; t.soft |= t.done & m; t.done &= ~m; }
      }
      if (hard) for (const j of asked) j.live = 0;   // (what they are painting is of before it)
      had.place = p.place; had.base = p.base; had.art = p.art; had.look = p.look;
      ver = v; list = null;
    }
    if (bytes > CAP()) _trim();
    bg = typeof GroundPainters !== 'undefined' && GroundPainters.ready;
    few = bg && toDo > GroundPainters.pace() * FEW_S;
    toDo = 0;
    const dt = (now - lt) / 1000;
    if (lx === null || Camera.zoom !== lz || dt <= 0 || dt > 0.5) vx = vy = 0;
    else {
      const k = Math.min(1, dt * 10);
      vx += ((Camera.x - lx) * lz / dt - vx) * k;
      vy += ((Camera.y - ly) * lz / dt - vy) * k;
    }
    pz = lx !== null && Camera.zoom === lz ? lz : 0;
    if (pz) { px0 = lx; py0 = ly; px1 = lx + window.innerWidth / lz; py1 = ly + window.innerHeight / lz; }
    lx = Camera.x; ly = Camera.y; lz = Camera.zoom; lt = now;
  }
  // Whether a cell was on screen in the frame before. Ground touched since
  // it was painted stays as it is until it has left the screen.
  function _wasSeen(cz, cx, cy) {
    return pz !== 0 && (cx + 1) * C > px0 * cz && cx * C < px1 * cz && (cy + 1) * C > py0 * cz && cy * C < py1 * cz;
  }

  // ── The painters ──────────────────────────────────────────────────
  // What they are given, soonest needed first: 0 the bitmap's rebuild, 1 what
  // the camera is heading for, 2 the same at the light's next step, 3 what is
  // on screen but out of date; then what is round the view (_list).
  const wants = [[], [], [], []];      // [set, tile, cell]
  const asked = new Set();             // jobs under way: { t, live: the cells still wanted of it, look }
  const FEED_MS = 2;                   // a frame, handing out
  const FEW_S = 0.35;                  // a rebuild that would take them longer than this: the page lends a hand
  const FAST = 700;                    // px a second: from here on only what the camera is heading for, not what is round the view
  const REST = 300;                    // ms it has been slower than that before that starts again: a pan slows at every turn, and what it had painted round each came to more than it ever saw
  let bg = false, few = false, toDo = 0, took = 0, fastAt = 0;
  function _want(p, s, t, i) {
    const bit = 1 << i;
    if (!p) toDo++;
    if (t.asks & bit) { t.used = frameNo; return; }
    if (t.wishNo !== frameNo) { t.wishNo = frameNo; t.wish = 0; }
    if (t.wish & bit) return;
    t.wish |= bit; wants[p].push([s, t, i]);
  }
  function _unask(t, bits) { for (const j of asked) if (j.t === t) j.live &= ~bits; t.asks &= ~bits; }
  // The rest of the tile goes along where it was never painted.
  function _ask(s, t, bit) {
    const MX = COLS * TILE * s.cz, MY = ROWS * TILE * s.cz;
    let bits = (bit | (t.wishNo === frameNo ? t.wish : 0) | (FULL & ~t.was)) & ~t.asks;
    for (let i = 0; i < K * K; i++) if (t.x + (i % K) * C >= MX || t.y + Math.floor(i / K) * C >= MY) bits &= ~(1 << i);
    const j = { t, bits, live: bits, look: lookNo };
    t.asks |= bits; t.used = frameNo; asked.add(j);
    GroundPainters.ask({ x: t.x, y: t.y, S, C, bits, zoom: s.zoom, rs: s.rs, dark: s.dark }, m => _take(j, m));
  }
  function _take(j, m) {
    const t = j.t, bits = j.live;
    asked.delete(j); t.asks &= ~bits;
    if (!m) return;
    if (bits) {
      if (bits === j.bits && !(t.was & ~bits)) { _empty(t); t.bm = m.bm; }   // (all there is to it: kept as it is)
      else {
        const g = _canvas(t);
        g.setTransform(1, 0, 0, 1, 0, 0);
        for (let i = 0; i < K * K; i++) if (bits >> i & 1) {
          const x = (i % K) * C, y = Math.floor(i / K) * C;
          if (t.was & 1 << i) g.clearRect(x, y, C, C);
          g.drawImage(m.bm, x, y, C, C, x, y, C, C);
        }
      }
      t.done |= bits; t.was |= bits; t.whole |= bits; t.stale &= ~bits; t.soft &= ~bits; t.miss &= ~bits;
      for (let i = 0; i < K * K; i++) if (bits >> i & 1) { t.look[i] = j.look; took++; }
    }
    if (t.bm !== m.bm) m.bm.close();
  }
  function feed() {
    if (on && typeof GroundPainters !== 'undefined' && GroundPainters.room()) {
      const end = performance.now() + FEED_MS;
      hand: {
        for (const w of wants) for (const [s, t, i] of w) {
          if (t.asks >> i & 1 || t.done >> i & 1 && !_late(t, i)) continue;   // (gone along with another of its tile)
          _ask(s, t, 1 << i);
          if (performance.now() >= end || !GroundPainters.room()) break hand;
        }
        if (Math.hypot(vx, vy) > FAST) fastAt = lt;
        if (lt < fastAt + REST || !_round()) break hand;
        while (list.length) {
          const [, cx, cy] = list.pop(), tx = Math.floor(cx / K), ty = Math.floor(cy / K), t = _tile(lset, tx, ty), i = _idx(cx, cy, tx, ty), bit = 1 << i;
          if (t.asks & bit || t.done & bit && !_late(t, i)) continue;
          _ask(lset, t, bit);
          if (performance.now() >= end || !GroundPainters.room()) break hand;
        }
      }
    }
    for (const w of wants) w.length = 0;
    // What painting the ground on the page leaves behind for others to go by.
    if (bg) {
      _ensureConnectorNetwork();
      if (typeof ZoneSetPieces !== 'undefined') ZoneSetPieces.lit(_bgDark);
    }
  }

  // ── Painting ──────────────────────────────────────────────────────
  function _paint(s, t, bit, x, y) {
    const g = _canvas(t), cz = s.cz, miss = GroundArt.missing;
    if (t.asks & bit) _unask(t, bit);
    // The ground is see-through (~0.88): never paint a cell over itself.
    if (t.was & bit) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(x - t.x, y - t.y, C, C); }
    _bgBandDraw(g, t.x / cz, t.y / cz, s.zoom, s.dark, x / cz, y / cz, (x + C) / cz, (y + C) / cz);
    t.done |= bit; t.was |= bit; t.stale &= ~bit; t.soft &= ~bit; t.whole &= ~bit; painted++;
    if (GroundArt.missing !== miss) t.miss |= bit; else t.miss &= ~bit;
    t.look[((y - t.y) / C) * K + (x - t.x) / C] = lookNo;
  }
  // The look's steps a finished cell is behind.
  const _late = (t, i) => lookNo - t.look[i];
  // Rectangles are whole pixels of the ground at this zoom, counted from the
  // world's corner. Paints the cells it lacks, none started after `until`.
  // True once they are all in. (With the painters up they are only noted, but
  // for a rectangle that can't wait: `until` Infinity.)
  function prepare(zoom, dark, X0, Y0, X1, Y1, until) {
    const s = _set(zoom, dark, true), cz = s.cz, k = S / C, ask = bg && until !== Infinity;
    let all = true;
    live = s;
    X0 = Math.max(0, X0); Y0 = Math.max(0, Y0);
    X1 = Math.min(X1, Math.ceil(COLS * TILE * cz)); Y1 = Math.min(Y1, Math.ceil(ROWS * TILE * cz));
    for (let cy = Math.floor(Y0 / C); cy * C < Y1; cy++) for (let cx = Math.floor(X0 / C); cx * C < X1; cx++) {
      const tx = Math.floor(cx / k), ty = Math.floor(cy / k), t = _tile(s, tx, ty), i = _idx(cx, cy, tx, ty), bit = 1 << i;
      if (t.done & bit && !_late(t, i)) continue;
      if (ask && (!few || t.asks & bit || performance.now() >= until)) { _want(0, s, t, i); all = false; continue; }
      if (performance.now() >= until) return false;
      _paint(s, t, bit, cx * C, cy * C);
    }
    return all;
  }
  // Lay a prepared rectangle into `g`, a bitmap whose corner is at (left, top).
  function copy(g, left, top, zoom, dark, X0, Y0, X1, Y1) {
    const s = _set(zoom, dark, false); if (!s) return;
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    for (let ty = Math.max(0, Math.floor(Y0 / S)); ty * S < Y1; ty++) for (let tx = Math.max(0, Math.floor(X0 / S)); tx * S < X1; tx++) {
      const t = s.tiles.get(tx * 65536 + ty); if (!t || !t.done) continue;
      const x0 = Math.max(X0, t.x), y0 = Math.max(Y0, t.y), w = Math.min(X1, t.x + S) - x0, h = Math.min(Y1, t.y + S) - y0;
      if (w <= 0 || h <= 0) continue;
      t.used = frameNo;
      g.drawImage(t.bm || t.cv, x0 - t.x, y0 - t.y, w, h, x0 - left, y0 - top, w, h);
    }
    g.restore();
  }

  // ── Straight on screen ────────────────────────────────────────────
  // The screen in whole pixels of the ground at this zoom, where the tiles
  // land when they are drawn 1:1.
  const _left = cz => -Math.round(-Camera.x * cz), _top = cz => -Math.round(-Camera.y * cz);
  const LEAD_S = 0.35, LEAD_BG = 0.25;  // (the painters': shorter, as they have it back in a few frames, and every
                                        // turn leaves what was painted straight on: 0.6 made a pan 39 -> 33 fps)
  // Paint what the screen (DW x DH device px) lacks, and then for up to `ms`
  // its ground at the darkness the light is moving on to (`next`, if that is
  // another one), what the camera is heading for, soonest on screen first,
  // and what is on screen but out of date.
  function view(zoom, dark, DW, DH, ms, next) {
    const end = performance.now() + ms, s = _set(zoom, dark, true), cz = s.cz;
    live = s;
    const L = _left(cz), T = _top(cz), MX = Math.ceil(COLS * TILE * cz), MY = Math.ceil(ROWS * TILE * cz);
    const cx0 = Math.max(0, Math.floor(L / C)), cy0 = Math.max(0, Math.floor(T / C)), cx1 = Math.ceil(Math.min(MX, L + DW) / C), cy1 = Math.ceil(Math.min(MY, T + DH) / C);
    const old = [], lag = Math.abs(vx) + Math.abs(vy) < SLOW ? 0 : LAG;
    for (let cy = cy0; cy < cy1; cy++) for (let cx = cx0; cx < cx1; cx++) {
      const tx = Math.floor(cx / K), ty = Math.floor(cy / K), t = _tile(s, tx, ty), i = _idx(cx, cy, tx, ty), bit = 1 << i;
      if (t.done & bit) { if (_late(t, i) > lag) old.push([t, bit, cx, cy]); continue; }
      if (t.was & bit && (t.soft & bit || _wasSeen(cz, cx, cy))) { if (t.stale & bit) old.push([t, bit, cx, cy]); continue; }
      _paint(s, t, bit, cx * C, cy * C);
    }
    if (bg) {
      for (const [, cx, cy] of _lead(s, L, T, DW, DH, MX, MY)) _wantAt(1, s, cx, cy);
      for (const [t, bit] of old) _want(3, s, t, 31 - Math.clz32(bit));
      if (next === undefined || next === dark) return;
      // All of the screen has to be there before the light can go over to it,
      // so of this one too what is coming on.
      const n = _set(zoom, next, true);
      for (let cy = cy0; cy < cy1; cy++) for (let cx = cx0; cx < cx1; cx++) {
        const tx = Math.floor(cx / K), ty = Math.floor(cy / K), t = _tile(n, tx, ty), i = _idx(cx, cy, tx, ty);
        if (!((t.done | t.soft) >> i & 1)) _want(2, n, t, i);
      }
      for (const [, cx, cy] of _lead(n, L, T, DW, DH, MX, MY)) _wantAt(2, n, cx, cy);
      return;
    }
    if (next !== undefined && next !== dark) {
      const n = _set(zoom, next, true);
      for (let cy = cy0; cy < cy1; cy++) for (let cx = cx0; cx < cx1; cx++) {
        const tx = Math.floor(cx / K), ty = Math.floor(cy / K), t = _tile(n, tx, ty), bit = _bit(cx, cy, tx, ty);
        if ((t.done | t.soft) & bit) continue;
        if (performance.now() >= end) return;
        _paint(n, t, bit, cx * C, cy * C);
      }
    }
    if (performance.now() < end) for (const [, cx, cy] of _lead(s, L, T, DW, DH, MX, MY)) {
      if (performance.now() >= end) break;
      const tx = Math.floor(cx / K), ty = Math.floor(cy / K);
      _paint(s, _tile(s, tx, ty), _bit(cx, cy, tx, ty), cx * C, cy * C);
    }
    for (const [t, bit, cx, cy] of old) { if (performance.now() >= end) break; _paint(s, t, bit, cx * C, cy * C); }
  }
  function _wantAt(p, s, cx, cy) { const tx = Math.floor(cx / K), ty = Math.floor(cy / K); _want(p, s, _tile(s, tx, ty), _idx(cx, cy, tx, ty)); }
  // The cells of a set the camera is heading for that are still to paint,
  // soonest on screen first: [seconds, cx, cy].
  function _lead(s, L, T, DW, DH, MX, MY) {
    const sx = vx * RENDER_SCALE, sy = vy * RENDER_SCALE;   // device px a second
    if (Math.abs(sx) + Math.abs(sy) < 60) return [];
    const far = bg ? LEAD_BG : LEAD_S;
    const lx0 = Math.max(0, Math.floor((L + Math.min(0, sx * far)) / C)), lx1 = Math.ceil(Math.min(MX, L + DW + Math.max(0, sx * far)) / C);
    const ly0 = Math.max(0, Math.floor((T + Math.min(0, sy * far)) / C)), ly1 = Math.ceil(Math.min(MY, T + DH + Math.max(0, sy * far)) / C);
    const next = [];
    for (let cy = ly0; cy < ly1; cy++) for (let cx = lx0; cx < lx1; cx++) {
      const x = cx * C, y = cy * C, dx = Math.max(0, L - x - C, x - L - DW), dy = Math.max(0, T - y - C, y - T - DH);
      if (!dx && !dy) continue;
      // Seconds until it is on screen, going on like this.
      const when = Math.max(dx ? dx / Math.abs(sx || 1) : 0, dy ? dy / Math.abs(sy || 1) : 0);
      if (when > far) continue;
      const tx = Math.floor(cx / K), ty = Math.floor(cy / K), t = s.tiles.get(tx * 65536 + ty), i = _idx(cx, cy, tx, ty);
      if (t && t.done & (1 << i) && _late(t, i) <= LAG) { t.used = frameNo; continue; }
      next.push([when, cx, cy]);
    }
    if (next.length > 1) next.sort((a, b) => a[0] - b[0]);
    return next;
  }
  function draw(g, zoom, dark, DW, DH) {
    const s = _set(zoom, dark, false); if (!s) return;
    const L = _left(s.cz), T = _top(s.cz);
    for (let ty = Math.max(0, Math.floor(T / S)); ty * S < T + DH; ty++) for (let tx = Math.max(0, Math.floor(L / S)); tx * S < L + DW; tx++) {
      const t = s.tiles.get(tx * 65536 + ty); if (!t || !t.was) continue;
      t.used = frameNo; t.seen = true;
      g.drawImage(t.bm || t.cv, t.x - L, t.y - T);
    }
  }
  // (`fresh`: with ground that may be shown as new, not just any.)
  function covers(zoom, dark, DW, DH, fresh) {
    const s = _set(zoom, dark, false); if (!s) return false;
    const cz = s.cz, L = _left(cz), T = _top(cz);
    const cx1 = Math.ceil(Math.min(COLS * TILE * cz, L + DW) / C), cy1 = Math.ceil(Math.min(ROWS * TILE * cz, T + DH) / C);
    for (let cy = Math.max(0, Math.floor(T / C)); cy < cy1; cy++) for (let cx = Math.max(0, Math.floor(L / C)); cx < cx1; cx++) {
      const tx = Math.floor(cx / K), ty = Math.floor(cy / K), t = s.tiles.get(tx * 65536 + ty);
      if (!t || !((fresh ? t.done | t.soft : t.was) & _bit(cx, cy, tx, ty))) return false;
    }
    return true;
  }
  // Everything held of a bitmap's ground laid into it (cleared; its corner at
  // (L, T), W x H px). Returns what is missing, as world px rectangles.
  function lay(g, L, T, W, H, zoom, dark) {
    const s = _set(zoom, dark, true), cz = s.cz, miss = [];
    laidStale = false;
    const MX = Math.min(L + W, Math.ceil(COLS * TILE * cz)), MY = Math.min(T + H, Math.ceil(ROWS * TILE * cz));
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    for (let ty = Math.max(0, Math.floor(T / S)); ty * S < MY; ty++) for (let tx = Math.max(0, Math.floor(L / S)); tx * S < MX; tx++) {
      const t = s.tiles.get(tx * 65536 + ty);
      if (t) t.used = frameNo;
      if (t && t.done === FULL) { g.drawImage(t.bm || t.cv, t.x - L, t.y - T); if (t.look.some(n => n !== lookNo)) laidStale = true; continue; }
      for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) {
        const cx = tx * K + i, cy = ty * K + j, x = cx * C, y = cy * C, bit = 1 << (j * K + i);
        if (x + C <= L || y + C <= T || x >= MX || y >= MY) continue;
        if (t && (t.done & bit || (t.was & bit && _wasSeen(cz, cx, cy)))) { g.drawImage(t.bm || t.cv, i * C, j * C, C, C, x - L, y - T, C, C); if (t.stale & bit || _late(t, j * K + i)) laidStale = true; }
        else miss.push([Math.max(x, L, 0) / cz, Math.max(y, T, 0) / cz, Math.min(x + C, MX) / cz, Math.min(y + C, MY) / cz]);
      }
    }
    g.restore();
    return miss;
  }

  // ── Ahead of the camera ───────────────────────────────────────────
  // The cells round the view still to paint, soonest needed last. Made anew
  // when the view has moved a cell on, changed direction or run out.
  let list = null, lset = null, lk = '';
  function _list(zoom, dark) {
    const s = _set(zoom, dark, true), cz = s.cz, k = S / C;
    const W = window.innerWidth * RENDER_SCALE, H = window.innerHeight * RENDER_SCALE;
    const x = Camera.x * cz, y = Camera.y * cz;
    // As far round as fits in a third of the allowance, a screen at most: the
    // rest is for ground a pan may come back over.
    const most = CAP() / 3 / 4;
    let far = 1; while (far > 0.25 && W * (1 + 2 * far) * H * (1 + 2 * far) > most) far -= 0.25;
    const x0 = Math.max(0, Math.floor((x - W * far) / C)), y0 = Math.max(0, Math.floor((y - H * far) / C));
    const x1 = Math.min(Math.ceil(COLS * TILE * cz / C), Math.ceil((x + W * (1 + far)) / C)), y1 = Math.min(Math.ceil(ROWS * TILE * cz / C), Math.ceil((y + H * (1 + far)) / C));
    // Where the view will have swept in half a second.
    const sx = vx * 0.5 * RENDER_SCALE, sy = vy * 0.5 * RENDER_SCALE;
    const ax0 = x + Math.min(0, sx), ax1 = x + W + Math.max(0, sx), ay0 = y + Math.min(0, sy), ay1 = y + H + Math.max(0, sy);
    const l = [];
    for (let cy = y0; cy < y1; cy++) for (let cx = x0; cx < x1; cx++) {
      const tx = Math.floor(cx / k), ty = Math.floor(cy / k), t = s.tiles.get(tx * 65536 + ty), i = _idx(cx, cy, tx, ty), has = !!t && (t.done & (1 << i)) !== 0;
      if (has) { t.used = frameNo; if (!_late(t, i)) continue; }
      const px = cx * C, py = cy * C;
      const out = Math.max(0, ax0 - px - C, px - ax1) + Math.max(0, ay0 - py - C, py - ay1);
      const dist = Math.max(0, x - px - C, px - x - W) + Math.max(0, y - py - C, py - y - H);
      if (dist === 0 && t && t.was & (1 << i)) continue;   // touched, and on screen: see _wasSeen (or a step behind: the bitmap's rebuild sees to that)
      l.push([out * 4 + dist + (has ? 1e6 : 0), cx, cy]);   // (a step behind: once all that is missing is in)
    }
    l.sort((a, b) => b[0] - a[0]);
    list = l; lset = s;
  }
  // The list as it stands for the view now. False if it isn't time for it.
  function _round() {
    if (!on || typeof _bgValid === 'undefined' || !_bgValid || _bgJob || Camera.zoom !== _bgZoom) return false;
    const cz = _bgZoom * RENDER_SCALE;
    const key = _bgZoom + '|' + _bgDark + '|' + ver + '|' + RENDER_SCALE + '|' + Math.round(Camera.x * cz / C) + ',' + Math.round(Camera.y * cz / C) + '|' + Math.round(vx / 1500) + ',' + Math.round(vy / 1500);
    if (key !== lk || !list) { lk = key; _list(_bgZoom, _bgDark); }
    return true;
  }
  // Paint on until the deadline. False when there is nothing left to do (or
  // the painters see to it).
  function ahead(until) {
    if (bg || !_round()) return false;
    const k = S / C;
    while (list.length) {
      if (performance.now() >= until) return true;
      const [, cx, cy] = list.pop();
      const tx = Math.floor(cx / k), ty = Math.floor(cy / k), t = _tile(lset, tx, ty), i = _idx(cx, cy, tx, ty), bit = 1 << i;
      if (!(t.done & bit) || _late(t, i)) _paint(lset, t, bit, cx * C, cy * C);
    }
    return false;
  }

  function touch(e) {
    if (!count) return;
    const m = 3 * TILE, x0 = e.col * TILE - m, y0 = e.row * TILE - m, x1 = (e.col + (e.width || 1)) * TILE + m, y1 = (e.row + (e.height || 1)) * TILE + m, k = S / C;
    for (const s of sets.values()) {
      const cz = s.cz;
      for (let cy = Math.max(0, Math.floor(y0 * cz / C)); cy * C < y1 * cz; cy++) for (let cx = Math.max(0, Math.floor(x0 * cz / C)); cx * C < x1 * cz; cx++) {
        const tx = Math.floor(cx / k), ty = Math.floor(cy / k), t = s.tiles.get(tx * 65536 + ty);
        if (t) { const bit = 1 << ((cy - ty * k) * k + cx - tx * k); t.done &= ~bit; t.soft &= ~bit; if (t.asks & bit) _unask(t, bit); }
      }
    }
  }

  // The tiles round the ground bitmap (painted at zoom `bz`), stretched to
  // the live zoom, where the screen shows past the bitmap: device px
  // (cx0, cy0)-(cx1, cy1). Edges are rounded alike on both sides, so tiles
  // meet without a line between them.
  function fillGap(g, bz, dark, zoom, rs, DW, DH, cx0, cy0, cx1, cy1) {
    const s = on && _set(bz, dark, false); if (!s) return;
    const k = zoom / bz, ox = -Camera.x * zoom * rs, oy = -Camera.y * zoom * rs;
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.beginPath(); g.rect(0, 0, DW, DH);
    const hx0 = Math.max(0, cx0), hy0 = Math.max(0, cy0), hx1 = Math.min(DW, cx1), hy1 = Math.min(DH, cy1);
    if (hx1 > hx0 && hy1 > hy0) g.rect(hx0, hy0, hx1 - hx0, hy1 - hy0);
    g.clip('evenodd');
    const full = (1 << (S / C) * (S / C)) - 1;
    for (const t of s.tiles.values()) {
      if (t.was !== full) continue;
      const x0 = Math.round(t.x * k + ox), y0 = Math.round(t.y * k + oy), x1 = Math.round((t.x + S) * k + ox), y1 = Math.round((t.y + S) * k + oy);
      if (x1 <= 0 || y1 <= 0 || x0 >= DW || y0 >= DH || (x0 >= cx0 && x1 <= cx1 && y0 >= cy0 && y1 <= cy1)) continue;
      t.used = frameNo;
      g.drawImage(t.bm || t.cv, 0, 0, S, S, x0, y0, x1 - x0, y1 - y0);
    }
    g.restore();
  }

  if (typeof SpareTime !== 'undefined') SpareTime.add('ground', ahead);

  return {
    get on() { return on; }, set on(v) { on = !!v; if (!on) clear(); },
    CELL: C, begin, prepare, copy, ahead, touch, clear, fillGap, view, draw, covers, lay, feed,
    get bg() { return bg; },
    get version() { return ver; }, get laidStale() { return laidStale; },
    get speed() { return Math.hypot(vx, vy); }, get vx() { return vx; }, get vy() { return vy; },
    _dev: { sets, late: _late, get cap() { return CAP() / 1048576; }, set cap(mb) { _cap = mb * 1048576; } },   // (for checks: perf/)
    stats: () => ({ on, bg, sets: sets.size, tiles: count, mb: Math.round(bytes / 1048576), painted, took, asked: asked.size, left: list ? list.length : -1 }),
  };
})();
