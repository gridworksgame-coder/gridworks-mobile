// ── PadGlyph: controller buttons drawn as the buttons themselves ───────────
// Controller prompts used to be keyboard-style key caps with the button's
// name in them ("A", "LT", "View"). These draw each one the way it looks on
// an Xbox pad: round face buttons with their coloured letters, bumper and
// trigger shapes, sticks, the D-pad cross, and the View (two overlapping
// squares) and Menu (three lines) symbols.
//
//   PadGlyph.el('Hold View')            one prompt, as a DocumentFragment
//   PadGlyph.el('View + Hold L3 + A')   a combo: glyphs joined by "+"
//   PadGlyph.text(str)                  str as nodes, every "VIEW" / "View"
//                                       button mention swapped for its symbol
//   PadGlyph.upgrade(root)              every <kbd> under root redrawn
//
// Used by the tutorial cards (tutorial_system.js), Options ▸ Controls ▸
// Controller (index.html) and the on-screen keyboard's hints
// (gamepad_input.js). The styles are injected here so every version shares them.
const PadGlyph = (() => {
  const SVG = 'xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true"';
  const ICON = {
    // Two overlapping rounded squares: the View button.
    view: `<svg ${SVG}><rect x="4.5" y="4.5" width="10" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="9.5" y="9.5" width="10" height="10" rx="2" fill="currentColor"/></svg>`,
    // Three lines: the Menu button.
    menu: `<svg ${SVG}><path d="M5 7h14M5 12h14M5 17h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  };
  // The D-pad cross, with one arm lit for a direction.
  function dpad(dir) {
    const arm = { up: 'M9 2h6v7H9z', down: 'M9 15h6v7H9z', left: 'M2 9h7v6H2z', right: 'M15 9h7v6h-7z' }[dir];
    return `<svg ${SVG}><path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7z" fill="currentColor" opacity="${dir ? 0.45 : 1}"/>` +
           (arm ? `<path d="${arm}" fill="#fff"/>` : '') + '</svg>';
  }
  const FACE = { A: '#6cc24a', B: '#e5483f', X: '#3d8fe6', Y: '#f2c230' };
  const ARROW = { '←': 'left', '→': 'right', '↑': 'up', '↓': 'down' };

  // One button's markup, from its name.
  function one(name) {
    const n = name.trim();
    const u = n.toUpperCase();
    if (FACE[u]) return `<span class="pg pg-face" style="--pg-c:${FACE[u]}">${u}</span>`;
    if (u === 'LB' || u === 'RB') return `<span class="pg pg-bumper">${u}</span>`;
    if (u === 'LT' || u === 'RT') return `<span class="pg pg-trigger">${u}</span>`;
    // A stick moved is LS / RS; pressed in, L3 / R3 (ringed), so the two read apart.
    if (u === 'L3' || u === 'R3') return `<span class="pg pg-stick pg-click">${u}</span>`;
    if (u === 'LEFT STICK' || u === 'LS') return `<span class="pg pg-stick" title="Left Stick">LS</span>`;
    if (u === 'RIGHT STICK' || u === 'RS') return `<span class="pg pg-stick" title="Right Stick">RS</span>`;
    if (u === 'VIEW') return `<span class="pg pg-round" title="View">${ICON.view}</span>`;
    if (u === 'MENU') return `<span class="pg pg-round" title="Menu">${ICON.menu}</span>`;
    const dp = /^D-?PAD\s*([←→↑↓])?$/i.exec(n);
    if (dp) return `<span class="pg pg-dpad" title="D-Pad">${dpad(dp[1] && ARROW[dp[1]])}</span>`;
    return `<span class="pg pg-word">${n.replace(/[&<>]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]))}</span>`;
  }

  // A prompt: "Hold " prefixes, "+" joins a combo.
  function html(label) {
    return String(label).split(/\s*\+\s*/).map(part => {
      const m = /^hold\s+(.+)$/i.exec(part.trim());
      return m ? `<span class="pg-hold">Hold</span>${one(m[1])}` : one(part);
    }).join('<span class="pg-plus">+</span>');
  }

  function el(label) {
    const t = document.createElement('template');
    t.innerHTML = `<span class="pg-combo">${html(label)}</span>`;
    return t.content;
  }

  // Card text with the View button shown as its symbol wherever it is named
  // ("press VIEW", "VIEW + RB", "(VIEW)"). Everything else stays plain text.
  function text(str) {
    const frag = document.createDocumentFragment();
    String(str).split(/\b(VIEW)\b/).forEach((part, i) => {
      if (i % 2) frag.appendChild(el('View'));
      else if (part) frag.appendChild(document.createTextNode(part));
    });
    return frag;
  }

  // Redraw every <kbd> under root (a controls list written as key caps).
  function upgrade(root) {
    if (!root) return;
    for (const k of root.querySelectorAll('kbd')) {
      k.replaceWith(el(k.textContent));
    }
    // The "+" text nodes between caps become the glyphs' own separator.
    for (const keys of root.querySelectorAll('.ctrl-keys')) {
      for (const n of [...keys.childNodes]) {
        if (n.nodeType === 3 && n.textContent.trim() === '+') {
          const s = document.createElement('span'); s.className = 'pg-plus'; s.textContent = '+';
          n.replaceWith(s);
        }
      }
    }
  }

  const css = `
  .pg-combo { display: inline-flex; align-items: center; gap: 4px; vertical-align: middle; white-space: nowrap; }
  /* Sized to each list's text: the tutorial card's, and Options' smaller one. */
  .tut-ctrl-keys .pg-combo { font-size: 1.3em; }
  .ctrl-keys .pg-combo { font-size: 1.55em; }
  .osk-hint .pg-combo { font-size: 1.2em; margin-right: 4px; }
  .pg {
    --pg-h: 1.85em;
    display: inline-flex; align-items: center; justify-content: center;
    height: var(--pg-h); min-width: var(--pg-h); box-sizing: border-box;
    font-family: 'Inter', system-ui, sans-serif; font-weight: 800; font-size: 0.86em; line-height: 1;
    color: #e8eef3;
    background: radial-gradient(circle at 35% 30%, #4a525c, #23282e 70%);
    border: 1px solid rgba(0,0,0,0.55);
    box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(0,0,0,0.5);
    vertical-align: middle;
  }
  .pg svg { width: 66%; height: 66%; display: block; }
  /* Face buttons: filled in their colour, white letter, like the pad's own prompts. */
  .pg-face { border-radius: 50%; color: #fff; font-size: 0.95em;
    background: radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--pg-c) 70%, #fff), var(--pg-c) 55%, color-mix(in srgb, var(--pg-c) 60%, #000));
    text-shadow: 0 1px 1px rgba(0,0,0,0.55);
  }
  .pg-round { border-radius: 50%; --pg-h: 2em; }
  .pg-round svg { width: 80%; height: 80%; }
  .pg-bumper { border-radius: 0.95em 0.95em 0.3em 0.3em; padding: 0 0.55em; font-size: 0.74em; letter-spacing: 0.04em; --pg-h: 2.1em; }
  .pg-trigger { border-radius: 0.9em 0.9em 0.3em 0.3em; padding: 0 0.45em; font-size: 0.74em; letter-spacing: 0.04em; --pg-h: 2.45em; min-width: 2.1em; }
  .pg-stick { border-radius: 50%; font-size: 0.66em; letter-spacing: 0.02em; --pg-h: 2.6em;
    background: radial-gradient(circle, #343b43 0 50%, #15191d 52% 60%, #3a414a 62%);
  }
  .pg-click { box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(0,0,0,0.5), 0 0 0 2px rgba(255,255,255,0.22); }
  .pg-dpad { background: none; border: none; box-shadow: none; color: #b9c4cc; --pg-h: 1.9em; }
  .pg-dpad svg { width: 100%; height: 100%; filter: drop-shadow(0 1px 1px rgba(0,0,0,0.6)); }
  .pg-word { border-radius: 0.5em; padding: 0 0.5em; font-weight: 700; font-size: 0.78em; }
  .pg-hold { font-size: 0.82em; color: var(--text-dim, #9aa6b0); margin-right: 1px; }
  .pg-plus { color: var(--text-dim, #9aa6b0); font-weight: 700; padding: 0 1px; }
  .tut-text .pg-combo { margin: 0 1px; }
  `;
  if (typeof document !== 'undefined') {
    const st = document.createElement('style');
    st.id = 'pad-glyph-css';
    st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
    // Options ▸ Controls ▸ Controller is written in index.html as key caps.
    const upPanel = () => upgrade(document.getElementById('controls-list-pad'));
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', upPanel);
    else upPanel();
  }

  return { el, html, text, upgrade };
})();
