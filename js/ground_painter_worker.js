/* ═══════════════════════════════════════════════════════════════════
   GROUND PAINTER WORKER (2026-12-22)
   The ground painted away from the page. This file is the whole of a
   background thread; ground_painters.js starts them and says what to paint.

   It loads the game's own painter (render_core.js and the files it draws
   with), so a piece painted here is the piece the page would have painted:
   there is no second painter to keep up. What those files expect of a page
   (a document, pictures, storage) and of the running game (the map, zones,
   water, season) is stood in for here:

     the map     every job brings the tiles under it and round it as they
                 are at that moment (a patch), written into the real
                 GridManager; nothing here follows the map as it changes
     the zones   their outlines, and with the first job that touches one its
                 plan (_zoneGroundPlan) as the page has it, never worked out
                 here: it depends on what stood there when it was made. The
                 lots and set pieces come out of the plan, the same as there
     water, terrain, deposits, tracks, season   as the page has them

   A piece is painted in three parts (groundPart, render_core.js). The open
   land's wide fills go on a canvas on the graphics card, the whole piece at
   once: two thirds of the work on the processor, next to nothing there (its
   patches of round spots by WebGL, see `discs`: as canvas fills they were
   half of what a cell cost the card's thread). The roads, lots, gardens and
   props, thousands of small things that would keep that thread busy, go on a
   canvas of the processor's (willReadFrequently), which is then laid over the
   land in one go. The season's colours and flowers go over both, on the card
   again. A piece is only handed over once every picture in it is in.
   Zoomed out (0.4) a cell takes 5 ms here and 0.3 of the card's thread, where
   painting it on the page took 2 of the page's and 3 of the card's.

   A new file or a new outside thing the ground's drawing needs has to be
   added here too (FILES in ground_painters.js, the stand-ins below). The
   check: perf/ground_worker_check.js paints pieces both ways and compares.
   ═══════════════════════════════════════════════════════════════════ */
(() => {
  const noop = () => {};
  const getContext = OffscreenCanvas.prototype.getContext;
  OffscreenCanvas.prototype.getContext = function (kind, o) { return getContext.call(this, kind, kind === '2d' ? { ...o, willReadFrequently: true } : o); };
  const card = (w, h) => { const q = getContext.call(new OffscreenCanvas(w, h), '2d'); q._card = true; return q; };   // a canvas on the graphics card
  // What a piece is painted on has 16 bits a colour: at 8 the processor
  // rounds down at every see-through layer, and twenty of them come out a few
  // shades darker than on the card. (An old browser gives 8 all the same.)
  const DEEP = { colorType: 'float16' };

  // ── The page ──────────────────────────────────────────────────────
  let base = '', loading = 0, failed = null, wake = null, packs = null;
  const element = () => ({
    style: {}, dataset: {}, children: [], classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
    appendChild: noop, insertBefore: noop, remove: noop, append: noop, addEventListener: noop, removeEventListener: noop,
    setAttribute: noop, getAttribute: () => null, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }),
  });
  const canvas = () => { const c = new OffscreenCanvas(300, 150); c.style = {}; return c; };
  self.window = self;
  self.document = Object.assign(element(), {
    readyState: 'loading', hidden: false, body: element(), head: element(), documentElement: element(),
    createElement: t => t === 'canvas' ? canvas() : element(),
    getElementById: id => id === 'canvas' ? canvas() : null,
  });
  self.innerWidth = self.innerHeight = 64; self.devicePixelRatio = 1;
  self.requestAnimationFrame = noop; self.cancelAnimationFrame = noop;
  self.requestIdleCallback = fn => setTimeout(() => fn({ didTimeout: false, timeRemaining: () => 50 }), 0);
  self.HTMLCanvasElement = OffscreenCanvas;
  self.CanvasRenderingContext2D = OffscreenCanvasRenderingContext2D;
  const store = kept => ({ getItem: k => k in kept ? kept[k] : null, setItem: noop, removeItem: noop });

  // A picture: an <img> as the loaders know it, the bitmap in `_bm`.
  class Picture {
    constructor() { this._bm = null; this._src = ''; this._in = true; this._on = null; this.onload = this.onerror = null; }
    get src() { return this._src; }
    set src(v) { this._src = new URL(v, base).href; fetchPicture(this); }
    get currentSrc() { return this._src; }
    get complete() { return this._in; }
    get naturalWidth() { return this._bm ? this._bm.width : 0; }
    get naturalHeight() { return this._bm ? this._bm.height : 0; }
    get width() { return this._bm ? this._bm.width : 0; }
    get height() { return this._bm ? this._bm.height : 0; }
    addEventListener(t, fn) { (this._on = this._on || []).push([t, fn]); }
    removeEventListener(t, fn) { if (this._on) this._on = this._on.filter(o => o[0] !== t || o[1] !== fn); }
    decode() { return this._bm ? Promise.resolve() : Promise.reject(new Error('not in')); }
  }
  self.HTMLImageElement = self.Image = Picture;
  function tell(im, t) {
    const ev = { type: t, target: im };
    if (im['on' + t]) im['on' + t](ev);
    for (const [k, fn] of im._on ? [...im._on] : []) if (k === t) fn.call(im, ev);
  }
  async function fetchPicture(im) {
    const url = im._src;
    im._in = false; loading++;
    let bm = null;
    try { const b = await picBlob(url); if (b) bm = await createImageBitmap(b); } catch (_e) { /* no picture */ }
    if (im._src === url) {
      im._bm = bm; im._half = []; im._low = []; im._in = true;
      if (bm && bm.width * bm.height > SHEET_PX) sheets.set(url, bm);
      if (!bm) failed = failed || 'picture ' + url;
      try { tell(im, bm ? 'load' : 'error'); } catch (e) { failed = failed || url + ': ' + e; }
    }
    await null;                          // (what waits for decode() goes first)
    came();
  }
  function came() { if (!--loading && wake) { const w = wake; wake = null; w(); } }
  // A picture's bytes. The itch build keeps its pictures in packs, a file to
  // a sprite group (make_itch_zip.py), and the page's loader reads them out
  // of those: so does this, from the list the page sent (packs; null in
  // every other build, where they are files of their own).
  const packBlobs = new Map();
  function packOf(url) {
    try {
      const u = new URL(url), b = new URL(base);
      if (u.origin !== b.origin || !u.pathname.startsWith(b.pathname) || u.search) return null;
      return packs.files[decodeURIComponent(u.pathname.slice(b.pathname.length))] || null;
    } catch (_e) { return null; }
  }
  async function picBlob(url) {
    const f = packs && packOf(url);
    if (f) {
      const [p, at, n, type] = f;
      let pr = packBlobs.get(p);
      if (!pr) {
        pr = fetch(new URL('img/packs/' + packs.packs[p], base).href).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); });
        packBlobs.set(p, pr); pr.catch(() => packBlobs.delete(p));
      }
      return (await pr).slice(at, at + n, type);
    }
    const r = await fetch(url);
    return r.ok ? r.blob() : null;
  }
  const allIn = () => loading ? new Promise(res => { wake = res; }) : null;
  // Pictures drawn smaller than they are, as the page draws them:
  //  at 'low' smoothing from the picture as it is, but a whole one of some
  //   size from its ready copy (art_mips.js: 1/2, 1/4 or 1/8, the smallest no
  //   smaller than it is drawn, picked out of the whole one in one go);
  //  as a pattern from a copy of that kind too, halved step by step;
  //  at 'medium' and 'high' as the graphics card does it: two copies blended,
  //   each of them half of the one before (blend, below).
  const SHEET_PX = 1.5e6;                // from here on it is a sheet: only drawn in parts (cutSheet below)
  const MIPS_PX = 40000;                 // MIN_PX of art_mips.js
  const levelOf = (k, last) => { let L = 0; while (k <= 0.5 && L < last) { L++; k *= 2; } return L; };   // k: px it is drawn at to one of its own
  function ready(pic, k) {
    const L = levelOf(k, 3), bm = pic._bm;
    if (!L || bm.width * bm.height < MIPS_PX) return bm;
    let c = pic._low[L];
    if (!c) { c = pic._low[L] = new OffscreenCanvas(bm.width >> L, bm.height >> L); draw.call(c.getContext('2d'), bm, 0, 0, c.width, c.height); }
    return c;
  }
  const scratch = (w, h) => { const c = new OffscreenCanvas(Math.max(1, w), Math.max(1, h)); return c.getContext('2d', DEEP); };
  const half = (src, r) => { const g = scratch(r[2] >> 1, r[3] >> 1); draw.call(g, src, ...r, 0, 0, g.canvas.width, g.canvas.height); return g.canvas; }, all = c => [0, 0, c.width, c.height];
  function halved(pic, k) {
    const L = levelOf(k, 5), bm = pic._bm;
    if (!L) return bm;
    if (!pic._half[L]) {
      let c = bm; for (let i = 0; i < L; i++) c = half(c, all(c));
      const o = pic._half[L] = new OffscreenCanvas(c.width, c.height); draw.call(o.getContext('2d'), c, 0, 0);
    }
    return pic._half[L];
  }
  // What the page has its bake workers do is done here on the spot. A prop
  // cut out of its sheet stays where it is (_at), its small copies are its own.
  const sheets = new Map();
  self.BakeWorkers = {
    add: noop, ready: () => true, coming: () => false,
    ask(name, m, _move, done) {
      if (name === 'filterPic') {
        (async () => {
          const b = await createImageBitmap(await picBlob(m.url)), c = new OffscreenCanvas(b.width, b.height), g = c.getContext('2d');
          g.filter = m.filter; g.drawImage(b, 0, 0); b.close();
          return c.convertToBlob({ type: 'image/png' });
        })().then(done, () => done(null));
        return true;
      }
      const bm = name === 'cutSheet' && sheets.get(m.url);
      if (!bm) return false;
      const kx = bm.width / m.W, ky = bm.height / m.H;
      done(m.rects.map(([x, y, w, h]) => {
        const x0 = Math.floor(x * kx), y0 = Math.floor(y * ky);
        return { _bm: bm, _at: [x0, y0, Math.ceil((x + w) * kx) - x0, Math.ceil((y + h) * ky) - y0] };
      }));
      return true;
    },
  };
  // The two copies for scale k in one picture, kept for the next time: which
  // two, and how much of each, is how often k halves it less 0.475 (the card
  // leans to the sharp side), to a sixteenth.
  const blends = new Map(), BLEND_MB = 32;
  let blendPx = 0, ids = 0;
  function blend(who, im, at, k) {
    const l = Math.round((-Math.log2(k) - 0.475) * 16) / 16;
    if (!(l > 0)) return null;
    const key = (who._id || (who._id = ++ids)) + ':' + who._rev + ':' + l;
    let c = blends.get(key);
    if (c) { blends.delete(key); blends.set(key, c); return c; }
    let L = Math.floor(l), a = im, r = at;
    const f = l - L;
    while (L-- > 0) { a = half(a, r); r = all(a); }
    const g = scratch(r[2], r[3]);
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 1 - f; draw.call(g, a, ...r, 0, 0, r[2], r[3]);
    if (f > 0) { const b = half(a, r); g.globalAlpha = f; draw.call(g, b, ...all(b), 0, 0, r[2], r[3]); }
    c = new OffscreenCanvas(r[2], r[3]);
    draw.call(c.getContext('2d'), g.canvas, 0, 0);
    blends.set(key, c); blendPx += r[2] * r[3];
    for (const [o, q] of blends) { if (blendPx < BLEND_MB * 262144) break; blends.delete(o); blendPx -= q.width * q.height; }
    return c;
  }
  const G2 = OffscreenCanvasRenderingContext2D.prototype, draw = G2.drawImage, tiled = G2.createPattern;
  // What is drawn on the card again and again is put there once.
  function toCard(im) { const q = card(im.width, im.height); q.globalCompositeOperation = 'copy'; draw.call(q, im, 0, 0); return q.canvas.transferToImageBitmap(); }
  const onCard = new WeakMap();          // canvas -> { rev, bm }
  function cardOf(im) {
    let k = onCard.get(im);
    if (!k || k.rev !== im._rev) { if (k) k.bm.close(); onCard.set(im, k = { rev: im._rev, bm: toCard(im) }); }
    return k.bm;
  }
  G2.drawImage = function (im, a, b, c, d, e, f, g, h) {
    // (A canvas says which picture it holds in _rev; of one that doesn't,
    // nothing is kept.)
    const n = arguments.length, who = im;
    if (this._card) discs.flush(this);
    if (this._card) im = who._bm !== undefined ? who._bm : who._rev !== undefined ? cardOf(who) : who;
    else if (who._bm !== undefined || who._rev !== undefined) {
      if (who._bm !== undefined && !(im = who._bm)) return;
      const at = who._at || [0, 0, im.width, im.height], how = this.imageSmoothingQuality, W = at[2], H = at[3], m = this.getTransform();
      if (n < 6) { e = a; f = b; g = n > 3 ? c : W; h = n > 3 ? d : H; a = b = 0; c = W; d = H; }
      const k = Math.min(Math.hypot(m.a, m.b) * Math.abs(g / c), Math.hypot(m.c, m.d) * Math.abs(h / d));
      let s = null;
      if (k < 1) s = how !== 'low' ? (W * H <= SHEET_PX ? blend(who, im, at, k) : null) : n < 6 && who._low ? ready(who, k) : null;
      if (k < 1 && how !== 'low') this.imageSmoothingQuality = 'low';
      if (s) { const q = s.width / W, r = s.height / H; draw.call(this, s, a * q, b * r, c * q, d * r, e, f, g, h); }
      else draw.call(this, im, at[0] + a, at[1] + b, c, d, e, f, g, h);
      this.imageSmoothingQuality = how;
      return;
    }
    if (n > 5) draw.call(this, im, a, b, c, d, e, f, g, h); else if (n > 3) draw.call(this, im, a, b, c, d); else draw.call(this, im, a, b);
  };
  // A pattern keeps its picture, and how it was laid; which copy to fill from
  // shows once it is used.
  // (Laid straight, a pattern takes a quicker way that rounds down too. So
  // each is turned, by nothing one could see.)
  const TURN = 1e-9;
  G2.createPattern = function (im, how) {
    if (!im || im._bm === undefined) { const p = tiled.call(this, im, how); if (p) { p._cv = im; p._how = how; p.setTransform(new DOMMatrix()); } return p; }
    if (!im._bm) return null;
    const p = tiled.call(this, im._bm, how);
    p._pic = im; p._how = how; p._as = []; p.setTransform(new DOMMatrix());
    return p;
  };
  const turned = CanvasPattern.prototype.setTransform;
  CanvasPattern.prototype.setTransform = function (m) { m = DOMMatrix.fromMatrix(m); this._m = m; this._as = []; this._onCard = null; turned.call(this, m.b || m.c ? m : new DOMMatrix([m.a, TURN * m.a, 0, m.d, m.e, m.f])); };
  function patternFor(g, p) {
    const m = g.getTransform(), q = p._m, s = halved(p._pic, Math.hypot(m.a, m.b) * Math.hypot(q.a, q.b));
    if (s === p._pic._bm) return p;
    let c = p._as.find(o => o.s === s);
    if (!c) { p._as.push(c = { s, p: tiled.call(g, s, p._how) }); c.p.setTransform(q.scale(p._pic._bm.width / s.width, p._pic._bm.height / s.height)); }
    return c.p;
  }
  // (The canvas a pattern was made of is not drawn on again: every one of the
  // game's is made and left.)
  function cardPattern(p) {
    if (!p._onCard) turned.call(p._onCard = tiled.call(G0, toCard(p._cv || p._pic._bm), p._how), p._m);
    return p._onCard;
  }
  const G0 = card(1, 1);
  for (const n of ['fillStyle', 'strokeStyle']) {
    const { get, set } = Object.getOwnPropertyDescriptor(G2, n), ink = n === 'fillStyle';
    Object.defineProperty(G2, n, { configurable: true, enumerable: true, get, set(v) { if (ink && this._card) this._ink = v; set.call(this, !v || !v._how ? v : this._card ? cardPattern(v) : v._pic ? patternFor(this, v) : v); } });
  }

  // ── Patches of round spots ────────────────────────────────────────
  // Clover, straw, stony and withered patches, leaf litter, wet ground: each
  // is a few hundred circles filled as one shape, with a texture. The card's
  // thread works the outline of such a shape out on the processor, which was
  // three quarters of all the land cost it. So while the land is painted the
  // circles of a path are only noted (Path, below), and a run of such fills,
  // with the plain ones between them, goes to the card in one with WebGL: the
  // circles of each into a mask, the highest value winning, and its texture
  // through that. (No WebGL: they are filled as ever.)
  const discs = (() => {
    const run = [], MASKS = 4;           // the fills waiting: { d, m, ink, a }, d: x, y, r of each circle (null: all of it)
    let on = null, gl = null, cv = null, size = 0, off = false, one, many, buf, corners;
    let data = new Float32Array(3 * 2048);
    const masks = [], texs = new WeakMap();
    const VS = `#version 300 es
      in vec2 q; in vec3 c; uniform float S; out vec2 p; flat out float r;
      void main() { r = c.z; p = q * (r + 1.0); vec2 d = (c.xy + p) / S * 2.0 - 1.0; gl_Position = vec4(d.x, -d.y, 0.0, 1.0); }`;
    const FS = `#version 300 es
      precision highp float; in vec2 p; flat in float r; out vec4 o;
      void main() { o = vec4(clamp(r + 0.5 - length(p), 0.0, 1.0)); }`;
    const VS2 = `#version 300 es
      in vec2 q; void main() { gl_Position = vec4(q, 0.0, 1.0); }`;
    const FS2 = `#version 300 es
      precision highp float; uniform sampler2D tex, mask; uniform vec3 mu, mv; uniform vec4 ink, ch; uniform float S; uniform int how; out vec4 o;
      void main() {
        vec3 d = vec3(gl_FragCoord.x, S - gl_FragCoord.y, 1.0);
        o = (how & 1) != 0 ? texture(tex, vec2(dot(mu, d), dot(mv, d))) * ink.a : ink;
        if ((how & 2) != 0) o *= dot(texelFetch(mask, ivec2(gl_FragCoord.xy), 0), ch);
      }`;
    function program(v, f, names) {
      const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); }
      gl.bindAttribLocation(p, 0, 'q'); gl.bindAttribLocation(p, 1, 'c'); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('shader: ' + gl.getProgramInfoLog(p));
      const u = { p }; for (const n of names) u[n] = gl.getUniformLocation(p, n);
      return u;
    }
    function start(S) {
      off = true;
      try {
        cv = new OffscreenCanvas(S, S); size = S;
        gl = getContext.call(cv, 'webgl2', { alpha: true, antialias: false, depth: false, stencil: false });
        if (!gl) return;
        cv.addEventListener('webglcontextlost', () => { off = true; });
        many = program(VS, FS, ['S']); one = program(VS2, FS2, ['tex', 'mask', 'mu', 'mv', 'ink', 'ch', 'S', 'how']);
        corners = gl.createBuffer(); buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, corners); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.vertexAttribDivisor(1, 1);
        gl.enable(gl.BLEND); gl.viewport(0, 0, S, S);
        gl.useProgram(many.p); gl.uniform1f(many.S, S);
        gl.useProgram(one.p); gl.uniform1f(one.S, S); gl.uniform1i(one.tex, 0); gl.uniform1i(one.mask, 1);
        off = gl.getError() !== 0;
      } catch (e) { console.warn('[ground painter] no WebGL: ' + (e && e.message)); }
    }
    function texture(p) {                // (the canvas a pattern was made of is left as it is)
      let t = texs.get(p._cv);
      if (!t) {
        texs.set(p._cv, t = gl.createTexture()); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, p._cv);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      }
      return t;
    }
    function mask(i) {
      if (!masks[i]) {
        const t = gl.createTexture(), f = gl.createFramebuffer();
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, size, size);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
        masks[i] = { t, f };
      }
      return masks[i];
    }
    // rgb of a plain colour, 0..1, or null.
    const inks = new Map();
    function plain(v) {
      if (!inks.has(v)) { const q = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(v); inks.set(v, q ? [q[1] / 255, q[2] / 255, q[3] / 255, q[4] === undefined ? 1 : +q[4]] : null); }
      return inks.get(v);
    }
    function natively(g, o) {
      g.save(); g.setTransform(o.m); g.globalAlpha = o.a; g.fillStyle = o.ink;
      if (o.p) { o.p._real(); fill0.call(g, o.p); } else rect0.call(g, ...o.box);
      g.restore();
    }
    // One more fill of `g`'s: of a path's circles, or of the rectangle `box`
    // when that is all there is to see. False: not one for here.
    function add(g, p, box) {
      const ink = g._ink, S = g.canvas.width;
      if (groundPart !== 1 || !ink || g.globalCompositeOperation !== 'source-over') return false;
      if (off || !gl) { if (off || (start(S), off)) return false; }
      if (S !== size || !(ink._cv || typeof ink === 'string' && plain(ink))) return false;
      const m = g.getTransform();
      if (m.b || m.c || m.a !== m.d) return false;
      if (box && !(box[0] * m.a + m.e <= 0 && box[1] * m.d + m.f <= 0 && (box[0] + box[2]) * m.a + m.e >= S && (box[1] + box[3]) * m.d + m.f >= S)) return false;
      if (on !== g) flush(on);
      on = g; run.push({ d: p ? p._d : null, p, box, m, ink, a: g.globalAlpha });
      return true;
    }
    function flush(g) {
      if (!run.length || g !== on) return;
      const l = run.splice(0), S = size;
      on = null;
      if (gl.isContextLost()) { off = true; for (const o of l) natively(g, o); return; }
      // The circles that touch the piece, in px of it.
      let n = 0, masked = 0;
      for (const o of l) {
        if (!o.d) continue;
        const { d, m } = o; o.from = n;
        if (data.length < (n + d.length / 3) * 3) { const b = new Float32Array((n + d.length / 3) * 6); b.set(data.subarray(0, n * 3)); data = b; }
        for (let i = 0; i < d.length; i += 3) {
          const x = d[i] * m.a + m.e, y = d[i + 1] * m.d + m.f, r = d[i + 2] * m.a, e = r + 1;
          if (x + e < 0 || y + e < 0 || x - e > S || y - e > S) continue;
          data[n * 3] = x; data[n * 3 + 1] = y; data[n * 3 + 2] = r; n++;
        }
        if ((o.n = n - o.from) > 0) o.k = masked++;
      }
      gl.enableVertexAttribArray(1);
      if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * 3), gl.STREAM_DRAW); }
      gl.useProgram(many.p); gl.blendEquation(gl.MAX);
      let at = -1;
      for (const o of l) if (o.d && o.n) {
        const i = o.k / MASKS | 0;
        if (i !== at) { const k = mask(i); gl.bindFramebuffer(gl.FRAMEBUFFER, k.f); gl.colorMask(true, true, true, true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); at = i; }
        const c = o.k % MASKS;
        gl.colorMask(c === 0, c === 1, c === 2, c === 3);
        gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, o.from * 12);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, o.n);
      }
      gl.disableVertexAttribArray(1);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.colorMask(true, true, true, true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(one.p); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      let bound = -1;
      for (const o of l) {
        if (o.d && !o.n) continue;
        let how = 0;
        if (o.ink._cv) {
          // Where a pixel is in the texture: back through the page's
          // transform and the pattern's own. (Whole repeats taken off here,
          // while there are digits to spare.)
          const t = texture(o.ink), q = DOMMatrix.fromMatrix(o.m).multiply(o.ink._m).inverse(), W = o.ink._cv.width, H = o.ink._cv.height, u = q.e / W, v = q.f / H;
          gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
          gl.uniform3f(one.mu, q.a / W, q.c / W, u - Math.floor(u)); gl.uniform3f(one.mv, q.b / H, q.d / H, v - Math.floor(v));
          gl.uniform4f(one.ink, 0, 0, 0, o.a); how = 1;
        } else { const [r, g, b, a] = plain(o.ink), k = a * o.a; gl.uniform4f(one.ink, r * k, g * k, b * k, k); }
        if (o.d) {
          const i = o.k / MASKS | 0, c = o.k % MASKS; how |= 2;
          if (i !== bound) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, masks[i].t); bound = i; }
          gl.uniform4f(one.ch, c === 0, c === 1, c === 2, c === 3);
        }
        gl.uniform1i(one.how, how);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      const bm = cv.transferToImageBitmap();
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = false;
      draw.call(g, bm, 0, 0);
      g.restore(); bm.close();
    }
    return { add, flush, drop() { run.length = 0; on = null; }, stop() { off = true; }, get on() { return !!gl && !off; } };
  })();
  // A path that is nothing but whole circles so far keeps them as numbers
  // (`_d`), while the land is painted; it becomes a path when one is needed.
  const NativePath = self.Path2D, NP = NativePath.prototype;
  class Path extends NativePath {
    constructor(p) { if (p === undefined) super(); else { if (p._d) p._real(); super(p); } this._d = p === undefined && groundPart === 1 ? [] : null; this._to = null; }
    _real() {
      const d = this._d; this._d = null;
      for (let i = 0; i < d.length; i += 3) { NP.moveTo.call(this, d[i] + d[i + 2], d[i + 1]); NP.arc.call(this, d[i], d[i + 1], d[i + 2], 0, Math.PI * 2); }
      if (this._to) NP.moveTo.call(this, ...this._to);
    }
    moveTo(x, y) { if (this._d) this._to = [x, y]; else super.moveTo(x, y); }
    arc(x, y, r, a, b, c) {
      if (this._d) { if (a === 0 && b === Math.PI * 2 && !c) { this._d.push(x, y, r); this._to = null; return; } this._real(); }
      super.arc(x, y, r, a, b, !!c);
    }
    addPath(p, m) { if (this._d) this._real(); if (p._d) p._real(); if (m) super.addPath(p, m); else super.addPath(p); }
  }
  for (const n of ['lineTo', 'quadraticCurveTo', 'bezierCurveTo', 'arcTo', 'ellipse', 'rect', 'roundRect', 'closePath']) Path.prototype[n] = function (...a) { if (this._d) this._real(); return NP[n].apply(this, a); };
  self.Path2D = Path;
  const fill0 = G2.fill, rect0 = G2.fillRect;
  G2.fill = function (p, rule) {
    if (p && p._d) { if (this._card && rule !== 'evenodd' && discs.add(this, p, null)) return; p._real(); }
    if (this._card) discs.flush(this);
    if (p === undefined) fill0.call(this); else if (rule === undefined) fill0.call(this, p); else fill0.call(this, p, rule);
  };
  G2.fillRect = function (x, y, w, h) {
    if (this._card) { if (this._ink && this._ink._cv && discs.add(this, null, [x, y, w, h])) return; discs.flush(this); }
    rect0.call(this, x, y, w, h);
  };
  for (const n of ['stroke', 'clip', 'clearRect', 'strokeRect', 'fillText']) {
    const was = G2[n], cut = n === 'clip';
    G2[n] = function (...a) { if (this._card) { discs.flush(this); if (cut) this._cut = true; } if (a[0] && a[0]._d) a[0]._real(); return was.apply(this, a); };
  }
  // (The colour comes back with the rest; what waits under a clip is laid
  // before the clip goes.)
  const save0 = G2.save, back0 = G2.restore, reset0 = G2.reset;
  G2.save = function () { if (this._card) (this._kept || (this._kept = [])).push([this._ink, this._cut]); save0.call(this); };
  G2.restore = function () {
    if (this._card && this._kept && this._kept.length) { if (this._cut) discs.flush(this); [this._ink, this._cut] = this._kept.pop(); }
    back0.call(this);
  };
  G2.reset = function () { this._ink = null; this._cut = false; this._kept = null; reset0.call(this); };
  // Part 2 of a piece is painted on a clear canvas (`over`): a blend that needs
  // what is under it can't be, and breaks it off (paint).
  const NEEDS = {}, blendOf = Object.getOwnPropertyDescriptor(G2, 'globalCompositeOperation');
  let over = null;
  Object.defineProperty(G2, 'globalCompositeOperation', { configurable: true, enumerable: true, get: blendOf.get, set(v) { if (this === over && v !== 'source-over') throw NEEDS; blendOf.set.call(this, v); } });

  // ── The game ──────────────────────────────────────────────────────
  // What the page last sent of each part (take, below).
  let water = null, waterVer = -1, waterN = 0;
  let zones = { residential: [], commercial: [], industrial: [], government: [] }, zoneVer = -1, taken = [], gov = null;
  let deposits = new Map(), now = {}, season = null;
  const plans = new Map(), none = new Set();
  const at = (key, R) => key + ':' + R.minC + ',' + R.minR + ',' + R.maxC + ',' + R.maxR;
  class NoPlan extends Error { constructor(k) { super('no plan ' + k); this.need = k; } }

  self.ContractSystem = { isAway: () => false, siteSeason: () => null, siteBounds: () => null, getOffers: () => [] };
  self.Camera = { zoom: 1, x: 0, y: 0, screenToWorld: (x, y) => ({ x, y }) };
  self.GfxQuality = { level: () => now.gfx, weakGpu: false };
  self.CityInfo = { getCityName: () => now.city };
  self.WaterLook = { get enabled() { return now.waterLook; } };
  self.WaterSystem = {
    isWater: (c, r) => c >= 0 && r >= 0 && c < COLS && r < ROWS && water !== null && water[r * COLS + c] === 1,
    version: () => waterVer, mask: () => water,
    getWaterTiles: () => ({ size: waterN, *[Symbol.iterator]() { for (let i = 0; i < water.length; i++) if (water[i] === 1) yield i % COLS + ',' + ((i / COLS) | 0); } }),
  };
  self.ZoneSystem = {
    getVersion: () => zoneVer, getZoneRects: k => zones[k] || [], takenBoxes: () => taken, govZoneCentre: () => gov,
    getZoneAt(c, r) {
      for (const key in zones) { const l = zones[key]; for (let i = 0; i < l.length; i++) { const z = l[i]; if (c >= z.minC - 1 && c <= z.maxC + 1 && r >= z.minR - 1 && r <= z.maxR + 1) return { key, zone: z, index: i }; } }
      return null;
    },
  };

  function load(m) {
    base = m.base; packs = m.packs || null;
    self.sessionStorage = store(m.session); self.localStorage = store(m.local);
    for (const u of m.files) {
      try { importScripts(u); } catch (e) { throw new Error(u.replace(/.*\//, '') + ': ' + (e && e.message || e)); }
    }
    self.ctxIsCpu = () => true;
    smoothClips();
    self._zoneClearVeg = noop;
    self._zoneGroundPlan = (key, rect) => { const p = plans.get(at(key, rect)); if (!p) throw new NoPlan(at(key, rect)); return p; };
    GridManager.removeEntity = noop;     // (nothing is cleared away here: the page does that)
    EntityRegistry.getByType = t => deposits.get(t) || none;
    Seasons.foliage = () => season.fol; Seasons.ground = () => season.ground; Seasons.dormancy = () => season.dormancy;
    DayNight.darkness = () => now.dark;
    FrostSystem.ice = () => season.ice; FrostSystem.cover = () => season.cover;
    Object.defineProperty(FrostSystem, 'coverage', { configurable: true, get: () => season.cover });
  }

  // A stretch of the map as it is now: codes per tile and what they stand for
  // (patch, ground_painters.js). Plants and water are one thing each, however
  // many there are: nothing asks which tree it is.
  const BIG = 1024;
  let types = [], shared = [];
  function lay(p) {
    const { c0, r0, w, h, grid } = p, tiles = GridManager.tiles;
    const big = p.list.map(([type, col, row, width, height, fromRequest, commercialSubtype, houseWealthTier, isIndustrial]) => ({ type, col, row, width, height, fromRequest, commercialSubtype, houseWealthTier, isIndustrial }));
    for (let y = 0, i = 0; y < h; y++) {
      const row = tiles[r0 + y];
      for (let x = 0; x < w; x++, i++) {
        const k = grid[i];
        row[c0 + x] = !k ? null : k >= BIG ? big[k - BIG] : shared[k - 1] || { type: types[k - 1], col: c0 + x, row: r0 + y, width: 1, height: 1 };
      }
    }
  }

  function take(m) {
    if (m.water) { water = m.water.mask; waterVer = m.water.ver; waterN = m.water.n; }
    if (m.terrain) TerrainSystem.adopt(m.terrain.H, m.terrain.WD, m.terrain.ver);
    if (m.zones) { zones = m.zones.rects; zoneVer = m.zones.ver; gov = m.zones.gov; plans.clear(); }
    if (m.taken) taken = m.taken;
    if (m.deposits) {
      deposits = new Map();
      for (const [type, col, row, width, height] of m.deposits) { let s = deposits.get(type); if (!s) deposits.set(type, s = new Set()); s.add({ type, col, row, width, height }); }
    }
    if (m.routes) GroundCover.routes(m.routes);
    if (m.plans) for (const z of m.plans) { plans.set(z.at, z.plan); if (z.kits) ZoneSetPieces.kits(z.key, z.plan, z.kits); }
    if (m.types) { types = m.types; shared = types.map(t => t === T.TREE || t === T.BUSH || t === T.WATER ? { type: t, col: -1, row: -1, width: 1, height: 1 } : null); }
    if (m.now) now = m.now;
    if (m.season) season = m.season;
    if (m.patch) lay(m.patch);
  }

  // ── Painting ──────────────────────────────────────────────────────
  let cv = null, g = null, q = null;     // the processor's canvas and context; the card's
  // A job: cells of one tile of the ground (ground_tiles.js), a bit each.
  // ── Smooth cut-outs ───────────────────────────────────────────────
  // (clipTo and unclip of render_core.js.) A clip in a worker has jagged
  // edges. So what is drawn between the two may go anywhere in a box of
  // whole pixels round the path, and unclip then lays it and what was there
  // before together along the path, which a fill does smoothly. For a plain
  // box only the pixels its sides run through need that.
  const clips = [], spare = [], spareCard = [];
  function keep(i, g, x, y, w, h) {
    const l = g._card ? spareCard : spare;
    let k = l[i];
    if (!k || k.canvas.width < w || k.canvas.height < h) {
      const W = Math.max(w, 256, k ? k.canvas.width : 0), H = Math.max(h, 256, k ? k.canvas.height : 0);
      k = l[i] = g._card ? card(W, H) : new OffscreenCanvas(W, H).getContext('2d', DEEP); k.globalCompositeOperation = 'copy';
    }
    draw.call(k, g.canvas, x, y, w, h, 0, 0, w, h);
    return k.canvas;
  }
  function smoothClips() {
    clipTo = (g, path, x, y, w, h, rule) => {
      if (g._card) discs.flush(g);
      const m = g.getTransform(), cv = g.canvas, X = [], Y = [];
      for (const [px, py] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) { X.push(m.a * px + m.c * py + m.e); Y.push(m.b * px + m.d * py + m.f); }
      const l = Math.min(...X), t = Math.min(...Y), r = Math.max(...X), b = Math.max(...Y);
      if (!path && (m.b || m.c)) { path = new Path2D(); path.rect(x, y, w, h); }
      const x0 = Math.max(0, Math.floor(l + 0.01)), y0 = Math.max(0, Math.floor(t + 0.01)), x1 = Math.min(cv.width, Math.ceil(r - 0.01)), y1 = Math.min(cv.height, Math.ceil(b - 0.01)), i = clips.length * 2;
      const k = { path, rule: rule || 'nonzero', m, x: x0, y: y0, w: x1 - x0, h: y1 - y0, i, sides: [] };
      clips.push(k);
      g.save();
      if (k.w > 0 && k.h > 0) {
        // How much of the pixels along each side is outside (0 for a side
        // off the canvas, or right between two pixels).
        if (!path) for (const [o, ...s] of [[l - x0, x0, y0, 1, k.h], [t - y0, x0, y0, k.w, 1], [x1 - r, x1 - 1, y0, 1, k.h], [y1 - b, x0, y1 - 1, k.w, 1]]) if (o > 0.01 && o < 0.99) k.sides.push([o, ...s]);
        if (path || k.sides.length) k.old = keep(i, g, x0, y0, k.w, k.h);
      }
      g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); g.rect(x0, y0, Math.max(0, k.w), Math.max(0, k.h)); g.clip(); g.setTransform(m);
    };
    unclip = g => {
      if (g._card) discs.flush(g);
      const k = clips.pop();
      g.restore();
      if (!k.old) return;
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.imageSmoothingEnabled = false;
      const part = over; over = null;
      if (k.path) {
        const now = keep(k.i + 1, g, k.x, k.y, k.w, k.h), p = new Path2D(), f = tiled.call(g, now, 'no-repeat');
        p.addPath(k.path, k.m);
        turned.call(f, new DOMMatrix([1, 0, 0, 1, k.x, k.y]));
        g.clearRect(k.x, k.y, k.w, k.h);
        g.drawImage(k.old, 0, 0, k.w, k.h, k.x, k.y, k.w, k.h);
        g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.fill(p, k.rule);
        g.globalCompositeOperation = 'lighter'; g.fillStyle = f; g.fill(p, k.rule);
      } else for (const [o, x, y, w, h] of k.sides) {
        g.globalAlpha = o;
        g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.fillRect(x, y, w, h);
        g.globalCompositeOperation = 'lighter'; g.drawImage(k.old, x - k.x, y - k.y, w, h, x, y, w, h);
      }
      over = part;
      g.restore();
    };
  }

  async function paint(m) {
    const { S, C, x, y, bits, zoom, rs, dark } = m, K = S / C, cz = zoom * rs, t0 = performance.now();
    // (The same two every time: canvases made anew count as rubbish, and have
    // the browser collecting it on every spare thread.)
    if (!cv) { cv = new OffscreenCanvas(S, S); g = cv.getContext('2d', DEEP); q = card(S, S); }
    discs.drop(); q.reset(); g.reset(); clips.length = 0; over = null; groundPart = 0;      // (one that was broken off left things half done)
    if (RENDER_SCALE !== rs) RENDER_SCALE = rs;
    Camera.zoom = zoom; Camera.x = x / cz; Camera.y = y / cz;
    FrostSystem.skinStep();
    let x0 = S, y0 = S, x1 = 0, y1 = 0, wait = 0;
    const cells = [];
    for (let i = 0; i < K * K; i++) if (bits >> i & 1) {
      const px = (i % K) * C, py = ((i / K) | 0) * C;
      cells.push([px, py]);
      x0 = Math.min(x0, px); y0 = Math.min(y0, py); x1 = Math.max(x1, px + C); y1 = Math.max(y1, py + C);
    }
    const part = (n, g, l, t, r, b) => { groundPart = n; _bgBandDraw(g, x / cz, y / cz, zoom, dark, (x + l) / cz, (y + t) / cz, (x + r) / cz, (y + b) / cz); };
    for (let go = 0; ; go++) {
      if (loading) { const w = performance.now(); await allIn(); wait += performance.now() - w; }
      const miss = GroundArt.missing;
      if (go) q.clearRect(0, 0, S, S);
      part(1, q, x0, y0, x1, y1); discs.flush(q);
      for (const [px, py] of cells) {
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(px, py, C, C);
        try { over = g; part(2, g, px, py, px + C, py + C); } catch (e) {
          if (e !== NEEDS) throw e;
          for (let i = 0; i < 40; i++) g.restore();
          clips.length = 0; over = null;
          g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(px, py, C, C); q.clearRect(px, py, C, C);   // (the ground isn't solid: twice shows)
          part(1, g, px, py, px + C, py + C); part(2, g, px, py, px + C, py + C);
        }
        over = null;
      }
      if (failed) throw new Error(failed);
      if (!loading && GroundArt.missing === miss) break;
      if (go > 200) throw new Error('pictures never in');
      if (!loading) { const w = performance.now(); await new Promise(res => setTimeout(res, 15)); wait += performance.now() - w; }   // (one being made here)
    }
    draw.call(q, cv, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
    part(3, q, x0, y0, x1, y1);
    groundPart = 0;
    discs.flush(q);
    const bm = q.canvas.transferToImageBitmap();
    const loose = typeof ZoneSetPieces !== 'undefined' && ZoneSetPieces.looseOut ? ZoneSetPieces.looseOut() : null;
    postMessage({ id: m.id, bm, loose, zoneVer, ms: performance.now() - t0 - wait, wait }, [bm]);
  }

  // One thing after another, in the order they were sent.
  const todo = [];
  let busy = false;
  async function run() {
    busy = true;
    while (todo.length) {
      const m = todo.shift();
      try {
        if (m.files) { load(m); postMessage({ up: true, ms: performance.now() }); continue; }
        if (m.ask) { postMessage({ id: m.id, say: String(await (0, eval)(m.ask)) }); continue; }   // (checks: perf/)
        take(m);
        if (m.bits) await paint(m);
      } catch (e) {
        if (e && e.need) postMessage({ id: m.id, need: e.need });
        else { postMessage({ id: m.id, err: String(e && e.stack || e).slice(0, 600) }); if (m.files) return; }
      }
    }
    busy = false;
  }
  onmessage = ev => { todo.push(ev.data); if (!busy) run(); };
})();
