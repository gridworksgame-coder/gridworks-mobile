/* ═══════════════════════════════════════════════════════════════════
   LOAD SCREEN
   Covers the screen whenever the game is loading something (2026-12-04):
   a save (Continue, Load, a load from the pause menu), a new world, an
   import, a scenario, or the way back to the main menu. Before this, a
   slow machine showed the main menu with all its buttons live while a
   save was still being read and built, and that menu was clickable.

   Loaded first thing in <body> so it is up before the rest of the page
   is parsed. A load that goes through a page reload leaves a note in
   sessionStorage (reload(label), or the menu's own autostart keys), and
   the next boot puts the screen straight back up from it.

   Progress is real, not a timer: four stages, one span of the line each.
     0 starting up   the page and its scripts
     1 reading       the save file
     2 building      the world being put together
     3 drawing       the first frames on screen
   done() waits for the frames to settle, then fades it away.
   ═══════════════════════════════════════════════════════════════════ */

const LoadScreen = (() => {
  const KEY = 'gw_loading';
  const STAGES = ['Starting up', 'Reading the save', 'Building the world', 'Drawing the city'];
  const LOAD_LINES = [
    'Energising substations', 'Stringing conductors', 'Synchronising generators', 'Reading the meters',
    'Checking the breakers', 'Walking the lines', 'Balancing the load', 'Warming up the turbines',
  ];
  // Leaving a city for the main menu is a shutdown, not a load: its own
  // stages and lines. Stage 0 is up on the page being left, stage 2 on the
  // fresh page while the menu is put together.
  const MENU_LABEL = 'Back to the main menu';
  const MENU_STAGES = ['Shutting down', 'Clearing the map', 'Restarting', 'Opening the menu'];
  const MENU_LINES = [
    'Powering down the turbines', 'Opening the breakers', 'Parking the trucks', 'Logging the shift',
    'Switching off the floodlights', 'Locking the control room', 'Spinning down the generators', 'Clocking out the crews',
  ];
  let mode = 'load';
  let el = null, shownAt = 0, stage = 0, hideTimer = null, lineTimer = null, safety = null, fading = false;

  const CSS = `
  #gw-loader { position:fixed; inset:0; z-index:2147483000; display:none; align-items:center; justify-content:center; flex-direction:column;
    background:
      radial-gradient(ellipse 70% 55% at 50% 45%, rgba(0,120,180,.16), transparent 70%),
      linear-gradient(rgba(0,212,255,.045) 1px, transparent 1px) 0 0/32px 32px,
      linear-gradient(90deg, rgba(0,212,255,.045) 1px, transparent 1px) 0 0/32px 32px,
      linear-gradient(#04101b, #020810);
    color:#9cc4d8; font-family:'JetBrains Mono', Consolas, monospace; cursor:progress; user-select:none; opacity:1; transition:opacity .45s ease; }
  #gw-loader.on { display:flex; }
  #gw-loader.out { opacity:0; pointer-events:none; }
  #gw-loader::after { content:''; position:absolute; inset:0; pointer-events:none;
    background:radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,.6)); }
  .gwl-emblem { width:132px; height:132px; filter:drop-shadow(0 0 14px rgba(0,212,255,.45)); }
  .gwl-emblem .hex { fill:rgba(4,20,34,.9); stroke:#3ad8ff; stroke-width:2; }
  .gwl-emblem .ring { fill:none; stroke:rgba(58,216,255,.35); stroke-width:1; stroke-dasharray:3 5; transform-origin:50% 50%; animation:gwlSpin 9s linear infinite; }
  .gwl-emblem .bolt { fill:#f6c444; filter:drop-shadow(0 0 4px rgba(246,196,68,.8)); animation:gwlFlick 2.4s ease-in-out infinite; }
  @keyframes gwlSpin { to { transform:rotate(360deg); } }
  @keyframes gwlFlick { 0%,100% { opacity:1; } 46% { opacity:1; } 48% { opacity:.55; } 50% { opacity:1; } }
  .gwl-what { margin-top:18px; font:600 11px 'JetBrains Mono', monospace; letter-spacing:.3em; color:#f0c040; text-transform:uppercase; text-align:center; max-width:80vw; }
  .gwl-line { position:relative; width:min(620px, 84vw); height:92px; margin-top:28px; }
  .gwl-line svg { width:100%; height:100%; overflow:visible; }
  .gwl-pylon { fill:none; stroke:#2b4a60; stroke-width:1.4; stroke-linejoin:round; }
  .gwl-pylon.on { stroke:#4fc6e8; filter:drop-shadow(0 0 3px rgba(0,212,255,.5)); }
  .gwl-wire { fill:none; stroke:#1d3446; stroke-width:1.4; }
  .gwl-wire.on { stroke:#3ad8ff; filter:drop-shadow(0 0 4px rgba(0,212,255,.85)); }
  .gwl-wire.live { stroke:#2b6f8c; }
  .gwl-pulse { fill:#eaffff; filter:drop-shadow(0 0 6px #3ad8ff) drop-shadow(0 0 2px #fff); }
  .gwl-insul { fill:#f0c040; }
  .gwl-stage { margin-top:10px; display:flex; gap:18px; font:600 9.5px 'JetBrains Mono', monospace; letter-spacing:.16em; text-transform:uppercase; color:#2f5164; }
  .gwl-stage span.done { color:#3ad8ff; }
  .gwl-stage span.now { color:#bff4ff; }
  .gwl-status { margin-top:14px; height:14px; font:500 11px 'JetBrains Mono', monospace; letter-spacing:.08em; color:#6f97ad; }
  .gwl-status::after { content:'_'; animation:gwlBlink 1s steps(1) infinite; color:#3ad8ff; }
  @keyframes gwlBlink { 50% { opacity:0; } }
  .gwl-foot { position:absolute; bottom:18px; left:0; right:0; text-align:center; font:600 9px 'JetBrains Mono', monospace; letter-spacing:.3em; color:#24465a; }
  @media (max-width:560px) { .gwl-emblem { width:96px; height:96px; } .gwl-stage { gap:9px; font-size:8px; letter-spacing:.08em; } }
  @media (prefers-reduced-motion: reduce) { #gw-loader * { animation:none !important; } }
  `;

  // Five pylons, four spans: one span per stage.
  const PX = [30, 170, 310, 450, 590], TOP = 24, W = 620;
  function pylon(x) {
    // a lattice tower: legs, cross-arm, bracing
    return `<path class="gwl-pylon" d="M${x - 12} 88 L${x - 3} ${TOP} L${x + 3} ${TOP} L${x + 12} 88 M${x - 16} ${TOP + 8} H${x + 16} M${x - 10} ${TOP + 18} H${x + 10}
      M${x - 9} 66 L${x + 6} 45 M${x + 9} 66 L${x - 6} 45 M${x - 11} 82 L${x + 8} 66 M${x + 11} 82 L${x - 8} 66 M${x - 4} ${TOP + 18} L${x + 6} 45 M${x + 4} ${TOP + 18} L${x - 6} 45 M${x - 5} ${TOP} L${x} ${TOP - 9} L${x + 5} ${TOP}"/>` +
      `<circle class="gwl-insul" cx="${x - 15}" cy="${TOP + 11}" r="1.6"/><circle class="gwl-insul" cx="${x + 15}" cy="${TOP + 11}" r="1.6"/>`;
  }
  const span = (i, dy) => { const a = PX[i], b = PX[i + 1], y = TOP + 11 + dy; return `M${a + 15} ${y} Q${(a + b) / 2} ${y + 22} ${b - 15} ${y}`; };

  function build() {
    if (el) return el;
    const st = document.createElement('style'); st.id = 'gw-loader-css'; st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
    el = document.createElement('div');
    el.id = 'gw-loader';
    el.setAttribute('role', 'progressbar');
    el.setAttribute('aria-label', 'Loading');
    let wires = '';
    for (let i = 0; i < 4; i++) wires += `<path class="gwl-wire" data-i="${i}" d="${span(i, 0)}"/><path class="gwl-wire" data-i="${i}" d="${span(i, 6)}"/>`;
    el.innerHTML =
      `<svg class="gwl-emblem" viewBox="0 0 64 64" aria-hidden="true"><circle class="ring" cx="32" cy="32" r="30"/>` +
      `<polygon class="hex" points="32,6 54,19 54,45 32,58 10,45 10,19"/><path class="bolt" d="M35 13 L21 35 H31 L28 51 L43 28 H33 Z"/></svg>` +
      `<div class="gwl-what" id="gwl-what">Loading</div>` +
      `<div class="gwl-line"><svg viewBox="0 0 ${W} 92" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${wires}${PX.map(pylon).join('')}` +
      `<circle class="gwl-pulse" r="2.6" id="gwl-pulse"/></svg></div>` +
      `<div class="gwl-stage" id="gwl-stage">${STAGES.map(s => `<span>${s}</span>`).join('')}</div>` +
      `<div class="gwl-status" id="gwl-status"></div>` +
      `<div class="gwl-foot">PLAY US NOW GAMES</div>`;
    (document.body || document.documentElement).appendChild(el);
    return el;
  }

  // The pulse runs along the span being energised.
  let raf = 0;
  function animate(t) {
    raf = 0;
    if (!el || !el.classList.contains('on')) return;
    const p = el.querySelector('#gwl-pulse');
    const i = Math.min(3, stage), path = el.querySelector(`.gwl-wire[data-i="${i}"]`);
    if (p && path && path.getTotalLength) {
      const L = path.getTotalLength(), f = ((t || 0) / 900) % 1;
      const pt = path.getPointAtLength(L * f);
      p.setAttribute('cx', pt.x); p.setAttribute('cy', pt.y);
    }
    raf = requestAnimationFrame(animate);
  }
  function paintStage() {
    if (!el) return;
    el.querySelectorAll('.gwl-wire').forEach(w => {
      const i = +w.dataset.i;
      w.classList.toggle('on', i < stage); w.classList.toggle('live', i === stage);
    });
    el.querySelectorAll('.gwl-pylon').forEach((p, i) => p.classList.toggle('on', i <= stage));
    const names = mode === 'menu' ? MENU_STAGES : STAGES;
    el.querySelectorAll('#gwl-stage span').forEach((s, i) => { s.textContent = names[i]; s.className = i < stage ? 'done' : i === stage ? 'now' : ''; });
  }

  function show(label, atStage = 0) {
    build();
    clearTimeout(hideTimer); hideTimer = null; fading = false;
    const m = label === MENU_LABEL ? 'menu' : label ? 'load' : mode;
    const turned = m !== mode; mode = m;
    if (!el.classList.contains('on') || turned) {
      const LINES = mode === 'menu' ? MENU_LINES : LOAD_LINES;
      if (!el.classList.contains('on')) shownAt = performance.now();
      el.classList.add('on');
      let k = (Math.random() * LINES.length) | 0;
      const st = el.querySelector('#gwl-status');
      st.textContent = LINES[k];
      clearInterval(lineTimer);
      lineTimer = setInterval(() => { k = (k + 1) % LINES.length; st.textContent = LINES[k]; }, 1400);
    }
    el.classList.remove('out');
    if (label) el.querySelector('#gwl-what').textContent = label;
    stage = Math.max(0, Math.min(3, atStage)); paintStage();
    if (!raf) raf = requestAnimationFrame(animate);
    // Never strand the player behind it if something forgets to call done().
    clearTimeout(safety);
    safety = setTimeout(() => hide(true), 60000);
  }
  function setStage(n, label) {
    if (!el || !el.classList.contains('on')) return;
    stage = Math.max(stage, Math.min(3, n)); paintStage();
    if (label) el.querySelector('#gwl-what').textContent = label;
  }
  const isOn = () => !!(el && el.classList.contains('on') && !fading);

  function hide(now) {
    try { sessionStorage.removeItem(KEY); } catch (_e) {}
    if (!el || !el.classList.contains('on')) return;
    clearTimeout(safety);
    const finish = () => {
      fading = true;
      stage = 4; paintStage();
      el.classList.add('out');
      hideTimer = setTimeout(() => { el.classList.remove('on', 'out'); clearInterval(lineTimer); fading = false; }, 460);
    };
    // Up long enough to read, so a fast load doesn't flash it.
    const wait = now ? 0 : Math.max(0, 450 - (performance.now() - shownAt));
    clearTimeout(hideTimer); hideTimer = setTimeout(finish, wait);
  }

  // The world is in: let the first frames draw (and the sprites decode)
  // before lifting the screen, so it lifts onto a finished picture rather
  // than onto a stall. Frames count as settled after three in a row come in
  // under 150 ms (a slow machine never gets much better), or after 6 s.
  // And not before the sprites are in (2026-12-06, Pierce: the old painted
  // buildings showed for up to 2 s before the rendered ones popped in, longer
  // on a ROG Ally): the frames drawn under it note when one last wanted a
  // sprite that wasn't loaded and decoded yet (ArtLoad.frame, render_core.js),
  // and six frames in a row and 400 ms have to pass with none wanted, since
  // a sprite arriving can make the next frame ask for more, and the building
  // bitmaps re-bake from the sprites that came in (BuildingSpriteCache, at
  // most every 150 ms). A machine that never gets there lifts at 20 s.
  function done() {
    if (!el || !el.classList.contains('on')) { try { sessionStorage.removeItem(KEY); } catch (_e) {} return; }
    setStage(3);
    const t0 = performance.now();
    let last = t0, good = 0, n = 0, artIn = 0;
    const AL = typeof ArtLoad !== 'undefined' && ArtLoad.frame ? ArtLoad : null;
    const step = (t) => {
      const dt = t - last; last = t; n++;
      good = dt < 150 ? good + 1 : 0;
      artIn = !AL || performance.now() - AL.needAt > 400 ? artIn + 1 : 0;
      const settled = n > 2 && good >= 3 && artIn >= 6;
      if (settled || t - t0 > 20000 || (artIn >= 6 && t - t0 > 6000)) { hide(); return; }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // Leave this page for a fresh one that loads something: the screen goes
  // up now and the next boot puts it straight back.
  function reload(label) {
    if (label) try { sessionStorage.setItem(KEY, label); } catch (_e) {}
    show(label || fromSession() || 'Loading');
    // One frame so it is painted before the page goes.
    requestAnimationFrame(() => setTimeout(() => location.reload(), 0));
  }
  // Two frames: the screen is painted before a long synchronous job starts.
  const painted = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

  // ── Boot ─────────────────────────────────────────────────────────
  // Up at once if this page was opened to load something.
  // What the notes left for the next boot say is being loaded, or null.
  function fromSession() {
    let ss = null;
    try { ss = sessionStorage; } catch (_e) {}
    if (!ss) return null;
    return ss.getItem(KEY) ||
      (ss.getItem('autostart_loadslot') ? 'Loading your city' :
       ss.getItem('autostart_newgame') ? 'Founding a new city' :
       ss.getItem('gw_import_pending') ? 'Opening the imported save' :
       ss.getItem('gw_scenario') ? 'Setting up the scenario' :
       ss.getItem('menu_return') || ss.getItem('gw_open_load') ? MENU_LABEL : null);
  }
  (function boot() {
    const label = fromSession();
    if (label) show(label, label === MENU_LABEL ? 2 : 0);
  })();

  return { show, hide, done, setStage, reload, painted, isOn, get stage() { return stage; } };   // stage 3: the world is in, its first frames settling
})();
