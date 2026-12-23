/* ═══════════════════════════════════════════════════════════════════
   ART MIPS (2026-12-22)
   Small ready copies of the rendered sprites, so a pan never waits for a
   picture to be decoded.

   A canvas keeps only ~64 MB of decoded images. Pierce City draws from 339
   sprites in eight seconds of fast panning, 1,053 MB decoded, nearly all of
   them at a quarter of their size or less: every building coming on screen
   had its whole PNG decoded again on the main thread, up to 36 MB for one
   sprite (~250 ms of every second, single frames of 60-700 ms), and so did
   ground the camera had just left.

   Here a worker fetches and decodes a sprite and hands back halves of it
   (1/2, 1/4, 1/8: "levels"; 0 is the sprite whole), already on the graphics
   card: a bitmap handed over as plain pixels is uploaded by the page the
   first time it is drawn (1.1 ms for 512 x 512, 3.4 for 1024 x 1024), one
   the worker drew onto a canvas of its own first is not (both ~0).
   drawImage then draws the smallest level that is no smaller
   than the sprite on screen, so it is as sharp as before and nothing is
   decoded in the frame. (Not the same to the bit: the browser picks its
   pixels out of the whole sprite, this picks them out of the level. Side by
   side at zoom 0.336 there is nothing to see: perf/mip_check.js.)

   Only for draws at 'low' smoothing, the game's own. At 'medium' or 'high'
   the browser makes a full mip chain on the card for every canvas or bitmap
   drawn small, and doing that for these big copies killed the graphics
   process within seconds of a fast pan (the world reloaded).

     adopt(im)        called by ArtLoad once an img/ picture has loaded
     want(im, lv)     have these levels made (background)
     target(ctx, fn)  while fn draws into ctx (a building's bitmap, the
                      screen): a level that isn't in yet is stood in for by a
                      smaller one, or the sprite is left out when there is
                      none at all, and the draw is noted as short of art
                      (ArtLoad.note), so the bitmap is made again when it
                      arrives. Anywhere else (a canvas made once and kept)
                      the sprite itself is drawn, as before.
     dry(ctx)         the context of dry runs (ArtHold): nothing is drawn
                      there, the sprites asked for get their levels made, and
                      the building is held back until the small ones are in
     derive(im, work) a sprite with something done to it (signs cut out of a
                      tree layer): a stand-in to draw in its place. Each level
                      is worked on as it is first drawn, work(g, src, w, h, L)
                      drawing `src` w x h into g and seeing to it (false: what
                      it needs isn't in yet). Done to the whole sprite once,
                      as it was, it had that decoded and copied in the frame
                      the building came on screen: up to 250 ms. null where
                      there are no levels: work on the sprite itself then
     at(im, L)        a level of another sprite for such work, or the sprite
                      where it has none; null (and noted) while it is coming
     pick(im, L)      the copy to draw a sprite or a stand-in from at level L,
                      for work on the copy itself (roof snow with what stands
                      in front cut out): another size while that one is
                      coming, null while there is none at all
     frame(now)       once a frame: takes in what has arrived (and, where
                      the workers have no canvas, puts it on the graphics
                      card within a budget), and drops the big levels
                      (whole, 1/2) longest out of use past CAP_MB

   Off (every draw as before) where the browser has no Worker /
   createImageBitmap / fetch for the page's address, or after OFF_AFTER
   failures with nothing made. ?mips=0 turns it off for a visit.
   ═══════════════════════════════════════════════════════════════════ */
const ArtMips = (() => {
  const MIN_PX = 40000;            // smaller sprites decode in well under a ms and fit the browser's own cache
  const HOLD_PX = 250000;          // from here on a sprite with no copy at all is left out rather than decoded in the frame
  const LAST = 3;                  // 1/8
  const STRIP_PX = 700000;         // a copy goes to the graphics card in strips of at most this (~2.7 MB)
  const UP_MS = 2;                 // time a frame on that, in play
  const mem = (typeof navigator !== 'undefined' && navigator.deviceMemory) || 8;
  const CAP_MB = mem >= 8 ? 420 : mem >= 4 ? 200 : 96;   // whole + 1/2 copies; the small ones are always kept
  const OFF_AFTER = 4;
  let on = false, made = 0, failed = 0, bigBytes = 0, smallBytes = 0, clock = 0, lastSweep = 0;
  const queue = [], idle = [], arrived = [], big = new Set();
  let tgt = null, dryCtx = null, scr = null;
  let bypass = false;              // perf/mip_check.js compares the two ways of drawing
  const raw = typeof CanvasRenderingContext2D !== 'undefined' ? CanvasRenderingContext2D.prototype.drawImage : null;
  const rawDraw = raw;

  const SRC = `
const card = (w, h) => { try { const c = new OffscreenCanvas(w, h), g = c.getContext('2d'); if (!g || !c.transferToImageBitmap) return null; g.globalCompositeOperation = 'copy'; return [c, g]; } catch (e) { return null; } };
onmessage = async (ev) => {
  const m = ev.data, out = [], tr = [];
  try {
    const r = await fetch(m.url);
    if (!r.ok) throw new Error(r.status);
    const full = await createImageBitmap(await r.blob());
    if (full.width !== m.w || full.height !== m.h) throw new Error('size');
    for (const L of m.levels) {
      let src = full;
      const w = Math.max(1, m.w >> L), h = Math.max(1, m.h >> L);
      if (L) src = await createImageBitmap(full, { resizeWidth: w, resizeHeight: h, resizeQuality: 'low' });
      const rows = Math.max(1, Math.floor(m.strip / w));
      const k = card(w, h);
      if (k) {
        // Onto the graphics card here; a big one a strip at a time, each in
        // a job of its own there, so what is on screen goes on between them.
        if (h <= rows) k[1].drawImage(src, 0, 0);
        else {
          k[1].globalCompositeOperation = 'source-over';
          for (let y = 0; y < h; y += rows) {
            const n = Math.min(rows, h - y), p = await createImageBitmap(src, 0, y, w, n), s = card(w, n);
            s[1].drawImage(p, 0, 0); p.close();
            const b = s[0].transferToImageBitmap(); k[1].drawImage(b, 0, y); b.close();
            await new Promise(r => setTimeout(r, 2));
          }
        }
        const b = k[0].transferToImageBitmap(); out.push([L, w, h, 0, b, true]); tr.push(b);
        if (L) src.close();
        continue;
      }
      if (h <= rows) { if (!L) src = await createImageBitmap(full); out.push([L, w, h, 0, src]); tr.push(src); continue; }
      for (let y = 0; y < h; y += rows) { const p = await createImageBitmap(src, 0, y, w, Math.min(rows, h - y)); out.push([L, w, h, y, p]); tr.push(p); }
      if (L) src.close();
    }
    full.close();
    postMessage({ id: m.id, out }, tr);
  } catch (e) { postMessage({ id: m.id, err: String(e && e.message || e) }); }
};`;

  // ── Workers ────────────────────────────────────────────────────────
  const jobs = new Map(); let seq = 0;
  function _start() {
    if (!raw || typeof Worker === 'undefined' || typeof createImageBitmap !== 'function' || typeof fetch !== 'function') return;
    if (typeof location !== 'undefined' && (location.protocol === 'file:' || /[?&]mips=0/.test(location.search))) return;
    try {
      const n = Math.max(1, Math.min(3, Math.floor((navigator.hardwareConcurrency || 4) / 3)));
      const url = URL.createObjectURL(new Blob([SRC], { type: 'text/javascript' }));
      for (let i = 0; i < n; i++) {
        const w = new Worker(url);
        w.onmessage = ev => { idle.push(w); _done(ev.data); _pump(); };
        w.onerror = () => _off();
        idle.push(w);
      }
      on = true;
    } catch (_e) { on = false; }
  }
  function _off() {
    on = false;
    for (const M of queue.splice(0)) { M.queued = false; M.ask = 0; _settle(M, []); }
    for (const [id, j] of [...jobs]) { jobs.delete(id); j.M.bad = 9; _settle(j.M, j.levels); }
  }
  function _pump() {
    while (on && idle.length && queue.length) {
      const M = queue.pop();                      // newest first: what is on screen now
      M.queued = false;
      const levels = [];
      for (let L = 0; L <= LAST; L++) if (M.ask & (1 << L) && !M.lv[L] && !(M.busy & (1 << L))) levels.push(L);
      M.ask = 0;
      if (!levels.length) continue;
      for (const L of levels) M.busy |= 1 << L;
      const id = ++seq;
      jobs.set(id, { M, levels });
      idle.pop().postMessage({ id, url: M.url, w: M.w, h: M.h, levels, strip: STRIP_PX });
    }
  }
  function _done(d) {
    const j = jobs.get(d.id);
    if (!j) { if (d.out) for (const p of d.out) p[4].close(); return; }
    jobs.delete(d.id);
    if (d.err) {
      failed++; j.M.bad++;
      _settle(j.M, j.levels);
      if (!made && failed >= OFF_AFTER) _off();
      return;
    }
    made++;
    for (const [L, w, h, y, bm, ready] of d.out) arrived.push({ M: j.M, L, w, h, y, bm, ready: !!ready, last: y + bm.height >= h });
  }
  // Nobody waits for these levels any longer (they are in, or never will be).
  function _settle(M, levels) {
    for (const L of levels) M.busy &= ~(1 << L);
    const t = M.tok;
    if (t && !(M.busy && !M.bad)) { t._artLoading = false; M.tok = null; if (typeof ArtLoad !== 'undefined' && ArtLoad.bump) ArtLoad.bump(!!t._artNeeded); }
  }

  // ── To the graphics card ───────────────────────────────────────────
  function _surface(w, h) {
    if (typeof OffscreenCanvas !== 'undefined') { try { const c = new OffscreenCanvas(w, h), g = c.getContext('2d'); if (g && c.transferToImageBitmap) return { c, g }; } catch (_e) { /* an element then */ } }
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    return { c, g: c.getContext('2d') };
  }
  function _in(M, L, bm, w, h) {
    M.lv[L] = bm;
    const b = w * h * 4;
    if (L < 2) { bigBytes += b; big.add(M); } else smallBytes += b;
    M.used = clock;
    _settle(M, [L]);
  }
  function _up(a) {
    const M = a.M;
    if (a.ready) { if (M.dead || M.lv[a.L]) a.bm.close(); else _in(M, a.L, a.bm, a.w, a.h); return; }
    if (!M.dead) {
      const S = M.surf || (M.surf = {}), s = S[a.L] || (S[a.L] = _surface(a.w, a.h));
      if (s.c.getContext && s.g instanceof CanvasRenderingContext2D) raw.call(s.g, a.bm, 0, a.y); else s.g.drawImage(a.bm, 0, a.y);
      if (a.last) {
        delete S[a.L];
        _in(M, a.L, s.c.transferToImageBitmap ? s.c.transferToImageBitmap() : s.c, a.w, a.h);
      }
    }
    a.bm.close();
  }
  function _free(M, L) {
    const b = M.lv[L]; if (!b) return;
    M.lv[L] = null;
    const n = Math.max(1, M.w >> L) * Math.max(1, M.h >> L) * 4;
    if (L < 2) bigBytes -= n; else smallBytes -= n;
    if (b.close) b.close(); else b.width = b.height = 0;
    if (M.der) for (const D of M.der) { const d = D.lv[L]; D.lv[L] = null; if (d) { if (d.close) d.close(); else d.width = d.height = 0; } }
  }
  function frame(now) {
    clock = now;
    if (arrived.length) {
      const load = typeof LoadScreen !== 'undefined' && LoadScreen.isOn(), t0 = performance.now(), lim = load ? 25 : UP_MS;
      let i = 0;
      do _up(arrived[i++]); while (i < arrived.length && performance.now() - t0 < lim);
      arrived.splice(0, i);
    }
    if (now - lastSweep < 1000) return;
    lastSweep = now;
    if (bigBytes <= CAP_MB * 1048576) return;
    const l = [...big].filter(M => now - M.used > 3000).sort((a, b) => a.used - b.used);
    for (const M of l) {
      if (bigBytes <= CAP_MB * 1048576 * 0.8) break;
      _free(M, 0); _free(M, 1); big.delete(M);
    }
  }

  // ── Which copy a draw gets ─────────────────────────────────────────
  function adopt(im) {
    if (!on || im._mip !== undefined) return;
    const w = im.naturalWidth, h = im.naturalHeight;
    if (!(w * h >= MIN_PX)) return;
    im._mip = { w, h, url: im.currentSrc || im.src, lv: [null, null, null, null], ask: 0, busy: 0, bad: 0, used: 0, part: 0, tok: null, surf: null, queued: false, dead: false };
  }
  function drop(im) {
    const M = im._mip; im._mip = undefined;
    if (!M) return;
    M.dead = true; big.delete(M);
    for (let L = 0; L <= LAST; L++) _free(M, L);
  }
  function _ask(M, bits) {
    if (!on || M.bad > 1) return false;
    for (let L = 0; L <= LAST; L++) if (M.lv[L] || M.busy & (1 << L)) bits &= ~(1 << L);
    if (!bits) return true;
    M.ask |= bits;
    if (M.queued) { const i = queue.indexOf(M); if (i >= 0 && i < queue.length - 1) { queue.splice(i, 1); queue.push(M); } }
    else { M.queued = true; queue.push(M); }
    _pump();
    return true;
  }
  const SMALL = (1 << 2) | (1 << 3);
  function want(im, L) { const M = im && im._mip; if (M) _ask(M, SMALL | (L >= 0 && L <= LAST ? 1 << L : 0)); }
  // The level for a sprite drawn k times its size: the smallest no smaller
  // than the drawing, as cc's MipMapUtil::GetLevelForSize picks it.
  function level(k) { return k > 0.5 ? 0 : k > 0.25 ? 1 : k > 0.125 ? 2 : 3; }
  const NONE = {};                 // leave the sprite out
  function _note(M) {
    if (!M.tok) M.tok = { _artLoading: true, _mip: true };
    if (typeof ArtLoad !== 'undefined') ArtLoad.note([M.tok]);
  }
  // ── Sprites with something done to them ────────────────────────────
  function derive(im, work) {
    const B = im && im._mip;
    if (!on || !B || B.dead) return null;
    const D = { w: B.w, h: B.h, base: im, work, lv: [null, null, null, null], whole: null };
    (B.der || (B.der = [])).push(D);
    return { _mip: D, width: B.w, height: B.h, naturalWidth: B.w, naturalHeight: B.h, complete: true };
  }
  function _whole(D) {
    if (!D.whole) { const c = document.createElement('canvas'); c.width = D.w; c.height = D.h; D.work(c.getContext('2d'), D.base, D.w, D.h, -1); D.whole = c; }
    return D.whole;
  }
  function _worked(D, L) {
    if (D.lv[L]) return D.lv[L];
    const w = Math.max(1, D.w >> L), h = Math.max(1, D.h >> L), S = _surface(w, h);
    if (D.work(S.g, D.base._mip.lv[L], w, h, L) === false) return NONE;
    return D.lv[L] = S.c.transferToImageBitmap ? S.c.transferToImageBitmap() : S.c;
  }
  function _pickWorked(D, c, dw, dh) {
    const B = D.base._mip, s = B && !B.dead ? _pick(B, c, dw, dh) : null;
    if (s === NONE) return NONE;
    return s ? _worked(D, B.lv.indexOf(s)) : _whole(D);
  }
  function pick(im, L) {
    const D = im && im._mip, M = D && (D.base ? D.base._mip : D);
    if (!M || M.dead || !on || M.bad > 1) return D && D.base ? _whole(D) : im;
    M.used = clock;
    let q = L;
    while (q >= 0 && !M.lv[q]) q--;
    if (q < 0) { q = L + 1; while (q <= LAST && !M.lv[q]) q++; }
    if (q !== L) { _ask(M, SMALL | 1 << L); if (!(q < L)) _note(M); if (q > LAST) return null; }
    const p = D.base ? _worked(D, q) : M.lv[q];
    return p === NONE ? null : p;
  }
  function at(im, L) {
    const M = im && im._mip;
    if (!M || L < 0 || !on) return im;
    M.used = clock;
    for (let q = L; q >= 0; q--) if (M.lv[q]) return M.lv[q];
    if (!_ask(M, SMALL | 1 << L)) return im;
    _note(M);
    return null;
  }
  function _pick(M, c, dw, dh) {
    const t = c.getTransform();
    const k = Math.max(Math.hypot(t.a, t.b) * Math.abs(dw) / M.w, Math.hypot(t.c, t.d) * Math.abs(dh) / M.h);
    const L = level(k);
    M.used = clock;
    if (c === dryCtx) { if (_ask(M, SMALL) && !(M.lv[2] && M.lv[3])) _note(M); return NONE; }
    const got = M.lv[L];
    if (got) return got;
    // A sharper one than needed is in: no waiting, no decoding.
    for (let q = L - 1; q >= 0; q--) if (M.lv[q]) { _ask(M, 1 << L); return M.lv[q]; }
    if (c !== tgt && c !== scr) { if (L > 0) _ask(M, SMALL | 1 << L); return null; }
    if (!_ask(M, SMALL | 1 << L)) return null;     // it can't be made: as before
    let alt = null;
    for (let q = L + 1; q <= LAST; q++) if (M.lv[q]) { alt = M.lv[q]; break; }
    if (!alt && M.w * M.h < HOLD_PX) return null;
    _note(M);
    return alt || NONE;
  }
  function target(c, fn) { const p = tgt; tgt = c; try { return fn(); } finally { tgt = p; } }

  _start();
  if (on) {
    const isCpu = c => typeof ctxIsCpu === 'function' && ctxIsCpu(c);
    // The dry run's 1x1 canvas (ArtHold, render_main_loop.js) is never looked
    // at: a draw there is for what it asks for (adopt, _ask, _note below, and
    // the pictures' own getters, ArtLoad.collect), not for its pixels. Drawn,
    // a canvas or a picture on the graphics card was read back into it, up to
    // 7 ms a draw, ~90 ms of a first fast pan over Pierce City (2026-12-23).
    const skip = function () {};
    CanvasRenderingContext2D.prototype.drawImage = function (im, a, b, c, d, e, f, g, h) {
      const n = arguments.length, raw = this === dryCtx ? skip : rawDraw;
      let M = im ? im._mip : undefined;
      // In, but the page hasn't been told yet: its load event waits behind the
      // frame that asked for it (the first frame of a load took 0.5 s to
      // decode four sprites whole, twice each).
      if (M === undefined && im && im._artLoading && on && im.complete) { adopt(im); M = im._mip; }
      if (M !== undefined && M.base) {   // a stand-in (derive)
        const lv = on && !bypass && this.imageSmoothingQuality === 'low' && !isCpu(this);
        if (n === 9) return raw.call(this, _whole(M), a, b, c, d, e, f, g, h);
        const dw = n === 5 ? c : M.w, dh = n === 5 ? d : M.h, s = lv ? _pickWorked(M, this, dw, dh) : _whole(M);
        if (s !== NONE) raw.call(this, s, a, b, dw, dh);
        return;
      }
      if (M !== undefined && on && !bypass && this.imageSmoothingQuality === 'low' && !isCpu(this)) {
        if (n === 5 || n === 3) {
          const dw = n === 5 ? c : M.w, dh = n === 5 ? d : M.h, s = _pick(M, this, dw, dh);
          if (s) { if (s !== NONE) raw.call(this, s, a, b, dw, dh); return; }
        } else if (n === 9) {
          if (a === 0 && b === 0 && c === M.w && d === M.h) {
            const s = _pick(M, this, g, h);
            if (s) { if (s !== NONE) raw.call(this, s, e, f, g, h); return; }
          } else {
            // A piece of a sheet: from the whole sheet kept on the card.
            M.used = clock;
            if (this === dryCtx) { _ask(M, 1); return; }
            if (M.lv[0]) { raw.call(this, M.lv[0], a, b, c, d, e, f, g, h); return; }
            if (++M.part > 2) _ask(M, 1);
          }
        }
      }
      if (n === 5) return raw.call(this, im, a, b, c, d);
      if (n === 9) return raw.call(this, im, a, b, c, d, e, f, g, h);
      return raw.apply(this, arguments);
    };
  }

  return {
    get on() { return on; }, set bypass(v) { bypass = !!v; }, adopt, drop, want, target, frame, level, derive, at, pick,
    set dry(c) { dryCtx = c; },
    // The screen's own context: drawn afresh every frame, so always a target.
    set screen(c) { scr = c; },
    // Is this level (or a finer one) in?
    has(im, L) { const M = im && im._mip; if (!M) return true; for (let q = L; q >= 0; q--) if (M.lv[q]) return true; return false; },
    get waiting() { return jobs.size + queue.length + arrived.length; },
    stats: () => ({ on, made, failed, queued: queue.length, working: jobs.size, arrived: arrived.length, bigMB: Math.round(bigBytes / 1048576), smallMB: Math.round(smallBytes / 1048576), big: big.size }),
  };
})();
