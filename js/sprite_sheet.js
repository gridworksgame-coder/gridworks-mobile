/* ═══════════════════════════════════════════════════════════════════
   SPRITE SHEET (2026-12-22)
   The small pictures a frame draws by the hundred, side by side on one.

   For the browser's graphics thread a drawImage from the picture it drew
   from last costs ~2 µs, one from another picture ~10, and several times
   that in a fast pan. A tree is two pictures, its shadow and its crown, one
   after the other: over Pierce City trees and bushes were 330 of a frame's
   540 changes of picture, and the puffs of every plume another 25. Out of
   one sheet they follow each other without a change.

     put(w, h, paint, kind)
                       a place of w x h px on the sheet, painted once by
                       paint(g) with (0, 0) at its corner (keep inside it):
                       { cv, x, y, w, h }, or null when the sheet is full
                       (keep the picture on its own then)
     of(im, kind)      an image or canvas, as it is: a place of its own, or
                       null; asked again it is the same one
     levels(im)        the same with its 1/2, 1/4 and 1/8, for one that is
                       drawn small: [whole, 1/2, 1/4, 1/8], picked by
                       ArtMips.level. Each straight from the whole one, as
                       ArtMips makes its own (art_mips.js) and as the browser
                       does by itself the first time it draws a picture small:
                       halves of halves came out softer, the whole one
                       squeezed into a few px harsher
     scale(c)          device px to a world px in context `c`

   What is drawn together shares a page: `kind` is one of KINDS. A tree's
   two pictures only follow each other without a change if both are on the
   same one, so the small copies, all that is drawn zoomed out, are on 'far';
   the whole ones, for close up where few fit on the screen, on 'near'.

   Only for pictures kept for the whole session: a place is never given
   back. Never drawn into a CPU context (ctxIsCpu): that would read the
   whole sheet back from the graphics card.
   ═══════════════════════════════════════════════════════════════════ */
const SpriteSheet = (() => {
  const PAD = 2;
  const KINDS = {                      // page size, pages at most
    far:  { w: 2048, h: 1024, max: 1, pages: [] },
    near: { w: 2048, h: 1024, max: 2, pages: [] },
    fx:   { w: 2048, h: 1024, max: 3, pages: [] },
  };
  function _page(K) {                  // { cv, g, shelves: [{ y, h, x }], y }
    if (K.pages.length >= K.max) return null;
    const cv = document.createElement('canvas'); cv.width = K.w; cv.height = K.h;
    const p = { cv, g: cv.getContext('2d'), shelves: [], y: PAD };
    K.pages.push(p);
    return p;
  }
  // The lowest shelf it fits on without wasting more than a quarter of its height.
  function _room(K, p, w, h) {
    let best = null;
    for (const s of p.shelves) if (h <= s.h && h >= s.h * 0.75 && s.x + w + PAD <= K.w && (!best || s.h < best.h)) best = s;
    if (!best) {
      if (p.y + h + PAD > K.h) {       // no new shelf: any that takes it
        for (const s of p.shelves) if (h <= s.h && s.x + w + PAD <= K.w && (!best || s.h < best.h)) best = s;
        if (!best) return null;
      } else {
        p.shelves.push(best = { y: p.y, h, x: PAD });
        p.y += h + PAD;
      }
    }
    const at = { cv: p.cv, x: best.x, y: best.y, w, h };
    best.x += w + PAD;
    return at;
  }
  function put(w, h, paint, kind = 'fx') {
    const K = KINDS[kind];
    if (!(w > 0 && h > 0) || w + PAD * 2 > K.w || h + PAD * 2 > K.h) return null;
    let at = null, p = null;
    for (p of K.pages) if ((at = _room(K, p, w, h))) break;
    if (!at) { p = _page(K); at = p && _room(K, p, w, h); }
    if (!at) return null;
    const g = p.g;
    g.save();
    g.setTransform(1, 0, 0, 1, at.x, at.y);
    g.imageSmoothingEnabled = true;
    try { paint(g); } finally { g.restore(); }
    return at;
  }
  const _w = im => im.naturalWidth || im.width, _h = im => im.naturalHeight || im.height;
  const ones = new Map(), many = new Map();
  function of(im, kind) {
    let v = ones.get(im);
    if (v === undefined) ones.set(im, v = put(_w(im), _h(im), g => g.drawImage(im, 0, 0), kind));
    return v;
  }
  function levels(im) {
    let v = many.get(im);
    if (v !== undefined) return v;
    const w = _w(im), h = _h(im), all = put(w, h, g => g.drawImage(im, 0, 0), 'near');
    v = all && [all];
    if (v) for (let L = 1; L <= 3; L++) {
      const a = Math.max(1, w >> L), b = Math.max(1, h >> L), at = put(a, b, g => g.drawImage(im, 0, 0, a, b), 'far');
      if (!at) break;
      v.push(at);
    }
    many.set(im, v);
    return v;
  }
  let main = null, mainK = 1;
  function scale(c) { if (c === main) return mainK; const m = c.getTransform(); return Math.hypot(m.a, m.b); }
  return {
    put, of, levels, scale,
    // The screen's own context and its scale, once a frame: nothing between
    // here and its trees changes that.
    screen(c, k) { main = c; mainK = k; },
    stats: () => Object.fromEntries(Object.entries(KINDS).map(([k, K]) => [k, K.pages.map(p => Math.round(100 * p.y / K.h) + '%').join(' ')]).concat([['ones', ones.size], ['many', many.size], ['none', [...ones.values(), ...many.values()].filter(v => !v).length]])),
  };
})();
