/* ═══════════════════════════════════════════════════════════════════
   SPARE TIME (2026-12-22)
   Work that can be done before it is needed, a little at a time, in the
   part of a frame nothing else wants: ground painted round the view
   (ground_tiles.js), building bitmaps made ready off screen. A fast pan
   then finds it done instead of doing it all in the frames that can least
   afford it.

     SpareTime.add(name, step, still)
                                 step(until) works until performance.now()
                                 passes `until` and returns true if there is
                                 more to do. Asked in the order added. `still`:
                                 only while the camera rests (work that isn't
                                 for what the pan is about to show, and keeps
                                 the graphics card or a worker busy)
     SpareTime.run(start)        once a frame, after the drawing
                                 (game_loop.js); `start` is when it began

   A frame that is done early gives up to MOST ms. One that is not still
   gives a small step now and then (EVERY frames), or a city too heavy for
   the frame rate would never get anything ready.
   ═══════════════════════════════════════════════════════════════════ */
const SpareTime = (() => {
  const EARLY = 10, MOST = 4, EVERY = 3, LEAST = 1;   // ms, ms, frames, ms
  const REST = 300;                                   // ms since the camera last moved fast (Camera.snapped)
  const jobs = [];
  let waited = 0, ran = 0, ms = 0, moved = 0;
  return {
    on: true,
    add(name, step, still = false) { jobs.push([name, step, false, still]); },
    run(start) {
      if (!this.on || !jobs.length || window.__gwShowcaseNoBake) return;
      const t0 = performance.now(), used = t0 - start;
      if (Camera.snapped) moved = t0;
      let until;
      if (used < EARLY) until = t0 + Math.min(MOST, EARLY + 2 - used);
      else if (++waited >= EVERY) until = t0 + LEAST;
      else return;
      waited = 0;
      for (const j of jobs) {
        if (performance.now() >= until) break;
        if (j[3] && t0 - moved < REST) continue;
        try { j[1](until); }
        catch (e) { if (!j[2]) { j[2] = true; console.error('[spare time]', j[0], e); } }
      }
      const d = performance.now() - t0;
      ran++; ms += d;
      PerfMonitor.record('Spare time', d);
    },
    stats: () => ({ jobs: jobs.map(j => j[0]), ran, ms: Math.round(ms) }),
  };
})();
