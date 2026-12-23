/* ═══════════════════════════════════════════════════════════════════
   ASYNC PIXELS (2026-12-21)
   Reads a canvas's pixels without making the page wait for them.

   Two measurers drew a building into a scratch canvas and read it back
   with getImageData in the middle of a frame: WireReach (where a cable
   meets a building, render_grid_electric.js) and BuildingSpriteCache's
   _measured (how far a building's picture reaches, render_main_loop.js).
   On a CPU canvas the read-back waits while every bitmap the art is drawn
   from comes back from the GPU, or a big sprite is decoded again on the
   CPU: ~30 ms a cable measurement (one a frame while panning: ~10 fps on
   Pierce City) and up to 0.7 s for one house picture.

   Here the caller draws into an ordinary (GPU) canvas, read() snapshots it
   with createImageBitmap (no wait: the copy stays on the GPU) and a worker
   reads the pixels; done() is called a frame or two later. The canvas can
   be cleared and reused as soon as read() returns.

     AsyncPixels.ready()          true once the worker has shown it can
                                  read pixels (Worker, OffscreenCanvas with
                                  a 2d context, createImageBitmap); false
                                  until then and for good if it can't
     AsyncPixels.coming()         true while the worker is on its way: a
                                  caller that can wait a frame or two does,
                                  rather than read pixels back itself. It
                                  is started with the page, so it is up
                                  before there is a world to draw
     AsyncPixels.inFlight         reads not yet answered
     AsyncPixels.read(cv, w, h, job, done)   false if it couldn't start
       job { kind: 'min2' }       w x h holds two pictures side by side:
                                  done(Uint8Array (w/2) x h of the lower
                                  alpha of the two at each pixel)
       job { kind: 'bbox', thr }  done([x0, y0, x1, y1, sum]) of the pixels
                                  with alpha > thr (sum: every pixel's
                                  alpha added up), or done(false) if none
       job { kind: 'png' }        done(Blob) of the w x h picture as a PNG,
                                  encoded in the worker
     done(null) on any failure (tainted canvas, worker error).

   No answer within TIMEOUT_MS counts as a failure (done(null)), and after
   GIVE_UP of those, or a worker error, it is off for the session: ready()
   false, every caller back on the old in-frame read-back, slower but sure.
   Only time the page was free to hear the answer counts (_patient): a
   timer that fires late because the page was busy is set again instead.
   (2026-12-22: Pierce City's load keeps the page busy for seconds right
   after the first read, the 10 s wait for the worker's hello ran out behind
   it, and the worker was off for every session on that city: every cable
   end and picture reach measured in the frame again, ~2 ms a frame of
   read-backs on a pan.)
   (Pierce, 2026-12-21: on another PC 0.9.68's world froze while the UI
   ran. A kind of building waiting on its answer is drawn live, not from
   its bitmap, and an answer that never came left a whole city drawn live
   every frame, seconds a frame.)
   ═══════════════════════════════════════════════════════════════════ */
const AsyncPixels = (() => {
  let ok = null, worker = null, seq = 0, inFlight = 0, late = 0;
  const waiters = new Map();
  const TIMEOUT_MS = 2000, GIVE_UP = 3;
  // fn after ms of the page being free: a timer that fires LATE_MS or more
  // past its time found the page busy (a load, a long frame), and an answer
  // that arrived meanwhile may be queued right behind it, so it is set
  // again, up to RETRIES times, before fn is called. Returns a cancel.
  const LATE_MS = 250, RETRIES = 6;
  function _patient(ms, fn) {
    let id = 0, n = 0;
    const arm = (wait) => {
      const due = performance.now() + wait;
      id = setTimeout(() => {
        if (performance.now() - due > LATE_MS && n++ < RETRIES) { arm(Math.min(wait, 500)); return; }
        fn();
      }, wait);
    };
    arm(ms);
    return () => clearTimeout(id);
  }
  // Off for good: every read still waiting fails now.
  function _off() {
    ok = false;
    try { if (worker) worker.terminate(); } catch (_e) { /* gone already */ }
    worker = null;
    for (const id of [...waiters.keys()]) _finish(id, null);
  }
  const SRC = `
let cv = null, cx = null;
try {
  const t = new OffscreenCanvas(2, 2).getContext('2d', { willReadFrequently: true });
  t.fillRect(0, 0, 1, 1);
  postMessage({ hello: t.getImageData(0, 0, 1, 1).data[3] === 255 });
} catch (e) { postMessage({ hello: false }); }
onmessage = async (ev) => {
  const m = ev.data, w = m.w, h = m.h;
  let out = null;
  try {
    if (m.kind === 'png') {
      const pc = new OffscreenCanvas(w, h);
      pc.getContext('2d').drawImage(m.bm, 0, 0);
      m.bm.close();
      out = await pc.convertToBlob({ type: 'image/png' });
      postMessage({ id: m.id, out });
      return;
    }
    if (!cv || cv.width < w || cv.height < h) {
      cv = new OffscreenCanvas(Math.max(w, cv ? cv.width : 0), Math.max(h, cv ? cv.height : 0));
      cx = cv.getContext('2d', { willReadFrequently: true });
    }
    cx.clearRect(0, 0, cv.width, cv.height);
    cx.drawImage(m.bm, 0, 0);
    m.bm.close();
    const d = cx.getImageData(0, 0, w, h).data;
    if (m.kind === 'min2') {
      const hw = w >> 1, a = new Uint8Array(hw * h);
      for (let y = 0; y < h; y++) for (let x = 0, r = y * w * 4 + 3, o = y * hw; x < hw; x++, r += 4) {
        const p = d[r], q = d[r + hw * 4]; a[o + x] = q < p ? q : p;
      }
      out = a;
    } else {
      const t = m.thr || 0; let x0 = w, x1 = -1, y0 = h, y1 = -1, sum = 0;
      for (let y = 0; y < h; y++) for (let x = 0, i = y * w * 4 + 3; x < w; x++, i += 4) { const a = d[i]; sum += a; if (a > t) {
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      } }
      out = x1 >= 0 ? [x0, y0, x1, y1, sum] : false;
    }
  } catch (e) { out = null; cv = null; }   // a tainted canvas stays tainted: start a fresh one
  postMessage({ id: m.id, out }, out && out.buffer ? [out.buffer] : []);
};`;
  function _finish(id, out) {
    const w = waiters.get(id);
    if (!w) return;
    waiters.delete(id);
    w.cancel();
    const f = w.done;
    inFlight = Math.max(0, inFlight - 1);
    try { f(out); } catch (e) { console.error(e); }
  }
  function ready() {
    if (ok !== null) return ok === true;
    ok = false;
    try {
      if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap !== 'function') return false;
      // A blob worker, so it also runs from app:// and file://.
      worker = new Worker(URL.createObjectURL(new Blob([SRC], { type: 'text/javascript' })));
      worker.onmessage = (ev) => {
        if ('hello' in ev.data) { if (ok === 'wait') { ok = ev.data.hello ? true : false; if (!ok) _off(); } return; }
        _finish(ev.data.id, ev.data.out);
      };
      worker.onerror = () => _off();
      ok = 'wait';
      // A worker that never says hello: the old way for good.
      _patient(10000, () => { if (ok === 'wait') _off(); });
    } catch (_e) { ok = false; }
    return false;
  }
  function read(cv, w, h, job, done) {
    if (!ready() || !(w > 0) || !(h > 0)) return false;
    let p;
    try { p = createImageBitmap(cv, 0, 0, w, h); } catch (_e) { return false; }
    const id = ++seq;
    inFlight++;
    const cancel = _patient(TIMEOUT_MS, () => {
      if (!waiters.has(id)) return;
      _finish(id, null);
      if (++late >= GIVE_UP) _off();
    });
    waiters.set(id, { done, cancel });
    p.then(bm => {
      if (ok !== true || !waiters.has(id)) { bm.close(); _finish(id, null); return; }
      try { worker.postMessage({ id, bm, w, h, kind: job.kind, thr: job.thr }, [bm]); }
      catch (_e) { try { bm.close(); } catch (_e2) { /* closed */ } _finish(id, null); }
    }, () => _finish(id, null));
    return true;
  }
  // Started here, not by the first caller: that was the first frame of a
  // loaded city, which then measured every building on screen the old way
  // (10 of the 18 seconds Pierce City took to load, 2026-12-22).
  ready();
  return { ready, read, coming: () => ok === 'wait', get inFlight() { return inFlight; }, get state() { return ok; }, _off };
})();
