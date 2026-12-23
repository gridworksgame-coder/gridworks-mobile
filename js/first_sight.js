/* ═══════════════════════════════════════════════════════════════════
   FIRST SIGHT (2026-12-23)
   The pictures of the buildings round the view, asked for before they come
   on screen.

   A building is drawn the first time only once every picture it uses is in
   (ArtHold, render_main_loop.js); until then it is held back. In a first
   pan over a town most buildings came on screen with their pictures still
   to be fetched: they were held back a moment (in late at the screen's
   edge), and each kind of building was dry-run in the frame, 1.5-2 ms each,
   a few hundred in a pass. Here one building of each kind round the view is
   dry-run ahead instead (ArtHold.ahead), nearest first: that asks for its
   pictures, and once they are in a second dry run passes the kind, so the
   pan draws every building of it at once. (A kind is its type, subtype,
   business name and turn: ArtHold.kindOf.) Pierce City, a fast pan right
   after loading: every kind on its way done like this by hand first, 21 ->
   24 fps; done by this, 15 s at rest after the load, 20-22 -> 22 (~120
   kinds round the view). After only 4 s nothing shows: the sprites the load
   left in ArtMips' hands take ~3 s to come in, and they go first.

   Only while the camera isn't moving fast, in three kinds of time:
     behind the load screen, while its frames settle (LoadScreen.stage 3):
       LOAD_MS of each frame. The world is in by then, and those frames
       only have to come in under 150 ms. It doesn't wait for these
       pictures, only for the ones its own frames want (ArtLoad.needAt),
       and they are asked for first (see `room`)
     the browser's idle time (requestIdleCallback): later in a session the
       page sits idle ~15 ms of a frame at rest in Pierce City (the graphics
       process holds the frame), as many dry runs as fit
     SpareTime: one dry run a turn. For the first seconds after a load,
       when the workers' answers keep the page busy between frames and idle
       time hardly comes (3-4 times a second)

   The map is walked in chunks (CH tiles a side), in rings round the one
   the view's centre is in, out to about two views each way. New pictures
   are asked for only while few are coming (ArtMips.waiting, ArtLoad.pending),
   so what the screen itself asks for never waits long behind them.
   ═══════════════════════════════════════════════════════════════════ */
const FirstSight = (() => {
  const CH = 24;                 // tiles a chunk side
  const ASKING = 12;             // kinds whose pictures are coming at once
  const QUEUE = 4;               // pictures ArtMips may have in hand before more are asked for
  const MIN_LEFT = 3;            // ms of idle time a dry run needs to start
  const REST = 300;              // ms since the camera last moved fast (Camera.snapped)
  const AGAIN = 20000;           // ms: a chunk looked at longer ago than this is looked at again
  const GIVE_UP = 10000;         // ms: a kind whose pictures haven't come by then is left to the screen
  const LOAD_MS = 6;             // ms of each frame behind the load screen
  const chunks = new Map();      // chunk id -> { at, l: a building of each kind not passed yet }
  const asking = [];             // [e, kind, since]
  const askingKinds = new Set();
  const st = { asked: 0, ok: 0, skip: 0, late: 0, load: 0, idle: 0, spare: 0, ms: 0 };
  let on = true, failed = false, moved = 0, cx = -1, cy = -1, ring = 0, ringAt = 0, free = 0, scans = 0;

  const isScenery = (e) => e.type === T.WATER || e.type === T.TREE || e.type === T.BUSH;
  const animT = () => (typeof GameLoop !== 'undefined' && GameLoop.animT ? GameLoop.animT() : 0) || 0;
  const drawOf = (e) => { const t = animT(); return () => _renderEntityAtNow(e, e.col * TILE, e.row * TILE, t); };
  // May a dry run start? (SpareTime's turn has one whatever the time.)
  const can = (dl) => { if (dl.timeRemaining() >= MIN_LEFT) return true; if (free > 0) { free--; return true; } return false; };
  const room = () => asking.length < ASKING
    && (typeof ArtMips === 'undefined' || ArtMips.waiting <= QUEUE)
    && (typeof ArtLoad === 'undefined' || ArtLoad.pending <= QUEUE);

  // A building of each kind in a chunk that hasn't passed yet.
  function look(i, j, now) {
    const id = j * 65536 + i;
    let c = chunks.get(id);
    if (c && now - c.at < AGAIN) return c.l;
    scans++;
    const seen = new Set(), l = [];
    const c0 = i * CH, r0 = j * CH, c1 = Math.min(COLS, c0 + CH), r1 = Math.min(ROWS, r0 + CH);
    for (let r = r0; r < r1; r++) for (let col = c0; col < c1; col++) {
      const e = GridManager.getEntity(col, r);
      if (!e || e.col !== col || e.row !== r || isScenery(e) || ArtHold.isOk(e)) continue;
      const k = ArtHold.kindOf(e);
      if (seen.has(k) || askingKinds.has(k)) continue;
      seen.add(k); l.push(e);
    }
    chunks.set(id, c = { at: now, l });
    return l;
  }
  function step(dl) {
    const now = performance.now();
    // The kinds whose pictures were coming: passed once they are in.
    for (let i = asking.length - 1; i >= 0; i--) {
      const [e, k, since] = asking[i];
      let r;
      if (now - since > GIVE_UP) { r = 'skip'; st.late++; }
      else if (ArtHold.coming(e)) continue;
      else { if (!can(dl)) return; r = ArtHold.ahead(e, drawOf(e)); if (r === 'wait') continue; }
      asking.splice(i, 1); askingKinds.delete(k);
      if (r === 'ok') st.ok++; else st.skip++;
    }
    if (!room()) return;
    // New ones, nearest first: rings of chunks round the view's centre.
    const z = Camera.zoom, W = innerWidth / z, H = innerHeight / z, U = CH * TILE;
    const i0 = Math.floor((Camera.x + W / 2) / U), j0 = Math.floor((Camera.y + H / 2) / U);
    if (i0 !== cx || j0 !== cy || now - ringAt > AGAIN) { cx = i0; cy = j0; ring = 0; ringAt = now; }
    const R = Math.min(16, Math.ceil(2 * Math.max(W, H) / U)), NX = Math.ceil(COLS / CH), NY = Math.ceil(ROWS / CH);
    for (; ring <= R; ring++) {
      for (let j = j0 - ring; j <= j0 + ring; j++) {
        if (j < 0 || j >= NY) continue;
        const edge = j === j0 - ring || j === j0 + ring;
        for (let i = i0 - ring; i <= i0 + ring; i += edge ? 1 : 2 * ring) {
          if (i < 0 || i >= NX) continue;
          if (dl.timeRemaining() <= 0 && (free <= 0 || scans >= 6)) return;   // (out of time: a few more chunks to find the one dry run)
          const l = look(i, j, now);
          while (l.length) {
            const e = l[l.length - 1], k = ArtHold.kindOf(e);
            if (askingKinds.has(k) || ArtHold.kindOk(e)) { l.pop(); continue; }
            if (!room() || !can(dl)) return;
            l.pop();
            const r = ArtHold.ahead(e, drawOf(e));
            st.asked++;
            if (r === 'wait') { asking.push([e, k, now]); askingKinds.add(k); }
            else if (r === 'ok') st.ok++; else st.skip++;
          }
        }
      }
    }
  }
  function ready() {
    if (!on || document.hidden || window.__gwShowcase) return false;
    if (typeof LoadScreen !== 'undefined' && LoadScreen.isOn()) return false;
    if (typeof ArtHold === 'undefined' || !ArtHold.ahead || typeof Camera === 'undefined' || typeof GridManager === 'undefined') return false;
    const now = performance.now();
    if (Camera.snapped) moved = now;
    return now - moved >= REST;
  }
  function run(dl, n) {
    const t0 = performance.now();
    free = n; scans = 0;
    try { step(dl); }
    catch (e) { if (!failed) { failed = true; console.error('[first sight]', e); } }
    free = 0;
    st.ms += performance.now() - t0;
  }
  function idle(dl) {
    requestIdleCallback(idle);
    if (dl.timeRemaining() < MIN_LEFT || !ready()) return;
    st.idle++;
    run(dl, 0);
  }
  if (typeof requestIdleCallback === 'function') requestIdleCallback(idle);
  // Behind the load screen: every frame while it is up (looked for every
  // 250 ms when it isn't).
  function loading() {
    if (typeof LoadScreen === 'undefined' || !LoadScreen.isOn()) { setTimeout(loading, 250); return; }
    requestAnimationFrame(loading);
    if (!on || window.__gwShowcase || LoadScreen.stage !== 3 || typeof ArtHold === 'undefined' || !ArtHold.ahead
        || typeof Camera === 'undefined' || typeof GridManager === 'undefined') return;
    const until = performance.now() + LOAD_MS;
    st.load++;
    run({ timeRemaining: () => until - performance.now() }, 0);
  }
  setTimeout(loading, 0);
  if (typeof SpareTime !== 'undefined') SpareTime.add('first sight', (until) => {
    if (!ready()) return false;
    st.spare++;
    run({ timeRemaining: () => until - performance.now() }, 1);
    return asking.length > 0 || ring <= 16;
  }, true);

  return {
    get on() { return on; }, set on(v) { on = !!v; },
    stats: () => ({ ...st, ms: Math.round(st.ms), waiting: asking.length, chunks: chunks.size, ring }),
  };
})();
