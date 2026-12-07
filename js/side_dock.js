/* ═══════════════════════════════════════════════════════════════════
   SIDE DOCK
   The side buttons (compendium, achievements, message log, research,
   contracts, trucks, blueprints, audit, drones, dev) stand in one row along
   the bottom right, left of Recenter, which keeps the corner. They are in
   the order the game hands them out: the three there from the start sit
   next to Recenter, and each one that unlocks later appears at the left end
   of the row, so the buttons already there never move. A button that is
   locked isn't shown and leaves no gap. Each shows its name above it on
   hover (names under every button made the row too long). The row never
   runs past the middle of the screen, where the build button is: past
   that it carries on in a second row above.
   (2026-12-07, Pierce: no more PANELS tile and tray; the buttons out in a
   row instead, new ones forming to the left.)

   The buttons are moved into the row itself and keep their ids, classes
   and handlers, so everything that drives them still works.

   The Research Station button opens the panel of the highest-tier station
   placed, the same as the E key, and shows once there is one.
   ═══════════════════════════════════════════════════════════════════ */

const SideDock = (() => {
  // Right to left: the order they unlock in (progression.js). Compendium,
  // Achievements and Messages are there from the start; Research once a
  // station is placed; Contracts with a powered Beacon (125 kW generated);
  // Trucks at tier 2; Blueprints with a Research Station MK3; Audit with the
  // Engineering Office (reactors running); Drones at tier 4. Dev (browser
  // builds only) and Requests (never shown on PC) go last.
  const ORDER = [
    ['btn-compendium', 'Compendium'],
    ['btn-achievements', 'Achievements'],
    ['btn-msglog', 'Messages'],
    ['btn-research', 'Research'],
    ['btn-contracts', 'Contracts'],
    ['btn-trucks', 'Trucks'],
    ['hotbar-blueprint-btn', 'Blueprints'],
    ['btn-advisor', 'Audit'],
    ['btn-drones', 'Drones'],
    ['btn-requests', 'Requests'],
    ['btn-dev', 'Dev'],
  ];
  const RIGHT = 18, BOTTOM = 26;       // Recenter's corner
  const BTN = 34, PITCH = 44;          // a button, and the room each takes
  // Everything rides up by --mm-lift while a minimap is showing under it
  // (the minimap experiment is shelved in archive/minimap/; with it out,
  // the lift is 0).

  let row = null;
  const $ = (id) => document.getElementById(id);

  function injectStyle() {
    const css = `
      /* ── Recenter: the corner ── */
      body > #btn-recenter {
        bottom: calc(${BOTTOM}px + var(--mm-lift, 0px)); right: ${RIGHT + (PITCH - BTN) / 2}px; top: auto; left: auto; z-index: 39;
      }

      /* ── The row, right to left, left of Recenter ── */
      #side-dock-row {
        position: fixed; z-index: 39; display: flex; flex-direction: row-reverse; flex-wrap: wrap-reverse;
        align-items: flex-end; row-gap: 10px;
        bottom: calc(${BOTTOM}px + var(--mm-lift, 0px)); right: ${RIGHT + PITCH}px; pointer-events: none;
        max-width: calc(50vw - ${RIGHT + PITCH + 40}px);
      }
      #side-dock-row > .side-dock-item {
        position: relative !important; inset: auto !important; top: auto !important; left: auto !important;
        right: auto !important; bottom: auto !important; zoom: 1 !important; pointer-events: auto;
        margin: 0 ${(PITCH - BTN) / 2}px !important; flex: none;
      }
      #side-dock-row > .side-dock-item.sd-new { animation: sdItemIn 0.32s cubic-bezier(0.2, 0.8, 0.3, 1.3) backwards; }
      @keyframes sdItemIn { from { opacity: 0; transform: translateY(10px) scale(0.55); } to { opacity: 1; transform: none; } }
      #side-dock-row > .side-dock-item::after {
        content: attr(data-sd-label); position: absolute; bottom: calc(100% + 6px); left: 50%;
        transform: translateX(-50%); white-space: nowrap; pointer-events: none; opacity: 0; transition: opacity 0.12s;
        padding: 3px 6px; border-radius: 5px; background: rgba(8,12,18,0.92); border: 1px solid var(--ui-border-b, #2a3a4a);
        font: 600 10px/1 'Inter', system-ui, sans-serif; color: var(--text, #cfe0ee);
      }
      #side-dock-row > .side-dock-item:hover::after { opacity: 1; }

      /* ── The Research Station button ── */
      #btn-research {
        width: 34px; height: 34px; padding: 0;
        background: var(--glass, rgba(14,20,30,0.85)); border: 1px solid var(--ui-border-b, #2a3a4a);
        border-radius: 10px; color: var(--text, #cfe0ee); font-size: 15px; cursor: pointer;
        display: none; align-items: center; justify-content: center;
        -webkit-backdrop-filter: var(--blur); backdrop-filter: var(--blur); box-shadow: var(--shadow-sm);
      }
      #btn-research.unlocked { display: flex; }
      #btn-research:hover, #btn-research.open { border-color: #b088ff; color: #b088ff; }

      body.apocalypse #side-dock-row, body.gw-intro #side-dock-row, body.np-victory #side-dock-row, body.gw-fusion #side-dock-row { display: none !important; }
    `;
    const st = document.createElement('style');
    st.id = 'side-dock-style';
    st.textContent = css;
    document.head.appendChild(st);
  }

  function build() {
    injectStyle();

    row = document.createElement('div');
    row.id = 'side-dock-row';
    document.body.appendChild(row);

    // The Research Station button.
    if (!$('btn-research')) {
      const b = document.createElement('button');
      b.id = 'btn-research';
      b.title = 'Research Station (E)';
      b.textContent = '🔬';
      b.addEventListener('click', () => {
        if (typeof InspectionPanel === 'undefined') return;
        if (InspectionPanel.isOpen()) InspectionPanel.close();
        else InspectionPanel.openHighestTier();
      });
      document.body.appendChild(b);
    }

    // Every side button moves into the row, in unlock order.
    for (const [id, label] of ORDER) {
      const el = $(id);
      if (!el) continue;
      el.classList.add('side-dock-item');
      el.dataset.sdLabel = label;
      el.style.removeProperty('zoom');
      row.appendChild(el);
    }

    setInterval(tick, 400);
    tick();
  }

  // Which buttons were showing last time, so one that has just appeared
  // pops in (and the ones already there don't replay it).
  const shown = new Set();
  function tick() {
    // Research button: there once a station is.
    const rb = $('btn-research');
    if (rb && typeof EntityRegistry !== 'undefined' && typeof T !== 'undefined') {
      const any = [T.RESEARCH, T.RESEARCH2, T.RESEARCH3, T.MK4RESEARCH, T.MK5RESEARCH]
        .some(t => t && EntityRegistry.getByType(t).size > 0);
      rb.classList.toggle('unlocked', any);
      rb.classList.toggle('open', typeof InspectionPanel !== 'undefined' && InspectionPanel.isOpen());
    }
    if (!row) return;
    for (const el of row.children) {
      const vis = getComputedStyle(el).display !== 'none';
      if (vis && !shown.has(el.id)) { if (shown.size) el.classList.add('sd-new'); shown.add(el.id); }
      else if (!vis && shown.has(el.id)) { shown.delete(el.id); el.classList.remove('sd-new'); }
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();

  // Kept for callers of the old PANELS tray: there is nothing to open now.
  return { open() {}, close() {}, toggle() {}, isOpen: () => false, place() {} };
})();
