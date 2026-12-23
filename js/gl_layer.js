/* ═══════════════════════════════════════════════════════════════════
   GL LAYER (2026-12-23)
   Weather the graphics card works out by itself.

   Ground snow and the aurora are formulas: every spot of the picture is
   worked out alike from where it is. On the page that meant noise for
   thousands of spots at a time, or thousands of drawing orders a frame, and
   it halved the frame rate of a pan. Here such a picture is one order: a
   small program (a shader) run by the graphics card for all of its pixels at
   once, on a canvas of its own that the game then draws like any other.

     GlLayer.add(name, vertex, fragment)
                       a program, given once. It is made ready in the
                       background, which takes a moment
     GlLayer.use(name, w, h)
                       the canvas to paint w x h px with that program:
                       { gl, at(name), fresh }, `at` for its uniforms;
                       `fresh` is true the first time after the card's memory
                       was lost, when textures have to be given again. Null
                       while it isn't ready or where there is none (an old
                       browser, a card that only pretends): draw it the old
                       way then
     GlLayer.pic       that canvas: the picture lies at (0, GlLayer.top(h))
     GlLayer.owner     whose picture is on it (set it after painting), so one
                       that hasn't changed needn't be painted again
     GlLayer.use(name, w, h, true)
                       the same, for a picture painted afresh every frame (the
                       aurora): it goes to the right of the others, so their
                       pictures (and `owner`) stay as they are. Its left edge
                       is the result's `x`. GlLayer.drop() when it is no
                       longer wanted: the canvas shrinks back
   ═══════════════════════════════════════════════════════════════════ */
const GlLayer = (() => {
  const VERT = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`;   // one triangle over all of it
  const kinds = new Map();             // name -> { vs, fs, prog, ready, bad, at, seen }
  let cv = null, gl = null, state = 0, par = null, life = 0;   // state 0: not tried, 1: up, -1: none here
  let owner = '', vao = null, fails = 0;
  // The canvas across: the pictures kept from frame to frame from 0, then
  // the one painted every frame (side) from mainW on.
  let mainW = 0, sideW = 0;

  function start() {
    if (state) return state > 0;
    state = -1;
    if (typeof document === 'undefined') return false;
    cv = document.createElement('canvas'); cv.width = cv.height = 64;
    try {
      gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true, failIfMajorPerformanceCaveat: true });
    } catch (_e) { gl = null; }
    if (!gl) return false;
    // The card's memory can be lost (a driver restart, too many programs
    // on it): everything here goes, and is made again on a new canvas.
    cv.addEventListener('webglcontextlost', () => {
      for (const k of kinds.values()) { k.prog = null; k.ready = false; }
      // (none until it is made again: asked for meanwhile, ready() made a
      // program on the lost context, gl being null, and threw every frame)
      gl = null; owner = ''; state = -1;
      if (++fails < 4) setTimeout(() => { state = 0; for (const n of kinds.keys()) make(n); }, 2000 * fails);
    }, { once: true });
    par = gl.getExtension('KHR_parallel_shader_compile');
    vao = gl.createVertexArray();
    life++;
    state = 1;
    return true;
  }
  function make(name) {
    const k = kinds.get(name);
    if (!start() || k.prog || k.bad) return;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    k.parts = [sh(gl.VERTEX_SHADER, k.vs || VERT), sh(gl.FRAGMENT_SHADER, k.fs)];
    k.prog = gl.createProgram();
    for (const s of k.parts) gl.attachShader(k.prog, s);
    gl.linkProgram(k.prog);
    k.since = performance.now();
  }
  // Asked whether it is ready before it is, the browser stops and waits for
  // it (0.1 s and more), so only when it says it is.
  function ready(k) {
    if (k.ready) return true;
    if (!k.prog || k.bad) return false;
    if (par ? !gl.getProgramParameter(k.prog, par.COMPLETION_STATUS_KHR) : performance.now() - k.since < 1500) return false;
    if (!gl.getProgramParameter(k.prog, gl.LINK_STATUS)) {
      if (!gl.isContextLost()) { k.bad = true; console.warn('[gl layer]', gl.getProgramInfoLog(k.prog) || '', ...k.parts.map(s => gl.getShaderInfoLog(s) || '')); }
      return false;
    }
    for (const s of k.parts) gl.deleteShader(s);
    k.parts = null; k.names = new Map();
    k.at = n => { let l = k.names.get(n); if (l === undefined) k.names.set(n, l = gl.getUniformLocation(k.prog, n)); return l; };
    return k.ready = true;
  }

  return {
    add(name, vs, fs) { kinds.set(name, { vs, fs, prog: null, ready: false, bad: false, seen: 0 }); if (document.readyState === 'complete') make(name); },
    // Whether `name` can be painted now (asked for, it is made ready).
    ready(name) { const k = kinds.get(name); if (!k || state < 0) return false; if (!k.prog && !k.bad) make(name); return state > 0 && ready(k); },
    use(name, w, h, side) {
      if (!this.ready(name)) return null;
      const k = kinds.get(name);
      // (it only grows, by a good step: a canvas made anew costs a frame)
      if (side) sideW = Math.max(sideW, Math.ceil(w / 256) * 256);
      else mainW = Math.max(mainW, Math.ceil(w / 256) * 256);
      const cw = mainW + sideW;
      if (cv.width < cw || cv.height < h) { cv.width = Math.max(cv.width, cw); cv.height = Math.max(cv.height, Math.ceil(h / 128) * 128); owner = ''; }
      const x = side ? mainW : 0;
      gl.bindVertexArray(vao);
      gl.useProgram(k.prog);
      gl.viewport(x, 0, w, h);
      gl.disable(gl.BLEND);
      if (!side) owner = '';
      const fresh = k.seen !== life; k.seen = life;
      return { gl, at: k.at, fresh, x };
    },
    // The picture painted every frame is no longer wanted: its part goes.
    drop() {
      if (!sideW) return;
      sideW = 0;
      if (cv && gl && cv.width > Math.max(mainW, 64)) { cv.width = Math.max(mainW, 64); owner = ''; }
    },
    get pic() { return cv; }, top: h => cv.height - h,
    get owner() { return owner; }, set owner(v) { owner = v; },
    // (for checks: perf/)
    _dev: { kinds, off(v) { if (v) { state = -1; } else if (gl) state = 1; }, get gl() { return gl; }, get state() { return state; } },
  };
})();
if (typeof window !== 'undefined') window.addEventListener('load', () => { for (const n of GlLayer._dev.kinds.keys()) GlLayer.ready(n); });
