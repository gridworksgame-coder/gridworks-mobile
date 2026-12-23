/* ── Trees on properties follow the seasons (2026-12-17, Pierce) ──────────
   The family houses and the lots with tree layers have their garden trees
   baked into the rendered sprite, so they stayed summer green all year while
   the wild and park trees turned. scripts/property_tree_boxes.py finds the
   broadleaf canopies in each sprite (PROPERTY_TREE_BOXES, pixel boxes); here
   each one is laid over again, recoloured for the season, right after the
   sprite (or its tree layer) is drawn.

   Each canopy goes through the same states as a wild tree (_seasonState in
   render_world_civic.js: green, autumn in one of three colourways, bare,
   blossom), on its own cue (from the property's tile and which canopy it
   is), cross-faded like the wild ones (_seasonLayers). The overlay can only
   paint over the leaves, not take them away, so a bare crown is a dense
   grey-brown mass of twigs rather than see-through.

   A recoloured canopy is made once per sprite, canopy and look, and kept.
   It is made in a worker (BakeWorkers), all a building needs in one go: on
   the page each one had the whole sprite decoded and read back, in the frame
   the building came on screen. Until they are in, the building waits as it
   does for a sprite (ArtLoad.note). Where there are no workers they are made
   on the page. Reading the sprite's pixels throws under file:// (the canvas
   is tainted); then the trees just stay green. Evergreens (cypresses, firs)
   and hedges are not in the boxes, so they stay as they are. */
const PropertyTrees = (() => {
  // The recolouring itself, on a canopy's pixels. Its text also goes to the
  // workers: nothing from outside it.
  const core = () => {
  const AUT = [[214, 158, 40], [205, 104, 30], [170, 42, 30]];   // gold, amber, crimson
  const BLOSSOM = [[246, 190, 210], [250, 246, 240]];             // pink, white

  // Same test as leaf_mask() in scripts/property_tree_boxes.py.
  function _leaf(r, g, b, a) {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    return g >= r && g > b * 1.08 && mx > 25 && a > 40 && (mx - mn) / Math.max(mx, 1) > 0.22;
  }
  // Which pixels lie in rough texture: a crown is full of light and dark, a
  // lawn or roof garden under it is smooth and stays green. The light's
  // spread over 5x5, averaged over 7x7, at least 10 (leafy() in the script).
  function _boxMean(v, w, h, r) {
    const W = w + 1, S = new Float64Array(W * (h + 1)), o = new Float32Array(w * h);
    for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += v[y * w + x]; S[(y + 1) * W + x + 1] = S[y * W + x + 1] + row; } }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ya = Math.max(0, y - r), yb = Math.min(h, y + r + 1), xa = Math.max(0, x - r), xb = Math.min(w, x + r + 1);
      o[y * w + x] = (S[yb * W + xb] - S[ya * W + xb] - S[yb * W + xa] + S[ya * W + xa]) / ((yb - ya) * (xb - xa));
    }
    return o;
  }
  function _rough(d, w, h) {
    const n = w * h, l = new Float32Array(n), l2 = new Float32Array(n);
    for (let p = 0; p < n; p++) { const v = 0.3 * d[p * 4] + 0.59 * d[p * 4 + 1] + 0.11 * d[p * 4 + 2]; l[p] = v; l2[p] = v * v; }
    const mu = _boxMean(l, w, h, 2), mu2 = _boxMean(l2, w, h, 2), sd = new Float32Array(n);
    for (let p = 0; p < n; p++) sd[p] = Math.sqrt(Math.max(0, mu2[p] - mu[p] * mu[p]));
    const reg = _boxMean(sd, w, h, 3), out = new Uint8Array(n);
    for (let p = 0; p < n; p++) out[p] = reg[p] >= 10 ? 1 : 0;
    return out;
  }
  const _noise =(x, y) => ((Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 0) % 1000 / 1000;

  // d: the w x h pixels at (x0, y0) of the sprite, changed in place
  return (d, w, h, x0, y0, state, tint) => {
    const rough = _rough(d, w, h);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
      const r = d[i], gg = d[i + 1], b = d[i + 2];
      if (!rough[y * w + x] || !_leaf(r, gg, b, d[i + 3])) { d[i + 3] = 0; continue; }
      const lum = (0.3 * r + 0.59 * gg + 0.11 * b) / 255, n = _noise(x0 + x, y0 + y);
      let col, f;
      if (state === 1) {          // autumn: a colourway, a leaf in four of the next one
        col = AUT[n > 0.75 ? (tint + 1) % 3 : tint];
        f = Math.min(1.6, Math.max(0.25, lum * 2.2));
      } else if (state === 2) {   // bare: twigs, dark in the gaps, paler at the tips
        col = lum < 0.2 ? [52, 44, 38] : n < 0.5 ? [92, 78, 66] : [118, 106, 96];
        f = Math.min(1.25, Math.max(0.45, lum * 1.9));
      } else {                    // blossom: flowers over about half the leaves
        if (n <= 0.55 || lum <= 0.12) { d[i + 3] = 0; continue; }
        col = BLOSSOM[tint];
        f = Math.min(1.1, Math.max(0.6, 0.55 + lum * 1.2));
      }
      d[i] = Math.min(255, col[0] * f); d[i + 1] = Math.min(255, col[1] * f); d[i + 2] = Math.min(255, col[2] * f);
    }
  };
  };
  let recolour = null;
  const patches = new Map();   // name|box|state|tint -> bitmap or canvas (or null: can't be read)
  let failed = false;

  function _make(im, box, state, tint) {
    if (failed || typeof document === 'undefined') return null;
    const [x0, y0, x1, y1] = box, w = x1 - x0, h = y1 - y0;
    if (w <= 0 || h <= 0) return null;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(im, x0, y0, w, h, 0, 0, w, h);
    let id;
    try { id = g.getImageData(0, 0, w, h); } catch (_e) { failed = true; return null; }
    (recolour || (recolour = core()))(id.data, w, h, x0, y0, state, tint);
    g.putImageData(id, 0, 0);
    return c;
  }

  // ── In the worker ──────────────────────────────────────────────────
  // Everything asked of one sprite in a frame goes in one job: it has the
  // sprite decoded once. null for an answer: it couldn't be read there.
  if (typeof BakeWorkers !== 'undefined') BakeWorkers.add('canopies', `(() => { const R = (${core})(); return async (m) => {
    let im;
    try { const r = await fetch(m.url); if (!r.ok) return [null]; im = await createImageBitmap(await r.blob()); } catch (e) { return [null]; }
    if (im.width !== m.w || im.height !== m.h) { im.close(); return [null]; }
    const out = [];
    for (const [x0, y0, x1, y1, state, tint] of m.list) {
      const w = x1 - x0, h = y1 - y0, c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(im, x0, y0, w, h, 0, 0, w, h);
      const id = g.getImageData(0, 0, w, h);
      R(id.data, w, h, x0, y0, state, tint);
      g.putImageData(id, 0, 0);
      out.push(onCard(c.transferToImageBitmap()));
    }
    im.close();
    return [out, out.slice()];
  }; })()`);
  const asks = new Map();      // name -> { im, tok, list, keys } being gathered
  const coming = new Map();    // key -> the token of the job that is making it
  let pageOnly = typeof location === 'undefined' || location.protocol === 'file:' || typeof BakeWorkers === 'undefined';
  function _send() {
    for (const [name, a] of [...asks]) {
      const done = (r) => {
        if (!r) pageOnly = true;                       // made on the page from here on, as they are drawn
        for (let i = 0; i < a.keys.length; i++) { coming.delete(a.keys[i]); if (r) patches.set(a.keys[i], r[i]); }
        a.tok._artLoading = false;
        if (typeof ArtLoad !== 'undefined') ArtLoad.bump(!!a.tok._artNeeded);
      };
      if (!BakeWorkers.ready()) {
        if (BakeWorkers.coming()) { setTimeout(_send, 30); return; }
        asks.delete(name); done(null); continue;
      }
      asks.delete(name);
      if (!BakeWorkers.ask('canopies', { url: a.im.currentSrc || a.im.src, w: a.im.naturalWidth, h: a.im.naturalHeight, list: a.list }, null, done)) done(null);
    }
  }
  function _ask(name, im, key, box, state, tint) {
    let tok = coming.get(key);
    if (!tok) {
      let a = asks.get(name);
      if (!a) { if (!asks.size) setTimeout(_send, 0); asks.set(name, a = { im, tok: { _artLoading: true }, list: [], keys: [] }); }
      a.list.push([...box, state, tint]); a.keys.push(key);
      coming.set(key, tok = a.tok);
    }
    if (typeof ArtLoad !== 'undefined') ArtLoad.note([tok]);
    return null;
  }

  // `cpu`: drawn into a canvas that is read back (an icon). One made there
  // for it, as a bitmap on the graphics card would be fetched back each time.
  function _patch(name, im, k, box, state, tint, cpu) {
    const key = (cpu ? 'cpu|' : '') + name + '|' + k + '|' + state + '|' + tint;
    const have = patches.get(key);
    if (have !== undefined) return have;
    if (!cpu && !pageOnly && box[2] > box[0] && box[3] > box[1]) return _ask(name, im, key, box, state, tint);
    const c = _make(im, box, state, tint);
    if (failed) return null;
    patches.set(key, c);
    return c;
  }

  // After `im` (sprite `name`) was drawn at (dx, dy, dw, dh): lays its
  // canopies over in their seasonal look. `e` holds the cross-fades; col/row
  // pick each canopy's cue.
  function over(g, e, name, im, dx, dy, dw, dh, col, row) {
    if (failed || typeof PROPERTY_TREE_BOXES === 'undefined' || typeof _seasonState !== 'function') return;
    const boxes = PROPERTY_TREE_BOXES[name];
    if (!boxes || !im || !im.naturalWidth) return;
    const sx = dw / im.naturalWidth, sy = dh / im.naturalHeight;
    let vis = e._ptVis;
    if (!vis || vis.name !== name) vis = e._ptVis = { name, b: [] };
    const a0 = g.globalAlpha, cpu = typeof ctxIsCpu === 'function' && ctxIsCpu(g);
    for (let k = 0; k < boxes.length; k++) {
      const st = _seasonState(col + 101 * k + 7, row + 59 * k + 3, false);
      const v = vis.b[k] || (vis.b[k] = {});
      const looks = _seasonLayers(v, st);
      if (looks.length === 1 && looks[0][0].state === 0) continue;   // in leaf: the sprite as it is
      const box = boxes[k];
      // In a fade ([[old, 1-k], [new, k]]) the new look goes over the old at
      // k; summer is the sprite itself, so an old look other than summer is
      // laid at full under it, and from or to summer only the other is laid.
      const both = looks.length === 2 && looks[0][0].state !== 0 && looks[1][0].state !== 0;
      for (let j = 0; j < looks.length; j++) {
        const [ls, w] = looks[j];
        if (ls.state === 0) continue;
        const p = _patch(name, im, k, box, ls.state, ls.tint, cpu);
        if (!p) continue;
        g.globalAlpha = a0 * (both && j === 0 ? 1 : w);
        g.drawImage(p, dx + box[0] * sx, dy + box[1] * sy, (box[2] - box[0]) * sx, (box[3] - box[1]) * sy);
      }
    }
    g.globalAlpha = a0;
  }

  return { over, get failed() { return failed; } };
})();
