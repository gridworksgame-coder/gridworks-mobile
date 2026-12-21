/* ═══════════════════════════════════════════════════════════════════
   CLICK RESCUE
   Many panels rebuild their contents every game tick (10 a second):
   the building info panel (`body.innerHTML = ''` in buildContent), the
   inspectors, the stats and plant panels... A click is a press and a
   release on the SAME element, and the browser drops it when the element
   pressed was replaced before the release: with a tick every 100 ms, most
   ordinary clicks (80-150 ms from press to release) lost the race, and the
   player had to press again and again (Pierce, 2026-12-21: "having to
   press things repeatedly"). A few buttons had been moved to mousedown one
   by one; this fixes them all.

   On a left press, the element pressed is remembered with a way to find it
   again: the nearest ancestor with an id, the child-index path from there,
   and a signature (tag, class, text without digits, so a counter ticking
   over doesn't matter). On the release, if that element is gone from the
   page, its replacement is looked up by path (or, failing that, by the
   signature alone if it is unique under the anchor), and if the pointer is
   still over the replacement it gets the click the browser didn't send.
   Only when no click reached it on its own (checked after the release).
   ═══════════════════════════════════════════════════════════════════ */
(() => {
  let press = null;     // { el, anchor, anchorId, path, sig, x, y }
  let clickedAt = null; // target of the last click the browser sent

  const CLICKABLE = 'button, a, [onclick], [data-action], [role="button"], .btn, label, input, select, summary';
  const sig = el => el.tagName + '|' + (typeof el.className === 'string' ? el.className : '') + '|' +
    (el.textContent || '').replace(/[\d.,:%$£€+\-−]+/g, '#').replace(/\s+/g, ' ').trim().slice(0, 80);

  function remember(target) {
    const el = (target.closest && target.closest(CLICKABLE)) || target;
    if (!el || el === document.body || el === document.documentElement) return null;
    if (el.tagName === 'CANVAS') return null;
    let anchor = el.parentElement, path = [], node = el;
    while (anchor && !anchor.id && anchor !== document.body) {
      path.unshift(Array.prototype.indexOf.call(anchor.children, node));
      node = anchor; anchor = anchor.parentElement;
    }
    if (!anchor) return null;
    path.unshift(Array.prototype.indexOf.call(anchor.children, node));
    return { el, anchor, anchorId: anchor.id || null, path, sig: sig(el) };
  }

  function relocate(p) {
    let anchor = p.anchor.isConnected ? p.anchor : (p.anchorId && document.getElementById(p.anchorId));
    if (!anchor) return null;
    let n = anchor;
    for (const i of p.path) { n = n && n.children[i]; if (!n) break; }
    if (n && n !== p.el && sig(n) === p.sig) return n;
    // Rows above it changed count: look for the one element like it.
    let hit = null;
    for (const c of anchor.querySelectorAll(p.el.tagName)) {
      if (c !== p.el && sig(c) === p.sig) { if (hit) return null; hit = c; }
    }
    return hit;
  }

  window.addEventListener('mousedown', e => {
    press = null;
    if (e.button !== 0 || !(e.target instanceof Element)) return;
    const p = press = remember(e.target);
    if (!p) return;
    p.x = e.clientX; p.y = e.clientY;
    // A control that acts on the press itself (several were moved to
    // mousedown to dodge the rebuilds) says so with preventDefault: no
    // click for it, or it would act twice.
    setTimeout(() => { if (e.defaultPrevented && press === p) press = null; }, 0);
  }, true);

  window.addEventListener('click', e => { clickedAt = e.target; }, true);

  const under = (el, x, y) => { const over = document.elementFromPoint(x, y); return !!over && (over === el || el.contains(over)); };
  window.addEventListener('mouseup', e => {
    const p = press; press = null;
    if (!p || e.button !== 0 || p.el.isConnected) return;
    const x = e.clientX, y = e.clientY;
    let twin = relocate(p);
    if (!twin || twin.disabled || !under(twin, x, y)) return;
    clickedAt = null;
    // The browser sends its click (if any) straight after this mouseup. One
    // sent to a common ancestor instead doesn't count: the twin's own
    // handlers (and delegated ones looking for it) never saw it. The panel
    // may have been rebuilt again in between: then the newest twin.
    setTimeout(() => {
      if (clickedAt && twin.contains(clickedAt)) return;
      if (!twin.isConnected) { twin = relocate(p); if (!twin || twin.disabled || !under(twin, x, y)) return; }
      twin.dispatchEvent(new MouseEvent('click', {
        bubbles: true, cancelable: true, view: window, button: 0, detail: 1,
        clientX: x, clientY: y, screenX: e.screenX, screenY: e.screenY,
        shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, altKey: e.altKey, metaKey: e.metaKey,
      }));
    }, 0);
  }, true);
})();
