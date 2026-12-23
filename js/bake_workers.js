/* ═══════════════════════════════════════════════════════════════════
   BAKE WORKERS (2026-12-22)
   Pictures made away from the page.

   A fast pan brings new ground on screen every frame, and whatever has to
   be worked out for it pixel by pixel (lakes, meadow flowers, the clouds'
   shadows) came out of the frame. It is made here instead, in a few
   workers shared by everything that wants some:

     BakeWorkers.add(name, src)   at load: `src` is the text of an
                                  expression giving the function that does the
                                  work, (msg) => [answer, transfer] or a
                                  promise of it. It runs in the workers, so
                                  it can use nothing from outside itself but
                                  onCard(bitmap): the same bitmap, put on the
                                  graphics card there. Handed over as plain
                                  pixels it is uploaded by the page when it
                                  is first drawn (1.1 ms for 512 x 512).
     BakeWorkers.ready()          true once the workers are up. False until
                                  then, and for good if this browser can't:
                                  the caller then does the work on the page.
     BakeWorkers.coming()         true while they are starting
     BakeWorkers.count()          how many there are
     BakeWorkers.ask(name, msg, transfer, done, at)
                                  done(answer) when it is made, done(null)
                                  if it failed. False if it couldn't start.
                                  at: which worker (0 to count() - 1), for
                                  work that keeps something there; else
                                  the one with the least in hand.

   A worker error, or one that never answers, turns them off for the
   session: everything waiting gets null, everyone is back on the page.
   ═══════════════════════════════════════════════════════════════════ */
const BakeWorkers = (() => {
  const jobs = {};               // name -> source
  const list = [];               // { w, n: asked and not answered }
  const waiting = new Map();     // id -> { k, done, ticks }
  let state = null;              // null: not started, 'wait', true, false: not here
  let seq = 0, watch = 0;
  function off(why) {
    if (why) console.warn('[bake workers] off:', why);
    state = false;
    clearInterval(watch);
    for (const k of list) { try { k.w.terminate(); } catch (_e) { /* gone */ } }
    list.length = 0;
    const l = [...waiting.values()];
    waiting.clear();
    for (const a of l) a.done(null);
  }
  function start() {
    state = false;
    if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap !== 'function') return;
    try {
      const src = `const onCard = (bm) => { try { const c = new OffscreenCanvas(bm.width, bm.height), g = c.getContext('2d'); if (!g) return bm;
  g.globalCompositeOperation = 'copy'; g.drawImage(bm, 0, 0); const b = c.transferToImageBitmap(); bm.close(); return b; } catch (e) { return bm; } };
const J = { ${Object.entries(jobs).map(([n, s]) => JSON.stringify(n) + ': ' + s).join(',\n')} };
let f = false; try { f = 'filter' in new OffscreenCanvas(1, 1).getContext('2d'); } catch (e) {}
postMessage({ hello: true, filter: f });
onmessage = async (ev) => { const { id, name, msg } = ev.data;
  try { const [a, t] = await J[name](msg); postMessage({ id, a }, t || []); }
  catch (e) { postMessage({ id, err: name + ': ' + e }); }
};`;
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));   // a blob worker runs from app:// and file:// too
      const cores = navigator.hardwareConcurrency || 4;
      state = 'wait';
      for (let i = 0, n = cores >= 12 ? 3 : cores >= 6 ? 2 : 1; i < n; i++) {
        const k = { w: new Worker(url), n: 0 };
        k.w.onerror = (e) => off(e.message || 'worker error');
        k.w.onmessage = (ev) => {
          const m = ev.data;
          if (m.hello) {   // a blur has to come out as it does on the page
            if (m.filter !== ('filter' in CanvasRenderingContext2D.prototype)) off(); else if (state === 'wait') state = true;
            return;
          }
          const a = waiting.get(m.id);
          if (!a) return;
          waiting.delete(m.id); k.n--;
          if (m.err) { a.done(null); off(m.err); return; }
          a.done(m.a);
        };
        list.push(k);
      }
      // One that never answers. Counted in turns of this timer, so seconds
      // the page itself was busy (a load) don't count against it.
      watch = setInterval(() => { for (const a of waiting.values()) if (++a.ticks > 10) { off('no answer'); return; } }, 1000);
    } catch (e) { off(String(e)); }
  }
  return {
    add(name, src) { jobs[name] = src; },
    // (Not started before the page is in: every script has added its work by
    // then, and a picture can load before the scripts have.)
    ready() { if (state === null && document.readyState !== 'loading') start(); return state === true; },
    // On their way: worth waiting a moment for.
    coming: () => state === 'wait' || state === null,
    count: () => list.length,
    waiting: () => waiting.size,
    ask(name, msg, transfer, done, at) {
      if (!this.ready()) return false;
      let k = list[at] || list[0];
      if (!list[at]) for (const o of list) if (o.n < k.n) k = o;
      const id = ++seq;
      k.n++; waiting.set(id, { k, done, ticks: 0 });
      k.w.postMessage({ id, name, msg }, transfer || []);
      return true;
    },
  };
})();
