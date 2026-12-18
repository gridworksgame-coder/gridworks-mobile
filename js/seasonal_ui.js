/* ═══════════════════════════════════════════════════════════════════
   SEASONAL UI
   How the town's calendar looks (2026-12-04): its own line-drawn icon
   for every event instead of emoji, a hex badge in the season's colour
   (the same hex as the title emblem), and the pledge drawn as a string
   of festoon bulbs that light up as the pledged buildings stay lit.

   Used by the event cards (seasonal_events.js through NotificationStack's
   kind / iconHtml / kicker / extra options) and the calendar that opens
   from the clock (events_panel.js). Styles are injected from here, so a
   version of the game only needs this file and its <script> tag.
   ═══════════════════════════════════════════════════════════════════ */

const SeasonalUI = (() => {
  // 24×24 line drawings, stroked in currentColor.
  const P = {
    springfair:   '<circle cx="12" cy="10" r="7"/><circle cx="12" cy="10" r="1.4"/><path d="M12 3v14M5 10h14M7 5l10 10M17 5L7 15M8.5 21l3.5-11 3.5 11M6.5 21h11"/>',
    exams:        '<path d="M3 5.5c3-1 6-1 9 1 3-2 6-2 9-1V19c-3-1-6-1-9 1-3-2-6-2-9-1z"/><path d="M12 6.5V20M6 9.5h3M6 12.5h3M15 9.5h3M15 12.5h3"/>',
    planting:     '<path d="M12 21v-9"/><path d="M12 12C12 8 9 6 5 6c0 4 3 6 7 6z"/><path d="M12 14c0-3 2.5-5.5 7-5.5 0 3.5-3 5.5-7 5.5z"/><path d="M5 21h14"/>',
    springclean:  '<path d="M20 3l-8 9"/><path d="M12 12l-4-1.5-4.5 5.5 5 5 5.5-4.5z"/><path d="M6.5 16.5L4.5 19M9 19l-1.5 2"/><circle cx="17" cy="15" r="1"/><circle cx="19.5" cy="18.5" r=".8"/>',
    springfloods: '<path d="M2 8c2.5-2 4.5-2 7 0s4.5 2 7 0 4-2 6 0"/><path d="M2 13c2.5-2 4.5-2 7 0s4.5 2 7 0 4-2 6 0"/><path d="M2 18c2.5-2 4.5-2 7 0s4.5 2 7 0 4-2 6 0"/>',
    musicfest:    '<path d="M9 18V5l11-2v13"/><path d="M9 8.5l11-2"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
    tourists:     '<path d="M3 11a9 7 0 0 1 18 0z"/><path d="M7.5 11a4.5 7 0 0 1 9 0"/><path d="M12 4v17M7 21h10"/>',
    icecream:     '<path d="M8 11l4 10 4-10"/><path d="M6.5 11a5.5 5.5 0 0 1 11 0z"/><path d="M9.5 15h5M10.5 18h3"/>',
    midsummer:    '<path d="M12 2.5c1 3.5 5 5.5 5 9.5a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 1.6 1 2.6 2 3 0-3-.5-5 .5-7.5z"/><path d="M5 21.5l14-3M5 18.5l14 3"/>',
    dryspell:     '<circle cx="12" cy="9" r="3.5"/><path d="M12 2v1.5M12 14.5V16M5 9h1.5M17.5 9H19M7 4l1 1M16 13l1 1M17 4l-1 1M8 13l-1 1"/><path d="M3 20h18M8 20l2-2 1 1.5 2-2.5M15.5 20l1-1.5"/>',
    harvest:      '<path d="M12 21V4"/><path d="M12 8C10 7.5 9 6 9 4c2 .3 3 2 3 4zM12 8c2-.5 3-2 3-4-2 .3-3 2-3 4zM12 12c-2-.5-3-2-3-4 2 .3 3 2 3 4zM12 12c2-.5 3-2 3-4-2 .3-3 2-3 4zM12 16c-2-.5-3-2-3-4 2 .3 3 2 3 4zM12 16c2-.5 3-2 3-4-2 .3-3 2-3 4z"/><path d="M8 21h8"/>',
    backtoschool: '<path d="M6 9.5a6 6 0 0 1 12 0V21H6z"/><path d="M9.5 3.5h5M9 13.5h6v4H9zM6 13H4.5v5H6M18 13h1.5v5H18"/>',
    lanternnight: '<path d="M10 2.5h4M12 2.5v2.5"/><path d="M8 7h8l1.5 2.5v5L16 17H8l-1.5-2.5v-5z"/><path d="M6.5 10.5h11M6.5 13.5h11"/><path d="M10 17v2.5M14 17v2.5M12 17v4.5"/>',
    spookynight:  '<path d="M12 7c-5 0-8.5 3-8.5 6.5S7 20.5 12 20.5s8.5-3.5 8.5-7S17 7 12 7z"/><path d="M12 7c-2 0-3 3-3 6.5s1 7 3 7M12 7c2 0 3 3 3 6.5s-1 7-3 7"/><path d="M12 7c0-2 1-3.5 3-4"/>',
    gales:        '<path d="M3 8h11a3 3 0 1 0-3-3"/><path d="M3 12h15a3 3 0 1 1-3 3"/><path d="M3 16h7"/>',
    blackfriday:  '<path d="M3 12.5V3.5h9l9.5 9.5-9 9z"/><circle cx="7.5" cy="8" r="1.5"/><path d="M10 15l5-5"/>',
    lights:       '<path d="M2 4.5c6 5 14 5 20 0"/><path d="M6 7v2M12 8.5v2M18 7v2"/><path d="M6 9c-1.4 1.6-1.4 4.4 0 5.5 1.4-1.1 1.4-3.9 0-5.5zM12 10.5c-1.4 1.6-1.4 4.4 0 5.5 1.4-1.1 1.4-3.9 0-5.5zM18 9c-1.4 1.6-1.4 4.4 0 5.5 1.4-1.1 1.4-3.9 0-5.5z"/><path d="M12 18.5v1.5M10.5 19.2h3"/>',
    shopping:     '<path d="M5 8h14l-1 13H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/><path d="M9 11.5v1M15 11.5v1"/>',
    newyear:      '<path d="M12 3v3.5M12 12.5V16M5 9.5h3.5M15.5 9.5H19M7 4.5l2.5 2.5M14.5 12l2.5 2.5M17 4.5L14.5 7M9.5 12L7 14.5"/><path d="M12 16l-1.5 5.5"/>',
    icestorm:     '<path d="M12 2v15M5.5 5.8l13 7.5M18.5 5.8l-13 7.5"/><path d="M9.5 3.5L12 5.5l2.5-2M12 17c-1.2 1.6-1.6 2.6-1.6 3.2a1.6 1.6 0 0 0 3.2 0c0-.6-.4-1.6-1.6-3.2z"/>',
    skating:      '<path d="M6 2.5h5v7l7 3V17H5z"/><path d="M4 20.5h16M8 17v3.5M15.5 17v3.5M11 9.5h2M11 12h3"/>',
    // from the second year
    founders:     '<path d="M4 21h16M5 21v-6h14v6M7 15v-3.5h10V15"/><path d="M5 18c1.4 1 2.8 1 4 0s2.6-1 4 0 2.8 1 4 0 1.4-.6 2 0"/><path d="M9 11.5V8.5M12 11.5V8.5M15 11.5V8.5"/><path d="M9 6.8c-.6-.8-.6-1.6 0-2.4.6.8.6 1.6 0 2.4zM12 6.8c-.6-.8-.6-1.6 0-2.4.6.8.6 1.6 0 2.4zM15 6.8c-.6-.8-.6-1.6 0-2.4.6.8.6 1.6 0 2.4z"/>',
    sciencefair:  '<path d="M9.5 3h5M10.5 3v6L5 19a1.5 1.5 0 0 0 1.3 2h11.4a1.5 1.5 0 0 0 1.3-2l-5.5-10V3"/><path d="M7.5 15h9"/><circle cx="10.5" cy="17.5" r=".8"/><circle cx="14" cy="18.3" r=".6"/>',
    eclipse:      '<circle cx="12" cy="12" r="5.5"/><path d="M12 6.5a5.5 5.5 0 0 1 0 11" fill="currentColor"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/>',
    heatdome:     '<path d="M3 17a9 9 0 0 1 18 0"/><path d="M2 17h20"/><circle cx="12" cy="13" r="2.5"/><path d="M12 8.5V9.5M8 13H9M15 13h1M9.2 10.2l.7.7M14.8 10.2l-.7.7"/><path d="M7 21c.8-.8.8-1.6 0-2.4M12 21c.8-.8.8-1.6 0-2.4M17 21c.8-.8.8-1.6 0-2.4"/>',
    cupfinal:     '<path d="M7 3h10v5a5 5 0 0 1-10 0z"/><path d="M7 5H4.5a2.5 2.5 0 0 0 2.6 3.5M17 5h2.5a2.5 2.5 0 0 1-2.6 3.5"/><path d="M12 13v4M8.5 21h7M9.5 17h5v4h-5z"/>',
    election:     '<path d="M4 11h16v10H4z"/><path d="M8.5 11V4.5h7V11"/><path d="M10.5 7.5l1.2 1.2 2.3-2.4"/><path d="M8 15h8"/>',
    filmfest:     '<path d="M3.5 9.5h17v11h-17z"/><path d="M3.5 9.5l2-5.5 16 3-1 2.5"/><path d="M8 4.8l-1.6 4.6M13 5.8l-1.6 3.7M18 6.7l-1.2 2.8"/><path d="M10 13v5l4.5-2.5z"/>',
    longestnight: '<path d="M9 21h6M10 21v-9h4v9"/><path d="M12 12V10.5"/><path d="M12 9.5c-1.2-1.2-1.2-2.8 0-4.5 1.2 1.7 1.2 3.3 0 4.5z"/><path d="M19 4.5a3.5 3.5 0 1 1-3.6 4.6A3 3 0 0 0 19 4.5z"/>',
    deepfreeze:   '<path d="M10 14.5V4a2 2 0 0 1 4 0v10.5a3.5 3.5 0 1 1-4 0z"/><circle cx="12" cy="17.5" r="1.4"/><path d="M12 16V9"/><path d="M18 5v6M15.5 6.5l5 3M20.5 6.5l-5 3"/>',
    telethon:     '<path d="M5 4.5h3l1.5 4-2 1.3a10 10 0 0 0 6.7 6.7l1.3-2 4 1.5v3a1.5 1.5 0 0 1-1.6 1.5A15.5 15.5 0 0 1 3.5 6.1 1.5 1.5 0 0 1 5 4.5z"/><path d="M15 3.5a5.5 5.5 0 0 1 5.5 5.5M15 7a2 2 0 0 1 2 2"/>',
    gold:         '<circle cx="12" cy="9" r="5.5"/><path d="M12 6.2l.9 1.8 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3z"/><path d="M8.5 13.5L7 21l5-2.5 5 2.5-1.5-7.5"/>',
    // general
    calendar:    '<rect x="3.5" y="5" width="17" height="15.5" rx="1"/><path d="M3.5 9.5h17M8 3v4M16 3v4M7.5 13h2M11 13h2M14.5 13h2M7.5 16.5h2M11 16.5h2"/>',
    spring:       '<circle cx="12" cy="12" r="2"/><path d="M12 10C11 7 11 5 12 3.5c1 1.5 1 3.5 0 6.5zM14 12c3-1 5-1 6.5 0-1.5 1-3.5 1-6.5 0zM12 14c1 3 1 5 0 6.5-1-1.5-1-3.5 0-6.5zM10 12c-3 1-5 1-6.5 0 1.5-1 3.5-1 6.5 0z"/>',
    summer:       '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
    autumn:       '<path d="M5 19C5 10 10 5 20 4c-1 10-6 15-15 15z"/><path d="M5 19l9-9M10 14.5h3.5M10 14.5V11"/>',
    winter:       '<path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17"/><path d="M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5"/>',
    rocket:       '<path d="M12 2c3 3 4 7 3 12H9C8 9 9 5 12 2z"/><circle cx="12" cy="8.5" r="1.4"/><path d="M9 14l-3 4h4M15 14l3 4h-4M11 18v3.5M13 18v3.5"/>',
    weather:      '<path d="M7 17.5a4 4 0 0 1 0-8 5 5 0 0 1 9.5-1.5A4 4 0 0 1 17 17.5z"/><path d="M9 20.5l1-1.5M13 21l1-1.5"/>',
    pledge:       '<path d="M12 3a5.5 5.5 0 0 0-3.5 9.7c.7.6 1 1.3 1 2.1V16h5v-1.2c0-.8.3-1.5 1-2.1A5.5 5.5 0 0 0 12 3z"/><path d="M9.5 19h5M10.5 21.5h3"/>',
  };
  const SEASON_KEYS = ['spring', 'summer', 'autumn', 'winter'];
  // Season colours, a touch richer than Seasons.INFO's so the badges read on dark glass.
  const SEASON_COL = ['#9be27a', '#ffcf55', '#ff9a4a', '#9fd6ff'];
  const HAZARD_COL = '#ff7a3c';

  function icon(key, size = 18) {
    const d = P[key] || P.calendar;
    return `<svg class="sui-ic" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  }
  const seasonOf = (ev) => (ev && typeof ev.season === 'number') ? ev.season : (typeof Seasons !== 'undefined' ? Seasons.index() : 0);
  const colourOf = (ev) => ev && ev.hazard ? HAZARD_COL : SEASON_COL[seasonOf(ev)] || SEASON_COL[0];
  // The hex badge: an event's icon on its season's colour (hazards in warning orange).
  function badge(key, col, size = 34, cls = '') {
    return `<span class="sui-badge ${cls}" style="--sc:${col};width:${size}px;height:${size}px">${icon(key, Math.round(size * 0.56))}</span>`;
  }
  const eventBadge = (ev, size, cls) => badge(ev.id, colourOf(ev), size, (ev.hazard ? 'hazard ' : '') + (cls || ''));

  // Festoon bulbs on a sagging wire. share: 0..1 of the bulbs lit;
  // state: 'live' (lighting up as it goes), 'ahead' (all dark, waiting),
  // 'kept' (all lit, gold), 'missed' (what was reached, in red), 'hazard'.
  const BULB_COLS = ['#ffd66b', '#ff8f6b', '#8fe3ff', '#b6f27a', '#ffb3e0'];
  function bulbs(share, state = 'live', n = 14) {
    const W = 240, H = 30, swags = 3, x0 = 7, x1 = W - 7;
    const wireY = (x) => { const f = ((x - x0) / (x1 - x0)) * swags; const u = f - Math.floor(f); return 5 + 9 * Math.sin(Math.PI * u); };
    let wire = '';
    for (let x = x0; x <= x1; x += 4) wire += (wire ? 'L' : 'M') + x.toFixed(1) + ' ' + wireY(x).toFixed(1);
    const lit = Math.round(Math.max(0, Math.min(1, share)) * n);
    let b = '';
    for (let i = 0; i < n; i++) {
      const x = x0 + 8 + (i + 0.5) * ((x1 - x0 - 16) / n), y = wireY(x);
      const on = i < lit;
      const col = state === 'kept' ? '#ffd66b' : state === 'missed' ? '#ff6a5a' : state === 'hazard' ? '#ffae50' : BULB_COLS[i % BULB_COLS.length];
      b += `<g class="sui-bulb${on ? ' on' : ''}" style="--bc:${col};--d:${(i * 0.17).toFixed(2)}s" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">` +
           `<rect x="-1.6" y="0" width="3.2" height="3" rx=".6"/><path d="M0 2.6c-2.6 2.2-2.6 6.6 0 8.4 2.6-1.8 2.6-6.2 0-8.4z"/></g>`;
    }
    return `<svg class="sui-bulbs ${state}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path class="sui-wire" d="${wire}"/>${b}</svg>`;
  }
  // A pledge row: the bulbs and a reading beside them.
  function meter(share, state, right) {
    return `<div class="sui-meter">${bulbs(share, state)}<span class="sui-meter-r">${right}</span></div>`;
  }

  // ── Styles ───────────────────────────────────────────────────────
  const CSS = `
  .sui-ic { display:block; flex:none; }
  .sui-badge { position:relative; flex:none; display:inline-grid; place-items:center; color:#0b0f14;
    clip-path:polygon(25% 2%,75% 2%,100% 50%,75% 98%,25% 98%,0 50%);
    background:linear-gradient(160deg, color-mix(in srgb, var(--sc) 100%, #fff 18%), var(--sc) 55%, color-mix(in srgb, var(--sc) 70%, #000));
    filter:drop-shadow(0 0 6px color-mix(in srgb, var(--sc) 45%, transparent)); }
  .sui-badge::after { content:''; position:absolute; inset:2px; clip-path:inherit; border:0;
    background:linear-gradient(transparent 55%, rgba(0,0,0,.18)); pointer-events:none; }
  .sui-badge.hazard { background:repeating-linear-gradient(-45deg, var(--sc) 0 5px, #ffb06a 5px 10px); }
  .sui-badge.dim { filter:saturate(.35) brightness(.7); }
  .sui-wire { fill:none; stroke:#2c3644; stroke-width:1.2; vector-effect:non-scaling-stroke; }
  .sui-bulb rect { fill:#3a4552; }
  .sui-bulb path { fill:#1e2833; stroke:#3b4858; stroke-width:.6; }
  .sui-bulb.on path { fill:var(--bc); stroke:color-mix(in srgb, var(--bc) 60%, #fff); filter:drop-shadow(0 0 3px var(--bc)); }
  .sui-bulbs.live .sui-bulb.on path { animation:suiTwinkle 2.6s ease-in-out var(--d) infinite; }
  @keyframes suiTwinkle { 0%,100% { opacity:1; } 50% { opacity:.72; } }
  @media (prefers-reduced-motion: reduce) { .sui-bulbs .sui-bulb.on path { animation:none !important; } }
  .sui-meter { display:flex; align-items:center; gap:8px; margin-top:5px; }
  .sui-meter .sui-bulbs { flex:1; height:22px; min-width:0; }
  .sui-meter-r { font:600 10px 'JetBrains Mono', monospace; color:var(--text-hi,#cce0f0); white-space:nowrap; }

  /* ── Cards in the notification stack ── */
  .notif-card.notif-season { --sc:#9be27a; gap:10px; padding:9px 22px 9px 10px; border-left:0;
    background:
      radial-gradient(120% 90% at 0% 0%, color-mix(in srgb, var(--sc) 14%, transparent), transparent 60%),
      linear-gradient(180deg, rgba(14,20,30,.97), rgba(8,12,19,.97));
    border:1px solid color-mix(in srgb, var(--sc) 30%, #1c2840); }
  .notif-card.notif-season::before { content:''; position:absolute; left:0; right:0; top:0; height:2px;
    background:linear-gradient(90deg, var(--sc), color-mix(in srgb, var(--sc) 20%, transparent) 70%, transparent); }
  .notif-card.notif-season .notif-icon { font-size:0; line-height:0; padding-top:2px; }
  .notif-card.notif-season .notif-title { font-family:'Orbitron','Inter',sans-serif; font-size:11px; font-weight:700;
    letter-spacing:.08em; text-transform:uppercase; }
  .notif-kicker { font:600 8.5px 'JetBrains Mono', monospace; letter-spacing:.16em; text-transform:uppercase;
    color:color-mix(in srgb, var(--sc,#8fc8ee) 70%, #9fb4c6); margin-bottom:2px; }
  .notif-card.notif-season .notif-msg { color:#93a9ba; }
  .notif-extra:empty { display:none; }
  .notif-extra .sui-sub { font:500 9.5px 'Inter', sans-serif; color:#7f97a8; margin-top:2px; line-height:1.35; }
  .notif-extra .sui-sub b { color:#d6e4ee; font-weight:600; }
  .notif-extra .sui-pay { font:800 15px 'Orbitron','Inter',sans-serif; color:#ffd66b; letter-spacing:.04em; margin-top:4px;
    text-shadow:0 0 12px rgba(255,214,107,.35); }
  .notif-extra .sui-days { display:flex; gap:4px; margin-top:6px; flex-wrap:wrap; }
  .notif-extra .sui-day { display:flex; align-items:center; gap:5px; padding:3px 6px 3px 3px; border:1px solid #223047;
    background:rgba(6,10,16,.6); font:600 9px 'JetBrains Mono', monospace; color:#b8cad8; letter-spacing:.04em; }
  .notif-extra .sui-day i { font-style:normal; color:#6f8799; }

  /* ── The calendar (events_panel.js) ── */
  #events-panel.sui-cal { width:min(330px, calc(100vw - 28px)); background:linear-gradient(180deg,#0d1420,#090d15); }
  .sui-cal .zp-header { position:relative; }
  .sui-head { display:flex; align-items:center; gap:10px; padding:2px 0 8px; }
  .sui-head-t { flex:1; min-width:0; }
  .sui-head-t b { display:block; font:800 13px 'Orbitron','Inter',sans-serif; letter-spacing:.12em; text-transform:uppercase; color:var(--sc); }
  .sui-head-t span { font:600 9.5px 'JetBrains Mono', monospace; letter-spacing:.08em; color:#7f97a8; }
  .sui-almanac { display:grid; grid-template-columns:repeat(14,1fr); gap:2px; margin:0 0 4px; }
  .sui-dc { position:relative; height:30px; display:flex; flex-direction:column; align-items:center; justify-content:flex-end;
    background:rgba(255,255,255,.025); border-bottom:2px solid #1b2636; color:#3d5163;
    font:600 8px 'JetBrains Mono', monospace; padding-bottom:2px; }
  .sui-dc.past { opacity:.45; }
  .sui-dc.today { background:color-mix(in srgb, var(--sc) 16%, transparent); border-bottom-color:var(--sc); color:#e8f2fa; }
  .sui-dc.today::before { content:''; position:absolute; top:-4px; left:50%; margin-left:-3px; border:3px solid transparent; border-top-color:var(--sc); }
  .sui-dc.ev { color:#cfe0ec; border-bottom-color:var(--ec); }
  .sui-dc.ev .sui-ic { color:var(--ec); margin-bottom:1px; }
  .sui-dc.ev.done .sui-ic { opacity:.4; }
  .sui-axis { display:flex; justify-content:space-between; font:600 8px 'JetBrains Mono', monospace; color:#4e6476; letter-spacing:.1em; margin-bottom:6px; }
  .sui-sec { display:flex; align-items:center; gap:8px; font:700 8.5px 'JetBrains Mono', monospace; letter-spacing:.2em;
    text-transform:uppercase; color:#5f7a8e; margin:6px 0 2px; }
  .sui-sec::after { content:''; flex:1; height:1px; background:linear-gradient(90deg,#22324a,transparent); }
  .sui-now { position:relative; display:flex; gap:10px; padding:9px 10px; border:1px solid color-mix(in srgb, var(--ec) 35%, #1c2840);
    background:radial-gradient(120% 100% at 0 0, color-mix(in srgb, var(--ec) 13%, transparent), transparent 65%), rgba(6,10,16,.55); }
  .sui-now-b { flex:1; min-width:0; }
  .sui-now-n { display:flex; justify-content:space-between; gap:8px; align-items:baseline; }
  .sui-now-n b { font:700 11px 'Orbitron','Inter',sans-serif; letter-spacing:.08em; text-transform:uppercase; color:#eef5fb; }
  .sui-now-n span { font:700 10px 'JetBrains Mono', monospace; color:var(--ec); white-space:nowrap; }
  .sui-txt { font:500 10px/1.4 'Inter', sans-serif; color:#8ea5b6; margin-top:2px; }
  .sui-txt.good { color:#5fdc8a; } .sui-txt.warn { color:#f0c040; } .sui-txt.dim { color:#5b7183; }
  .sui-row { display:flex; gap:9px; align-items:stretch; padding:6px 0; border-bottom:1px dashed #1a2636; }
  .sui-row:last-child { border-bottom:0; }
  .sui-date { flex:none; width:44px; display:flex; flex-direction:column; align-items:center; justify-content:center;
    background:#0a111b; border:1px solid #1e2b3d; border-top:3px solid var(--ec); padding:3px 0; }
  .sui-date b { font:800 15px/1 'Orbitron','Inter',sans-serif; color:#e6f0f8; }
  .sui-date i { font:600 7.5px 'JetBrains Mono', monospace; font-style:normal; letter-spacing:.12em; color:#5f7a8e; margin-top:2px; }
  .sui-date em { font:600 8.5px 'JetBrains Mono', monospace; font-style:normal; color:var(--ec); margin-top:2px; }
  .sui-row-b { flex:1; min-width:0; }
  .sui-row-n { display:flex; align-items:center; gap:6px; font:600 11.5px 'Inter', sans-serif; color:#e2edf5; }
  .sui-row-n .sui-ic { color:var(--ec); }
  .sui-row.off .sui-row-n { color:#7d90a0; }
  .sui-tag { margin-left:auto; font:700 7.5px 'JetBrains Mono', monospace; letter-spacing:.14em; padding:1px 4px; border:1px solid currentColor; color:var(--ec); white-space:nowrap; }
  .sui-tag.gold { color:#ffd66b; margin-left:4px; }
  .sui-tag + .sui-tag.gold { margin-left:4px; }
  .sui-empty { font:500 10px/1.4 'Inter', sans-serif; color:#5b7183; padding:4px 0; }
  `;
  function injectCss() {
    if (document.getElementById('sui-css')) return;
    const s = document.createElement('style');
    s.id = 'sui-css'; s.textContent = CSS;
    document.head.appendChild(s);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', injectCss); else injectCss();

  return { icon, badge, eventBadge, bulbs, meter, colourOf, seasonKey: i => SEASON_KEYS[i] || 'spring', SEASON_COL, HAZARD_COL };
})();
