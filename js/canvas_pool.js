/* ═══════════════════════════════════════════════════════════════════
   CANVAS POOL (2026-12-22)
   Canvases used again instead of made anew.

   Chrome counts every canvas that has been drawn on as THREE times its size
   in memory held outside the script, and an ImageBitmap once. Each time
   that total has grown by 64 MB since the last full garbage collection it
   runs another, with the page stopped for 11-22 ms in a big city. A pan
   that drops tiles behind it and makes new ones ahead did that three times
   a second, though the total hardly moved: a store let go of 50 MB at a
   time and then filled up again.

   So a store of canvases that is full does two things:
     - it lets go of about as much as it has just taken on, no more;
     - what it lets go of comes here, and its next canvas comes from here:
       the total does not move at all, and the graphics card has nothing to
       allocate either.

     get(w, h)   { cv, g }: a clear canvas and its 2d context, as new
     put(cv, g)  done with it. (What was drawn from it this frame stays
                 right: the browser keeps the old picture for that.)

   What nobody asks for again is freed after a few seconds.
   ═══════════════════════════════════════════════════════════════════ */
const CanvasPool = (() => {
  const mem = (typeof navigator !== 'undefined' && navigator.deviceMemory) || 8;
  const CAP = (mem >= 8 ? 48 : mem >= 4 ? 16 : 8) * 1048576;
  const KEEP_MS = 4000;
  const free = new Map();              // 'w,h' -> [{ cv, g, at }], the longest unused first
  let bytes = 0, timer = 0;
  const N = { made: 0, again: 0 };
  const size = cv => cv.width * cv.height * 4;
  function sweep() {
    timer = 0;
    const now = performance.now();
    for (const [k, l] of free) {
      while (l.length && now - l[0].at > KEEP_MS) { const o = l.shift(); bytes -= size(o.cv); o.cv.width = o.cv.height = 0; }
      if (!l.length) free.delete(k);
    }
    if (free.size) timer = setTimeout(sweep, 1000);
  }
  function get(w, h) {
    const l = free.get(w + ',' + h), o = l && l.pop();
    if (o) {
      bytes -= size(o.cv); N.again++;
      if (o.g.reset) o.g.reset(); else o.cv.width = w;   // (either clears it and its context's state)
      return { cv: o.cv, g: o.g };
    }
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h; N.made++;
    return { cv, g: cv.getContext('2d') };
  }
  function put(cv, g) {
    const b = size(cv);
    if (!b) return;
    if (bytes + b > CAP) { cv.width = cv.height = 0; return; }
    const k = cv.width + ',' + cv.height;
    let l = free.get(k);
    if (!l) free.set(k, l = []);
    l.push({ cv, g, at: performance.now() });
    bytes += b;
    if (!timer) timer = setTimeout(sweep, KEEP_MS);
  }
  return { get, put, stats: () => ({ mb: Math.round(bytes / 1048576), kinds: free.size, ...N }) };
})();
