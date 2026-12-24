/* ═══════════════════════════════════════════════════════════════════
   RENDER: OIL & NUCLEAR CHAINS
   Chemical plant, fuel processing, nuclear reactor, cooling tower,
   protectors, deposits, pump jacks, oil storage, and refinery.
   ═══════════════════════════════════════════════════════════════════ */

function renderFuelGenerator(e, px, py, t) {
    if (_nkOK(e, 'fg', 7, 6)) return _fgArt(e, px, py, t);
    // Skid-mounted diesel genset (SiteYard lays the slab), laid out left → right
    // the way a real one is: radiator + pusher fan, a yellow inline-6 with
    // an inspection cutaway (pistons follow the crank phase and flash on the
    // power stroke), turbo and glowing exhaust manifold feeding a horizontal
    // silencer and a tall stack whose rain-cap flap lifts with RPM, the
    // flywheel housing, then a blue alternator and its terminal box cabled
    // to a steel control cabinet (tach, heat, throttle, fuel, LEDs). The skid
    // is the fuel tank: the FUEL IN spool at row + 3.5 tiles (the sim's inlet
    // tile) runs straight into it, and a pad-mount transformer stands in
    // front. Engine state comes from OilSystem.tickFuelEngine.
    // Layout is in units of S (the footprint is 200 units wide).
    const w  = (e.width  || 7) * TILE;
    const h  = (e.height || 6) * TILE;
    const S  = w / 200;
    const X  = u => px + u*S, Y = u => py + u*S;
    const TAU = Math.PI * 2;

    const on       = !!e._fuelled;
    const rpm      = e._fgRpm   || 0;
    const heat     = e._fgHeat  || 0;
    const phase    = e._fgPhase || 0;
    const state    = e._fgState || (on ? 'running' : 'nofuel');
    const throttle = e._fgThrottle || 'normal';
    const critical = state === 'critical';
    const tripped  = state === 'overheat' || critical;
    const cranking = state === 'cranking';
    const burning  = on && state !== 'coasting';
    const detail   = Camera.zoom > 0.5;
    const fuelPct  = Math.min(1, (e._fuelTank || 0) / 60);
    const hot      = Math.max(0, Math.min(1, (heat - 0.35) / 0.65));
    const blink    = Math.sin(t * 9) > 0;
    const lerp     = (a, b, k) => Math.round(a + (b - a) * k);
    const accent   = '#ffa020';
    // Genset livery: deep yellow, dulled while the engine is dead.
    const liv = on ? ['#f6c83c', '#dca422', '#8a6210'] : ['#b8963a', '#927226', '#5a4410'];
    const grad = (y0, y1, a, b, c) => {
      const g = ctx.createLinearGradient(0, y0, 0, y1);
      g.addColorStop(0, a); g.addColorStop(0.4, b); g.addColorStop(1, c);
      return g;
    };
    const rr = (x, y, ww, hh, r, fill, stroke, lw) => {
      ctx.beginPath(); ctx.roundRect(x, y, ww, hh, r);
      if (fill)   { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || S; ctx.stroke(); }
    };
    const shadow = (x, y, ww, hh, r) => rr(x + 4*S, y + 5*S, ww, hh, r, 'rgba(0,0,0,0.3)');
    const heatTint = (a, b, k) => `rgb(${lerp(a[0], b[0], k)},${lerp(a[1], b[1], k)},${lerp(a[2], b[2], k)})`;
    const wheel = (wx, wy, r, ang, spokes, rim) => {
      ctx.fillStyle = '#1a1a1c'; ctx.strokeStyle = rim; ctx.lineWidth = 1.4*S;
      ctx.beginPath(); ctx.arc(wx, wy, r, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.lineWidth = 1.1*S;
      for (let s = 0; s < spokes; s++) { const sa = ang + (s / spokes) * TAU; ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + Math.cos(sa) * r * 0.85, wy + Math.sin(sa) * r * 0.85); ctx.stroke(); }
      ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(wx, wy, 1.6*S, 0, TAU); ctx.fill();
    };
    ctx.save();

    const stubY = py + TILE*3 + TILE/2;

    // No slab of its own: SiteYard lays the concrete yard (and its props)
    // under the plant. Just an oil stain where the skid drips.
    if (detail) {
      ctx.fillStyle = 'rgba(30,26,20,0.2)';
      ctx.beginPath(); ctx.ellipse(X(84), Y(121), 20*S, 3.5*S, 0, 0, TAU); ctx.fill();
    }

    // ── Ambient heat glow ──
    if ((on || hot > 0.3) && detail) {
      ctx.save();
      ctx.globalAlpha = (0.12 + 0.16 * hot) + 0.06 * Math.sin(t * 2.3);
      const gx = X(82), gy = Y(64);
      const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, w * 0.42);
      g.addColorStop(0, `rgb(255,${lerp(150, 50, hot)},20)`);
      g.addColorStop(1, 'rgba(255,80,10,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(gx, gy, w*0.42, 0, TAU); ctx.fill();
      ctx.restore();
    }

    // ── Sub-base fuel tank: the skid the whole set bolts to ──
    shadow(X(16), Y(94), 146*S, 23*S, 2*S);
    rr(X(16), Y(94), 146*S, 23*S, 2*S, grad(Y(94), Y(117), '#5c6066', '#3e4248', '#1c1e22'), '#121416', S);
    ctx.fillStyle = '#74787e'; ctx.fillRect(X(14), Y(92.5), 150*S, 2.5*S);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(X(16), Y(96), 146*S, 1.2*S);
    if (detail) {
      ctx.strokeStyle = 'rgba(10,12,14,0.5)'; ctx.lineWidth = 0.8*S;
      ctx.beginPath();
      for (const u of [54, 92, 130]) { ctx.moveTo(X(u), Y(96)); ctx.lineTo(X(u), Y(116)); }
      ctx.stroke();
    }
    ctx.fillStyle = on ? '#f0b030' : '#a07a30';
    ctx.font = `bold ${Math.max(5, 7*S)}px Arial, sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('DIESEL', X(24), Y(106));
    ctx.textBaseline = 'alphabetic';
    // flammable placard
    ctx.save(); ctx.translate(X(68), Y(105.5)); ctx.rotate(Math.PI / 4);
    rr(-3.6*S, -3.6*S, 7.2*S, 7.2*S, 0.6*S, '#d02818', '#f4f0e8', 0.8*S);
    ctx.restore();
    if (detail) {
      ctx.fillStyle = '#f4f0e8';
      ctx.beginPath(); ctx.moveTo(X(68), Y(102.6)); ctx.quadraticCurveTo(X(70.2), Y(105.6), X(68), Y(107.8)); ctx.quadraticCurveTo(X(65.8), Y(105.6), X(68), Y(102.6)); ctx.fill();
    }
    // sight gauge
    const sgX = X(98), sgY = Y(102.5), sgW = 54*S, sgH = 6*S;
    rr(sgX - S, sgY - S, sgW + 2*S, sgH + 2*S, 1.5*S, '#1a1c1e', '#7a7e84', 0.7*S);
    ctx.fillStyle = '#0e0c08'; ctx.fillRect(sgX, sgY, sgW, sgH);
    ctx.fillStyle = fuelPct < 0.1 && blink ? '#ff3020' : '#ffb030';
    ctx.fillRect(sgX, sgY, sgW * Math.max(fuelPct, 0.04), sgH);
    if (detail) {
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(sgX, sgY + 0.6*S, sgW * Math.max(fuelPct, 0.04), 1.2*S);
      ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 0.6*S;
      ctx.beginPath();
      for (let k = 1; k < 4; k++) { ctx.moveTo(sgX + sgW*k/4, sgY); ctx.lineTo(sgX + sgW*k/4, sgY + sgH); }
      ctx.stroke();
      ctx.fillStyle = '#c8ccd0'; ctx.font = `bold ${Math.max(3.5, 4*S)}px Arial, sans-serif`; ctx.textAlign = 'center';
      ctx.fillText('E', sgX + 2*S, sgY + sgH + 5*S); ctx.fillText('F', sgX + sgW - 2*S, sgY + sgH + 5*S);
    }

    // ── Radiator + pusher fan ──
    const rdX = X(14), rdY = Y(30), rdW = 30*S, rdH = 63*S;
    shadow(rdX, rdY, rdW, rdH, 2*S);
    rr(rdX, rdY, rdW, rdH, 2*S, grad(rdY, rdY + rdH, liv[0], liv[1], liv[2]), '#3a2a08', S);
    rr(rdX + 3*S, rdY + 7*S, rdW - 6*S, rdH - 12*S, 1.5*S, '#262a2c');
    if (detail) {
      ctx.strokeStyle = 'rgba(96,104,108,0.5)'; ctx.lineWidth = 0.7*S;
      ctx.beginPath();
      for (let y = rdY + 8.5*S; y < rdY + rdH - 5.5*S; y += 2.2*S) { ctx.moveTo(rdX + 4*S, y); ctx.lineTo(rdX + rdW - 4*S, y); }
      ctx.stroke();
    }
    rr(X(25), Y(26), 8*S, 5*S, 1.5*S, '#c0c4c8', '#2a2e30', 0.8*S);   // header tank cap
    const fcx = X(29), fcy = Y(61.5), fanR = 11.5*S;
    ctx.fillStyle = '#121416'; ctx.beginPath(); ctx.arc(fcx, fcy, fanR + 1.8*S, 0, TAU); _fillMetalG(ctx);
    ctx.strokeStyle = '#7a8286'; ctx.lineWidth = 1.3*S; ctx.stroke();
    ctx.save(); ctx.translate(fcx, fcy);
    const blur = Math.min(1, rpm);
    for (let b = 0; b < 5; b++) {
      const ba = phase * 1.1 + (b/5) * TAU;
      ctx.fillStyle = rpm > 0.02 ? `rgba(170,178,184,${0.88 - 0.48*blur})` : '#7a8286';
      ctx.beginPath(); ctx.ellipse(Math.cos(ba)*fanR*0.5, Math.sin(ba)*fanR*0.5, fanR*0.44, fanR*0.15, ba + 0.25, 0, TAU); ctx.fill();
    }
    if (blur > 0.5 && detail) { ctx.fillStyle = `rgba(150,160,166,${(blur - 0.5)*0.35})`; ctx.beginPath(); ctx.arc(0, 0, fanR*0.92, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#d8a020'; ctx.beginPath(); ctx.arc(0, 0, 2.8*S, 0, TAU); ctx.fill();
    if (detail) {
      // wire guard
      ctx.strokeStyle = 'rgba(200,206,210,0.45)'; ctx.lineWidth = 0.6*S;
      ctx.beginPath(); ctx.arc(0, 0, fanR*0.55, 0, TAU); ctx.moveTo(-fanR, 0); ctx.lineTo(fanR, 0); ctx.moveTo(0, -fanR); ctx.lineTo(0, fanR); ctx.stroke();
    }
    ctx.restore();
    // coolant hoses
    ctx.strokeStyle = '#161616'; ctx.lineWidth = 3*S; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(X(43), Y(36)); ctx.quadraticCurveTo(X(48), Y(35), X(50), Y(43)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(43), Y(87)); ctx.quadraticCurveTo(X(47), Y(87), X(49), Y(82)); ctx.stroke();
    ctx.lineCap = 'butt';

    // ── Silencer on its brackets, and the stack ──
    ctx.fillStyle = '#2a2d31';
    for (const u of [70, 106]) ctx.fillRect(X(u), Y(31), 2.5*S, 12*S);
    const slX = X(56), slY = Y(19), slW = 72*S, slH = 13*S;
    shadow(slX, slY, slW, slH, slH/2);
    rr(slX, slY, slW, slH, slH/2,
       grad(slY, slY + slH, heatTint([214, 218, 222], [255, 170, 110], hot), heatTint([150, 156, 162], [214, 96, 46], hot), heatTint([70, 74, 80], [120, 40, 20], hot)),
       '#22262a', 0.9*S);
    if (detail) {
      // perforated heat shield + end-cap seams
      ctx.fillStyle = 'rgba(30,32,36,0.45)';
      for (let i = 0; i < 13; i++) for (let j = 0; j < 2; j++) {
        ctx.beginPath(); ctx.arc(X(66 + i*4.4 + (j ? 2.2 : 0)), Y(23.5 + j*4), 0.65*S, 0, TAU); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(20,22,26,0.55)'; ctx.lineWidth = 0.8*S;
      ctx.beginPath(); ctx.moveTo(X(62), slY + S); ctx.lineTo(X(62), slY + slH - S); ctx.moveTo(X(122), slY + S); ctx.lineTo(X(122), slY + slH - S); ctx.stroke();
    }

    const sx = X(65.5), stkTop = Y(-7), stkBase = Y(21), sw = 10*S;
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(sx - sw/2 + 4*S, stkTop + 5*S, sw, stkBase - stkTop);
    const sg = ctx.createLinearGradient(sx - sw/2, 0, sx + sw/2, 0);
    sg.addColorStop(0, '#8a8e92'); sg.addColorStop(0.45, '#e0e4e6'); sg.addColorStop(1, '#4a4e52');
    ctx.fillStyle = sg; ctx.fillRect(sx - sw/2, stkTop, sw, stkBase - stkTop);
    ctx.fillStyle = `rgba(${lerp(60, 255, hot)},${lerp(50, 90, hot)},20,${0.25 + hot*0.6})`; ctx.fillRect(sx - sw/2, stkBase - 9*S, sw, 9*S);
    ctx.fillStyle = '#5a5e62';
    for (const u of [5, 15]) ctx.fillRect(sx - sw/2 - 0.8*S, stkTop + u*S, sw + 1.6*S, 1.6*S);
    ctx.fillStyle = '#1e1e20'; ctx.beginPath(); ctx.ellipse(sx, stkTop, sw/2 + 0.6*S, 1.8*S, 0, 0, TAU); ctx.fill();

    // ═══ Engine assembly — shakes with RPM ═══
    ctx.save();
    if (rpm > 0.02) {
      const shake = S * (cranking ? 0.9 : 0.45) * Math.min(1.4, rpm + (cranking ? 0.6 : 0));
      ctx.translate(Math.sin(t * 71) * shake, Math.cos(t * 53) * shake);
    }
    shadow(X(46), Y(43), 82*S, 50*S, 3*S);
    // sump / oil pan
    rr(X(50), Y(81), 64*S, 12*S, 2*S, grad(Y(81), Y(93), liv[1], liv[2], '#4a3408'), '#3a2a08', S);
    // block
    rr(X(46), Y(47), 72*S, 37*S, 3*S, grad(Y(47), Y(84), liv[0], liv[1], liv[2]),
       tripped ? (blink ? '#ff3020' : '#802010') : '#3a2a08', 1.5*S);
    // head deck
    rr(X(47), Y(42.5), 70*S, 6*S, 1.5*S, '#3e4246', '#1e2022', 0.8*S);
    // fuel injector rail along the head
    ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 1.8*S;
    ctx.beginPath(); ctx.moveTo(X(49), Y(45.5)); ctx.lineTo(X(115), Y(45.5)); ctx.stroke();
    if (burning && detail) {
      ctx.strokeStyle = 'rgba(255,176,48,0.95)'; ctx.lineWidth = 0.9*S;
      ctx.setLineDash([2*S, 3*S]); ctx.lineDashOffset = -t*14*S;
      ctx.beginPath(); ctx.moveTo(X(49), Y(45.5)); ctx.lineTo(X(115), Y(45.5)); ctx.stroke();
      ctx.setLineDash([]); ctx.lineDashOffset = 0;
    }

    // Inspection cutaway: an inline-6, firing order 1-5-3-6-2-4
    const bayX = X(50), bayY = Y(51.5), bayW = 64*S, bayH = 28*S;
    rr(bayX, bayY, bayW, bayH, 2*S, '#141008', '#2a1e06', S);
    const FIRE = [0, 4, 2, 5, 1, 3].map(k => k * TAU / 6);
    const pitch = bayW / 6, cylW = pitch * 0.76, cylH = bayH - 3*S, cylY = bayY + 1.5*S;
    for (let i = 0; i < 6; i++) {
      const cylX = bayX + i*pitch + (pitch - cylW)/2;
      const a    = phase + FIRE[i];
      const pos  = (1 - Math.cos(a)) / 2;
      const pY   = cylY + 2*S + pos * (cylH - 9*S);
      ctx.fillStyle = '#0a0804';
      ctx.strokeStyle = heatTint([90, 90, 96], [230, 70, 30], hot);
      ctx.lineWidth = 1.1*S;
      ctx.beginPath(); ctx.roundRect(cylX, cylY, cylW, cylH, 1.5*S); ctx.fill(); ctx.stroke();
      if (burning) {
        const ph = ((a % TAU) + TAU) % TAU;
        if (ph < 1.0) {
          const k = 1 - ph;
          const boost = throttle === 'overdrive' ? 1 : throttle === 'eco' ? 0.55 : 0.8;
          ctx.fillStyle = `rgba(255,${lerp(220, 120, k)},50,${k * 0.8 * boost})`;
          ctx.fillRect(cylX + 1.1*S, cylY + 1.1*S, cylW - 2.2*S, Math.max(0, pY - cylY - 1.1*S));
        }
      }
      if (detail) {
        ctx.strokeStyle = '#8a8c90'; ctx.lineWidth = 1.3*S;
        ctx.beginPath(); ctx.moveTo(cylX + cylW/2, pY + 4*S); ctx.lineTo(cylX + cylW/2 + Math.sin(a) * 1.8*S, cylY + cylH); ctx.stroke();
      }
      const pg = ctx.createLinearGradient(cylX, 0, cylX + cylW, 0);
      pg.addColorStop(0, '#9aa0a4'); pg.addColorStop(0.5, '#e8ecee'); pg.addColorStop(1, '#6a7074');
      ctx.fillStyle = on ? pg : '#5a5c60';
      ctx.beginPath(); ctx.roundRect(cylX + 0.8*S, pY, cylW - 1.6*S, 4*S, S); ctx.fill();
    }
    // crank damper pulley at the front of the sump
    wheel(X(52), Y(88), 5*S, phase, 5, on ? '#c8ccd0' : '#5a5c60');

    // Rocker covers (one per cylinder, heat-tinted chrome)
    for (let i = 0; i < 6; i++) {
      const vx = bayX + i*pitch + pitch*0.08, vw = pitch*0.84, vy = Y(36.5);
      rr(vx, vy, vw, 7*S, 2*S,
         grad(vy, vy + 7*S, heatTint([234, 238, 240], [255, 150, 90], hot), heatTint([170, 176, 182], [220, 100, 50], hot), heatTint([100, 106, 112], [170, 50, 24], hot)),
         '#2a2c30', 0.7*S);
      if (detail) {
        ctx.fillStyle = 'rgba(40,40,44,0.6)';
        ctx.beginPath(); ctx.arc(vx + vw*0.25, vy + 3.5*S, 0.8*S, 0, TAU); ctx.arc(vx + vw*0.75, vy + 3.5*S, 0.8*S, 0, TAU); ctx.fill();
      }
    }
    // Exhaust manifold along the top, into the turbo
    ctx.fillStyle = heatTint([66, 60, 54], [214, 72, 22], hot);
    ctx.strokeStyle = heatTint([110, 100, 90], [255, 140, 40], hot);
    ctx.lineWidth = 1.1*S;
    if (hot > 0.5 && detail) { ctx.shadowColor = '#ff3010'; ctx.shadowBlur = 10*S*(hot - 0.5)*2; }
    ctx.beginPath(); ctx.roundRect(X(50), Y(32.5), 68*S, 4.5*S, 2.2*S); ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0;
    // up-pipe into the silencer
    ctx.fillStyle = heatTint([80, 76, 70], [200, 70, 24], hot); ctx.fillRect(X(118.5), Y(29), 5*S, 6*S);
    // Turbocharger
    const tbX = X(121), tbY = Y(36), tbR = 6.5*S;
    ctx.fillStyle = heatTint([124, 128, 132], [204, 72, 40], hot);
    ctx.beginPath(); ctx.arc(tbX, tbY, tbR, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#2a2a2e'; ctx.lineWidth = S; ctx.stroke();
    ctx.save(); ctx.translate(tbX, tbY); ctx.rotate(phase * 3);
    ctx.strokeStyle = '#e0e4e8'; ctx.lineWidth = 0.9*S;
    for (let b = 0; b < 6; b++) { ctx.rotate(Math.PI/3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(tbR*0.4, -tbR*0.2, tbR*0.75, 0); ctx.stroke(); }
    ctx.restore();

    // Flywheel housing (bell) and the flywheel through its inspection port
    ctx.fillStyle = '#3a3e44'; ctx.strokeStyle = '#16181c'; ctx.lineWidth = S;
    ctx.beginPath(); ctx.moveTo(X(117), Y(45)); ctx.lineTo(X(129), Y(49)); ctx.lineTo(X(129), Y(92)); ctx.lineTo(X(117), Y(93)); ctx.closePath(); ctx.fill(); ctx.stroke();
    wheel(X(123), Y(82), 4.5*S, phase, 4, on ? '#c8ccd0' : '#5a5c60');
    ctx.restore();
    // ═══ end shaking engine assembly ═══

    // ── Alternator ──
    const alX = X(129), alY = Y(50), alW = 31*S, alH = 43*S;
    shadow(alX, alY, alW, alH, 5*S);
    const ag = ctx.createLinearGradient(0, alY, 0, alY + alH);
    ag.addColorStop(0, on ? '#3e6eae' : '#33435a'); ag.addColorStop(0.32, on ? '#94bcea' : '#5a6a80'); ag.addColorStop(1, on ? '#1c385e' : '#18202c');
    rr(alX, alY, alW, alH, 5*S, ag, '#101824', S);
    if (detail) {
      ctx.strokeStyle = 'rgba(10,20,34,0.45)'; ctx.lineWidth = 0.8*S;
      ctx.beginPath();
      for (let u = 133; u < 152; u += 3.5) { ctx.moveTo(X(u), Y(52)); ctx.lineTo(X(u), Y(62)); ctx.moveTo(X(u), Y(86)); ctx.lineTo(X(u), Y(91)); }
      ctx.stroke();
    }
    // vented end bell
    rr(X(153), Y(53), 7*S, 37*S, 3*S, on ? '#24426a' : '#1a2230', '#0c121c', 0.8*S);
    if (detail) {
      ctx.fillStyle = '#081018';
      for (let k = 0; k < 6; k++) ctx.fillRect(X(154.5), Y(57 + k*5.2), 4*S, 2*S);
    }
    // rotor seen through the side vent
    const rwx = X(141), rwy = Y(74), rwr = 8*S;
    ctx.fillStyle = '#0c1420'; ctx.beginPath(); ctx.arc(rwx, rwy, rwr, 0, TAU); _fillMetalG(ctx);
    ctx.save(); ctx.translate(rwx, rwy); ctx.rotate(phase);
    ctx.strokeStyle = on ? '#c87a3a' : '#5a4030'; ctx.lineWidth = 1.5*S;
    for (let s = 0; s < 4; s++) { ctx.rotate(Math.PI/4); ctx.beginPath(); ctx.moveTo(-rwr*0.8, 0); ctx.lineTo(rwr*0.8, 0); ctx.stroke(); }
    ctx.restore();
    if (on) { ctx.fillStyle = `rgba(120,200,255,${0.15 + 0.15*Math.sin(t*6)})`; ctx.beginPath(); ctx.arc(rwx, rwy, rwr, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = on ? '#80b0e0' : '#3a4a5a'; ctx.lineWidth = 1.3*S;
    ctx.beginPath(); ctx.arc(rwx, rwy, rwr, 0, TAU); ctx.stroke();
    // feet onto the skid rail
    ctx.fillStyle = '#22262a';
    for (const u of [132, 152]) ctx.fillRect(X(u), Y(91), 5*S, 2.5*S);
    // terminal box + cable conduit to the cabinet
    rr(X(132), Y(42), 19*S, 9*S, 1.5*S, '#4a5462', '#1a2028', 0.8*S);
    if (detail) { ctx.fillStyle = '#e8b820'; ctx.fillRect(X(134), Y(44.5), 4*S, 4*S); _spBolt(X(136), Y(46.5), 0.45*S, '#1a1a1a'); }
    ctx.strokeStyle = '#1e2226'; ctx.lineWidth = 2.6*S; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(X(151), Y(46.5)); ctx.lineTo(X(166), Y(46.5)); ctx.stroke();
    if (on && detail && Math.sin(t * 23 + phase) > 0.9) {
      ctx.strokeStyle = 'rgba(160,220,255,0.95)'; ctx.lineWidth = 0.9*S;
      ctx.beginPath(); ctx.moveTo(X(151), Y(43)); ctx.lineTo(X(155), Y(39)); ctx.lineTo(X(153), Y(36)); ctx.lineTo(X(158), Y(32)); ctx.stroke();
    }

    // ── Stack top: rain-cap flap lifts with RPM, smoke follows the throttle ──
    const puffs = throttle === 'overdrive' ? 7 : throttle === 'eco' ? 3 : 5;
    const smokeDark = throttle === 'overdrive' ? 0.55 : throttle === 'eco' ? 0 : 0.25;
    if (e._scrubber) {
      // Capped — the exhaust is ducted off to the scrubber instead.
      rr(sx - sw/2 - 1.5*S, stkTop - 2*S, sw + 3*S, 3.5*S, 1*S, '#2e4e44');
    } else {
      const kick = (e._fgBackfire || 0) > 0 || (e._fgIgniteFx || 0) > 0;
      const lift = kick ? 1.45 : rpm > 0.02 ? Math.min(1.25, 0.3 + rpm * 0.7) + Math.sin(t * 31) * 0.1 * Math.min(1, rpm) : 0;
      ctx.save(); ctx.translate(sx + sw/2 + 0.6*S, stkTop); ctx.rotate(-lift);
      rr(-sw - 1.6*S, -1.6*S, sw + 1.6*S, 3.2*S, 1.2*S, grad(-1.6*S, 1.6*S, '#c8ccd0', '#8a9094', '#4a4e52'), '#24272a', 0.7*S);
      ctx.restore();
      ctx.fillStyle = '#2a2c30'; ctx.beginPath(); ctx.arc(sx + sw/2 + 0.6*S, stkTop, 1.2*S, 0, TAU); ctx.fill();
    }
    if (detail && !e._scrubber) {
      if (burning) {
        for (let k = 0; k < puffs; k++) {
          const puffT = (t * 0.6 * Math.max(0.6, rpm) + k/puffs) % 1;
          ctx.save(); ctx.globalAlpha = (1-puffT) * 0.5;
          const g0 = lerp(140, 40, smokeDark);
          ctx.fillStyle = `rgb(${g0},${g0 - 6},${g0 - 14})`;
          ctx.beginPath(); ctx.arc(sx + Math.sin(puffT*3 + k)*3*S + puffT*10*S, stkTop - 2*S - puffT*32*S, (3.5 + puffT*10)*S, 0, TAU); ctx.fill();
          ctx.restore();
        }
      }
      if (cranking) {
        for (let k = 0; k < 2; k++) {
          const puffT = (t * 1.8 + k * 0.5) % 1;
          ctx.save(); ctx.globalAlpha = (1-puffT) * 0.3;
          ctx.fillStyle = '#8a8478';
          ctx.beginPath(); ctx.arc(sx + puffT*3*S, stkTop - puffT*18*S, (2 + puffT*5)*S, 0, TAU); ctx.fill();
          ctx.restore();
        }
      }
      if ((e._fgIgniteFx || 0) > 0) {
        const k = 1 - e._fgIgniteFx / 1.2;
        for (let j = 0; j < 3; j++) {
          ctx.save(); ctx.globalAlpha = (1 - k) * 0.75;
          ctx.fillStyle = j === 1 ? '#221e18' : '#141210';
          ctx.beginPath(); ctx.arc(sx + (j-1)*5*S*k, stkTop - k*(26 + j*8)*S, (6 + k*(16 + j*4))*S, 0, TAU); ctx.fill();
          ctx.restore();
        }
      }
      if ((e._fgBackfire || 0) > 0) {
        const k = e._fgBackfire / 0.4;
        const fh = (14 + 14 * k) * S;
        ctx.save(); ctx.globalAlpha = Math.min(1, k * 1.4);
        const fg = ctx.createLinearGradient(sx, stkTop, sx, stkTop - fh);
        fg.addColorStop(0, '#fff0a0'); fg.addColorStop(0.4, '#ff9020'); fg.addColorStop(1, 'rgba(255,40,0,0)');
        ctx.fillStyle = fg;
        ctx.beginPath(); ctx.moveTo(sx - 4.5*S, stkTop - 1*S); ctx.quadraticCurveTo(sx - 6*S, stkTop - fh*0.6, sx, stkTop - fh); ctx.quadraticCurveTo(sx + 6*S, stkTop - fh*0.6, sx + 4.5*S, stkTop - 1*S); ctx.fill();
        ctx.restore();
      }
    }

    // ── Flue-gas scrubber (fitted from the panel): the stack tees into a
    // duct that runs over the silencer to an absorber tower standing on the
    // alternator's terminal box, which vents clean vapour. ──
    if (e._scrubber) {
      const scX = X(141.5), scR = 9*S, scTop = Y(4), scBase = Y(43);
      const dY = Y(10.5);
      _scrubberDuct([[sx, dY], [scX - scR, dY]], S, t, burning);
      _scrubberTower(scX, scTop, scBase, scR, S, t, burning);
      if (burning && detail) _scrubberVapour(scX, scTop - 4*S, S, t, puffs, 0.9);
    }

    // Steam off an overheating block
    if (detail && (heat > 0.85 || tripped)) {
      const amt = tripped ? 1 : (heat - 0.85) / 0.15;
      for (let k = 0; k < 4; k++) {
        const st = (t * 0.45 + k * 0.25) % 1;
        ctx.save(); ctx.globalAlpha = (1 - st) * 0.4 * amt;
        ctx.fillStyle = '#eeeee8';
        ctx.beginPath(); ctx.arc(X(76 + 14*k) + Math.sin(st*5 + k)*3*S, Y(33) - st*24*S, (3 + st*7)*S, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }

    // ── Front of the skid: pad-mount transformer, extinguisher ──
    // conduit from the alternator down the tank face to the transformer
    ctx.strokeStyle = '#1e2226'; ctx.lineWidth = 2.2*S; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(X(157), Y(91)); ctx.lineTo(X(157), Y(126)); ctx.lineTo(X(152), Y(126)); ctx.stroke();
    // pad-mount transformer
    const tfX = X(116), tfY = Y(124), tfW = 36*S, tfH = 21*S;
    shadow(tfX, tfY, tfW, tfH, 1.5*S);
    rr(tfX, tfY, tfW, tfH, 1.5*S, grad(tfY, tfY + tfH, '#6e806e', '#5a6a5a', '#3a463a'), '#1e261e', S);
    if (detail) {
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = S;
      ctx.beginPath();
      for (let x = tfX + 3*S; x < tfX + tfW - 2*S; x += 3*S) { ctx.moveTo(x, tfY + 3*S); ctx.lineTo(x, tfY + tfH - 2*S); }
      ctx.stroke();
    }
    for (let k = 0; k < 3; k++) {
      const ix = tfX + tfW*(0.2 + k*0.3), iy = tfY - 1*S;
      ctx.fillStyle = '#c8704a';
      for (let q = 0; q < 3; q++) { ctx.beginPath(); ctx.ellipse(ix, iy - q*2.6*S, 2.4*S, 1.1*S, 0, 0, TAU); ctx.fill(); }
      if (on && detail && Math.sin(t*11 + k*2.3) > 0.93) {
        ctx.strokeStyle = 'rgba(210,245,255,0.95)'; ctx.lineWidth = 1*S;
        ctx.beginPath(); ctx.moveTo(ix, iy - 7*S); ctx.lineTo(ix + 3*S, iy - 10*S); ctx.lineTo(ix - 1*S, iy - 13*S); ctx.stroke();
      }
    }
    // extinguisher by the cabinet
    if (detail) {
      rr(X(185), Y(124), 6*S, 15*S, 2.5*S, '#c82418', '#4a0c08', 0.7*S);
      ctx.fillStyle = '#1a1a1a'; ctx.fillRect(X(186.8), Y(121.5), 2.4*S, 3*S);
      ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(X(186), Y(126), 1.2*S, 10*S);
    }

    // ── Control cabinet ──
    const cbX = X(165), cbY = Y(28), cbW = 31*S, cbH = 90*S;
    shadow(cbX, cbY, cbW, cbH, 3*S);
    const cg = ctx.createLinearGradient(cbX, 0, cbX + cbW, 0);
    cg.addColorStop(0, '#b8bec4'); cg.addColorStop(1, '#6a7076');
    rr(cbX, cbY, cbW, cbH, 3*S, cg, '#2a2e32', S);
    rr(cbX - 1.5*S, cbY - 3*S, cbW + 3*S, 4.5*S, 1.5*S, '#4a5056', '#22262a', 0.7*S);   // rain hood
    const panX = cbX + 3*S, panY = cbY + 3*S, panW = cbW - 6*S, panH = cbH - 6*S;
    rr(panX, panY, panW, panH, 2*S, '#0a0e0c');
    const tX = panX + panW/2, tY = panY + 14*S, tR = panW * 0.36;
    const A0 = Math.PI * 0.8, A1 = Math.PI * 2.2;
    const angOf = v => A0 + Math.min(1, Math.max(0, v / 1.5)) * (A1 - A0);
    ctx.fillStyle = '#f0ece0'; ctx.beginPath(); ctx.arc(tX, tY, tR + 2*S, 0, TAU); _fillMetalG(ctx);
    ctx.lineWidth = 2*S;
    ctx.strokeStyle = '#3a8a40'; ctx.beginPath(); ctx.arc(tX, tY, tR, A0, angOf(1.2)); ctx.stroke();
    ctx.strokeStyle = '#c02010'; ctx.beginPath(); ctx.arc(tX, tY, tR, angOf(1.2), A1); ctx.stroke();
    const needleV = rpm + (rpm > 0.05 ? Math.sin(t * 37) * 0.012 * rpm : 0);
    const na = angOf(needleV);
    ctx.strokeStyle = rpm > 1.2 ? '#ff2010' : '#1a1a1a'; ctx.lineWidth = 1.2*S;
    ctx.beginPath(); ctx.moveTo(tX, tY); ctx.lineTo(tX + Math.cos(na) * tR * 0.9, tY + Math.sin(na) * tR * 0.9); ctx.stroke();
    ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.arc(tX, tY, 1.5*S, 0, TAU); ctx.fill();
    ctx.textAlign = 'center';
    if (detail) { ctx.fillStyle = 'rgba(60,220,80,0.8)'; ctx.font = `${Math.max(4, 5*S)}px Courier New`; ctx.fillText(`${Math.round(rpm * 1800)}`, tX, tY + tR + 7*S); }
    const hbX = panX + 3*S, hbY = panY + 32*S, hbW = panW - 6*S, hbH = 4*S;
    ctx.fillStyle = '#070a06'; ctx.fillRect(hbX, hbY, hbW, hbH);
    ctx.fillStyle = heat > 0.9 ? (blink ? '#ff3020' : '#801810') : heat > 0.7 ? '#e0a020' : '#40c040';
    ctx.fillRect(hbX, hbY, hbW * Math.min(1, heat), hbH);
    ctx.strokeStyle = '#3a4038'; ctx.lineWidth = 0.6*S; ctx.strokeRect(hbX, hbY, hbW, hbH);
    const modeDef = EntityDefs[T.FUELGEN].throttleModes[throttle];
    const modeTxt = throttle === 'overdrive' ? 'OVRD' : throttle === 'eco' ? 'ECO' : 'NORM';
    ctx.fillStyle = modeDef ? modeDef.color : accent;
    ctx.font = `bold ${Math.max(5, 7*S)}px Courier New`;
    ctx.fillText(modeTxt, tX, panY + 48*S);
    ctx.fillStyle = fuelPct < 0.2 ? '#e83020' : '#30e840';
    ctx.font = `bold ${Math.max(4, 6*S)}px Courier New`;
    ctx.fillText(`F${Math.round(fuelPct * 100)}%`, tX, panY + 58*S);
    // emergency stop
    ctx.fillStyle = '#e8b820'; ctx.beginPath(); ctx.arc(tX, panY + 68*S, 4*S, 0, TAU); ctx.fill();
    ctx.fillStyle = tripped && blink ? '#ff4030' : '#c41c12'; ctx.beginPath(); ctx.arc(tX, panY + 68*S, 2.7*S, 0, TAU); ctx.fill();
    ctx.textAlign = 'left';
    const ledY = panY + panH - 6*S;
    [
      [panX + panW*0.2, burning,                          '#20ff20', '#0a1a08'],
      [panX + panW*0.5, cranking && blink,                '#ffb010', '#1a0e04'],
      [panX + panW*0.8, (tripped || heat > 0.9) && blink, '#ff3020', '#1a0604'],
    ].forEach(([lx, lit, col, dim]) => {
      ctx.fillStyle = lit ? col : dim;
      ctx.beginPath(); ctx.arc(lx, ledY, 2.5*S, 0, TAU); ctx.fill();
      if (lit && detail) { ctx.save(); ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.arc(lx, ledY, 5*S, 0, TAU); ctx.fill(); ctx.restore(); }
    });

    // ── FUEL IN spool (left face): flanges, gate valve, status lamp — red
    // with no pipe on the inlet tile, amber once one is laid, green while
    // fuel is moving (chevrons run in and the handwheel turns). ──
    const inRow = Math.floor((e.height || 6) / 2);
    const ip = !e._ghost && GridManager.inBounds(e.col - 1, e.row + inRow) ? GridManager.getEntity(e.col - 1, e.row + inRow) : null;
    const piped = !!ip && (ip.type === T.PIPE || ip.type === T.UNDERGNDPIPE || !!ip._underPipe);
    const L = 16*S;
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(px + 2*S, stubY - 2*S, L, 9*S);
    const spg = ctx.createLinearGradient(0, stubY - 4.5*S, 0, stubY + 4.5*S);
    spg.addColorStop(0, '#9a948a'); spg.addColorStop(0.35, '#6a645a'); spg.addColorStop(1, '#221e1a');
    ctx.fillStyle = spg; ctx.fillRect(px, stubY - 4.5*S, L, 9*S);
    ctx.fillStyle = '#ffb040'; ctx.fillRect(px + L*0.62, stubY - 4.5*S, 2.5*S, 9*S);
    if (burning && detail) {
      ctx.fillStyle = 'rgba(255,220,140,0.9)';
      for (let k = 0; k < 2; k++) {
        const cx = px + 4*S + ((t * 0.9 + k / 2) % 1) * (L - 8*S);
        ctx.beginPath(); ctx.moveTo(cx - 1.6*S, stubY - 2.4*S); ctx.lineTo(cx + 1.6*S, stubY); ctx.lineTo(cx - 1.6*S, stubY + 2.4*S); ctx.closePath(); ctx.fill();
      }
    }
    for (const fx of [px, px + L - 3*S]) {
      rr(fx, stubY - 7*S, 3*S, 14*S, S, '#3a3630', '#141210', S);
      if (detail) {
        ctx.fillStyle = '#a8a298';
        for (const by of [-5, -1.8, 1.8, 5]) { ctx.beginPath(); ctx.arc(fx + 1.5*S, stubY + by*S, 0.7*S, 0, TAU); ctx.fill(); }
      }
    }
    ctx.save(); ctx.translate(px + L*0.36, stubY); ctx.rotate(burning ? t*2.2 : 0.4);
    ctx.strokeStyle = '#141210'; ctx.lineWidth = 2.2*S;
    ctx.beginPath(); ctx.arc(0, 0, 4*S, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#ffb040'; ctx.lineWidth = 1.3*S;
    ctx.beginPath(); ctx.arc(0, 0, 4*S, 0, TAU); ctx.stroke();
    ctx.lineWidth = 0.9*S;
    for (let k = 0; k < 3; k++) { const a = k*TAU/3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a)*4*S, Math.sin(a)*4*S); ctx.stroke(); }
    ctx.restore();
    if (!e._ghost) {
      const lamp = burning ? '#40e070' : piped ? '#ffb020' : (Math.sin(t*4) > 0 ? '#e03020' : '#601810');
      const lx = px + L*0.78, ly = stubY - 8*S;
      ctx.fillStyle = '#1a1814'; ctx.beginPath(); ctx.arc(lx, ly, 2.4*S, 0, TAU); ctx.fill();
      ctx.fillStyle = lamp; ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.arc(lx, ly, 4*S, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(lx, ly, 1.6*S, 0, TAU); ctx.fill();
    }
    // label plate on the ground under the spool
    {
      ctx.font = `bold ${Math.max(5, 6*S)}px Courier New`;
      const label = 'FUEL IN', ph = 9*S, pw = ctx.measureText(label).width + 8*S;
      const x0 = X(4), ly = Y(126);
      rr(x0, ly - ph/2, pw, ph, 1.5*S, 'rgba(12,10,6,0.85)', burning ? '#ffb040' : '#3a3020', 0.8*S);
      ctx.fillStyle = '#ffb040'; ctx.fillRect(x0 + 2*S, ly - ph/2 + 2*S, 2*S, ph - 4*S);
      ctx.fillStyle = burning ? '#f0e0c0' : 'rgba(170,150,110,0.85)';
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(label, x0 + 5.5*S, ly + 0.4*S);
      ctx.textBaseline = 'alphabetic';
    }
    ctx.lineJoin = 'miter';

    if (e._ghost) { ctx.restore(); return; }   // placement preview: model only, no status text
    const outW = Math.round((e.def && e.def.powerOutput) || 0);
    let label, labelCol;
    if (state === 'wrecked')      { label = 'WRECKED'; labelCol = '#8a6a30'; }
    else if (critical)            { label = `MELTDOWN ${MeltdownSystem.fmtGame(MeltdownSystem.timeLeft(e) || 0)}`; labelCol = blink ? '#ff4630' : '#ffbe3c'; }
    else if (tripped)             { label = `OVERHEAT ${Math.ceil(e._fgTrip || 0)}s`; labelCol = blink ? '#ff4630' : '#ffbe3c'; }
    else if (cranking)            { label = 'CRANKING' + '.'.repeat(1 + Math.floor(t * 3) % 3); labelCol = '#ffbe3c'; }
    else if (on)                  { label = `DIESEL GEN  ${formatPower(outW)}`; labelCol = accent; }
    else if (state === 'nogrid')  { label = 'NO GRID'; labelCol = '#8a6a30'; }
    else                          { label = 'NO FUEL'; labelCol = '#8a6a30'; }
    _wfPlate(label, px + w*0.5, py + h*0.955, S, labelCol, on || tripped || cranking);
    ctx.restore();
    drawNetworkHighlight(e, px, py, t);
  }

// ── Surge protector shared parts ──
// Load fraction and its traffic-light colour (accent below 50%).
function _spLoad(e, dflt, accent) {
  const effThr = e._effectiveThreshold || dflt;
  const pct = Math.min(1, (e.load || 0) / effThr);
  return [pct, pct > 0.85 ? '#ff7a20' : pct > 0.5 ? '#ffe040' : accent];
}
// A polymer-housed arrester: a stack of grey sheds on a rod, a metal top
// cap and a small grading ring. x is the axis, yBot/yTop in pixels.
function _spArrester(x, yBot, yTop, S, rx, n, lit, accent) {
  ctx.fillStyle = '#7c848c';
  ctx.fillRect(x - 1.3 * S, yTop, 2.6 * S, yBot - yTop);
  const step = (yBot - yTop - 3 * S) / n;
  for (let i = 0; i < n; i++) {
    const y = yBot - (i + 0.6) * step;
    ctx.fillStyle = '#6f767e';
    ctx.beginPath(); ctx.ellipse(x, y + 0.5 * S, rx, rx * 0.36, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c3c8ce';
    ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.ellipse(x - rx * 0.25, y - rx * 0.08, rx * 0.45, rx * 0.12, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Top cap + grading ring
  ctx.fillStyle = '#5c6670'; ctx.fillRect(x - 2 * S, yTop, 4 * S, 3 * S);
  ctx.strokeStyle = lit ? accent : '#4a5660'; ctx.lineWidth = 1.2 * S;
  ctx.beginPath(); ctx.ellipse(x, yTop + 0.5 * S, rx * 0.95, rx * 0.34, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#aeb6be';
  ctx.beginPath(); ctx.arc(x, yTop - 0.3 * S, 1.3 * S, 0, Math.PI * 2); ctx.fill();
}
// Jagged electric arc between two points; re-rolls ~20 times a second.
function _spArc(x1, y1, x2, y2, S, t, seed, col) {
  const k = Math.floor(t * 20);
  const rnd = i => { const s = Math.sin((k + i * 13.1) * 127.1 + seed * 311.7) * 43758.5453; return s - Math.floor(s); };
  const segs = 6, dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const pts = [[x1, y1]];
  for (let i = 1; i < segs; i++) {
    const off = (rnd(i) - 0.5) * 5 * S;
    pts.push([x1 + dx * i / segs + nx * off, y1 + dy * i / segs + ny * off]);
  }
  pts.push([x2, y2]);
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [w, c] of [[3.2 * S, col], [1 * S, '#ffffff']]) {
    ctx.strokeStyle = c; ctx.lineWidth = w; ctx.globalAlpha = w > 2 * S ? 0.45 : 0.95;
    ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
  }
  ctx.restore();
}
function _spRR(x, y, w, h, r, fill, stroke, lw) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
}
function _spBolt(cx, cy, s, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(cx + 1.5 * s, cy - 3.5 * s); ctx.lineTo(cx - 1.8 * s, cy + 0.4 * s); ctx.lineTo(cx - 0.1 * s, cy + 0.4 * s);
  ctx.lineTo(cx - 1.5 * s, cy + 3.5 * s); ctx.lineTo(cx + 1.8 * s, cy - 0.6 * s); ctx.lineTo(cx + 0.1 * s, cy - 0.6 * s);
  ctx.closePath(); ctx.fill();
}

function renderProtector(e, px, py, t) {
    if (typeof CoalWaterArt !== 'undefined' && CoalWaterArt.ready('sp1')) return _spArt(e, px, py, t, 1);
    // Surge Protector — 1×1. A steel control box on a small pad carrying
    // two polymer arresters; a spark jumps the gap between their caps now
    // and then while it's on the grid, constantly when the network is hot.
    const S = TILE / 40;
    const X = v => px + v * S, Y = v => py + v * S;
    const on = !!e.powered, accent = '#40e0ff';
    const [pct, loadCol] = _spLoad(e, 85, accent);
    ctx.save();

    if (on && Camera.zoom > 0.5) {  // LOD: skip glow gradient when zoomed out
      drawGlowHalo(X(20), Y(12), TILE * 0.62, [[0, pct > 0.85 ? '#ff9040' : accent], [1, 'transparent']], 0.16 + 0.06 * Math.sin(t * 4));
    }

    // Pad
    _spRR(X(4.5), Y(7), 33 * S, 32 * S, 2.5 * S, 'rgba(0,0,0,0.26)');
    _spRR(X(3), Y(5), 34 * S, 32 * S, 2.5 * S, '#8a8e94', '#6a6e74', S);
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(X(4), Y(6), 32 * S, 1 * S);
    // Ground lead (green/yellow) to the corner rod
    ctx.strokeStyle = '#3aa040'; ctx.lineWidth = 1.2 * S;
    ctx.beginPath(); ctx.moveTo(X(31), Y(30)); ctx.quadraticCurveTo(X(35), Y(32), X(34.5), Y(35)); ctx.stroke();
    ctx.fillStyle = '#b07840'; ctx.beginPath(); ctx.arc(X(34.5), Y(35), 1.1 * S, 0, Math.PI * 2); ctx.fill();

    // Arresters (behind the box top)
    _spArrester(X(13), Y(20), Y(8), S, 4 * S, 4, on, accent);
    _spArrester(X(27), Y(20), Y(8), S, 4 * S, 4, on, accent);
    if (on) {
      const hot = pct > 0.85;
      const fire = hot ? Math.sin(t * 9) > -0.4 : (Math.sin(t * 1.7) + Math.sin(t * 4.3)) > 1.6;
      if (fire) _spArc(X(15), Y(7.5), X(25), Y(7.5), S, t, 1, hot ? '#ff9a40' : accent);
    }

    // Control box
    const g = ctx.createLinearGradient(X(7), 0, X(33), 0);
    g.addColorStop(0, '#2c3844'); g.addColorStop(0.4, '#50606f'); g.addColorStop(1, '#27313b');
    _spRR(X(7), Y(18), 26 * S, 17 * S, 2 * S, g, '#141a20', S);
    ctx.fillStyle = '#6a7886'; ctx.fillRect(X(7), Y(18), 26 * S, 1.6 * S);
    // Hazard placard
    ctx.fillStyle = '#f0c020';
    ctx.beginPath(); ctx.moveTo(X(11), Y(21)); ctx.lineTo(X(14.8), Y(27.5)); ctx.lineTo(X(7.2 + 0.8), Y(27.5)); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 0.6 * S; ctx.stroke();
    _spBolt(X(11), Y(25), 0.75 * S, '#1a1a1a');
    // Load LEDs — fill left→right with load
    for (let i = 0; i < 3; i++) {
      const lx = X(19 + i * 4.5), ly = Y(23.5);
      const lit = on && (i === 0 || pct > i / 3);
      ctx.fillStyle = '#0a0e12'; ctx.beginPath(); ctx.arc(lx, ly, 1.7 * S, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = lit ? loadCol : '#1a2a30'; ctx.beginPath(); ctx.arc(lx, ly, 1.15 * S, 0, Math.PI * 2); ctx.fill();
    }
    // Load bar
    _spRR(X(17), Y(28.5), 13 * S, 3 * S, 0.8 * S, '#081218', '#0a0e12', 0.6 * S);
    if (on) { ctx.fillStyle = loadCol; ctx.fillRect(X(17.6), Y(29.1), 11.8 * S * pct, 1.8 * S); }
    ctx.restore();
  }

function renderProtector2(e, px, py, t) {
    if (e.col * TILE !== px || e.row * TILE !== py) return;
    if (typeof CoalWaterArt !== 'undefined' && CoalWaterArt.ready('sp2')) return _spArt(e, px, py, t, 2);
    // Surge Protector MK2 — 2×2 arrester bay. Three tall arrester columns on
    // steel stands with surge counters, tied by a bus bar across their
    // grading rings, behind a control cabinet with a 5-segment load meter.
    // Arcs crackle between the rings, continuously when the network is hot.
    const S = TILE / 40;
    const X = v => px + v * S, Y = v => py + v * S;
    const on = !!e.powered, accent = '#00ffcc';
    const [pct, loadCol] = _spLoad(e, 250, accent);
    const hot = pct > 0.85;
    ctx.save();

    if (on && Camera.zoom > 0.5) {  // LOD: skip glow gradient when zoomed out
      drawGlowHalo(X(40), Y(22), TILE * 1.25, [[0, hot ? '#ff9040' : accent], [1, 'transparent']], 0.18 + 0.07 * Math.sin(t * 3));
    }

    // ── Pad with yellow curb and corner bollards ──
    _spRR(X(4), Y(6), 75 * S, 74 * S, 3 * S, 'rgba(0,0,0,0.26)');
    _spRR(X(2), Y(3), 76 * S, 75 * S, 3 * S, '#d0a420');
    _spRR(X(4), Y(5), 72 * S, 71 * S, 2 * S, '#8a8e94');
    // gravel speckle
    ctx.fillStyle = 'rgba(60,64,70,0.35)';
    for (let i = 0; i < 40; i++) {
      const gx = 6 + ((i * 37) % 68), gy = 7 + ((i * 53) % 42);
      ctx.fillRect(X(gx), Y(gy), 1 * S, 1 * S);
    }
    for (const [bx, by] of [[6.5, 7.5], [73.5, 7.5], [6.5, 73.5], [73.5, 73.5]]) {
      ctx.fillStyle = '#22262a'; ctx.beginPath(); ctx.arc(X(bx), Y(by), 2 * S, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f0c020'; ctx.beginPath(); ctx.arc(X(bx), Y(by), 1.3 * S, 0, Math.PI * 2); ctx.fill();
    }

    // ── Ground grid leads ──
    ctx.strokeStyle = '#3aa040'; ctx.lineWidth = 1.2 * S;
    for (const cx of [20, 40, 60]) {
      ctx.beginPath(); ctx.moveTo(X(cx + 3), Y(46)); ctx.lineTo(X(cx + 6), Y(48)); ctx.lineTo(X(cx + 6), Y(50)); ctx.stroke();
    }

    // ── Arrester columns ──
    const cols = [20, 40, 60];
    for (const cx of cols) {
      // Stand + surge counter
      ctx.fillStyle = '#48525c'; ctx.fillRect(X(cx - 4), Y(42), 8 * S, 6 * S);
      ctx.fillStyle = '#2e363e'; ctx.fillRect(X(cx - 4), Y(46.5), 8 * S, 1.5 * S);
      _spRR(X(cx + 2.5), Y(38.5), 5 * S, 5 * S, 2.5 * S, '#1a2026', '#6a747e', 0.6 * S);
      ctx.fillStyle = on ? '#d8f0e8' : '#5a646c'; ctx.beginPath(); ctx.arc(X(cx + 5), Y(41), 1.7 * S, 0, Math.PI * 2); ctx.fill();
      const ang = -Math.PI * 0.75 + (on ? pct * Math.PI : 0);
      ctx.strokeStyle = '#d02020'; ctx.lineWidth = 0.5 * S;
      ctx.beginPath(); ctx.moveTo(X(cx + 5), Y(41)); ctx.lineTo(X(cx + 5) + Math.cos(ang) * 1.5 * S, Y(41) + Math.sin(ang) * 1.5 * S); ctx.stroke();
      _spArrester(X(cx), Y(42), Y(13), S, 5.5 * S, 7, on, accent);
    }
    // Bus bar across the caps, on post insulators at each end
    ctx.strokeStyle = '#b8864a'; ctx.lineWidth = 2 * S; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(X(9), Y(10)); ctx.lineTo(X(71), Y(10)); ctx.stroke();
    ctx.strokeStyle = '#e8b878'; ctx.lineWidth = 0.6 * S;
    ctx.beginPath(); ctx.moveTo(X(9), Y(9.4)); ctx.lineTo(X(71), Y(9.4)); ctx.stroke();
    for (const cx of cols) { ctx.fillStyle = '#8a929a'; ctx.fillRect(X(cx - 0.8), Y(10), 1.6 * S, 3 * S); }
    for (const ex of [9, 71]) {
      _spArrester(X(ex), Y(22), Y(10), S, 2.6 * S, 4, on, accent);
    }
    // Arcs between neighbouring rings
    if (on) {
      for (let i = 0; i < 2; i++) {
        const phase = t * (hot ? 7 : 1.3) + i * 2.1;
        const fire = hot ? Math.sin(phase) > -0.5 : (Math.sin(phase) + Math.sin(phase * 2.9)) > 1.55;
        if (fire) _spArc(X(cols[i] + 5.5), Y(15), X(cols[i + 1] - 5.5), Y(15), S, t, i + 3, hot ? '#ff9a40' : accent);
      }
    }

    // ── Control cabinet ──
    const g = ctx.createLinearGradient(X(10), 0, X(70), 0);
    g.addColorStop(0, '#26303a'); g.addColorStop(0.35, '#4c5c6c'); g.addColorStop(0.7, '#3e4c5a'); g.addColorStop(1, '#222b34');
    _spRR(X(10), Y(50), 60 * S, 23 * S, 2.5 * S, g, '#10161c', S);
    ctx.fillStyle = '#687686'; ctx.fillRect(X(10.5), Y(50), 59 * S, 2 * S);
    // Door seam
    ctx.strokeStyle = 'rgba(10,14,18,0.7)'; ctx.lineWidth = 0.7 * S;
    ctx.beginPath(); ctx.moveTo(X(40), Y(53)); ctx.lineTo(X(40), Y(72)); ctx.stroke();
    // MK2 plate
    _spRR(X(13), Y(54), 13 * S, 7 * S, 1 * S, '#0a1418', on ? accent : '#1a3040', 0.8 * S);
    ctx.fillStyle = on ? accent : '#2a4450';
    ctx.font = `bold ${5 * S}px monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('MK2', X(19.5), Y(57.7));
    // Hazard placard
    ctx.fillStyle = '#f0c020';
    ctx.beginPath(); ctx.moveTo(X(19.5), Y(63)); ctx.lineTo(X(24), Y(70.5)); ctx.lineTo(X(15), Y(70.5)); ctx.closePath(); ctx.fill();
    _spBolt(X(19.5), Y(67.6), 0.8 * S, '#1a1a1a');
    // 5-segment load meter
    for (let i = 0; i < 5; i++) {
      const lit = on && (i === 0 || pct > i / 5);
      const segCol = !on ? '#16242a' : i >= 4 ? '#ff7a20' : i >= 3 ? '#ffe040' : accent;
      _spRR(X(44 + i * 4.6), Y(54), 3.6 * S, 6 * S, 0.6 * S, lit ? segCol : '#12202a');
      if (lit) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(X(44.5 + i * 4.6), Y(54.6), 2.6 * S, 0.8 * S); }
    }
    // Load bar
    _spRR(X(44), Y(62.5), 22.6 * S, 3 * S, 0.8 * S, '#081218', '#0a0e12', 0.6 * S);
    if (on) { ctx.fillStyle = loadCol; ctx.fillRect(X(44.6), Y(63.1), 21.4 * S * pct, 1.8 * S); }
    // Vent grille
    ctx.strokeStyle = 'rgba(10,14,18,0.75)'; ctx.lineWidth = 0.7 * S;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(X(44), Y(68 + i * 1.8)); ctx.lineTo(X(66.6), Y(68 + i * 1.8)); ctx.stroke(); }
    // Status beacon
    const blink = on && (hot ? Math.sin(t * 8) > 0 : Math.sin(t * 2) > 0.2);
    ctx.fillStyle = blink ? (hot ? '#ff5030' : accent) : '#1a2a30';
    ctx.beginPath(); ctx.arc(X(34), Y(57), 1.6 * S, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.restore();
  }

function renderProtector3(e, px, py, t) {
    if (e.col * TILE !== px || e.row * TILE !== py) return;
    if (typeof CoalWaterArt !== 'undefined' && CoalWaterArt.ready('sp3')) return _spArt(e, px, py, t, 3);
    // Surge Protector MK3 — 3×3 gas-insulated arrester bay. Five tall GIS
    // columns under a two-level lattice gantry, a row of SF6 tanks with a
    // forced-cooling fan bank, and a walk-in control house with a full
    // instrument face. Reads as the same family as the MK2 (arrester stacks,
    // grading rings, bus bar, load meter) one class up: taller columns, a
    // doubled bus, and violet corona instead of cyan.
    //
    // Coordinate space is the MK2's, scaled to the bigger pad: S = TILE/40 so
    // v units run 40-to-a-tile, and a 3×3 spans 0..120 where the MK2 spanned
    // 0..80. Keeping the same unit means the shared _sp* parts (arresters,
    // arcs, rounded rects) drop in at matching visual weight.
    const S = TILE / 40;
    const X = v => px + v * S, Y = v => py + v * S;
    const on = !!e.powered, accent = '#b070ff', accentHot = '#ff9a40';
    const [pct, loadCol] = _spLoad(e, 85 * 360, accent);
    const hot = pct > 0.85;
    const col = hot ? accentHot : accent;
    ctx.save();

    if (on && Camera.zoom > 0.5) {  // LOD: skip glow gradient when zoomed out
      drawGlowHalo(X(60), Y(34), TILE * 2.0, [[0, col], [1, 'transparent']], 0.20 + 0.08 * Math.sin(t * 3));
    }

    // ── Pad: violet-banded curb over concrete, gravel, corner bollards ──
    _spRR(X(5), Y(8), 113 * S, 111 * S, 4 * S, 'rgba(0,0,0,0.28)');
    _spRR(X(2), Y(4), 116 * S, 113 * S, 4 * S, '#6a3ab0');
    _spRR(X(4.5), Y(6.5), 111 * S, 108 * S, 3 * S, '#7d838a');
    _bldGrain(ctx, 'mottle', 0.5);
    ctx.fillStyle = 'rgba(56,60,68,0.35)';
    for (let i = 0; i < 90; i++) {
      const gx = 7 + ((i * 41) % 105), gy = 9 + ((i * 59) % 104);
      ctx.fillRect(X(gx), Y(gy), 1 * S, 1 * S);
    }
    // Ground grid mat — the copper lattice that actually sinks a strike.
    // Drawn under everything else so the hardware sits on top of it.
    ctx.strokeStyle = 'rgba(70,170,80,0.30)'; ctx.lineWidth = 0.8 * S;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath(); ctx.moveTo(X(10), Y(14 + i * 24)); ctx.lineTo(X(110), Y(14 + i * 24)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(X(10 + i * 25), Y(14)); ctx.lineTo(X(10 + i * 25), Y(110)); ctx.stroke();
    }
    for (const bp of [[8.5, 10.5], [111.5, 10.5], [8.5, 111.5], [111.5, 111.5]]) {
      ctx.fillStyle = '#22262a'; ctx.beginPath(); ctx.arc(X(bp[0]), Y(bp[1]), 2.6 * S, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e0b0ff'; ctx.beginPath(); ctx.arc(X(bp[0]), Y(bp[1]), 1.7 * S, 0, Math.PI * 2); ctx.fill();
    }

    // ── Lattice gantry: two crossbraced towers carrying the doubled bus ──
    const gantry = (gx) => {
      ctx.strokeStyle = '#5a636d'; ctx.lineWidth = 1.5 * S;
      ctx.beginPath(); ctx.moveTo(X(gx - 3), Y(52)); ctx.lineTo(X(gx - 3), Y(9)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(X(gx + 3), Y(52)); ctx.lineTo(X(gx + 3), Y(9)); ctx.stroke();
      ctx.strokeStyle = 'rgba(120,130,142,0.8)'; ctx.lineWidth = 0.7 * S;
      for (let i = 0; i < 7; i++) {
        const y0 = 52 - i * 6.2, y1 = y0 - 6.2;
        ctx.beginPath(); ctx.moveTo(X(gx - 3), Y(y0)); ctx.lineTo(X(gx + 3), Y(y1)); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(X(gx + 3), Y(y0)); ctx.lineTo(X(gx - 3), Y(y1)); ctx.stroke();
      }
    };
    gantry(10); gantry(110);

    // ── GIS arrester columns ──
    const cols = [26, 43, 60, 77, 94];
    for (const cx of cols) {
      // Ground lead down to the mat
      ctx.strokeStyle = '#3aa040'; ctx.lineWidth = 1.3 * S;
      ctx.beginPath(); ctx.moveTo(X(cx + 4), Y(50)); ctx.lineTo(X(cx + 7), Y(53)); ctx.lineTo(X(cx + 7), Y(56)); ctx.stroke();
      // Stand + surge counter with a live needle
      ctx.fillStyle = '#48525c'; ctx.fillRect(X(cx - 5), Y(44), 10 * S, 7 * S);
      ctx.fillStyle = '#2e363e'; ctx.fillRect(X(cx - 5), Y(49.5), 10 * S, 1.6 * S);
      _spRR(X(cx + 3), Y(39.5), 5.5 * S, 5.5 * S, 2.75 * S, '#160e26', '#6a747e', 0.6 * S);
      ctx.fillStyle = on ? '#e8dcf8' : '#5a646c';
      ctx.beginPath(); ctx.arc(X(cx + 5.75), Y(42.25), 1.9 * S, 0, Math.PI * 2); ctx.fill();
      const ang = -Math.PI * 0.75 + (on ? pct * Math.PI : 0);
      ctx.strokeStyle = '#d02020'; ctx.lineWidth = 0.5 * S;
      ctx.beginPath(); ctx.moveTo(X(cx + 5.75), Y(42.25));
      ctx.lineTo(X(cx + 5.75) + Math.cos(ang) * 1.7 * S, Y(42.25) + Math.sin(ang) * 1.7 * S); ctx.stroke();
      // The column itself — taller and fatter than the MK2's, 9 sheds
      _spArrester(X(cx), Y(44), Y(12), S, 6.5 * S, 9, on, col);
    }

    // ── Doubled bus bar, upper and lower, on post insulators ──
    for (const bus of [[9, 2.4], [15.5, 1.8]]) {
      const by = bus[0], lw = bus[1];
      ctx.strokeStyle = '#b8864a'; ctx.lineWidth = lw * S; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(X(10), Y(by)); ctx.lineTo(X(110), Y(by)); ctx.stroke();
      ctx.strokeStyle = '#e8b878'; ctx.lineWidth = 0.6 * S;
      ctx.beginPath(); ctx.moveTo(X(10), Y(by - lw * 0.32)); ctx.lineTo(X(110), Y(by - lw * 0.32)); ctx.stroke();
    }
    for (const cx of cols) { ctx.fillStyle = '#8a929a'; ctx.fillRect(X(cx - 0.9), Y(9), 1.8 * S, 3.2 * S); }
    // Charge pulse running the upper bus — reads as live current, and speeds
    // up with load, so a strained bay is legible without reading the meter.
    if (on) {
      const travel = (t * (0.18 + pct * 0.5)) % 1;
      const hx = 10 + travel * 100;
      const grad = ctx.createRadialGradient(X(hx), Y(9), 0, X(hx), Y(9), 11 * S);
      grad.addColorStop(0, hot ? 'rgba(255,190,120,0.95)' : 'rgba(215,180,255,0.95)');
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(X(hx), Y(9), 11 * S, 0, Math.PI * 2); ctx.fill();
    }
    // Arcs between neighbouring grading rings
    if (on) {
      for (let i = 0; i < cols.length - 1; i++) {
        const phase = t * (hot ? 7 : 1.3) + i * 1.7;
        const fire = hot ? Math.sin(phase) > -0.5 : (Math.sin(phase) + Math.sin(phase * 2.9)) > 1.6;
        if (fire) _spArc(X(cols[i] + 6.5), Y(17), X(cols[i + 1] - 6.5), Y(17), S, t, i + 7, col);
      }
    }

    // ── SF6 tank row ──
    for (const tx of [20, 47, 74]) {
      _spRR(X(tx), Y(58), 24 * S, 9 * S, 4.5 * S, '#4a5460', '#161c24', 0.9 * S);
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(X(tx + 2), Y(59.6), 20 * S, 1.6 * S);
      // Gas-density gauge: green while the bay is live, dark when it isn't
      ctx.fillStyle = '#131820'; ctx.beginPath(); ctx.arc(X(tx + 20), Y(62.5), 2.2 * S, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = on ? '#50e070' : '#28323a'; ctx.beginPath(); ctx.arc(X(tx + 20), Y(62.5), 1.2 * S, 0, Math.PI * 2); ctx.fill();
    }
    // ── Forced-cooling fan bank. Fans spin with load: stopped when the bay
    // is cold, quick when it is hot, so cooling effort is visible at a glance.
    for (const fy of [58.5, 68]) {
      _spRR(X(101), Y(fy), 13 * S, 9 * S, 1.2 * S, '#39424c', '#161c24', 0.8 * S);
      const spin = on ? t * (1.5 + pct * 9) : 0;
      ctx.save();
      ctx.translate(X(107.5), Y(fy + 4.5));
      ctx.strokeStyle = on ? '#9aa4b0' : '#4a535c'; ctx.lineWidth = 1 * S;
      for (let b = 0; b < 3; b++) {
        const a = spin + b * (Math.PI * 2 / 3);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 3.6 * S, Math.sin(a) * 3.6 * S); ctx.stroke();
      }
      ctx.restore();
    }

    // ── Walk-in control house ──
    const g = ctx.createLinearGradient(X(14), 0, X(106), 0);
    g.addColorStop(0, '#221a34'); g.addColorStop(0.35, '#4e4470'); g.addColorStop(0.7, '#3d3558'); g.addColorStop(1, '#1d1730');
    _spRR(X(14), Y(78), 92 * S, 32 * S, 3 * S, g, '#0d0a16', S);
    ctx.fillStyle = '#6d5f96'; ctx.fillRect(X(14.5), Y(78), 91 * S, 2.4 * S);
    // Door + panel seams
    ctx.strokeStyle = 'rgba(10,8,18,0.7)'; ctx.lineWidth = 0.8 * S;
    for (const sx of [44, 76]) { ctx.beginPath(); ctx.moveTo(X(sx), Y(82)); ctx.lineTo(X(sx), Y(109)); ctx.stroke(); }
    _spRR(X(47), Y(86), 12 * S, 23 * S, 1 * S, '#241d38', '#0d0a16', 0.7 * S);
    ctx.fillStyle = on ? accent : '#3a3050';
    ctx.beginPath(); ctx.arc(X(57), Y(97), 1 * S, 0, Math.PI * 2); ctx.fill();
    // MK3 nameplate
    // Plate stops short of the door seam at x=44; the text is capped to the
    // space right of the bolt so it can never spill past the plate edge.
    _spRR(X(18), Y(83), 24 * S, 10 * S, 1.2 * S, '#100a1c', on ? col : '#2e2448', 0.9 * S);
    _spBolt(X(22), Y(88), 1.1 * S, on ? col : '#3a2e5c');
    ctx.fillStyle = on ? col : '#3a2e5c';
    ctx.font = 'bold ' + (6.5 * S) + 'px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('MK3', X(25.5), Y(88.4), 15 * S);
    // 8-segment load meter
    for (let i = 0; i < 8; i++) {
      const lit = on && (i === 0 || pct > i / 8);
      const segCol = !on ? '#1a1428' : i >= 7 ? '#ff5030' : i >= 6 ? '#ff7a20' : i >= 4 ? '#ffe040' : accent;
      _spRR(X(62 + i * 5.2), Y(83), 4.1 * S, 8 * S, 0.7 * S, lit ? segCol : '#171126');
      if (lit) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(X(62.6 + i * 5.2), Y(83.8), 3 * S, 1 * S); }
    }
    // Load bar
    _spRR(X(62), Y(95), 41.6 * S, 4 * S, 1 * S, '#0b0716', '#0d0a16', 0.6 * S);
    if (on) { ctx.fillStyle = loadCol; ctx.fillRect(X(62.7), Y(95.7), 40.2 * S * pct, 2.6 * S); }
    // Vent grille
    ctx.strokeStyle = 'rgba(10,8,18,0.75)'; ctx.lineWidth = 0.8 * S;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(X(62), Y(101 + i * 2.2)); ctx.lineTo(X(103.6), Y(101 + i * 2.2)); ctx.stroke(); }
    // Status beacons — the pair blink out of phase, fast and red when hot
    for (const bc of [[20, 0], [36, Math.PI]]) {
      const blink = on && (hot ? Math.sin(t * 8 + bc[1]) > 0 : Math.sin(t * 2 + bc[1]) > 0.2);
      ctx.fillStyle = blink ? (hot ? '#ff5030' : accent) : '#1e1730';
      ctx.beginPath(); ctx.arc(X(bc[0]), Y(101), 2 * S, 0, Math.PI * 2); ctx.fill();
      if (blink) {
        ctx.fillStyle = hot ? 'rgba(255,80,48,0.22)' : 'rgba(176,112,255,0.22)';
        ctx.beginPath(); ctx.arc(X(bc[0]), Y(101), 4.5 * S, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.restore();
  }

function renderChemicalPlant(e, px, py, t) {
    if (_nkOK(e, 'cp', 10, 9)) return _cpArt(e, px, py, t);
    // Body fills whatever footprint the entity has; rotation only moves the
    // stubs. The stub positions below are in whole TILE units from the anchor
    // corner, matching ChemicalSystem.getStubs, so they stay put as the body
    // grows — art and connection tiles can't drift apart.
    // Contact-process acid works: sulfur burner → catalytic converter →
    // absorption tower → acid tank, with an air-cooler fan bank. No backdrop
    // — terrain shows through. Shares the _wf* helpers (render_hydro_coal.js).
    const rot = e._rotation || 0;
    const w   = (e.width  || 5) * TILE;
    const h   = (e.height || 4) * TILE;
    const on  = e.powered;
    const def = EntityDefs[T.CHEMICALPLANT];
    const acid = e._acid || 0;
    const acidFill = Math.min(1, acid / (def.acidCapacity || 300));
    const running = on && !!e._sulfurConveyor && !!e._waterConnected;
    const S   = TILE / 40;
    const accent = '#40e0c0';
    ctx.save();

    const burnX = px + w*0.06, burnY = py + h*0.55, burnW = w*0.28, burnH = h*0.28;
    const cvX = px + w*0.46, cvTop = py + h*0.16, cvBot = py + h*0.80, cvR = w*0.07;
    const abX = px + w*0.645, abTop = py + h*0.25, abBot = py + h*0.76, abR = w*0.05;
    const tkX = px + w*0.86, tkY = py + h*0.60, tkR = w*0.10;

    // ── Ports + their feeds (under the equipment) ──
    // Each port's feed runs straight in off its wall and then across to the
    // equipment it serves — water to the absorption tower, the sulfur belt to
    // the burner's feed hopper, acid out of the storage tank — wherever the
    // rotation put the port, so the stubs read as the ends of real lines
    // rather than fittings stuck on the wall.
    const _st = ChemicalSystem.getStubs(e);
    const aWater = _portAnchor(e, px, py, w, h, _st.pipeStubs[0]);
    const aAcid  = _portAnchor(e, px, py, w, h, _st.pipeStubs[1]);
    const aSulf  = _portAnchor(e, px, py, w, h, _st.convStubs[0]);
    const hpX = burnX + burnW*0.20, hpY = burnY + burnH*0.62;         // sulfur feed hopper
    // (the feeds themselves are drawn after the equipment — see below)
    _wfPipe([[burnX + burnW, burnY + burnH*0.35], [cvX, burnY + burnH*0.35]], S, t, running, 'rgba(255,190,90,0.95)');
    _wfPipe([[cvX, cvTop + 12*S], [abX, cvTop + 12*S], [abX, abTop]], S, t, running, 'rgba(255,210,140,0.9)');
    _wfPipe([[abX, abBot], [abX, tkY], [tkX - tkR, tkY]], S, t, running, '#e0c040');

    // ── Air-cooler fan bank ──
    // Sits in the clear band above the burner, off the H₂O IN line's default run.
    const fbX = px + w*0.05, fbY = py + h*0.25, fbW = w*0.31, fbH = h*0.22;
    _wfShadow(fbX, fbY, fbW, fbH, S, 2*S);
    ctx.fillStyle = '#3a4a50'; ctx.strokeStyle = '#1a2428'; ctx.lineWidth = 1.2*S;
    ctx.beginPath(); ctx.roundRect(fbX, fbY, fbW, fbH, 2*S); _fillMetalG(ctx); ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const fx = fbX + fbW*(0.18 + i*0.32), fy = fbY + fbH*0.5, fr = fbH*0.38;
      ctx.fillStyle = '#10181c'; ctx.beginPath(); ctx.arc(fx, fy, fr, 0, Math.PI*2); _fillMetalG(ctx);
      ctx.strokeStyle = '#6a8088'; ctx.lineWidth = S; ctx.stroke();
      ctx.save(); ctx.translate(fx, fy); ctx.rotate(on ? t*8 + i : 0.5 + i);
      ctx.fillStyle = '#8aa0a8';
      for (let b = 0; b < 4; b++) { ctx.rotate(Math.PI/2); ctx.beginPath(); ctx.ellipse(fr*0.45, 0, fr*0.42, 2*S, 0.35, 0, Math.PI*2); ctx.fill(); }
      ctx.restore();
      ctx.fillStyle = '#2a3438'; ctx.beginPath(); ctx.arc(fx, fy, 2*S, 0, Math.PI*2); ctx.fill();
    }

    // ── Sulfur burner furnace ──
    _wfShadow(burnX, burnY, burnW, burnH, S, 2*S);
    ctx.fillStyle = '#5a3428'; ctx.strokeStyle = '#24140e'; ctx.lineWidth = 1.2*S;
    ctx.beginPath(); ctx.roundRect(burnX, burnY, burnW, burnH, 2*S); _fillMetalG(ctx); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 0.8*S;
    for (let r = 1; r < 5; r++) {
      const ly = burnY + burnH*r/5;
      ctx.beginPath(); ctx.moveTo(burnX + 1*S, ly); ctx.lineTo(burnX + burnW - 1*S, ly); ctx.stroke();
      for (let c = 0; c < 6; c++) { const lx = burnX + burnW*(c + (r % 2)*0.5)/6; ctx.beginPath(); ctx.moveTo(lx, ly - burnH/5); ctx.lineTo(lx, ly); ctx.stroke(); }
    }
    const fwx = burnX + burnW*0.52, fwy = burnY + burnH*0.28, fww = burnW*0.36, fwh = burnH*0.46;
    const fgr = ctx.createLinearGradient(0, fwy, 0, fwy + fwh);
    fgr.addColorStop(0, running ? `rgba(120,170,255,${0.8 + 0.2*Math.sin(t*8)})` : (on ? '#3a2014' : '#1a100a'));
    fgr.addColorStop(1, running ? '#ff7020' : '#0e0806');
    ctx.fillStyle = fgr; _fillRectMetalG(ctx, fwx, fwy, fww, fwh);
    ctx.strokeStyle = '#140a06'; ctx.lineWidth = S; ctx.strokeRect(fwx, fwy, fww, fwh);
    if (running) { ctx.fillStyle = 'rgba(255,140,60,0.18)'; ctx.beginPath(); ctx.arc(fwx + fww/2, fwy + fwh/2, fww, 0, Math.PI*2); ctx.fill(); }
    // sulfur feed hopper (hpX/hpY set with the port feeds above)
    ctx.fillStyle = '#6a5a20'; ctx.strokeStyle = '#2a2208'; ctx.lineWidth = S;
    ctx.beginPath(); ctx.moveTo(hpX - 8*S, hpY - 6*S); ctx.lineTo(hpX + 8*S, hpY - 6*S); ctx.lineTo(hpX + 3*S, hpY + 5*S); ctx.lineTo(hpX - 3*S, hpY + 5*S); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = running ? '#ffd83a' : '#8a7420';
    ctx.beginPath(); ctx.ellipse(hpX, hpY - 5*S, 6*S, 1.6*S, 0, 0, Math.PI*2); ctx.fill();
    _wfHazardStripe(burnX, burnY - 4*S, burnW, 3*S, S);

    // ── Catalytic converter tower ──
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.roundRect(cvX - cvR + 5*S, cvTop + 6*S, cvR*2, cvBot - cvTop, cvR*0.6); ctx.fill();
    const cg = ctx.createLinearGradient(cvX - cvR, 0, cvX + cvR, 0);
    cg.addColorStop(0, '#5a6a70'); cg.addColorStop(0.35, '#a8b8bc'); cg.addColorStop(1, '#2a3438');
    ctx.fillStyle = cg; ctx.strokeStyle = '#1a2226'; ctx.lineWidth = 1.2*S;
    ctx.beginPath(); ctx.roundRect(cvX - cvR, cvTop, cvR*2, cvBot - cvTop, cvR*0.6); _fillMetalG(ctx); ctx.stroke();
    for (let b = 0; b < 4; b++) {
      const by = cvTop + (cvBot - cvTop)*(0.18 + b*0.2);
      const heat = running ? 0.45 + 0.35*Math.sin(t*2 - b*0.9) : 0;
      ctx.fillStyle = running ? `rgba(255,${120 + b*25},40,${heat})` : 'rgba(40,50,54,0.8)';
      ctx.fillRect(cvX - cvR + 1.5*S, by, cvR*2 - 3*S, 5*S);
      ctx.strokeStyle = '#1a2226'; ctx.lineWidth = 0.8*S; ctx.strokeRect(cvX - cvR + 1.5*S, by, cvR*2 - 3*S, 5*S);
    }
    ctx.fillStyle = '#c8d4d8';
    ctx.beginPath(); ctx.ellipse(cvX, cvTop + 2*S, cvR, cvR*0.45, 0, 0, Math.PI*2); ctx.fill();
    ctx.strokeStyle = '#4a5a60'; ctx.lineWidth = S; ctx.stroke();
    ctx.fillStyle = '#4a5a60'; ctx.fillRect(cvX - cvR - 3*S, cvTop + (cvBot - cvTop)*0.52, cvR*2 + 6*S, 2*S);

    // ── Absorption tower ──
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.roundRect(abX - abR + 5*S, abTop + 6*S, abR*2, abBot - abTop, abR*0.6); ctx.fill();
    const ag = ctx.createLinearGradient(abX - abR, 0, abX + abR, 0);
    ag.addColorStop(0, '#4a6058'); ag.addColorStop(0.35, '#90aca0'); ag.addColorStop(1, '#223028');
    ctx.fillStyle = ag; ctx.strokeStyle = '#141e1a'; ctx.lineWidth = 1.2*S;
    ctx.beginPath(); ctx.roundRect(abX - abR, abTop, abR*2, abBot - abTop, abR*0.6); _fillMetalG(ctx); ctx.stroke();
    const pwy = abTop + (abBot - abTop)*0.3, pwh = (abBot - abTop)*0.4;
    ctx.fillStyle = '#0c1612'; ctx.fillRect(abX - abR*0.55, pwy, abR*1.1, pwh);
    ctx.save(); ctx.beginPath(); ctx.rect(abX - abR*0.55, pwy, abR*1.1, pwh); ctx.clip();
    ctx.strokeStyle = running ? 'rgba(64,224,192,0.55)' : 'rgba(40,70,60,0.6)'; ctx.lineWidth = 0.8*S;
    const drip = running ? (t*10*S) % (5*S) : 0;
    for (let y = pwy - 5*S + drip; y < pwy + pwh + 5*S; y += 5*S) {
      ctx.beginPath(); ctx.moveTo(abX - abR, y); ctx.lineTo(abX + abR, y + 4*S); ctx.moveTo(abX + abR, y); ctx.lineTo(abX - abR, y + 4*S); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#b0c8c0'; ctx.beginPath(); ctx.ellipse(abX, abTop + 2*S, abR, abR*0.45, 0, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#3a4a44'; ctx.fillRect(abX - 2.5*S, abTop - 8*S, 5*S, 10*S);
    if (e._scrubber) {
      // Scrubber fitted from the panel: the absorber's tail gas is ducted
      // over to an SO₂ scrubber tower standing above the acid tank, its stack
      // capped, and what leaves is the scrubber's white vapour.
      const scX = px + w*0.87, scR = Math.min(11*S, w*0.05), scTop = py + h*0.08, scBase = py + h*0.42;
      const dY = abTop - 5*S;
      ctx.fillStyle = '#2e4e44'; ctx.beginPath(); ctx.roundRect(abX - 3.5*S, abTop - 10*S, 7*S, 3*S, 1*S); ctx.fill();
      _scrubberDuct([[abX, dY], [scX - scR, dY]], S, t, running);
      _scrubberTower(scX, scTop, scBase, scR, S, t, running, 1);
      if (running) _scrubberVapour(scX, scTop - 6*S, S, t, 4, 0.7);
    } else {
      _wfSmoke(abX, abTop - 9*S, S*0.6, t, '235,245,240', running, 0.5);
    }

    // ── Acid storage tank ──
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(tkX + 5*S, tkY + 6*S, tkR, 0, Math.PI*2); ctx.fill();
    const tg = ctx.createRadialGradient(tkX - tkR*0.35, tkY - tkR*0.35, tkR*0.1, tkX, tkY, tkR);
    tg.addColorStop(0, '#d8d0a0'); tg.addColorStop(0.55, '#8a8458'); tg.addColorStop(1, '#3a3620');
    ctx.fillStyle = tg; ctx.beginPath(); ctx.arc(tkX, tkY, tkR, 0, Math.PI*2); _fillMetalG(ctx);
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = S;
    ctx.beginPath(); ctx.arc(tkX, tkY, tkR*0.6, 0, Math.PI*2); ctx.stroke();
    ctx.strokeStyle = '#141208'; ctx.lineWidth = 3.5*S;
    ctx.beginPath(); ctx.arc(tkX, tkY, tkR - 2*S, 0, Math.PI*2); ctx.stroke();
    if (acidFill > 0) {
      const warn = on && acidFill > 0.85 && Math.sin(t*6) > 0;
      ctx.strokeStyle = warn ? '#ff5030' : '#e0c040'; ctx.globalAlpha = on ? 0.95 : 0.5; ctx.lineWidth = 2.5*S;
      ctx.beginPath(); ctx.arc(tkX, tkY, tkR - 2*S, -Math.PI/2, -Math.PI/2 + Math.PI*2*acidFill); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // corrosive diamond
    ctx.save(); ctx.translate(tkX, tkY); ctx.rotate(Math.PI/4);
    ctx.fillStyle = '#f0f0e8'; ctx.strokeStyle = '#1a1a14'; ctx.lineWidth = S;
    ctx.fillRect(-5*S, -5*S, 10*S, 10*S); ctx.strokeRect(-5*S, -5*S, 10*S, 10*S);
    ctx.fillStyle = '#1a1a14'; ctx.fillRect(-5*S, 0, 10*S, 5*S);
    ctx.restore();
    ctx.fillStyle = on ? '#e0c040' : '#6a5a20';
    ctx.font = `bold ${Math.max(5, 5.5*S)}px Courier New`; ctx.textAlign = 'center';
    ctx.fillText('H₂SO₄', tkX, tkY - tkR - 3*S);

    // ── Control room ──
    const crX = px + w*0.30, crY = py + h*0.86, crW = w*0.20, crH = h*0.11;
    _wfShadow(crX, crY, crW, crH, S, 2*S);
    ctx.fillStyle = '#3a4448'; ctx.strokeStyle = '#1a2024'; ctx.lineWidth = S;
    ctx.beginPath(); ctx.roundRect(crX, crY, crW, crH, 2*S); _fillMetalG(ctx); ctx.stroke();
    for (let q = 0; q < 4; q++) {
      ctx.fillStyle = on ? `rgba(120,235,205,${0.45 + 0.25*Math.sin(t*1.7 + q*1.9)})` : 'rgba(16,26,32,0.9)';
      ctx.fillRect(crX + crW*(0.08 + q*0.23), crY + crH*0.3, crW*0.16, crH*0.4);
    }

    // ── Port feeds, drawn over the equipment as an overhead rack ──
    // Depending on rotation a feed has to cross the fan bank, the burner or a
    // tower on its way in. Drawn underneath, it vanished into whatever it
    // crossed and read as plugged into it (H₂O IN looked fed to the fans);
    // over the top, with a shadow on the kit below, it plainly passes over.
    {
      const feed = (a, tx, ty, on2, kind, col) => {
        if (!a) return;
        ctx.save(); ctx.translate(3*S, 4*S); ctx.globalAlpha = 0.28;
        _portFeed(a, tx, ty, S, 0, false, kind, 'rgba(0,0,0,1)');                         // shadow
        ctx.restore();
        _portFeed(a, tx, ty, S, t, on2, kind, col);
      };
      feed(aWater, abX, abBot - 6*S, on && !!e._waterConnected, 'pipe', 'rgba(90,200,240,0.95)');
      feed(aSulf,  hpX, hpY,          !!e._sulfurConveyor,       'belt', '#b8a040');
      feed(aAcid,  tkX, tkY,          on && !!e._acidPipeOut,    'pipe', '#e0c040');
    }

    // ── Stubs — the shared port kit, placed from ChemicalSystem.getStubs ──
    // so the drawn nozzle / belt dock always sits on the tile the sim and
    // the pipe/belt renderers connect to, on whichever faces the rotation
    // put them. Tags drawn larger than the kit default: this plant's three
    // ports are its whole setup, so they have to read at a glance.
    {
      const LBL = 1.15;
      if (aWater) _portPipe(aWater, S, t, { fluid: '#40c0e0', label: 'H₂O IN',    on: !!e._waterConnected, out: false, flow: running, labelScale: LBL });
      if (aSulf)  _portBelt(aSulf,  S, t, { belt:  '#ffd83a', label: 'SULFUR IN', on: !!e._sulfurConveyor, out: false,               labelScale: LBL });
      if (aAcid)  _portPipe(aAcid,  S, t, { fluid: '#e0c040', label: 'ACID OUT',  on: !!e._acidPipeOut,    out: true,  flow: running, labelScale: LBL });
    }

    _wfPlate('CHEMICAL PLANT', px + w*0.63, py + h*0.06, S, accent, on);
    _wfLamp(px + w - 7*S, py + 7*S, S, t, accent, on);
    ctx.restore();
  }

function renderMk4Research(e, px, py, t) {
    if (typeof CoalWaterArt !== 'undefined' && CoalWaterArt.ready('rs4') && RS_LAYOUT[4]) return _rsArt(e, px, py, t, 4);   // rendered (render_world_civic.js)
    // MK4 — fusion lab, top of the research family (the shared kit lives in
    // render_world_civic.js): a plasma core held in turning magnetic coils at
    // the heart of an outer particle ring, four Tesla pylons arcing into it,
    // and every earlier rank's piece round the edge — the MK1 dome on the
    // control block, the MK2 dish and lattice mast, and the MK3 cryo tanks.
    // Single-instance and always 4×4. (The main loop draws its selection.)
    const on = e.powered, A = '#ff60d0', W = TILE*4, fine = Camera.zoom > 0.5;
    const cx = px + 80, cy = py + 78, R = 50;
    ctx.save();
    if (on && fine) drawGlowHalo(cx, cy, W*0.55, [[0, A], [1, 'transparent']], 0.3 + 0.12*Math.sin(t*3));
    _rsPad(px, py, W, 4, 18, 4, A, on, t);

    _rsRing(cx, cy, R, A, on, t, 3, 1.6);

    // Control block with the family dome on its roof
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(px + 17, py + 17, 24, 26);
    ctx.fillStyle = RSK.metalDk; _fillRectMetalG(ctx, px + 14, py + 14, 24, 22);
    ctx.fillStyle = RSK.roof;    ctx.fillRect(px + 16, py + 16, 20, 18);
    ctx.fillStyle = RSK.wall;    ctx.fillRect(px + 14, py + 36, 24, 5);
    for (let k = 0; k < 3; k++) {
      ctx.fillStyle = on && Math.sin(t*0.6 + k*2.3) > -0.5 ? '#ffd8f4' : '#1a1622';
      ctx.fillRect(px + 17 + k*7, py + 37, 4, 2.5);
    }
    _rsDome(px + 26, py + 25, 6.5, A, on, t, 0.5);
    _rsProgressRing(px + 26, py + 25, 9, A, on, t, 1.8);

    // The earlier ranks' pieces round the edge
    _rsDish(px + 24, py + 134, 11, A, on, t, 4.2);
    ctx.strokeStyle = RSK.metalDk; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + 118, py + 129); ctx.lineTo(px + 110, py + 114); ctx.stroke();
    _rsTanks(px + 118, py + 136, 7, on, t, A);
    _rsMast(px + 140, py + 42, py + 16, true, A, on, t);

    // Tesla pylons on the diagonals, arcing into the vessel
    const P = 26;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy], i) => {
      const x = cx + sx*P, y = cy + sy*P;
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(x + 1.5, y + 1.5, 6.5, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = RSK.metalDk; ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle = on ? RSK.copper : '#6a4a30'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI*2); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI*2); ctx.stroke();
      ctx.fillStyle = on ? '#f4e8ff' : RSK.metalOff; ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI*2); ctx.fill();
      if (on && fine && Math.sin(t*7 + i*2.1) > 0.1) {
        const ex = cx + sx*16, ey = cy + sy*16;   // the vessel's rim, on this pylon's side
        const dx = ex - x, dy = ey - y, len = Math.hypot(dx, dy), nx = -dy/len, ny = dx/len;
        ctx.beginPath(); ctx.moveTo(x, y);
        for (let s = 1; s < 6; s++) {
          const f = s/6, j = Math.sin(t*47 + s*3.7 + i*1.9)*3;
          ctx.lineTo(x + dx*f + nx*j, y + dy*f + ny*j);
        }
        ctx.lineTo(ex, ey);
        ctx.strokeStyle = 'rgba(255,190,240,0.35)'; ctx.lineWidth = 3; ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.stroke();
      }
    });

    // Containment vessel and plasma core
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.arc(cx + 2, cy + 2, 23, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = RSK.metalDk; ctx.beginPath(); ctx.arc(cx, cy, 23, 0, Math.PI*2); _fillMetalG(ctx);
    ctx.fillStyle = on ? '#1a0e26' : '#16121e'; ctx.beginPath(); ctx.arc(cx, cy, 20, 0, Math.PI*2); _fillMetalG(ctx);
    if (on) {
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 18);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, '#ffc0f0'); g.addColorStop(0.6, A); g.addColorStop(1, 'rgba(255,96,208,0)');
      ctx.globalAlpha = 0.75 + 0.2*Math.sin(t*5);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 18, 0, Math.PI*2); ctx.fill();
      ctx.globalAlpha = 1;
      if (fine) {
        ctx.strokeStyle = 'rgba(255,230,250,0.6)'; ctx.lineWidth = 0.8;
        for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.ellipse(cx, cy, 12, 5, t*2 + k*Math.PI/3, 0, Math.PI*2); ctx.stroke(); }
      }
    } else {
      ctx.fillStyle = 'rgba(90,40,70,0.5)'; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI*2); ctx.fill();
    }
    // Magnetic coils turning round the vessel
    for (let k = 0; k < 3; k++) {
      const a = (on ? t*0.7 : 0) + k*Math.PI/3;
      ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.ellipse(cx, cy, 26, 8, a, 0, Math.PI*2); ctx.stroke();
      ctx.strokeStyle = on ? RSK.copper : '#6a4a30'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(cx, cy, 26, 8, a, 0, Math.PI*2); ctx.stroke();
    }
    // Holographic scan ring
    if (on && fine) {
      ctx.setLineDash([4, 6]); ctx.lineDashOffset = -t*20;
      ctx.globalAlpha = 0.35; ctx.strokeStyle = A; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, 38, 0, Math.PI*2); ctx.stroke();
      ctx.setLineDash([]); ctx.globalAlpha = 1;
    }

    _rsLamp(px + 146, py + 146, 2, A, on, t, 0);
    _rsPlate(px + 80, py + 150, 4, A, on);
    ctx.restore();
  }

function renderMk5Research(e, px, py, t) {
    if (typeof CoalWaterArt !== 'undefined' && CoalWaterArt.ready('rs5') && RS_LAYOUT[5]) return _rsArt(e, px, py, t, 5);   // rendered (render_world_civic.js)
    // MK5 — ignition campus, the top of the research family. The MK4's plasma
    // core grown into a star in a bottle: a white-gold ignition sphere under
    // a laser cage, two accelerator rings crossed around it, six Tesla pylons
    // on a hexagon instead of four on the diagonals, and every earlier rank's
    // piece round the edge (MK1 dome, MK2 dish and mast, MK3 cryo tanks, plus
    // a second cryo pair for the magnets). Single-instance and always 5×5.
    const on = e.powered, A = '#ffb43c', W = TILE*5, fine = Camera.zoom > 0.5;
    const cx = px + 100, cy = py + 98, R = 66;
    ctx.save();
    if (on && fine) drawGlowHalo(cx, cy, W*0.55, [[0, A], [1, 'transparent']], 0.34 + 0.14*Math.sin(t*3));
    _rsPad(px, py, W, 4, 20, 5, A, on, t);

    // Two accelerator rings, crossed and counter-rotating
    _rsRing(cx, cy, R, A, on, t, 4, 1.4);
    _rsRing(cx, cy, R - 13, A, on, t, 3, -1.9);

    // Control block with the family dome on its roof
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(px + 20, py + 20, 26, 28);
    ctx.fillStyle = RSK.metalDk; _fillRectMetalG(ctx, px + 17, py + 17, 26, 24);
    ctx.fillStyle = RSK.roof;    _fillRectMetalG(ctx, px + 19, py + 19, 22, 20);
    ctx.fillStyle = RSK.wall;    ctx.fillRect(px + 17, py + 41, 26, 5);
    for (let k = 0; k < 3; k++) {
      ctx.fillStyle = on && Math.sin(t*0.6 + k*2.3) > -0.5 ? '#fff0d4' : '#1a1622';
      ctx.fillRect(px + 20 + k*8, py + 42, 4, 2.5);
    }
    _rsDome(px + 30, py + 29, 7, A, on, t, 0.5);
    _rsProgressRing(px + 30, py + 29, 9.5, A, on, t, 1.8);

    // The earlier ranks' pieces round the edge
    _rsDish(px + 28, py + 172, 12, A, on, t, 4.2);
    ctx.strokeStyle = RSK.metalDk; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + 152, py + 166); ctx.lineTo(px + 142, py + 150); ctx.stroke();
    _rsTanks(px + 152, py + 174, 7, on, t, A);
    _rsTanks(px + 152, py +  34, 6, on, t, A);   // the magnet cryo pair the MK5 adds
    _rsMast(px + 176, py + 52, py + 18, true, A, on, t);

    // Six Tesla pylons on a hexagon, arcing into the ignition sphere
    const P = 40;
    for (let i = 0; i < 6; i++) {
      const a = i/6*Math.PI*2 + Math.PI/6;
      const ux = Math.cos(a), uy = Math.sin(a);
      const x = cx + ux*P, y = cy + uy*P;
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(x + 1.5, y + 1.5, 6.5, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = RSK.metalDk; ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle = on ? RSK.copper : '#6a4a30'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI*2); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI*2); ctx.stroke();
      ctx.fillStyle = on ? '#fff4e0' : RSK.metalOff; ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI*2); ctx.fill();
      if (on && fine && Math.sin(t*7 + i*2.1) > 0.1) {
        const ex = cx + ux*19, ey = cy + uy*19;   // the sphere's rim, on this pylon's side
        const dx = ex - x, dy = ey - y, len = Math.hypot(dx, dy), nx = -dy/len, ny = dx/len;
        ctx.beginPath(); ctx.moveTo(x, y);
        for (let k = 1; k < 6; k++) {
          const f = k/6, j = Math.sin(t*47 + k*3.7 + i*1.9)*3;
          ctx.lineTo(x + dx*f + nx*j, y + dy*f + ny*j);
        }
        ctx.lineTo(ex, ey);
        ctx.strokeStyle = 'rgba(255,220,160,0.35)'; ctx.lineWidth = 3; ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.stroke();
      }
    }

    // Ignition chamber and the star inside it
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.arc(cx + 2, cy + 2, 27, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = RSK.metalDk; ctx.beginPath(); ctx.arc(cx, cy, 27, 0, Math.PI*2); _fillMetalG(ctx);
    ctx.fillStyle = on ? '#241404' : '#1a1520'; ctx.beginPath(); ctx.arc(cx, cy, 23, 0, Math.PI*2); _fillMetalG(ctx);
    if (on) {
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 21);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.22, '#fff0c0'); g.addColorStop(0.6, A); g.addColorStop(1, 'rgba(255,180,60,0)');
      ctx.globalAlpha = 0.78 + 0.2*Math.sin(t*5);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 21, 0, Math.PI*2); ctx.fill();
      ctx.globalAlpha = 1;
      if (fine) {
        ctx.strokeStyle = 'rgba(255,245,220,0.6)'; ctx.lineWidth = 0.8;
        for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(cx, cy, 13, 5, t*2 + k*Math.PI/4, 0, Math.PI*2); ctx.stroke(); }
      }
    } else {
      ctx.fillStyle = 'rgba(90,70,40,0.5)'; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI*2); ctx.fill();
    }

    // Laser cage: eight beam emitters on the chamber wall, firing inward
    if (fine) for (let i = 0; i < 8; i++) {
      const a = i/8*Math.PI*2 + (on ? t*0.25 : 0);
      const ux = Math.cos(a), uy = Math.sin(a);
      ctx.fillStyle = on ? '#e8dcc0' : RSK.metalOff;
      ctx.beginPath(); ctx.arc(cx + ux*27, cy + uy*27, 2.4, 0, Math.PI*2); ctx.fill();
      if (on && Math.sin(t*9 + i*0.8) > 0.55) {
        ctx.strokeStyle = 'rgba(255,255,235,0.75)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(cx + ux*26, cy + uy*26); ctx.lineTo(cx + ux*9, cy + uy*9); ctx.stroke();
      }
    }

    // Magnetic coils turning round the chamber
    for (let k = 0; k < 4; k++) {
      const a = (on ? t*0.7 : 0) + k*Math.PI/4;
      ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.ellipse(cx, cy, 31, 9, a, 0, Math.PI*2); ctx.stroke();
      ctx.strokeStyle = on ? RSK.copper : '#6a4a30'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(cx, cy, 31, 9, a, 0, Math.PI*2); ctx.stroke();
    }

    // Holographic scan ring
    if (on && fine) {
      ctx.setLineDash([4, 6]); ctx.lineDashOffset = -t*20;
      ctx.globalAlpha = 0.35; ctx.strokeStyle = A; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, 48, 0, Math.PI*2); ctx.stroke();
      ctx.setLineDash([]); ctx.globalAlpha = 1;
    }

    _rsLamp(px + 184, py + 184, 2, A, on, t, 0);
    _rsPlate(px + 100, py + 188, 5, A, on);
    ctx.restore();
  }

// ── Port stubs (nuclear + fusion chain) ──
// Every port is placed from its system's getStubs(), so the sprite, the pipe
// renderer's connection guard and the gameplay BFS all agree on the tile.
// _portAnchor turns a stub tile into the face it sits on, the point on that
// face's edge centred on the tile, and the outward direction.
function _portAnchor(e, px, py, W, H, stub) {
  const cols = Math.round(W / TILE);
  if (stub.c < e.col)         return { face: 'left',   x: px,     y: py + (stub.r - e.row + 0.5)*TILE, dx: -1, dy: 0 };
  if (stub.c >= e.col + cols) return { face: 'right',  x: px + W, y: py + (stub.r - e.row + 0.5)*TILE, dx: 1,  dy: 0 };
  if (stub.r < e.row)         return { face: 'top',    x: px + (stub.c - e.col + 0.5)*TILE, y: py,     dx: 0, dy: -1 };
  return                             { face: 'bottom', x: px + (stub.c - e.col + 0.5)*TILE, y: py + H, dx: 0, dy: 1 };
}

// Point d px inside the building, straight in from a port.
function _portIn(a, d) { return [a.x - a.dx*d, a.y - a.dy*d]; }

// Small engraved tag naming a port, tucked inside the wall beside it so it
// never lands on the neighbouring tile's pipe or belt. k scales the tag for
// buildings whose ports need to read from further out (default 1).
function _portLabel(a, S, text, color, on, k = 1) {
  ctx.font = `bold ${Math.max(5, 5.5*S*k)}px Courier New`;
  const tw = ctx.measureText(text).width + 6*S*k, th = 9*S*k;
  let x, y;
  if (a.face === 'left' || a.face === 'right') {
    x = a.face === 'left' ? a.x + 3*S : a.x - 3*S - tw;
    y = a.y - 12*S - th;
  } else {
    x = a.x + 12*S;
    y = a.face === 'top' ? a.y + 3*S : a.y - 3*S - th;
  }
  ctx.fillStyle = k > 1 ? 'rgba(4,6,8,0.92)' : 'rgba(6,8,10,0.82)';
  ctx.strokeStyle = on ? color : 'rgba(90,96,100,0.7)'; ctx.lineWidth = 0.8*S*k;
  ctx.beginPath(); ctx.roundRect(x, y, tw, th, 1.5*S*k); ctx.fill(); ctx.stroke();
  // Larger tags also get a brighter unconnected colour: it is the state a
  // player is hunting for when laying the first pipe or belt.
  ctx.fillStyle = on ? color : (k > 1 ? 'rgba(215,220,224,0.95)' : 'rgba(170,176,180,0.8)');
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x + 3*S*k, y + th/2 + 0.3*S*k);
  ctx.textBaseline = 'alphabetic';
}

// Rendered port stubs (scripts/render_ports.py): one sprite per face, in the
// belt / pipe tiles' tilted view, the edge point at the frame's centre,
// drawn down by the axis height as the tiles are, so the nozzle's edge
// flange meets the pipe tile's and the dock's rollers the belt's.
// _portQ(a, k)(u, v, z) maps port metres (u out of the building, v across,
// z up) to the screen for the live parts drawn over the sprite.
const PORT_LAYOUT = { frame: 2.4, z: 0.42, r: 0.27 };
const _portTint = new Map();
function _portReady() { return typeof CoalWaterArt !== 'undefined' && CoalWaterArt.ready('port'); }
function _portQ(a, S) {
  const Mp = 20 * S, sh = PORT_LAYOUT.z * _CW_TAN * Mp;
  return (u, v, z) => [a.x + (a.dx * u - a.dy * v) * Mp, a.y + (a.dy * u + a.dx * v) * Mp - z * _CW_TAN * Mp + sh];
}
// A soft grime halo round the cut, so the recess sits into whatever roof
// the plant has rather than on top of it.
function _portHalo(a, S, U, W) {
  const Q = _portQ(a, S), [x0, y0] = Q(-U, -W, 0.8), [x1, y1] = Q(0, W, 0.8);
  const x = Math.min(x0, x1), y = Math.min(y0, y1), w = Math.abs(x1 - x0), h = Math.abs(y1 - y0);
  ctx.save();
  ctx.shadowColor = 'rgba(10,9,8,0.55)'; ctx.shadowBlur = 7 * S * Math.max(1, Camera.zoom || 1);
  ctx.fillStyle = 'rgba(28,26,24,0.9)'; ctx.fillRect(x, y, w, h);
  ctx.restore();
}
function _portSprite(name, a, S) {
  const im = CoalWaterArt.get(`port_${name}_${a.face}`); if (!im) return;
  const fw = PORT_LAYOUT.frame * 20 * S;
  ctx.drawImage(im, a.x - fw / 2, a.y - fw / 2 + PORT_LAYOUT.z * _CW_TAN * 20 * S, fw, fw);
}
function _portBand(a, S, col) {                  // the barrel's colour band, tinted once per face and colour
  // A CPU copy for a CPU canvas (ctxIsCpu: measuring, icon thumbnails),
  // where the GPU one was read back on every band drawn
  const cpu = ctxIsCpu(ctx), key = a.face + '|' + col + (cpu ? '|cpu' : '');
  let cv = _portTint.get(key);
  if (!cv) {
    const im = CoalWaterArt.get('port_band_' + a.face); if (!im) return;
    cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight;
    const g = cpu ? cv.getContext('2d', { willReadFrequently: true }) : cv.getContext('2d');
    g.drawImage(im, 0, 0);
    g.globalCompositeOperation = 'multiply'; g.fillStyle = col; g.fillRect(0, 0, cv.width, cv.height);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(im, 0, 0);
    _portTint.set(key, cv);
  }
  const fw = PORT_LAYOUT.frame * 20 * S;
  ctx.drawImage(cv, a.x - fw / 2, a.y - fw / 2 + PORT_LAYOUT.z * _CW_TAN * 20 * S, fw, fw);
}
function _portPipeArt(a, SL, t, o) {
  const S = TILE / 40, Q = _portQ(a, S), R = PORT_LAYOUT.r, Z = PORT_LAYOUT.z, live = o.on && !o.locked;
  ctx.save();
  if (live) {
    const [gx, gy] = Q(-0.2, 0, Z), g = ctx.createRadialGradient(gx, gy, 0, gx, gy, 16 * S);
    g.addColorStop(0, o.fluid + '40'); g.addColorStop(1, o.fluid + '00');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(gx, gy, 16 * S, 0, Math.PI * 2); ctx.fill();
  }
  _portHalo(a, S, 0.98, 0.53);
  if (o.locked) ctx.globalAlpha *= 0.6;
  _portSprite('pipe', a, S);
  _portBand(a, S, live ? o.fluid : '#7a8084');
  // the flow direction, stencilled on the barrel's crown
  const [cx, cy] = Q(-0.13, 0, Z + R), d = o.out ? 1 : -1, k = 2.4 * S;
  const along = [a.dx * d, a.dy * d], across = [-a.dy, a.dx];
  ctx.fillStyle = live ? o.fluid : 'rgba(40,44,48,0.75)';
  ctx.beginPath();
  ctx.moveTo(cx + along[0] * k, cy + along[1] * k * 0.6);
  ctx.lineTo(cx - along[0] * k + across[0] * k, cy + (-along[1] * k + across[1] * k) * 0.6);
  ctx.lineTo(cx - along[0] * k - across[0] * k, cy + (-along[1] * k - across[1] * k) * 0.6);
  ctx.closePath(); ctx.fill();
  if (live && o.flow) {                          // a sheen running along the barrel with the flow
    const f = (t * 1.4) % 1, u = o.out ? -0.68 + f * 0.62 : -0.06 - f * 0.62, [sx, sy] = Q(u, 0, Z + R * 0.7);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 * Math.sin(f * Math.PI);
    ctx.fillStyle = '#ffffff'; ctx.beginPath();
    ctx.ellipse(sx, sy, (a.dx ? 2.6 : 3.6) * S, (a.dx ? 2.2 : 1.2) * S, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }
  if (o.locked) { ctx.globalAlpha = 1; _portSprite('blind', a, S); }
  ctx.restore();
  if (o.label) _portLabel(a, SL, o.locked ? o.label + ' · LOCKED' : o.label, o.fluid, live, o.labelScale);
}
function _portBeltArt(a, SL, t, o) {
  const S = TILE / 40, Q = _portQ(a, S), Z = PORT_LAYOUT.z;
  _portHalo(a, S, 1.03, 0.69);
  _portSprite('dock', a, S);
  const moving = o.moving === undefined ? o.on : o.moving;
  // chevrons painted on the rollers, crawling the belt's way while it runs
  const [x0, y0] = Q(-0.7, -0.4, Z), [x1, y1] = Q(0.02, 0.4, Z);
  ctx.save();
  ctx.beginPath(); ctx.rect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)); ctx.clip();
  const d = o.out ? 1 : -1, off = moving ? ((t * 0.8) % 0.24) * d : 0;
  ctx.strokeStyle = o.on ? o.belt : 'rgba(30,32,34,0.6)'; ctx.globalAlpha = o.on ? 0.85 : 1;
  ctx.lineWidth = 1.6 * S; ctx.lineJoin = 'miter';
  for (let u = -0.96; u < 0.3; u += 0.24) {
    const p = u + off, [ax, ay] = Q(p - 0.07 * d, -0.22, Z), [bx, by] = Q(p + 0.07 * d, 0, Z), [cx, cy] = Q(p - 0.07 * d, 0.22, Z);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.stroke();
  }
  ctx.restore();
  // status lamp on the rim
  const [lx, ly] = Q(-0.99, 0.67, 0.83);
  ctx.fillStyle = o.on ? o.belt : '#4a1c14'; ctx.beginPath(); ctx.arc(lx, ly, 1.4 * S, 0, Math.PI * 2); ctx.fill();
  if (o.on) { ctx.globalAlpha = 0.3 + 0.15 * Math.sin(t * 3); ctx.beginPath(); ctx.arc(lx, ly, 3.2 * S, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
  if (o.label) _portLabel(a, SL, o.label, o.belt, o.on, o.labelScale);
}

// Flanged pipe nozzle: bolted wall collar, shaded barrel with a band in the
// fluid's colour, and a flange sitting on the wall line where the pipe on
// the neighbouring tile butts up. The chevron on the collar shows the flow
// direction and lights with the connection. o = { fluid, label, on, out, flow, locked }
// `locked` marks a port whose supply isn't unlocked yet: the nozzle is drawn
// faded with a blind flange bolted over its mouth, and the tag says LOCKED,
// so the player can see it's for later rather than something missing now.
function _portPipe(a, S, t, o) {
  if (_portReady()) return _portPipeArt(a, S, t, o);
  ctx.save();
  ctx.translate(a.x, a.y); ctx.rotate(Math.atan2(a.dy, a.dx));
  if (o.locked) ctx.globalAlpha *= 0.55;
  // +x points out of the building; the wall is x = 0.
  if (o.on && !o.locked) {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 14*S);
    g.addColorStop(0, o.fluid + '55'); g.addColorStop(1, o.fluid + '00');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 14*S, 0, Math.PI*2); ctx.fill();
  }
  const cg = ctx.createLinearGradient(0, -10*S, 0, 10*S);
  cg.addColorStop(0, '#7a848c'); cg.addColorStop(0.45, '#48525a'); cg.addColorStop(1, '#22282d');
  ctx.fillStyle = cg; ctx.strokeStyle = '#0e1215'; ctx.lineWidth = S;
  ctx.beginPath(); ctx.roundRect(-15*S, -10*S, 12*S, 20*S, 2*S); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#a8b0b6';
  for (const [bx, by] of [[-12.5, -7.5], [-5.5, -7.5], [-12.5, 7.5], [-5.5, 7.5]]) {
    ctx.beginPath(); ctx.arc(bx*S, by*S, 0.9*S, 0, Math.PI*2); ctx.fill();
  }
  const pg = ctx.createLinearGradient(0, -4.5*S, 0, 4.5*S);
  pg.addColorStop(0, '#262c31'); pg.addColorStop(0.32, '#c4ccd2'); pg.addColorStop(0.6, '#7c8890'); pg.addColorStop(1, '#1c2226');
  ctx.fillStyle = pg; ctx.fillRect(-5*S, -4.5*S, 7*S, 9*S);
  ctx.strokeStyle = '#0e1215'; ctx.lineWidth = 0.8*S; ctx.strokeRect(-5*S, -4.5*S, 7*S, 9*S);
  ctx.fillStyle = o.on ? o.fluid : '#3c4044';
  ctx.fillRect(-3*S, -4.5*S, 2*S, 9*S);
  if (o.on && o.flow) {
    const p = ((t*1.6) % 1), sx = o.out ? -5*S + p*7*S : 2*S - p*7*S;
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(sx - 0.6*S, -3.5*S, 1.2*S, 7*S);
  }
  const fg = ctx.createLinearGradient(0, -7*S, 0, 7*S);
  fg.addColorStop(0, '#8a949a'); fg.addColorStop(1, '#343c42');
  ctx.fillStyle = fg; ctx.strokeStyle = '#0e1215'; ctx.lineWidth = 0.8*S;
  ctx.beginPath(); ctx.roundRect(1*S, -7*S, 2.6*S, 14*S, 0.8*S); ctx.fill(); ctx.stroke();
  ctx.fillStyle = o.on ? o.fluid : '#50565a';
  const cx0 = -11*S;
  ctx.beginPath();
  if (o.out) { ctx.moveTo(cx0 - 1.6*S, -3*S); ctx.lineTo(cx0 + 2*S, 0); ctx.lineTo(cx0 - 1.6*S, 3*S); }
  else       { ctx.moveTo(cx0 + 2*S, -3*S);   ctx.lineTo(cx0 - 1.6*S, 0); ctx.lineTo(cx0 + 2*S, 3*S); }
  ctx.closePath(); ctx.fill();
  if (o.locked) {
    // Blind flange: a solid plate bolted over the mouth, wider than the
    // live flange so it reads as capped off.
    ctx.globalAlpha /= 0.55;
    ctx.fillStyle = '#2c3236'; ctx.strokeStyle = '#0e1215'; ctx.lineWidth = 0.8*S;
    ctx.beginPath(); ctx.roundRect(0.6*S, -8.5*S, 3.6*S, 17*S, 1*S); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7a8288';
    for (const by of [-6, 0, 6]) { ctx.beginPath(); ctx.arc(2.4*S, by*S, 0.8*S, 0, Math.PI*2); ctx.fill(); }
  }
  ctx.restore();
  if (o.label) _portLabel(a, S, o.locked ? o.label + ' · LOCKED' : o.label, o.fluid, o.on && !o.locked, o.labelScale);
}

// Belt dock: a framed opening with hazard-striped rails and a roller bed
// whose chevrons crawl in the belt's direction while connected. Used for
// conveyor ports (rods, ore, compound, fuel cells) and the waste hatch.
// o = { belt, label, on, out }
function _portBelt(a, S, t, o) {
  if (_portReady()) return _portBeltArt(a, S, t, o);
  ctx.save();
  ctx.translate(a.x, a.y); ctx.rotate(Math.atan2(a.dy, a.dx));
  ctx.fillStyle = '#1e2124'; ctx.strokeStyle = '#0a0c0e'; ctx.lineWidth = S;
  ctx.beginPath(); ctx.roundRect(-19*S, -12*S, 21*S, 24*S, 2*S); _fillMetalG(ctx); ctx.stroke();
  _wfHazardStripe(-19*S, -12*S, 21*S, 3*S, S);
  _wfHazardStripe(-19*S, 9*S, 21*S, 3*S, S);
  ctx.save();
  ctx.beginPath(); ctx.rect(-18*S, -8*S, 20*S, 16*S); ctx.clip();
  ctx.fillStyle = '#121416'; ctx.fillRect(-18*S, -8*S, 20*S, 16*S);
  ctx.strokeStyle = '#353a3f'; ctx.lineWidth = S;
  for (let x = -17*S; x < 2*S; x += 3.5*S) { ctx.beginPath(); ctx.moveTo(x, -8*S); ctx.lineTo(x, 8*S); ctx.stroke(); }
  const dir = o.out ? 1 : -1;
  // o.moving (default o.on): a linked port whose cargo only leaves now and
  // then stays lit but holds still between items.
  const moving = o.moving === undefined ? o.on : o.moving;
  const off = moving ? ((t*16*S) % (8*S)) * dir : 0;
  ctx.strokeStyle = o.on ? o.belt : '#3a3e42'; ctx.lineWidth = 2*S; ctx.lineJoin = 'miter';
  for (let k = -4; k <= 2; k++) {
    const x = k*8*S + off;
    ctx.beginPath(); ctx.moveTo(x - 2.5*S*dir, -5*S); ctx.lineTo(x + 2.5*S*dir, 0); ctx.lineTo(x - 2.5*S*dir, 5*S); ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = o.on ? o.belt : '#4a1c14';
  ctx.beginPath(); ctx.arc(-16.5*S, -10.5*S, 1.3*S, 0, Math.PI*2); ctx.fill();
  ctx.restore();
  if (o.label) _portLabel(a, S, o.label, o.belt, o.on, o.labelScale);
}

// Local drawing frame for a rotatable plant whose stubs follow the
// transpose / mirror / quarter-turn convention (Electrolyzer, Atmosphere
// Collector, Haber-Bosch, Isotopic Wash Tower getStubs): the body is drawn
// once in its unrotated bw×bh frame from (0,0) and mapped onto the
// footprint, so its internal pipework meets the stubs on whichever faces
// the rotation put them. Text goes through toWorld() and is drawn
// untransformed so it never reads mirrored or sideways.
function _plantFrame(e, px, py, type) {
  const def = EntityDefs[type];
  const rot = e._rotation || 0;
  const W = (e.width || def.width) * TILE, H = (e.height || def.height) * TILE;
  const bw = rot % 2 ? H : W, bh = rot % 2 ? W : H;
  const m = rot === 1 ? [0, 1, 1, 0, px, py]
          : rot === 2 ? [-1, 0, 0, 1, px + W, py]
          : rot === 3 ? [0, -1, 1, 0, px, py + H]
          :             [1, 0, 0, 1, px, py];
  return {
    W, H, bw, bh, rot,
    apply: () => ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]),
    toWorld: (x, y) => [m[0]*x + m[2]*y + m[4], m[1]*x + m[3]*y + m[5]],
  };
}

// The same frame with the body left standing: a plant drawn as equipment
// seen from the side (towers, columns, a converter on its saddles) keeps
// one layout whichever way it is turned, and only its port lines move
// (_portRing). Turning the whole drawing with the ports, as _plantFrame
// does, lays every tower, ladder and flame on its side, puts the light on
// the wrong flank and throws the shadows up the screen; that is right for
// a plan view and wrong for these.
// The body is authored for the unturned footprint. A footprint turned a
// quarter is the other way up, so the drawing is fitted inside it at one
// scale and centred, and the port lines cross the strip left over. That
// suits a nearly square plant; a long one needs a second layout (`own`).
function _plantFrameUpright(e, px, py, type, own = false) {
  const def = EntityDefs[type];
  const rot = e._rotation || 0;
  const W = (e.width || def.width) * TILE, H = (e.height || def.height) * TILE;
  // The footprint the body is drawn for: the unturned one, unless the plant
  // has a layout of its own for a footprint lying the other way (`own`).
  const bw = !own && rot % 2 ? H : W, bh = !own && rot % 2 ? W : H;
  const k = Math.min(W / bw, H / bh);
  const ox = px + (W - bw*k) / 2, oy = py + (H - bh*k) / 2;
  return {
    W, H, bw, bh, rot: 0, k,
    apply: () => ctx.transform(k, 0, 0, k, ox, oy),
    toWorld: (x, y) => [ox + x*k, oy + y*k],
    toLocal: (x, y) => [(x - ox) / k, (y - oy) / k],
  };
}

// A port's line inside an upright plant, in the body's own frame: from the
// stub the rotation gave it, round the inside of the wall at inset m the
// shorter way, to the point level with `at` on the body's `face` (where the
// unturned plant takes that line in or sends it out). Returns the points
// port-first; reverse them for an outlet.
function _portRing(e, f, px, py, stub, m, face, at) {
  const w = f.bw, h = f.bh;
  const T2 = face === 'left' ? [m, at] : face === 'right' ? [w - m, at] : face === 'top' ? [at, m] : [at, h - m];
  if (!stub) return [T2];
  const a = _portAnchor(e, px, py, f.W, f.H, stub);
  // The ring follows the real wall, which the body only fills when the
  // footprint is square or unturned.
  const [x0, y0] = f.toLocal(px, py), [x1, y1] = f.toLocal(px + f.W, py + f.H);
  const [ax, ay] = f.toLocal(a.x, a.y);
  const L = x0 + m, R = x1 - m, Tp = y0 + m, B = y1 - m;
  const P2 = a.face === 'left' ? [L, ay] : a.face === 'right' ? [R, ay] : a.face === 'top' ? [ax, Tp] : [ax, B];
  // Where the body's own entry point meets that ring.
  const Q2 = face === 'left' ? [L, at] : face === 'right' ? [R, at] : face === 'top' ? [at, Tp] : [at, B];
  const Wd = R - L, Hd = B - Tp, per = 2*(Wd + Hd);
  const sOf = ([x, y], fc) => fc === 'top' ? x - L : fc === 'right' ? Wd + (y - Tp) : fc === 'bottom' ? Wd + Hd + (R - x) : 2*Wd + Hd + (B - y);
  const s0 = sOf(P2, a.face), s1 = sOf(Q2, face);
  const fwd = (((s1 - s0) % per) + per) % per, cw = fwd <= per/2, dist = cw ? fwd : per - fwd;
  const corners = [[0, [L, Tp]], [Wd, [R, Tp]], [Wd + Hd, [R, B]], [2*Wd + Hd, [L, B]]]
    .map(([sc, pt]) => [((((cw ? sc - s0 : s0 - sc) % per) + per) % per), pt])
    .filter(([d]) => d > 0.01 && d < dist - 0.01).sort((p1, p2) => p1[0] - p2[0]).map(([, pt]) => pt);
  const pts = [P2, ...corners, Q2];
  if (Math.abs(Q2[0] - T2[0]) + Math.abs(Q2[1] - T2[1]) > 0.01) pts.push(T2);
  return pts;
}

// Centred text at a local-frame point, drawn in world space.
function _frameText(f, x, y, text, font, color) {
  const [wx, wy] = f.toWorld(x, y);
  ctx.font = font; ctx.fillStyle = color;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, wx, wy);
  ctx.textBaseline = 'alphabetic';
}

function renderElectrolyzer(e, px, py, t) {
  if (_elzOK(e)) return _elzArt(e, px, py, t);   // rendered (end of this file)
    // Alkaline electrolysis stack: cell plates between end plates and tie
    // rods, gas separator columns with rising bubbles, copper busbars down to
    // a rectifier cabinet, a demineraliser skid on the water inlet, an O₂
    // vent and a hydrogen sphere whose rim fills with the buffer. It has two
    // layouts, both standing upright: the 8×22 one runs down the plot
    // (sphere, stack between its columns, rectifier), and a plant turned a
    // quarter gets the same kit set out along it instead. The water inlet
    // and H₂ outlet run round the inside of the wall (_portRing) to the
    // faces ElectrolyzerSystem.getStubs() uses. No backdrop. Shares the
    // _wf* helpers.
    // (The 8×22 drawing used to be transposed onto a turned footprint,
    // which laid the separator columns on their sides.)
    const f   = _plantFrameUpright(e, px, py, T.ELECTROLYZER, true);
    const w   = f.bw, h = f.bh;
    const land = w > h;                       // set out along the plot, not down it
    const sd  = Math.min(w, h), lg = Math.max(w, h);
    const cx  = w / 2;
    const on  = e.powered;
    const active = on && !!e._waterConnected;
    const def = EntityDefs[T.ELECTROLYZER];
    const h2Fill = Math.min(1, (e._hydrogen || 0) / (def.hydrogenCapacity || 300));
    const S   = TILE / 40;
    const accent = '#40c0ff';
    const lblFont = `bold ${Math.max(4, 5*S)}px Courier New`;
    ctx.save();
    ctx.save(); f.apply();

    // Where the unturned layout takes water in (left, row 1) and sends
    // hydrogen out (right, row h-2); the turned one uses its left face for both.
    const waterY = TILE*1.5, h2Y = h - TILE*1.5;
    const spR = sd*0.26;
    const spX = land ? lg*0.125 : cx,   spY = land ? sd*0.42 : lg*0.12;
    const dmX = land ? lg*0.045 : sd*0.10, dmY = land ? sd*0.80 : lg*0.20, dmW = land ? lg*0.13 : sd*0.30, dmH = land ? sd*0.13 : lg*0.06;
    const colL = land ? lg*0.30 : sd*0.14, colR = land ? lg*0.62 : sd*0.86, colRad = sd*0.07;
    const colTop = land ? sd*0.20 : lg*0.30, colBot = land ? sd*0.80 : lg*0.62;
    const stX0 = land ? lg*0.345 : sd*0.28, stX1 = land ? lg*0.575 : sd*0.72, stY0 = land ? sd*0.24 : lg*0.30, stY1 = land ? sd*0.74 : lg*0.66;
    const rcX = land ? lg*0.70 : sd*0.12, rcY = land ? sd*0.20 : lg*0.73, rcW = land ? lg*0.22 : sd*0.76, rcH = land ? sd*0.56 : lg*0.13;
    const elSt = (typeof ElectrolyzerSystem !== 'undefined') ? ElectrolyzerSystem.getStubs(e) : null;

    // ── Pipework / busbars (under the equipment) ──
    const WAT = 'rgba(90,190,240,0.95)', HYD = 'rgba(160,230,255,0.95)';
    let bars;                                   // busbars, stack to rectifier: [x0, y0, x1, y1]
    if (land) {
      const dmC = dmY + dmH*0.5, outY = spY + spR*0.72;
      _wfPipe([..._portRing(e, f, px, py, elSt && elSt.waterStub, 8*S, 'left', dmC), [dmX, dmC]], S, t, active, WAT);
      _wfPipe([[dmX + dmW, dmC], [stX0 + 10*S, dmC], [stX0 + 10*S, stY1 + 5*S]], S, t, active, 'rgba(90,190,240,0.9)');
      _wfPipe([[colL, colTop], [colL, sd*0.09], [spX, sd*0.09], [spX, spY - spR]], S, t, active, 'rgba(210,240,255,0.95)');
      _wfPipe([[colL, colTop + 12*S], [stX0, colTop + 12*S]], S, t, active, 'rgba(210,240,255,0.9)');
      _wfPipe([[colR, colBot - 12*S], [stX1, colBot - 12*S]], S, t, active, 'rgba(90,190,240,0.9)');
      _wfPipe([[spX - spR*0.69, outY], ..._portRing(e, f, px, py, elSt && elSt.hydrogenStub, 21*S, 'left', outY).reverse()], S, t, !!e._hydrogenPipeOut, HYD);
      bars = [0.3, 0.7].map(q => { const y = stY0 + (stY1 - stY0)*q; return [stX1, y, rcX, y]; });
    } else {
      _wfPipe([..._portRing(e, f, px, py, elSt && elSt.waterStub, 8*S, 'left', waterY), [dmX + dmW*0.5, waterY], [dmX + dmW*0.5, dmY]], S, t, active, WAT);
      _wfPipe([[dmX + dmW*0.5, dmY + dmH], [dmX + dmW*0.5, colBot + 8*S], [stX0, colBot + 8*S]], S, t, active, 'rgba(90,190,240,0.9)');
      _wfPipe([[colL, colTop], [colL, spY + spR*0.5], [cx - spR*0.85, spY + spR*0.5]], S, t, active, 'rgba(210,240,255,0.95)');
      _wfPipe([[colR, colBot], [colR, stY1 - 8*S], [stX1, stY1 - 8*S]], S, t, active, 'rgba(90,190,240,0.9)');
      _wfPipe([[cx + spR*0.7, spY + spR*0.7], [w*0.93, spY + spR*0.7], [w*0.93, h2Y], ..._portRing(e, f, px, py, elSt && elSt.hydrogenStub, 8*S, 'right', h2Y).reverse()], S, t, !!e._hydrogenPipeOut, HYD);
      bars = [stX0 + 7*S, stX1 - 7*S].map(bx => [bx, stY1, bx, rcY]);
    }
    bars.forEach(([x0, y0, x1, y1], i) => {
      const bar = () => { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };
      ctx.strokeStyle = '#3a2412'; ctx.lineWidth = 6*S; ctx.lineCap = 'butt'; bar();
      ctx.strokeStyle = on ? '#e08a40' : '#7a5030'; ctx.lineWidth = 3.5*S; bar();
      if (active) { ctx.strokeStyle = `rgba(255,200,120,${0.35 + 0.3*Math.sin(t*9 + i)})`; ctx.lineWidth = 8*S; bar(); }
    });

    // ── Demineraliser skid (water polishing on the inlet) ──
    _wfShadow(dmX, dmY, dmW, dmH, S, 2*S);
    ctx.fillStyle = '#4a5a64'; ctx.strokeStyle = '#141c20'; ctx.lineWidth = S;
    ctx.beginPath(); ctx.roundRect(dmX, dmY, dmW, dmH, 2*S); ctx.fill(); ctx.stroke();
    for (let k = 0; k < 3; k++) {
      const vx = dmX + dmW*(0.2 + k*0.3), vy = dmY + dmH*0.5, vr = Math.min(dmW*0.12, dmH*0.36);
      const vg = ctx.createRadialGradient(vx - vr*0.4, vy - vr*0.4, 0.5, vx, vy, vr);
      vg.addColorStop(0, '#e0ecf2'); vg.addColorStop(1, '#4a6a7a');
      ctx.fillStyle = vg; ctx.beginPath(); ctx.arc(vx, vy, vr, 0, Math.PI*2); _fillMetalG(ctx);
      ctx.fillStyle = active && (Math.floor(t*1.5) % 3 === k) ? '#60e0ff' : '#1a2a30';
      ctx.beginPath(); ctx.arc(vx, vy, vr*0.3, 0, Math.PI*2); ctx.fill();
    }

    // ── Gas separator columns ──
    [colL, colR].forEach((sx, i) => {
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.roundRect(sx - colRad + 4*S, colTop + 5*S, colRad*2, colBot - colTop, colRad); ctx.fill();
      const g = ctx.createLinearGradient(sx - colRad, 0, sx + colRad, 0);
      g.addColorStop(0, '#6a7a82'); g.addColorStop(0.35, '#d0dce2'); g.addColorStop(1, '#3a464c');
      ctx.fillStyle = g; ctx.strokeStyle = '#1a2226'; ctx.lineWidth = S;
      ctx.beginPath(); ctx.roundRect(sx - colRad, colTop, colRad*2, colBot - colTop, colRad); _fillMetalG(ctx); ctx.stroke();
      const wy0 = colTop + 10*S, wy1 = colBot - 10*S;
      ctx.fillStyle = '#0a1a24'; ctx.fillRect(sx - 2.5*S, wy0, 5*S, wy1 - wy0);
      if (active) {
        for (let k = 0; k < 8; k++) {
          const p = (t*0.8 + k/8 + i*0.3) % 1;
          ctx.fillStyle = `rgba(200,240,255,${0.9*(1 - p*0.6)})`;
          ctx.beginPath(); ctx.arc(sx + Math.sin(k*2.1 + t*3)*0.8*S, wy1 - p*(wy1 - wy0), (0.8 + (k % 2)*0.5)*S, 0, Math.PI*2); ctx.fill();
        }
      }
      ctx.fillStyle = '#e8f0f4'; ctx.beginPath(); ctx.ellipse(sx, colTop + 1*S, colRad, colRad*0.45, 0, 0, Math.PI*2); _fillMetalG(ctx);
    });
    // O₂ vent
    ctx.fillStyle = '#5a6870'; ctx.fillRect(colR - 2.5*S, colTop - 16*S, 5*S, 16*S);
    ctx.fillStyle = '#2a3236'; ctx.fillRect(colR - 4*S, colTop - 17*S, 8*S, 2.5*S);

    // ── Cell stack ──
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(stX0 + 5*S, stY0 + 6*S, stX1 - stX0, stY1 - stY0);
    ctx.fillStyle = '#3a4a52'; ctx.strokeStyle = '#141c20'; ctx.lineWidth = S;
    ctx.fillRect(stX0 - 3*S, stY0 - 5*S, stX1 - stX0 + 6*S, 7*S); ctx.strokeRect(stX0 - 3*S, stY0 - 5*S, stX1 - stX0 + 6*S, 7*S);
    ctx.fillRect(stX0 - 3*S, stY1 - 2*S, stX1 - stX0 + 6*S, 7*S); ctx.strokeRect(stX0 - 3*S, stY1 - 2*S, stX1 - stX0 + 6*S, 7*S);
    let pi = 0;
    for (let y = stY0 + 2*S; y < stY1 - 2*S; y += 3.2*S, pi++) {
      ctx.fillStyle = pi % 2 ? '#a8b4ba' : '#6a7880';
      ctx.fillRect(stX0, y, stX1 - stX0, 2.4*S);
      if (active && pi % 2) {
        ctx.fillStyle = `rgba(90,200,255,${Math.max(0, 0.2 + 0.45*Math.sin(t*6 + pi*0.7))})`;
        ctx.fillRect(stX0 + 2*S, y + 0.6*S, stX1 - stX0 - 4*S, 1.2*S);
      }
    }
    ctx.strokeStyle = '#d8e0e4'; ctx.lineWidth = 1.2*S;
    [stX0 - 1.5*S, stX1 + 1.5*S].forEach(rx => { ctx.beginPath(); ctx.moveTo(rx, stY0 - 5*S); ctx.lineTo(rx, stY1 + 5*S); ctx.stroke(); });
    ctx.fillStyle = '#e8c830';
    [stX0 - 1.5*S, stX1 + 1.5*S].forEach(rx => [stY0 - 1.5*S, stY1 + 1.5*S].forEach(ry => { ctx.beginPath(); ctx.arc(rx, ry, 1.4*S, 0, Math.PI*2); ctx.fill(); }));

    // ── Hydrogen sphere ──
    ctx.strokeStyle = '#6a7478'; ctx.lineWidth = 2*S;
    [-0.7, -0.25, 0.25, 0.7].forEach(k => { ctx.beginPath(); ctx.moveTo(spX + k*spR, spY); ctx.lineTo(spX + k*spR*1.15, spY + spR*1.05); ctx.stroke(); });
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(spX + 5*S, spY + 6*S, spR, 0, Math.PI*2); ctx.fill();
    const sg = ctx.createRadialGradient(spX - spR*0.4, spY - spR*0.4, spR*0.1, spX, spY, spR);
    sg.addColorStop(0, '#ffffff'); sg.addColorStop(0.55, '#c8d4da'); sg.addColorStop(1, '#6a7a82');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(spX, spY, spR, 0, Math.PI*2); _fillMetalG(ctx);
    ctx.strokeStyle = 'rgba(60,70,76,0.35)'; ctx.lineWidth = S;
    ctx.beginPath(); ctx.ellipse(spX, spY, spR, spR*0.3, 0, 0, Math.PI*2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(spX, spY, spR*0.3, spR, 0, 0, Math.PI*2); ctx.stroke();
    ctx.strokeStyle = '#141c20'; ctx.lineWidth = 3*S;
    ctx.beginPath(); ctx.arc(spX, spY, spR + 3*S, 0, Math.PI*2); ctx.stroke();
    if (h2Fill > 0) {
      const warn = on && h2Fill > 0.85 && Math.sin(t*6) > 0;
      ctx.strokeStyle = warn ? '#ff5030' : accent; ctx.globalAlpha = on ? 0.95 : 0.5; ctx.lineWidth = 2.2*S;
      ctx.beginPath(); ctx.arc(spX, spY, spR + 3*S, -Math.PI/2, -Math.PI/2 + Math.PI*2*h2Fill); ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // ── Rectifier cabinet ──
    _wfShadow(rcX, rcY, rcW, rcH, S, 2*S);
    const rg = ctx.createLinearGradient(0, rcY, 0, rcY + rcH);
    rg.addColorStop(0, '#5a6a72'); rg.addColorStop(1, '#2a343a');
    ctx.fillStyle = rg; ctx.strokeStyle = '#141c20'; ctx.lineWidth = 1.2*S;
    ctx.beginPath(); ctx.roundRect(rcX, rcY, rcW, rcH, 2*S); _fillMetalG(ctx); ctx.stroke();
    [0.26, 0.26 + 0.34].forEach((fx0, i) => {
      const fx = rcX + rcW*fx0, fy = rcY + rcH*0.36, fr = Math.min(rcW*0.13, rcH*0.26);
      _fcFan(fx, fy, fr, S, t + i*0.4, on, 10);
    });
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = on ? (k === 3 && active ? `rgba(90,220,255,${0.6 + 0.4*Math.sin(t*5)})` : '#60ff80') : '#2a3a30';
      ctx.beginPath(); ctx.arc(rcX + rcW*(0.18 + k*0.2), rcY + rcH*0.78, 1.6*S, 0, Math.PI*2); ctx.fill();
    }
    ctx.fillStyle = on ? '#ffd040' : '#6a5a20';
    const lbx = rcX + rcW*0.86, lby = rcY + rcH*0.2;
    ctx.beginPath(); ctx.moveTo(lbx, lby); ctx.lineTo(lbx - 3*S, lby + 6*S); ctx.lineTo(lbx, lby + 6*S); ctx.lineTo(lbx - 2*S, lby + 11*S); ctx.lineTo(lbx + 3.5*S, lby + 4*S); ctx.lineTo(lbx + 0.5*S, lby + 4*S); ctx.lineTo(lbx + 2.5*S, lby); ctx.closePath(); ctx.fill();
    ctx.restore();

    // ── Text + effects in world space ──
    const [vx, vy] = f.toWorld(colR, colTop - 18*S);
    _wfSmoke(vx, vy, S*0.4, t, '245,250,255', active, 0.45);
    _frameText(f, colL, colBot + 8*S, 'H₂', lblFont, on ? accent : '#4a5a60');
    _frameText(f, colR, colBot + 8*S, 'O₂', lblFont, on ? '#ff9a80' : '#4a5a60');
    _frameText(f, spX, spY + 1*S, 'H₂', `bold ${Math.max(6, 9*S)}px Courier New`, on ? '#1a5a80' : '#4a5a60');

    // ── Ports — water IN / hydrogen OUT, faces follow the rotation ──
    if (elSt) {
      const { waterStub, hydrogenStub } = elSt;
      _portPipe(_portAnchor(e, px, py, f.W, f.H, waterStub), S, t, { fluid: '#40c0e0', label: 'WATER IN', on: !!e._waterConnected, out: false, flow: active });
      _portPipe(_portAnchor(e, px, py, f.W, f.H, hydrogenStub), S, t, { fluid: '#80e0ff', label: 'H₂ OUT', on: !!e._hydrogenPipeOut, out: true, flow: !!e._hydrogenPipeOut });
    }

    const [plx, ply] = f.toWorld(cx, h*0.94);
    _wfPlate('ELECTROLYZER', plx, ply, S, accent, on);
    _wfLamp(px + f.W - 7*S, py + 7*S, S, t, accent, on);
    ctx.restore();
  }

// The Fuel Processing Plant's bottom-face stubs (U IN, ACID IN, ROD OUT),
// shared by the painted renderer and the rendered art.
function _fpStubs(e, px, py, w, h, S, t) {
    // ── Stubs (bottom face): U IN belt at col+1, ACID IN pipe at col+2,
    // ROD OUT belt at col+4 — tile-anchored to FuelPlantSystem.getStubs.
    // Bright, readable art in both states: connected ones glow and animate,
    // unconnected ones sit in muted mid-tones rather than near-black.
    const TH = TILE/2;
    const stubLen = Math.min(TILE * 0.95, S*22);
    const stubY1 = py + h - stubLen;      // top of the stub (inside the footprint)
    const stubY0 = py + h;                // building edge — the pipe/belt tile carries on below
    // IN / OUT labels: big, bold and high-contrast in both states — bright
    // colour with a glow when connected, near-white when not.
    const labelPill = (text, x, y, on, col) => {
      const fs = Math.max(9, S*8);
      ctx.font = `bold ${fs}px Arial, sans-serif`;
      const tw = ctx.measureText(text).width + fs*0.9, th = fs*1.45;
      ctx.fillStyle = 'rgba(4,8,4,0.92)';
      ctx.strokeStyle = on ? col : 'rgba(235,235,215,0.8)';
      ctx.lineWidth = Math.max(1.2, S*1);
      ctx.beginPath(); ctx.roundRect(x - tw/2, y - th/2, tw, th, th/2); ctx.fill(); ctx.stroke();
      ctx.save();
      if (on) { ctx.shadowColor = col; ctx.shadowBlur = fs*0.8; }
      ctx.fillStyle = on ? col : '#f0f0e4';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, x, y + fs*0.05);
      ctx.restore();
      ctx.textBaseline = 'alphabetic';
    };

    if (_portReady()) {                        // rendered nozzle and docks, the tags as before
      const fs = Math.max(9, S*8), ax = px + TILE*2 + TH, acid = !!e._hasAcid;
      _portPipeArt({ face: 'bottom', x: ax, y: stubY0, dx: 0, dy: 1 }, S, t, { fluid: '#e8e040', on: acid, out: false, flow: acid });
      labelPill('ACID IN', ax, stubY1 - fs*2.5, acid, '#f0f060');
      [
        { tx: px + TILE*1 + TH, label: 'U IN',    on: !!e._hasUranium,     out: false, trim: '#90e050' },
        { tx: px + TILE*4 + TH, label: 'ROD OUT', on: !!e._rodConveyorOut, out: true,  trim: '#f0c040' },
      ].forEach(b => {
        _portBeltArt({ face: 'bottom', x: b.tx, y: stubY0, dx: 0, dy: 1 }, S, t, { belt: b.trim, on: b.on, out: b.out });
        labelPill(b.label, b.tx, stubY1 - fs*0.9, b.on, b.trim);
      });
      return;
    }
    // ACID IN — flanged pipe with a valve wheel and flowing chevrons.
    {
      const x = px + TILE*2 + TH, conn = !!e._hasAcid;
      const bodyW = S*7;
      if (conn) {                                   // soft acid glow
        const g = ctx.createRadialGradient(x, (stubY0 + stubY1)/2, 0, x, (stubY0 + stubY1)/2, stubLen*0.9);
        g.addColorStop(0, 'rgba(230,240,60,0.35)'); g.addColorStop(1, 'rgba(230,240,60,0)');
        ctx.fillStyle = g; ctx.fillRect(x - stubLen, stubY1 - S*4, stubLen*2, stubLen + S*8);
      }
      const pg = ctx.createLinearGradient(x - bodyW/2, 0, x + bodyW/2, 0);
      pg.addColorStop(0,   conn ? '#8a8a10' : '#6a6a48');
      pg.addColorStop(0.45, conn ? '#f4f060' : '#b4b490');
      pg.addColorStop(1,   conn ? '#7a7a10' : '#5a5a40');
      ctx.fillStyle = pg;
      ctx.fillRect(x - bodyW/2, stubY1, bodyW, stubLen);
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = Math.max(1, S*0.6);
      ctx.strokeRect(x - bodyW/2, stubY1, bodyW, stubLen);
      for (const fy of [stubY1 + S*2, stubY0 - S*3]) {  // flanges with bolts
        ctx.fillStyle = conn ? '#c8c040' : '#8a8a70';
        ctx.fillRect(x - bodyW/2 - S*2, fy - S*1.5, bodyW + S*4, S*3);
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        for (const bx of [-1, 1]) { ctx.beginPath(); ctx.arc(x + bx*(bodyW/2 + S*0.8), fy, S*0.7, 0, Math.PI*2); ctx.fill(); }
      }
      // valve wheel on the side
      const vx = x + bodyW/2 + S*4, vy = stubY1 + stubLen*0.45;
      ctx.strokeStyle = conn ? '#ff5040' : '#a06050'; ctx.lineWidth = Math.max(1, S*1.2);
      ctx.beginPath(); ctx.arc(vx, vy, S*3, 0, Math.PI*2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(vx - S*3, vy); ctx.lineTo(vx + S*3, vy); ctx.moveTo(vx, vy - S*3); ctx.lineTo(vx, vy + S*3); ctx.stroke();
      ctx.fillStyle = conn ? '#ff5040' : '#a06050'; ctx.fillRect(x + bodyW/2, vy - S*0.6, S*1.2, S*1.2);
      // flow chevrons (acid comes IN — travelling up into the plant)
      if (conn) {
        ctx.strokeStyle = 'rgba(60,60,0,0.8)'; ctx.lineWidth = Math.max(1, S*1.1);
        for (let k = 0; k < 3; k++) {
          const f = ((t*0.9 + k/3) % 1);
          const cy = stubY0 - S*4 - f*(stubLen - S*8);
          ctx.beginPath(); ctx.moveTo(x - S*2, cy + S*1.4); ctx.lineTo(x, cy - S*0.6); ctx.lineTo(x + S*2, cy + S*1.4); ctx.stroke();
        }
      }
      // Staggered a row above the belt labels: U IN sits on the very next
      // tile, and at a readable size the two pills would overlap.
      labelPill('ACID IN', x, stubY1 - Math.max(9, S*8)*2.5, conn, '#f0f060');
    }

    // U IN / ROD OUT — steel-framed belt stubs with rollers and moving cargo.
    [
      { tx: px + TILE*1 + TH, label: 'U IN',    connected: !!e._hasUranium,     up: true,  cargo: '#8cff5a', trim: '#90e050' },
      { tx: px + TILE*4 + TH, label: 'ROD OUT', connected: !!e._rodConveyorOut, up: false, cargo: '#ffd040', trim: '#f0c040' },
    ].forEach(({ tx, label, connected, up, cargo, trim }) => {
      const bw = S*16, x0 = tx - bw/2;
      if (connected) {
        const g = ctx.createRadialGradient(tx, (stubY0 + stubY1)/2, 0, tx, (stubY0 + stubY1)/2, stubLen);
        g.addColorStop(0, up ? 'rgba(140,255,90,0.28)' : 'rgba(255,208,64,0.28)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.fillRect(tx - stubLen, stubY1 - S*4, stubLen*2, stubLen + S*8);
      }
      // side rails
      ctx.fillStyle = connected ? trim : '#8a8a74';
      ctx.fillRect(x0 - S*1.5, stubY1, S*2, stubLen);
      ctx.fillRect(x0 + bw - S*0.5, stubY1, S*2, stubLen);
      // belt surface
      ctx.fillStyle = connected ? '#2e3428' : '#44463c';
      ctx.fillRect(x0 + S*0.5, stubY1, bw - S, stubLen);
      // rollers (moving when connected)
      const phase = connected ? ((t * 1.2) % 1) : 0;
      const dir = up ? -1 : 1;
      ctx.strokeStyle = connected ? 'rgba(210,220,190,0.45)' : 'rgba(160,160,140,0.35)';
      ctx.lineWidth = Math.max(1, S*0.8);
      const step = S*4;
      for (let yy = 0; yy <= stubLen + step; yy += step) {
        const ly = stubY1 + ((yy + dir*phase*step) % (stubLen + step) + stubLen + step) % (stubLen + step);
        if (ly < stubY1 || ly > stubY0) continue;
        ctx.beginPath(); ctx.moveTo(x0 + S*1, ly); ctx.lineTo(x0 + bw - S*1, ly); ctx.stroke();
      }
      // cargo riding the belt
      if (connected) {
        for (let k = 0; k < 2; k++) {
          const f = ((t*0.6 + k*0.5) % 1);
          const cy = up ? stubY0 - f*stubLen : stubY1 + f*stubLen;
          ctx.fillStyle = cargo;
          if (up) { ctx.beginPath(); ctx.arc(tx, cy, S*2.2, 0, Math.PI*2); ctx.fill(); }
          else    { ctx.fillRect(tx - S*1.2, cy - S*3, S*2.4, S*6); }
        }
      }
      // direction arrow
      ctx.fillStyle = connected ? trim : 'rgba(200,200,170,0.7)';
      const ay = up ? stubY1 + S*4 : stubY0 - S*4;
      ctx.beginPath();
      if (up) { ctx.moveTo(tx, ay - S*2.5); ctx.lineTo(tx + S*3, ay + S*1.5); ctx.lineTo(tx - S*3, ay + S*1.5); }
      else    { ctx.moveTo(tx, ay + S*2.5); ctx.lineTo(tx + S*3, ay - S*1.5); ctx.lineTo(tx - S*3, ay - S*1.5); }
      ctx.closePath(); ctx.fill();
      labelPill(label, tx, stubY1 - Math.max(9, S*8)*0.9, connected, trim);
    });
}

function renderFuelPlant(e, px, py, t) {
    if (_nkOK(e, 'fp', 10, 9)) return _fpArt(e, px, py, t);
    // Fuel fabrication: ore hopper → stirred acid leach tanks → centrifuge
    // hall → pellet press + robot arm on the rod line → rod storage rack that
    // lights up rod by rod as the output buffer fills. Stubs stay on the
    // bottom face (FuelPlantSystem.getStubs). No backdrop.
    const w   = (e.width  || 6) * TILE;
    const h   = (e.height || 5) * TILE;
    const on  = e.powered;
    const def = EntityDefs[T.FUELPLANT];
    const rods    = e._rods || 0;
    const rodFill = Math.min(1, rods / (def.rodCapacity || 150));
    const active  = on && e._hasAcid && e._hasUranium;
    // Detail scale follows the footprint, so the bigger plant's parts, lines
    // and labels grow with it (an 8×7 plant — older saves — draws as before).
    const S = (TILE / 40) * Math.max(1, Math.min(w / (8 * TILE), h / (7 * TILE)));
    const accent = '#a0ff60';
    ctx.save();

    const t1x = px + w*0.12, t2x = px + w*0.30, tY = py + h*0.27, tR = w*0.08;
    const hallX = px + w*0.40, hallY = py + h*0.11, hallW = w*0.26, hallH = h*0.44;
    const rackX = px + w*0.70, rackY = py + h*0.11, rackW = w*0.25, rackH = h*0.44;
    const lineY = py + h*0.68, lineX0 = px + w*0.40, lineX1 = px + w*0.80;

    // ── Pipework / belts (under the equipment) ──
    _wfPipe([[px + TILE*2.5, py + h - 14*S], [px + TILE*2.5, py + h*0.56], [t2x, py + h*0.56], [t2x, tY + tR]], S, t, active, '#e0d040');
    _wfPipe([[t1x + tR, tY], [t2x - tR, tY]], S, t, active, '#c0e060');
    _wfPipe([[t2x + tR, tY], [hallX, tY]], S, t, active, accent);
    _wfPipe([[hallX + hallW*0.5, hallY + hallH], [hallX + hallW*0.5, lineY - 8*S]], S, t, active, accent);
    _wfConveyor(px + TILE*1.5, py + h - 14*S, t1x, tY + tR, S, t, active, '#6a8a40');
    _wfConveyor(lineX1, lineY, px + TILE*4.5, py + h - 14*S, S, t, on, '#6a8a40');

    // ── Ore hopper over the U IN belt ──
    const hpX = px + TILE*1.5, hpY = py + h*0.80;
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.moveTo(hpX - 11*S + 4*S, hpY - 8*S + 5*S); ctx.lineTo(hpX + 11*S + 4*S, hpY - 8*S + 5*S); ctx.lineTo(hpX + 4*S + 4*S, hpY + 8*S + 5*S); ctx.lineTo(hpX - 4*S + 4*S, hpY + 8*S + 5*S); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6a6458'; ctx.strokeStyle = '#24221c'; ctx.lineWidth = S;
    ctx.beginPath(); ctx.moveTo(hpX - 11*S, hpY - 8*S); ctx.lineTo(hpX + 11*S, hpY - 8*S); ctx.lineTo(hpX + 4*S, hpY + 8*S); ctx.lineTo(hpX - 4*S, hpY + 8*S); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#22301a'; ctx.beginPath(); ctx.ellipse(hpX, hpY - 7*S, 10*S, 2.5*S, 0, 0, Math.PI*2); ctx.fill();
    for (let k = 0; k < 5; k++) {
      ctx.fillStyle = e._hasUranium ? `rgba(140,255,110,${0.6 + 0.3*Math.sin(t*3 + k)})` : '#3a5a30';
      ctx.beginPath(); ctx.arc(hpX - 6*S + k*3*S, hpY - 7*S + ((k*5) % 3 - 1)*0.8*S, 1.3*S, 0, Math.PI*2); ctx.fill();
    }

    // ── Acid leach tanks ──
    [t1x, t2x].forEach((tx, i) => {
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(tx + 5*S, tY + 6*S, tR, 0, Math.PI*2); ctx.fill();
      const rg = ctx.createRadialGradient(tx - tR*0.35, tY - tR*0.35, tR*0.1, tx, tY, tR);
      rg.addColorStop(0, '#a8b0a0'); rg.addColorStop(0.6, '#5a6452'); rg.addColorStop(1, '#262c22');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(tx, tY, tR, 0, Math.PI*2); _fillMetalG(ctx);
      const lr = tR - 4*S;
      const lg = ctx.createRadialGradient(tx, tY, 1, tx, tY, lr);
      lg.addColorStop(0, active ? '#e8f060' : '#6a7030'); lg.addColorStop(1, active ? '#6aa020' : '#2a3418');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(tx, tY, lr, 0, Math.PI*2); _fillMetalG(ctx);
      if (active) {
        for (let k = 0; k < 4; k++) {
          const p = (t*0.9 + k/4 + i*0.3) % 1;
          const a = k*1.7 + i;
          ctx.strokeStyle = `rgba(240,255,180,${0.7*(1 - p)})`; ctx.lineWidth = 0.8*S;
          ctx.beginPath(); ctx.arc(tx + Math.cos(a)*lr*0.5, tY + Math.sin(a)*lr*0.5, (0.8 + p*2.5)*S, 0, Math.PI*2); ctx.stroke();
        }
      }
      ctx.save(); ctx.translate(tx, tY); ctx.rotate(active ? t*2.5*(i ? -1 : 1) : 0.4);
      ctx.fillStyle = '#c8ccc0'; ctx.fillRect(-lr, -1.5*S, lr*2, 3*S);
      ctx.restore();
      ctx.fillStyle = '#3a4034'; ctx.beginPath(); ctx.arc(tx, tY, 3.5*S, 0, Math.PI*2); ctx.fill();
    });

    // ── Centrifuge hall (glass roof) ──
    _wfShadow(hallX, hallY, hallW, hallH, S, 3*S);
    ctx.fillStyle = '#2e3a2a'; ctx.strokeStyle = '#141a12'; ctx.lineWidth = 1.5*S;
    ctx.beginPath(); ctx.roundRect(hallX, hallY, hallW, hallH, 3*S); _fillMetalG(ctx); ctx.stroke();
    const gx = hallX + 4*S, gy = hallY + 4*S, gw = hallW - 8*S, gh = hallH*0.72;
    ctx.fillStyle = active ? 'rgba(40,70,30,0.95)' : '#141c12'; _fillRectMetalG(ctx, gx, gy, gw, gh);
    const cols = 3, rows = 4;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const ccx = gx + gw*(c + 0.5)/cols, ccy = gy + gh*(r + 0.5)/rows, cr = Math.min(gw/cols, gh/rows)*0.32;
      ctx.fillStyle = '#9aa294'; ctx.beginPath(); ctx.arc(ccx, ccy, cr, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle = '#2a3026'; ctx.lineWidth = 0.8*S; ctx.stroke();
      if (active) {
        const a = t*9 + r*1.3 + c*2.1;
        ctx.strokeStyle = 'rgba(200,255,150,0.9)'; ctx.lineWidth = 1.2*S;
        ctx.beginPath(); ctx.arc(ccx, ccy, cr*0.62, a, a + 1.4); ctx.stroke();
      }
      ctx.fillStyle = active ? accent : '#3a4a30';
      ctx.beginPath(); ctx.arc(ccx, ccy, 1.1*S, 0, Math.PI*2); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(220,255,220,0.18)'; ctx.lineWidth = S;
    for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(gx + gw*k/4, gy); ctx.lineTo(gx + gw*k/4, gy + gh); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(gx, gy, gw*0.4, gh);
    const wy = hallY + hallH*0.80;
    _wfTrefoil(hallX + hallW*0.18, wy + 3*S, 5.5*S, '#e8c820', '#1a1608');
    for (let k = 0; k < 3; k++) {
      ctx.fillStyle = on ? `rgba(160,255,110,${0.45 + 0.25*Math.sin(t*1.6 + k)})` : 'rgba(30,44,26,0.9)';
      ctx.fillRect(hallX + hallW*(0.40 + k*0.19), wy, hallW*0.12, 5*S);
    }

    // ── Rod line: pellet press, pellets, robot arm ──
    _wfConveyor(lineX0 + 14*S, lineY, lineX1, lineY, S, t, active, '#5a6a50');
    if (active) {
      for (let k = 0; k < 6; k++) {
        const p = (t*0.25 + k/6) % 1;
        const x = lineX0 + 18*S + p*(lineX1 - lineX0 - 22*S);
        ctx.fillStyle = '#2a4a1a'; ctx.fillRect(x - 2.5*S, lineY - 2*S, 5*S, 4*S);
        ctx.fillStyle = accent; ctx.fillRect(x - 2.5*S, lineY - 2*S, 5*S, 1.2*S);
      }
    }
    // press
    const prX = lineX0 - 2*S, prY = lineY - 14*S;
    _wfShadow(prX, prY, 20*S, 26*S, S, 2*S);
    ctx.fillStyle = '#5a6254'; ctx.strokeStyle = '#1a1e18'; ctx.lineWidth = S;
    ctx.beginPath(); ctx.roundRect(prX, prY, 20*S, 26*S, 2*S); _fillMetalG(ctx); ctx.stroke();
    const stroke = active ? Math.abs(Math.sin(t*4))*6*S : 0;
    ctx.fillStyle = '#c8ccc0'; ctx.fillRect(prX + 6*S, prY + 4*S + stroke, 8*S, 6*S);
    _wfHazardStripe(prX, prY + 20*S, 20*S, 4*S, S);
    // robot arm
    const baseX = px + w*0.64, baseY = lineY + 13*S;
    const a1 = active ? -1.9 + 0.5*Math.sin(t*1.8) : -1.6;
    const a2 = active ? 1.2 + 0.6*Math.sin(t*1.8 + 1.2) : 1.0;
    const l1 = 14*S, l2 = 11*S;
    const ex = baseX + Math.cos(a1)*l1, ey = baseY + Math.sin(a1)*l1;
    const hx2 = ex + Math.cos(a1 + a2)*l2, hy2 = ey + Math.sin(a1 + a2)*l2;
    ctx.fillStyle = '#2a2e26'; ctx.beginPath(); ctx.arc(baseX, baseY, 5*S, 0, Math.PI*2); ctx.fill();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 4*S;
    ctx.beginPath(); ctx.moveTo(baseX + 3*S, baseY + 4*S); ctx.lineTo(ex + 3*S, ey + 4*S); ctx.lineTo(hx2 + 3*S, hy2 + 4*S); ctx.stroke();
    ctx.strokeStyle = '#e0a020'; ctx.lineWidth = 3.5*S;
    ctx.beginPath(); ctx.moveTo(baseX, baseY); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = '#f0b830'; ctx.lineWidth = 2.5*S;
    ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(hx2, hy2); ctx.stroke();
    ctx.fillStyle = '#3a3a34'; ctx.beginPath(); ctx.arc(ex, ey, 2*S, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = active ? accent : '#4a5a3a'; ctx.beginPath(); ctx.arc(hx2, hy2, 1.8*S, 0, Math.PI*2); ctx.fill();

    // ── Rod storage rack ──
    _wfShadow(rackX, rackY, rackW, rackH, S, 3*S);
    ctx.fillStyle = '#3a4038'; ctx.strokeStyle = '#161a14'; ctx.lineWidth = 1.5*S;
    ctx.beginPath(); ctx.roundRect(rackX, rackY, rackW, rackH, 3*S); _fillMetalG(ctx); ctx.stroke();
    ctx.fillStyle = '#10160e'; _fillRectMetalG(ctx, rackX + 4*S, rackY + 4*S, rackW - 8*S, rackH - 8*S);
    const rc = 6, rr = 2, total = rc*rr;
    const lit = Math.round(rodFill*total);
    for (let r = 0; r < rr; r++) for (let c = 0; c < rc; c++) {
      const idx = (rr - 1 - r)*rc + c;
      const cellW = (rackW - 8*S)/rc, cellH = (rackH - 8*S)/rr;
      const rx = rackX + 4*S + cellW*(c + 0.5), ry0 = rackY + 4*S + cellH*r + 3*S, ry1 = ry0 + cellH - 6*S;
      const isLit = idx < lit;
      if (isLit && on) {
        ctx.fillStyle = `rgba(160,255,96,${0.18 + 0.1*Math.sin(t*2 + idx)})`;
        ctx.fillRect(rx - cellW*0.45, ry0 - 1*S, cellW*0.9, ry1 - ry0 + 2*S);
      }
      ctx.fillStyle = isLit ? (on ? '#b8ff80' : '#5a8a3a') : '#2a3226';
      ctx.fillRect(rx - 1.8*S, ry0, 3.6*S, ry1 - ry0);
      ctx.fillStyle = isLit ? '#e8ffd0' : '#3a4436';
      ctx.fillRect(rx - 1.8*S, ry0, 3.6*S, 2*S);
    }
    // gantry
    const gt = on ? 0.5 + 0.45*Math.sin(t*0.5) : 0.2;
    const gyy = rackY + 4*S + gt*(rackH - 12*S);
    ctx.fillStyle = '#d8a820'; ctx.strokeStyle = '#4a3a10'; ctx.lineWidth = S;
    ctx.fillRect(rackX - 2*S, gyy, rackW + 4*S, 4*S); ctx.strokeRect(rackX - 2*S, gyy, rackW + 4*S, 4*S);
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.font = `bold ${Math.max(4, 4.5*S)}px Courier New`; ctx.textAlign = 'center';
    ctx.fillStyle = on ? accent : '#4a6a30';
    ctx.fillText(`RODS ${Math.round(rodFill*100)}%`, rackX + rackW/2, rackY + rackH + 7*S);

    // ── Decontamination booth ──
    const dbX = px + w*0.86, dbY = py + h*0.70, dbW = w*0.10, dbH = h*0.16;
    _wfShadow(dbX, dbY, dbW, dbH, S, 2*S);
    ctx.fillStyle = '#d0d4c8'; ctx.strokeStyle = '#3a3e36'; ctx.lineWidth = S;
    ctx.beginPath(); ctx.roundRect(dbX, dbY, dbW, dbH, 2*S); _fillMetalG(ctx); ctx.stroke();
    ctx.fillStyle = on ? `rgba(90,200,255,${0.5 + 0.3*Math.sin(t*3)})` : '#6a7470';
    ctx.fillRect(dbX + dbW*0.2, dbY + dbH*0.25, dbW*0.6, dbH*0.3);
    ctx.fillStyle = '#b02820'; ctx.fillRect(dbX + dbW*0.2, dbY + dbH*0.7, dbW*0.6, 2*S);

    _fpStubs(e, px, py, w, h, S, t);

    _wfPlate('FUEL FABRICATION', px + w*0.53, py + h*0.045, S, accent, on);
    _wfLamp(px + w - 7*S, py + 7*S, S, t, accent, on);
    ctx.restore();
  }

// L-shaped feeder from a port into the plant: straight in off the wall,
// then across to the equipment it serves. Belts use _wfConveyor segments,
// pipes a _wfPipe polyline.
function _portFeed(a, tx, ty, S, t, on, kind, color) {
  const [x0, y0] = _portIn(a, 14*S);
  const mid = (a.dx !== 0) ? [tx, y0] : [x0, ty];
  if (kind === 'belt') {
    _wfConveyor(x0, y0, mid[0], mid[1], S, t, on, color);
    if (Math.abs(mid[0] - tx) + Math.abs(mid[1] - ty) > 1) _wfConveyor(mid[0], mid[1], tx, ty, S, t, on, color);
  } else {
    _wfPipe([[x0, y0], mid, [tx, ty]], S, t, on, color);
  }
}

function renderLithiumProcessPlant(e, px, py, t) {
  if (_lppOK(e)) return _lppArt(e, px, py, t);   // rendered (end of this file)
    // Lithium refinery, top-down on a fenced concrete pad (authored in an
    // 800×720 box and fitted to the footprint, so older 10×9 / 6×5 plants
    // still draw whole). Ore arrives at a covered stockpile and hopper where
    // a loader works, rides into a long rotary kiln (burner glow, exhaust
    // stack), through a dust cyclone into twin leach tanks, up a steaming
    // pair of evaporator towers, across an elevated pipe rack to a row of
    // crystallizer vats worked by a travelling gantry crane, and into two
    // compound silos with a truck loading bay. A sawtooth process hall, a
    // control room with the Li₂CO₃ readout, a clarifier with a turning arm
    // beside the water intake, cooling-fan cells, workers in hi-vis and
    // floodlight masts at night. Ports and their feeds still come from
    // LithiumProcessPlantSystem.getStubs() via the shared _port* helpers.
    const def = EntityDefs[T.LITHIUMPROCESSPLANT];
    const w   = (e.width || def.width) * TILE;
    const h   = (e.height || def.height) * TILE;
    const on  = e.powered;
    const compoundFill = Math.min(1, (e._compound || 0) / (def.compoundCapacity || 300));
    const active = on && e._oreConveyor && e._waterConnected;
    const S = TILE / 40;
    const accent = '#c0a0ff';
    const night = DayNight.darkness() > 0.3;
    const detail = Camera.zoom > 0.3;

    // authored-space helpers (800×720 → footprint)
    const s = Math.min(w / 800, h / 720);
    const ox = px + (w - 800 * s) / 2, oy = py + (h - 720 * s) / 2;
    const X = v => ox + v * s, Y = v => oy + v * s;
    const R = (x, y, ww, hh, c) => { ctx.fillStyle = c; ctx.fillRect(X(x), Y(y), ww * s, hh * s); };
    const RR = (x, y, ww, hh, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(X(x), Y(y), ww * s, hh * s, r * s); ctx.fill(); };
    const dot = (x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(X(x), Y(y), Math.max(0.01, r * s), 0, Math.PI * 2); ctx.fill(); };
    const ring = (x, y, r, c, lw) => { ctx.strokeStyle = c; ctx.lineWidth = lw * s; ctx.beginPath(); ctx.arc(X(x), Y(y), r * s, 0, Math.PI * 2); ctx.stroke(); };
    const ln = (x1, y1, x2, y2, c, lw = 1) => { ctx.strokeStyle = c; ctx.lineWidth = lw * s; ctx.beginPath(); ctx.moveTo(X(x1), Y(y1)); ctx.lineTo(X(x2), Y(y2)); ctx.stroke(); };
    const glow = (x, y, r, rgb, a) => {
      if (a <= 0.005) return;
      const g = ctx.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), r * s);
      g.addColorStop(0, `rgba(${rgb},${a.toFixed(3)})`); g.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = g; ctx.fillRect(X(x - r), Y(y - r), 2 * r * s, 2 * r * s);
    };
    const shadow = (x, y, ww, hh, r = 4) => RR(x + 6, y + 8, ww, hh, r, 'rgba(0,0,0,0.3)');
    const tank = (x, y, r, top, mid, dark) => {               // round tank seen from above
      dot(x + 6, y + 8, r, 'rgba(0,0,0,0.32)');
      const g = ctx.createRadialGradient(X(x - r * 0.35), Y(y - r * 0.35), r * s * 0.1, X(x), Y(y), r * s);
      g.addColorStop(0, top); g.addColorStop(0.6, mid); g.addColorStop(1, dark);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X(x), Y(y), r * s, 0, Math.PI * 2); _fillMetalG(ctx);
      ring(x, y, r - 1, 'rgba(0,0,0,0.35)', 2);
    };
    const worker = (x, y, k) => {
      dot(x + 1.5, y + 2, 4, 'rgba(0,0,0,0.3)');
      dot(x, y, 4, '#f0a020'); dot(x, y, 2.6, '#f4f4f0');                   // hi-vis + hard hat
      if (k % 2) dot(x + 2.5, y - 1, 1.2, '#20a0f0');
    };

    ctx.save();
    ctx.beginPath(); ctx.rect(px, py, w, h); ctx.clip();

    // ── Pad, drainage, fence ──
    // The pad and its fence cover the whole footprint, not the authored box:
    // the plant is fitted at one scale, so on a footprint of another shape
    // (a plant turned a quarter) the box leaves a strip either side of it.
    // (The pad used to stop at the box. A turned plant then sat on a slab
    // smaller than its plot, with its ports and their feed lines out past the
    // fence on bare grass.)
    const PX0 = (px - ox) / s, PY0 = (py - oy) / s, PX1 = PX0 + w / s, PY1 = PY0 + h / s;
    R(PX0, PY0, PX1 - PX0, PY1 - PY0, on ? '#9a968c' : '#5a5852');
    R(PX0 + 10, PY0 + 10, PX1 - PX0 - 20, PY1 - PY0 - 20, on ? '#b4b0a6' : '#6a6862');
    if (detail) {
      for (let x = PX0 + 10; x < PX1 - 10; x += 60) R(x, PY0 + 10, 1.2, PY1 - PY0 - 20, 'rgba(0,0,0,0.08)');   // slab joints
      for (let y = PY0 + 10; y < PY1 - 10; y += 60) R(PX0 + 10, y, PX1 - PX0 - 20, 1.2, 'rgba(0,0,0,0.08)');
      for (let k = 0; k < 18; k++) dot(40 + _cmFrac(k * 3.1) * 720, 40 + _cmFrac(k * 7.7) * 640, 8 + _cmFrac(k) * 14, 'rgba(40,36,30,0.12)');   // stains
    }
    ctx.strokeStyle = 'rgba(70,74,78,0.9)'; ctx.lineWidth = 2 * s; ctx.strokeRect(X(PX0 + 5), Y(PY0 + 5), (PX1 - PX0 - 10) * s, (PY1 - PY0 - 10) * s);
    if (detail) for (let x = PX0 + 5; x <= PX1 - 5; x += 30) { dot(x, PY0 + 5, 1.8, '#4a4e52'); dot(x, PY1 - 5, 1.8, '#4a4e52'); }
    // internal ring road
    const ROAD = on ? '#4a4c50' : '#2e3034';
    R(40, 636, 746, 40, ROAD); R(750, 100, 36, 576, ROAD); R(40, 224, 36, 452, ROAD);    _bldRoadTex(ctx, X(40), Y(636), 746 * s, 40 * s); _bldRoadTex(ctx, X(750), Y(100), 36 * s, 576 * s); _bldRoadTex(ctx, X(40), Y(224), 36 * s, 452 * s);
    if (detail) {
      for (let x = 50; x < 776; x += 28) R(x, 655, 14, 2, 'rgba(240,210,70,0.8)');
      for (let y = 110; y < 630; y += 28) R(767, y, 2, 14, 'rgba(240,210,70,0.8)');
      for (let y = 234; y < 630; y += 28) R(57, y, 2, 14, 'rgba(240,210,70,0.8)');
    }
    // painted pedestrian walkway
    if (detail) for (let x = 90; x < 700; x += 12) R(x, 612, 6, 10, 'rgba(60,160,80,0.45)');

    // ── Ports + feeds (under the equipment) ──
    const hop = [150, 560], silo1 = [120, 130], pump = [100, 330];
    const st = (typeof LithiumProcessPlantSystem !== 'undefined') ? LithiumProcessPlantSystem.getStubs(e) : null;
    const aOre = st && _portAnchor(e, px, py, w, h, st.oreIn);
    const aCpd = st && _portAnchor(e, px, py, w, h, st.compoundOut);
    const aWat = st && _portAnchor(e, px, py, w, h, st.waterIn);
    if (aWat) _portFeed(aWat, X(pump[0]), Y(pump[1]), S, t, on && !!e._waterConnected, 'pipe', 'rgba(90,200,240,0.95)');
    if (aOre) _portFeed(aOre, X(hop[0]), Y(hop[1]), S, t, !!e._oreConveyor, 'belt', '#7a6a90');
    if (aCpd) _portFeed(aCpd, X(silo1[0]), Y(silo1[1]), S, t, !!e._compoundConveyorOut, 'belt', '#8a78b0');

    // ── Elevated pipe rack (process lines) ──
    const rackY = 214;
    R(90, rackY - 4, 660, 26, 'rgba(0,0,0,0.25)');
    for (let x = 100; x < 740; x += 40) R(x, rackY - 6, 6, 28, '#5a5e64');          // bents
    const lines = [['#7a50c8', active], ['#40c0e0', on && e._waterConnected], ['#e0a040', active], ['#c8c8c8', on]];
    lines.forEach(([c, fl], i) => {
      const yy = rackY + i * 5;
      ln(90, yy, 740, yy, '#20242a', 4); ln(90, yy, 740, yy, c, 2.4);
      if (fl && detail) { ctx.setLineDash([6 * s, 10 * s]); ctx.lineDashOffset = -t * 30 * s * (i % 2 ? -1 : 1); ln(90, yy, 740, yy, 'rgba(255,255,255,0.55)', 1); ctx.setLineDash([]); ctx.lineDashOffset = 0; }
    });
    // vertical drop to the process area
    R(662, 214, 22, 360, 'rgba(0,0,0,0.2)');
    ['#7a50c8', '#e0a040'].forEach((c, i) => { ln(668 + i * 8, 234, 668 + i * 8, 560, '#20242a', 4); ln(668 + i * 8, 234, 668 + i * 8, 560, c, 2.4); });

    // ── Compound silos + truck loading bay (top-left) ──
    for (const [sx, sy] of [silo1, [220, 130]]) {
      tank(sx, sy, 50, '#e4dcf0', '#9a90b0', '#3a3448');
      ring(sx, sy, 34, 'rgba(0,0,0,0.25)', 1.2);
      for (let q = 0; q < 12; q++) { const a = q * Math.PI / 6; ln(sx + Math.cos(a) * 34, sy + Math.sin(a) * 34, sx + Math.cos(a) * 48, sy + Math.sin(a) * 48, 'rgba(0,0,0,0.18)', 1); }
      dot(sx, sy, 9, '#4a4458'); dot(sx, sy, 5, on ? accent : '#4a3c6a');
    }
    // fill gauge ring on the first silo
    ctx.strokeStyle = '#18141e'; ctx.lineWidth = 6 * s; ctx.beginPath(); ctx.arc(X(silo1[0]), Y(silo1[1]), 42 * s, 0, Math.PI * 2); ctx.stroke();
    if (compoundFill > 0) {
      const warn = on && compoundFill > 0.85 && Math.sin(t * 6) > 0;
      ctx.strokeStyle = warn ? '#ff5030' : accent; ctx.lineWidth = 4.5 * s;
      ctx.beginPath(); ctx.arc(X(silo1[0]), Y(silo1[1]), 42 * s, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * compoundFill); ctx.stroke();
    }
    ln(170, 130, 170, 180, '#5a5e64', 4);                                    // loading spout
    R(90, 184, 160, 20, 'rgba(240,210,70,0.25)');                             // bay markings
    // tanker truck: backs under the spout, loads, pulls away down the west road
    {
      const u = on ? (t * 0.025) % 1 : 0.5;
      let tx = 170, ty = 194, horiz = true;
      if (u < 0.2) { tx = -60 + u / 0.2 * 230; }
      else if (u < 0.7) { tx = 170; }
      else { tx = 170 + (u - 0.7) / 0.3 * 700; }
      RR(tx - 34, ty - 11, 60, 22, 4, 'rgba(0,0,0,0.3)');
      RR(tx - 40, ty - 13, 54, 20, 8, '#e8e4f0');                             // tank trailer
      ln(tx - 36, ty - 3, tx + 10, ty - 3, 'rgba(0,0,0,0.12)', 1.2);
      RR(tx + 16, ty - 12, 18, 18, 3, '#7a50c8');                             // cab
      R(tx + 28, ty - 10, 5, 14, on && night ? '#fff4c0' : '#2a3440');
      if (u >= 0.2 && u < 0.7 && active) for (let q = 0; q < 3; q++) { const ph = (t * 1.3 + q / 3) % 1; dot(170, 180 + ph * 10, 1.4, `rgba(230,220,255,${(1 - ph).toFixed(2)})`); }
    }

    // ── Crystallizer vats + gantry crane (top) ──
    const vats = [330, 420, 510, 600], vY = 130, vR = 38;
    R(300, 72, 330, 3, '#5a5e64'); R(300, 186, 330, 3, '#5a5e64');                // crane rails
    vats.forEach((vx, i) => {
      tank(vx, vY, vR, '#c4bcd0', '#6a6278', '#2a2432');
      const ir = vR - 6;
      const cg = ctx.createRadialGradient(X(vx), Y(vY), 1, X(vx), Y(vY), ir * s);
      cg.addColorStop(0, active ? '#f4eeff' : '#5a506a'); cg.addColorStop(1, active ? '#9a70e0' : '#2a2238');
      ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(X(vx), Y(vY), ir * s, 0, Math.PI * 2); _fillMetalG(ctx);
      if (detail) for (let q = 0; q < 10; q++) {
        const a = q * 0.9 + i, rr = ir * (0.2 + ((q * 37) % 7) / 10), cs = 2.5 + (q % 3);
        const cx = vx + Math.cos(a) * rr, cy = vY + Math.sin(a) * rr;
        ctx.fillStyle = active ? `rgba(255,255,255,${0.55 + 0.4 * Math.sin(t * 3 + q + i)})` : 'rgba(180,170,200,0.5)';
        ctx.beginPath();
        for (let v = 0; v < 6; v++) { const qa = v * Math.PI / 3; const xx = X(cx + Math.cos(qa) * cs), yy = Y(cy + Math.sin(qa) * cs); v ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); }
        ctx.closePath(); ctx.fill();
      }
      if (i < 3) { ln(vx + vR, vY, vats[i + 1] - vR, vY, '#20242a', 5); ln(vx + vR, vY, vats[i + 1] - vR, vY, accent, 3); }
      ln(vx, vY + vR, vx, rackY - 6, '#3a3e44', 3);                             // drop to the rack
    });
    {
      const cxr = 320 + (on ? (Math.sin(t * 0.25) * 0.5 + 0.5) : 0.3) * 290;    // travelling bridge
      RR(cxr - 10, 66, 20, 128, 2, 'rgba(0,0,0,0.25)');
      R(cxr - 8, 66, 16, 126, '#e0b030');
      for (let y = 70; y < 190; y += 12) ln(cxr - 8, y, cxr + 8, y + 6, 'rgba(0,0,0,0.25)', 1);
      RR(cxr - 12, 118, 24, 18, 3, '#3a3e44');                                  // trolley
      if (on) dot(cxr, 127, 2, Math.sin(t * 4) > 0 ? '#ffb030' : '#6a4a18');
    }

    // ── Cooling-fan cells (top-right) ──
    for (const fx of [690, 750]) {
      shadow(fx - 26, 34, 52, 52);
      RR(fx - 26, 30, 52, 52, 4, '#6a6e74');
      ring(fx, 56, 20, '#2a2e34', 4);
      ctx.save(); ctx.translate(X(fx), Y(56)); ctx.rotate(on ? t * 6 + fx : 0.4);
      ctx.fillStyle = '#9aa0a6';
      for (let b = 0; b < 5; b++) { ctx.rotate(Math.PI * 2 / 5); ctx.beginPath(); ctx.ellipse(9 * s, 0, 9 * s, 3 * s, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      dot(fx, 56, 4, '#2a2e34');
      if (active) for (let q = 0; q < 3; q++) { const ph = (t * 0.4 + q / 3 + fx) % 1; dot(fx + Math.sin(t + q) * 4, 56 - ph * 40, 6 + ph * 10, `rgba(240,244,250,${((1 - ph) * 0.3).toFixed(3)})`); }
    }

    // ── Process hall (sawtooth roof) ──
    shadow(300, 250, 330, 160);
    R(300, 250, 330, 160, '#8a8e96');
    for (let k = 0; k < 8; k++) {
      const x0 = 300 + k * 41.25;
      R(x0, 250, 30, 160, '#9aa0a8');
      R(x0 + 30, 250, 11.25, 160, on ? (night ? 'rgba(255,220,150,0.85)' : '#bcd4e4') : '#2a2e34');   // north-light glazing
      R(x0 + 30, 250, 1, 160, 'rgba(0,0,0,0.3)');
    }
    R(300, 250, 330, 4, '#5a5e64'); R(300, 406, 330, 4, '#5a5e64');
    if (on && night) glow(465, 330, 170, '255,210,140', 0.18);
    RR(360, 282, 210, 24, 3, 'rgba(20,16,28,0.85)');
    ctx.save(); ctx.font = `bold ${14 * s}px "Arial Black", Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = on ? accent : '#4a3c6a'; if (on && night) { ctx.shadowColor = accent; ctx.shadowBlur = 8 * s; }
    ctx.fillText('LITHIUM REFINERY', X(465), Y(294.5)); ctx.restore();
    for (const dx of [330, 520]) { R(dx, 404, 50, 8, '#3a3e44'); if (detail) for (let y = 404; y < 412; y += 2) R(dx, y, 50, 0.6, 'rgba(255,255,255,0.15)'); }   // roll-up doors

    // ── Evaporator towers (east) ──
    for (const [ex, ey] of [[700, 290], [700, 390]]) {
      tank(ex, ey, 40, '#d8d0e4', '#8a80a0', '#343040');
      ring(ex, ey, 28, 'rgba(0,0,0,0.25)', 2); ring(ex, ey, 16, 'rgba(0,0,0,0.25)', 2);
      dot(ex, ey, 7, '#4a4458');
      if (on && detail) for (let q = 0; q < 12; q++) { const a = q / 12 * Math.PI * 2; ln(ex + Math.cos(a) * 36, ey + Math.sin(a) * 36, ex + Math.cos(a) * 40, ey + Math.sin(a) * 40, '#e0b030', 1.4); }   // catwalk rail
      if (active) for (let q = 0; q < 5; q++) {
        const ph = (t * 0.25 + q / 5 + ey * 0.01) % 1;
        dot(ex - 6 + Math.sin(t * 0.7 + q) * 6 + ph * 18, ey - ph * 70, 10 + ph * 22, `rgba(244,240,252,${((1 - ph) * 0.42).toFixed(3)})`);
      }
    }

    // ── Rotary kiln (long, west→east) + burner + stack + cyclone ──
    const kx0 = 130, kx1 = 540, ky = 470, kr = 26;
    for (const fr of [0.15, 0.4, 0.65, 0.9]) R(kx0 + (kx1 - kx0) * fr - 12, ky - kr - 4, 24, kr * 2 + 14, '#3a3640');   // piers
    RR(kx0 + 6, ky - kr + 10, kx1 - kx0, kr * 2, 10, 'rgba(0,0,0,0.3)');
    {
      const kg = ctx.createLinearGradient(0, Y(ky - kr), 0, Y(ky + kr));
      kg.addColorStop(0, '#5a4c5a'); kg.addColorStop(0.3, '#b09ab0'); kg.addColorStop(1, '#2e2430');
      ctx.fillStyle = kg; ctx.beginPath(); ctx.roundRect(X(kx0), Y(ky - kr), (kx1 - kx0) * s, kr * 2 * s, 8 * s); _fillMetalG(ctx);
      ctx.save(); ctx.beginPath(); ctx.roundRect(X(kx0), Y(ky - kr), (kx1 - kx0) * s, kr * 2 * s, 8 * s); ctx.clip();
      const off = active ? (t * 30) % 22 : 0;
      for (let x = kx0 - 22 + off; x < kx1 + 22; x += 22) ln(x, ky - kr, x + 10, ky + kr, 'rgba(0,0,0,0.25)', 3);
      if (active) {
        const hg = ctx.createLinearGradient(X(kx0), 0, X(kx0 + (kx1 - kx0) * 0.6), 0);
        hg.addColorStop(0, `rgba(255,120,40,${0.55 + 0.12 * Math.sin(t * 5)})`); hg.addColorStop(1, 'rgba(255,120,40,0)');
        ctx.fillStyle = hg; ctx.fillRect(X(kx0), Y(ky - kr), (kx1 - kx0) * s, kr * 2 * s);
      }
      ctx.restore();
      for (const fr of [0.15, 0.4, 0.65, 0.9]) R(kx0 + (kx1 - kx0) * fr - 6, ky - kr - 3, 12, kr * 2 + 6, '#231e26');   // riding rings
      // girth gear + drive motor
      R(kx0 + (kx1 - kx0) * 0.52 - 4, ky - kr - 6, 8, kr * 2 + 12, '#4a4450');
      RR(kx0 + (kx1 - kx0) * 0.52 - 14, ky + kr + 6, 28, 16, 3, '#3a5a6a');
    }
    // burner hood (feed end)
    RR(kx0 - 36, ky - kr - 8, 40, kr * 2 + 16, 4, '#4a4450');
    dot(kx0 - 16, ky, 11, active ? `rgba(255,170,60,${0.8 + 0.2 * Math.sin(t * 9)})` : '#2a2026');
    if (active) glow(kx0 - 16, ky, 44, '255,140,50', 0.35);
    if (detail) for (let k = 0; k < 5; k++) R(kx0 - 36 + k * 8, ky + kr + 10, 4, 5, k % 2 ? '#101010' : '#f0c020');   // hazard stripe
    // discharge hood + exhaust stack + cyclone
    RR(kx1 - 8, ky - kr - 10, 30, kr * 2 + 20, 4, '#4a4450');
    tank(590, 470, 30, '#c8c0d4', '#6a6278', '#2a2432');                        // cyclone
    for (let q = 0; q < 3; q++) { const a0 = (active ? t * 4 : 0) + q * 2.1; ctx.strokeStyle = 'rgba(30,24,40,0.5)'; ctx.lineWidth = 1.5 * s; ctx.beginPath(); ctx.arc(X(590), Y(470), (10 + q * 7) * s, a0, a0 + 2.4); ctx.stroke(); }
    dot(590, 470, 6, '#2a2432');
    ln(kx1 + 22, ky, 560, 470, '#3a3e44', 6);
    tank(620, 540, 16, '#a8a4ac', '#6a6670', '#2a2830');                        // exhaust stack (seen from above)
    dot(620, 540, 9, '#1a181c');
    if (active) for (let q = 0; q < 5; q++) { const ph = (t * 0.22 + q / 5) % 1; dot(620 + ph * 30 + Math.sin(t + q) * 4, 540 - ph * 60, 8 + ph * 18, `rgba(170,165,160,${((1 - ph) * 0.38).toFixed(3)})`); }

    // ── Leach tanks (south-east) with agitators ──
    for (const [lx, ly, i] of [[520, 578, 0], [608, 596, 1]]) {
      tank(lx, ly, 38, '#b0a8bc', '#625a70', '#2a2432');
      const lr2 = 30;
      const lg = ctx.createRadialGradient(X(lx), Y(ly), 1, X(lx), Y(ly), lr2 * s);
      lg.addColorStop(0, active ? '#e8d8ff' : '#4a4058'); lg.addColorStop(1, active ? '#7a50c8' : '#241c34');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(X(lx), Y(ly), lr2 * s, 0, Math.PI * 2); _fillMetalG(ctx);
      if (active) for (let q = 0; q < 3; q++) { const a = t * 2 + q * 2.1 + i; ctx.strokeStyle = 'rgba(240,230,255,0.6)'; ctx.lineWidth = 1.2 * s; ctx.beginPath(); ctx.arc(X(lx), Y(ly), lr2 * (0.35 + q * 0.2) * s, a, a + 1.8); ctx.stroke(); }
      ctx.save(); ctx.translate(X(lx), Y(ly)); ctx.rotate(active ? t * 2.5 + i : 0.5);
      ctx.fillStyle = '#c8c4d0'; ctx.fillRect(-lr2 * s, -2.5 * s, lr2 * 2 * s, 5 * s); ctx.restore();
      dot(lx, ly, 6, '#3a3440');
    }

    // ── Covered ore stockpile + hopper + loader (south-west) ──
    shadow(90, 520, 130, 90);
    R(90, 520, 130, 90, on ? '#6a6470' : '#3a3640');                           // canopy frame
    for (let k = 0; k < 5; k++) R(92 + k * 26, 522, 24, 86, on ? '#8a8494' : '#46424c');
    if (detail) for (let k = 0; k < 6; k++) dot(110 + k * 18, 600 - (k % 2) * 4, 7 + (k % 3) * 2, on ? '#a8b0b8' : '#4a4e52');   // ore spilling out
    // hopper (drawn on top at the feed point)
    ctx.fillStyle = '#5a5460'; ctx.beginPath();
    ctx.moveTo(X(hop[0] - 22), Y(hop[1] - 18)); ctx.lineTo(X(hop[0] + 22), Y(hop[1] - 18)); ctx.lineTo(X(hop[0] + 8), Y(hop[1] + 14)); ctx.lineTo(X(hop[0] - 8), Y(hop[1] + 14)); ctx.closePath(); _fillMetalG(ctx);
    ctx.fillStyle = e._oreConveyor ? '#d0e8f0' : '#5a6a70';
    ctx.beginPath(); ctx.ellipse(X(hop[0]), Y(hop[1] - 16), 20 * s, 5 * s, 0, 0, Math.PI * 2); ctx.fill();
    _wfConveyor(X(hop[0]), Y(hop[1] - 20), X(kx0 - 30), Y(ky + kr + 4), S, t, active, '#7a6a90');   // hopper → kiln feed
    // front loader shuttling between pile and hopper
    {
      const u = on ? (Math.sin(t * 0.35) * 0.5 + 0.5) : 0.5, lx = 240 + u * 50, ly = 590;
      RR(lx - 14, ly - 9, 28, 18, 3, 'rgba(0,0,0,0.3)');
      RR(lx - 16, ly - 11, 26, 18, 3, '#e0b020');
      R(lx - 6, ly - 8, 9, 10, '#2a3440');
      R(lx - 24, ly - 12, 8, 20, '#8a8a82');                                    // bucket
      for (const wy of [ly - 12, ly + 6]) for (const wx of [lx - 12, lx + 4]) R(wx, wy, 7, 3, '#1a1a1a');
      if (on && Math.sin(t * 6) > 0) dot(lx + 2, ly - 12, 1.5, '#ffb030');
    }

    // ── Water intake: pump + clarifier (west) ──
    tank(120, 330, 46, '#9ab8c8', '#5a7888', '#243440');                         // clarifier
    dot(120, 330, 38, on && e._waterConnected ? '#3a8ab0' : '#1c3440');
    ctx.save(); ctx.translate(X(120), Y(330)); ctx.rotate(on && e._waterConnected ? t * 0.4 : 0.6);
    ctx.fillStyle = '#c8ccd0'; ctx.fillRect(0, -2.5 * s, 38 * s, 5 * s); ctx.restore();   // rotating scraper bridge
    dot(120, 330, 7, '#4a5a62');
    tank(pump[0] - 2, pump[1] + 50, 14, '#6a8a9a', '#3a5a6a', '#122028');          // intake pump
    ctx.save(); ctx.translate(X(pump[0] - 2), Y(pump[1] + 50)); ctx.rotate(on && e._waterConnected ? t * 7 : 0.3);
    ctx.strokeStyle = '#c0e0ec'; ctx.lineWidth = 2 * s;
    for (let q = 0; q < 3; q++) { ctx.rotate(Math.PI * 2 / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(5 * s, -3 * s, 9 * s, 0); ctx.stroke(); }
    ctx.restore();
    _wfPipe([[X(166), Y(330)], [X(260), Y(330)], [X(260), Y(rackY + 5)]], S, t, on && !!e._waterConnected, 'rgba(90,200,240,0.95)');

    // ── Control room / QC lab (south-centre) ──
    shadow(230, 520, 150, 80);
    RR(230, 520, 150, 80, 4, '#5a5668');
    R(230, 520, 150, 10, '#3e3a4a');
    for (let q = 0; q < 6; q++) R(240 + q * 23, 536, 16, 14, on ? (night ? '#ffe0a0' : (q % 2 ? '#c8d8f0' : '#b8d0e8')) : '#262230');
    RR(242, 558, 126, 26, 2, '#0a0810');
    ctx.save(); ctx.font = `bold ${10 * s}px Courier New`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = on ? accent : '#4a3c6a'; ctx.fillText(`Li₂CO₃ ${Math.round(compoundFill * 100)}%`, X(305), Y(571)); ctx.restore();
    // roof dish + antenna
    dot(365, 528, 7, '#d8d8e0'); ln(365, 528, 371, 522, '#6a6a70', 1);
    if (on) dot(238, 524, 2, Math.sin(t * 2.5) > 0 ? '#ff4030' : '#6a1810');
    // parked cars
    for (let k = 0; k < 3; k++) { RR(240 + k * 30, 616, 22, 12, 3, ['#c83838', '#3a70c8', '#e8e4d8'][k]); R(247 + k * 30, 618, 8, 8, '#2a3440'); }

    // ── Workers walking the walkway ──
    if (on && detail) for (let p = 0; p < 5; p++) {
      const u = (t * (0.012 + p * 0.003) + p * 0.21) % 1, xx = 100 + (p % 2 ? u : 1 - u) * 560;
      worker(xx, 617, p);
    }
    if (on && detail) { worker(700 + Math.sin(t * 0.5) * 8, 344, 1); worker(470 + Math.sin(t * 0.3) * 60, 60, 2); }

    // ── Floodlight masts (night) ──
    for (const [mx, my] of [[30, 30], [770, 30], [30, 700], [770, 700], [400, 420]]) {
      R(mx - 3, my - 3, 6, 6, '#3a3e44');
      if (on && night) { dot(mx, my, 3, '#fff6d8'); glow(mx, my, 110, '255,240,200', 0.14); }
    }

    // ── Ports (drawn last so tags sit on top) ──
    if (aOre) _portBelt(aOre, S, t, { belt: '#b89cff', label: 'ORE IN', on: !!e._oreConveyor, out: false });
    if (aCpd) _portBelt(aCpd, S, t, { belt: '#c0a0ff', label: 'CPD OUT', on: !!e._compoundConveyorOut, out: true });
    if (aWat) _portPipe(aWat, S, t, { fluid: '#40c0e0', label: 'H₂O IN', on: !!e._waterConnected, out: false, flow: active });

    _wfLamp(px + w - 7 * S, py + 7 * S, S, t, accent, on);
    ctx.restore();
  }

// ── Fusion-chain helpers ──
// A top-down storage sphere with a rim that fills (fill 0..1).
function _fcSphere(x, y, r, S, t, fill, accent, on, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(x + 5*S, y + 6*S, r, 0, Math.PI*2); ctx.fill();
  const g = ctx.createRadialGradient(x - r*0.4, y - r*0.4, r*0.1, x, y, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#c4ccd0'); g.addColorStop(1, '#5a6468');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI*2); _fillMetalG(ctx);
  ctx.strokeStyle = 'rgba(60,70,76,0.3)'; ctx.lineWidth = S;
  ctx.beginPath(); ctx.ellipse(x, y, r, r*0.3, 0, 0, Math.PI*2); ctx.stroke();
  ctx.strokeStyle = '#141a1c'; ctx.lineWidth = 3*S;
  ctx.beginPath(); ctx.arc(x, y, r + 2.5*S, 0, Math.PI*2); ctx.stroke();
  if (fill > 0) {
    const warn = on && fill > 0.85 && Math.sin(t*6) > 0;
    ctx.strokeStyle = warn ? '#ff5030' : accent; ctx.globalAlpha = on ? 0.95 : 0.5; ctx.lineWidth = 2.2*S;
    ctx.beginPath(); ctx.arc(x, y, r + 2.5*S, -Math.PI/2, -Math.PI/2 + Math.PI*2*Math.min(1, fill)); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (label) {
    ctx.fillStyle = on ? '#2a3a40' : '#5a6468';
    ctx.font = `bold ${Math.max(5, 6*S)}px Courier New`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y + 0.5*S); ctx.textBaseline = 'alphabetic';
  }
}

// A vertical steel column seen in 3/4 (x centre, top/bottom y, radius).
function _fcColumn(x, y0, y1, r, S, c0, c1, c2) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.roundRect(x - r + 5*S, y0 + 6*S, r*2, y1 - y0, r*0.6); ctx.fill();
  const g = ctx.createLinearGradient(x - r, 0, x + r, 0);
  g.addColorStop(0, c0); g.addColorStop(0.35, c1); g.addColorStop(1, c2);
  ctx.fillStyle = g; ctx.strokeStyle = 'rgba(10,14,16,0.9)'; ctx.lineWidth = 1.2*S;
  ctx.beginPath(); ctx.roundRect(x - r, y0, r*2, y1 - y0, r*0.6); _fillMetalG(ctx); ctx.stroke();
  ctx.fillStyle = c1; ctx.beginPath(); ctx.ellipse(x, y0 + 2*S, r, r*0.45, 0, 0, Math.PI*2); ctx.fill();
}

// A small spinning fan in a round housing.
function _fcFan(x, y, r, S, t, on, speed) {
  ctx.fillStyle = '#10181c'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI*2); _fillMetalG(ctx);
  ctx.strokeStyle = '#6a8088'; ctx.lineWidth = S; ctx.stroke();
  ctx.save(); ctx.translate(x, y); ctx.rotate(on ? t*(speed || 8) : 0.5);
  ctx.fillStyle = '#8aa0a8';
  for (let b = 0; b < 4; b++) { ctx.rotate(Math.PI/2); ctx.beginPath(); ctx.ellipse(r*0.45, 0, r*0.42, Math.max(1.2*S, r*0.14), 0.35, 0, Math.PI*2); ctx.fill(); }
  ctx.restore();
  ctx.fillStyle = '#2a3438'; ctx.beginPath(); ctx.arc(x, y, Math.max(1.5*S, r*0.18), 0, Math.PI*2); ctx.fill();
}

function renderAtmosphereCollector(e, px, py, t) {
  if (_atmOK(e)) return _atmArt(e, px, py, t);   // rendered (end of this file)
  // Air separation unit: twin spinning intake fans pulling in air streaks, a
  // pre-cooler, a frosty cryogenic cold box venting vapour, four molecular-
  // sieve vessels cycling in pairs and a nitrogen bullet tank that fills with
  // the buffer, all feeding the N₂ OUT port. One upright layout whichever
  // way it is turned (_plantFrameUpright); the outlet line runs round the
  // inside of the wall to wherever the stub is (_portRing). No backdrop.
  const f = _plantFrameUpright(e, px, py, T.ATMOSCOLLECTOR);
  const w = f.bw, h = f.bh;
  const on = e.powered;
  const def = EntityDefs[T.ATMOSCOLLECTOR];
  const n2Fill = Math.min(1, (e._nitrogen || 0) / (def.nitrogenCapacity || 3000));
  const S = TILE / 40;
  const accent = '#a0e0ff';
  const st = (typeof AtmosphereCollectorSystem !== 'undefined') ? AtmosphereCollectorSystem.getStubs(e) : null;
  // Outlet row in the local frame (the rot-0 stub, right face) — same
  // offset as AtmosphereCollectorSystem.getStubs.
  const oY =(Math.round(w / TILE) <= 4 ? 1 : Math.floor(Math.round(w / TILE) / 2)) * TILE + TILE/2;
  ctx.save();
  ctx.save(); f.apply();

  const fans = [[w*0.21, h*0.26], [w*0.21, h*0.62]], fR = Math.min(w, h)*0.145;
  const pcX = w*0.38, pcY = h*0.14, pcW = w*0.10, pcH = h*0.62;
  const cbX = w*0.55, cbY = h*0.10, cbW = w*0.20, cbH = h*0.46;
  const sv = [[w*0.40, h*0.86], [w*0.50, h*0.86], [w*0.60, h*0.86], [w*0.70, h*0.86]];
  const tkX = w*0.80, tkY = h*0.12, tkW = w*0.12, tkH = h*0.66;

  // ── Pipework ──
  fans.forEach(([fx, fy]) => _wfPipe([[fx + fR, fy], [pcX, fy]], S, t, on, 'rgba(220,240,255,0.9)'));
  _wfPipe([[pcX + pcW, pcY + pcH*0.5], [cbX, pcY + pcH*0.5]], S, t, on, 'rgba(200,235,255,0.9)');
  _wfPipe([[pcX + pcW*0.5, pcY + pcH], [pcX + pcW*0.5, sv[0][1] - 18*S], [sv[3][0], sv[0][1] - 18*S]], S, t, on, 'rgba(220,240,255,0.9)');
  sv.forEach(([sx, sy]) => _wfPipe([[sx, sy - 18*S], [sx, sy - 10*S]], S, t, on, 'rgba(220,240,255,0.9)'));
  _wfPipe([[cbX + cbW*0.5, cbY + cbH], [cbX + cbW*0.5, h*0.66], [tkX, h*0.66]], S, t, on, accent);
  _wfPipe([[tkX + tkW, oY], ..._portRing(e, f, px, py, st && st.nitrogenStub, 8*S, 'right', oY).reverse()], S, t, !!e._nitrogenPipeOut, accent);

  // ── Concrete pad under the fans ──
  ctx.fillStyle = 'rgba(90,100,106,0.35)'; ctx.beginPath(); ctx.roundRect(w*0.05, h*0.08, w*0.30, h*0.72, 4*S); ctx.fill();
  ctx.strokeStyle = 'rgba(40,48,52,0.5)'; ctx.lineWidth = S; ctx.stroke();

  // ── Intake fans ──
  fans.forEach(([fX, fY], i) => {
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(fX + 5*S, fY + 6*S, fR + 4*S, 0, Math.PI*2); ctx.fill();
    const hg = ctx.createRadialGradient(fX - fR*0.4, fY - fR*0.4, 1, fX, fY, fR + 4*S);
    hg.addColorStop(0, '#b8c4ca'); hg.addColorStop(1, '#4a5860');
    ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(fX, fY, fR + 4*S, 0, Math.PI*2); _fillMetalG(ctx);
    _fcFan(fX, fY, fR, S, t + i*0.37, on, 5);
    ctx.strokeStyle = 'rgba(200,220,230,0.35)'; ctx.lineWidth = 0.8*S;
    for (let q = -2; q <= 2; q++) { ctx.beginPath(); ctx.moveTo(fX - fR, fY + q*fR*0.35); ctx.lineTo(fX + fR, fY + q*fR*0.35); ctx.stroke(); }
    if (on) {
      for (let q = 0; q < 10; q++) {
        const a = q*Math.PI/5 + 0.3 + i, p = (t*0.9 + q/10) % 1;
        const r0 = fR*(2.0 - p), r1 = r0 - 6*S;
        ctx.strokeStyle = `rgba(220,245,255,${0.55*p})`; ctx.lineWidth = S;
        ctx.beginPath(); ctx.moveTo(fX + Math.cos(a)*r0, fY + Math.sin(a)*r0); ctx.lineTo(fX + Math.cos(a)*r1, fY + Math.sin(a)*r1); ctx.stroke();
      }
    }
  });

  // ── Pre-cooler ──
  _wfShadow(pcX, pcY, pcW, pcH, S, 3*S);
  const pg = ctx.createLinearGradient(pcX, 0, pcX + pcW, 0);
  pg.addColorStop(0, '#8a9aa2'); pg.addColorStop(0.5, '#d4dee4'); pg.addColorStop(1, '#5a6a72');
  ctx.fillStyle = pg; ctx.strokeStyle = '#2a363c'; ctx.lineWidth = S;
  ctx.beginPath(); ctx.roundRect(pcX, pcY, pcW, pcH, pcW*0.4); _fillMetalG(ctx); ctx.stroke();
  ctx.strokeStyle = 'rgba(40,56,64,0.35)';
  for (let q = 1; q < 10; q++) { const ly = pcY + pcH*q/10; ctx.beginPath(); ctx.moveTo(pcX + 2*S, ly); ctx.lineTo(pcX + pcW - 2*S, ly); ctx.stroke(); }

  // ── Cryogenic cold box ──
  _wfShadow(cbX, cbY, cbW, cbH, S, 3*S);
  const cg = ctx.createLinearGradient(cbX, 0, cbX + cbW, 0);
  cg.addColorStop(0, '#dce8ee'); cg.addColorStop(0.5, '#ffffff'); cg.addColorStop(1, '#9ab0bc');
  ctx.fillStyle = cg; ctx.strokeStyle = '#4a6070'; ctx.lineWidth = 1.2*S;
  ctx.beginPath(); ctx.roundRect(cbX, cbY, cbW, cbH, 3*S); _fillMetalG(ctx); ctx.stroke();
  ctx.strokeStyle = 'rgba(80,110,130,0.25)'; ctx.lineWidth = S;
  for (let q = 1; q < 7; q++) { const ly = cbY + cbH*q/7; ctx.beginPath(); ctx.moveTo(cbX + 2*S, ly); ctx.lineTo(cbX + cbW - 2*S, ly); ctx.stroke(); }
  ctx.fillStyle = 'rgba(160,220,255,0.7)';
  for (let q = 0; q < 22; q++) ctx.fillRect(cbX + cbW*((q*0.618) % 1), cbY + cbH*((q*0.382) % 1), 1.3*S, 1.3*S);
  if (on) {
    ctx.fillStyle = `rgba(120,200,255,${0.25 + 0.15*Math.sin(t*2)})`;
    ctx.fillRect(cbX + cbW*0.3, cbY + cbH*0.3, cbW*0.4, cbH*0.4);
  }

  // ── Molecular sieves (swing in pairs) ──
  sv.forEach(([sx, sy], i) => {
    const r = Math.min(w*0.04, 7*S);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.roundRect(sx - r + 3*S, sy - 12*S + 4*S, r*2, 24*S, r); ctx.fill();
    const vg = ctx.createLinearGradient(sx - r, 0, sx + r, 0);
    vg.addColorStop(0, '#6a7a80'); vg.addColorStop(0.4, '#c8d4d8'); vg.addColorStop(1, '#3a464a');
    ctx.fillStyle = vg; ctx.beginPath(); ctx.roundRect(sx - r, sy - 12*S, r*2, 24*S, r); ctx.fill();
    const lit = on && ((Math.floor(t*0.5) + (i >> 1)) % 2 === 0);
    ctx.fillStyle = lit ? '#60ff90' : '#2a3a30'; ctx.beginPath(); ctx.arc(sx, sy - 5*S, 1.8*S, 0, Math.PI*2); ctx.fill();
  });

  // ── Nitrogen bullet tank (vertical) ──
  _wfShadow(tkX, tkY, tkW, tkH, S, tkW/2);
  const tg = ctx.createLinearGradient(tkX, 0, tkX + tkW, 0);
  tg.addColorStop(0, '#e8eef0'); tg.addColorStop(0.4, '#ffffff'); tg.addColorStop(1, '#8a98a0');
  ctx.fillStyle = tg; ctx.strokeStyle = '#4a5860'; ctx.lineWidth = S;
  ctx.beginPath(); ctx.roundRect(tkX, tkY, tkW, tkH, tkW/2); _fillMetalG(ctx); ctx.stroke();
  const by0 = tkY + tkW*0.5, bh = tkH - tkW;
  ctx.fillStyle = '#1a2226'; ctx.fillRect(tkX + tkW*0.62, by0, 3*S, bh);
  if (n2Fill > 0) { ctx.fillStyle = on ? accent : '#4a6a78'; ctx.fillRect(tkX + tkW*0.62, by0 + bh*(1 - n2Fill), 3*S, bh*n2Fill); }
  ctx.restore();

  const [smx, smy] = f.toWorld(cbX + cbW*0.5, cbY - 1*S);
  _wfSmoke(smx, smy, S*0.7, t, '240,250,255', on, 0.55);
  _frameText(f, cbX + cbW/2, cbY + cbH*0.88, '-196°C', `bold ${Math.max(4, 5*S)}px Courier New`, '#4a6070');
  _frameText(f, tkX + tkW*0.35, tkY + tkH*0.5, 'N₂', `bold ${Math.max(5, 6*S)}px Courier New`, on ? '#2a5a78' : '#5a6870');

  if (st) _portPipe(_portAnchor(e, px, py, f.W, f.H, st.nitrogenStub), S, t, { fluid: '#40e0a0', label: 'N₂ OUT', on: !!e._nitrogenPipeOut, out: true, flow: !!e._nitrogenPipeOut });

  const [plx, ply] = f.toWorld(w*0.5, h*0.955);
  _wfPlate('ATMOS COLLECTOR', plx, ply, S, accent, on);
  _wfLamp(px + f.W - 7*S, py + 7*S, S, t, accent, on);
  ctx.restore();
}

function renderHaberBosch(e, px, py, t) {
  if (_hbOK(e)) return _hbArt(e, px, py, t);   // rendered (end of this file)
  // High-pressure ammonia synthesis loop, laid out as a working plant:
  //   • two reciprocating make-up compressors (motor, flywheel, crosshead
  //     and cylinder) on the N₂ and H₂ inlets, with a control building and
  //     a transformer yard between them
  //   • the syngas mixer and a recycle circulator feeding the converter: a
  //     forged column with a studded head, access platforms, a caged ladder
  //     and four catalyst beds that glow while it runs
  //   • a four-fan air cooler and two shell-and-tube exchangers taking the
  //     heat out, a separator drum with a level glass, and a purge flare
  //   • two ammonia spheres in a bunded tank farm that fill in turn
  // One upright layout whichever way it is turned (_plantFrameUpright); the
  // inlet and outlet lines run round the inside of the wall (_portRing) to
  // wherever HaberBoschSystem.getStubs() put them. No backdrop and no
  // slabs: the equipment stands straight on the ground.
  const f = _plantFrameUpright(e, px, py, T.HABERBOSCH);
  const hbSt = (typeof HaberBoschSystem !== 'undefined') ? HaberBoschSystem.getStubs(e) : null;
  const w = f.bw, h = f.bh;
  const on = e.powered;
  const def = EntityDefs[T.HABERBOSCH];
  const active = on && e._hasNitrogen && e._hasHydrogen;
  const nh3Fill = Math.min(1, (e._ammonia || 0) / (def.ammoniaCapacity || 3000));
  const S = TILE / 40;
  const k = Math.min(w / (6*TILE), h / (5*TILE));   // detail scale, 1 at the old 6×5
  // Detail unit: the complex is far bigger than the 6×5 it was first drawn
  // at, so bolts, rails and pipes are sized off this, not off S, or they
  // shrink to hairlines against vessels that scaled with the footprint.
  const U = S * Math.max(1, Math.min(2.2, k));
  const dark = (typeof DayNight !== 'undefined' && DayNight.darkness) ? DayNight.darkness() : 0;
  const accent = '#40e070';
  // Stub rows along the local left/right faces — same offsets as getStubs.
  const rows = Math.round(h / TILE);
  const [oN, oH, oA] = rows <= 5 ? [1, 3, 2] : [2, rows - 3, Math.floor(rows / 2)];
  const yN = oN*TILE + TILE/2, yH = oH*TILE + TILE/2, yA = oA*TILE + TILE/2;
  const txt = [];
  ctx.save();
  ctx.save(); f.apply();

  const cvX = w*0.47, cvTop = h*0.12, cvBot = h*0.82, cvR = w*0.07, cvH = cvBot - cvTop;
  const sph = [[w*0.865, h*0.24], [w*0.865, h*0.76]], spR = Math.min(w, h)*0.10;
  const hxX = w*0.565, hxY = h*0.60, hxW = w*0.155, hxH = h*0.06, hxGap = h*0.095;
  const chX = w*0.565, chY = h*0.10, chW = w*0.17, chH = h*0.32;
  const mxX = w*0.335, mxY = (yN + yH)/2;
  const rcX = w*0.375, rcY = h*0.885;                 // recycle circulator
  const sepX = w*0.75, sepY = yA, sr = 8*U;
  const flX = w*0.62, flY = h*0.905;                  // purge flare base
  const cpX = w*0.045, cpW = w*0.25, cpH = Math.min(h*0.115, 44*U);
  const hot = 'rgba(255,170,90,0.95)', syn = 'rgba(200,240,210,0.9)';

  // Tank farm: a raised bund, hazard-striped at the corners.
  const bdX = w*0.775, bdY = h*0.085, bdW = w*0.185, bdH = h*0.83;
  ctx.strokeStyle = '#787c6c'; ctx.lineWidth = 3*U; ctx.beginPath(); ctx.roundRect(bdX, bdY, bdW, bdH, 3*U); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = S; ctx.beginPath(); ctx.roundRect(bdX + 2.5*U, bdY + 2.5*U, bdW - 5*U, bdH - 5*U, 2*U); ctx.stroke();
  [[bdX, bdY], [bdX + bdW - 14*U, bdY], [bdX, bdY + bdH - 4*U], [bdX + bdW - 14*U, bdY + bdH - 4*U]]
    .forEach(([x, y]) => _wfHazardStripe(x, y, 14*U, 4*U, U*0.6));

  // ── Loop pipework ──
  const P = U*0.9;
  [yN, yH].forEach((yy, i) => {
    _wfPipe([..._portRing(e, f, px, py, hbSt && (i ? hbSt.hydrogenIn : hbSt.nitrogenIn), i ? 21*S : 8*S, 'left', yy), [cpX, yy]], P, t, !!(i ? e._hasHydrogen : e._hasNitrogen), i ? 'rgba(128,224,255,0.95)' : 'rgba(160,224,255,0.95)');
    _wfPipe([[cpX + cpW, yy], [mxX, yy], [mxX, mxY]], P, t, active, syn);
  });
  _wfPipe([[mxX, mxY], [cvX - cvR, mxY]], P, t, active, syn);
  _wfPipe([[cvX, cvTop + 6*S], [chX + chW*0.5, cvTop + 6*S], [chX + chW*0.5, chY]], P, t, active, hot);
  _wfPipe([[chX + chW, chY + chH*0.5], [sepX, chY + chH*0.5], [sepX, sepY]], P, t, active, accent);
  [0, 1].forEach(i => {
    const y = hxY + i*hxGap + hxH*0.5;
    _wfPipe([[cvX + cvR, y], [hxX, y]], P, t, active, hot);
    _wfPipe([[hxX + hxW, y], [sepX, y], [sepX, sepY]], P, t, active, accent);
  });
  // Unreacted gas back round to the mixer through the circulator; a little
  // of it bled off to the flare so the inerts don't build up.
  _wfPipe([[sepX, sepY], [sepX, h*0.95], [rcX, h*0.95], [rcX, mxY + h*0.05], [mxX, mxY + h*0.05]], P, t, active, syn);
  _wfPipe([[flX, h*0.95], [flX, flY]], P*0.7, t, active, 'rgba(255,200,120,0.9)');
  _wfPipe([[sepX, sepY], [sph[0][0], sepY]], P, t, active, accent);
  _wfPipe([[sph[0][0], sph[0][1] + spR], [sph[1][0], sph[1][1] - spR]], P, t, active, accent);
  _wfPipe([[sph[0][0], sepY], [w - 12*S - 16*U, yA], ..._portRing(e, f, px, py, hbSt && hbSt.ammoniaOut, 8*S, 'right', yA).reverse()], P, t, !!e._ammoniaPipeOut, accent);
  // Flanges where the big lines meet a vessel, and a handwheel on the outlet.
  const flange = (x, y, vert) => {
    ctx.fillStyle = '#8a9086'; ctx.strokeStyle = '#141a14'; ctx.lineWidth = S;
    ctx.beginPath(); vert ? ctx.rect(x - 5.5*P, y - 1.6*P, 11*P, 3.2*P) : ctx.rect(x - 1.6*P, y - 5.5*P, 3.2*P, 11*P); ctx.fill(); ctx.stroke();
  };
  flange(cvX - cvR - 3*P, mxY); flange(cpX + cpW + 4*P, yN); flange(cpX + cpW + 4*P, yH);
  flange(sepX, sepY - sr*2.2 - 3*P, true); flange(sph[0][0] - spR*0.55, sepY); flange(hxX - 3*P, hxY + hxH*0.5); flange(hxX - 3*P, hxY + hxGap + hxH*0.5);
  const vX = w - 12*S - 16*U;
  ctx.fillStyle = '#2a302a'; ctx.fillRect(vX - 4*U, yA - 5*U, 8*U, 10*U);
  ctx.strokeStyle = e._ammoniaPipeOut ? '#e04030' : '#7a3a30'; ctx.lineWidth = 1.6*U;
  ctx.beginPath(); ctx.arc(vX, yA, 5.5*U, 0, Math.PI*2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(vX - 5.5*U, yA); ctx.lineTo(vX + 5.5*U, yA); ctx.moveTo(vX, yA - 5.5*U); ctx.lineTo(vX, yA + 5.5*U); ctx.stroke();

  // ── Make-up compressors ──
  [yN, yH].forEach((yy, i) => {
    const bx = cpX, bw = cpW, bh = cpH, top = yy - bh/2;
    _wfShadow(bx, top, bw, bh, S, 2*U);
    ctx.fillStyle = '#39443c'; ctx.strokeStyle = '#141a16'; ctx.lineWidth = 1.2*S;
    ctx.beginPath(); ctx.roundRect(bx, top, bw, bh, 2*U); _fillMetalG(ctx); ctx.stroke();
    // Motor: a finned barrel with a fan cowl and a terminal box.
    const mx0 = bx + 4*U, mw = bw*0.2, mh = bh*0.56;
    const mgr = ctx.createLinearGradient(0, yy - mh/2, 0, yy + mh/2);
    mgr.addColorStop(0, '#2e5a46'); mgr.addColorStop(0.35, '#5a9a7a'); mgr.addColorStop(1, '#1c3a2c');
    ctx.fillStyle = mgr; ctx.strokeStyle = '#0c1810'; ctx.lineWidth = S;
    ctx.beginPath(); ctx.roundRect(mx0, yy - mh/2, mw, mh, 3*U); _fillMetalG(ctx); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath();
    for (let q = 1; q < 9; q++) { const lx = mx0 + mw*q/9; ctx.moveTo(lx, yy - mh/2 + 2*S); ctx.lineTo(lx, yy + mh/2 - 2*S); }
    ctx.stroke();
    ctx.fillStyle = '#1a2a22'; ctx.fillRect(mx0 - 2.5*U, yy - mh*0.4, 3.5*U, mh*0.8);
    ctx.fillStyle = '#c8ccc0'; ctx.fillRect(mx0 + mw*0.35, yy - mh/2 - 4*U, mw*0.3, 4.5*U);
    // Shaft and flywheel.
    const fr = bh*0.36, fx = bx + bw*0.36;
    ctx.fillStyle = '#9aa29a'; ctx.fillRect(mx0 + mw, yy - 1.6*U, fx - mx0 - mw, 3.2*U);
    ctx.fillStyle = '#141a14'; ctx.beginPath(); ctx.arc(fx, yy, fr, 0, Math.PI*2); _fillMetalG(ctx);
    ctx.strokeStyle = '#b4bcae'; ctx.lineWidth = 2.4*U; ctx.beginPath(); ctx.arc(fx, yy, fr*0.84, 0, Math.PI*2); ctx.stroke();
    ctx.save(); ctx.translate(fx, yy); ctx.rotate(active ? t*7 + i : 0.4);
    ctx.strokeStyle = '#8a9288'; ctx.lineWidth = 1.6*U; ctx.beginPath();
    for (let q = 0; q < 3; q++) { const a = q*Math.PI/3; ctx.moveTo(-Math.cos(a)*fr*0.8, -Math.sin(a)*fr*0.8); ctx.lineTo(Math.cos(a)*fr*0.8, Math.sin(a)*fr*0.8); }
    ctx.stroke();
    ctx.fillStyle = '#d0d4c8'; ctx.beginPath(); ctx.arc(fr*0.5, 0, 2.2*U, 0, Math.PI*2); ctx.fill();   // crank pin
    ctx.restore();
    ctx.fillStyle = '#3a443c'; ctx.beginPath(); ctx.arc(fx, yy, fr*0.2, 0, Math.PI*2); ctx.fill();
    // Crankcase, crosshead guide and the rod that strokes through it.
    const ccX = fx + fr*0.55, ccW = bw*0.13, cylX = bx + bw*0.60, cylW = bw*0.32, ch = bh*0.46;
    ctx.fillStyle = '#56645a'; ctx.strokeStyle = '#141a16'; ctx.lineWidth = S;
    ctx.beginPath(); ctx.roundRect(ccX, yy - bh*0.3, ccW, bh*0.6, 2*U); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#10140f'; ctx.fillRect(ccX + ccW, yy - 3.2*U, cylX - ccX - ccW, 6.4*U);
    const stroke = active ? (Math.sin(t*7 + i)*0.5 + 0.5) : 0.4;
    const rodEnd = ccX + ccW + (cylX - ccX - ccW)*(0.25 + 0.6*stroke);
    ctx.fillStyle = '#e0e4d8'; ctx.fillRect(ccX + ccW*0.5, yy - 1.2*U, rodEnd - ccX - ccW*0.5 + cylW*0.3, 2.4*U);
    ctx.fillStyle = '#e0a020'; ctx.fillRect(rodEnd - 2.5*U, yy - 3*U, 5*U, 6*U);                       // crosshead
    // Cylinder: ribbed barrel, bolted head, valve caps top and bottom.
    const cg = ctx.createLinearGradient(0, yy - ch/2, 0, yy + ch/2);
    cg.addColorStop(0, '#6a746a'); cg.addColorStop(0.3, '#c0c8bc'); cg.addColorStop(1, '#3a443a');
    ctx.fillStyle = cg; ctx.strokeStyle = '#141a14'; ctx.lineWidth = S;
    ctx.beginPath(); ctx.roundRect(cylX, yy - ch/2, cylW, ch, 2*U); _fillMetalG(ctx); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath();
    for (let q = 1; q < 8; q++) { const lx = cylX + cylW*q/8; ctx.moveTo(lx, yy - ch/2 + S); ctx.lineTo(lx, yy + ch/2 - S); }
    ctx.stroke();
    ctx.fillStyle = '#4a544a'; ctx.fillRect(cylX + cylW - 3.5*U, yy - ch/2 - 2*U, 5*U, ch + 4*U);
    ctx.fillStyle = '#d8dcd0';
    for (let q = 0; q < 4; q++) { ctx.beginPath(); ctx.arc(cylX + cylW - U, yy - ch*0.38 + ch*0.76*q/3, 1.1*U, 0, Math.PI*2); ctx.fill(); }
    for (const sgn of [-1, 1]) for (const fq of [0.3, 0.68]) {
      ctx.fillStyle = '#2a322a'; ctx.beginPath(); ctx.arc(cylX + cylW*fq, yy + sgn*(ch/2 + 2*U), 3*U, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#9aa29a'; ctx.beginPath(); ctx.arc(cylX + cylW*fq, yy + sgn*(ch/2 + 2*U), 1.4*U, 0, Math.PI*2); ctx.fill();
    }
    // Pulsation bottle along the top edge, and a running lamp.
    const pbY = top + 2.5*U, pbH = bh*0.13;
    const pg = ctx.createLinearGradient(0, pbY, 0, pbY + pbH);
    pg.addColorStop(0, '#aab4a8'); pg.addColorStop(1, '#4a544a');
    ctx.fillStyle = pg; ctx.strokeStyle = '#141a14';
    ctx.beginPath(); ctx.roundRect(ccX, pbY, bw*0.5, pbH, pbH/2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = active ? '#60ff90' : on ? '#ffb030' : '#26302a';
    ctx.beginPath(); ctx.arc(bx + bw - 5*U, top + bh - 5*U, 2*U, 0, Math.PI*2); ctx.fill();
    txt.push([bx + bw*0.11, top + bh - 5*U, i ? 'H₂' : 'N₂', on ? (i ? '#80e0ff' : '#a0e0ff') : '#5a6a70']);
  });

  // ── Control building ──
  const cbX = cpX, cbY = h*0.245, cbW = w*0.17, cbH = h*0.235;
  if (cbH > 30*S) {
    _wfShadow(cbX, cbY, cbW, cbH, S*1.6, 2*U);
    const rg = ctx.createLinearGradient(cbX, cbY, cbX + cbW, cbY + cbH);
    rg.addColorStop(0, '#6c7a70'); rg.addColorStop(1, '#4a564e');
    ctx.fillStyle = rg; ctx.strokeStyle = '#161e18'; ctx.lineWidth = 1.2*S;
    ctx.beginPath(); ctx.roundRect(cbX, cbY, cbW, cbH, 2*U); _fillMetalG(ctx); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2*U;                                   // parapet
    ctx.beginPath(); ctx.roundRect(cbX + 2.5*U, cbY + 2.5*U, cbW - 5*U, cbH - 5*U, U); ctx.stroke();
    // Skylight over the control desk: the loop trend glows up through it.
    const sx0 = cbX + 8*U, sw = cbW - 16*U, sh = Math.min(cbH*0.24, 22*U), sy0 = cbY + 8*U;
    ctx.fillStyle = '#050a06'; ctx.strokeStyle = '#1e2a20'; ctx.lineWidth = 1.5*U;
    ctx.beginPath(); ctx.roundRect(sx0, sy0, sw, sh, U); _fillMetalG(ctx); ctx.stroke();
    if (on) { ctx.fillStyle = `rgba(64,224,112,${0.06 + 0.10*dark})`; ctx.fillRect(sx0, sy0, sw, sh); }
    ctx.strokeStyle = 'rgba(64,224,112,0.14)'; ctx.lineWidth = S; ctx.beginPath();
    for (let q = 1; q < 6; q++) { ctx.moveTo(sx0 + sw*q/6, sy0 + S); ctx.lineTo(sx0 + sw*q/6, sy0 + sh - S); }
    ctx.stroke();
    ctx.strokeStyle = active ? accent : on ? '#c08a20' : '#2a3a2c'; ctx.lineWidth = 1.4*U; ctx.beginPath();
    for (let q = 0; q <= 24; q++) { const X = sx0 + sw*q/24, Y = sy0 + sh*(0.5 - 0.32*Math.sin(q*0.75 + (active ? t*3 : 0))*(active ? 1 : 0.15)); q ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }
    ctx.stroke();
    // Two rooftop air handlers and a row of annunciator lamps.
    [0.3, 0.7].forEach((fq, i) => {
      const ux = cbX + cbW*fq, uy = cbY + cbH*0.58, us = Math.min(cbW*0.15, cbH*0.17);
      _wfShadow(ux - us, uy - us, us*2, us*2, S, U);
      ctx.fillStyle = '#8a968c'; ctx.strokeStyle = '#1a221c'; ctx.lineWidth = S;
      ctx.beginPath(); ctx.roundRect(ux - us, uy - us, us*2, us*2, U); _fillMetalG(ctx); ctx.stroke();
      _fcFan(ux, uy, us*0.74, S, t + i*0.3, on, 6);
    });
    for (let q = 0; q < 6; q++) {
      ctx.fillStyle = on ? (q === 5 ? (active ? '#60ff90' : '#ffb030') : `rgba(160,220,170,${0.4 + 0.3*((q*37) % 3)/2})`) : '#26302a';
      ctx.fillRect(cbX + 8*U + q*(cbW - 16*U)/6, cbY + cbH - 9*U, (cbW - 16*U)/6 - 2*U, 4*U);
    }
    ctx.fillStyle = '#2a342c'; ctx.fillRect(cbX + cbW, cbY + cbH*0.42, 4*U, cbH*0.16);                 // door canopy
  }

  // ── Transformer yard ──
  const tyX = cpX, tyY = h*0.535, tyW = w*0.17, tyH = h*0.225;
  if (tyH > 30*S) {
    ctx.strokeStyle = 'rgba(216,168,32,0.55)'; ctx.lineWidth = S; ctx.setLineDash([3*U, 2*U]);          // fence
    ctx.beginPath(); ctx.rect(tyX, tyY, tyW, tyH); ctx.stroke(); ctx.setLineDash([]);
    const tx = tyX + tyW*0.5, ty = tyY + tyH*0.44, tw = tyW*0.34, th = tyH*0.4;
    // Radiator banks either side of the tank.
    for (const sgn of [-1, 1]) {
      const rx = tx + sgn*(tw/2 + 2*U) - (sgn < 0 ? tw*0.34 : 0);
      _wfShadow(rx, ty - th*0.42, tw*0.34, th*0.84, S, U);
      ctx.fillStyle = '#5a665e'; ctx.fillRect(rx, ty - th*0.42, tw*0.34, th*0.84);
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = S; ctx.beginPath();
      for (let q = 0; q <= 8; q++) { const ly = ty - th*0.42 + th*0.84*q/8; ctx.moveTo(rx, ly); ctx.lineTo(rx + tw*0.34, ly); }
      ctx.stroke();
    }
    _wfShadow(tx - tw/2, ty - th/2, tw, th, S*1.4, 2*U);
    const tg = ctx.createLinearGradient(tx - tw/2, 0, tx + tw/2, 0);
    tg.addColorStop(0, '#6a786e'); tg.addColorStop(0.4, '#a8b4aa'); tg.addColorStop(1, '#465048');
    ctx.fillStyle = tg; ctx.strokeStyle = '#141a16'; ctx.lineWidth = 1.2*S;
    ctx.beginPath(); ctx.roundRect(tx - tw/2, ty - th/2, tw, th, 2*U); _fillMetalG(ctx); ctx.stroke();
    // Three bushings, and the cables up to the control building.
    for (let q = -1; q <= 1; q++) {
      const bxq = tx + q*tw*0.28, byq = ty - th*0.2;
      ctx.strokeStyle = '#0c100c'; ctx.lineWidth = 1.3*U;
      ctx.beginPath(); ctx.moveTo(bxq, byq); ctx.lineTo(bxq, tyY - 2*U); ctx.stroke();
      ctx.fillStyle = '#7a4a2a'; ctx.beginPath(); ctx.arc(bxq, byq, 3.2*U, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = on ? '#ffe9a0' : '#c8c0a8'; ctx.beginPath(); ctx.arc(bxq, byq, 1.4*U, 0, Math.PI*2); ctx.fill();
    }
    // Switchgear cabinets along the bottom of the yard.
    for (let q = 0; q < 3; q++) {
      const gx = tyX + tyW*(0.14 + q*0.26), gy = tyY + tyH*0.78, gw = tyW*0.2, gh = tyH*0.15;
      _wfShadow(gx, gy, gw, gh, S, U);
      ctx.fillStyle = '#7c8880'; ctx.strokeStyle = '#1a221c'; ctx.lineWidth = S;
      ctx.beginPath(); ctx.roundRect(gx, gy, gw, gh, U); _fillMetalG(ctx); ctx.stroke();
      ctx.fillStyle = on ? (q === 1 && !active ? '#ffb030' : '#60ff90') : '#26302a';
      ctx.fillRect(gx + gw*0.38, gy + gh*0.3, gw*0.24, gh*0.4);
    }
    _wfHazardStripe(tyX + tyW*0.36, tyY - 2*U, tyW*0.28, 3.5*U, U*0.6);
  }

  // ── Syngas mixer and recycle circulator ──
  const mr = 9*U;
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(mxX + 4*S, mxY + 5*S, mr, 0, Math.PI*2); ctx.fill();
  const mg = ctx.createRadialGradient(mxX - mr*0.35, mxY - mr*0.35, 1, mxX, mxY, mr);
  mg.addColorStop(0, '#e0ecdc'); mg.addColorStop(1, '#465648');
  ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mxX, mxY, mr, 0, Math.PI*2); _fillMetalG(ctx);
  ctx.strokeStyle = '#141a14'; ctx.lineWidth = 1.2*S; ctx.stroke();
  ctx.fillStyle = '#1a221c';
  for (let q = 0; q < 8; q++) { const a = q*Math.PI/4 + 0.4; ctx.beginPath(); ctx.arc(mxX + Math.cos(a)*mr*0.78, mxY + Math.sin(a)*mr*0.78, 0.9*U, 0, Math.PI*2); ctx.fill(); }
  const rr = 10*U;
  _wfShadow(rcX - rr*1.1, rcY - rr*1.1, rr*2.2, rr*2.2, S, rr);
  ctx.fillStyle = '#4e5c50'; ctx.strokeStyle = '#141a14'; ctx.lineWidth = 1.2*S;
  ctx.beginPath(); ctx.arc(rcX, rcY, rr*1.1, 0, Math.PI*2); ctx.fill(); ctx.stroke();
  _fcFan(rcX, rcY, rr*0.8, S, t*1.4, active, 11);
  ctx.fillStyle = '#2e5a46'; ctx.strokeStyle = '#0c1810';
  ctx.beginPath(); ctx.roundRect(rcX - rr*2.5, rcY - rr*0.55, rr*1.5, rr*1.1, 2*U); ctx.fill(); ctx.stroke();   // its motor

  // ── Air cooler: finned tube bundle under four induced-draught fans ──
  _wfShadow(chX, chY, chW, chH, S*1.6, 2*U);
  ctx.fillStyle = '#56666c'; ctx.strokeStyle = '#141c20'; ctx.lineWidth = 1.2*S;
  ctx.beginPath(); ctx.roundRect(chX, chY, chW, chH, 2*U); _fillMetalG(ctx); ctx.stroke();
  ctx.strokeStyle = 'rgba(190,215,225,0.20)'; ctx.lineWidth = S; ctx.beginPath();
  for (let q = 1; q < 40; q++) { const ly = chY + chH*q/40; ctx.moveTo(chX + 4*U, ly); ctx.lineTo(chX + chW - 4*U, ly); }
  ctx.stroke();
  ctx.fillStyle = '#3a474c';                                                                             // header boxes
  ctx.fillRect(chX - 2*U, chY + 4*U, 5*U, chH - 8*U); ctx.fillRect(chX + chW - 3*U, chY + 4*U, 5*U, chH - 8*U);
  const fanR = Math.min(chW*0.21, chH*0.21);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
    const fxq = chX + chW*(0.27 + c*0.46), fyq = chY + chH*(0.27 + r*0.46);
    ctx.fillStyle = '#788890'; ctx.beginPath(); ctx.arc(fxq, fyq, fanR + 2.5*U, 0, Math.PI*2); _fillMetalG(ctx);
    _fcFan(fxq, fyq, fanR, S, t + (r*2 + c)*0.17, active, 9);
    ctx.strokeStyle = 'rgba(210,225,230,0.28)'; ctx.lineWidth = 0.8*S; ctx.beginPath();                 // guard
    for (let q = -2; q <= 2; q++) { const d = q*fanR*0.36, hw = Math.sqrt(Math.max(0, fanR*fanR - d*d)); ctx.moveTo(fxq - hw, fyq + d); ctx.lineTo(fxq + hw, fyq + d); }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(200,235,255,0.6)';                                                               // frost on the cold end
  for (let q = 0; q < 22; q++) ctx.fillRect(chX + chW*(0.55 + 0.42*((q*0.618) % 1)), chY + chH*((q*0.382) % 1), 1.2*U, 1.2*U);

  // ── Shell-and-tube exchangers ──
  [0, 1].forEach(i => {
    const y = hxY + i*hxGap;
    ctx.fillStyle = '#2a322a';                                                                           // saddles
    ctx.fillRect(hxX + hxW*0.2, y + hxH*0.6, 5*U, hxH*0.6); ctx.fillRect(hxX + hxW*0.74, y + hxH*0.6, 5*U, hxH*0.6);
    _wfShadow(hxX, y, hxW, hxH, S, hxH/2);
    const xg = ctx.createLinearGradient(0, y, 0, y + hxH);
    xg.addColorStop(0, '#9aa49a'); xg.addColorStop(0.35, '#e0e6dc'); xg.addColorStop(1, '#465046');
    ctx.fillStyle = xg; ctx.strokeStyle = '#141a14'; ctx.lineWidth = 1.2*S;
    ctx.beginPath(); ctx.roundRect(hxX, y, hxW, hxH, hxH/2); _fillMetalG(ctx); ctx.stroke();
    ctx.strokeStyle = active ? `rgba(255,150,60,${0.35 + 0.25*Math.sin(t*2 + i)})` : 'rgba(40,50,40,0.35)'; ctx.lineWidth = 1.2*U; ctx.beginPath();
    for (let q = 2; q < 11; q++) { const lx = hxX + hxW*q/12; ctx.moveTo(lx, y + 2.5*U); ctx.lineTo(lx, y + hxH - 2.5*U); }
    ctx.stroke();
    ctx.fillStyle = '#56605a';                                                                           // channel-head and shell flanges
    ctx.fillRect(hxX + hxW*0.12, y - 1.5*U, 3*U, hxH + 3*U); ctx.fillRect(hxX + hxW*0.88, y - 1.5*U, 3*U, hxH + 3*U);
    ctx.fillStyle = '#7a847a'; ctx.strokeStyle = '#141a14'; ctx.lineWidth = S;
    [0.3, 0.7].forEach(fq => { ctx.beginPath(); ctx.arc(hxX + hxW*fq, y + 1.5*U, 3*U, 0, Math.PI*2); ctx.fill(); ctx.stroke(); });   // nozzles
  });

  // ── Purge flare ──
  const tipY = flY - h*0.085;
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(flX + 5*S, flY + 5*S, 8*U, 4*U, 0, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle = '#3a443c'; ctx.beginPath(); ctx.ellipse(flX, flY, 8*U, 4*U, 0, 0, Math.PI*2); ctx.fill();
  ctx.strokeStyle = '#141a14'; ctx.lineWidth = 1.2*U; ctx.beginPath();                                   // guy wires
  ctx.moveTo(flX, tipY + 10*U); ctx.lineTo(flX - 13*U, flY + 2*U); ctx.moveTo(flX, tipY + 10*U); ctx.lineTo(flX + 13*U, flY + 2*U); ctx.stroke();
  const sg = ctx.createLinearGradient(flX - 3*U, 0, flX + 3*U, 0);
  sg.addColorStop(0, '#5a645a'); sg.addColorStop(0.4, '#c0c8bc'); sg.addColorStop(1, '#343c34');
  ctx.fillStyle = sg; ctx.fillRect(flX - 2.6*U, tipY, 5.2*U, flY - tipY);
  ctx.fillStyle = '#20261f'; ctx.fillRect(flX - 4*U, tipY - 3*U, 8*U, 5*U);
  if (on) {
    // A pilot always; the full flame only while the loop is purging.
    const big = active ? 1 : 0.28, fl = 0.8 + 0.2*Math.sin(t*17) + 0.12*Math.sin(t*31 + 1);
    const fh = 26*U*big*fl, lean = Math.sin(t*2.3)*4*U*big;
    const glowR = 34*U*big*(1 + dark);
    const gg = ctx.createRadialGradient(flX, tipY - fh*0.4, 0, flX, tipY - fh*0.4, glowR);
    gg.addColorStop(0, `rgba(255,170,60,${(0.16 + 0.22*dark)*big})`); gg.addColorStop(1, 'rgba(255,120,30,0)');
    ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(flX, tipY - fh*0.4, glowR, 0, Math.PI*2); ctx.fill();
    for (const [sc, col] of [[1, 'rgba(255,120,30,0.85)'], [0.66, 'rgba(255,200,70,0.9)'], [0.34, 'rgba(255,250,210,0.95)']]) {
      ctx.fillStyle = col; ctx.beginPath();
      ctx.moveTo(flX - 4.5*U*sc, tipY - 2*U);
      ctx.quadraticCurveTo(flX - 7*U*sc + lean*0.4, tipY - fh*0.55*sc, flX + lean*sc, tipY - 2*U - fh*sc);
      ctx.quadraticCurveTo(flX + 7*U*sc + lean*0.4, tipY - fh*0.55*sc, flX + 4.5*U*sc, tipY - 2*U);
      ctx.closePath(); ctx.fill();
    }
  }

  // ── Ammonia separator: knock-out drum with a level glass ──
  _fcColumn(sepX, sepY - sr*2.2, sepY + sr*1.4, sr, S, '#4a5a4c', '#c8d4c0', '#1e261e');
  const lgX = sepX + sr*0.35, lgY = sepY - sr*1.2, lgH = sr*2.1, lvl = active ? 0.55 + 0.12*Math.sin(t*1.3) : 0.2;
  ctx.fillStyle = '#0a100a'; ctx.fillRect(lgX, lgY, 2.6*U, lgH);
  ctx.fillStyle = on ? accent : '#2a5a3a'; ctx.fillRect(lgX, lgY + lgH*(1 - lvl), 2.6*U, lgH*lvl);
  ctx.strokeStyle = '#c8d0c4'; ctx.lineWidth = 0.8*S; ctx.strokeRect(lgX, lgY, 2.6*U, lgH);
  ctx.fillStyle = '#3a4a3c'; ctx.fillRect(sepX - sr - 1.5*U, sepY + sr*1.0, sr*2 + 3*U, 2.5*U);

  // ── Converter ──
  _fcColumn(cvX, cvTop, cvBot, cvR, S, '#46564a', '#b8c4b0', '#1c241c');
  // Lagging bands down the shell.
  ctx.strokeStyle = 'rgba(20,28,22,0.22)'; ctx.lineWidth = S; ctx.beginPath();
  for (let q = 1; q < 22; q++) { const ly = cvTop + cvH*q/22; ctx.moveTo(cvX - cvR + 2*S, ly); ctx.lineTo(cvX + cvR - 2*S, ly); }
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(cvX - cvR*0.52, cvTop + cvR*0.5, cvR*0.16, cvH - cvR);   // specular run
  // Caged ladder up the left flank.
  const ldX = cvX - cvR - 6*U;
  ctx.strokeStyle = '#c8b040'; ctx.lineWidth = 1.1*U; ctx.beginPath();
  ctx.moveTo(ldX - 2.5*U, cvTop + cvH*0.1); ctx.lineTo(ldX - 2.5*U, cvBot); ctx.moveTo(ldX + 2.5*U, cvTop + cvH*0.1); ctx.lineTo(ldX + 2.5*U, cvBot); ctx.stroke();
  ctx.lineWidth = 0.8*U; ctx.beginPath();
  for (let ly = cvTop + cvH*0.1 + 3*U; ly < cvBot; ly += 5*U) { ctx.moveTo(ldX - 2.5*U, ly); ctx.lineTo(ldX + 2.5*U, ly); }
  ctx.stroke();
  // Catalyst beds: a framed sight port each, hottest at the top, with the
  // reaction front crawling down through the glow.
  for (let b = 0; b < 4; b++) {
    const by = cvTop + cvH*(0.17 + b*0.19), bh = cvH*0.1, bx = cvX - cvR*0.6, bw = cvR*1.2;
    ctx.fillStyle = '#2c362e'; ctx.beginPath(); ctx.roundRect(bx - 2.5*U, by - 2.5*U, bw + 5*U, bh + 5*U, 2*U); _fillMetalG(ctx);
    ctx.fillStyle = '#0c100a'; _fillRectMetalG(ctx, bx, by, bw, bh);
    if (active) {
      const heat = 0.6 + 0.3*Math.sin(t*2.2 - b);
      const g = ctx.createLinearGradient(0, by, 0, by + bh);
      g.addColorStop(0, `rgba(255,${215 - b*35},70,${heat})`); g.addColorStop(1, `rgba(190,36,18,${heat})`);
      ctx.fillStyle = g; ctx.fillRect(bx, by, bw, bh);
      const fy = by + bh*((t*0.45 + b*0.27) % 1);
      ctx.fillStyle = 'rgba(255,245,200,0.5)'; ctx.fillRect(bx, fy, bw, 1.6*U);
      const hr = bw*(0.9 + 0.5*dark);
      const hg = ctx.createRadialGradient(cvX, by + bh/2, bw*0.3, cvX, by + bh/2, hr);
      hg.addColorStop(0, `rgba(255,140,50,${(0.10 + 0.22*dark)*heat})`); hg.addColorStop(1, 'rgba(255,100,30,0)');
      ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(cvX, by + bh/2, hr, 0, Math.PI*2); ctx.fill();
    } else if (on) {
      ctx.fillStyle = 'rgba(120,40,20,0.35)'; ctx.fillRect(bx, by, bw, bh);                             // banked, still warm
    }
    ctx.fillStyle = '#c8ccc0';                                                                           // port bolts
    for (const [cxq, cyq] of [[bx - U, by - U], [bx + bw + U, by - U], [bx - U, by + bh + U], [bx + bw + U, by + bh + U]]) { ctx.beginPath(); ctx.arc(cxq, cyq, 0.9*U, 0, Math.PI*2); ctx.fill(); }
    // Thermowell and its transmitter on the right flank.
    const twY = by + bh*0.5;
    ctx.fillStyle = '#8a948a'; ctx.fillRect(cvX + cvR - U, twY - U, 6*U, 2*U);
    ctx.fillStyle = '#26302a'; ctx.fillRect(cvX + cvR + 5*U, twY - 3*U, 6*U, 6*U);
    ctx.fillStyle = active ? '#ff9040' : on ? '#60ff90' : '#3a4a3c'; ctx.fillRect(cvX + cvR + 6.5*U, twY - 1.5*U, 3*U, 3*U);
  }
  // Access platforms wrapping the front of the shell, between the beds.
  [0.305, 0.495, 0.685].forEach(fq => {
    const pyq = cvTop + cvH*fq, pr = cvR + 9*U;
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 6*U;
    ctx.beginPath(); ctx.ellipse(cvX + 3*S, pyq + 4*S, pr, pr*0.2, 0, 0.05, Math.PI - 0.05); ctx.stroke();
    ctx.strokeStyle = '#2a322a'; ctx.lineWidth = 5.5*U;
    ctx.beginPath(); ctx.ellipse(cvX, pyq, pr, pr*0.2, 0, 0.05, Math.PI - 0.05); ctx.stroke();
    ctx.strokeStyle = 'rgba(160,172,160,0.35)'; ctx.lineWidth = 4*U; ctx.setLineDash([1.2*U, 2.2*U]);   // grating
    ctx.beginPath(); ctx.ellipse(cvX, pyq, pr, pr*0.2, 0, 0.05, Math.PI - 0.05); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = '#d8b838'; ctx.lineWidth = 1.2*U;                                                  // handrail
    ctx.beginPath(); ctx.ellipse(cvX, pyq - 4*U, pr + 2.5*U, (pr + 2.5*U)*0.2, 0, 0.05, Math.PI - 0.05); ctx.stroke();
  });
  // Head: closure flange and its ring of studs; base: skirt and anchor ring.
  ctx.fillStyle = '#34443a'; ctx.fillRect(cvX - cvR - 3*U, cvTop + cvH*0.085, cvR*2 + 6*U, 4.5*U);
  ctx.fillStyle = '#d4d8cc';
  for (let q = 0; q < 14; q++) { const a = q*Math.PI*2/14; ctx.beginPath(); ctx.arc(cvX + Math.cos(a)*cvR*0.8, cvTop + 2*S + Math.sin(a)*cvR*0.36, 1.3*U, 0, Math.PI*2); ctx.fill(); }
  ctx.fillStyle = '#5a6a5c'; ctx.beginPath(); ctx.ellipse(cvX, cvTop + 2*S, cvR*0.3, cvR*0.14, 0, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle = '#2c3a30'; ctx.fillRect(cvX - cvR - 4*U, cvBot - cvH*0.075, cvR*2 + 8*U, 5*U);
  // Pressure gauge at the head.
  const gx = cvX + cvR + 11*U, gy = cvTop + cvH*0.06, gr = 6.5*U;
  ctx.fillStyle = '#8a948a'; ctx.fillRect(cvX + cvR - U, gy - U, 10*U, 2*U);
  ctx.fillStyle = '#f0f0e4'; ctx.beginPath(); ctx.arc(gx, gy, gr, 0, Math.PI*2); _fillMetalG(ctx);
  ctx.strokeStyle = '#1a1a14'; ctx.lineWidth = 1.2*U; ctx.stroke();
  ctx.strokeStyle = '#c02010'; ctx.lineWidth = 1.6*U;
  ctx.beginPath(); ctx.arc(gx, gy, gr*0.72, -0.5, 0.5); ctx.stroke();                                    // red arc
  const na = active ? -0.9 + 0.12*Math.sin(t*3) : on ? -2.2 : -2.9;
  ctx.strokeStyle = '#141410'; ctx.lineWidth = 1.1*U;
  ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + Math.cos(na)*gr*0.78, gy + Math.sin(na)*gr*0.78); ctx.stroke();
  txt.push([cvX, cvBot + 9*U, '200 BAR · 450°C', on ? '#e0a020' : '#8a7a40']);

  // ── Ammonia spheres ──
  sph.forEach(([x, y], i) => {
    // Legs first, so the sphere sits over them.
    for (let q = 0; q < 8; q++) {
      const a = q*Math.PI/4 + Math.PI/8;
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x + Math.cos(a)*spR*1.02 - 2.5*U + 3*S, y + Math.sin(a)*spR*1.02 - 2.5*U + 4*S, 5*U, 5*U);
      ctx.fillStyle = '#4a544e'; ctx.fillRect(x + Math.cos(a)*spR*1.02 - 2.5*U, y + Math.sin(a)*spR*1.02 - 2.5*U, 5*U, 5*U);
    }
    _fcSphere(x, y, spR, S, t, i ? nh3Fill*2 - 1 : nh3Fill*2, accent, on, null);
    // Plate seams, a spiral stair round the shoulder, the top landing and
    // its relief valves.
    ctx.strokeStyle = 'rgba(60,70,76,0.22)'; ctx.lineWidth = S;
    for (const rx of [0.45, 0.82]) { ctx.beginPath(); ctx.ellipse(x, y, spR*rx, spR, 0, 0, Math.PI*2); ctx.stroke(); }
    ctx.beginPath(); ctx.ellipse(x, y, spR, spR*0.68, 0, 0, Math.PI*2); ctx.stroke();
    ctx.strokeStyle = '#3a443e'; ctx.lineWidth = 2.6*U;
    ctx.beginPath(); ctx.arc(x, y, spR*0.86, Math.PI*0.62, Math.PI*1.42); ctx.stroke();
    ctx.strokeStyle = '#d8b838'; ctx.lineWidth = 2*U; ctx.setLineDash([0.9*U, 2*U]);
    ctx.beginPath(); ctx.arc(x, y, spR*0.86, Math.PI*0.62, Math.PI*1.42); ctx.stroke(); ctx.setLineDash([]);
    const lx = x - spR*0.24, ly = y - spR*0.52, lr = spR*0.2;
    ctx.fillStyle = '#3a443e'; ctx.beginPath(); ctx.arc(lx, ly, lr, 0, Math.PI*2); _fillMetalG(ctx);
    ctx.strokeStyle = '#d8b838'; ctx.lineWidth = U; ctx.stroke();
    ctx.fillStyle = '#c02818'; ctx.beginPath(); ctx.arc(lx - lr*0.35, ly, 1.8*U, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#c8ccc0'; ctx.beginPath(); ctx.arc(lx + lr*0.35, ly, 1.8*U, 0, Math.PI*2); ctx.fill();
  });

  // ── Yard lighting after dark ──
  if (on && dark > 0.25) {
    for (const [lx, ly, lr] of [[cpX + cpW*0.6, yN, 70*U], [cpX + cpW*0.6, yH, 70*U], [chX + chW*0.5, chY + chH + 24*U, 60*U], [hxX + hxW*0.5, hxY + hxGap, 60*U], [bdX + bdW*0.5, h*0.5, 80*U]]) {
      const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr);
      g.addColorStop(0, `rgba(255,236,190,${0.16*dark})`); g.addColorStop(1, 'rgba(255,236,190,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lx, ly, lr, 0, Math.PI*2); ctx.fill();
    }
  }
  ctx.restore();

  txt.forEach(([x, y, s, c]) => _frameText(f, x, y, s, `bold ${Math.max(4, 5*U)}px Courier New`, c));
  sph.forEach(([x, y]) => _frameText(f, x, y + spR*0.25, 'NH₃', `bold ${Math.max(5, 7*U)}px Courier New`, on ? '#2a3a40' : '#5a6468'));
  const [cmx, cmy] = f.toWorld(chX + chW*0.5, chY + chH*0.3);
  _wfSmoke(cmx, cmy, S*0.5*Math.min(2, k), t, '235,248,255', active, 0.3);

  if (typeof HaberBoschSystem !== 'undefined') {
    const { nitrogenIn, hydrogenIn, ammoniaOut } = hbSt;
    _portPipe(_portAnchor(e, px, py, f.W, f.H, nitrogenIn), S, t, { fluid: '#a0e0ff', label: 'N₂ IN', on: !!e._hasNitrogen, out: false, flow: active });
    _portPipe(_portAnchor(e, px, py, f.W, f.H, hydrogenIn), S, t, { fluid: '#80e0ff', label: 'H₂ IN', on: !!e._hasHydrogen, out: false, flow: active });
    _portPipe(_portAnchor(e, px, py, f.W, f.H, ammoniaOut), S, t, { fluid: '#40e070', label: 'NH₃ OUT', on: !!e._ammoniaPipeOut, out: true, flow: !!e._ammoniaPipeOut });
  }

  const [plx, ply] = f.toWorld(w*0.46, h*0.04);
  _wfPlate('HABER-BOSCH', plx, ply, S, accent, on);
  _wfLamp(px + f.W - 7*S, py + 7*S, S, t, accent, on);
  ctx.restore();
}

function renderIsotopicWashTower(e, px, py, t) {
  if (_iwtOK(e)) return _iwtArt(e, px, py, t);   // rendered (end of this file)
  // Exchange-process heavy water plant, laid out as a working site:
  //   • twin intake filters on the water line; a control building whose
  //     screen plots enrichment stage by stage; a small transformer yard;
  //     and the catalyst skid — motor, pump and a green-banded surge drum —
  //     on the ammonia line
  //   • the pair of exchange towers: a frosted cold tower with a caged
  //     ladder and a heat-traced hot tower venting steam, each with ring
  //     platforms, a studded head and a long sight glass where water falls
  //     tray to tray, joined by a crossover at the heads and an exchanger
  //     between the shells
  //   • a chiller skid for the catalyst loop, a four-stage enrichment
  //     cascade piped in a serpentine that glows brighter at every stage,
  //     the finishing cells that crack the heavy water, and the deuterium
  //     sphere that fills with the buffer
  // The plant keeps one layout whichever way it is turned, so the towers
  // always stand upright; only the three port lines move, running round
  // the inside of the wall from wherever IsotopicWashTowerSystem.getStubs()
  // put the ports to where the plant takes them in. No backdrop.
  // (The whole drawing used to be transposed or quarter-turned with the
  // ports, which laid the exchange towers, their ladders and their shading
  // on their sides.)
  const f = _plantFrameUpright(e, px, py, T.WASHTOWER);
  const w = f.bw, h = f.bh;
  const on = e.powered;
  const def = EntityDefs[T.WASHTOWER];
  const active = on && e._waterConnected && e._hasAmmonia;
  const d2Fill = Math.min(1, (e._deuterium || 0) / (def.deuteriumCapacity || 1000));
  const S = TILE / 40;
  const k = Math.min(w, h) / (5*TILE);
  // Detail unit: the plant is four times the 5×5 it was first drawn at, so
  // rails, bolts and pipes are sized off this, not off S, or they shrink to
  // hairlines against towers that scaled with the footprint.
  const U = S * Math.max(1, Math.min(2.2, k*0.55));
  const dark = (typeof DayNight !== 'undefined' && DayNight.darkness) ? DayNight.darkness() : 0;
  const accent = '#ff6eb4';   // deuterium rose pink (was sky blue, too close to water)
  const WATER = 'rgba(90,190,255,0.95)', CAT = 'rgba(64,224,112,0.92)';
  const rows = Math.round(h / TILE);
  const [oW, oA, oD] = rows <= 5 ? [1, 3, 2] : [2, rows - 3, Math.floor(rows / 2)];
  const yW = oW*TILE + TILE/2, yA = oA*TILE + TILE/2, yD = oD*TILE + TILE/2;
  ctx.save();
  ctx.save(); f.apply();

  const ctX = w*0.345, htX = w*0.505, tTop = h*0.09, tBot = h*0.80, tR = w*0.062, tH = tBot - tTop;
  const flX = [w*0.10, w*0.175], flR = w*0.028;                       // twin intake filters
  const pmX = w*0.125, pmY = yA, pr = w*0.026;                        // catalyst pump
  const cbX = w*0.045, cbY = h*0.27, cbW = w*0.19, cbH = h*0.20;      // control building
  const txX = w*0.055, txY = h*0.535, txW = w*0.17, txH = h*0.15;     // transformer yard
  const skX = w*0.60, skY = h*0.07, skW = w*0.32, skH = h*0.18;       // catalyst chiller
  const enX = [w*0.60, w*0.65, w*0.70, w*0.75], enTop = h*0.44, enBot = h*0.70;
  const sX = w*0.875, sY = yD, sR = w*0.08;
  const fnX = w*0.60, fnY = h*0.795, fnW = w*0.21, fnH = h*0.10;      // finishing cells
  const P = U*0.85;

  const stubs = (typeof IsotopicWashTowerSystem !== 'undefined') ? IsotopicWashTowerSystem.getStubs(e) : null;
  const ringRun = (stub, m, face, at) => _portRing(e, f, px, py, stub, m, face, at);

  // ── Pipework ──
  _wfPipe([...ringRun(stubs && stubs.waterIn, 8*S, 'left', yW), [ctX - tR - 2*U, yW]], P, t, on && !!e._waterConnected, WATER);
  _wfPipe([...ringRun(stubs && stubs.ammoniaIn, 22*S, 'left', yA), [w*0.27, yA], [w*0.27, h*0.90], [htX, h*0.90], [htX, tBot]], P, t, on && !!e._hasAmmonia, CAT);
  _wfPipe([[ctX, h*0.90], [ctX, tBot]], P, t, active, CAT);
  _wfPipe([[skX + skW*0.5, skY + skH], [skX + skW*0.5, h*0.33], [htX + tR, h*0.33]], P, t, active, CAT);
  _wfPipe([[htX + tR, h*0.40], [enX[0], h*0.40], [enX[0], enTop]], P, t, active, accent);
  // the cascade runs in a serpentine: down one stage, up the next
  _wfPipe([[enX[0], enBot], [enX[0], enBot + h*0.03], [enX[1], enBot + h*0.03], [enX[1], enBot]], P, t, active, accent);
  _wfPipe([[enX[1], enTop + h*0.02], [enX[1], enTop - h*0.012], [enX[2], enTop - h*0.012], [enX[2], enTop + h*0.04]], P, t, active, accent);
  _wfPipe([[enX[2], enBot], [enX[2], enBot + h*0.03], [enX[3], enBot + h*0.03], [enX[3], enBot]], P, t, active, accent);
  _wfPipe([[enX[3], enTop + h*0.06], [enX[3], enTop + h*0.02], [w*0.782, enTop + h*0.02], [w*0.782, fnY + fnH*0.5], [fnX + fnW, fnY + fnH*0.5]], P, t, active, accent);
  _wfPipe([[fnX + fnW*0.5, fnY + fnH], [fnX + fnW*0.5, h*0.925], [sX, h*0.925], [sX, sY + sR]], P, t, active, accent);
  _wfPipe([[sX + sR, sY], ...ringRun(stubs && stubs.deuteriumOut, 8*S, 'right', sY).reverse()], P, t, !!e._deuteriumPipeOut, accent);
  // crossover between the towers' heads
  ctx.strokeStyle = '#141a1c'; ctx.lineWidth = 8*U; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ctX, tTop + 4*U); ctx.quadraticCurveTo((ctX + htX)/2, tTop - 16*U, htX, tTop + 4*U); ctx.stroke();
  ctx.strokeStyle = '#6a7478'; ctx.lineWidth = 5*U; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.2*U; ctx.stroke();

  // ── Catalyst chiller skid ──
  _wfShadow(skX, skY, skW, skH, U, 3*U);
  ctx.fillStyle = '#4a5a62'; ctx.strokeStyle = '#141c20'; ctx.lineWidth = 1.2*U;
  ctx.beginPath(); ctx.roundRect(skX, skY, skW, skH, 3*U); _fillMetalG(ctx); ctx.stroke();
  ctx.fillStyle = '#3a474e'; _fillRectMetalG(ctx, skX + 3*U, skY + 3*U, skW - 6*U, skH - 6*U);
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 0.8*U; ctx.beginPath();
  for (let y = skY + 6*U; y < skY + skH - 4*U; y += 4*U) { ctx.moveTo(skX + 4*U, y); ctx.lineTo(skX + skW - 4*U, y); }
  ctx.stroke();
  for (let q = 0; q < 3; q++) _fcFan(skX + skW*(0.19 + q*0.31), skY + skH*0.5, Math.min(skW*0.125, skH*0.36), U, t + q*0.4, active, 9);
  ctx.fillStyle = active ? '#40e070' : on ? '#2a5a3a' : '#2a2a2a';
  ctx.beginPath(); ctx.arc(skX + skW - 5*U, skY + skH - 5*U, 1.6*U, 0, Math.PI*2); ctx.fill();

  // ── Twin intake filters ──
  flX.forEach((x, i) => {
    _fcColumn(x, yW - flR*1.6, yW + flR*1.6, flR, U, '#6a8a9a', '#d8ecf4', '#34505e');
    ctx.fillStyle = '#3a8ab8'; ctx.fillRect(x - flR, yW - 2*U, flR*2, 4*U);
    ctx.fillStyle = on && e._waterConnected ? (i === Math.floor(t*0.4) % 2 ? '#80ffc0' : '#3a8a70') : '#2a3a3a';
    ctx.beginPath(); ctx.arc(x, yW + flR*1.15, 1.5*U, 0, Math.PI*2); ctx.fill();
  });

  // ── Control building: the screen plots enrichment stage by stage ──
  _wfShadow(cbX, cbY, cbW, cbH, U, 3*U);
  ctx.fillStyle = '#4e585e'; ctx.strokeStyle = '#161c20'; ctx.lineWidth = 1.2*U;
  ctx.beginPath(); ctx.roundRect(cbX, cbY, cbW, cbH, 3*U); _fillMetalG(ctx); ctx.stroke();
  ctx.fillStyle = '#39424a'; _fillRectMetalG(ctx, cbX + 3*U, cbY + 3*U, cbW - 6*U, cbH - 6*U);
  const scX = cbX + cbW*0.10, scY = cbY + cbH*0.12, scW = cbW*0.80, scH = cbH*0.42;
  ctx.fillStyle = '#060c10'; ctx.strokeStyle = '#7a868c'; ctx.lineWidth = 1*U;
  ctx.beginPath(); ctx.roundRect(scX, scY, scW, scH, 2*U); _fillMetalG(ctx); ctx.stroke();
  for (let q = 0; q < 4; q++) {
    const lvl = on ? (active ? (0.22 + q*0.24) * (0.9 + 0.1*Math.sin(t*2.4 + q)) : 0.08) : 0;
    ctx.fillStyle = `rgba(255,110,180,${on ? 0.55 + q*0.14 : 0.2})`;
    ctx.fillRect(scX + scW*(0.10 + q*0.215), scY + scH*(0.9 - lvl*0.8), scW*0.15, scH*lvl*0.8);
  }
  for (let q = 0; q < 2; q++) _fcFan(cbX + cbW*(0.30 + q*0.40), cbY + cbH*0.74, cbH*0.13, U, t + q, on, 7);
  for (let q = 0; q < 5; q++) { ctx.fillStyle = on ? (q === 4 && active ? '#80ffc0' : '#5a8a70') : '#2a3230'; ctx.fillRect(cbX + cbW*0.12 + q*5*U, cbY + cbH - 6*U, 3.4*U, 2*U); }

  // ── Transformer yard ──
  ctx.strokeStyle = 'rgba(232,180,60,0.45)'; ctx.lineWidth = 1*U; ctx.setLineDash([5*U, 4*U]);
  ctx.beginPath(); ctx.roundRect(txX, txY, txW, txH, 2*U); ctx.stroke(); ctx.setLineDash([]);
  _wfHazardStripe(txX + txW*0.3, txY - 1.5*U, txW*0.4, 3*U, U*0.6);
  for (let q = 0; q < 2; q++) {
    const tx = txX + txW*(0.10 + q*0.46), tw = txW*0.34, ty = txY + txH*0.22, th = txH*0.58;
    _wfShadow(tx, ty, tw, th, U, 2*U);
    ctx.fillStyle = '#5a6a5a'; ctx.strokeStyle = '#1a221a'; ctx.lineWidth = 1*U;
    ctx.beginPath(); ctx.roundRect(tx, ty, tw, th, 2*U); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 0.8*U; ctx.beginPath();
    for (let r = 1; r < 5; r++) { ctx.moveTo(tx + tw*r/5, ty + 2*U); ctx.lineTo(tx + tw*r/5, ty + th - 2*U); }
    ctx.stroke();
    for (const bx of [0.3, 0.7]) { ctx.fillStyle = '#c8b890'; ctx.beginPath(); ctx.arc(tx + tw*bx, ty + 2.5*U, 1.6*U, 0, Math.PI*2); ctx.fill(); }
    ctx.fillStyle = active ? '#ffd040' : on ? '#50c060' : '#3a3228';
    ctx.beginPath(); ctx.arc(tx + tw - 3*U, ty + th - 3*U, 1.2*U, 0, Math.PI*2); ctx.fill();
  }

  // ── Exchange towers ──
  const tower = (x, hot) => {
    const [c0, c1, c2] = hot ? ['#a08a78', '#f0dcc8', '#5a4838'] : ['#8aa8b8', '#e8f6ff', '#4a6878'];
    ctx.fillStyle = '#3a4246'; ctx.fillRect(x - tR*0.8, tBot - 2*U, tR*1.6, 7*U);                    // skirt
    _fcColumn(x, tTop, tBot, tR, U, c0, c1, c2);
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    for (let q = 1; q < 9; q++) ctx.fillRect(x - tR, tTop + tH*q/9, tR*2, 1*U);                       // insulation bands
    if (hot && active) {                                                                              // heat tracing
      ctx.fillStyle = `rgba(255,140,60,${(0.12 + 0.05*Math.sin(t*1.7) + 0.14*dark).toFixed(3)})`;
      ctx.fillRect(x + tR*0.42, tTop + 10*U, tR*0.32, tH - 20*U);
    }
    // sight glass: water falling tray to tray
    const gw = 7*U, wy0 = tTop + 16*U, wy1 = tBot - 14*U;
    ctx.fillStyle = '#0a141a'; ctx.strokeStyle = '#7a868c'; ctx.lineWidth = 1*U;
    ctx.beginPath(); ctx.roundRect(x - gw/2, wy0, gw, wy1 - wy0, 2*U); ctx.fill(); ctx.stroke();
    if (active) { ctx.fillStyle = hot ? 'rgba(255,150,80,0.16)' : 'rgba(120,200,255,0.16)'; ctx.fillRect(x - gw/2 + U, wy0 + U, gw - 2*U, wy1 - wy0 - 2*U); }
    ctx.strokeStyle = 'rgba(160,200,220,0.4)'; ctx.lineWidth = 0.8*U; ctx.beginPath();
    for (let y = wy0 + 8*U; y < wy1 - 2*U; y += 9*U) { ctx.moveTo(x - gw/2 + U, y); ctx.lineTo(x + gw/2 - U, y); }
    ctx.stroke();
    if (active) for (let q = 0; q < 14; q++) {
      const p = (t*0.6 + q/14 + (hot ? 0.4 : 0)) % 1;
      ctx.fillStyle = hot ? `rgba(255,190,120,${(0.9*(1 - p*0.5)).toFixed(2)})` : `rgba(160,225,255,${(0.9*(1 - p*0.5)).toFixed(2)})`;
      ctx.fillRect(x - 2.2*U + ((q*3) % 4)*1.1*U, wy0 + 2*U + p*(wy1 - wy0 - 6*U), 1.2*U, 2.6*U);
    }
    // ring platforms with yellow rails
    [0.26, 0.52, 0.78].forEach(fq => {
      const y = tTop + tH*fq, x0 = x - tR - 5*U, x1 = x + tR + 5*U;
      ctx.fillStyle = '#3a4246'; ctx.fillRect(x0, y, x1 - x0, 2.5*U);
      ctx.strokeStyle = '#d8b030'; ctx.lineWidth = 1*U; ctx.beginPath();
      ctx.moveTo(x0, y - 4.5*U); ctx.lineTo(x1, y - 4.5*U);
      for (let q = 0; q <= 4; q++) { const rx = x0 + (x1 - x0)*q/4; ctx.moveTo(rx, y - 4.5*U); ctx.lineTo(rx, y); }
      ctx.stroke();
    });
    // studded head
    ctx.fillStyle = '#2a3236';
    for (let q = 0; q < 10; q++) { const a = q*Math.PI*2/10; ctx.beginPath(); ctx.arc(x + Math.cos(a)*tR*0.8, tTop + 2*U + Math.sin(a)*tR*0.36, 1.1*U, 0, Math.PI*2); ctx.fill(); }
    if (!hot) {                                                                                       // frost
      ctx.fillStyle = 'rgba(235,248,255,0.45)'; ctx.beginPath(); ctx.ellipse(x, tTop + 2*U, tR*0.95, tR*0.43, 0, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = 'rgba(210,242,255,0.8)';
      for (let q = 0; q < 18; q++) ctx.fillRect(x - tR + ((q*7) % 10)*tR/5, tTop + tH*((q*0.37) % 1), 1.2*U, 1.2*U);
    }
  };
  tower(ctX, false);
  tower(htX, true);
  // caged ladder up the cold tower
  const ldX = ctX - tR - 3.6*U, ldTop = tTop + tH*0.26, ldBot = tBot + 3*U;
  ctx.strokeStyle = '#d8b030'; ctx.lineWidth = 0.9*U; ctx.beginPath();
  ctx.moveTo(ldX - 1.6*U, ldTop); ctx.lineTo(ldX - 1.6*U, ldBot); ctx.moveTo(ldX + 1.6*U, ldTop); ctx.lineTo(ldX + 1.6*U, ldBot);
  for (let y = ldTop + 3*U; y < ldBot; y += 4*U) { ctx.moveTo(ldX - 1.6*U, y); ctx.lineTo(ldX + 1.6*U, y); }
  ctx.stroke();
  // exchanger between the shells
  const hxY = tTop + tH*0.65, hx0 = ctX + tR - U, hx1 = htX - tR + U;
  const hg = ctx.createLinearGradient(0, hxY - 5*U, 0, hxY + 5*U);
  hg.addColorStop(0, '#5a646c'); hg.addColorStop(0.4, '#c8d0d6'); hg.addColorStop(1, '#3a4248');
  ctx.fillStyle = hg; _fillRectMetalG(ctx, hx0, hxY - 5*U, hx1 - hx0, 10*U);
  ctx.fillStyle = '#2a3236'; ctx.fillRect(hx0, hxY - 6.5*U, 2.4*U, 13*U); ctx.fillRect(hx1 - 2.4*U, hxY - 6.5*U, 2.4*U, 13*U);
  if (active) { ctx.fillStyle = `rgba(255,170,90,${(0.25 + 0.15*Math.sin(t*3)).toFixed(2)})`; ctx.fillRect(hx0 + 3*U, hxY - 1.5*U, hx1 - hx0 - 6*U, 3*U); }

  // ── Catalyst skid: motor, pump, surge drum ──
  const skb = h*0.052;
  _wfShadow(w*0.045, pmY - skb, w*0.21, skb*2, U, 3*U);
  ctx.fillStyle = '#3a4246'; ctx.strokeStyle = '#141a1c'; ctx.lineWidth = 1*U;
  ctx.beginPath(); ctx.roundRect(w*0.045, pmY - skb, w*0.21, skb*2, 3*U); _fillMetalG(ctx); ctx.stroke();
  const mg = ctx.createLinearGradient(0, pmY - pr*0.75, 0, pmY + pr*0.75);
  mg.addColorStop(0, '#3a7a5a'); mg.addColorStop(0.4, '#7ac8a0'); mg.addColorStop(1, '#1e4a34');
  ctx.fillStyle = mg; ctx.beginPath(); ctx.roundRect(w*0.055, pmY - pr*0.75, w*0.042, pr*1.5, 2*U); _fillMetalG(ctx); ctx.stroke();   // motor
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 0.8*U; ctx.beginPath();
  for (let q = 1; q < 5; q++) { ctx.moveTo(w*0.055 + w*0.042*q/5, pmY - pr*0.7); ctx.lineTo(w*0.055 + w*0.042*q/5, pmY + pr*0.7); }
  ctx.stroke();
  ctx.fillStyle = '#4a6a50'; ctx.beginPath(); ctx.arc(pmX, pmY, pr, 0, Math.PI*2); ctx.fill();                                    // pump casing
  ctx.strokeStyle = '#1a2a1c'; ctx.lineWidth = 1.2*U; ctx.stroke();
  ctx.save(); ctx.translate(pmX, pmY); ctx.rotate(active ? t*8 : 0.3);
  ctx.strokeStyle = '#c8e0c8'; ctx.lineWidth = 1.6*U;
  for (let q = 0; q < 3; q++) { ctx.rotate(Math.PI*2/3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(pr*0.4, -pr*0.3, pr*0.75, 0); ctx.stroke(); }
  ctx.restore();
  const drX = w*0.165, drW = w*0.08, drH = h*0.05;
  const dg = ctx.createLinearGradient(0, pmY - drH/2, 0, pmY + drH/2);
  dg.addColorStop(0, '#7a868c'); dg.addColorStop(0.4, '#e0e6ea'); dg.addColorStop(1, '#4a5458');
  ctx.fillStyle = dg; ctx.strokeStyle = '#141a1c'; ctx.lineWidth = 1*U;
  ctx.beginPath(); ctx.roundRect(drX, pmY - drH/2, drW, drH, drH/2); _fillMetalG(ctx); ctx.stroke();                                    // surge drum
  ctx.fillStyle = '#2e9a54'; ctx.fillRect(drX + drW*0.42, pmY - drH/2, drW*0.16, drH);
  ctx.fillStyle = '#0a141a'; ctx.fillRect(drX + drW*0.72, pmY - drH*0.32, 2.4*U, drH*0.64);
  if (e._hasAmmonia) { ctx.fillStyle = '#40e070'; ctx.fillRect(drX + drW*0.72, pmY + drH*0.32 - drH*0.45, 2.4*U, drH*0.45); }

  // ── Enrichment cascade ──
  enX.forEach((x, i) => {
    const top = enTop + i*h*0.02, r = w*(0.02 - i*0.0016);
    _fcColumn(x, top, enBot, r, U, '#4a6878', '#c8e0f0', '#1e3440');
    ctx.fillStyle = '#0a141a'; ctx.beginPath(); ctx.roundRect(x - r*0.5, top + 7*U, r, enBot - top - 12*U, r*0.4); ctx.fill();
    if (active) {
      ctx.fillStyle = `rgba(255,110,180,${(0.28 + i*0.18 + 0.12*Math.sin(t*2 + i)).toFixed(2)})`;
      ctx.beginPath(); ctx.roundRect(x - r*0.5, top + 7*U, r, enBot - top - 12*U, r*0.4); ctx.fill();
      for (let q = 0; q < 3; q++) { const p = (t*0.5 + q/3 + i*0.2) % 1; ctx.fillStyle = `rgba(255,220,240,${(0.8*(1 - p)).toFixed(2)})`; ctx.beginPath(); ctx.arc(x, enBot - 7*U - p*(enBot - top - 16*U), 1.1*U, 0, Math.PI*2); ctx.fill(); }
    }
    ctx.fillStyle = '#3a4246'; ctx.fillRect(x - r - 1.5*U, enBot - 2.5*U, r*2 + 3*U, 2.5*U);
  });
  if (active && dark > 0.05) {
    const cg = ctx.createRadialGradient(w*0.675, h*0.57, 0, w*0.675, h*0.57, w*0.16);
    cg.addColorStop(0, `rgba(255,110,180,${(0.22*dark).toFixed(3)})`); cg.addColorStop(1, 'rgba(255,110,180,0)');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(w*0.675, h*0.57, w*0.16, 0, Math.PI*2); ctx.fill();
  }

  // ── Finishing cells: heavy water cracked to deuterium ──
  _wfShadow(fnX, fnY, fnW, fnH, U, 3*U);
  ctx.fillStyle = '#34404a'; ctx.strokeStyle = '#10161a'; ctx.lineWidth = 1.2*U;
  ctx.beginPath(); ctx.roundRect(fnX, fnY, fnW, fnH, 3*U); _fillMetalG(ctx); ctx.stroke();
  ctx.fillStyle = '#b87a40'; ctx.fillRect(fnX + 4*U, fnY + 3*U, fnW - 8*U, 2*U);                                                  // busbar
  for (let q = 0; q < 6; q++) {
    const cx = fnX + fnW*(0.07 + q*0.15), cw = fnW*0.11, cy = fnY + fnH*0.30, ch = fnH*0.56;
    ctx.fillStyle = active ? `rgba(255,110,180,${(0.45 + 0.2*Math.sin(t*2.6 + q*1.3)).toFixed(2)})` : on ? '#3a2a36' : '#1e2226';
    ctx.beginPath(); ctx.roundRect(cx, cy, cw, ch, 1.5*U); ctx.fill();
    if (active) for (let b = 0; b < 2; b++) { const p = (t*0.9 + q*0.3 + b/2) % 1; ctx.fillStyle = `rgba(255,235,245,${(0.85*(1 - p)).toFixed(2)})`; ctx.beginPath(); ctx.arc(cx + cw*(0.3 + b*0.4), cy + ch*(1 - p), 0.9*U, 0, Math.PI*2); ctx.fill(); }
  }

  // ── Deuterium sphere ──
  ctx.strokeStyle = '#2a3236'; ctx.lineWidth = 2.4*U; ctx.beginPath();
  for (const dx of [-0.6, 0, 0.6]) { ctx.moveTo(sX + sR*dx, sY + sR*0.7); ctx.lineTo(sX + sR*dx*1.15, sY + sR + 7*U); }
  ctx.stroke();
  if (active) {
    const gg = ctx.createRadialGradient(sX, sY, 1, sX, sY, sR*1.8);
    gg.addColorStop(0, `rgba(255,110,180,${(0.35 + 0.15*Math.sin(t*2) + 0.15*dark).toFixed(3)})`); gg.addColorStop(1, 'rgba(255,110,180,0)');
    ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(sX, sY, sR*1.8, 0, Math.PI*2); ctx.fill();
  }
  _fcSphere(sX, sY, sR, U, t, d2Fill, accent, on, null);
  ctx.restore();

  const [smx, smy] = f.toWorld(htX, tTop - 1*S);
  _wfSmoke(smx, smy, U*0.55, t, '250,245,235', active, 0.4);
  const lab = `bold ${Math.max(4, 4.2*U)}px Courier New`;
  _frameText(f, ctX, tBot - 6*U, '−25°C', lab, on ? '#2a5a78' : '#4a5a64');
  _frameText(f, htX, tBot - 6*U, '+60°C', lab, on ? '#8a3a1a' : '#5a4a44');
  _frameText(f, (enX[1] + enX[2])/2, enBot + h*0.062, 'D/H ▲', lab, on ? accent : '#3a5a68');
  _frameText(f, fnX + fnW*0.5, fnY - 5*U, 'D₂O → D₂', lab, on ? accent : '#3a5a68');
  _frameText(f, sX, sY, 'D₂', `bold ${Math.max(5, 7*U)}px Courier New`, on ? '#2a3a40' : '#5a6468');

  if (stubs) {
    const { waterIn, ammoniaIn, deuteriumOut } = stubs;
    _portPipe(_portAnchor(e, px, py, f.W, f.H, waterIn), S, t, { fluid: '#40c0e0', label: 'H₂O IN', on: !!e._waterConnected, out: false, flow: active });
    _portPipe(_portAnchor(e, px, py, f.W, f.H, ammoniaIn), S, t, { fluid: '#40e070', label: 'NH₃ CAT', on: !!e._hasAmmonia, out: false, flow: active });
    _portPipe(_portAnchor(e, px, py, f.W, f.H, deuteriumOut), S, t, { fluid: '#ff6eb4', label: 'D₂ OUT', on: !!e._deuteriumPipeOut, out: true, flow: !!e._deuteriumPipeOut });
  }

  const [plx, ply] = f.toWorld(w*0.42, h*0.965);
  _wfPlate('ISOTOPIC WASH', plx, ply, S, accent, on);
  _wfLamp(px + f.W - 7*S, py + 7*S, S, t, accent, on);
  ctx.restore();
}

function renderFusionFuelPlant(e, px, py, t) {
  if (FusionArt.ok(e, 'ffp', 24, 22)) return _ffpArt(e, px, py, t);   // rendered (end of render_advanced_fusion.js)
  // A pellet factory on a poured concrete pad. Deuterium comes in to a
  // cylinder bank on its manifold; the partner fuel — tritium on D-T,
  // helium-3 on D-He3 — sits in a shielded vault. Both feed a glass-roofed
  // cleanroom: a frosted cryogenic extruder freezes the fuel into a ribbon
  // and cuts it into pellets, which ride a belt past two laser target
  // chambers (each ringed by laser heads on a bolted flange, beams
  // converging on the flash) tended by robot arms, and out to a cryogenic
  // pellet store whose tubes light as it fills. Along the bottom: the
  // control room, a row of cryo coolers, the helium compressor skid and an
  // LN2 tank; a clean-air handler hums in the corner. The body keeps one
  // layout; ports come from FusionFuelPlantSystem.getStubs() and are fed in
  // from whichever faces the rotation put them on (_portFeed).
  const def = EntityDefs[T.FUSIONFUELPLANT];
  const w   = (e.width || def.width) * TILE;
  const h   = (e.height || def.height) * TILE;
  const cx  = px + w / 2;
  const on  = e.powered;
  const plasmaFill = Math.min(1, (e._plasma || 0) / (def.plasmaCapacity || 400));
  const active = !!e._generating;
  const S = TILE / 40;
  const k = Math.min(w / (7*TILE), h / (6*TILE));   // detail scale, 1 at the old 7×6
  const detail = Camera.zoom > 0.5;
  const accent = '#70f0ff';

  // ── Production cycle ──
  // Everything that moves keys off one beat, so the hall reads as a line
  // making pellets rather than a pile of independent loops. Each cycle the
  // belt indexes one pitch and stops (0 → BELT_STOP); on the stop the
  // extruder's cutter chops a pellet and a finished one drops into the
  // store; then, while the belt dwells, each chamber charges its lasers and
  // fires in turn — beams, flash, shockwave, the roof lighting up.
  const CYC = 1.6, BELT_STOP = 0.55;
  const cycT  = active ? t / CYC : 0;
  const cyc   = ((cycT % 1) + 1) % 1;
  const since = (a) => (((cyc - a) % 1) + 1) % 1;        // fraction of a cycle since phase a
  const SHOTS = [{ charge: 0.55, fire: 0.68 }, { charge: 0.67, fire: 0.81 }];
  const shotState = SHOTS.map(({ charge, fire }) => {
    const sc = since(charge), sf = since(fire), span = fire - charge;
    return {
      charge: active && sc < span ? sc / span : 0,        // 0→1 while the lasers charge
      firing: active && sf < 0.06,                        // beams on
      shock:  active && sf < 0.24 ? sf / 0.24 : -1,       // shockwave 0→1, -1 when none
      flash:  active && sf < 0.14 ? 1 - sf / 0.14 : 0,    // light on the roof and around the chamber
      reach:  active ? Math.max(0, Math.min(1, sc < span ? sc / span : sf < 0.2 ? 1 - sf / 0.2 : 0)) : 0,
    };
  });
  const ease = (u) => u < 0.5 ? 2*u*u : 1 - Math.pow(-2*u + 2, 2) / 2;
  const beltAdv = active ? (cyc < BELT_STOP ? ease(cyc / BELT_STOP) : 1) : 0;   // 0→1 pitch this cycle
  const sinceStop = since(BELT_STOP);
  ctx.save();

  // ── Layout (fractions of the footprint) ──
  const ahX = px + w*0.05, ahY = py + h*0.08, ahW = w*0.17, ahH = h*0.15;          // clean-air handler
  const brX = px + w*0.29, brY = py + h*0.07, brW = w*0.42, brH = h*0.13;          // deuterium cylinder bank
  const vtX = px + w*0.05, vtY = py + h*0.29, vtW = w*0.16, vtH = h*0.34;          // partner-fuel vault
  const siX = vtX + vtW*0.5, siY = vtY + vtH*0.5, siR = Math.min(vtW, vtH)*0.30;   // store sphere inside it
  const hlX = px + w*0.25, hlY = py + h*0.25, hlW = w*0.52, hlH = h*0.52;          // cleanroom hall
  const exX = hlX + hlW*0.05, exY = hlY + hlH*0.14, exW = hlW*0.13, exH = hlH*0.54; // cryo extruder
  const chambers = [[hlX + hlW*0.44, hlY + hlH*0.40], [hlX + hlW*0.74, hlY + hlH*0.40]], chR = hlH*0.14;
  const beltY = hlY + hlH*0.80;
  const mgX = px + w*0.81, mgY = py + h*0.22, mgW = w*0.14, mgH = h*0.52;          // pellet store
  const bandY = py + h*0.81, bandH = h*0.10;                                        // bottom equipment row

  const st = (typeof FusionFuelPlantSystem !== 'undefined') ? FusionFuelPlantSystem.getStubs(e) : null;
  const aT   = st && _portAnchor(e, px, py, w, h, st.tritiumIn);
  const aHe3 = st && _portAnchor(e, px, py, w, h, st.he3In);
  const aD2  = st && _portAnchor(e, px, py, w, h, st.deuteriumIn);
  const aPfc = st && _portAnchor(e, px, py, w, h, st.plasmaOut);
  const aHpo = st && st.he3PelletOut && _portAnchor(e, px, py, w, h, st.he3PelletOut);   // the split's D-He3 OUT
  // The vault holds the partner fuel: tritium on D-T, helium-3 on D-He3.
  const isDT = (e._fuelMode || 'dt') === 'dt';
  const fuelCol = isDT ? '#80ffc0' : '#ffd0a0';
  const partnerOn = isDT ? !!e._hasTritium : !!e._hasHe3;
  const partnerFill = Math.min(1, (isDT ? (e._tritium || 0) / (def.tritiumCapacity || 400)
                                        : (e._legacyHe3 > 0 ? 1 : (e._he3 || 0) / (def.he3Capacity || 300))));

  // ── Pad: poured slab, expansion joints, safety line, anchor bolts ──
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.roundRect(px + w*0.02 + 5*S, py + h*0.03 + 6*S, w*0.96, h*0.93, 5*S); ctx.fill();
  const pg = ctx.createLinearGradient(px, py, px + w, py + h);
  pg.addColorStop(0, '#5a5e60'); pg.addColorStop(1, '#46494c');
  ctx.fillStyle = pg; ctx.beginPath(); ctx.roundRect(px + w*0.02, py + h*0.03, w*0.96, h*0.93, 5*S); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.lineWidth = 1*S;
  for (let q = 1; q < 8; q++) { const lx = px + w*(0.02 + 0.96*q/8); ctx.beginPath(); ctx.moveTo(lx, py + h*0.04); ctx.lineTo(lx, py + h*0.95); ctx.stroke(); }
  for (let q = 1; q < 7; q++) { const ly = py + h*(0.03 + 0.93*q/7); ctx.beginPath(); ctx.moveTo(px + w*0.03, ly); ctx.lineTo(px + w*0.97, ly); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(232,180,60,0.38)'; ctx.lineWidth = 1.4*S; ctx.setLineDash([6*S, 5*S]);
  ctx.beginPath(); ctx.roundRect(px + w*0.035, py + h*0.05, w*0.93, h*0.89, 3*S); ctx.stroke(); ctx.setLineDash([]);
  if (detail) {
    ctx.fillStyle = '#8a8e92';
    [[0.03, 0.045], [0.97, 0.045], [0.03, 0.945], [0.97, 0.945]].forEach(([bx, by]) => { ctx.beginPath(); ctx.arc(px + w*bx, py + h*by, 1.6*S, 0, Math.PI*2); ctx.fill(); });
  }

  // ── Feed lines (under the equipment) ──
  if (aD2)  _portFeed(aD2, cx, brY + brH*0.5, S, t, on && !!e._hasDeuterium, 'pipe', 'rgba(255,110,180,0.95)');
  if (aT)   _portFeed(aT,   siX, siY, S, t, !!e._tritiumLinked, 'pipe', 'rgba(128,255,192,0.95)');
  if (aHe3) _portFeed(aHe3, siX, siY, S, t, !!e._he3Linked, 'pipe', 'rgba(255,208,160,0.95)');
  if (aPfc) _portFeed(aPfc, mgX + mgW*0.5, mgY + mgH*0.5, S, t, !!e._plasmaConveyorOut, 'belt', '#4a9ab0');
  if (aHpo) _portFeed(aHpo, mgX + mgW*0.5, mgY + mgH*0.85, S, t, !!e._he3PelletConveyorOut && (e._he3Pellets || 0) > 0, 'belt', '#8a60c0');
  _wfPipe([[cx, brY + brH], [cx, hlY + 2*S], ], S, t, on && !!e._hasDeuterium, 'rgba(255,110,180,0.95)');
  _wfPipe([[vtX + vtW, siY], [exX + exW*0.5, siY], [exX + exW*0.5, exY + exH]], S, t, active, fuelCol);
  _wfConveyor(hlX + hlW - 6*S, beltY, mgX + 2*S, beltY, S, t, active, '#4a9ab0');   // straight across into the store
  // cryo lines from the coolers up into the hall
  _wfPipe([[px + w*0.33, bandY], [px + w*0.33, hlY + hlH]], S, t, on, 'rgba(200,235,255,0.8)');
  _wfPipe([[px + w*0.50, bandY], [px + w*0.50, hlY + hlH]], S, t + 0.4, on, 'rgba(200,235,255,0.8)');

  // ── Clean-air handler: louvred housing, twin fans ──
  _wfShadow(ahX, ahY, ahW, ahH, S, 3*S);
  const ahg = ctx.createLinearGradient(0, ahY, 0, ahY + ahH);
  ahg.addColorStop(0, '#dde6ea'); ahg.addColorStop(1, '#a8b6bc');
  ctx.fillStyle = ahg; ctx.strokeStyle = '#4a5a62'; ctx.lineWidth = S;
  ctx.beginPath(); ctx.roundRect(ahX, ahY, ahW, ahH, 3*S); _fillMetalG(ctx); ctx.stroke();
  for (let q = 0; q < 2; q++) {
    const fx = ahX + ahW*(0.27 + q*0.46), fy = ahY + ahH*0.52, fr = Math.min(ahW*0.19, ahH*0.36);
    ctx.fillStyle = '#26323a'; ctx.beginPath(); ctx.arc(fx, fy, fr*1.12, 0, Math.PI*2); _fillMetalG(ctx);
    _fcFan(fx, fy, fr, S, t + q*0.3, on, 7);
  }
  ctx.strokeStyle = 'rgba(40,56,64,0.35)'; ctx.lineWidth = 0.8*S;
  for (let q = 1; q < 4; q++) { const ly = ahY + ahH*q/4; ctx.beginPath(); ctx.moveTo(ahX + ahW*0.03, ly); ctx.lineTo(ahX + ahW*0.08, ly); ctx.stroke(); }

  // ── Deuterium cylinder bank: two rows of cylinders on a manifold ──
  _wfShadow(brX, brY, brW, brH, S, 2*S);
  ctx.fillStyle = '#3a464c'; ctx.strokeStyle = '#141c20'; ctx.lineWidth = S;
  ctx.beginPath(); ctx.roundRect(brX, brY, brW, brH, 2*S); _fillMetalG(ctx); ctx.stroke();
  const nb = Math.max(6, Math.round(8*Math.min(1.6, k*0.7)));
  const d2Lit = on && !!e._hasDeuterium;
  const cylW = brW - brH*0.7;   // leave the right end for the pressure gauge
  for (let row = 0; row < 2; row++) for (let q = 0; q < nb; q++) {
    const bx = brX + cylW*(q + 0.5)/nb, by = brY + brH*(row ? 0.68 : 0.32), br = Math.min(cylW/nb*0.38, brH*0.18);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(bx + 1.2*S, by + 1.5*S, br, 0, Math.PI*2); ctx.fill();
    const bg = ctx.createRadialGradient(bx - br*0.4, by - br*0.4, 0.5, bx, by, br);
    bg.addColorStop(0, '#e0f4ff'); bg.addColorStop(0.55, '#4a9ac8'); bg.addColorStop(1, '#1a4a6a');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#c8ccd0'; ctx.beginPath(); ctx.arc(bx, by, br*0.34, 0, Math.PI*2); ctx.fill();
  }
  ctx.strokeStyle = d2Lit ? 'rgba(96,208,255,0.9)' : '#56646a'; ctx.lineWidth = 1.6*S;
  ctx.beginPath(); ctx.moveTo(brX + 3*S, brY + brH*0.5); ctx.lineTo(brX + brW - 3*S, brY + brH*0.5); ctx.stroke();
  // pressure gauge on the end of the manifold
  const ggx = brX + brW - brH*0.32, ggy = brY + brH*0.5, ggr = brH*0.2;
  ctx.fillStyle = '#e8ecee'; ctx.beginPath(); ctx.arc(ggx, ggy, ggr, 0, Math.PI*2); _fillMetalG(ctx);
  ctx.strokeStyle = '#1a2226'; ctx.lineWidth = 0.8*S; ctx.stroke();
  const ga = -Math.PI*0.8 + (d2Lit ? 1.3 + 0.1*Math.sin(t*3) : 0.1)*Math.PI*0.8;
  ctx.strokeStyle = '#c03020'; ctx.lineWidth = 1*S;
  ctx.beginPath(); ctx.moveTo(ggx, ggy); ctx.lineTo(ggx + Math.cos(ga)*ggr*0.8, ggy + Math.sin(ga)*ggr*0.8); ctx.stroke();

  // ── Partner-fuel vault: thick concrete walls around a shielded sphere ──
  _wfShadow(vtX, vtY, vtW, vtH, S, 4*S);
  const vg = ctx.createLinearGradient(vtX, 0, vtX + vtW, 0);
  vg.addColorStop(0, '#80847e'); vg.addColorStop(0.5, '#9a9e98'); vg.addColorStop(1, '#5e625c');
  ctx.fillStyle = vg; ctx.strokeStyle = '#22261f'; ctx.lineWidth = 1.4*S;
  ctx.beginPath(); ctx.roundRect(vtX, vtY, vtW, vtH, 4*S); _fillMetalG(ctx); ctx.stroke();
  ctx.fillStyle = '#23292a'; ctx.beginPath(); ctx.roundRect(vtX + vtW*0.12, vtY + vtH*0.10, vtW*0.76, vtH*0.80, 3*S); _fillMetalG(ctx);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(siX + 3*S, siY + 4*S, siR, 0, Math.PI*2); ctx.fill();
  const sg = ctx.createRadialGradient(siX - siR*0.4, siY - siR*0.4, 1, siX, siY, siR);
  sg.addColorStop(0, '#f2f6f4'); sg.addColorStop(0.6, '#9aaaa4'); sg.addColorStop(1, '#34403c');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(siX, siY, siR, 0, Math.PI*2); _fillMetalG(ctx);
  ctx.strokeStyle = partnerOn && on ? fuelCol : '#2a3430'; ctx.lineWidth = 2*S;
  ctx.beginPath(); ctx.arc(siX, siY, siR - 2*S, 0, Math.PI*2); ctx.stroke();
  if (partnerOn && on) {
    const hg = ctx.createRadialGradient(siX, siY, siR*0.8, siX, siY, siR*1.6);
    hg.addColorStop(0, fuelCol + '40'); hg.addColorStop(1, fuelCol + '00');
    ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(siX, siY, siR*1.6, 0, Math.PI*2); ctx.fill();
  }
  ctx.fillStyle = '#1a2622'; ctx.font = `bold ${Math.max(4, 6*S)}px Courier New`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(isDT ? 'T' : '³He', siX, siY + 0.5*S); ctx.textBaseline = 'alphabetic';
  // store level bar down the vault's side
  const lvX = vtX + vtW*0.90, lvY = vtY + vtH*0.14, lvH = vtH*0.72;
  ctx.fillStyle = '#10161a'; ctx.fillRect(lvX, lvY, 2.4*S, lvH);
  if (partnerFill > 0) { ctx.fillStyle = on ? fuelCol : '#4a6058'; ctx.fillRect(lvX, lvY + lvH*(1 - partnerFill), 2.4*S, lvH*partnerFill); }
  if (isDT && detail) {
    // radiation trefoil on the vault lintel
    const rx = siX, ry = vtY + vtH*0.055, rr = Math.min(vtW, vtH)*0.07;
    ctx.fillStyle = '#e8c030'; ctx.beginPath(); ctx.arc(rx, ry, rr, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    for (let q = 0; q < 3; q++) {
      const a0 = -Math.PI/2 + q*2*Math.PI/3 - Math.PI/6;
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.arc(rx, ry, rr*0.85, a0, a0 + Math.PI/3); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#e8c030'; ctx.beginPath(); ctx.arc(rx, ry, rr*0.28, 0, Math.PI*2); ctx.fill();
  }

  // ── Cleanroom hall: walled, glass-roofed ──
  _wfShadow(hlX, hlY, hlW, hlH, S, 4*S);
  const wg = ctx.createLinearGradient(0, hlY, 0, hlY + hlH);
  wg.addColorStop(0, '#eef3f5'); wg.addColorStop(1, '#b4c2c8');
  ctx.fillStyle = wg; ctx.strokeStyle = '#56666e'; ctx.lineWidth = 1.5*S;
  ctx.beginPath(); ctx.roundRect(hlX, hlY, hlW, hlH, 4*S); _fillMetalG(ctx); ctx.stroke();
  const gx = hlX + 6*S, gy = hlY + 6*S, gw = hlW - 12*S, gh = hlH - 12*S;
  const fl = ctx.createLinearGradient(gx, gy, gx, gy + gh);
  fl.addColorStop(0, on ? '#123644' : '#131c20'); fl.addColorStop(1, on ? '#0a2230' : '#0e1417');
  ctx.fillStyle = fl; _fillRectMetalG(ctx, gx, gy, gw, gh);
  ctx.save(); ctx.beginPath(); ctx.rect(gx, gy, gw, gh); ctx.clip();
  // floor grid of the cleanroom
  ctx.strokeStyle = 'rgba(120,200,230,0.06)'; ctx.lineWidth = 0.8*S;
  for (let q = 1; q < 16; q++) { ctx.beginPath(); ctx.moveTo(gx + gw*q/16, gy); ctx.lineTo(gx + gw*q/16, gy + gh); ctx.stroke(); }
  for (let q = 1; q < 10; q++) { ctx.beginPath(); ctx.moveTo(gx, gy + gh*q/10); ctx.lineTo(gx + gw, gy + gh*q/10); ctx.stroke(); }

  // cryogenic extruder: frosted cylinder, extrudes the frozen ribbon onto the belt
  _wfShadow(exX, exY, exW, exH, S, exW/2);
  const eg = ctx.createLinearGradient(exX, 0, exX + exW, 0);
  eg.addColorStop(0, '#c8dae4'); eg.addColorStop(0.45, '#ffffff'); eg.addColorStop(1, '#7a92a0');
  ctx.fillStyle = eg; ctx.strokeStyle = '#3a5060'; ctx.lineWidth = 1*S;
  ctx.beginPath(); ctx.roundRect(exX, exY, exW, exH, exW*0.45); _fillMetalG(ctx); ctx.stroke();
  ctx.strokeStyle = 'rgba(60,90,110,0.3)'; ctx.lineWidth = 0.8*S;
  for (let q = 1; q < 6; q++) { const ly = exY + exH*q/6; ctx.beginPath(); ctx.moveTo(exX + 2*S, ly); ctx.lineTo(exX + exW - 2*S, ly); ctx.stroke(); }
  if (active) {
    ctx.fillStyle = 'rgba(210,240,255,0.8)';
    for (let q = 0; q < 14; q++) ctx.fillRect(exX + exW*((q*0.618) % 1), exY + exH*((q*0.382) % 1), 1.2*S, 1.2*S);
  }
  // nozzle and ribbon down to the belt
  ctx.fillStyle = '#6a7a84'; ctx.fillRect(exX + exW*0.35, exY + exH, exW*0.3, beltY - (exY + exH) - 4*S);
  if (active) {
    // the ribbon pushes out while the belt dwells, then is cut on the stop
    const grow = cyc >= BELT_STOP ? (cyc - BELT_STOP) / (1 - BELT_STOP) : cyc / BELT_STOP;
    const rLen = (beltY - (exY + exH) - 4*S) * (0.35 + 0.65*grow);
    ctx.fillStyle = fuelCol; ctx.fillRect(exX + exW*0.44, exY + exH, exW*0.12, rLen);
  }
  // cutter blade across the nozzle, snapping shut on the belt stop
  const cutU = active && sinceStop < 0.08 ? sinceStop / 0.08 : 0;
  ctx.fillStyle = '#a8b4bc';
  ctx.fillRect(exX + exW*(0.18 + 0.28*Math.sin(cutU*Math.PI)), beltY - 8*S, exW*0.3, 2*S);

  // pellet belt — indexes one pitch per cycle and stops
  const x0 = exX + exW*0.5, pitch = (gx + gw - x0) / 7;
  ctx.fillStyle = '#26343a'; ctx.fillRect(gx, beltY - 5*S, gw, 10*S);
  ctx.fillStyle = '#3a4c54'; ctx.fillRect(gx, beltY - 5*S, gw, 1.4*S); ctx.fillRect(gx, beltY + 3.6*S, gw, 1.4*S);
  ctx.strokeStyle = '#4a6068'; ctx.lineWidth = S;
  const boff = active ? ((Math.floor(cycT) + beltAdv) * pitch) % (6*S) : 0;
  for (let x = gx + boff; x < gx + gw; x += 6*S) { ctx.beginPath(); ctx.moveTo(x, beltY - 3.5*S); ctx.lineTo(x, beltY + 3.5*S); ctx.stroke(); }
  if (active) {
    // pellets leave the extruder frosted, turn lavender past the first
    // chamber and glow cyan past the second
    for (let m = 0; m < 7; m++) {
      const x = x0 + (m + beltAdv) * pitch;
      if (x > gx + gw - 2*S) continue;
      const done = x > chambers[1][0], half = x > chambers[0][0];
      if (done) {
        const pg2 = ctx.createRadialGradient(x, beltY, 0, x, beltY, 5*S);
        pg2.addColorStop(0, 'rgba(184,255,255,0.55)'); pg2.addColorStop(1, 'rgba(184,255,255,0)');
        ctx.fillStyle = pg2; ctx.beginPath(); ctx.arc(x, beltY, 5*S, 0, Math.PI*2); ctx.fill();
      }
      ctx.fillStyle = done ? '#e8ffff' : half ? '#c8c0ff' : '#dfe8f0';
      ctx.beginPath(); ctx.arc(x, beltY, 2*S, 0, Math.PI*2); ctx.fill();
    }
    // spark as the cutter chops the next pellet off the ribbon
    if (sinceStop < 0.1) {
      const u = sinceStop / 0.1, sxp = x0, syp = beltY - 6*S;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(220,250,255,${(1 - u).toFixed(3)})`; ctx.lineWidth = 1*S;
      for (let q = 0; q < 6; q++) {
        const a = -Math.PI*0.9 + q*Math.PI*0.36, r0 = 2*S + u*4*S, r1 = r0 + 4*S;
        ctx.beginPath(); ctx.moveTo(sxp + Math.cos(a)*r0, syp + Math.sin(a)*r0); ctx.lineTo(sxp + Math.cos(a)*r1, syp + Math.sin(a)*r1); ctx.stroke();
      }
      ctx.restore();
    }
    // cold fog drifting along the line
    if (detail) {
      for (let q = 0; q < 5; q++) {
        const p = (t*0.05 + q/5) % 1;
        const fx = x0 + p*(gx + gw - x0), fy = beltY - 2*S + Math.sin(t*0.8 + q)*2*S;
        const fgr = ctx.createRadialGradient(fx, fy, 0, fx, fy, 12*S);
        fgr.addColorStop(0, `rgba(210,240,255,${(0.14*Math.sin(p*Math.PI)).toFixed(3)})`); fgr.addColorStop(1, 'rgba(210,240,255,0)');
        ctx.fillStyle = fgr; ctx.beginPath(); ctx.ellipse(fx, fy, 14*S, 6*S, 0, 0, Math.PI*2); ctx.fill();
      }
    }
  }

  // laser target chambers: bolted flange, eight laser heads, converging beams
  chambers.forEach(([chX, chY], ci) => {
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(chX + 3*S, chY + 4*S, chR + 5*S, 0, Math.PI*2); ctx.fill();
    const fg0 = ctx.createRadialGradient(chX - chR*0.5, chY - chR*0.5, 1, chX, chY, chR + 5*S);
    fg0.addColorStop(0, '#aab6bc'); fg0.addColorStop(1, '#3a464c');
    ctx.fillStyle = fg0; ctx.beginPath(); ctx.arc(chX, chY, chR + 5*S, 0, Math.PI*2); _fillMetalG(ctx);
    ctx.fillStyle = '#c8ccd0';
    for (let q = 0; q < 16; q++) { const a = q*Math.PI/8; ctx.beginPath(); ctx.arc(chX + Math.cos(a)*(chR + 2.6*S), chY + Math.sin(a)*(chR + 2.6*S), 0.9*S, 0, Math.PI*2); ctx.fill(); }
    const cg = ctx.createRadialGradient(chX - chR*0.4, chY - chR*0.4, 1, chX, chY, chR);
    cg.addColorStop(0, '#d8e4ea'); cg.addColorStop(1, '#52626a');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(chX, chY, chR, 0, Math.PI*2); _fillMetalG(ctx);
    const sh = shotState[ci];
    for (let q = 0; q < 8; q++) {
      const a = q*Math.PI/4 + Math.PI/8;
      const bx0 = chX + Math.cos(a)*(chR + 12*S), by0 = chY + Math.sin(a)*(chR + 12*S);
      // laser head: a small housing pointing at the chamber
      ctx.save(); ctx.translate(bx0, by0); ctx.rotate(a);
      ctx.fillStyle = '#2e3a42'; ctx.fillRect(-2*S, -2.6*S, 7*S, 5.2*S);
      ctx.fillStyle = sh.firing ? '#ffffff' : active ? accent : '#4a5a62'; ctx.fillRect(-2.8*S, -1.2*S, 1.6*S, 2.4*S);
      ctx.restore();
      // charging: each head's lens glows brighter, a little out of step
      if (sh.charge > 0) {
        const cu = Math.min(1, sh.charge * 1.15 - q*0.02);
        if (cu > 0) {
          const lx = chX + Math.cos(a)*(chR + 9.5*S), ly = chY + Math.sin(a)*(chR + 9.5*S);
          const lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, (2 + 4*cu)*S);
          lg.addColorStop(0, `rgba(200,255,255,${(0.9*cu).toFixed(3)})`); lg.addColorStop(1, 'rgba(112,240,255,0)');
          ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, ly, (2 + 4*cu)*S, 0, Math.PI*2); ctx.fill();
        }
      }
    }
    ctx.fillStyle = '#0c1418'; ctx.beginPath(); ctx.arc(chX, chY, chR*0.45, 0, Math.PI*2); _fillMetalG(ctx);
    // a faint ember in the target between shots
    if (active) {
      const eg2 = ctx.createRadialGradient(chX, chY, 0, chX, chY, chR*0.4);
      eg2.addColorStop(0, `rgba(112,240,255,${(0.25 + 0.35*sh.charge).toFixed(3)})`); eg2.addColorStop(1, 'rgba(112,240,255,0)');
      ctx.fillStyle = eg2; ctx.beginPath(); ctx.arc(chX, chY, chR*0.4, 0, Math.PI*2); ctx.fill();
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (sh.firing) {
      // all eight beams at once
      for (let q = 0; q < 8; q++) {
        const a = q*Math.PI/4 + Math.PI/8;
        const bx0 = chX + Math.cos(a)*(chR + 9*S), by0 = chY + Math.sin(a)*(chR + 9*S);
        ctx.strokeStyle = 'rgba(112,240,255,0.55)'; ctx.lineWidth = 3.4*S;
        ctx.beginPath(); ctx.moveTo(bx0, by0); ctx.lineTo(chX, chY); ctx.stroke();
        ctx.strokeStyle = 'rgba(240,255,255,0.95)'; ctx.lineWidth = 1.2*S;
        ctx.beginPath(); ctx.moveTo(bx0, by0); ctx.lineTo(chX, chY); ctx.stroke();
      }
    }
    if (sh.flash > 0) {
      const fr = chR*(0.6 + 1.1*sh.flash);
      const fg = ctx.createRadialGradient(chX, chY, 0, chX, chY, fr);
      fg.addColorStop(0, `rgba(255,255,255,${sh.flash.toFixed(3)})`); fg.addColorStop(0.35, `rgba(150,245,255,${(0.8*sh.flash).toFixed(3)})`); fg.addColorStop(1, 'rgba(112,240,255,0)');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(chX, chY, fr, 0, Math.PI*2); ctx.fill();
    }
    if (sh.shock >= 0) {
      // shockwave ring out of the chamber, and sparks thrown clear
      const u = sh.shock, rr = chR*(0.5 + 2.3*u);
      ctx.strokeStyle = `rgba(150,245,255,${(0.75*(1 - u)).toFixed(3)})`; ctx.lineWidth = (2.5 - 1.8*u)*S;
      ctx.beginPath(); ctx.arc(chX, chY, rr, 0, Math.PI*2); ctx.stroke();
      if (detail) {
        ctx.strokeStyle = `rgba(230,255,255,${(0.9*(1 - u)).toFixed(3)})`; ctx.lineWidth = 1*S;
        for (let q = 0; q < 10; q++) {
          const a = q*Math.PI/5 + ci*0.3, r0 = chR*(0.5 + 1.6*u), r1 = r0 + 4*S*(1 - u);
          ctx.beginPath(); ctx.moveTo(chX + Math.cos(a)*r0, chY + Math.sin(a)*r0); ctx.lineTo(chX + Math.cos(a)*r1, chY + Math.sin(a)*r1); ctx.stroke();
        }
      }
    }
    ctx.restore();
  });
  // robot arms, one on each side of each chamber
  chambers.forEach(([chX], ci) => [-1, 1].forEach((side, i) => {
    const bxA = chX + side*chR*1.45, byA = beltY - 12*S;
    // Folded while the belt runs; reaching in toward the chamber as its
    // lasers charge, holding for the shot, and folding back after.
    const r = ease(shotState[ci].reach);
    const idle = active ? 0.04*Math.sin(t*3 + i + ci) : 0;
    const a1 = -Math.PI/2 + side*(0.75 - 0.55*r + idle);
    const a2 = side*(1.25 - 0.85*r);
    const l1 = 14*S*Math.min(1.4, k), l2 = 10*S*Math.min(1.4, k);
    const ex = bxA + Math.cos(a1)*l1, ey = byA + Math.sin(a1)*l1;
    const tx = ex + Math.cos(a1 + a2)*l2, ty = ey + Math.sin(a1 + a2)*l2;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 3.5*S; ctx.beginPath(); ctx.moveTo(bxA + 2*S, byA + 2*S); ctx.lineTo(ex + 2*S, ey + 2*S); ctx.stroke();
    ctx.strokeStyle = '#f0c040'; ctx.lineWidth = 3.5*S; ctx.beginPath(); ctx.moveTo(bxA, byA); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = '#e0e6ea'; ctx.lineWidth = 2.5*S; ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.fillStyle = '#3a4a52'; ctx.beginPath(); ctx.arc(bxA, byA, 3.5*S, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#5a6a72'; ctx.beginPath(); ctx.arc(ex, ey, 1.8*S, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = shotState[ci].firing ? '#ffffff' : r > 0.5 ? accent : (active ? '#3a8a9a' : '#2a3a40');
    ctx.beginPath(); ctx.arc(tx, ty, 2*S, 0, Math.PI*2); ctx.fill();
  }));
  // glass roof: mullions, a sheen, and a soft cyan wash while running
  ctx.strokeStyle = 'rgba(220,240,250,0.22)'; ctx.lineWidth = 1.2*S;
  for (let q = 1; q < 8; q++) { ctx.beginPath(); ctx.moveTo(gx + gw*q/8, gy); ctx.lineTo(gx + gw*q/8, gy + gh); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(gx, gy + gh*0.5); ctx.lineTo(gx + gw, gy + gh*0.5); ctx.stroke();
  const sh = ctx.createLinearGradient(gx, gy, gx + gw*0.6, gy + gh);
  sh.addColorStop(0, 'rgba(255,255,255,0.12)'); sh.addColorStop(0.5, 'rgba(255,255,255,0.03)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sh; ctx.fillRect(gx, gy, gw, gh);
  if (active) {
    // the whole roof lights up on each shot — readable from across the city
    const rf = Math.max(shotState[0].flash, shotState[1].flash);
    ctx.fillStyle = `rgba(112,240,255,${(0.04 + 0.2*rf).toFixed(3)})`; ctx.fillRect(gx, gy, gw, gh);
  }
  ctx.restore();
  // roof edge: a lit top lip and shadowed bottom lip give the walls depth
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.2*S;
  ctx.beginPath(); ctx.moveTo(hlX + 4*S, hlY + 1.2*S); ctx.lineTo(hlX + hlW - 4*S, hlY + 1.2*S); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.moveTo(hlX + 4*S, hlY + hlH - 1.2*S); ctx.lineTo(hlX + hlW - 4*S, hlY + hlH - 1.2*S); ctx.stroke();

  // ── Cryogenic pellet store: frosted tubes light as it fills ──
  _wfShadow(mgX, mgY, mgW, mgH, S, 3*S);
  const mg = ctx.createLinearGradient(mgX, 0, mgX + mgW, 0);
  mg.addColorStop(0, '#46565e'); mg.addColorStop(0.5, '#5a6a72'); mg.addColorStop(1, '#2e3a40');
  ctx.fillStyle = mg; ctx.strokeStyle = '#141c20'; ctx.lineWidth = 1.5*S;
  ctx.beginPath(); ctx.roundRect(mgX, mgY, mgW, mgH, 3*S); _fillMetalG(ctx); ctx.stroke();
  const cols = k > 1.4 ? 3 : 2, rows = k > 1.4 ? 9 : 6, total = cols*rows, lit = Math.round(plasmaFill*total);
  const cw2 = (mgW - 8*S)/cols, ch2 = (mgH - 14*S)/rows, tr = Math.min(cw2, ch2)*0.36;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const idx = (rows - 1 - r)*cols + c;
    const tx0 = mgX + 4*S + cw2*(c + 0.5), ty0 = mgY + 10*S + ch2*(r + 0.5);
    ctx.fillStyle = '#10181c'; ctx.beginPath(); ctx.arc(tx0, ty0, tr + 1.5*S, 0, Math.PI*2); _fillMetalG(ctx);
    if (idx < lit) {
      const tg = ctx.createRadialGradient(tx0 - tr*0.3, ty0 - tr*0.3, 0.5, tx0, ty0, tr);
      tg.addColorStop(0, on ? '#ffffff' : '#9ab8c0'); tg.addColorStop(0.6, on ? `rgba(112,240,255,${0.75 + 0.25*Math.sin(t*3 + idx)})` : '#3a7a88'); tg.addColorStop(1, on ? '#206878' : '#1e3a44');
      ctx.fillStyle = tg;
    } else ctx.fillStyle = '#24323a';
    ctx.beginPath(); ctx.arc(tx0, ty0, tr, 0, Math.PI*2); _fillMetalG(ctx);
  }
  // a finished pellet lands as the belt stops: the tube it tops up flashes
  if (active && sinceStop < 0.3 && lit > 0 && lit < total) {
    const idx = lit - 1, c = idx % cols, r = rows - 1 - Math.floor(idx / cols);
    const tx0 = mgX + 4*S + cw2*(c + 0.5), ty0 = mgY + 10*S + ch2*(r + 0.5), u = sinceStop / 0.3;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const dg = ctx.createRadialGradient(tx0, ty0, 0, tx0, ty0, tr*(1.2 + 1.6*u));
    dg.addColorStop(0, `rgba(230,255,255,${(0.9*(1 - u)).toFixed(3)})`); dg.addColorStop(1, 'rgba(112,240,255,0)');
    ctx.fillStyle = dg; ctx.beginPath(); ctx.arc(tx0, ty0, tr*(1.2 + 1.6*u), 0, Math.PI*2); ctx.fill();
    ctx.restore();
  }
  if (active && detail) {
    ctx.fillStyle = 'rgba(220,245,255,0.6)';
    for (let q = 0; q < 10; q++) ctx.fillRect(mgX + mgW*((q*0.618) % 1), mgY + mgH*((q*0.382) % 1), 1.2*S, 1.2*S);
  }
  ctx.fillStyle = on ? accent : '#3a5a60'; ctx.font = `bold ${Math.max(4, 5*S)}px Courier New`; ctx.textAlign = 'center';
  ctx.fillText(`${isDT ? 'D-T' : 'D-He3'} ${Math.round(plasmaFill*100)}%`, mgX + mgW/2, mgY + 6.5*S);

  // ── Bottom row: control room, cryo coolers, He compressor, LN2 tank ──
  // control room: roofed block with a lit window strip
  const crX = px + w*0.05, crW = w*0.17;
  _wfShadow(crX, bandY, crW, bandH, S, 3*S);
  ctx.fillStyle = '#7a8288'; ctx.strokeStyle = '#2a3034'; ctx.lineWidth = 1*S;
  ctx.beginPath(); ctx.roundRect(crX, bandY, crW, bandH, 3*S); _fillMetalG(ctx); ctx.stroke();
  ctx.fillStyle = '#9aa2a8'; _fillRectMetalG(ctx, crX + 3*S, bandY + 3*S, crW - 6*S, bandH*0.3);
  const nWin = 6;
  for (let q = 0; q < nWin; q++) {
    ctx.fillStyle = on ? (q % 3 === 1 ? '#9fe8ff' : '#e8f4c8') : '#2a3236';
    ctx.fillRect(crX + crW*(0.08 + q*0.145), bandY + bandH*0.55, crW*0.1, bandH*0.25);
  }
  // cryo coolers
  const nCool = 4;
  for (let q = 0; q < nCool; q++) {
    const ux = px + w*(0.26 + q*0.085), uw = w*0.07;
    _wfShadow(ux, bandY, uw, bandH, S, 3*S);
    ctx.fillStyle = '#dce8ee'; ctx.strokeStyle = '#5a6a72'; ctx.lineWidth = S;
    ctx.beginPath(); ctx.roundRect(ux, bandY, uw, bandH, 3*S); _fillMetalG(ctx); ctx.stroke();
    ctx.fillStyle = '#2a363e'; ctx.beginPath(); ctx.arc(ux + uw*0.5, bandY + bandH*0.5, Math.min(uw, bandH)*0.38, 0, Math.PI*2); _fillMetalG(ctx);
    _fcFan(ux + uw*0.5, bandY + bandH*0.5, Math.min(uw, bandH)*0.34, S, t + q*0.25, on, 7);
  }
  // helium compressor skid
  const hcX = px + w*0.61, hcW = w*0.16;
  _wfShadow(hcX, bandY, hcW, bandH, S, 3*S);
  const hcg = ctx.createLinearGradient(0, bandY, 0, bandY + bandH);
  hcg.addColorStop(0, '#5a8098'); hcg.addColorStop(1, '#2a4658');
  ctx.fillStyle = hcg; ctx.strokeStyle = '#10202a'; ctx.lineWidth = 1*S;
  ctx.beginPath(); ctx.roundRect(hcX, bandY, hcW, bandH, 3*S); _fillMetalG(ctx); ctx.stroke();
  for (let q = 0; q < 2; q++) {
    const rx = hcX + hcW*(0.28 + q*0.44);
    ctx.fillStyle = '#8aa4b4'; ctx.beginPath(); ctx.roundRect(rx - hcW*0.15, bandY + bandH*0.22, hcW*0.3, bandH*0.56, bandH*0.25); ctx.fill();
    ctx.fillStyle = on ? '#60ff90' : '#2a3a30'; ctx.beginPath(); ctx.arc(rx + hcW*0.12, bandY + bandH*0.22, 1.3*S, 0, Math.PI*2); ctx.fill();
  }
  // LN2 tank lying on saddles
  const lnX = px + w*0.81, lnW = w*0.14, lnY = bandY + bandH*0.15, lnH = bandH*0.7;
  ctx.fillStyle = '#4a4e52';
  ctx.fillRect(lnX + lnW*0.18, lnY + lnH*0.8, lnW*0.1, bandH*0.2); ctx.fillRect(lnX + lnW*0.72, lnY + lnH*0.8, lnW*0.1, bandH*0.2);
  _wfShadow(lnX, lnY, lnW, lnH, S, lnH/2);
  const lng = ctx.createLinearGradient(0, lnY, 0, lnY + lnH);
  lng.addColorStop(0, '#ffffff'); lng.addColorStop(0.5, '#d4dde2'); lng.addColorStop(1, '#8a969e');
  ctx.fillStyle = lng; ctx.strokeStyle = '#4a5860'; ctx.lineWidth = 1*S;
  ctx.beginPath(); ctx.roundRect(lnX, lnY, lnW, lnH, lnH/2); _fillMetalG(ctx); ctx.stroke();
  ctx.fillStyle = '#3a6a8a'; ctx.font = `bold ${Math.max(4, 5*S)}px Courier New`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('LN2', lnX + lnW/2, lnY + lnH/2 + 0.4*S); ctx.textBaseline = 'alphabetic';

  // Vapour off the extruder, the coolers and the LN2 relief
  _wfSmoke(exX + exW*0.5, exY - 2*S, S*0.5, t, '240,250,255', active, 0.45);
  for (let q = 0; q < nCool; q += 2) _wfSmoke(px + w*(0.26 + q*0.085) + w*0.05, bandY - 1*S, S*0.45, t + q, '240,250,255', active, 0.45);
  _wfSmoke(lnX + lnW*0.85, lnY - 1*S, S*0.35, t + 0.7, '235,248,255', on, 0.35);
  _wfHazardStripe(px + w*0.25, hlY + hlH + 4*S, w*0.1, 3*S, S);

  if (aT)   _portPipe(aT,   S, t, { fluid: '#80ffc0', label: 'TRITIUM IN', on: !!e._tritiumLinked, out: false, flow: active && isDT });
  // HE-3 IN is capped off until the Helium-3 Separator unlocks; nothing can
  // feed it before then. A plant already piped to a separator, or still
  // burning stored helium-3 from an old save, shows it live.
  const he3Locked = typeof Progression !== 'undefined' && !Progression.isUnlocked(T.HE3SEPARATOR)
                    && !e._he3Linked && !((e._legacyHe3 || 0) > 0);
  if (aHe3) _portPipe(aHe3, S, t, { fluid: '#ffd0a0', label: 'HE-3 IN', on: !!e._he3Linked, out: false, flow: active && (!isDT || (e._heRate || 0) > 0.01), locked: he3Locked });
  if (aD2)  _portPipe(aD2, S, t, { fluid: '#ff6eb4', label: 'D₂ IN', on: !!e._hasDeuterium, out: false, flow: active });
  if (aPfc) _portBelt(aPfc, S, t, { belt: '#70f0ff', label: isDT ? 'D-T PELLETS OUT' : 'PELLETS OUT', on: !!e._plasmaConveyorOut, out: true });
  // D-He3 OUT: tagged LOCKED until the Helium-3 Separator opens the line.
  if (aHpo) _portBelt(aHpo, S, t, { belt: '#c890ff', label: he3Locked ? 'D-He3 OUT · LOCKED' : 'D-He3 OUT', on: !he3Locked && !!e._he3PelletConveyorOut, out: true });

  _wfPlate('FUSION FUEL PLANT', cx + w*0.04, py + h*0.955, S, accent, on);
  _wfLamp(px + w - 7*S, py + 7*S, S, t, accent, on);
  ctx.restore();
}

// ── Fusion startup FX, shared by the Fusion Reactor and the stellarator ──
// The ignition plays when a reactor's startup surge completes: the renderer
// spots _started flip false → true and stamps e._igniteT. Only if the reactor
// was drawn the frame before, so scrolling back to one that lit while out of
// view doesn't replay it. Render-only fields; nothing here is saved.
const FUSION_IGNITE_SECS = 4;
function _fusionIgnitePhase(e, t) {
  const seen = e._fxSeenT;
  e._fxSeenT = t;
  if (e._fxWasStarted === false && e._started && seen !== undefined && t - seen < 0.5) e._igniteT = t;
  e._fxWasStarted = !!e._started;
  if (e._igniteT === undefined) return -1;
  const p = (t - e._igniteT) / FUSION_IGNITE_SECS;
  if (p < 0 || p >= 1) { e._igniteT = undefined; return -1; }
  return p;
}
// How far through the startup surge the magnets are, 0 → 1.
const _fusionChargeFrac = (e, def) => Math.max(0, Math.min(1, (e._surgeProgress || 0) / (def.startupSurgeSeconds || 5)));

// While the surge charges: the plasma channel fills with energy, amber going
// white-hot, streams spiral in from the cryostat wall, the core swells, and
// in the last moments it all strobes. `ring()` builds the plasma channel's path.
function _fusionChargeFx(ring, cx, cy, Rp, R, t, p) {
  const TAU = Math.PI*2, u = R*0.01;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  const fl = p > 0.85 ? (Math.sin(t*40) > 0 ? 1 : 0.5) : 1;
  const wh = Math.min(1, p*1.2);
  const col = `255,${Math.round(190 + 60*wh)},${Math.round(70 + 180*wh)}`;
  ctx.strokeStyle = `rgba(${col},${((0.18 + 0.5*p)*fl).toFixed(3)})`; ctx.lineWidth = u*(4 + 12*p); ring(); ctx.stroke();
  ctx.strokeStyle = `rgba(255,250,235,${((0.25 + 0.7*p)*fl).toFixed(3)})`; ctx.lineWidth = u*(0.8 + 1.8*p);
  ctx.setLineDash([u*6, u*(10 - 7*p)]); ctx.lineDashOffset = -t*u*(40 + 300*p); ring(); ctx.stroke();
  ctx.setLineDash([]); ctx.lineDashOffset = 0;
  const n = 3 + Math.floor(p*10);
  for (let i = 0; i < n; i++) {
    const ph = (t*(0.7 + p*1.8) + i/n) % 1, a0 = i*TAU/n + t*0.5;
    const pt = (s) => { const r = R - (R - Rp)*s, a = a0 + s*1.3; return [cx + Math.cos(a)*r, cy + Math.sin(a)*r]; };
    ctx.beginPath();
    for (let s = 0; s <= 6; s++) { const [x, y] = pt(Math.max(0, ph - 0.18) + Math.min(ph, 0.18)*s/6); s ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.strokeStyle = `rgba(${col},${(0.8*Math.sin(ph*Math.PI)*fl).toFixed(3)})`; ctx.lineWidth = u*1.4; ctx.stroke();
  }
  const cr = Rp*(0.25 + 0.4*p);
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, cr);
  g.addColorStop(0, `rgba(255,240,200,${((0.2 + 0.5*p)*fl).toFixed(3)})`); g.addColorStop(1, 'rgba(255,180,60,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, cr, 0, TAU); ctx.fill();
  ctx.restore();
}

// The ignition itself, p 0 → 1 over FUSION_IGNITE_SECS: a white flash, the
// channel striking white-hot and cooling to the plasma's colour (`rgb`), god
// rays, three shockwaves rolling out, sparks flung off the ring and an
// anamorphic flare across the core.
function _fusionIgniteFx(ring, cx, cy, Rp, R, t, p, rgb) {
  const TAU = Math.PI*2, u = R*0.01, ease = 1 - p;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  const fa = Math.max(0, 1 - p/0.3);
  if (fa > 0) {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R*1.7);
    g.addColorStop(0, `rgba(255,255,255,${(0.9*fa).toFixed(3)})`); g.addColorStop(0.4, `rgba(${rgb},${(0.45*fa).toFixed(3)})`); g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R*1.7, 0, TAU); ctx.fill();
  }
  ctx.strokeStyle = `rgba(${rgb},${(0.6*ease).toFixed(3)})`; ctx.lineWidth = u*(40*ease + 6); ring(); ctx.stroke();
  ctx.strokeStyle = `rgba(255,255,255,${(0.95*ease*ease).toFixed(3)})`; ctx.lineWidth = u*(16*ease + 2); ring(); ctx.stroke();
  const ra = 0.55*ease*ease;
  if (ra > 0.01) for (let i = 0; i < 18; i++) {
    const a = i*TAU/18 + p*0.5 + (i % 2)*0.09;
    const len = R*(0.5 + 1.1*Math.min(1, p*3))*(0.7 + 0.3*Math.sin(i*2.3));
    const x0 = cx + Math.cos(a)*Rp*0.4, y0 = cy + Math.sin(a)*Rp*0.4, x1 = cx + Math.cos(a)*len, y1 = cy + Math.sin(a)*len;
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, `rgba(255,255,255,${ra.toFixed(3)})`); g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.strokeStyle = g; ctx.lineWidth = u*(i % 2 ? 2.5 : 5); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }
  for (let q = 0; q < 3; q++) {
    const pq = (p - q*0.12)/0.7;
    if (pq <= 0 || pq >= 1) continue;
    const r = Rp + (R*1.75 - Rp)*(1 - (1 - pq)*(1 - pq));
    ctx.strokeStyle = `rgba(${q ? rgb : '255,255,255'},${(0.75*Math.pow(1 - pq, 1.5)).toFixed(3)})`; ctx.lineWidth = u*(12*(1 - pq) + 1);
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
  }
  const sp = 1 - ease*ease;
  for (let i = 0; i < 48; i++) {
    const rnd = (n) => { const x = Math.sin(i*12.9898 + n*78.233)*43758.5453; return x - Math.floor(x); };
    const a = rnd(1)*TAU, v = 0.35 + rnd(2)*0.9, d = Rp + R*1.4*v*sp, len = u*(7*ease + 1.5);
    const al = ease*(0.6 + 0.4*rnd(3));
    ctx.strokeStyle = i % 3 ? `rgba(${rgb},${al.toFixed(3)})` : `rgba(255,255,255,${al.toFixed(3)})`; ctx.lineWidth = u*(0.8 + rnd(4));
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a)*(d - len), cy + Math.sin(a)*(d - len)); ctx.lineTo(cx + Math.cos(a)*d, cy + Math.sin(a)*d); ctx.stroke();
  }
  if (p < 0.5) {
    const fl = 1 - p*2;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R*1.4*fl + u);
    g.addColorStop(0, `rgba(255,255,255,${(0.8*fl).toFixed(3)})`); g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g; ctx.save(); ctx.translate(cx, cy); ctx.scale(1, 0.06); ctx.beginPath(); ctx.arc(0, 0, R*1.4*fl + u, 0, TAU); ctx.fill(); ctx.restore();
  }
  ctx.restore();
}

function renderHulkingFusionReactor(e, px, py, t) {
  if (FusionArt.ok(e, 'hfr', 30, 30)) return _hfrArt(e, px, py, t);   // rendered (end of render_advanced_fusion.js)
  // Tokamak on an octagonal shield pad: a cryostat ringed by 18 toroidal
  // field coils around a braided plasma torus and a central solenoid, with
  // two neutral-beam injectors, two RF antenna launchers, diagnostic ports
  // and four corner capacitor banks. Running, it comes alive: a floor bloom,
  // three helical plasma strands twisting round the torus, ions streaking
  // along it with trails, a hot spot with a lens flare, a travelling coil
  // chase, lightning between coils and plasma, and magnetic shock rings
  // rolling outward. While the startup surge charges the magnets the banks
  // fill and flash amber and the coils light up one by one. Feed belt and
  // outlet pipe follow HulkingFusionReactorSystem.getStubs(). No backdrop.
  const def = EntityDefs[T.HULKINGFUSIONREACTOR];
  const w = (e.width || def.width) * TILE, h = (e.height || def.height) * TILE;
  const cx = px + w / 2, cy = py + h / 2;
  const on  = e.powered;
  const gen = !!e._generating;
  // Charging = the startup surge is being paid, which only happens once the
  // magnets are cold and full of helium (HulkingFusionReactorSystem.magnetsReady).
  const charging = on && !e._started && !!e._magnetsReady;
  const chargeP = charging ? _fusionChargeFrac(e, def) : 0;
  const igniteP = _fusionIgnitePhase(e, t);        // -1 unless the ignition is playing
  const K = e._magnetK;                       // undefined on a ghost
  const cold = K !== undefined && K < 20;
  const venting = (e._quenchVent || 0) > 0;
  const hbFill = Math.min(1, (e._highBeta || 0) / (def.highBetaCapacity || 1000));
  const S = TILE / 40;
  const k = Math.min(w, h) / (8*TILE);              // detail scale, 1 at the old 8×8
  const accent = '#40c0ff';
  ctx.save();

  const m = Math.min(w, h);
  const R  = m*0.36;          // cryostat radius
  const Rp = m*0.24;          // plasma ring radius
  const tw = 16*S*k;          // torus tube half-width

  const st = (typeof HulkingFusionReactorSystem !== 'undefined') ? HulkingFusionReactorSystem.getStubs(e) : null;
  const aIn  = st && _portAnchor(e, px, py, w, h, st.plasmaIn);
  const aOut = st && _portAnchor(e, px, py, w, h, st.highBetaOut);
  const aCryo = st && st.cryoIn && _portAnchor(e, px, py, w, h, st.cryoIn);
  const aAsh  = st && st.ashOut && _portAnchor(e, px, py, w, h, st.ashOut);
  const aBlk  = st && st.blanketIn && _portAnchor(e, px, py, w, h, st.blanketIn);
  const aTrit = st && st.tritiumOut && _portAnchor(e, px, py, w, h, st.tritiumOut);
  // Main outlet: steam on D-T, the ion stream on D-He3.
  const isDT = (e._fuelMode || 'dt') === 'dt';
  const outCol = isDT ? '#d8e0ff' : '#b478ff';
  const toRing = (a) => { const [x, y] = _portIn(a, 14*S); const an = Math.atan2(y - cy, x - cx); return [cx + Math.cos(an)*(R - 4*S), cy + Math.sin(an)*(R - 4*S)]; };

  // ── Shield pad (octagon) ──
  const pr = m*0.47;
  const octo = (r) => { ctx.beginPath(); for (let q = 0; q < 8; q++) { const a = Math.PI/8 + q*Math.PI/4; const X = cx + Math.cos(a)*r, Y = cy + Math.sin(a)*r; q ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); } ctx.closePath(); };
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.save(); ctx.translate(6*S, 8*S); octo(pr); ctx.fill(); ctx.restore();
  ctx.fillStyle = '#3a4048'; octo(pr); ctx.fill();
  ctx.strokeStyle = '#1a1e24'; ctx.lineWidth = 2*S; ctx.stroke();
  ctx.fillStyle = '#2c3138'; octo(pr*0.93); ctx.fill();
  ctx.strokeStyle = 'rgba(216,168,32,0.55)'; ctx.lineWidth = 3*S; ctx.setLineDash([10*S, 8*S]); octo(pr*0.965); ctx.stroke(); ctx.setLineDash([]);

  // ── Floor bloom ──
  if (gen || charging) {
    const pulse = gen ? 0.5 + 0.2*Math.sin(t*2.3) : 0.25 + 0.15*Math.sin(t*9);
    const fg = ctx.createRadialGradient(cx, cy, Rp*0.3, cx, cy, pr);
    fg.addColorStop(0, gen ? `rgba(120,160,255,${pulse*0.55})` : `rgba(255,200,80,${pulse*0.4})`);
    fg.addColorStop(0.55, gen ? `rgba(90,60,220,${pulse*0.25})` : `rgba(255,150,40,${pulse*0.15})`);
    fg.addColorStop(1, 'rgba(40,20,120,0)');
    ctx.fillStyle = fg; octo(pr*0.93); ctx.fill();
  }

  // ── Feed belt and outlet pipe ──
  if (aIn)  { const [ix, iy] = toRing(aIn);  const [x0, y0] = _portIn(aIn, 14*S);  _wfConveyor(x0, y0, ix, iy, S, t, gen, '#4a9ab0'); }
  if (aOut) { const [ox, oy] = toRing(aOut); const [x0, y0] = _portIn(aOut, 14*S); _wfPipe([[ox, oy], [x0, y0]], S, t, gen, isDT ? 'rgba(216,224,255,0.95)' : 'rgba(180,120,255,0.95)'); }
  if (aBlk) { const [ix, iy] = toRing(aBlk); const [x0, y0] = _portIn(aBlk, 14*S); _wfConveyor(x0, y0, ix, iy, S, t, gen && isDT && !!e._hasBlanket, '#c0a0ff'); }
  if (aTrit) { const [ix, iy] = toRing(aTrit); const [x0, y0] = _portIn(aTrit, 14*S); _wfPipe([[ix, iy], [x0, y0]], S, t, !!e._tritiumPipeOut, 'rgba(128,255,192,0.95)'); }

  // ── Cryo lines from the corners (liquid helium ring main) ──
  [[0.12, 0.12], [0.88, 0.12], [0.12, 0.88], [0.88, 0.88]].forEach(([fx, fy]) => {
    const x0 = px + w*fx, y0 = py + h*fy, an = Math.atan2(y0 - cy, x0 - cx);
    _wfPipe([[x0, y0], [cx + Math.cos(an)*R, cy + Math.sin(an)*R]], S, t, !!e._cryoRunning || cold, 'rgba(232,252,255,0.95)');
  });
  // LHe IN feed and HE ASH OUT return, from their stubs into the cryostat
  if (aCryo) { const [ix, iy] = toRing(aCryo); const [x0, y0] = _portIn(aCryo, 14*S); _wfPipe([[x0, y0], [ix, iy]], S, t, !!e._cryoRunning, 'rgba(232,252,255,0.95)'); }
  if (aAsh)  { const [ix, iy] = toRing(aAsh);  const [x0, y0] = _portIn(aAsh, 14*S);  _wfPipe([[ix, iy], [x0, y0]], S, t, !!e._ashPipeOut, 'rgba(240,184,255,0.95)'); }

  // ── Capacitor banks (corners) ──
  const cbw = w*0.15, cbh = h*0.15;
  const chargeT = charging ? chargeP : (gen ? 1 : 0);
  [[px + w*0.03, py + h*0.03], [px + w*0.82, py + h*0.03], [px + w*0.03, py + h*0.82], [px + w*0.82, py + h*0.82]].forEach(([bx, by], i) => {
    _wfShadow(bx, by, cbw, cbh, S, 3*S);
    ctx.fillStyle = '#3a4450'; ctx.strokeStyle = '#141a20'; ctx.lineWidth = S;
    ctx.beginPath(); ctx.roundRect(bx, by, cbw, cbh, 3*S); _fillMetalG(ctx); ctx.stroke();
    const nc = 3, nr = 2;
    for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++) {
      const ccx = bx + cbw*(c + 0.5)/nc, ccy = by + cbh*0.1 + cbh*0.62*(r + 0.5)/nr, cr = Math.min(cbw/nc, cbh*0.62/nr)*0.36;
      const g = ctx.createRadialGradient(ccx - cr*0.4, ccy - cr*0.4, 0.5, ccx, ccy, cr);
      g.addColorStop(0, '#e0e8f0'); g.addColorStop(1, '#5a6878');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ccx, ccy, cr, 0, Math.PI*2); _fillMetalG(ctx);
      const glow = charging ? (Math.sin(t*10 + i + c) > 0 ? '#ffd040' : '#6a5010') : (gen ? accent : '#2a3440');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(ccx, ccy, cr*0.35, 0, Math.PI*2); ctx.fill();
    }
    // charge bar
    const bx0 = bx + cbw*0.1, by0 = by + cbh*0.8, bw0 = cbw*0.8, bh0 = cbh*0.1;
    ctx.fillStyle = '#0c1014'; ctx.fillRect(bx0, by0, bw0, bh0);
    const fillv = gen ? 0.75 + 0.25*Math.sin(t*6 + i) : chargeT;
    ctx.fillStyle = charging ? '#ffc030' : (gen ? accent : '#2a3440');
    ctx.fillRect(bx0, by0, bw0*fillv, bh0);
  });

  // ── Field Core rack (render_field_core.js), in the clear strip between
  // the cryostat and the pad's edge: the bottom, or the right side when
  // the mid-face ports turn to the top and bottom ──
  if (typeof renderFieldCoreRack === 'function') {
    const len = m*0.3, th = m*0.05, off = R + m*0.012;
    if ((e._rotation || 0) % 2) renderFieldCoreRack(e, cx + off, cy - len/2, len, th, true, S, t);
    else renderFieldCoreRack(e, cx - len/2, cy + off, len, th, false, S, t);
  }

  // ── Neutral beam injectors (NW, SE) and RF launchers (NE, SW) ──
  const nbiR = R + 18*S*k;
  [Math.PI*1.25, Math.PI*0.25].forEach((a) => {
    const x0 = cx + Math.cos(a)*nbiR, y0 = cy + Math.sin(a)*nbiR;
    const x1 = cx + Math.cos(a)*(R - 6*S),  y1 = cy + Math.sin(a)*(R - 6*S);
    ctx.lineCap = 'butt';
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 17*S*k; ctx.beginPath(); ctx.moveTo(x0 + 5*S, y0 + 6*S); ctx.lineTo(x1 + 5*S, y1 + 6*S); ctx.stroke();
    ctx.strokeStyle = '#5a6470'; ctx.lineWidth = 15*S*k; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = '#9aa4b0'; ctx.lineWidth = 6*S*k; ctx.stroke();
    ctx.fillStyle = '#3a444e'; ctx.beginPath(); ctx.arc(x0, y0, 11*S*k, 0, Math.PI*2); _fillMetalG(ctx);
    ctx.strokeStyle = '#141a20'; ctx.lineWidth = S; ctx.stroke();
    if (gen) {
      ctx.fillStyle = `rgba(160,240,255,${0.5 + 0.4*Math.sin(t*8)})`; ctx.beginPath(); ctx.arc(x0, y0, 4*S*k, 0, Math.PI*2); ctx.fill();
    }
  });
  [Math.PI*1.75, Math.PI*0.75].forEach((a) => {
    const x0 = cx + Math.cos(a)*(R + 4*S*k), y0 = cy + Math.sin(a)*(R + 4*S*k);
    ctx.save(); ctx.translate(x0, y0); ctx.rotate(a);
    ctx.fillStyle = '#4a5260'; ctx.strokeStyle = '#141a20'; ctx.lineWidth = S;
    ctx.beginPath(); ctx.roundRect(-12*S*k, -14*S*k, 24*S*k, 28*S*k, 3*S); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = gen ? `rgba(255,120,220,${0.5 + 0.4*Math.sin(t*14)})` : '#6a5a70'; ctx.lineWidth = 1.5*S;
    for (let q = -2; q <= 2; q++) { ctx.beginPath(); ctx.moveTo(-8*S*k, q*5*S*k); ctx.lineTo(8*S*k, q*5*S*k); ctx.stroke(); }
    ctx.restore();
  });

  // ── Cryostat ──
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.arc(cx + 8*S, cy + 10*S, R, 0, Math.PI*2); ctx.fill();
  const cg = ctx.createRadialGradient(cx - R*0.35, cy - R*0.35, R*0.1, cx, cy, R);
  cg.addColorStop(0, '#7a8694'); cg.addColorStop(0.7, '#3a4450'); cg.addColorStop(1, '#1e242c');
  ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI*2); _fillMetalG(ctx);
  ctx.strokeStyle = '#8a96a4'; ctx.lineWidth = 2*S; ctx.stroke();
  // Frost on the cryostat skin while the magnets are held cold — thicker
  // the colder they are.
  if (cold) {
    const fa = Math.min(1, (20 - K) / 15);
    ctx.strokeStyle = `rgba(235,250,255,${(0.55*fa).toFixed(3)})`; ctx.lineWidth = 6*S*k;
    ctx.setLineDash([3*S, 4*S]); ctx.beginPath(); ctx.arc(cx, cy, R - 3*S, 0, Math.PI*2); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = `rgba(220,245,255,${(0.7*fa).toFixed(3)})`;
    for (let q = 0; q < 48; q++) { const a = q*2.399, rr = R*(0.72 + ((q*0.618) % 1)*0.26); ctx.fillRect(cx + Math.cos(a)*rr, cy + Math.sin(a)*rr, 1.5*S, 1.5*S); }
  }
  ctx.fillStyle = '#20262e';
  for (let q = 0; q < 36; q++) { const a = q*Math.PI/18; ctx.beginPath(); ctx.arc(cx + Math.cos(a)*(R - 5*S), cy + Math.sin(a)*(R - 5*S), 1.6*S, 0, Math.PI*2); ctx.fill(); }
  // diagnostic ports on the rim
  for (let q = 0; q < 8; q++) {
    const a = q*Math.PI/4 + Math.PI/8;
    ctx.save(); ctx.translate(cx + Math.cos(a)*(R - 14*S*k), cy + Math.sin(a)*(R - 14*S*k)); ctx.rotate(a);
    ctx.fillStyle = '#566270'; ctx.fillRect(-5*S*k, -4*S*k, 10*S*k, 8*S*k);
    ctx.fillStyle = gen ? (Math.sin(t*4 + q*1.3) > 0 ? '#80ffb0' : '#2a5a40') : (on ? '#ffb030' : '#302820');
    ctx.beginPath(); ctx.arc(0, 0, 1.6*S*k, 0, Math.PI*2); ctx.fill();
    ctx.restore();
  }
  // poloidal field coil rings
  ctx.strokeStyle = '#6a7684'; ctx.lineWidth = 3*S;
  [Rp + tw + 14*S*k, Rp - tw - 8*S*k].forEach(r => { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI*2); ctx.stroke(); });

  // ── Plasma torus: vacuum vessel channel ──
  ctx.strokeStyle = '#06080e'; ctx.lineWidth = tw*2;
  ctx.beginPath(); ctx.arc(cx, cy, Rp, 0, Math.PI*2); ctx.stroke();

  // ── Toroidal field coils (slim slabs across the vessel, seen from above) ──
  const NC = 16;
  const chase = gen ? (t*6) % NC : charging ? chargeP*NC : -1;
  for (let q = 0; q < NC; q++) {
    const a = q*Math.PI*2/NC;
    ctx.save(); ctx.translate(cx + Math.cos(a)*Rp, cy + Math.sin(a)*Rp); ctx.rotate(a);
    const cl = tw*2 + 22*S*k, cw = 6.5*S*k;
    const g = ctx.createLinearGradient(0, -cw/2, 0, cw/2);
    g.addColorStop(0, '#dce2ea'); g.addColorStop(0.5, '#8a96a4'); g.addColorStop(1, '#3a4450');
    ctx.fillStyle = g; ctx.strokeStyle = '#141a20'; ctx.lineWidth = S;
    ctx.beginPath(); ctx.roundRect(-cl/2, -cw/2, cl, cw, cw*0.4); _fillMetalG(ctx); ctx.stroke();
    let col = '#b87040';
    if (gen) {
      const d = Math.min(Math.abs(q - chase), NC - Math.abs(q - chase));
      col = `rgba(${d < 1.5 ? '220,250,255' : '90,200,255'},${d < 1.5 ? 1 : 0.5 + 0.3*Math.sin(t*4 - q*0.4)})`;
    } else if (charging) col = q <= chase ? '#ffd040' : '#5a4418';
    ctx.fillStyle = col;
    ctx.fillRect(-cl/2 + 4*S, -1*S*k, cl - 8*S, 2*S*k);
    ctx.restore();
  }

  // ── Plasma (drawn over the coils, additive, so it shines between and
  // through them) ──
  if (gen) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // bloom
    ctx.strokeStyle = `rgba(90,140,255,${0.18 + 0.08*Math.sin(t*2.4)})`; ctx.lineWidth = tw*3.4;
    ctx.beginPath(); ctx.arc(cx, cy, Rp, 0, Math.PI*2); ctx.stroke();
    ctx.strokeStyle = `rgba(150,110,255,${0.22 + 0.1*Math.sin(t*3.1 + 1)})`; ctx.lineWidth = tw*2;
    ctx.beginPath(); ctx.arc(cx, cy, Rp, 0, Math.PI*2); ctx.stroke();
    // three helical strands braided round the torus, twisting as they spin
    const N = 120, twists = 7;
    [[195, 0], [265, 2.094], [300, 4.189]].forEach(([hue, ph], si) => {
      ctx.beginPath();
      for (let q = 0; q <= N; q++) {
        const a = q*Math.PI*2/N;
        const r = Rp + tw*0.7*Math.sin(a*twists + ph - t*(3 + si*0.4));
        const X = cx + Math.cos(a + t*0.35)*r, Y = cy + Math.sin(a + t*0.35)*r;
        q ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y);
      }
      ctx.strokeStyle = `hsla(${hue},100%,72%,0.75)`; ctx.lineWidth = 3*S*k;
      ctx.stroke();
      ctx.strokeStyle = `hsla(${hue},100%,60%,0.25)`; ctx.lineWidth = 8*S*k;
      ctx.stroke();
    });
    // white-hot core filament
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2*S*k;
    ctx.setLineDash([22*S*k, 12*S*k]); ctx.lineDashOffset = -t*120*S;
    ctx.beginPath(); ctx.arc(cx, cy, Rp, 0, Math.PI*2); ctx.stroke();
    ctx.setLineDash([]); ctx.lineDashOffset = 0;
    // ions streaking round with trails
    for (let q = 0; q < 22; q++) {
      const sp = 1.4 + (q % 5)*0.35;
      const a = t*sp + q*2.39;
      const r = Rp + tw*0.55*Math.sin(q*1.7 + t*2);
      const g = ctx.createLinearGradient(cx + Math.cos(a - 0.35)*r, cy + Math.sin(a - 0.35)*r, cx + Math.cos(a)*r, cy + Math.sin(a)*r);
      g.addColorStop(0, 'rgba(160,220,255,0)'); g.addColorStop(1, 'rgba(235,250,255,0.95)');
      ctx.strokeStyle = g; ctx.lineWidth = 1.8*S*k;
      ctx.beginPath(); ctx.arc(cx, cy, r, a - 0.35, a); ctx.stroke();
    }
    // hot spot + lens flare
    const hs = t*1.1, hx = cx + Math.cos(hs)*Rp, hy = cy + Math.sin(hs)*Rp, fl = 0.7 + 0.3*Math.sin(t*7);
    const hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, tw*2.4);
    hg.addColorStop(0, `rgba(255,255,255,${0.9*fl})`); hg.addColorStop(0.3, `rgba(170,210,255,${0.5*fl})`); hg.addColorStop(1, 'rgba(120,120,255,0)');
    ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(hx, hy, tw*2.4, 0, Math.PI*2); ctx.fill();
    ctx.strokeStyle = `rgba(220,240,255,${0.55*fl})`; ctx.lineWidth = 1.2*S;
    ctx.beginPath(); ctx.moveTo(hx - tw*3.2, hy); ctx.lineTo(hx + tw*3.2, hy); ctx.moveTo(hx, hy - tw*3.2); ctx.lineTo(hx, hy + tw*3.2); ctx.stroke();
    ctx.restore();
  } else if (charging) {
    _fusionChargeFx(() => { ctx.beginPath(); ctx.arc(cx, cy, Rp, 0, Math.PI*2); }, cx, cy, Rp, R, t, chargeP);
  } else if (on) {
    ctx.strokeStyle = 'rgba(64,120,180,0.35)'; ctx.lineWidth = 6*S*k;
    ctx.beginPath(); ctx.arc(cx, cy, Rp, 0, Math.PI*2); ctx.stroke();
  }

  // ── Central solenoid ──
  const cs = Rp*0.42;
  const sg = ctx.createRadialGradient(cx - cs*0.4, cy - cs*0.4, 1, cx, cy, cs);
  sg.addColorStop(0, '#e8eef4'); sg.addColorStop(1, '#4a5664');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(cx, cy, cs, 0, Math.PI*2); _fillMetalG(ctx);
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(gen ? t*0.8 : 0);
  ctx.strokeStyle = 'rgba(30,40,50,0.45)'; ctx.lineWidth = S;
  for (let q = 0; q < 16; q++) { ctx.rotate(Math.PI/8); ctx.beginPath(); ctx.moveTo(cs*0.35, 0); ctx.lineTo(cs*0.95, 0); ctx.stroke(); }
  ctx.restore();
  if (gen) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-t*1.6);
    ctx.strokeStyle = 'rgba(160,230,255,0.75)'; ctx.lineWidth = 1.6*S;
    for (let q = 0; q < 6; q++) { ctx.beginPath(); ctx.arc(0, 0, cs*0.7, q*Math.PI/3, q*Math.PI/3 + 0.6); ctx.stroke(); }
    ctx.restore();
  }
  const coreA = gen ? 0.7 + 0.3*Math.sin(t*5) : 1;
  ctx.fillStyle = gen ? `rgba(160,230,255,${coreA})` : (charging ? '#ffd040' : '#2a3440');
  ctx.beginPath(); ctx.arc(cx, cy, cs*0.3, 0, Math.PI*2); _fillMetalG(ctx);

  if (gen) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // solenoid energy spokes flickering out to the torus
    for (let q = 0; q < 6; q++) {
      if (Math.sin(t*9 + q*2.7) < 0.55) continue;
      const a = q*Math.PI/3 + t*0.5;
      ctx.strokeStyle = 'rgba(150,220,255,0.55)'; ctx.lineWidth = 1.5*S*k;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a)*cs*0.3, cy + Math.sin(a)*cs*0.3); ctx.lineTo(cx + Math.cos(a)*(Rp - tw), cy + Math.sin(a)*(Rp - tw)); ctx.stroke();
    }
    // magnetic shock rings rolling outward
    for (let q = 0; q < 2; q++) {
      const p = ((t/2.6) + q*0.5) % 1;
      const r = Rp + tw + p*(R*1.22 - Rp - tw);
      ctx.strokeStyle = `rgba(140,190,255,${0.55*(1 - p)*(1 - p)})`; ctx.lineWidth = (7 - 5*p)*S*k;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI*2); ctx.stroke();
    }
    // counter-rotating field lines
    ctx.lineWidth = S;
    [Rp + tw + 6*S*k, Rp - tw - 3*S*k].forEach((r, i) => {
      ctx.strokeStyle = `rgba(120,200,255,${0.35 + 0.2*Math.sin(t*3 + i)})`;
      ctx.setLineDash([8*S*k, 10*S*k]); ctx.lineDashOffset = (i ? 1 : -1)*t*50*S;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI*2); ctx.stroke();
    });
    ctx.setLineDash([]); ctx.lineDashOffset = 0;
    // neutral beams firing into the plasma
    [Math.PI*1.25, Math.PI*0.25].forEach((a) => {
      const x0 = cx + Math.cos(a)*nbiR, y0 = cy + Math.sin(a)*nbiR;
      ctx.strokeStyle = 'rgba(160,240,255,0.85)'; ctx.lineWidth = 2*S*k;
      ctx.setLineDash([6*S*k, 7*S*k]); ctx.lineDashOffset = -t*80*S;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(cx + Math.cos(a)*Rp, cy + Math.sin(a)*Rp); ctx.stroke();
      ctx.setLineDash([]); ctx.lineDashOffset = 0;
    });
    // lightning between the coils and the plasma
    for (let i = 0; i < 6; i++) {
      const seed = Math.floor(t*9 + i*37);
      if (seed % 3 !== 0) continue;
      const rnd = (n) => { const x = Math.sin(seed*12.9898 + n*78.233)*43758.5453; return x - Math.floor(x); };
      const a0 = rnd(1)*Math.PI*2, a1 = a0 + (rnd(2) - 0.5)*0.7;
      const r0 = Rp + tw*0.6, r1 = R - 3*S;
      let x = cx + Math.cos(a0)*r0, y = cy + Math.sin(a0)*r0;
      const x1 = cx + Math.cos(a1)*r1, y1 = cy + Math.sin(a1)*r1;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let s = 1; s <= 5; s++) {
        const f = s/5;
        const jx = s < 5 ? (rnd(3 + s) - 0.5)*14*S*k : 0, jy = s < 5 ? (rnd(9 + s) - 0.5)*14*S*k : 0;
        ctx.lineTo(cx + Math.cos(a0 + (a1 - a0)*f)*(r0 + (r1 - r0)*f) + jx, cy + Math.sin(a0 + (a1 - a0)*f)*(r0 + (r1 - r0)*f) + jy);
      }
      ctx.strokeStyle = 'rgba(120,180,255,0.35)'; ctx.lineWidth = 5*S; ctx.stroke();
      ctx.strokeStyle = 'rgba(230,248,255,0.95)'; ctx.lineWidth = 1.4*S; ctx.stroke();
    }
    ctx.restore();
  } else if (charging) {
    // startup sparks jumping between neighbouring coils
    const seed = Math.floor(t*14);
    if (seed % 2 === 0) {
      const q = seed % NC, a0 = q*Math.PI*2/NC, a1 = (q + 1)*Math.PI*2/NC, r = Rp + tw + 10*S*k;
      ctx.strokeStyle = 'rgba(255,220,120,0.9)'; ctx.lineWidth = 1.3*S;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a0)*r, cy + Math.sin(a0)*r);
      ctx.lineTo(cx + Math.cos((a0 + a1)/2)*(r + 8*S), cy + Math.sin((a0 + a1)/2)*(r + 8*S));
      ctx.lineTo(cx + Math.cos(a1)*r, cy + Math.sin(a1)*r); ctx.stroke();
    }
  }

  // ── Field Core field: layered per live core, burst on install (render_field_core.js) ──
  if (typeof renderFieldCoreAura === 'function')
    renderFieldCoreAura(e, cx, cy, R, (sign, extra) => { ctx.beginPath(); ctx.arc(cx, cy, Math.max(1, Rp + sign*(tw + extra)), 0, Math.PI*2); }, S, k, t);

  // ── Ignition: the flash as the surge completes and the plasma lights ──
  if (igniteP >= 0) _fusionIgniteFx(() => { ctx.beginPath(); ctx.arc(cx, cy, Rp, 0, Math.PI*2); }, cx, cy, Rp, R, t, igniteP, '140,190,255');

  if (aIn)  _portBelt(aIn,  S, t, { belt: '#70f0ff', label: 'PELLETS IN', on: !!e._hasPlasma, out: false });
  if (aOut) _portPipe(aOut, S, t, { fluid: outCol, label: isDT ? 'STEAM OUT' : 'ION OUT', on: gen, out: true, flow: gen });
  if (aBlk) _portBelt(aBlk, S, t, { belt: '#c0a0ff', label: 'Li COMPOUND IN', on: !!e._hasBlanket, out: false });
  if (aTrit) _portPipe(aTrit, S, t, { fluid: '#80ffc0', label: 'TRITIUM OUT', on: !!e._tritiumPipeOut, out: true, flow: !!e._tritiumPipeOut });
  if (aCryo) _portPipe(aCryo, S, t, { fluid: '#e8fcff', label: 'LHe IN',    on: !!e._cryoLinked, out: false, flow: !!e._cryoRunning });
  if (aAsh)  _portPipe(aAsh,  S, t, { fluid: '#f0b8ff', label: 'HE ASH OUT', on: !!e._ashPipeOut, out: true, flow: !!e._ashPipeOut });

  // ── Quench: helium blasting out of the relief vent ──
  if (venting) {
    const p = 1 - e._quenchVent / 4;                    // 0 → 1 over the plume
    const vx = cx + R*0.7, vy = cy - R*0.7;
    // A narrow, fast jet that widens into cold vapour: soft radial puffs
    // (no hard-edged discs), capped in size so a big reactor doesn't throw
    // a giant white blob over its neighbours. Cold gas hugs the ground, so
    // the puffs also sag as they age.
    const kk = Math.min(k, 1.6);
    ctx.save();
    // Hot-cold jet core right at the nozzle.
    const jl = (30 + 30*Math.sin(t*22))*S*kk*(1 - p*0.7);
    const jg = ctx.createLinearGradient(vx, vy, vx + jl*0.7, vy - jl*0.7);
    jg.addColorStop(0, 'rgba(220,245,255,0.85)'); jg.addColorStop(1, 'rgba(180,225,255,0)');
    ctx.strokeStyle = jg; ctx.lineWidth = 3.2*S*kk; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(vx, vy); ctx.lineTo(vx + jl*0.7, vy - jl*0.7); ctx.stroke();
    for (let q = 0; q < 16; q++) {
      const ph = (p*1.6 + q/16) % 1;
      const a = -Math.PI/4 + Math.sin(q*3.1)*0.35 + Math.sin(t*3 + q)*0.08;
      const dist = ph*46*S*kk;
      const x = vx + Math.cos(a)*dist + Math.sin(q*1.9)*ph*6*S*kk;
      const y = vy + Math.sin(a)*dist + ph*ph*16*S*kk;
      const r = (4 + ph*21)*S*kk;
      const al = Math.min(1, ph*7)*(1 - ph)*(1 - p*0.55)*0.75;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(235,248,255,${al.toFixed(3)})`);
      g.addColorStop(0.5, `rgba(190,225,245,${(al*0.45).toFixed(3)})`);
      g.addColorStop(1, 'rgba(170,210,235,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI*2); ctx.fill();
    }
    ctx.restore();
  }

  _wfPlate('FUSION REACTOR', cx, py + h*0.03, S, accent, on);
  const plate = venting ? 'MAGNET QUENCH'
              : igniteP >= 0 && igniteP < 0.6 ? 'IGNITION'
              : charging ? `MAGNETS CHARGING ${Math.round(chargeP*100)}%`
              : e._started && K !== undefined && K > 4.6 ? `MAGNETS WARMING ${K.toFixed(1)} K`
              : !e._started && K !== undefined && !e._magnetsReady ? (K > 5 ? `COOLING DOWN ${K < 20 ? K.toFixed(1) : Math.round(K)} K` : 'FILLING HELIUM')
              : isDT ? (gen ? `D-T · STEAM ${e._steamOutput || 0}` : 'D-T · IDLE')
              : `D-He3 · ION STREAM ${Math.round(hbFill*100)}%`;
  const plateCol = venting || (e._started && K > 6) ? '#ff5040' : igniteP >= 0 && igniteP < 0.6 ? '#ffffff' : charging ? '#ffd040' : (!e._started && K !== undefined) ? '#b8f0ff' : accent;
  _wfPlate(plate, cx, py + h*0.97, S, plateCol, on);
  _wfLamp(cx + 70*S, py + h*0.03, S, t, gen ? accent : (on ? '#ffb030' : '#ff4040'), true);
  ctx.restore();
}

function renderMHDDeceleratorRing(e, px, py, t) {
  if (FusionArt.ok(e, 'mhd', 38, 14)) return _mhdArt(e, px, py, t);   // rendered (end of render_advanced_fusion.js)
  // Linear MHD channel on a concrete compound: a ringed inlet nozzle with a
  // turbo pump, then the plasma channel seen through its viewport strip,
  // wound with copper magnet coils on bolted clamps, cooled by a twin helium
  // header. Copper busways on porcelain standoffs take the current up to
  // chopper cabinets and an inverter hall with its switchyard, and the
  // bottom band holds the cryo plant, the radiator deck and a harmonic
  // filter yard; the ribbed diffuser glows at the far end. Drawn in
  // its unrotated frame, then rotated/mirrored so the inlet always faces the
  // ION IN stub (MHDDeceleratorRingSystem.getStubs, same axis row).
  const def = EntityDefs[T.MHDRING];
  const rot = e._rotation || 0;
  const w = (e.width || def.width) * TILE, h = (e.height || def.height) * TILE;
  const L = (rot % 2) ? h : w, B = (rot % 2) ? w : h;   // unrotated length / breadth
  const on  = e.powered;
  const gen = !!e._generating;
  const S = TILE / 40;
  const k = B / (4*TILE);                              // cross-section scale, 1 at the old 12×4
  const accent = '#60d0ff';
  const D = Math.floor(B / TILE / 2)*TILE + TILE/2;    // duct axis on the stub row
  ctx.save();

  ctx.save();
  if (rot === 1)      { ctx.translate(px + w, py); ctx.rotate(Math.PI/2); }
  else if (rot === 2) { ctx.translate(px + w, py); ctx.scale(-1, 1); }
  else if (rot === 3) { ctx.translate(px, py + h); ctx.rotate(-Math.PI/2); }
  else                { ctx.translate(px, py); }

  // Detail drawn with the plant kit in render_advanced_fusion.js (_afr*),
  // at U = 1.92 px on the 38×14 ring, scaled with the cross-section.
  const U = 0.55 * S * k;
  const TAU = Math.PI * 2;
  const d0 = 44*S*k, d1 = L - 44*S*k, dr = 31*U;
  const busY0 = D - 72*U, busY1 = D + 72*U;
  // The old 12×4 ring has no room for the lower bus and the bottom band,
  // so only the resized ring carries them.
  const wide = k > 1.3;
  const lhe = 'rgba(220,245,255,0.95)';
  const cryoA = D + 58*U, cryoB = D + 65*U;
  const busX0 = 90*S*Math.min(1.4, k), busX1 = L - 80*S*Math.min(1.4, k);
  const span = d1 - d0, nM = Math.max(9, Math.round(span / (30*U))), pitch = span / nM, mw = pitch * 0.44;
  const mTop = D - 54*U, mH = 108*U;
  const modX = (q) => d0 + pitch*(q + 0.5);

  // ── Compound slab ──
  _afrSlab(3*U, 3*U, L - 6*U, B - 6*U, U, 5);

  // ── Top band: control building, chopper cabinets, inverter yard ──
  const tb0 = 10*U, tb1 = busY0 - 12*U;
  if (tb1 - tb0 > 20*U) {
    _afrRoof(12*U, tb0, L*0.15, tb1 - tb0, U, t, {
      skylights: [[0.08, 0.18, 0.5, 0.3]], glow: on ? 'rgba(150,215,255,0.28)' : null,
      units: [[0.75, 0.32, 0.42]], vents: [[0.12, 0.8], [0.3, 0.8], [0.48, 0.8], [0.75, 0.82]],
      windows: true, lit: on, spin: on });
    // chopper cabinets feeding the top bus, one each side of the name plate
    const cw = 46*U, ch = (tb1 - tb0) * 0.66;
    for (const off of [-75*U, 75*U]) {
      const cx0 = L/2 + off - cw/2;
      if (cx0 < L*0.16 || cx0 + cw > L*0.71 - 4*U) continue;
      ctx.strokeStyle = '#2a180a'; ctx.lineWidth = 3.4*U; ctx.beginPath(); ctx.moveTo(cx0 + cw/2, tb0 + ch); ctx.lineTo(cx0 + cw/2, busY0); ctx.stroke();
      ctx.strokeStyle = gen ? '#f0a040' : '#9a6a3a'; ctx.lineWidth = 2*U; ctx.stroke();
      _afrRoof(cx0, tb0, cw, ch, U, t, { units: [[0.5, 0.42, 0.62]], windows: true, lit: on, spin: on, wallH: 5*U });
    }
    // inverter hall and switchyard
    const ix0 = L*0.71, ix1 = L - 12*U, iw = ix1 - ix0, ih = tb1 - tb0;
    _afrRoof(ix0, tb0, iw*0.48, ih, U, t, {
      skylights: [[0.1, 0.16, 0.8, 0.22]], glow: gen ? 'rgba(180,240,255,0.3)' : null,
      units: [[0.3, 0.66, 0.36], [0.72, 0.66, 0.36]], windows: true, lit: on, spin: on });
    const yx = ix0 + iw*0.52, yw = iw*0.48;
    _afrGrate(yx, tb0, yw, ih, U);
    ctx.strokeStyle = '#a0a6ae'; ctx.lineWidth = 1*U; ctx.setLineDash([3*U, 2*U]); ctx.strokeRect(yx + 1*U, tb0 + 1*U, yw - 2*U, ih - 2*U); ctx.setLineDash([]);
    for (let q = 0; q < 2; q++) {                       // transformers
      const tw = yw*0.3, th = ih*0.36, tx = yx + yw*(0.06 + q*0.34), ty = tb0 + ih*0.08;
      ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.fillRect(tx + 4*U, ty + 5*U, tw, th);
      ctx.fillStyle = '#4a5a50'; ctx.fillRect(tx, ty, tw, th);
      ctx.lineWidth = 0.9*U;
      for (let fx = tx + 2*U; fx < tx + tw - 1*U; fx += 2*U) { ctx.strokeStyle = (fx - tx) % (4*U) < 2*U ? '#70847a' : '#26302a'; ctx.beginPath(); ctx.moveTo(fx, ty + 2*U); ctx.lineTo(fx, ty + th*0.28); ctx.moveTo(fx, ty + th*0.72); ctx.lineTo(fx, ty + th - 2*U); ctx.stroke(); }
      const tg = ctx.createLinearGradient(tx, ty, tx + tw, ty + th);
      tg.addColorStop(0, '#94aa9e'); tg.addColorStop(1, '#3e4c44');
      ctx.fillStyle = tg; ctx.fillRect(tx + 1.5*U, ty + th*0.3, tw - 3*U, th*0.4);
      for (let b = 0; b < 3; b++) {
        const bx = tx + tw*(0.25 + b*0.25), by = ty + th*0.5;
        ctx.fillStyle = '#c8925e'; ctx.beginPath(); ctx.arc(bx, by, 2.8*U, 0, TAU); ctx.fill();
        ctx.fillStyle = '#7a4a2e'; ctx.beginPath(); ctx.arc(bx, by, 1.6*U, 0, TAU); ctx.fill();
      }
      ctx.strokeStyle = '#14181c'; ctx.lineWidth = 1*U; ctx.strokeRect(tx, ty, tw, th);
    }
    for (let q = 0; q < 3; q++) {                       // insulator strings
      const sx = yx + yw*(0.18 + q*0.3), sy0 = tb0 + ih*0.56, sy1 = tb1 - 6*U;
      ctx.strokeStyle = '#3a3f46'; ctx.lineWidth = 1.2*U; ctx.beginPath(); ctx.moveTo(sx, sy0); ctx.lineTo(sx, sy1); ctx.stroke();
      for (let y = sy0 + 2*U; y < sy1; y += 3.4*U) {
        ctx.fillStyle = '#d4d8cc'; ctx.beginPath(); ctx.ellipse(sx, y, 3.2*U, 1.4*U, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(sx + 0.6*U, y + 0.6*U, 2.4*U, 0.8*U, 0, 0, TAU); ctx.fill();
      }
      if (gen && Math.sin(t*9 + q*2) > 0.85) {
        ctx.strokeStyle = 'rgba(200,240,255,0.95)'; ctx.lineWidth = 1.2*U;
        ctx.beginPath(); ctx.moveTo(sx, sy0 - 1*U); ctx.lineTo(sx + 4*U, sy0 - 5*U); ctx.lineTo(sx - 1*U, sy0 - 9*U); ctx.stroke();
      }
    }
    ctx.fillStyle = gen ? '#60ff90' : (on ? '#ffb030' : '#ff4040');
    ctx.beginPath(); ctx.arc(yx + yw - 6*U, tb1 - 6*U, 2.4*U, 0, TAU); ctx.fill();
  }

  // ── Bottom band: cryo plant, radiators, harmonic filter yard ──
  const bb0 = busY1 + 12*U, bb1 = B - 10*U;
  if (wide && bb1 - bb0 > 20*U) {
    const bh = bb1 - bb0;
    // cryo plant: compressor hall, cold box, two dewars
    const cpx = 12*U, cpw = L*0.19;
    _afrRoof(cpx, bb0, cpw*0.42, bh, U, t, { units: [[0.5, 0.36, 0.5]], vents: [[0.25, 0.8], [0.75, 0.8]], windows: true, lit: on, spin: on });
    {
      const bx = cpx + cpw*0.46, bw = cpw*0.12, by = bb0 + 2*U, bhh = bh - 4*U;
      ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.fillRect(bx + 4*U, by + 5*U, bw, bhh);
      const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      g.addColorStop(0, '#f4f8fa'); g.addColorStop(1, '#7e8e9a');
      ctx.fillStyle = g; _fillRectMetalG(ctx, bx, by, bw, bhh);
      ctx.strokeStyle = 'rgba(40,52,62,0.35)'; ctx.lineWidth = 0.7*U; ctx.beginPath();
      for (let q = 1; q < 4; q++) { ctx.moveTo(bx, by + bhh*q/4); ctx.lineTo(bx + bw, by + bhh*q/4); }
      ctx.stroke();
      ctx.strokeStyle = '#14181c'; ctx.lineWidth = 1*U; ctx.strokeRect(bx, by, bw, bhh);
      _afrVessel(bx + bw/2, by + bhh*0.25, bw*0.3, U, { bolts: 8, nozzle: false, frost: on ? 0.5 : 0 });
    }
    const dr2 = Math.min(bh*0.36, cpw*0.11);
    _afrSphere(cpx + cpw*0.72, bb0 + bh*0.5, dr2, U, t, { legs: 6, label: 'LHe', stairAt: 0.8, frost: on ? 0.6 : 0 });
    _afrSphere(cpx + cpw*0.9, bb0 + bh*0.5, dr2, U, t, { legs: 6, label: 'LHe', stairAt: 2.6, frost: on ? 0.6 : 0 });
    // radiator deck, warm while it runs
    const rx0 = L*0.22, rx1 = L*0.62;
    _afrFanDeck(rx0, bb0, rx1 - rx0, bh, U, t, gen, Math.max(3, Math.round((rx1 - rx0) / (bh*1.05))), 6);
    if (gen) {
      ctx.fillStyle = `rgba(255,140,60,${(0.1 + 0.04*Math.sin(t*2)).toFixed(3)})`; ctx.fillRect(rx0, bb0, rx1 - rx0, bh);
      ctx.strokeStyle = 'rgba(255,150,80,0.55)'; ctx.lineWidth = 1*U; ctx.strokeRect(rx0 + 1*U, bb0 + 1*U, rx1 - rx0 - 2*U, bh - 2*U);
    }
    // harmonic filter yard: air-core reactors and capacitor racks
    const fx0 = L*0.64, fx1 = L - 12*U, fw = fx1 - fx0;
    _afrGrate(fx0, bb0, fw, bh, U);
    ctx.strokeStyle = '#a0a6ae'; ctx.lineWidth = 1*U; ctx.setLineDash([3*U, 2*U]); ctx.strokeRect(fx0 + 1*U, bb0 + 1*U, fw - 2*U, bh - 2*U); ctx.setLineDash([]);
    const rr = Math.min(bh*0.36, fw*0.07);
    for (let q = 0; q < 3; q++) {
      const ax = fx0 + fw*0.08 + q*rr*2.5, ay = bb0 + bh/2;
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.arc(ax + 3*U, ay + 4*U, rr, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#2a2e34'; ctx.lineWidth = rr*0.42; ctx.beginPath(); ctx.arc(ax, ay, rr*0.78, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#7a8a7e'; ctx.lineWidth = rr*0.36; ctx.stroke();
      ctx.strokeStyle = 'rgba(20,26,22,0.55)'; ctx.lineWidth = 0.6*U;
      for (const f of [0.66, 0.78, 0.9]) { ctx.beginPath(); ctx.arc(ax, ay, rr*f, 0, TAU); ctx.stroke(); }
      ctx.strokeStyle = '#c8cccf'; ctx.lineWidth = 1.2*U;
      for (let s = 0; s < 8; s++) { const a = s*TAU/8; ctx.beginPath(); ctx.moveTo(ax + Math.cos(a)*rr*0.58, ay + Math.sin(a)*rr*0.58); ctx.lineTo(ax + Math.cos(a)*rr, ay + Math.sin(a)*rr); ctx.stroke(); }
      ctx.fillStyle = '#4a5058'; ctx.beginPath(); ctx.arc(ax, ay, rr*0.22, 0, TAU); ctx.fill();
    }
    const cx0 = fx0 + fw*0.08 + 3*rr*2.5 - rr*0.6, cr = Math.min(bh*0.13, 6*U);
    for (let row = 0; row < 2; row++) {
      const cy0 = bb0 + bh*(0.3 + row*0.4);
      ctx.fillStyle = '#23282e'; _fillRectMetalG(ctx, cx0, cy0 - cr*1.4, fx1 - 6*U - cx0, cr*2.8);
      for (let x = cx0 + cr*1.5; x < fx1 - 6*U - cr; x += cr*2.6) {
        const cg = ctx.createRadialGradient(x - cr*0.4, cy0 - cr*0.4, 0.3*U, x, cy0, cr);
        cg.addColorStop(0, '#eef2f6'); cg.addColorStop(1, '#5e6674');
        ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(x, cy0, cr, 0, TAU); _fillMetalG(ctx);
        ctx.fillStyle = '#7a4a2e'; ctx.beginPath(); ctx.arc(x, cy0, cr*0.32, 0, TAU); ctx.fill();
      }
    }
  }

  // ── Cryo header: twin helium lines along the magnets, fed from the plant ──
  {
    const feedX = Math.min(busX0 - 14*U, d0 - 10*U);
    const top = wide ? bb0 : B;
    if (wide) {
      _afrPipe([[feedX, top], [feedX, cryoA], [d1 - 6*U, cryoA]], U, t, on, lhe, 2.2, { flangeStep: 70*U });
      _afrPipe([[feedX + 7*U, top], [feedX + 7*U, cryoB], [d1 - 6*U, cryoB]], U, t, on, lhe, 2.2, { flangeStep: 70*U });
    } else {
      _afrPipe([[d0, cryoA], [d1 - 6*U, cryoA]], U, t, on, lhe, 2, { flangeStep: 70*U });
    }
    for (let q = 1; q < nM; q += 2) _afrPipe([[modX(q), cryoA], [modX(q), mTop + mH - 4*U]], U, t, false, null, 1.4);
  }

  // ── Electrode busways on porcelain standoffs ──
  (wide ? [busY0, busY1] : [busY0]).forEach((by) => {
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(busX0 + 3*U, by - 5*U + 4*U, busX1 - busX0, 10*U);
    for (let x = busX0 + 12*U; x < busX1; x += 44*U) {
      ctx.fillStyle = '#d4d8cc'; ctx.beginPath(); ctx.arc(x, by, 7*U, 0, TAU); _fillMetalG(ctx);
      ctx.strokeStyle = '#8a8e84'; ctx.lineWidth = 0.7*U; ctx.beginPath(); ctx.arc(x, by, 5*U, 0, TAU); ctx.moveTo(x + 7*U, by); ctx.arc(x, by, 7*U, 0, TAU); ctx.stroke();
    }
    const g = ctx.createLinearGradient(0, by - 5*U, 0, by + 5*U);
    g.addColorStop(0, gen ? '#b07040' : '#8a5a30'); g.addColorStop(0.35, gen ? '#ffc078' : '#e0a868'); g.addColorStop(1, '#5a3418');
    ctx.fillStyle = g; ctx.fillRect(busX0, by - 4*U, busX1 - busX0, 8*U);
    ctx.strokeStyle = '#2a180a'; ctx.lineWidth = 0.9*U; ctx.strokeRect(busX0, by - 4*U, busX1 - busX0, 8*U);
    ctx.fillStyle = '#2a180a';
    for (let x = busX0 + 30*U; x < busX1; x += 60*U) ctx.fillRect(x - 1*U, by - 4*U, 2*U, 8*U);   // bolted joints
    if (gen) {
      ctx.strokeStyle = 'rgba(255,240,160,0.95)'; ctx.lineWidth = 2*U;
      ctx.setLineDash([6*U, 8*U]); ctx.lineDashOffset = -t*50*U;
      ctx.beginPath(); ctx.moveTo(busX0, by); ctx.lineTo(busX1, by); ctx.stroke();
      ctx.setLineDash([]); ctx.lineDashOffset = 0;
    }
  });
  // ── The channel: vessel with a viewport strip on the plasma ──
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(d0 + 5*U, D - dr + 7*U, span, dr*2);
  const dg = ctx.createLinearGradient(0, D - dr, 0, D + dr);
  dg.addColorStop(0, '#4a5460'); dg.addColorStop(0.35, '#b8c2cc'); dg.addColorStop(1, '#20262e');
  ctx.fillStyle = dg; _fillRectMetalG(ctx, d0, D - dr, span, dr*2);
  ctx.strokeStyle = '#141a20'; ctx.lineWidth = 1*U; ctx.strokeRect(d0, D - dr, span, dr*2);
  const sh = dr*1.1, sy0 = D - sh/2;
  ctx.fillStyle = '#2a3038'; _fillRectMetalG(ctx, d0 + 3*U, sy0 - 2*U, span - 6*U, sh + 4*U);
  ctx.fillStyle = '#060a10'; _fillRectMetalG(ctx, d0 + 4*U, sy0, span - 8*U, sh);
  if (gen) {
    const pg = ctx.createLinearGradient(0, sy0, 0, sy0 + sh);
    pg.addColorStop(0, 'rgba(80,180,255,0.55)'); pg.addColorStop(0.5, 'rgba(225,250,255,0.95)'); pg.addColorStop(1, 'rgba(80,180,255,0.55)');
    ctx.fillStyle = pg; ctx.fillRect(d0 + 4*U, sy0, span - 8*U, sh);
    ctx.save(); ctx.beginPath(); ctx.rect(d0 + 4*U, sy0, span - 8*U, sh); ctx.clip();
    for (let q = 0; q < 9; q++) {
      const p = (t*0.45 + q/9) % 1, x = d0 + p*span, r = 26*S*Math.min(k, 1.6);
      const bg = ctx.createRadialGradient(x, D, 0, x, D, r);
      bg.addColorStop(0, `rgba(255,255,255,${(0.9 - p*0.5).toFixed(3)})`); bg.addColorStop(1, 'rgba(120,210,255,0)');
      ctx.fillStyle = bg; ctx.fillRect(x - r, sy0, r*2, sh);
    }
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(d0 + 4*U, sy0 + 1*U, span - 8*U, sh*0.18);   // glass glint

  // ── Magnet coils wound along the channel ──
  // Copper winding packs taller than the duct, each held by a bolted steel
  // clamp across it, with the field pulsing down the line while it runs;
  // every other coil has its current leads to the busways.
  for (let q = 0; q < nM; q++) {                         // current leads first, the coils cover their ends
    if (q % 2) continue;
    const mx = modX(q);
    ctx.lineCap = 'butt';
    for (const [y0, y1] of [[mTop, busY0], ...(wide ? [[mTop + mH, busY1]] : [])]) {
      ctx.strokeStyle = '#2a180a'; ctx.lineWidth = 4*U; ctx.beginPath(); ctx.moveTo(mx, y0); ctx.lineTo(mx, y1); ctx.stroke();
      ctx.strokeStyle = gen ? '#f0a040' : '#9a6a3a'; ctx.lineWidth = 2.4*U; ctx.stroke();
    }
  }
  for (let q = 0; q < nM; q++) {
    const mx = modX(q), x = mx - mw/2;
    ctx.fillStyle = 'rgba(0,0,0,0.34)'; ctx.beginPath(); ctx.roundRect(x + 5*U, mTop + 7*U, mw, mH, 5*U); ctx.fill();
    const cg = ctx.createLinearGradient(x, 0, x + mw, 0);
    cg.addColorStop(0, '#6a4628'); cg.addColorStop(0.38, '#e6aa72'); cg.addColorStop(0.7, '#a86a3a'); cg.addColorStop(1, '#43280f');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.roundRect(x, mTop, mw, mH, 5*U); _fillMetalG(ctx);
    ctx.strokeStyle = '#1e1208'; ctx.lineWidth = 0.9*U; ctx.stroke();
    ctx.strokeStyle = 'rgba(40,22,10,0.5)'; ctx.lineWidth = 0.6*U; ctx.beginPath();
    for (let y = mTop + 3*U; y < mTop + mH - 2*U; y += 2*U) { ctx.moveTo(x + 1.5*U, y); ctx.lineTo(x + mw - 1.5*U, y); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,230,190,0.35)'; ctx.lineWidth = 0.8*U;
    ctx.beginPath(); ctx.moveTo(x + mw*0.3, mTop + 4*U); ctx.lineTo(x + mw*0.3, mTop + mH - 4*U); ctx.stroke();
    // clamp across the duct
    const ch = dr*2 + 10*U, cy0 = D - ch/2;
    const kg = ctx.createLinearGradient(0, cy0, 0, cy0 + ch);
    kg.addColorStop(0, '#5a6470'); kg.addColorStop(0.35, '#c4ccd6'); kg.addColorStop(1, '#2c333c');
    ctx.fillStyle = kg; _fillRectMetalG(ctx, x - 2.5*U, cy0, mw + 5*U, ch);
    ctx.strokeStyle = '#141a20'; ctx.lineWidth = 0.8*U; ctx.strokeRect(x - 2.5*U, cy0, mw + 5*U, ch);
    ctx.fillStyle = '#20262e';
    for (const y of [cy0 + 3*U, cy0 + ch - 3*U]) for (const bx of [x + 1*U, mx, x + mw - 1*U]) { ctx.beginPath(); ctx.arc(bx, y, 0.9*U, 0, TAU); ctx.fill(); }
    const pulse = gen ? 0.5 + 0.5*Math.sin(t*6 - q*0.8) : 0;
    ctx.fillStyle = gen ? `rgba(96,208,255,${(0.35 + pulse*0.6).toFixed(3)})` : '#1a2430';
    ctx.fillRect(x - 1*U, D - 2*U, mw + 2*U, 4*U);
    if (on) {                                            // frost on the cold tips
      ctx.fillStyle = 'rgba(236,250,255,0.6)';
      for (let s = 0; s < 6; s++) ctx.fillRect(x + mw*_afrRnd(q*31 + s), mTop + mH - 6*U + 4*U*_afrRnd(q*17 + s*3), 1.1*U, 1.1*U);
    }
  }

  // ── Inlet nozzle with stiffening rings, flanges and a turbo pump ──
  const nh = 36*S*k, nx0 = 14*S;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.moveTo(nx0 - 1*U, D - nh + 6*U); ctx.lineTo(d0 + 5*U, D - dr + 6*U); ctx.lineTo(d0 + 5*U, D + dr + 6*U); ctx.lineTo(nx0 - 1*U, D + nh + 6*U); ctx.closePath(); ctx.fill();
  const ng = ctx.createLinearGradient(0, D - nh, 0, D + nh);
  ng.addColorStop(0, '#5a6470'); ng.addColorStop(0.4, '#c8d0da'); ng.addColorStop(1, '#2a3038');
  ctx.fillStyle = ng; ctx.strokeStyle = '#141a20'; ctx.lineWidth = 1.2*U;
  ctx.beginPath(); ctx.moveTo(nx0, D - nh); ctx.lineTo(d0, D - dr); ctx.lineTo(d0, D + dr); ctx.lineTo(nx0, D + nh); ctx.closePath(); _fillMetalG(ctx); ctx.stroke();
  const half = (x, h0, h1) => h0 + (h1 - h0) * (x - nx0) / (d0 - nx0);
  for (const f of [0.22, 0.48, 0.74]) {
    const x = nx0 + (d0 - nx0)*f, hh = half(x, nh, dr);
    ctx.strokeStyle = '#1a2028'; ctx.lineWidth = 2.6*U; ctx.beginPath(); ctx.moveTo(x, D - hh); ctx.lineTo(x, D + hh); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 0.9*U; ctx.beginPath(); ctx.moveTo(x - 1.4*U, D - hh); ctx.lineTo(x - 1.4*U, D + hh); ctx.stroke();
  }
  for (const [x, hh] of [[nx0, nh], [d0, dr]]) {
    ctx.fillStyle = '#3a424c'; ctx.fillRect(x - 2.5*U, D - hh - 4*U, 5*U, hh*2 + 8*U);
    ctx.fillStyle = '#c8d0d8';
    for (let y = D - hh - 1*U; y <= D + hh + 1*U; y += 9*U) { ctx.beginPath(); ctx.arc(x, y, 0.9*U, 0, TAU); ctx.fill(); }
  }
  _afrVessel(nx0 + (d0 - nx0)*0.52, D, Math.min(nh*0.34, (d0 - nx0)*0.3), U, { bolts: 14, lamp: gen ? '#80ffb0' : (on ? '#ffb030' : '#302820') });

  // ── Exhaust diffuser ──
  const eh = 30*S*k, ex1 = L - 8*S;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.moveTo(d1 + 5*U, D - dr + 6*U); ctx.lineTo(ex1 + 4*U, D - eh + 6*U); ctx.lineTo(ex1 + 4*U, D + eh + 6*U); ctx.lineTo(d1 + 5*U, D + dr + 6*U); ctx.closePath(); ctx.fill();
  const xg = ctx.createLinearGradient(0, D - eh, 0, D + eh);
  xg.addColorStop(0, '#4a5460'); xg.addColorStop(0.4, '#a4aeba'); xg.addColorStop(1, '#22282f');
  ctx.fillStyle = xg; ctx.strokeStyle = '#141a20'; ctx.lineWidth = 1.2*U;
  ctx.beginPath(); ctx.moveTo(d1, D - dr); ctx.lineTo(ex1, D - eh); ctx.lineTo(ex1, D + eh); ctx.lineTo(d1, D + dr); ctx.closePath(); _fillMetalG(ctx); ctx.stroke();
  for (const f of [0.25, 0.5, 0.75]) {
    const x = d1 + (ex1 - d1)*f, hh = dr + (eh - dr)*f;
    ctx.strokeStyle = '#1a2028'; ctx.lineWidth = 2.4*U; ctx.beginPath(); ctx.moveTo(x, D - hh); ctx.lineTo(x, D + hh); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 0.9*U; ctx.beginPath(); ctx.moveTo(x - 1.3*U, D - hh); ctx.lineTo(x - 1.3*U, D + hh); ctx.stroke();
  }
  ctx.fillStyle = '#3a424c'; ctx.fillRect(d1 - 2.5*U, D - dr - 4*U, 5*U, dr*2 + 8*U);
  if (gen) {
    const er = 34*S*k;
    const eg = ctx.createRadialGradient(ex1, D, 0, ex1, D, er);
    eg.addColorStop(0, 'rgba(255,170,90,0.7)'); eg.addColorStop(1, 'rgba(255,120,60,0)');
    ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(ex1, D, er, -Math.PI/2, Math.PI/2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,190,120,0.8)'; ctx.lineWidth = 2*U; ctx.beginPath(); ctx.moveTo(ex1, D - eh); ctx.lineTo(ex1, D + eh); ctx.stroke();
  }

  // ── Glow off the running channel ──
  if (gen) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(96,208,255,0.08)'; ctx.fillRect(d0, D - dr - 10*U, span, dr*2 + 20*U);
    ctx.restore();
  }
  ctx.restore();

  // ── Plates (world space so text stays upright) ──
  const vertical = rot === 1 || rot === 3;
  _wfPlate('MHD RING', px + w*0.5, py + (vertical ? h*0.5 : 12*S), S, accent, on);
  _wfPlate(gen ? `${formatPower(Math.round(e._currentOutput || 0))}` : '0 kW', px + w*0.5, py + (vertical ? h*0.5 + 16*S : h - 10*S), S, gen ? '#60ff90' : accent, on);

  if (typeof MHDDeceleratorRingSystem !== 'undefined') {
    const a = _portAnchor(e, px, py, w, h, MHDDeceleratorRingSystem.getStubs(e).highBetaIn);
    _portPipe(a, S, t, { fluid: '#b478ff', label: 'ION IN', on: !!e._highBetaConnected && gen, out: false, flow: gen });
  }
  drawNetworkHighlight(e, px, py, t);
  ctx.restore();
}

function renderNuclearReactor(e, px, py, t) {
    if (RenderSplit.wholePass(e, () => renderNuclearReactor(e, px, py, t))) return;
    if (_nkOK(e, 'nr', 17, 17)) return _nrArt(e, px, py, t);
    // Static/animated split (SplitPhase in render_core.js; spec after this
    // function): Sp is the baked masonry, Ap the parts drawn live on top.
    const Sp = SplitPhase.wantStatic(), Ap = SplitPhase.wantOver();
    // Containment dome with a pulsing Cherenkov ring, polar crane and
    // aviation light, a red-and-white ventilation stack, the auxiliary
    // building carrying the ROD / STEAM / COOL wall ports, a steam generator
    // hall venting plumes, a control building with the live readout, a spent
    // fuel pool glowing blue under a moving bridge crane, and a waste bay
    // behind the SPENT FUEL OUT hatch. Every port row comes from
    // NuclearSystem.getStubs(), so a reactor still at the old 8×8 size lines
    // its valves up with its old stub tiles. No backdrop.
    const def = EntityDefs[e.type] || EntityDefs[T.NUCLEARREACTOR];
    const W   = (e.width || def.width) * TILE, H = (e.height || def.height) * TILE;
    const gen = !!e._generating;
    const rodPct   = Math.min(1, (e._rodBuffer || 0) / (def.rodCapacity   || 50));
    const wastePct = Math.min(1, (e._spentFuel || 0) / (def.spentFuelCapacity || 100));
    const S   = TILE / 40;
    const k   = Math.min(W, H) / (8*TILE);      // detail scale, 1 at the old 8×8
    // The MK1 only. The MOX-burning Advanced Reactor is a different machine
    // — hexagonal containment, three heat-transfer loops, a rotating shield
    // plug, dry fuel both ends — and has its own renderer below.
    const accent = '#70ff80';
    ctx.save();

    const st = NuclearSystem.getStubs(e);
    const aRod   = _portAnchor(e, px, py, W, H, st.rodIn);
    const aSteam = _portAnchor(e, px, py, W, H, st.steamOut);
    const aCool  = _portAnchor(e, px, py, W, H, st.coolIn);
    const aWaste = _portAnchor(e, px, py, W, H, st.wasteOut);

    const auxX = px + W*0.045, auxW = W*0.12, auxY = py + H*0.13, auxH = H*0.79;
    const dcx = px + W*0.45, dcy = py + H*0.42, dr = Math.min(W, H)*0.23;
    const wy  = aWaste.y;
    const lowWaste = (wy - py) > H*0.6;
    const sgX = px + W*0.73, sgW = W*0.23, sgY = py + H*0.07;
    const sgH = Math.min(H*0.38, wy - sgY - H*0.10);
    const wbW = W*0.20, wbH = H*0.13, wbX = px + W*0.76, wbY = wy - wbH/2;
    const cbX = px + W*0.73, cbW = W*0.23;
    const cbY = lowWaste ? sgY + sgH + H*0.04 : wbY + wbH + H*0.03;
    const cbH = (lowWaste ? wbY - H*0.03 : py + H*0.70) - cbY;
    const plX = px + W*0.24, plY = py + H*0.72, plW = W*0.46, plH = H*0.22;
    const vsX = px + W*0.27, vsY = py + H*0.09, vsR = W*0.032;
    const domeEdge = (y) => dcx - Math.sqrt(Math.max(0, dr*dr - (y - dcy)*(y - dcy)));

    // ── Primary loop pipework (under the buildings) ──
    const wallIn = auxX + auxW;
    if (Sp) {
    [[aRod, !!e._hasRods, accent], [aSteam, gen, 'rgba(240,250,255,0.95)']].forEach(([a, on, col]) => {
      _wfPipe([[px + 12*S, a.y], [auxX, a.y]], S, t, on, col);
      _wfPipe([[wallIn, a.y], [domeEdge(a.y) + 4*S, a.y]], S, t, on, col);
    });
    _wfPipe([[px + 12*S, aCool.y], [auxX, aCool.y]], S, t, !!e._cooled, 'rgba(90,190,255,0.95)');
    if (aCool.y < plY + 8*S) _wfPipe([[wallIn, aCool.y], [plX + 10*S, aCool.y], [plX + 10*S, plY + 4*S]], S, t, !!e._cooled, 'rgba(90,190,255,0.95)');
    else                     _wfPipe([[wallIn, aCool.y], [plX + 4*S, aCool.y]], S, t, !!e._cooled, 'rgba(90,190,255,0.95)');
    _wfPipe([[dcx + dr*0.7, sgY + sgH*0.3], [sgX, sgY + sgH*0.3]], S, t, gen, 'rgba(255,170,90,0.95)');
    _wfPipe([[dcx + dr*0.8, sgY + sgH*0.72], [sgX, sgY + sgH*0.72]], S, t, gen, 'rgba(90,190,255,0.95)');
    const wpX = Math.min(wbX, cbX) - 8*S;   // run down the gap, clear of the control building
    _wfPipe([[dcx + dr*0.55, dcy + dr*0.8], [wpX, dcy + dr*0.8], [wpX, wy], [wbX, wy]], S, t, !!e._wasteOut, '#d0e040');
    _wfPipe([[px + W - 12*S, wy], [wbX + wbW, wy]], S, t, !!e._wasteOut, '#d0e040');

    // ── Site apron ──
    ctx.fillStyle = 'rgba(120,124,112,0.22)';
    ctx.beginPath(); ctx.arc(dcx, dcy, dr*1.18, 0, Math.PI*2); ctx.fill();
    ctx.strokeStyle = 'rgba(40,42,36,0.35)'; ctx.lineWidth = S;
    ctx.setLineDash([6*S, 4*S]); ctx.beginPath(); ctx.arc(dcx, dcy, dr*1.18, 0, Math.PI*2); ctx.stroke(); ctx.setLineDash([]);

    // ── Auxiliary building (valve wall) ──
    _wfShadow(auxX, auxY, auxW, auxH, S, 3*S);
    const ag = ctx.createLinearGradient(auxX, 0, auxX + auxW, 0);
    ag.addColorStop(0, '#8a8e84'); ag.addColorStop(1, '#5a5e56');
    ctx.fillStyle = ag; ctx.strokeStyle = '#2a2c28'; ctx.lineWidth = 1.5*S;
    ctx.beginPath(); ctx.roundRect(auxX, auxY, auxW, auxH, 3*S); _fillMetalG(ctx); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.lineWidth = S;
    for (let q = 1; q < 9; q++) { const ly = auxY + auxH*q/9; ctx.beginPath(); ctx.moveTo(auxX + 2*S, ly); ctx.lineTo(auxX + auxW - 2*S, ly); ctx.stroke(); }
    [[aRod, !!e._hasRods, '#90ff60'], [aSteam, gen, '#e8f4ff'], [aCool, !!e._cooled, '#5ac8ff']].forEach(([a, on, col]) => {
      // valve wheel where each line passes through the wall
      const vx = auxX + auxW*0.5, vy = a.y, vr = Math.min(auxW*0.28, 8*S);
      ctx.fillStyle = '#2e322c'; ctx.beginPath(); ctx.arc(vx, vy, vr + 1.5*S, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle = on ? col : '#6a6e64'; ctx.lineWidth = 1.6*S;
      ctx.beginPath(); ctx.arc(vx, vy, vr, 0, Math.PI*2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(vx - vr, vy); ctx.lineTo(vx + vr, vy); ctx.moveTo(vx, vy - vr); ctx.lineTo(vx, vy + vr); ctx.stroke();
    });

    // ── Ventilation stack ──
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(vsX + 5*S, vsY + 6*S, vsR, 0, Math.PI*2); ctx.fill();
    [1, 0.78, 0.56, 0.34].forEach((rf, i) => { ctx.fillStyle = i % 2 ? '#e8e8e0' : '#c83020'; ctx.beginPath(); ctx.arc(vsX, vsY, vsR*rf, 0, Math.PI*2); ctx.fill(); });
    ctx.fillStyle = '#1a1a18'; ctx.beginPath(); ctx.arc(vsX, vsY, vsR*0.2, 0, Math.PI*2); ctx.fill();

    // ── Containment dome ──
    ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.beginPath(); ctx.arc(dcx + 7*S, dcy + 9*S, dr, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#4a4e46'; ctx.beginPath(); ctx.arc(dcx, dcy, dr + 3*S, 0, Math.PI*2); _fillMetalG(ctx);
    const dg = ctx.createRadialGradient(dcx - dr*0.38, dcy - dr*0.42, dr*0.05, dcx, dcy, dr);
    dg.addColorStop(0, '#f4f4ee'); dg.addColorStop(0.45, '#c8cac0'); dg.addColorStop(0.85, '#8a8e84'); dg.addColorStop(1, '#5a5e56');
    ctx.fillStyle = dg; ctx.beginPath(); ctx.arc(dcx, dcy, dr, 0, Math.PI*2); _fillMetalG(ctx);
    ctx.strokeStyle = 'rgba(60,64,56,0.28)'; ctx.lineWidth = S;
    [0.35, 0.62, 0.84].forEach(fr => { ctx.beginPath(); ctx.arc(dcx, dcy, dr*fr, 0, Math.PI*2); ctx.stroke(); });
    for (let q = 0; q < 24; q++) {
      const a = q*Math.PI/12;
      ctx.beginPath(); ctx.moveTo(dcx + Math.cos(a)*dr*0.2, dcy + Math.sin(a)*dr*0.2); ctx.lineTo(dcx + Math.cos(a)*dr*0.97, dcy + Math.sin(a)*dr*0.97); ctx.stroke();
    }
    }   // Sp: pipework, apron, auxiliary building, stack, dome
    // Live from here to the aviation lights: the slewing polar crane, the
    // Cherenkov ring, and everything drawn over the crane's sweep.
    if (Ap) {
    // The stroke state the baked pipework above leaves behind, which the
    // ring's outline is rasterised with.
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // polar crane bridge, slewing slowly while running
    ctx.save(); ctx.translate(dcx, dcy); ctx.rotate(gen ? t*0.08 : 0.6);
    ctx.fillStyle = 'rgba(210,160,30,0.55)'; ctx.fillRect(-dr*0.8, -3*S, dr*1.6, 6*S);
    ctx.fillStyle = 'rgba(60,50,20,0.6)'; ctx.fillRect(dr*0.2, -5*S, 8*S, 10*S);
    ctx.restore();
    if (gen) {
      const pulse = 0.45 + 0.35*Math.sin(t*1.8);
      ctx.strokeStyle = `rgba(112,255,128,${pulse})`; ctx.lineWidth = 2.5*S;
      ctx.beginPath(); ctx.arc(dcx, dcy, dr*0.84, 0, Math.PI*2); ctx.stroke();
      ctx.strokeStyle = `rgba(112,255,128,${pulse*0.3})`; ctx.lineWidth = 8*S;
      ctx.beginPath(); ctx.arc(dcx, dcy, dr*0.84, 0, Math.PI*2); ctx.stroke();
    }
    // Core heat — the dome glows through amber to red as it climbs, and
    // throbs once it is critical.
    const heat = e._coreHeat || 0;
    if (heat > 0.02) {
      const crit = heat >= 1;
      const beat = crit ? 0.6 + 0.4*Math.sin(t*9) : 0.8 + 0.2*Math.sin(t*3);
      const hg = ctx.createRadialGradient(dcx, dcy, dr*0.1, dcx, dcy, dr*1.25);
      hg.addColorStop(0, `rgba(255,${Math.round(200 - 170*heat)},40,${(0.55*heat*beat).toFixed(3)})`);
      hg.addColorStop(0.7, `rgba(255,${Math.round(120 - 100*heat)},20,${(0.3*heat*beat).toFixed(3)})`);
      hg.addColorStop(1, 'rgba(255,40,0,0)');
      ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(dcx, dcy, dr*1.25, 0, Math.PI*2); ctx.fill();
      if (heat > 0.5) _wfSmoke(dcx + dr*0.3, dcy - dr*0.6, S*(0.8 + heat), t, '255,240,230', true, 0.25 + 0.35*heat);
    }
    const ha = Math.PI*0.78;
    ctx.save(); ctx.translate(dcx + Math.cos(ha)*dr*0.9, dcy + Math.sin(ha)*dr*0.9); ctx.rotate(ha + Math.PI/2);
    ctx.fillStyle = '#6a6e64'; ctx.strokeStyle = '#2a2c28'; ctx.lineWidth = S;
    ctx.beginPath(); ctx.roundRect(-10*S*k, -5*S*k, 20*S*k, 10*S*k, 2*S); ctx.fill(); ctx.stroke();
    _wfHazardStripe(-10*S*k, 2*S*k, 20*S*k, 3*S*k, S);
    ctx.restore();
    ctx.fillStyle = '#7a7e74'; ctx.beginPath(); ctx.arc(dcx, dcy, dr*0.16, 0, Math.PI*2); _fillMetalG(ctx);
    ctx.strokeStyle = '#3a3e36'; ctx.lineWidth = S; ctx.stroke();
    _wfTrefoil(dcx, dcy, dr*0.12, '#e8c820', '#1a1608');
    const av = Math.sin(t*3) > 0.3;
    [[dcx + dr*0.5, dcy - dr*0.5], [vsX, vsY]].forEach(([lx, ly]) => {
      ctx.fillStyle = av ? '#ff3020' : '#501810';
      ctx.beginPath(); ctx.arc(lx, ly, 2.5*S, 0, Math.PI*2); ctx.fill();
      if (av) { ctx.fillStyle = 'rgba(255,60,40,0.25)'; ctx.beginPath(); ctx.arc(lx, ly, 8*S, 0, Math.PI*2); ctx.fill(); }
    });
    }   // Ap

    // ── Steam generator hall ──
    if (Sp) {
    _wfShadow(sgX, sgY, sgW, sgH, S, 3*S);
    ctx.fillStyle = '#4a5250'; ctx.strokeStyle = '#1e2422'; ctx.lineWidth = 1.5*S;
    ctx.beginPath(); ctx.roundRect(sgX, sgY, sgW, sgH, 3*S); _fillMetalG(ctx); ctx.stroke();
    }
    const sgN = sgH > sgW*1.3 ? 3 : 2;
    for (let i = 0; i < sgN; i++) {
      const cx2 = sgX + sgW*0.5, cy2 = sgY + sgH*(i + 0.5)/sgN, cr = Math.min(sgW*0.32, sgH/sgN*0.38);
      // Each steam generator's core glow and steam: live. Nothing drawn
      // after them reaches back over the hall.
      if (Sp) {
      const cgr = ctx.createRadialGradient(cx2 - cr*0.35, cy2 - cr*0.35, 1, cx2, cy2, cr);
      cgr.addColorStop(0, '#d8dcd4'); cgr.addColorStop(0.6, '#8a908a'); cgr.addColorStop(1, '#3a403c');
      ctx.fillStyle = cgr; ctx.beginPath(); ctx.arc(cx2, cy2, cr, 0, Math.PI*2); _fillMetalG(ctx);
      ctx.strokeStyle = '#2a302c'; ctx.lineWidth = S; ctx.stroke();
      ctx.fillStyle = '#3a403c'; ctx.beginPath(); ctx.arc(cx2, cy2, cr*0.35, 0, Math.PI*2); ctx.fill();
      }
      if (Ap) {
      if (gen) { ctx.fillStyle = `rgba(255,150,80,${0.35 + 0.2*Math.sin(t*2 + i)})`; ctx.beginPath(); ctx.arc(cx2, cy2, cr*0.25, 0, Math.PI*2); ctx.fill(); }
      _wfSmoke(cx2 + cr*0.6, cy2 - cr*0.6, S*0.8, t + i*0.7, '240,244,240', gen, 0.55);
      }
    }

    // ── Control building + readout ──
    const px2 = plX + 6*S, py2 = plY + 6*S, pw2 = plW - 12*S, ph2 = plH - 12*S;   // the pool's water
    if (Sp) {
    if (cbH > 12*S) {
      _wfShadow(cbX, cbY, cbW, cbH, S, 3*S);
      ctx.fillStyle = '#5a6058'; ctx.strokeStyle = '#22261f'; ctx.lineWidth = 1.5*S;
      ctx.beginPath(); ctx.roundRect(cbX, cbY, cbW, cbH, 3*S); _fillMetalG(ctx); ctx.stroke();
      const panX = cbX + 4*S, panY = cbY + 4*S, panW = cbW - 8*S, panH = cbH - 8*S;
      ctx.fillStyle = '#040a06'; ctx.strokeStyle = '#1e3010'; ctx.lineWidth = S;
      ctx.beginPath(); ctx.roundRect(panX, panY, panW, panH, S*2); _fillMetalG(ctx); ctx.stroke();
      ctx.font = `${Math.max(4, S*5.5*Math.min(1.3, k))}px Courier New`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = gen ? '#00ff60' : '#ff4040';
      ctx.fillText(`STM:${gen ? formatPower(Math.round(e._currentOutput||0)) : ' 0 kW'}`, panX + S*3, panY + panH*0.2);
      ctx.fillStyle = rodPct < 0.2 ? '#ff6040' : '#a0ff60';
      ctx.fillText(`ROD:${Math.round(rodPct*100).toString().padStart(3)}%`, panX + S*3, panY + panH*0.5);
      ctx.fillStyle = wastePct > 0.8 ? '#ff8020' : '#60d060';
      ctx.fillText(`WST:${Math.round(wastePct*100).toString().padStart(3)}%`, panX + S*3, panY + panH*0.8);
      ctx.textBaseline = 'alphabetic';
    }

    // ── Waste bay ──
    _wfShadow(wbX, wbY, wbW, wbH, S, 2*S);
    ctx.fillStyle = '#5a5a3a'; ctx.strokeStyle = '#24241a'; ctx.lineWidth = 1.2*S;
    ctx.beginPath(); ctx.roundRect(wbX, wbY, wbW, wbH, 2*S); _fillMetalG(ctx); ctx.stroke();
    _wfHazardStripe(wbX, wbY, wbW, 4*S, S);
    for (let q = 0; q < 3; q++) {
      const cx3 = wbX + wbW*(0.2 + q*0.2), cy3 = wbY + wbH*0.6, r3 = Math.min(wbW*0.08, wbH*0.26);
      ctx.fillStyle = q < Math.round(wastePct*3) ? '#8a8a40' : '#3a3a28';
      ctx.beginPath(); ctx.arc(cx3, cy3, r3, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle = '#1a1a10'; ctx.lineWidth = S; ctx.stroke();
    }
    _wfTrefoil(wbX + wbW*0.82, wbY + wbH*0.6, Math.min(6*S, wbH*0.25), '#e8c820', '#1a1608');

    // ── Spent fuel pool (Cherenkov blue) ──
    _wfShadow(plX, plY, plW, plH, S, 3*S);
    ctx.fillStyle = '#7a7e74'; ctx.strokeStyle = '#2a2c28'; ctx.lineWidth = 1.5*S;
    ctx.beginPath(); ctx.roundRect(plX, plY, plW, plH, 3*S); _fillMetalG(ctx); ctx.stroke();
    const glow = gen ? 0.8 + 0.2*Math.sin(t*1.3) : (rodPct > 0 ? 0.45 : 0.25);
    const pg = ctx.createRadialGradient(px2 + pw2/2, py2 + ph2/2, 2, px2 + pw2/2, py2 + ph2/2, pw2*0.6);
    pg.addColorStop(0, `rgba(130,210,255,${glow})`); pg.addColorStop(0.6, `rgba(40,110,230,${glow*0.9})`); pg.addColorStop(1, '#0a1a3a');
    ctx.fillStyle = pg; ctx.fillRect(px2, py2, pw2, ph2);
    ctx.strokeStyle = `rgba(200,240,255,${0.35*glow})`; ctx.lineWidth = 0.8*S;
    const cellsX = Math.round(8*k), cellsY = Math.round(3*k);
    for (let r = 0; r < cellsY; r++) for (let c = 0; c < cellsX; c++) {
      ctx.strokeRect(px2 + 4*S + (pw2 - 8*S)*c/cellsX, py2 + 3*S + (ph2 - 6*S)*r/cellsY, (pw2 - 8*S)/cellsX - 1.5*S, (ph2 - 6*S)/cellsY - 1.5*S);
    }
    BldWater.draw(ctx, 'rect', px2, py2, pw2, ph2, t, { depth: 0.3, a: 0.6, still: !gen, glow: '90,190,255' });
    }   // Sp: control building, waste bay, the pool and its fuel racks
    // Live: the light sweeping the pool, its rim, and the bridge crane
    // travelling over it. (The pool's slow glow breathing is baked.)
    if (Ap) {
    if (gen) {
      ctx.fillStyle = 'rgba(180,230,255,0.25)';
      for (let q = 0; q < 3; q++) { const p = (t*0.3 + q/3) % 1; ctx.fillRect(px2 + p*pw2, py2, 2*S, ph2); }
    }
    ctx.strokeStyle = '#1a1e18'; ctx.lineWidth = S; ctx.strokeRect(px2, py2, pw2, ph2);
    const brx = plX + 4*S + (plW - 16*S)*(0.5 + 0.45*Math.sin(t*(gen ? 0.4 : 0)));
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(brx + 3*S, plY + 2*S, 7*S, plH);
    ctx.fillStyle = '#d8a820'; ctx.strokeStyle = '#4a3a10';
    ctx.fillRect(brx, plY - 2*S, 7*S, plH + 4*S); ctx.strokeRect(brx, plY - 2*S, 7*S, plH + 4*S);
    ctx.fillStyle = '#3a3a34'; ctx.fillRect(brx - 1*S, plY + plH*0.45, 9*S, 6*S);
    }

    // ── Ports ──
    if (Sp) {
    _portBelt(aRod,   S, t, { belt: '#90ff60', label: 'ROD IN',    on: !!e._hasRods, out: false });
    _portPipe(aSteam, S, t, { fluid: '#e8f4ff', label: 'STEAM OUT', on: gen, out: true, flow: gen });
    _portPipe(aCool,  S, t, { fluid: '#5ac8ff', label: 'COOL IN',   on: !!e._cooled, out: false, flow: !!e._cooled });
    _portBelt(aWaste, S, t, { belt: '#d0e040', label: 'SPENT FUEL OUT', on: !!e._wasteOut, out: true });

    _wfPlate('NUCLEAR REACTOR', px + W*0.47, py + H*0.04, S, accent, gen);
    }
    if (Ap) _wfLamp(px + W - 7*S, py + 7*S, S, t, gen ? accent : '#ff4040', true);
    // No wire-network highlight: the reactor makes steam, not grid power —
    // only its Steam Turbines light up when their wire network is hovered.
    ctx.restore();
  }

/* Static/animated split for the MK1 reactor, zoomed out (SPLIT_FAR_ZOOM).
   Live: the polar crane slewing over the dome with the Cherenkov ring, the
   hatch, hub and trefoil drawn over its sweep; the aviation lights; each
   steam generator's core glow and steam; the light sweeping the fuel pool,
   its rim and the bridge crane over it; the status lamp. Baked and frozen:
   the pipework and port flow dashes and the pool's slow glow breathing, a
   pixel or two across at that zoom. The readout text and fuel-rod and waste
   levels refresh on the 4s backstop. Closer in, or with the core heating
   (its glow spreads over the whole site), it is baked whole. */
RenderSplit.register(T.NUCLEARREACTOR, {
  whole(e) { return Camera.zoom > SPLIT_FAR_ZOOM || (e._coreHeat || 0) > 0.02; },
  key(e) {
    const def = EntityDefs[e.type] || EntityDefs[T.NUCLEARREACTOR];
    const rod = Math.min(1, (e._rodBuffer || 0) / (def.rodCapacity || 50));
    const waste = Math.min(1, (e._spentFuel || 0) / (def.spentFuelCapacity || 100));
    return (e._generating ? 'g' : '-') + (e._hasRods ? 'r' : '-') + (e._cooled ? 'c' : '-') + (e._wasteOut ? 'w' : '-')
      + (rod > 0 ? 1 : 0) + (rod < 0.2 ? 1 : 0) + Math.round(waste * 3) + (waste > 0.8 ? 1 : 0);
  },
});

function renderAdvancedReactor(e, px, py, t) {
    if (_anOK(e, 'adv', 21, 21)) return _advArt(e, px, py, t);   // rendered (end of this file)
    // ADVANCED (MOX) REACTOR — deliberately not the MK1 on a teal palette.
    // The MK1 is a light-water plant: round containment dome, one steam
    // hall, a wet spent fuel pool. This is the fast-spectrum plant that
    // burns what the MK1 leaves behind, and every piece that differs is a
    // piece that differs in the real machines too:
    //   • Hexagonal containment, raised as a prism. A fast core is a
    //     hexagonal assembly lattice, not a square grid of water channels,
    //     and the building is built around the core.
    //   • THREE intermediate heat-transfer loops on a triangle around the
    //     core, each an insulated IHX vessel with its own pump. Sodium-cooled
    //     fast reactors run several loops because the intermediate circuit
    //     has to keep the active coolant away from the water side; the
    //     Cryogenic Coolant header visibly splits in three legs, one per loop.
    //   • Decay-heat air coolers (DRACS) along the north edge. Their fans
    //     run with the plant, and keep running while the core is hot.
    //   • A rotating shield plug on top of the core. Fast reactors refuel
    //     through eccentric rotating plugs rather than by lifting a dome
    //     head, so the top of the core turns instead of a polar crane.
    //   • A dry MOX magazine and a dry cask farm instead of a Cherenkov
    //     pool: the fuel arrives dry from the fabricator and leaves dry.
    // Laid out in tile units of the designed 21×21 (u, v), so a reactor saved
    // at another size stretches rather than spilling out of its footprint.
    // Ports still come from NuclearSystem.getStubs(), so its valves line up
    // with its own stub tiles whatever its size.
    const def = EntityDefs[T.ADVREACTOR];
    const W   = (e.width || def.width) * TILE, H = (e.height || def.height) * TILE;
    const gen = !!e._generating;
    const rodPct   = Math.min(1, (e._rodBuffer || 0) / (def.rodCapacity   || 50));
    const wastePct = Math.min(1, (e._spentFuel || 0) / (def.spentFuelCapacity || 100));
    const heat     = e._coreHeat || 0;
    const crit     = heat >= 1;
    const S   = TILE / 40;
    const u   = W / 21, v = H / 21, m = Math.min(u, v);
    const k   = m / TILE;                       // detail scale, 1 at the designed 21×21
    const X   = (n) => px + n*u, Y = (n) => py + n*v;
    const accent = '#40ffd0';
    const CRYO = 'rgba(176,144,255,0.95)', SODIUM = 'rgba(255,150,70,0.95)', STEAM = 'rgba(240,250,255,0.95)';
    ctx.save();

    const st = NuclearSystem.getStubs(e);
    const aRod   = _portAnchor(e, px, py, W, H, st.rodIn);
    const aSteam = _portAnchor(e, px, py, W, H, st.steamOut);
    const aCool  = _portAnchor(e, px, py, W, H, st.coolIn);
    const aWaste = _portAnchor(e, px, py, W, H, st.wasteOut);
    const aGr    = st.graphiteIn ? _portAnchor(e, px, py, W, H, st.graphiteIn) : null;
    const grPct  = Math.min(1, (e._graphite || 0) / (def.graphiteCapacity || 40));
    const grOpen = typeof Progression !== 'undefined' && Progression.isUnlocked && Progression.isUnlocked(T.GRAPHITEFURNACE);

    // One status colour for the buttress lamps: running, fuelled standby,
    // over-temperature (flashing), or dark — dark is also the ghost.
    const flash = Math.sin(t*8) > 0;
    const lampCol = (heat > 0.75 || crit) ? (flash ? '#ff3020' : '#501810')
                  : gen ? accent
                  : (e._hasRods || rodPct > 0) ? '#ffb020' : null;

    // ── Layout (tile units of the 21×21) ──
    const glX = X(0.55), glW = 2.0*u, glY = Y(1.1), glH = 19.0*v;      // valve gallery
    const wallIn = glX + glW;
    const dcx = X(9.3), dcy = Y(8.7), dr = 3.6*m, dep = 0.5*m;         // containment
    const arm = 6.0*m, lr = 1.15*m;
    const loops = [Math.PI*7/6, -Math.PI/6, Math.PI/2].map(a => ({
      a, x: dcx + Math.cos(a)*arm, y: dcy + Math.sin(a)*arm,
    }));
    const [lpUL, lpUR, lpB] = loops;
    const mgX = X(3.1), mgY = Y(1.2), mgW = 5.4*u, mgH = 2.6*v;        // MOX magazine
    const drY = Y(1.25), drH = 2.1*v, drW = 2.95*u;                    // decay-heat coolers
    const sgX = X(16.0), sgY = Y(0.9), sgW = 4.45*u, sgH = 6.7*v;      // steam generators
    const cbX = sgX, cbY = Y(8.3), cbW = sgW, cbH = 5.6*v;             // control block
    const ckX = X(13.0), ckY = Y(16.8), ckW = 7.3*u, ckH = 3.4*v;      // dry cask farm
    const rx = X(3.3), ry = Y(16.5), rw = 5.4*u, rh = 2.5*v;           // graphite store
    const tkX = X(11.0), tkY = Y(18.1), tkR = 1.1*m;                   // cryo surge tank
    const vsX = X(15.1), vsY = Y(15.4), vsR = 0.6*m;                   // vent stack
    const stmY = Y(4.3), naY = Y(4.0), riserX = X(2.78);

    const hexPath = (cx, cy, r, rot) => {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (rot || 0) + i*Math.PI/3;
        const x = cx + Math.cos(a)*r, y = cy + Math.sin(a)*r;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.closePath();
    };
    const label = (text, x, y, on, col) => {
      ctx.fillStyle = on ? (col || accent) : '#4a5451';
      ctx.font = `bold ${Math.max(4, 5*S*Math.min(1.4, k*1.2))}px Courier New`; ctx.textAlign = 'center';
      ctx.fillText(text, x, y); ctx.textAlign = 'left';
    };

    // ── Site pad ──
    ctx.fillStyle = 'rgba(70,78,76,0.30)';
    ctx.beginPath(); ctx.roundRect(X(0.3), Y(0.3), 20.4*u, 20.4*v, 6*S); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.08)'; ctx.lineWidth = S;
    for (let q = 3; q < 21; q += 3) {
      ctx.beginPath(); ctx.moveTo(X(q), Y(0.3)); ctx.lineTo(X(q), Y(20.7)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(X(0.3), Y(q)); ctx.lineTo(X(20.7), Y(q)); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(232,200,32,0.30)'; ctx.lineWidth = 1.2*S;
    ctx.setLineDash([8*S, 6*S]);
    ctx.beginPath(); ctx.roundRect(X(0.3), Y(0.3), 20.4*u, 20.4*v, 6*S); ctx.stroke();
    ctx.setLineDash([]);
    // hexagonal apron round the containment
    ctx.fillStyle = 'rgba(96,104,100,0.28)'; hexPath(dcx, dcy + dep*0.5, dr*1.32, Math.PI/6); ctx.fill();
    ctx.strokeStyle = 'rgba(64,255,208,0.18)'; ctx.lineWidth = 1.2*S;
    ctx.setLineDash([7*S, 5*S]); hexPath(dcx, dcy + dep*0.5, dr*1.32, Math.PI/6); ctx.stroke(); ctx.setLineDash([]);

    // ── Pipework and belts (under the buildings) ──
    // MOX in along the top row to the magazine.
    _wfPipe([[px + 12*S, aRod.y], [glX, aRod.y]], S, t, !!e._hasRods, accent);
    _wfPipe([[wallIn, aRod.y], [mgX + 4*S, aRod.y]], S, t, !!e._hasRods, accent);
    // Steam: out of the generator hall, west along the north corridor, down
    // the riser beside the gallery and out of its wall.
    _wfPipe([[px + 12*S, aSteam.y], [glX, aSteam.y]], S, t, gen, STEAM);
    _wfPipe([[sgX + 4*S, stmY], [riserX, stmY], [riserX, aSteam.y], [wallIn - 2*S, aSteam.y]], S*1.2, t, gen, STEAM);
    // Secondary sodium: each IHX hands its heat on to the generator hall.
    _wfPipe([[lpUR.x, lpUR.y], [sgX + 6*S, lpUR.y]], S*1.3, t, gen, SODIUM);
    _wfPipe([[lpUL.x, lpUL.y], [lpUL.x, naY], [sgX + 6*S, naY]], S*1.3, t, gen, SODIUM);
    _wfPipe([[lpB.x, lpB.y], [X(17.2), lpB.y], [X(17.2), sgY + sgH - 6*S]], S*1.3, t, gen, SODIUM);
    // Primary loop arms: hot leg out of the core, cold leg back.
    loops.forEach((lp) => {
      const ex = dcx + Math.cos(lp.a)*dr*0.9, ey = dcy + Math.sin(lp.a)*dr*0.9;
      _wfPipe([[ex, ey], [lp.x, lp.y]], S*1.4, t, gen, SODIUM);
      const rx2 = Math.cos(lp.a + 0.3), ry2 = Math.sin(lp.a + 0.3);
      _wfPipe([[lp.x - rx2*lr*0.4, lp.y - ry2*lr*0.4], [dcx + rx2*dr*0.9, dcy + ry2*dr*0.9]], S*1.1, t, gen, 'rgba(110,210,255,0.9)');
    });
    // Cryogenic Coolant: in at the gallery, into the surge tank, and split
    // three ways — one leg per loop.
    const cOn = !!e._cooled;
    _wfPipe([[px + 12*S, aCool.y], [glX, aCool.y]], S, t, cOn, CRYO);
    _wfPipe([[wallIn, aCool.y], [tkX, aCool.y]], S*1.2, t, cOn, CRYO);
    _wfPipe([[X(3.6), aCool.y], [X(3.6), lpUL.y + lr*0.5]], S, t, cOn, CRYO);
    _wfPipe([[X(10.4), tkY], [X(10.4), lpB.y + lr*0.3]], S, t, cOn, CRYO);
    _wfPipe([[tkX, tkY], [X(12.85), tkY], [X(12.85), lpUR.y], [lpUR.x, lpUR.y]], S, t, cOn, CRYO);
    // Spent fuel down to the cask farm and out of the east wall.
    const wy = aWaste.y;
    _wfPipe([[X(12.3), Y(10.4)], [X(12.3), Y(17.4)], [ckX + 6*S, Y(17.4)]], S, t, !!e._wasteOut, '#d0e040');
    _wfPipe([[px + W - 12*S, wy], [ckX + ckW - 4*S, wy]], S, t, !!e._wasteOut, '#d0e040');
    // Fuel transfer chute: magazine → core.
    _wfConveyor(X(7.6), mgY + mgH - 4*S, X(7.6), Y(6.3), S, t, gen && !!e._hasRods, accent);
    // Graphite: port → reflector store → core.
    if (aGr) {
      ctx.save(); if (!grOpen) ctx.globalAlpha *= 0.45;
      _wfConveyor(aGr.x, py + H - 14*S, aGr.x, ry + rh - 4*S, S, t, !!e._hasGraphite && grPct < 1, '#9aa2b0');
      _wfConveyor(X(7.9), ry + 4*S, X(7.9), Y(11.8), S, t, !!e._reflected && gen, '#9aa2b0');
      ctx.restore();
    }

    // ── Valve gallery ──
    _wfShadow(glX, glY, glW, glH, S, 3*S);
    const ag = ctx.createLinearGradient(glX, 0, glX + glW, 0);
    ag.addColorStop(0, '#76827f'); ag.addColorStop(0.55, '#5a6663'); ag.addColorStop(1, '#3a4644');
    ctx.fillStyle = ag; ctx.strokeStyle = '#1c2422'; ctx.lineWidth = 1.5*S;
    ctx.beginPath(); ctx.roundRect(glX, glY, glW, glH, 3*S); _fillMetalG(ctx); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 0.8*S;
    ctx.beginPath(); ctx.moveTo(glX + 2*S, glY + glH - 3*S); ctx.lineTo(glX + 2*S, glY + 2*S); ctx.lineTo(glX + glW - 2*S, glY + 2*S); ctx.stroke();
    _wfHazardStripe(glX + 2*S, glY + 3*S, glW - 4*S, 3*S, S);
    _wfHazardStripe(glX + 2*S, glY + glH - 6*S, glW - 4*S, 3*S, S);
    // roof louvres between the penetrations, and a lit window strip
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = S;
    for (let q = 1; q < 19; q++) {
      const ly = glY + glH*q/19;
      if ([aRod.y, aSteam.y, aCool.y].some(y => Math.abs(y - ly) < 12*S)) continue;
      ctx.beginPath(); ctx.moveTo(glX + 4*S, ly); ctx.lineTo(glX + glW*0.62, ly); ctx.stroke();
      ctx.fillStyle = gen ? `rgba(255,${214 + (q*29)%36},150,0.9)` : '#1c2426';
      ctx.fillRect(glX + glW*0.72, ly - 2*S, glW*0.16, 4*S);
    }
    [[aRod, !!e._hasRods, accent], [aSteam, gen, '#e8f4ff'], [aCool, cOn, '#ffffff']].forEach(([a, on, col]) => {
      const vx = glX + glW*0.5, vy = a.y, vr = Math.min(glW*0.30, 9*S);
      ctx.fillStyle = '#1e2624'; ctx.beginPath(); ctx.arc(vx, vy, vr + 2*S, 0, Math.PI*2); _fillMetalG(ctx);
      ctx.strokeStyle = on ? col : '#5a6462'; ctx.lineWidth = 1.6*S;
      ctx.beginPath(); ctx.arc(vx, vy, vr, 0, Math.PI*2); ctx.stroke();
      // Six-spoke handwheel — the hex motif carried down to the fittings.
      for (let q = 0; q < 6; q++) { const a2 = q*Math.PI/3; ctx.beginPath(); ctx.moveTo(vx, vy); ctx.lineTo(vx + Math.cos(a2)*vr, vy + Math.sin(a2)*vr); ctx.stroke(); }
      if (on) { ctx.fillStyle = col; ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(vx, vy, vr + 5*S, 0, Math.PI*2); ctx.fill(); ctx.globalAlpha = 1; }
    });
    // The cool wall port carries a cryo tag: this reactor drinks Cryogenic Coolant.
    ctx.fillStyle = gen && !cOn ? '#ff5030' : (cOn ? '#ffffff' : '#48524f');
    ctx.font = `bold ${Math.max(4, 5*S)}px Courier New`; ctx.textAlign = 'center';
    ctx.fillText('CRYO', glX + glW*0.5, aCool.y + 17*S); ctx.textAlign = 'left';

    // ── Three intermediate heat exchangers ──
    loops.forEach((lp, i) => {
      // hex plinth
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; hexPath(lp.x + 5*S, lp.y + 6*S, lr*1.25, 0); ctx.fill();
      ctx.fillStyle = '#4a5552'; ctx.strokeStyle = '#1a2220'; ctx.lineWidth = S;
      hexPath(lp.x, lp.y, lr*1.25, 0); _fillMetalG(ctx); ctx.stroke();
      // insulated shell
      ctx.fillStyle = 'rgba(0,0,0,0.34)'; ctx.beginPath(); ctx.arc(lp.x + 4*S, lp.y + 5*S, lr, 0, Math.PI*2); ctx.fill();
      const lg = ctx.createRadialGradient(lp.x - lr*0.4, lp.y - lr*0.45, lr*0.08, lp.x, lp.y, lr);
      lg.addColorStop(0, '#c4d0cc'); lg.addColorStop(0.55, '#76847f'); lg.addColorStop(1, '#2a3432');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lp.x, lp.y, lr, 0, Math.PI*2); _fillMetalG(ctx);
      ctx.strokeStyle = '#141c1a'; ctx.lineWidth = 1.4*S; ctx.stroke();
      ctx.strokeStyle = 'rgba(20,28,26,0.35)'; ctx.lineWidth = 1.2*S;
      [0.82, 0.62].forEach(fr => { ctx.beginPath(); ctx.arc(lp.x, lp.y, lr*fr, 0, Math.PI*2); ctx.stroke(); });
      // Sodium temperature ring round the head while the loop carries heat.
      if (gen || heat > 0.3) {
        const beat = 0.55 + 0.3*Math.sin(t*2.2 + i*2.1);
        ctx.strokeStyle = heat > 0.75 ? `rgba(255,70,40,${beat.toFixed(3)})` : `rgba(255,160,70,${beat.toFixed(3)})`;
        ctx.lineWidth = 2.2*S; ctx.beginPath(); ctx.arc(lp.x, lp.y, lr*0.72, 0, Math.PI*2); ctx.stroke();
      }
      // head manway with a bolt ring
      ctx.fillStyle = '#39423f'; ctx.strokeStyle = '#141a18'; ctx.lineWidth = S;
      ctx.beginPath(); ctx.arc(lp.x, lp.y, lr*0.3, 0, Math.PI*2); _fillMetalG(ctx); ctx.stroke();
      ctx.fillStyle = '#8a9692';
      for (let q = 0; q < 8; q++) { const a2 = q*Math.PI/4; ctx.beginPath(); ctx.arc(lp.x + Math.cos(a2)*lr*0.23, lp.y + Math.sin(a2)*lr*0.23, 1.1*S, 0, Math.PI*2); ctx.fill(); }
      // pump drum on the shoulder
      const pmx = lp.x + lr*0.62, pmy = lp.y - lr*0.62, pmr = lr*0.32;
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(pmx + 3*S, pmy + 4*S, pmr, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#2e3836'; ctx.strokeStyle = '#101614'; ctx.beginPath(); ctx.arc(pmx, pmy, pmr, 0, Math.PI*2); _fillMetalG(ctx); ctx.stroke();
      _fcFan(pmx, pmy, pmr*0.78, S, t + i*0.8, gen, 7);
      label(`IHX${i + 1}`, lp.x, lp.y + lr*1.25 + 7*S, gen);
    });

    // ── Hexagonal containment: a raised prism ──
    ctx.fillStyle = 'rgba(0,0,0,0.40)'; hexPath(dcx + 9*S, dcy + dep + 10*S, dr + 2*S, Math.PI/6); ctx.fill();
    const wg = ctx.createLinearGradient(0, dcy, 0, dcy + dr + dep);
    wg.addColorStop(0, '#5c6863'); wg.addColorStop(1, '#2a3330');
    ctx.fillStyle = wg; hexPath(dcx, dcy + dep, dr, Math.PI/6); _fillMetalG(ctx);
    ctx.strokeStyle = '#141a18'; ctx.lineWidth = 1.4*S; ctx.stroke();
    // corner arrises down the south walls
    ctx.strokeStyle = 'rgba(10,14,12,0.6)'; ctx.lineWidth = S;
    [Math.PI/6, Math.PI/2, Math.PI*5/6].forEach(a => {
      const vx = dcx + Math.cos(a)*dr, vy = dcy + Math.sin(a)*dr;
      ctx.beginPath(); ctx.moveTo(vx, vy); ctx.lineTo(vx, vy + dep); ctx.stroke();
    });
    // roof
    const cg = ctx.createLinearGradient(dcx - dr, dcy - dr, dcx + dr, dcy + dr);
    cg.addColorStop(0, '#e4eae4'); cg.addColorStop(0.5, '#a6b0aa'); cg.addColorStop(1, '#56625e');
    ctx.fillStyle = cg; hexPath(dcx, dcy, dr, Math.PI/6); _fillMetalG(ctx);
    ctx.strokeStyle = '#1e2624'; ctx.lineWidth = 1.6*S; ctx.stroke();
    // roof panel seams: spokes to the corners and two concentric courses
    ctx.strokeStyle = 'rgba(30,40,36,0.28)'; ctx.lineWidth = S;
    for (let q = 0; q < 6; q++) {
      const a = Math.PI/6 + q*Math.PI/3;
      ctx.beginPath(); ctx.moveTo(dcx + Math.cos(a)*dr*0.68, dcy + Math.sin(a)*dr*0.68); ctx.lineTo(dcx + Math.cos(a)*dr, dcy + Math.sin(a)*dr); ctx.stroke();
    }
    [0.90, 0.78].forEach(fr => { hexPath(dcx, dcy, dr*fr, Math.PI/6); ctx.stroke(); });
    // a louvred vent on every facet
    for (let q = 0; q < 6; q++) {
      const a = q*Math.PI/3, fx = dcx + Math.cos(a)*dr*0.79, fy = dcy + Math.sin(a)*dr*0.79;
      ctx.save(); ctx.translate(fx, fy); ctx.rotate(a + Math.PI/2);
      const vw = dr*0.22, vh = dr*0.07;
      ctx.fillStyle = '#3e4844'; ctx.fillRect(-vw/2, -vh/2, vw, vh);
      ctx.strokeStyle = 'rgba(200,210,204,0.35)'; ctx.lineWidth = 0.7*S;
      for (let l = 1; l < 6; l++) { const lx = -vw/2 + vw*l/6; ctx.beginPath(); ctx.moveTo(lx, -vh/2 + S); ctx.lineTo(lx, vh/2 - S); ctx.stroke(); }
      ctx.restore();
    }
    // perimeter walkway handrail
    ctx.strokeStyle = 'rgba(216,168,32,0.75)'; ctx.lineWidth = 1.2*S;
    ctx.setLineDash([4*S, 3*S]); hexPath(dcx, dcy, dr*0.95, Math.PI/6); ctx.stroke(); ctx.setLineDash([]);
    // buttress pylons on the corners, each carrying a status lamp
    for (let q = 0; q < 6; q++) {
      const a = Math.PI/6 + q*Math.PI/3;
      const bx = dcx + Math.cos(a)*dr, by = dcy + Math.sin(a)*dr, bs = 6.5*S*Math.max(0.7, k);
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(bx - bs + 3*S, by - bs + 4*S, bs*2, bs*2);
      const bg = ctx.createLinearGradient(bx - bs, by - bs, bx + bs, by + bs);
      bg.addColorStop(0, '#b8c2bc'); bg.addColorStop(1, '#4e5a56');
      ctx.fillStyle = bg; ctx.strokeStyle = '#1e2624'; ctx.lineWidth = S;
      ctx.beginPath(); ctx.roundRect(bx - bs, by - bs, bs*2, bs*2, 1.5*S); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#0c1010'; ctx.beginPath(); ctx.arc(bx, by, 3.2*S, 0, Math.PI*2); ctx.fill();
      if (lampCol) {
        ctx.fillStyle = lampCol; ctx.beginPath(); ctx.arc(bx, by, 2.3*S, 0, Math.PI*2); ctx.fill();
        ctx.globalAlpha = 0.28; ctx.beginPath(); ctx.arc(bx, by, 7*S, 0, Math.PI*2); ctx.fill(); ctx.globalAlpha = 1;
      }
    }
    // reactor head: a steel disc on a bolt ring, over the core well
    ctx.fillStyle = '#1c2426'; ctx.beginPath(); ctx.arc(dcx, dcy, dr*0.67, 0, Math.PI*2); _fillMetalG(ctx);
    ctx.strokeStyle = '#0a0e10'; ctx.lineWidth = 2*S; ctx.stroke();
    ctx.fillStyle = '#7c8884';
    for (let q = 0; q < 30; q++) { const a = q*Math.PI/15; ctx.beginPath(); ctx.arc(dcx + Math.cos(a)*dr*0.645, dcy + Math.sin(a)*dr*0.645, 1.2*S, 0, Math.PI*2); ctx.fill(); }
    ctx.fillStyle = '#0e1416'; ctx.beginPath(); ctx.arc(dcx, dcy, dr*0.61, 0, Math.PI*2); _fillMetalG(ctx);

    // ── Core: a hexagonal assembly lattice, glowing with load and heat ──
    // Flat-top hex packing: columns step 1.5r, rows step √3·r and the odd
    // columns drop half a row. Anything else leaves the assemblies either
    // overlapping or floating apart. Three rings: 37 assemblies, each with
    // its control-rod drive showing as a dark stud.
    const cr = dr*0.098, sp = cr*1.06;
    const load = gen ? 1 : (rodPct > 0 ? 0.25 : 0.08);
    // The tint holds teal through normal running and only swings to orange
    // and then red over the top two thirds of the heat climb — a core that
    // pinked at the first degree would read as in trouble when it is fine.
    const hm = Math.max(0, (heat - 0.35)/0.65);
    const rC = Math.round(64 + 191*hm), gC = Math.round(255 - 150*hm), bC = Math.round(208 - 190*hm);
    for (let q = -3; q <= 3; q++) for (let r2 = -3; r2 <= 3; r2++) {
      if (Math.abs(q + r2) > 3) continue;
      const ax = dcx + sp*1.5*q, ay = dcy + sp*Math.sqrt(3)*(r2 + q/2);
      const d = Math.hypot(ax - dcx, ay - dcy) / (sp*5);
      const flick = 0.72 + 0.28*Math.sin(t*2.4 + q*1.7 + r2*2.3);
      const lv = load*flick*(1 - d*0.4);
      ctx.fillStyle = `rgba(${rC},${gC},${bC},${(0.18 + 0.77*lv).toFixed(3)})`;
      hexPath(ax, ay, cr, 0); ctx.fill();
      ctx.strokeStyle = 'rgba(8,16,14,0.75)'; ctx.lineWidth = 0.8*S; ctx.stroke();
      ctx.fillStyle = 'rgba(6,12,10,0.7)'; ctx.beginPath(); ctx.arc(ax, ay, cr*0.3, 0, Math.PI*2); ctx.fill();
    }
    // Core halo.
    if (load > 0.2 || heat > 0.02) {
      const hb = crit ? 0.55 + 0.45*Math.sin(t*9) : 0.85 + 0.15*Math.sin(t*2.6);
      const hg = ctx.createRadialGradient(dcx, dcy, dr*0.1, dcx, dcy, dr*1.3);
      const a0 = (0.22*load + 0.55*heat)*hb;
      hg.addColorStop(0, `rgba(${rC},${Math.round(255 - 170*hm)},${bC},${a0.toFixed(3)})`);
      hg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(dcx, dcy, dr*1.3, 0, Math.PI*2); ctx.fill();
      if (heat > 0.5) _wfSmoke(dcx + dr*0.25, dcy - dr*0.7, S*(0.9 + heat), t, '255,238,228', true, 0.25 + 0.35*heat);
    }
    // Graphite reflector ring: a band of dark machined blocks round the
    // lattice, catching a cold silver light that circles it while it works.
    if (e._reflected) {
      const rr = dr*0.71;
      ctx.strokeStyle = '#121418'; ctx.lineWidth = 7*S; hexPath(dcx, dcy, rr, 0); ctx.stroke();
      // block joints round the band
      ctx.strokeStyle = 'rgba(80,86,96,0.8)'; ctx.lineWidth = 0.7*S;
      for (let q = 0; q < 24; q++) {
        const a = q*Math.PI/12, c0 = Math.cos(a), s0 = Math.sin(a);
        ctx.beginPath(); ctx.moveTo(dcx + c0*(rr - 3.2*S), dcy + s0*(rr - 3.2*S)); ctx.lineTo(dcx + c0*(rr + 3.2*S), dcy + s0*(rr + 3.2*S)); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(170,180,196,0.7)'; ctx.lineWidth = 1.1*S; hexPath(dcx, dcy, rr + 3.4*S, 0); ctx.stroke();
      ctx.strokeStyle = 'rgba(120,130,146,0.5)'; ctx.lineWidth = 0.8*S; hexPath(dcx, dcy, rr - 3.4*S, 0); ctx.stroke();
      // a cold silver glint chasing round the band
      const sweep = t*0.9;
      for (let q = 0; q < 6; q++) {
        const a0 = q*Math.PI/3, a1 = a0 + Math.PI/3;
        const lit = Math.pow(Math.max(0, Math.cos(sweep - (a0 + Math.PI/6))), 2);
        if (lit < 0.05) continue;
        const p0 = [dcx + Math.cos(a0)*rr, dcy + Math.sin(a0)*rr], p1 = [dcx + Math.cos(a1)*rr, dcy + Math.sin(a1)*rr];
        ctx.strokeStyle = `rgba(200,220,255,${(0.35*lit).toFixed(3)})`; ctx.lineWidth = 6*S;
        ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
        ctx.strokeStyle = `rgba(240,246,255,${(0.95*lit).toFixed(3)})`; ctx.lineWidth = 1.8*S;
        ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
      }
    }

    // ── Rotating shield plug: two eccentric decks over the core ──
    // This is how a fast reactor is refuelled — the decks index round until
    // the transfer arm sits over the assembly being swapped.
    const spin = gen ? t*0.10 : 0.8;
    ctx.save(); ctx.translate(dcx, dcy);
    [[dr*0.60, spin, 'rgba(150,164,158,0.55)'], [dr*0.34, -spin*1.7, 'rgba(184,198,190,0.6)']].forEach(([pr, ang, col], i) => {
      ctx.save(); ctx.rotate(ang); ctx.translate(i ? dr*0.16 : 0, 0);
      ctx.strokeStyle = col; ctx.lineWidth = 2*S;
      ctx.beginPath(); ctx.arc(0, 0, pr, 0, Math.PI*2); ctx.stroke();
      ctx.strokeStyle = 'rgba(210,222,214,0.35)'; ctx.lineWidth = 1.2*S;
      for (let q = 0; q < 6; q++) { const a2 = q*Math.PI/3; ctx.beginPath(); ctx.moveTo(Math.cos(a2)*pr*0.55, Math.sin(a2)*pr*0.55); ctx.lineTo(Math.cos(a2)*pr, Math.sin(a2)*pr); ctx.stroke(); }
      // Index key on the rim; the inner deck carries the transfer arm.
      ctx.fillStyle = gen ? accent : '#5a6461';
      ctx.beginPath(); ctx.arc(pr, 0, 2.4*S, 0, Math.PI*2); ctx.fill();
      if (i) {
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(2*S, -2*S, pr, 6*S);
        ctx.fillStyle = '#c8a828'; ctx.strokeStyle = '#4a3a10'; ctx.lineWidth = S;
        ctx.fillRect(0, -3*S, pr*0.9, 6*S); ctx.strokeRect(0, -3*S, pr*0.9, 6*S);
        ctx.fillStyle = '#2a2a24'; ctx.fillRect(pr*0.62, -4.5*S, 6*S, 9*S);
      }
      ctx.restore();
    });
    ctx.restore();
    ctx.fillStyle = '#5e6a66'; ctx.strokeStyle = '#141c1a'; ctx.lineWidth = S;
    ctx.beginPath(); ctx.arc(dcx, dcy, dr*0.13, 0, Math.PI*2); _fillMetalG(ctx); ctx.stroke();
    _wfTrefoil(dcx, dcy, dr*0.1, '#e8c820', '#1a1608');

    // ── Decay-heat air coolers ──
    // Two forced-draft banks. They run with the plant and keep running on a
    // hot core, so spinning fans over a dark reactor mean it is shedding heat.
    const fansOn = gen || heat > 0.25;
    [X(9.2), X(12.45)].forEach((bx, b) => {
      _wfShadow(bx, drY, drW, drH, S, 3*S);
      ctx.fillStyle = '#3c4644'; ctx.strokeStyle = '#141c1a'; ctx.lineWidth = 1.4*S;
      ctx.beginPath(); ctx.roundRect(bx, drY, drW, drH, 3*S); _fillMetalG(ctx); ctx.stroke();
      // finned coil showing between the fan shrouds
      ctx.strokeStyle = 'rgba(150,170,164,0.25)'; ctx.lineWidth = 0.7*S;
      for (let fx = bx + 4*S; fx < bx + drW - 3*S; fx += 2.5*S) { ctx.beginPath(); ctx.moveTo(fx, drY + 3*S); ctx.lineTo(fx, drY + drH - 3*S); ctx.stroke(); }
      for (let q = 0; q < 3; q++) {
        const fx = bx + drW*(q + 0.5)/3, fy = drY + drH*0.5, fr = Math.min(drW/3, drH)*0.40;
        ctx.fillStyle = '#1a2220'; ctx.beginPath(); ctx.arc(fx, fy, fr + 2*S, 0, Math.PI*2); _fillMetalG(ctx);
        _fcFan(fx, fy, fr, S, t + q*0.4 + b, fansOn, 9);
      }
      ctx.fillStyle = fansOn ? accent : '#2a3432';
      ctx.fillRect(bx + drW - 7*S, drY + 3*S, 4*S, 3*S);
    });
    label('DECAY HEAT COOLERS', X(12.3), drY + drH + 8*S, fansOn);

    // ── Steam generator hall: four generators on a 2×2 grid ──
    _wfShadow(sgX, sgY, sgW, sgH, S, 3*S);
    const sgg = ctx.createLinearGradient(sgX, sgY, sgX + sgW, sgY + sgH);
    sgg.addColorStop(0, '#56625e'); sgg.addColorStop(1, '#323c39');
    ctx.fillStyle = sgg; ctx.strokeStyle = '#141c1a'; ctx.lineWidth = 1.5*S;
    ctx.beginPath(); ctx.roundRect(sgX, sgY, sgW, sgH, 3*S); _fillMetalG(ctx); ctx.stroke();
    ctx.strokeStyle = 'rgba(64,255,208,0.12)'; ctx.lineWidth = S;
    ctx.strokeRect(sgX + 3*S, sgY + 3*S, sgW - 6*S, sgH - 6*S);
    // grated walkways between the generators
    ctx.fillStyle = 'rgba(20,26,24,0.55)';
    ctx.fillRect(sgX + sgW*0.5 - 3*S, sgY + 5*S, 6*S, sgH - 10*S);
    ctx.fillRect(sgX + 5*S, sgY + sgH*0.5 - 3*S, sgW - 10*S, 6*S);
    for (let i = 0; i < 4; i++) {
      const cx2 = sgX + sgW*(0.27 + 0.46*(i % 2)), cy2 = sgY + sgH*(0.26 + 0.48*Math.floor(i/2));
      const r2 = Math.min(sgW*0.19, sgH*0.16);
      ctx.strokeStyle = 'rgba(216,168,32,0.7)'; ctx.lineWidth = 1.2*S;
      ctx.setLineDash([3*S, 2*S]); ctx.beginPath(); ctx.arc(cx2, cy2, r2 + 3.5*S, 0, Math.PI*2); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(cx2 + 3*S, cy2 + 4*S, r2, 0, Math.PI*2); ctx.fill();
      const cgr = ctx.createRadialGradient(cx2 - r2*0.35, cy2 - r2*0.35, 1, cx2, cy2, r2);
      cgr.addColorStop(0, '#dce4de'); cgr.addColorStop(0.6, '#818c88'); cgr.addColorStop(1, '#2e3836');
      ctx.fillStyle = cgr; ctx.beginPath(); ctx.arc(cx2, cy2, r2, 0, Math.PI*2); _fillMetalG(ctx);
      ctx.strokeStyle = '#1c2422'; ctx.lineWidth = S; ctx.stroke();
      ctx.strokeStyle = 'rgba(28,36,34,0.35)'; ctx.beginPath(); ctx.arc(cx2, cy2, r2*0.7, 0, Math.PI*2); ctx.stroke();
      ctx.fillStyle = '#2e3836'; ctx.beginPath(); ctx.arc(cx2, cy2, r2*0.32, 0, Math.PI*2); _fillMetalG(ctx);
      if (gen) { ctx.fillStyle = `rgba(255,160,90,${0.35 + 0.22*Math.sin(t*2 + i)})`; ctx.beginPath(); ctx.arc(cx2, cy2, r2*0.24, 0, Math.PI*2); ctx.fill(); }
      _wfSmoke(cx2 + r2*0.5, cy2 - r2*0.5, S*0.85, t + i*0.6, '238,244,242', gen, 0.5);
    }
    label('STEAM GEN x4', sgX + sgW*0.5, sgY + sgH + 9*S, gen);

    // ── Control block: roof plant, readout and annunciators ──
    _fcBuilding(cbX, cbY, cbW, cbH, S, t, {
      lit: gen, spin: gen, wall: '#2e3836', roof0: '#7a8682', roof1: '#525e5a',
      units: [[0.22, 0.86], [0.5, 0.86], [0.78, 0.86]],
    });
    const panX = cbX + 4*S, panY = cbY + 4*S, panW = cbW - 8*S, panH = (cbH - 4*S)*0.70;
    ctx.fillStyle = '#04100c'; ctx.strokeStyle = '#10382c'; ctx.lineWidth = S;
    ctx.beginPath(); ctx.roundRect(panX, panY, panW, panH, 2*S); _fillMetalG(ctx); ctx.stroke();
    ctx.font = `${Math.max(4, S*5.5*Math.min(1.6, k*1.4))}px Courier New`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = gen ? '#00ffc0' : '#ff4040';
    ctx.fillText(`STM:${gen ? formatPower(Math.round(e._currentOutput||0)) : ' 0 kW'}`, panX + 3*S, panY + panH*0.13);
    ctx.fillStyle = rodPct < 0.2 ? '#ff6040' : accent;
    ctx.fillText(`MOX:${Math.round(rodPct*100).toString().padStart(3)}%`, panX + 3*S, panY + panH*0.31);
    ctx.fillStyle = wastePct > 0.8 ? '#ff8020' : '#60d0a0';
    ctx.fillText(`CSK:${Math.round(wastePct*100).toString().padStart(3)}%`, panX + 3*S, panY + panH*0.49);
    ctx.textBaseline = 'alphabetic';
    // Heat bar: the MK1 has 60s of margin, this has 35, so it gets a gauge.
    const hbX = panX + 3*S, hbY = panY + panH*0.61, hbW = panW - 6*S, hbH = Math.max(3*S, panH*0.09);
    ctx.fillStyle = '#0a1a16'; ctx.fillRect(hbX, hbY, hbW, hbH);
    ctx.fillStyle = heat > 0.75 ? '#ff4020' : heat > 0.4 ? '#ffb020' : accent;
    ctx.fillRect(hbX, hbY, hbW*Math.min(1, heat), hbH);
    ctx.strokeStyle = 'rgba(255,80,40,0.8)'; ctx.lineWidth = S;
    ctx.beginPath(); ctx.moveTo(hbX + hbW*0.75, hbY - S); ctx.lineTo(hbX + hbW*0.75, hbY + hbH + S); ctx.stroke();
    ctx.strokeStyle = '#1e4a3c'; ctx.strokeRect(hbX, hbY, hbW, hbH);
    // Annunciator row: fuel, coolant, steam, casks, reflector, core heat.
    // Green is good, amber wants attention, flashing red is a fault. A plant
    // with nothing in it (or the placement ghost) shows them all dark.
    const live = gen || !!e._hasRods || cOn || heat > 0 || rodPct > 0 || wastePct > 0;
    const OK = '#30e090', WARN = '#ffb020', FAULT = flash ? '#ff3020' : '#501810', OFF = '#1a2622';
    const ann = !live ? [OFF, OFF, OFF, OFF, OFF, OFF] : [
      e._hasRods ? OK : WARN,
      cOn ? OK : (gen ? FAULT : OFF),
      gen ? OK : OFF,
      wastePct > 0.9 ? FAULT : wastePct > 0.7 ? WARN : OK,
      e._reflected ? OK : OFF,
      heat > 0.75 ? FAULT : heat > 0.4 ? WARN : OK,
    ];
    const anY = panY + panH*0.80, anW = (panW - 6*S)/6;
    ann.forEach((col, q) => {
      const ax = panX + 3*S + anW*q;
      ctx.fillStyle = col; ctx.fillRect(ax + 1*S, anY, anW - 2*S, Math.max(3*S, panH*0.12));
      if (col !== OFF && col !== '#501810') { ctx.globalAlpha = 0.25; ctx.fillRect(ax - 1*S, anY - 2*S, anW + 2*S, Math.max(3*S, panH*0.12) + 4*S); ctx.globalAlpha = 1; }
    });

    // ── MOX magazine (fuel IN) ──
    // Dry storage, laid out on a widely spaced hex grid: MOX is kept apart
    // by geometry so the store itself can never go critical. The cells fill
    // with the rod buffer, so a starved reactor is visibly empty.
    _wfShadow(mgX, mgY, mgW, mgH, S, 3*S);
    ctx.fillStyle = '#4c5450'; ctx.strokeStyle = '#191f1d'; ctx.lineWidth = 1.5*S;
    ctx.beginPath(); ctx.roundRect(mgX, mgY, mgW, mgH, 3*S); _fillMetalG(ctx); ctx.stroke();
    ctx.fillStyle = '#10161a'; _fillRectMetalG(ctx, mgX + 5*S, mgY + 5*S, mgW - 10*S, mgH - 10*S);
    const mCols = 10, mRows = 4, mTotal = mCols*mRows, mLit = Math.round(rodPct*mTotal);
    const mcw = (mgW - 12*S)/mCols, mch = (mgH - 12*S)/mRows;
    for (let r2 = 0; r2 < mRows; r2++) for (let q = 0; q < mCols; q++) {
      const idx = r2*mCols + q;
      const ax = mgX + 6*S + mcw*(q + 0.5) + (r2 % 2 ? mcw*0.25 : -mcw*0.1);
      const ay = mgY + 6*S + mch*(r2 + 0.5);
      const on2 = idx < mLit;
      ctx.fillStyle = on2 ? `rgba(64,255,208,${(0.45 + 0.3*Math.sin(t*1.6 + idx)).toFixed(3)})` : 'rgba(70,80,78,0.35)';
      hexPath(ax, ay, Math.min(mcw, mch)*0.36, 0); ctx.fill();
      ctx.strokeStyle = 'rgba(10,18,16,0.7)'; ctx.lineWidth = 0.8*S; ctx.stroke();
    }
    // Transfer arm tracking across the magazine while the reactor runs.
    const arX = mgX + 6*S + (mgW - 18*S)*(0.5 + 0.44*Math.sin(t*(gen ? 0.35 : 0)));
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(arX + 3*S, mgY + 2*S, 6*S, mgH);
    ctx.fillStyle = '#c8a828'; ctx.strokeStyle = '#4a3a10'; ctx.lineWidth = S;
    ctx.fillRect(arX, mgY - 2*S, 6*S, mgH + 4*S); ctx.strokeRect(arX, mgY - 2*S, 6*S, mgH + 4*S);
    label('MOX MAGAZINE', mgX + mgW*0.5, mgY - 4*S, gen || rodPct > 0);

    // ── Graphite reflector store (GRAPHITE IN) ──
    // A rack of hexagonal reflector blocks waiting to go in, filling with the
    // block store, fed by a short belt up from the port.
    if (aGr) {
      ctx.save();
      if (!grOpen) ctx.globalAlpha *= 0.45;
      _wfShadow(rx, ry, rw, rh, S, 2*S);
      ctx.fillStyle = '#34383e'; ctx.strokeStyle = '#121418'; ctx.lineWidth = 1.2*S;
      ctx.beginPath(); ctx.roundRect(rx, ry, rw, rh, 2*S); _fillMetalG(ctx); ctx.stroke();
      ctx.fillStyle = '#16181c'; _fillRectMetalG(ctx, rx + 3*S, ry + 3*S, rw - 6*S, rh - 6*S);
      const cols2 = 9, rows2 = 3, lit2 = Math.round(grPct*cols2*rows2);
      const cw2 = (rw - 8*S)/cols2, ch2 = (rh - 8*S)/rows2;
      for (let r2 = 0; r2 < rows2; r2++) for (let q = 0; q < cols2; q++) {
        const idx = r2*cols2 + q, bx = rx + 4*S + cw2*(q + 0.5), by = ry + 4*S + ch2*(r2 + 0.5), br = Math.min(cw2, ch2)*0.44;
        if (idx < lit2) {
          const bg = ctx.createLinearGradient(bx - br, by - br, bx + br, by + br);
          bg.addColorStop(0, '#9aa0aa'); bg.addColorStop(0.4, '#3a3e46'); bg.addColorStop(1, '#16171a');
          ctx.fillStyle = bg; hexPath(bx, by, br, 0); ctx.fill();
          ctx.fillStyle = '#060607'; ctx.beginPath(); ctx.arc(bx, by, br*0.25, 0, Math.PI*2); ctx.fill();
        } else {
          ctx.strokeStyle = 'rgba(90,96,104,0.35)'; ctx.lineWidth = 0.7*S; hexPath(bx, by, br, 0); ctx.stroke();
        }
      }
      label(e._reflected ? 'REFLECTOR +20%' : 'GRAPHITE', rx + rw*0.5, ry - 4*S, !!e._reflected, '#d8e0ee');
      ctx.restore();
    }

    // ── Dry cask farm (SPENT FUEL OUT) ──
    // Two rows of casks on a hardstand, served by a gantry crane that runs
    // along the rows while fuel is coming out.
    _wfShadow(ckX, ckY, ckW, ckH, S, 2*S);
    ctx.fillStyle = '#4a4c32'; ctx.strokeStyle = '#1e2014'; ctx.lineWidth = 1.2*S;
    ctx.beginPath(); ctx.roundRect(ckX, ckY, ckW, ckH, 2*S); _fillMetalG(ctx); ctx.stroke();
    _wfHazardStripe(ckX, ckY, ckW, 4*S, S);
    ctx.fillStyle = 'rgba(120,122,96,0.25)'; ctx.fillRect(ckX + 4*S, ckY + 8*S, ckW - 8*S, ckH - 12*S);
    const casks = 14, perRow = 7;
    for (let q = 0; q < casks; q++) {
      const col = q % perRow, row = Math.floor(q / perRow);
      const cx3 = ckX + ckW*(0.09 + col*0.118), cy3 = ckY + ckH*(0.42 + row*0.34), r3 = Math.min(ckW*0.045, ckH*0.14);
      const filled = q < Math.round(wastePct*casks);
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.arc(cx3 + 2*S, cy3 + 2.5*S, r3, 0, Math.PI*2); ctx.fill();
      const kg = ctx.createRadialGradient(cx3 - r3*0.35, cy3 - r3*0.35, 1, cx3, cy3, r3);
      kg.addColorStop(0, filled ? '#c8c890' : '#55574a'); kg.addColorStop(1, filled ? '#6a6a30' : '#2a2c22');
      ctx.fillStyle = kg; ctx.beginPath(); ctx.arc(cx3, cy3, r3, 0, Math.PI*2); _fillMetalG(ctx);
      ctx.strokeStyle = '#161810'; ctx.lineWidth = S; ctx.stroke();
      ctx.strokeStyle = filled ? 'rgba(255,235,140,0.4)' : 'rgba(120,124,104,0.2)';
      ctx.beginPath(); ctx.arc(cx3, cy3, r3*0.55, 0, Math.PI*2); ctx.stroke();
    }
    // gantry rails and the bridge riding on them
    ctx.fillStyle = '#2a2c22';
    ctx.fillRect(ckX + 3*S, ckY + 6*S, ckW - 6*S, 1.6*S); ctx.fillRect(ckX + 3*S, ckY + ckH - 4*S, ckW - 6*S, 1.6*S);
    const gx = ckX + 6*S + (ckW*0.82 - 12*S)*(0.5 + 0.5*Math.sin(t*(e._wasteOut ? 0.3 : 0) + 1.1));
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(gx + 3*S, ckY + 6*S, 6*S, ckH - 8*S);
    ctx.fillStyle = '#d8a820'; ctx.strokeStyle = '#4a3a10'; ctx.lineWidth = S;
    ctx.fillRect(gx, ckY + 4*S, 6*S, ckH - 6*S); ctx.strokeRect(gx, ckY + 4*S, 6*S, ckH - 6*S);
    ctx.fillStyle = '#2a2a24'; ctx.fillRect(gx - 1.5*S, ckY + ckH*(0.42 + 0.17*Math.sin(t*(e._wasteOut ? 0.7 : 0))), 9*S, 7*S);
    _wfTrefoil(ckX + ckW*0.93, ckY + ckH*0.30, Math.min(7*S, ckH*0.13), '#e8c820', '#1a1608');
    label('DRY CASK STORE', ckX + ckW*0.5, ckY - 4*S, !!e._wasteOut || wastePct > 0, '#e0e070');

    // ── Cryogenic Coolant surge tank ──
    _fcVTank(tkX, tkY, tkR, S, { shell: ['#f6f4ff', '#b8b0d8', '#58527a'], band: cOn ? 'rgba(176,144,255,0.95)' : '#4a4660', ladderAngle: 2.4 });
    if (cOn) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let q = 0; q < 6; q++) {
        if (Math.sin(t*3 + q*1.9) < 0.4) continue;
        const a = q*1.05 + 0.3, rr = tkR*(0.35 + 0.1*(q % 3));
        ctx.beginPath(); ctx.arc(tkX + Math.cos(a)*rr, tkY + Math.sin(a)*rr, 1.2*S, 0, Math.PI*2); ctx.fill();
      }
      _wfSmoke(tkX - tkR*0.3, tkY - tkR*0.5, S*0.7, t, '226,220,255', true, 0.3);
    }
    label('CRYO', tkX, tkY + tkR + 9*S, cOn, '#c8b8ff');

    // ── Ventilation stack + aviation lights ──
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(vsX + 5*S, vsY + 6*S, vsR, 0, Math.PI*2); ctx.fill();
    [1, 0.78, 0.56, 0.34].forEach((rf, i) => { ctx.fillStyle = i % 2 ? '#e8e8e0' : '#c83020'; ctx.beginPath(); ctx.arc(vsX, vsY, vsR*rf, 0, Math.PI*2); _fillMetalG(ctx); });
    ctx.fillStyle = '#1a1a18'; ctx.beginPath(); ctx.arc(vsX, vsY, vsR*0.2, 0, Math.PI*2); ctx.fill();
    const av = Math.sin(t*3) > 0.3;
    [[vsX + vsR*0.7, vsY - vsR*0.7], [sgX + sgW - 6*S, sgY + 6*S]].forEach(([lx, ly]) => {
      ctx.fillStyle = av ? '#ff3020' : '#501810';
      ctx.beginPath(); ctx.arc(lx, ly, 2.5*S, 0, Math.PI*2); ctx.fill();
      if (av) { ctx.fillStyle = 'rgba(255,60,40,0.25)'; ctx.beginPath(); ctx.arc(lx, ly, 8*S, 0, Math.PI*2); ctx.fill(); }
    });

    // ── Ports ──
    if (aGr) {
      ctx.save(); if (!grOpen) ctx.globalAlpha *= 0.45;
      _portBelt(aGr, S, t, { belt: '#c8d0dc', label: grOpen ? 'GRAPHITE IN' : 'GRAPHITE IN (LOCKED)', on: !!e._hasGraphite, out: false });
      ctx.restore();
    }
    _portBelt(aRod,   S, t, { belt: accent, label: 'MOX IN',    on: !!e._hasRods, out: false });
    _portPipe(aSteam, S, t, { fluid: '#e8f4ff', label: 'STEAM OUT', on: gen, out: true, flow: gen });
    _portPipe(aCool,  S, t, { fluid: '#ffffff', label: 'CRYO IN',   on: cOn, out: false, flow: cOn });
    _portBelt(aWaste, S, t, { belt: '#d0e040', label: 'SPENT FUEL OUT', on: !!e._wasteOut, out: true });

    _wfPlate(crit ? 'CORE CRITICAL' : 'MOX FAST REACTOR', px + W*0.44, py + H*0.035, S, crit ? '#ff5030' : accent, gen || crit);
    _wfLamp(px + W - 7*S, py + 7*S, S, t, gen ? accent : '#ff4040', true);
    ctx.restore();
  }

function renderCoolingTower(e, px, py, t) {
    if (RenderSplit.wholePass(e, () => renderCoolingTower(e, px, py, t))) return;
    if (_nkOK(e, 'ct', 9, 10)) return _ctArt(e, px, py, t);
    // Natural-draft hyperboloid: a gently waisted concrete shell (true
    // hyperbola, not the old squared curve), ribbed and weathered, standing
    // on raked air-intake legs over a rippling basin, with a billowing plume,
    // rim aviation lights and a pump house on each line. Ports come from
    // CoolingTowerSystem.getStubs() (H₂O IN on the left face, COOL OUT one
    // row lower on the right). No backdrop. Shares the _wf* helpers.
    const def = EntityDefs[T.COOLINGTOWER];
    const W   = (e.width || def.width) * TILE, H = (e.height || def.height) * TILE;
    const cx  = px + W/2;
    const on  = e.powered;
    // Working only while a reactor is actually drawing on it (_active, set
    // by NuclearSystem.resolveCooling) — a pipe merely touching a port isn't flow.
    const act = !!e._active && !!e._hotConnected && !!e._coolConnected && on && !e._pumpTripped;
    const S   = TILE / 40;
    const accent = '#60c0e0';
    // Static/animated split (spec after this function): Sp the baked tower,
    // Ap the rim lights and status lamp. Its plume is CoolingTowerPlume's.
    const Sp = SplitPhase.wantStatic(), Ap = SplitPhase.wantOver();
    ctx.save();

    const cst   = CoolingTowerSystem.getStubs(e);
    const aHot  = _portAnchor(e, px, py, W, H, cst.hotIn);
    const aCool = _portAnchor(e, px, py, W, H, cst.coldOut);

    const topY = py + H*0.12, baseY = py + H*0.82, footY = py + H*0.90;
    const waistY = topY + (baseY - topY)*0.34;
    const waistHW = W*0.245, baseHW = W*0.345;
    // hw(y) = a·√(1 + ((y − waist)/b)²) — b is set so the base lands on baseHW.
    const b = (baseY - waistY) / Math.sqrt((baseHW/waistHW)**2 - 1);
    const hw = (y) => waistHW * Math.sqrt(1 + ((y - waistY)/b)**2);
    const topHW = hw(topY);
    const shellPath = (dx, dy) => {
      ctx.beginPath();
      const N = 28;
      for (let i = 0; i <= N; i++) { const y = topY + (baseY - topY)*i/N; const x = cx - hw(y); i ? ctx.lineTo(x + dx, y + dy) : ctx.moveTo(x + dx, y + dy); }
      for (let i = N; i >= 0; i--) { const y = topY + (baseY - topY)*i/N; ctx.lineTo(cx + hw(y) + dx, y + dy); }
      ctx.closePath();
    };

    // ── Pump houses + pipework: hot line into the basin, cooled line back out ──
    const pk = Math.min(1.4, W / (7*TILE));   // pump houses grow a little with the tower
    const phW = 18*S*pk, phH = 16*S*pk;
    const hpX = px + 16*S, hpY = aHot.y - phH/2;
    const cpX = px + W - 16*S - phW, cpY = aCool.y - phH/2;
    if (Sp) {
    _wfPipe([[px + 12*S, aHot.y], [hpX, aHot.y]], S, t, act, 'rgba(70,140,225,0.95)');
    _wfPipe([[hpX + phW*0.5, hpY + phH], [hpX + phW*0.5, footY - 2*S], [cx - baseHW*0.75, footY - 2*S]], S, t, act, 'rgba(70,140,225,0.95)');
    _wfPipe([[cx + baseHW*0.75, footY + 3*S], [cpX + phW*0.5, footY + 3*S], [cpX + phW*0.5, cpY + phH]], S, t, act, 'rgba(90,200,255,0.95)');
    _wfPipe([[cpX + phW, aCool.y], [px + W - 12*S, aCool.y]], S, t, act, 'rgba(90,200,255,0.95)');

    // ── Ground shadow cast by the shell ──
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; shellPath(10*S, 12*S); ctx.fill();

    // ── Cooling basin ──
    const bRX = baseHW*1.06, bRY = 11*S, bCY = footY - 1*S;
    ctx.fillStyle = '#6a6e68'; ctx.beginPath(); ctx.ellipse(cx, bCY, bRX + 3*S, bRY + 3*S, 0, 0, Math.PI*2); _fillMetalG(ctx);
    const wg = ctx.createLinearGradient(cx - bRX, 0, cx + bRX, 0);
    wg.addColorStop(0, act ? '#1e6a90' : '#1a3a48'); wg.addColorStop(0.5, act ? '#3aa0c8' : '#24505e'); wg.addColorStop(1, act ? '#1e6a90' : '#1a3a48');
    ctx.fillStyle = wg; ctx.beginPath(); ctx.ellipse(cx, bCY, bRX, bRY, 0, 0, Math.PI*2); _fillMetalG(ctx);
    BldWater.draw(ctx, 'ell', cx - bRX, bCY - bRY, bRX*2, bRY*2, t, { depth: 0.5, still: !act });
    if (act) {
      for (let q = 0; q < 3; q++) {
        const p = (t*0.5 + q/3) % 1;
        ctx.strokeStyle = `rgba(210,240,255,${0.5*(1 - p)})`; ctx.lineWidth = S;
        ctx.beginPath(); ctx.ellipse(cx, bCY, bRX*(0.2 + p*0.75), bRY*(0.2 + p*0.75), 0, 0, Math.PI*2); ctx.stroke();
      }
    }

    // ── Air-intake legs (raked diagonal columns) ──
    const legs = 18;
    ctx.lineCap = 'round';
    for (let q = 0; q <= legs; q++) {
      const x = cx - baseHW + 2*baseHW*q/legs;
      const dx = (q % 2 ? 5 : -5)*S;
      ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 2.6*S;
      ctx.beginPath(); ctx.moveTo(x + 2*S, baseY + 2*S); ctx.lineTo(x + dx + 2*S, footY - 1*S); ctx.stroke();
      ctx.strokeStyle = '#9a9e96'; ctx.lineWidth = 2*S;
      ctx.beginPath(); ctx.moveTo(x, baseY); ctx.lineTo(x + dx, footY - 3*S); ctx.stroke();
    }

    // ── Shell ──
    const sg = ctx.createLinearGradient(cx - baseHW, 0, cx + baseHW, 0);
    sg.addColorStop(0, '#8e948e'); sg.addColorStop(0.3, '#e2e5de'); sg.addColorStop(0.6, '#b0b4ae'); sg.addColorStop(1, '#62665f');
    ctx.fillStyle = sg; shellPath(0, 0); _fillMetalG(ctx);
    ctx.save(); shellPath(0, 0); ctx.clip();
    // shade the flare below the waist a touch darker — reads as curvature
    const vg = ctx.createLinearGradient(0, topY, 0, baseY);
    vg.addColorStop(0, 'rgba(0,0,0,0.06)'); vg.addColorStop((waistY - topY)/(baseY - topY), 'rgba(255,255,255,0.05)'); vg.addColorStop(1, 'rgba(0,0,0,0.16)');
    ctx.fillStyle = vg; ctx.fillRect(cx - baseHW, topY, baseHW*2, baseY - topY);
    ctx.strokeStyle = 'rgba(40,44,40,0.14)'; ctx.lineWidth = S;
    for (let fq = -0.9; fq <= 0.91; fq += 0.12) {
      ctx.beginPath();
      for (let i = 0; i <= 20; i++) { const y = topY + (baseY - topY)*i/20; const x = cx + fq*hw(y); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(40,44,40,0.10)';
    for (let i = 1; i < 11; i++) { const y = topY + (baseY - topY)*i/11; ctx.beginPath(); ctx.moveTo(cx - hw(y), y); ctx.lineTo(cx + hw(y), y); ctx.stroke(); }
    ctx.fillStyle = 'rgba(60,64,58,0.10)';
    for (let q = 0; q < 9; q++) { const x = cx - topHW*0.85 + q*topHW*0.21; ctx.fillRect(x, topY, 2.5*S, (baseY - topY)*(0.2 + ((q*37) % 5)*0.07)); }
    ctx.restore();
    ctx.strokeStyle = '#4a4e48'; ctx.lineWidth = 1.2*S; shellPath(0, 0); ctx.stroke();
    ctx.strokeStyle = '#6a6e68'; ctx.lineWidth = 3*S;
    ctx.beginPath(); ctx.ellipse(cx, baseY, baseHW, 5*S, 0, 0, Math.PI); ctx.stroke();

    // ── Throat (top opening) with a walkway ring ──
    const tRY = topHW*0.22;
    ctx.fillStyle = '#c8ccc4'; ctx.beginPath(); ctx.ellipse(cx, topY, topHW + 2.5*S, tRY + 2.5*S, 0, 0, Math.PI*2); _fillMetalG(ctx);
    const ig = ctx.createRadialGradient(cx, topY + tRY*0.3, 1, cx, topY, topHW);
    ig.addColorStop(0, act ? 'rgba(255,190,130,0.5)' : '#1a2020'); ig.addColorStop(0.5, act ? '#3a4a50' : '#141a1a'); ig.addColorStop(1, '#0a0e0e');
    ctx.fillStyle = ig; ctx.beginPath(); ctx.ellipse(cx, topY, topHW, tRY, 0, 0, Math.PI*2); _fillMetalG(ctx);
    ctx.strokeStyle = '#eef0ea'; ctx.lineWidth = 1.2*S;
    ctx.beginPath(); ctx.ellipse(cx, topY, topHW + 1*S, tRY + 1*S, 0, Math.PI, Math.PI*2); ctx.stroke();
    ctx.strokeStyle = 'rgba(200,60,40,0.7)'; ctx.lineWidth = 0.8*S; ctx.setLineDash([2*S, 3*S]);
    ctx.beginPath(); ctx.ellipse(cx, topY, topHW + 2.5*S, tRY + 2.5*S, 0, 0, Math.PI*2); ctx.stroke(); ctx.setLineDash([]);

    }   // Sp

    // ── Plume ──
    // Not drawn here: see renderCoolingTowerPlumes below, which paints every
    // tower's steam after the whole scene.

    // ── Rim aviation lights ──
    const blink = Math.sin(t*3) > 0.2;
    if (Ap) [-1, 1].forEach(sd => {
      const lx = cx + sd*topHW*0.96, ly = topY + 1*S;
      ctx.fillStyle = blink ? '#ff3020' : '#501810'; ctx.beginPath(); ctx.arc(lx, ly, 2.2*S, 0, Math.PI*2); ctx.fill();
      if (blink) { ctx.fillStyle = 'rgba(255,60,40,0.25)'; ctx.beginPath(); ctx.arc(lx, ly, 7*S, 0, Math.PI*2); ctx.fill(); }
    });

    // ── Pump houses ──
    if (Sp) {
    [[hpX, hpY, !!e._hotConnected, '#4a90e0'], [cpX, cpY, !!e._coolConnected, '#5ac8ff']].forEach(([x, y, lit, col], i) => {
      _wfShadow(x, y, phW, phH, S, 2*S);
      ctx.fillStyle = '#5a6268'; ctx.strokeStyle = '#1a2024'; ctx.lineWidth = S;
      ctx.beginPath(); ctx.roundRect(x, y, phW, phH, 2*S); ctx.fill(); ctx.stroke();
      _fcFan(x + phW*0.5, y + phH*0.5, phH*0.3, S, t + i, act, 9);
      ctx.fillStyle = e._pumpTripped ? (Math.sin(t*8) > 0 ? '#ff3020' : '#501810') : lit && on ? col : '#2a2e30';
      ctx.beginPath(); ctx.arc(x + phW - 3*S, y + 3*S, 1.4*S, 0, Math.PI*2); ctx.fill();
      if (e._pumpTripped) {
        ctx.strokeStyle = `rgba(255,60,40,${(0.5 + 0.4*Math.sin(t*8)).toFixed(3)})`; ctx.lineWidth = 1.5*S;
        ctx.strokeRect(x - 1*S, y - 1*S, phW + 2*S, phH + 2*S);
      }
    });

    _portPipe(aHot,  S, t, { fluid: '#4a90e0', label: 'H₂O IN',   on: !!e._hotConnected,  out: false, flow: act });
    _portPipe(aCool, S, t, { fluid: '#5ac8ff', label: 'COOL OUT', on: !!e._coolConnected, out: true,  flow: act });

    const temp = e._waterTempOut;
    if (e._pumpTripped) _wfPlate(`PUMPS TRIPPED${e.powered ? `: ${Math.ceil(e._pumpRestart || 0)}s` : ''}`, cx, py + H*0.965, S, '#ff5030', true);
    else _wfPlate(temp != null ? `COOLING  ${Math.round(temp)}°C` : 'COOLING TOWER', cx, py + H*0.965, S, accent, act);
    }   // Sp
    if (Ap) _wfLamp(px + W - 7*S, py + 7*S, S, t, accent, on);
    ctx.restore();
  }

/* Static/animated split for the MK1 cooling tower, zoomed out
   (SPLIT_FAR_ZOOM). Its plume, the big motion, is drawn after the scene by
   CoolingTowerPlume whatever the cache does. In the sprite, the rim lights
   and the status lamp are live; the basin ripples, pipe flow and pump fans
   are a pixel or so across there and are baked. Closer in, or with the
   pumps tripped (their alarm flashes), it is baked whole. */
RenderSplit.register(T.COOLINGTOWER, {
  whole(e) { return Camera.zoom > SPLIT_FAR_ZOOM || !!e._pumpTripped; },
  key(e) {
    const act = !!e._active && !!e._hotConnected && !!e._coolConnected && e.powered && !e._pumpTripped;
    // (The temperature readout refreshes on the cache's 4s backstop.)
    return (act ? 'a' : '-') + (e.powered ? 'p' : '-') + (e._hotConnected ? 'h' : '-') + (e._coolConnected ? 'c' : '-');
  },
});

// ── Cooling tower steam ─────────────────────────────────────────────────
// Every MK1 tower's plume, painted once the whole scene is down (called from
// the render loop beside the lightning fires). Drawn inside the tower's own
// sprite, the column was sliced off where the cached bitmap's margin ended
// and painted over by whatever stood above the tower; out here it rises over
// everything and keeps moving whatever the sprite cache is doing.
//
// The look is a natural-draft plume: a dense, bright, near-opaque mass of
// billows boiling up out of the throat, lit on the sun side and grey on the
// underside, leaning downwind as it climbs, swelling and only thinning out
// near its top. It is built from one pre-shaded puff bitmap stamped many
// times at different sizes, so a screenful of towers costs drawImage calls
// rather than gradients.
//
// It builds up rather than switching on: when the tower starts, the steam
// first wisps out of the throat and the column climbs and thickens over
// PLUME_RISE seconds; when it stops, the column stays where it is and thins
// away over PLUME_FALL. Driven by the animation clock, so it holds while
// paused and keeps pace at 2×–10×. A tower already running when it is first
// drawn (a loaded save) starts at full.
//
// The Cryogenic Cooling Tower gets the same plume in a colder key: icy
// blue-white billows shaded steel-blue, a faint cyan glow down in its throat
// and ice crystals glinting in the lower column. (Its own sprite adds the
// heavy cold fog that spills down the shell and pools on the ground.)
const CoolingTowerPlume = (() => {
  const PLUME_RISE = 10, PLUME_FALL = 5, IDLE_HOLD = 3;
  const LIFE = 13;          // seconds a billow takes to climb the column
  const PUFFS = 26;         // billows in the column at once
  const _puff = {};

  // One cauliflower billow: a soft disc, its own little lobes round the
  // rim, shaded toward the lower right and lit at the upper left. Warm grey
  // for the MK1, an icy palette for the cryogenic tower.
  const PALETTES = {
    warm: { body: '255,255,255', shade: ['118,128,140', 0.55], shadeEdge: '150,160,170', hl: '255,255,255' },
    cold: { body: '214,238,255', shade: ['56,108,182', 0.72],  shadeEdge: '110,170,228', hl: '245,253,255' },
  };
  function puffSprite(kind = 'warm') {
    if (_puff[kind]) return _puff[kind];
    const P = PALETTES[kind];
    const N = 128, c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d');
    const blob = (x, y, r, a) => {
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${P.body},${a})`);
      gr.addColorStop(0.55, `rgba(${P.body},${a * 0.92})`);
      gr.addColorStop(1, `rgba(${P.body},0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    };
    blob(64, 66, 52, 1);
    for (let k = 0; k < 7; k++) {
      const a = k / 7 * Math.PI * 2 + 0.4;
      blob(64 + Math.cos(a) * 30, 66 + Math.sin(a) * 28, 26 + (k % 3) * 4, 0.9);
    }
    // Shade only where there is steam.
    g.globalCompositeOperation = 'source-atop';
    const sh = g.createRadialGradient(84, 92, 4, 76, 84, 70);
    sh.addColorStop(0, `rgba(${P.shade[0]},${P.shade[1]})`); sh.addColorStop(1, `rgba(${P.shadeEdge},0)`);
    g.fillStyle = sh; g.fillRect(0, 0, N, N);
    const hl = g.createRadialGradient(46, 42, 2, 50, 46, 46);
    hl.addColorStop(0, `rgba(${P.hl},0.9)`); hl.addColorStop(1, `rgba(${P.hl},0)`);
    g.fillStyle = hl; g.fillRect(0, 0, N, N);
    g.globalCompositeOperation = 'source-over';
    return (_puff[kind] = c);
  }

  // The tower's throat in world px — the same geometry renderCoolingTower /
  // renderCryoCoolingTower use. `mRX`/`mRY` is the mouth the steam comes up
  // through (the MK1's throat ellipse; the cryo tower's fan-deck ring).
  function throat(e) {
    if (e.type === T.COOLINGTOWER2) {
      if (_cctOK(e)) return _cctThroat(e);   // the rendered tower's throat
      const def = EntityDefs[T.COOLINGTOWER2];
      const W = (e.width || def.width) * TILE;
      const H_LAYOUT = (def.layoutHeight || 19) * TILE, H0 = 17 * TILE;
      const py = e.row * TILE;
      const topY = py + H0 * 0.155, baseY = py + H_LAYOUT - H0 * 0.335;
      const waistY = topY + (baseY - topY) * 0.40;
      const waistHW = W * 0.215, baseHW = W * 0.315;
      const b = (baseY - waistY) / Math.sqrt((baseHW / waistHW) ** 2 - 1);
      const hw = (y) => waistHW * Math.sqrt(1 + ((y - waistY) / b) ** 2);
      const topHW = hw(topY);
      return { cx: e.col * TILE + W / 2, topY, topHW, H: H_LAYOUT * 0.8,
               mRX: topHW * 1.04 * 0.9, mRY: topHW * 0.31 * 0.9, cold: true,
               // for the fog down the shell and on the ground (coldFog)
               baseY, footY: py + H_LAYOUT - H0 * 0.265, baseHW, hw, rimRX: topHW * 1.04 };
    }
    if (_nkOK(e, 'ct', 9, 10)) return _ctThroat(e);
    const def = EntityDefs[T.COOLINGTOWER];
    const W = (e.width || def.width) * TILE, H = (e.height || def.height) * TILE;
    const topY = e.row * TILE + H * 0.12, baseY = e.row * TILE + H * 0.82;
    const waistY = topY + (baseY - topY) * 0.34;
    const waistHW = W * 0.245, baseHW = W * 0.345;
    const b = (baseY - waistY) / Math.sqrt((baseHW / waistHW) ** 2 - 1);
    const topHW = waistHW * Math.sqrt(1 + ((topY - waistY) / b) ** 2);
    return { cx: e.col * TILE + W / 2, topY, topHW, H, mRX: topHW * 0.92, mRY: topHW * 0.22 * 0.92, cold: false };
  }

  // The wind the plume leans with, eased per tower over WIND_EASE seconds.
  // WindState.speed carries the turbulence that makes wind turbines flicker,
  // and every billow in the column is placed from it at once, so following
  // it frame by frame bobbed the whole plume up and down and twitched it
  // sideways. The slow trend, eased again here, moves it the way a real
  // plume answers the wind: a slow lean and settle. The direction is eased
  // as a vector so it swings the short way round.
  const WIND_EASE = 4;
  function easeWind(e, dt) {
    const ws = typeof WindState !== 'undefined' ? (WindState.trendSpeed ?? 0.3) : 0.3;
    const d  = typeof WindState !== 'undefined' && WindState.dir !== undefined ? WindState.dir : 0;
    const dx = Math.cos(d), dy = Math.sin(d);
    if (e._plumeWind === undefined) { e._plumeWind = ws; e._plumeWdx = dx; e._plumeWdy = dy; return; }
    const k = Math.min(1, dt / WIND_EASE);
    e._plumeWind += (ws - e._plumeWind) * k;
    e._plumeWdx  += (dx - e._plumeWdx) * k;
    e._plumeWdy  += (dy - e._plumeWdy) * k;
  }

  // Ramp the tower's plume level toward running / stopped. Returns the level
  // (0–1, how dense) and how far up the column the steam has climbed.
  function level(e, t) {
    // A wrecked tower is drawn as rubble (renderRuin): no shell, no throat,
    // so no plume at all, rather than one fading from a mouth that is gone.
    // Its powered/_active flags can't be trusted to say so: a wreck cut off
    // from the grid can keep the ones it had when it was hit.
    if (e._lightningDamaged || e._irreparable) { e._plumeLvl = 0; e._plumeReach = 0; e._plumeIdle = 0; return 0; }
    const act = !!e._active && !!e._hotConnected && !!e._coolConnected && e.powered && !e._pumpTripped;
    // For the few seconds after a save loads the cooling network is still
    // settling and a running tower can read as idle. The plume holds as it
    // was saved meanwhile, rather than fading out and building up again; a
    // save from before the plume was kept shows none until it has settled,
    // then starts at full if the tower is running.
    const grace = typeof PowerNetwork !== 'undefined' && PowerNetwork.inLoadGrace && PowerNetwork.inLoadGrace();
    if (e._plumeLvl === undefined) {
      if (grace) return 0;
      e._plumeLvl = act ? 1 : 0;
    }
    if (e._plumeReach === undefined) e._plumeReach = e._plumeLvl;
    const dt = Math.max(0, Math.min(0.5, t - (e._plumeT ?? t)));
    e._plumeT = t;
    easeWind(e, dt);
    if (grace) return e._plumeLvl;
    // A tower only starts to thin out once it has been idle for IDLE_HOLD
    // seconds: the cooling network can drop a running tower for a moment
    // (a line re-settling after a load or an edit nearby), and that blink
    // shouldn't empty the plume and grow it back.
    e._plumeIdle = act ? 0 : (e._plumeIdle || 0) + dt;
    if (act) e._plumeLvl = Math.min(1, e._plumeLvl + dt / PLUME_RISE);
    else if (e._plumeIdle > IDLE_HOLD) e._plumeLvl = Math.max(0, e._plumeLvl - dt / PLUME_FALL);
    if (act) e._plumeReach = e._plumeLvl;
    return e._plumeLvl;
  }

  // The cryogenic tower's other half: cold vapour is heavier than air, so
  // as well as the plume it spills over the rim, slides down the outside of
  // the shell hugging its curve, and pools on the ground as a flat, slow fog
  // creeping outward, ice crystals glinting in it. Out here with the plume
  // rather than in the tower's sprite, whose cached bitmap froze it and cut
  // the fog off at the footprint's edge.
  function coldFog(ctx, g, t, dens, prevA) {
    const { cx, topY, baseY, footY, baseHW, hw } = g;
    const S = TILE / 40;
    const fog = _cryoFogSprite();
    const puff = (x, y, rx, ry, a) => {
      if (a <= 0.004) return;
      ctx.globalAlpha = prevA * a * dens;
      ctx.drawImage(fog, x - rx, y - ry, rx * 2, ry * 2);
    };
    // Over the rim and down the shell: a short lift, then falling along
    // the curve, widening and thinning as it goes.
    for (let i = 0; i < 16; i++) {
      const ph = (t * 0.11 + i / 16 + (i % 2) * 0.03) % 1;
      const sd = i % 2 ? 1 : -1;
      const fall = Math.pow(ph, 1.4);
      const y = topY - Math.sin(Math.min(1, ph * 6) * Math.PI) * 5 * S + fall * (baseY - topY) * 0.96;
      const x = cx + sd * (hw(y) + (2 + ph * 12) * S + Math.sin(t * 0.7 + i) * 2.5 * S);
      const r = (10 + ph * 18) * S;
      puff(x, y, r * 1.2, r * 0.85, 0.62 * Math.sin(Math.min(1, ph * 1.1) * Math.PI));
    }
    // Pooling on the ground: wide, flat, slow, creeping out both ways.
    for (let i = 0; i < 20; i++) {
      const ph = (t * 0.06 + i / 20) % 1;
      const sd = i % 2 ? 1 : -1;
      const x = cx + sd * (baseHW * (0.2 + ph * 1.35)) + Math.sin(i * 1.9) * 8 * S;
      const y = footY + (1 + ph * 8 + Math.sin(i * 1.3) * 2.5) * S;
      const r = (16 + ph * 30) * S;
      puff(x, y, r * 1.7, r * 0.45, 0.6 * Math.min(1, ph * 5) * (1 - ph));
    }
    // Ice crystals glinting in the fog.
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 7; i++) {
      const tw = Math.sin(t * (2.1 + i * 0.37) + i * 5.1);
      if (tw < 0.82) continue;
      const gx = cx + Math.sin(i * 12.9898) * baseHW * 1.1;
      const gy = footY + (2 + (i % 3) * 3) * S - ((i * 7) % 5) * S;
      ctx.globalAlpha = prevA * (tw - 0.82) / 0.18 * 0.9 * dens;
      ctx.beginPath(); ctx.arc(gx, gy, 1.1 * S, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = prevA;
  }

  // How the wind lays the column over: how far its top drifts, and how high.
  function column(e, H) {
    if (e._plumeWind === undefined) easeWind(e, 0);
    const wind = e._plumeWind;
    const dl = Math.hypot(e._plumeWdx, e._plumeWdy) || 1;
    const lean = H * (0.18 + 0.55 * wind);              // how far downwind the top drifts
    return {
      wx: e._plumeWdx / dl * lean, wy: e._plumeWdy / dl * lean * 0.5,
      rise: H * (0.85 - 0.3 * wind),                    // a stiff wind flattens it
    };
  }

  function drawOne(ctx, e, t, detail) {
    const lvl = level(e, t);
    if (lvl <= 0.001) return;
    const reach = e._plumeReach;
    const geo = throat(e);
    const { cx, topY, topHW, H, mRX, mRY, cold } = geo;
    // The cold fog goes down first, so the plume rises over it.
    if (cold) coldFog(ctx, geo, t, Math.sqrt(lvl), ctx.globalAlpha);
    const sprite = puffSprite(cold ? 'cold' : 'warm');
    const { wx, wy, rise } = column(e, H);
    const dens = Math.sqrt(lvl), grow = 0.6 + 0.4 * lvl;
    const seed = e.col * 0.37 + e.row * 0.11;
    const n = Math.max(8, Math.round(PUFFS * detail));
    const prevA = ctx.globalAlpha;

    // The mouth of the tower (from throat(): pulled in a little so the rim's
    // lip and its lights stay clear of the steam).
    ctx.save();

    // Steam filling the mouth: clipped to the opening, so it reads as the
    // tower full of vapour rather than a mound sitting on its rim.
    ctx.beginPath(); ctx.ellipse(cx, topY, mRX, mRY, 0, 0, Math.PI * 2); ctx.clip();
    // The cryogenic tower glows a faint cyan down in its throat, under the vapour.
    if (cold) {
      const pulse = 0.75 + 0.25 * Math.sin(t * 1.6 + seed);
      const gl = ctx.createRadialGradient(cx, topY, 0, cx, topY, mRX);
      gl.addColorStop(0, `rgba(140,240,255,${(0.8 * pulse * dens).toFixed(3)})`);
      gl.addColorStop(1, 'rgba(120,210,255,0)');
      ctx.globalAlpha = prevA;
      ctx.fillStyle = gl; ctx.fillRect(cx - mRX, topY - mRY, mRX * 2, mRY * 2);
    }
    ctx.globalAlpha = prevA * 0.88 * dens;
    if (geo.rendered) {
      // The rendered tower's mouth is seen near face-on: fill the whole
      // opening with steam boiling up, the billows swelling and turning.
      // a dense haze filling the bore first, so no dark shows between billows
      const hz = ctx.createRadialGradient(cx, topY - topHW * 0.1, topHW * 0.1, cx, topY, mRX);
      hz.addColorStop(0, 'rgba(244,246,248,1)'); hz.addColorStop(0.75, 'rgba(226,230,234,0.97)'); hz.addColorStop(1, 'rgba(196,202,208,0.9)');
      const ha = ctx.globalAlpha; ctx.globalAlpha = prevA * Math.min(1, 0.25 + dens);
      ctx.fillStyle = hz; ctx.fillRect(cx - mRX, topY - mRY, mRX * 2, mRY * 2);
      ctx.globalAlpha = ha;
      for (let q = 0; q < 14; q++) {
        const a = q * 2.399 + t * 0.12 + seed, d = q ? topHW * (0.25 + 0.22 * (q % 4)) : 0;
        const r = topHW * (0.5 + 0.1 * Math.sin(t * 0.9 + q * 1.3 + seed));
        const lift = ((t * 0.18 + q * 0.37) % 1) * topHW * 0.25;
        ctx.drawImage(sprite, cx + Math.cos(a) * d - r, topY + Math.sin(a) * d * 0.9 - lift - r, r * 2, r * 2);
      }
    } else for (let q = 0; q < 4; q++) {
      const r = topHW * (0.5 + 0.05 * Math.sin(t * 0.7 + q * 1.7 + seed));
      const ox = (q - 1.5) * topHW * 0.42 + Math.sin(t * 0.25 + q) * topHW * 0.05;
      ctx.drawImage(sprite, cx + ox - r, topY - r * 0.85, r * 2, r * 2);
    }
    ctx.restore();

    // The column. Below the rim's centre line steam can only show inside the
    // opening — the front of the lip stays in front of it — so every billow
    // visibly comes up out of the tower; above that line it is free.
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx - H * 4, topY - H * 4, H * 8, H * 4);
    ctx.ellipse(cx, topY, mRX, mRY, 0, 0, Math.PI * 2);
    ctx.clip();

    // Oldest (highest) first, so the dense young billows at the throat sit
    // over the column they are pushing up.
    const order = [];
    for (let i = 0; i < n; i++) order.push([((t / LIFE) + i / n + seed) % 1, i]);
    order.sort((a, b) => b[0] - a[0]);
    for (const [ph, i] of order) {
      // Only as high as the column has climbed, feathered at its head.
      const head = reach >= 1 ? 1 : Math.max(0, Math.min(1, (reach - ph) / 0.15));
      if (head <= 0) continue;
      const k = Math.sin(i * 12.9898 + seed) * 43758.5453, j = k - Math.floor(k);   // per-billow jitter
      const up = Math.pow(ph, 0.8);
      const drift = Math.pow(ph, 1.6);
      // Born inside the mouth and no wider than it, then spreading as it
      // climbs: a young billow's edge stays within the opening.
      const wob = Math.sin(t * 0.35 + i * 2.1 + seed) * topHW * (0.05 + 0.35 * ph);
      const x = cx + (j - 0.5) * topHW * (geo.rendered ? 1.1 + 0.4 * ph : 0.5 + 0.5 * ph) + wob + wx * drift;
      const y = topY - up * rise + wy * drift;
      const r = topHW * (0.42 + 0.95 * Math.pow(ph, 0.7)) * (0.85 + 0.3 * j) * grow;
      // Near-opaque low down and thinning from a little under halfway up, so
      // what stands beneath the upper column still shows through it; eased
      // in over the first moments so a new billow doesn't pop at the throat.
      const fade = ph < 0.4 ? 1 : Math.pow(1 - (ph - 0.4) / 0.6, 1.7);
      const a = 0.92 * fade * Math.min(1, ph / 0.05 + 0.35) * dens * head;
      if (a <= 0.01) continue;
      ctx.globalAlpha = prevA * a;
      ctx.drawImage(sprite, x - r, y - r, r * 2, r * 2);
    }
    // Ice crystals glinting in the lower half of a cryogenic column: each
    // rides up with the steam and catches the light for a moment.
    if (cold && detail >= 0.65) {
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 14; i++) {
        const ph = ((t / LIFE) * 1.6 + i / 14 + seed * 0.7) % 1;
        if (ph > 0.55 || ph * 1.0 > reach) continue;
        const tw = Math.sin(t * (3.1 + (i % 5) * 0.6) + i * 7.3);
        if (tw < 0.55) continue;
        const k = Math.sin(i * 78.233 + seed) * 43758.5453, j = k - Math.floor(k);
        const x = cx + (j - 0.5) * topHW * (0.6 + 1.2 * ph) + wx * Math.pow(ph, 1.6);
        const y = topY - Math.pow(ph, 0.8) * rise + wy * Math.pow(ph, 1.6);
        const s = topHW * 0.035 * (0.6 + j);
        ctx.globalAlpha = prevA * ((tw - 0.55) / 0.45) * dens;
        ctx.beginPath();
        ctx.moveTo(x, y - s * 2.2); ctx.lineTo(x + s * 0.5, y); ctx.lineTo(x, y + s * 2.2); ctx.lineTo(x - s * 0.5, y); ctx.closePath();
        ctx.moveTo(x - s * 2.2, y); ctx.lineTo(x, y + s * 0.5); ctx.lineTo(x + s * 2.2, y); ctx.lineTo(x, y - s * 0.5); ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
    ctx.globalAlpha = prevA;
  }

  // A hovered wire, pipe or belt has to show through the steam, and no
  // highlight painted over it would do: the wire's is white on white. So a
  // plume whose steam actually lies over the highlighted line thins out until
  // the highlight ends; every other plume is left alone. Looked up every
  // LINE_CHECK seconds, not every frame: it walks the tiles under the steam.
  const LINE_CHECK = 0.15, LINE_FADE_TIME = 0.2, LINE_FADE_ALPHA = 0.15;
  function lineLit(n, net) {
    if (n._pipeHighlight || n._conveyorHighlight) return true;
    if (net >= 0 && n.type === T.WIRE && n.networkId === net) return true;
    if (n._underPipe?._pipeHighlight || n._underConveyor?._conveyorHighlight) return true;
    return net >= 0 && n._underWire?.networkId === net;
  }
  // Is a highlighted tile under this plume? Walks the column as drawOne lays
  // it out, as a stack of circles, up to where the steam has thinned to
  // nothing that would hide a line. The tower's own pipes, down at its foot,
  // don't count: there is no steam over them.
  function lineUnder(e, net) {
    const { cx, topY, topHW, H } = throat(e);
    const { wx, wy, rise } = column(e, H);
    const reach = Math.min(0.8, e._plumeReach ?? 1);
    for (let ph = 0; ph <= reach; ph += 0.1) {
      const drift = Math.pow(ph, 1.6);
      const x = cx + wx * drift, y = topY - Math.pow(ph, 0.8) * rise + wy * drift;
      const rad = topHW * (0.42 + 0.95 * Math.pow(ph, 0.7) + 0.3 * ph), rr = rad * rad;
      const c0 = Math.max(0, Math.floor((x - rad) / TILE)), c1 = Math.min(COLS - 1, Math.floor((x + rad) / TILE));
      const r0 = Math.max(0, Math.floor((y - rad) / TILE)), r1 = Math.min(ROWS - 1, Math.floor((y + rad) / TILE));
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const dx = (c + 0.5) * TILE - x, dy = (r + 0.5) * TILE - y;
          if (dx * dx + dy * dy > rr) continue;
          const n = GridManager.getEntity(c, r);
          if (n && lineLit(n, net)) return true;
        }
      }
    }
    return false;
  }
  // Building, moving or deleting where steam hides the spot: the same fade
  // for the plumes whose steam lies over the ghost's footprint (and a tile
  // round it), so only the tower or towers right by the placement thin out.
  // placeRect is the footprint in world px, or null with nothing in hand.
  function placeRect() {
    const s = typeof InputManager !== 'undefined' ? InputManager.state : null;
    if (!s || !(s.hoverCol >= 0) || !(s.hoverRow >= 0)) return null;
    let c, r, w, h;
    if (s.dragEntity) {
      const d = s.dragEntity;
      c = s.hoverCol - (s.dragOffsetC || 0); r = s.hoverRow - (s.dragOffsetR || 0); w = d.width; h = d.height;
    } else if (s.selectedTool && s.selectedTool !== T.PATHTOOL) {
      const ga = s.ghostAnchor && s.ghostAnchor.tool === s.selectedTool ? s.ghostAnchor : null;
      const def = s.selectedTool === 'delete' ? null : EntityDefs[s.selectedTool];
      c = ga ? ga.col : s.hoverCol; r = ga ? ga.row : s.hoverRow;
      w = (ga && ga.w) || (def && def.width); h = (ga && ga.h) || (def && def.height);
    } else return null;
    w = w || 1; h = h || 1;
    return { x0: (c - 1) * TILE, y0: (r - 1) * TILE, x1: (c + w + 1) * TILE, y1: (r + h + 1) * TILE };
  }
  // Does this plume's steam (the circles lineUnder walks) touch the rect?
  function steamOver(e, R) {
    const { cx, topY, topHW, H } = throat(e);
    const { wx, wy, rise } = column(e, H);
    const reach = Math.min(0.8, e._plumeReach ?? 1);
    for (let ph = 0; ph <= reach; ph += 0.1) {
      const drift = Math.pow(ph, 1.6);
      const x = cx + wx * drift, y = topY - Math.pow(ph, 0.8) * rise + wy * drift;
      const rad = topHW * (0.42 + 0.95 * Math.pow(ph, 0.7) + 0.3 * ph);
      const dx = Math.max(R.x0, Math.min(R.x1, x)) - x, dy = Math.max(R.y0, Math.min(R.y1, y)) - y;
      if (dx * dx + dy * dy <= rad * rad) return true;
    }
    return false;
  }
  function lineFade(e, t, anyLit, place) {
    if (!anyLit) e._plumeOverLine = false;
    else if (t - (e._plumeLineAt ?? -Infinity) >= LINE_CHECK) { e._plumeLineAt = t; e._plumeOverLine = lineUnder(e, _wireHighlightNetId); }
    const dt = Math.max(0, Math.min(0.5, t - (e._plumeFadeT ?? t)));
    e._plumeFadeT = t;
    const over = e._plumeOverLine || (!!place && steamOver(e, place));
    const to = over ? LINE_FADE_ALPHA : 1, cur = e._plumeFade ?? 1, step = dt / LINE_FADE_TIME;
    return (e._plumeFade = cur < to ? Math.min(to, cur + step) : Math.max(to, cur - step));
  }

  // Every tower whose plume could be on screen: the steam climbs about a
  // tower's height above the throat, so towers below the visible rows count.
  function renderAll(ctx, t, cStart, cEnd, rStart, rEnd) {
    const mk1 = EntityRegistry.getByType(T.COOLINGTOWER), cryo = EntityRegistry.getByType(T.COOLINGTOWER2);
    if (!mk1.size && !cryo.size) return;
    const zoom = typeof Camera !== 'undefined' ? Camera.zoom : 1;
    const detail = zoom < 0.25 ? 0.35 : zoom < 0.5 ? 0.65 : 1;
    const anyLit = _wireHighlightNetId >= 0 || _prevPipeHighlighted.length > 0 || _prevConveyorHighlighted.length > 0;
    const place = placeRect();
    const prevA = ctx.globalAlpha;
    for (const e of [...mk1, ...cryo]) {
      const w = e.width || 1, h = e.height || 1;
      if (e.col + w + h < cStart || e.col - h > cEnd) { if (e._plumeLvl !== undefined) level(e, t); continue; }
      if (e.row + h < rStart || e.row - h * 2 > rEnd) { if (e._plumeLvl !== undefined) level(e, t); continue; }
      ctx.globalAlpha = prevA * lineFade(e, t, anyLit, place);
      drawOne(ctx, e, t, detail);
    }
    ctx.globalAlpha = prevA;
  }

  // (puffSprite also gives the spaceport's launch cloud the same billows.)
  return { renderAll, puffSprite };
})();

// One soft puff of cryogenic vapour, drawn once and stretched per puff:
// near-white at the heart, an icy blue towards the edge, gone by the rim.
let _cryoFogCanvas = null;
function _cryoFogSprite() {
  if (_cryoFogCanvas) return _cryoFogCanvas;
  const R = 64, c = document.createElement('canvas');
  c.width = c.height = R * 2;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(R, R, 0, R, R, R);
  gr.addColorStop(0,    'rgba(236,248,255,1)');
  gr.addColorStop(0.35, 'rgba(200,232,252,0.8)');
  gr.addColorStop(0.7,  'rgba(150,204,240,0.32)');
  gr.addColorStop(1,    'rgba(130,190,235,0)');
  g.fillStyle = gr; g.fillRect(0, 0, R * 2, R * 2);
  return (_cryoFogCanvas = c);
}

function renderCryoCoolingTower(e, px, py, t) {
  if (_cctOK(e)) return _cctArt(e, px, py, t);   // rendered (end of this file)
    // The plutonium-tier tower. Deliberately NOT a bigger copy of the MK1:
    // that one is a passive concrete chimney, and this is a refrigeration
    // plant that happens to be tower-shaped, so the silhouette reads as
    // machinery rather than civil works.
    //   • A dark armoured shell instead of bare concrete, banded with three
    //     glowing refrigerant mains that wrap right around it.
    //   • A ring of six induced-draft fans on a deck at the throat — forced
    //     draft, which is what lets it be squat where the MK1 must be tall.
    //   • Four cryogenic accumulator drums on skids at the corners, frosted
    //     and filling with the coolant charge.
    //   • A finned condenser bank under the base. Its vapour is drawn after
    //     the scene by CoolingTowerPlume: the MK1's plume in an icy palette,
    //     plus heavy cold fog spilling down the shell and pooling on the ground.
    // Ports come from CoolingTowerSystem.getStubs() — the same H₂O IN left /
    // COOL OUT right pair as the MK1, pinned to layoutHeight so they stay on
    // the chiller houses when the live footprint is shorter than the art box.
    // No backdrop. Shares the _wf* helpers.
    const def = EntityDefs[T.COOLINGTOWER2];
    const W   = (e.width || def.width) * TILE, H = (e.height || def.height) * TILE;
    // Art was composed in a layoutHeight-tall box (19); the live footprint
    // drops the empty bottom rows. Pin shell/base/legs to that layout so
    // shrinking e.height does not rescale or shift the tower graphic.
    const H_LAYOUT = (def.layoutHeight || 19) * TILE;
    const cx  = px + W/2;
    const on  = e.powered;
    const act = !!e._active && !!e._hotConnected && !!e._coolConnected && on && !e._pumpTripped;
    const S   = TILE / 40;
    const accent = '#7af0ff';
    ctx.save();

    const cst   = CoolingTowerSystem.getStubs(e);
    const aHot  = _portAnchor(e, px, py, W, H, cst.hotIn);
    const aCool = _portAnchor(e, px, py, W, H, cst.coldOut);

    // ── Shell geometry ───────────────────────────────────────────────
    // Squatter than the MK1's (its draught is fan-driven, not thermal) and
    // wider at the base, on the same hyperbola hw(y) = a·√(1 + ((y−waist)/b)²).
    // H0 is the height these proportions were tuned at (the original 17
    // tiles) — the fan deck stays a fixed distance off the top and the
    // base/legs/fins stay a fixed distance off the bottom of H_LAYOUT, so
    // the stretch between them matches the previous 19-tall look even though
    // the collision footprint is two tiles shorter.
    const H0 = 17 * TILE;
    const deckY  = py + H0*0.155;
    const topY   = deckY;
    const baseY  = py + H_LAYOUT - H0*0.335;
    const footY  = py + H_LAYOUT - H0*0.265;
    const waistY = topY + (baseY - topY)*0.40;
    const waistHW = W*0.215, baseHW = W*0.315;
    const b  = (baseY - waistY) / Math.sqrt((baseHW/waistHW)**2 - 1);
    const hw = (y) => waistHW * Math.sqrt(1 + ((y - waistY)/b)**2);
    const topHW = hw(topY);
    const shellPath = (dx, dy) => {
      ctx.beginPath();
      const N = 30;
      for (let i = 0; i <= N; i++) { const y = topY + (baseY - topY)*i/N; const x = cx - hw(y); i ? ctx.lineTo(x + dx, y + dy) : ctx.moveTo(x + dx, y + dy); }
      for (let i = N; i >= 0; i--) { const y = topY + (baseY - topY)*i/N; ctx.lineTo(cx + hw(y) + dx, y + dy); }
      ctx.closePath();
    };

    // ── Refrigerant runs: warm line in on the left, chilled line out right ──
    const phW = 30*S, phH = 26*S;
    const hpX = px + 20*S, hpY = aHot.y - phH/2;
    const cpX = px + W - 20*S - phW, cpY = aCool.y - phH/2;
    _wfPipe([[px + 12*S, aHot.y], [hpX, aHot.y]], S, t, act, 'rgba(70,140,225,0.95)');
    _wfPipe([[hpX + phW*0.5, hpY], [hpX + phW*0.5, footY + 6*S], [cx - baseHW*0.55, footY + 6*S]], S, t, act, 'rgba(70,140,225,0.95)');
    _wfPipe([[cx + baseHW*0.55, footY + 12*S], [cpX + phW*0.5, footY + 12*S], [cpX + phW*0.5, cpY]], S, t, act, 'rgba(122,240,255,0.95)');
    _wfPipe([[cpX + phW, aCool.y], [px + W - 12*S, aCool.y]], S, t, act, 'rgba(122,240,255,0.95)');

    // ── Ground shadow ────────────────────────────────────────────────
    ctx.fillStyle = 'rgba(0,0,0,0.30)'; shellPath(12*S, 14*S); ctx.fill();

    // ── Condenser fin bank under the base ────────────────────────────
    const finY = footY + 2*S, finH = 16*S, finX0 = cx - baseHW*1.02, finW = baseHW*2.04;
    _wfShadow(finX0, finY, finW, finH, S, 2*S);
    ctx.fillStyle = '#242c32'; ctx.strokeStyle = '#0c1216'; ctx.lineWidth = S;
    ctx.beginPath(); ctx.roundRect(finX0, finY, finW, finH, 2*S); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = act ? 'rgba(122,240,255,0.45)' : 'rgba(120,140,150,0.28)'; ctx.lineWidth = 0.9*S;
    for (let x = finX0 + 3*S; x < finX0 + finW - 2*S; x += 3.2*S) {
      ctx.beginPath(); ctx.moveTo(x, finY + 2*S); ctx.lineTo(x, finY + finH - 2*S); ctx.stroke();
    }
    _wfHazardStripe(finX0, finY + finH - 3*S, finW, 3*S, S);

    // ── Cryogenic accumulator drums, two per side ────────────────────
    // Fill rises with the tower's own duty: a tower nobody is drawing on
    // sits part-charged, a working one runs its drums near full.
    const charge = act ? 0.62 + 0.3*Math.sin(t*0.7 + e.col) : on ? 0.35 : 0.12;
    // Squat enough to read as pressure vessels rather than rails — a 17-tile
    // tall footprint makes anything narrow look like scaffolding. Fixed
    // size/offset off the top (H0, not H) — these don't stretch with the
    // shell, they just sit wherever the (now possibly taller) deck puts them.
    const drW = 30*S, drH = H0*0.24, drY = py + H0*0.135;
    // Kept in a named list because the tie-in headers below (drawn after the
    // shell, so they land ON it rather than under it) have to start from
    // exactly these x positions.
    const drumSlots = [[px + 10*S, 0], [px + 10*S + drW + 7*S, 1], [px + W - 10*S - drW, 2], [px + W - 10*S - 2*drW - 7*S, 3]];
    drumSlots.forEach(([dx, i]) => {
        _wfShadow(dx, drY, drW, drH, S, drW*0.45);
        // frosted steel barrel
        const dg = ctx.createLinearGradient(dx, 0, dx + drW, 0);
        dg.addColorStop(0, '#39464e'); dg.addColorStop(0.35, '#cfe4ec'); dg.addColorStop(0.7, '#7d939d'); dg.addColorStop(1, '#2b353b');
        ctx.fillStyle = dg; ctx.strokeStyle = '#0c1216'; ctx.lineWidth = S;
        ctx.beginPath(); ctx.roundRect(dx, drY, drW, drH, drW*0.45); _fillMetalG(ctx); ctx.stroke();
        // coolant charge, visible through a sight strip
        const lvl = Math.max(0, Math.min(1, charge - i*0.06));
        const sgX = dx + drW*0.34, sgW = drW*0.32;
        ctx.fillStyle = '#0b1418'; ctx.fillRect(sgX, drY + 6*S, sgW, drH - 12*S);
        const lg = ctx.createLinearGradient(0, drY + drH - 6*S, 0, drY + 6*S);
        lg.addColorStop(0, act ? '#7af0ff' : '#2f6b7d'); lg.addColorStop(1, act ? '#bff4ff' : '#3d8294');
        ctx.fillStyle = lg;
        ctx.fillRect(sgX, drY + drH - 6*S - (drH - 12*S)*lvl, sgW, (drH - 12*S)*lvl);
        if (act) {
          ctx.fillStyle = 'rgba(255,255,255,0.5)';
          for (let q = 0; q < 3; q++) {
            const bp = ((t*0.5 + q*0.37 + i*0.2) % 1);
            ctx.beginPath(); ctx.arc(sgX + sgW*(0.3 + 0.4*Math.sin(q + i)), drY + drH - 8*S - (drH - 14*S)*bp, 1.1*S, 0, Math.PI*2); ctx.fill();
          }
        }
        // hoop bands + frost crust
        ctx.strokeStyle = 'rgba(20,28,32,0.55)'; ctx.lineWidth = 1.2*S;
        for (let q = 1; q < 4; q++) { const y = drY + drH*q/4; ctx.beginPath(); ctx.moveTo(dx, y); ctx.lineTo(dx + drW, y); ctx.stroke(); }
        ctx.fillStyle = `rgba(214,244,255,${act ? 0.30 : 0.12})`;
        ctx.beginPath(); ctx.roundRect(dx + 1*S, drY + drH*0.55, drW - 2*S, drH*0.42, drW*0.4); ctx.fill();
        // relief valve cap
        ctx.fillStyle = '#5a6870'; ctx.beginPath(); ctx.roundRect(dx + drW*0.34, drY - 4*S, drW*0.32, 5*S, 1.5*S); ctx.fill();
      });

    // ── Raked intake columns under the shell ─────────────────────────
    const legs = 22;
    ctx.lineCap = 'round';
    for (let q = 0; q <= legs; q++) {
      const x = cx - baseHW + 2*baseHW*q/legs;
      const dx = (q % 2 ? 6 : -6)*S;
      ctx.strokeStyle = 'rgba(0,0,0,0.32)'; ctx.lineWidth = 3*S;
      ctx.beginPath(); ctx.moveTo(x + 2*S, baseY + 2*S); ctx.lineTo(x + dx + 2*S, footY - 1*S); ctx.stroke();
      ctx.strokeStyle = '#59646c'; ctx.lineWidth = 2.4*S;
      ctx.beginPath(); ctx.moveTo(x, baseY); ctx.lineTo(x + dx, footY - 3*S); ctx.stroke();
    }

    // ── Shell ────────────────────────────────────────────────────────
    const sg = ctx.createLinearGradient(cx - baseHW, 0, cx + baseHW, 0);
    sg.addColorStop(0, '#111c22'); sg.addColorStop(0.3, '#43555f'); sg.addColorStop(0.6, '#26343c'); sg.addColorStop(1, '#0c1419');
    ctx.fillStyle = sg; shellPath(0, 0); _fillMetalG(ctx);
    ctx.save(); shellPath(0, 0); ctx.clip();
    // vertical armour seams
    ctx.strokeStyle = 'rgba(10,16,20,0.55)'; ctx.lineWidth = 1.1*S;
    for (let fq = -0.92; fq <= 0.93; fq += 0.115) {
      ctx.beginPath();
      for (let i = 0; i <= 22; i++) { const y = topY + (baseY - topY)*i/22; const x = cx + fq*hw(y); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
    }
    // three refrigerant mains wrapping the shell — they pulse while cooling
    [0.22, 0.50, 0.78].forEach((f, i) => {
      const y = topY + (baseY - topY)*f;
      const glow = act ? 0.55 + 0.35*Math.sin(t*2.2 - i*1.1) : 0.16;
      ctx.strokeStyle = `rgba(122,240,255,${glow.toFixed(3)})`; ctx.lineWidth = 3.4*S;
      ctx.beginPath(); ctx.moveTo(cx - hw(y), y); ctx.lineTo(cx + hw(y), y); ctx.stroke();
      ctx.strokeStyle = 'rgba(8,14,18,0.6)'; ctx.lineWidth = 0.8*S;
      ctx.beginPath(); ctx.moveTo(cx - hw(y), y + 2.4*S); ctx.lineTo(cx + hw(y), y + 2.4*S); ctx.stroke();
    });
    // frost creeping up from the base
    const frostG = ctx.createLinearGradient(0, baseY, 0, waistY);
    frostG.addColorStop(0, `rgba(206,242,255,${act ? 0.34 : 0.12})`); frostG.addColorStop(1, 'rgba(206,242,255,0)');
    ctx.fillStyle = frostG; ctx.fillRect(cx - baseHW, waistY, baseHW*2, baseY - waistY);
    ctx.restore();
    ctx.strokeStyle = '#050b0f'; ctx.lineWidth = 1.4*S; shellPath(0, 0); ctx.stroke();

    // ── Drum tie-in headers ──────────────────────────────────────────
    // Each pair of accumulators drops a riser to a common header that runs
    // in and bolts to the shell. Drawn AFTER the shell so the run finishes
    // on a flange against its wall — without this the drums read as four
    // unrelated objects parked beside the tower rather than part of it.
    const hdrY  = drY + drH + 8*S;
    const wallX = (sd) => cx + sd*hw(hdrY);
    [-1, 1].forEach(sd => {
      const xs = drumSlots.filter(([dx]) => (dx + drW/2 < cx) === (sd < 0))
                          .map(([dx]) => dx + drW/2);
      if (!xs.length) return;
      // Farthest-out riser first — the header picks the others up on its way in.
      const outer = sd < 0 ? Math.min(...xs) : Math.max(...xs);
      const wx = wallX(sd);
      _wfPipe([[outer, drY + drH - 2*S], [outer, hdrY], [wx, hdrY]], S, t, act, 'rgba(122,240,255,0.95)');
      for (const x of xs) if (x !== outer) _wfPipe([[x, drY + drH - 2*S], [x, hdrY]], S, t, act, 'rgba(122,240,255,0.95)');
      // Bolted flange on the shell wall.
      const fw = 4*S, fh = 13*S;
      const fg = ctx.createLinearGradient(0, hdrY - fh/2, 0, hdrY + fh/2);
      fg.addColorStop(0, '#8a949a'); fg.addColorStop(1, '#2d373d');
      ctx.fillStyle = fg; ctx.strokeStyle = '#080e12'; ctx.lineWidth = 0.8*S;
      ctx.beginPath(); ctx.roundRect(wx - (sd < 0 ? 0 : fw), hdrY - fh/2, fw, fh, 1*S); ctx.fill(); ctx.stroke();
      // Sight band on the flange, lit with the coolant.
      ctx.fillStyle = act ? 'rgba(122,240,255,0.85)' : '#3c4a52';
      ctx.fillRect(wx - (sd < 0 ? -fw*0.3 : fw*1.3), hdrY - fh*0.2, fw*0.6, fh*0.4);
    });

    // ── Induced-draft fan set INTO the throat ────────────────────────
    // One big fan recessed inside the shell mouth, not a rack of small ones
    // bolted to a plate on top. A ring of separate fan discs read as a part
    // dropped onto the sprite — the rim here is the shell's own lip in the
    // shell's own gradient, the blades are the same steel, and the head
    // finishes the taper instead of interrupting it.
    const dRX = topHW*1.04, dRY = topHW*0.31;
    // Lip: the shell's gradient carried over the rim, so the seam disappears.
    const lipG = ctx.createLinearGradient(cx - dRX, 0, cx + dRX, 0);
    lipG.addColorStop(0, '#16232a'); lipG.addColorStop(0.3, '#4d616c'); lipG.addColorStop(0.62, '#2b3a43'); lipG.addColorStop(1, '#0e171c');
    ctx.fillStyle = lipG;
    ctx.beginPath(); ctx.ellipse(cx, deckY, dRX + 4.5*S, dRY + 4.5*S, 0, 0, Math.PI*2); _fillMetalG(ctx);
    ctx.strokeStyle = 'rgba(6,12,16,0.85)'; ctx.lineWidth = 1.1*S;
    ctx.beginPath(); ctx.ellipse(cx, deckY, dRX + 4.5*S, dRY + 4.5*S, 0, 0, Math.PI*2); ctx.stroke();

    // Plenum: a dark well sunk into the lip, lit from below while working.
    const ig = ctx.createRadialGradient(cx, deckY + dRY*0.25, 1, cx, deckY, dRX);
    ig.addColorStop(0, act ? 'rgba(150,240,255,0.42)' : '#0c1417'); ig.addColorStop(0.5, act ? '#193845' : '#091013'); ig.addColorStop(1, '#040a0c');
    ctx.fillStyle = ig; ctx.beginPath(); ctx.ellipse(cx, deckY, dRX, dRY, 0, 0, Math.PI*2); _fillMetalG(ctx);

    // Everything inside the plenum is clipped to it, so the fan can never
    // spill over the rim the way a free-standing disc does.
    ctx.save();
    ctx.beginPath(); ctx.ellipse(cx, deckY, dRX, dRY, 0, 0, Math.PI*2); ctx.clip();
    ctx.save();
    ctx.translate(cx, deckY); ctx.scale(1, dRY/dRX);   // foreshorten, then work in circles
    // Stator vanes on the plenum wall — stationary, so the moving blades read
    // against something.
    ctx.strokeStyle = 'rgba(120,150,165,0.20)'; ctx.lineWidth = 1.2*S;
    for (let q = 0; q < 16; q++) {
      const a = q*Math.PI/8;
      ctx.beginPath(); ctx.moveTo(Math.cos(a)*dRX*0.66, Math.sin(a)*dRX*0.66);
      ctx.lineTo(Math.cos(a)*dRX*0.99, Math.sin(a)*dRX*0.99); ctx.stroke();
    }
    // Rotor: eight tapered, swept aerofoil blades (fat root, slim tip, curved
    // trailing edge), lit on the leading face and dark on the back. While
    // running they blur into a translucent disc with a few sweep arcs, the
    // way a real fan reads at speed, instead of ten crisp blobs.
    const spin = act ? t*3.2 : 0.4;
    const r0 = dRX*0.20, r1 = dRX*0.95;
    // Drop shadow: the rotor's own silhouette, offset down-right onto the
    // plenum floor and softened, so the blades lift off the dark well.
    ctx.save();
    ctx.translate(dRX*0.05, dRX*0.085); ctx.rotate(spin);
    ctx.fillStyle = act ? 'rgba(0,6,10,0.42)' : 'rgba(0,4,6,0.55)';
    ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 5*S;
    for (let b = 0; b < 8; b++) {
      ctx.save(); ctx.rotate(b*Math.PI/4);
      const wr = dRX*0.135, wt = dRX*0.05, sw = dRX*0.16;
      ctx.beginPath();
      ctx.moveTo(r0, -wr*0.55);
      ctx.quadraticCurveTo((r0 + r1)*0.55, -wr*0.9 - sw*0.3, r1, -wt - sw);
      ctx.lineTo(r1, wt - sw);
      ctx.quadraticCurveTo((r0 + r1)*0.55, wr*0.75 - sw*0.1, r0, wr*0.55);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.beginPath(); ctx.arc(0, 0, dRX*0.20, 0, Math.PI*2); ctx.fill();
    ctx.restore();
    ctx.save(); ctx.rotate(spin);
    for (let b = 0; b < 8; b++) {
      ctx.save(); ctx.rotate(b*Math.PI/4);
      const wr = dRX*0.135, wt = dRX*0.05, sw = dRX*0.16;
      const bg = ctx.createLinearGradient(0, -wr, 0, wr*0.6);
      bg.addColorStop(0, act ? '#a6c4cf' : '#7e939d'); bg.addColorStop(0.55, '#4b5d67'); bg.addColorStop(1, '#1d2a31');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(r0, -wr*0.55);
      ctx.quadraticCurveTo((r0 + r1)*0.55, -wr*0.9 - sw*0.3, r1, -wt - sw);
      ctx.lineTo(r1, wt - sw);
      ctx.quadraticCurveTo((r0 + r1)*0.55, wr*0.75 - sw*0.1, r0, wr*0.55);
      ctx.closePath(); _fillMetalG(ctx);
      ctx.strokeStyle = act ? 'rgba(160,240,255,0.30)' : 'rgba(150,175,185,0.16)'; ctx.lineWidth = 0.8*S; ctx.stroke();
      ctx.strokeStyle = 'rgba(8,14,18,0.45)'; ctx.lineWidth = 0.7*S;     // pitch line down the blade
      ctx.beginPath(); ctx.moveTo(r0 + dRX*0.04, 0); ctx.quadraticCurveTo((r0 + r1)*0.55, -sw*0.35, r1*0.97, -sw*0.95); ctx.stroke();
      ctx.restore();
    }
    if (act) {
      const bl = ctx.createRadialGradient(0, 0, dRX*0.2, 0, 0, dRX*0.97);
      bl.addColorStop(0, 'rgba(150,225,240,0.05)'); bl.addColorStop(1, 'rgba(150,225,240,0.20)');
      ctx.fillStyle = bl; ctx.beginPath(); ctx.arc(0, 0, dRX*0.97, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle = 'rgba(210,245,255,0.20)'; ctx.lineWidth = 1.4*S;
      for (let q = 0; q < 3; q++) { ctx.beginPath(); ctx.arc(0, 0, dRX*(0.42 + q*0.2), q*2.1, q*2.1 + 1.15); ctx.stroke(); }
    }
    ctx.restore();
    // Fan guard: two fixed concentric rings, stationary over the blur.
    ctx.strokeStyle = 'rgba(120,150,165,0.28)'; ctx.lineWidth = 1*S;
    [0.36, 0.68].forEach(fr => { ctx.beginPath(); ctx.arc(0, 0, dRX*fr, 0, Math.PI*2); ctx.stroke(); });
    // Stationary spider struts (they do NOT turn with the rotor) bridging hub to rim.
    ctx.strokeStyle = 'rgba(24,36,42,0.95)'; ctx.lineWidth = 2.6*S;
    for (let q = 0; q < 4; q++) {
      const a = q*Math.PI/2 + 0.3;
      ctx.beginPath(); ctx.moveTo(Math.cos(a)*dRX*0.19, Math.sin(a)*dRX*0.19); ctx.lineTo(Math.cos(a)*dRX, Math.sin(a)*dRX); ctx.stroke();
      ctx.strokeStyle = 'rgba(140,170,185,0.22)'; ctx.lineWidth = 0.8*S;
      ctx.beginPath(); ctx.moveTo(Math.cos(a)*dRX*0.19, Math.sin(a)*dRX*0.19 - 0.8*S); ctx.lineTo(Math.cos(a)*dRX, Math.sin(a)*dRX - 0.8*S); ctx.stroke();
      ctx.strokeStyle = 'rgba(24,36,42,0.95)'; ctx.lineWidth = 2.6*S;
    }
    // Hub: domed spinner with a bolt ring and a nose cap.
    const hg = ctx.createRadialGradient(-dRX*0.06, -dRX*0.06, 1, 0, 0, dRX*0.21);
    hg.addColorStop(0, '#9fb2bc'); hg.addColorStop(0.6, '#4a5b65'); hg.addColorStop(1, '#1b262c');
    ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, 0, dRX*0.20, 0, Math.PI*2); ctx.fill();
    ctx.strokeStyle = '#060c10'; ctx.lineWidth = 1*S; ctx.stroke();
    ctx.fillStyle = act ? 'rgba(180,235,250,0.85)' : '#7e919b';
    for (let q = 0; q < 6; q++) { const a = spin + q*Math.PI/3; ctx.beginPath(); ctx.arc(Math.cos(a)*dRX*0.135, Math.sin(a)*dRX*0.135, 0.9*S, 0, Math.PI*2); ctx.fill(); }
    ctx.fillStyle = '#c8d6dc'; ctx.beginPath(); ctx.arc(-dRX*0.03, -dRX*0.03, dRX*0.045, 0, Math.PI*2); ctx.fill();
    ctx.restore();
    // Shadow the far wall of the well so the fan sits INSIDE it.
    const wellG = ctx.createLinearGradient(0, deckY - dRY, 0, deckY + dRY);
    wellG.addColorStop(0, 'rgba(0,0,0,0.55)'); wellG.addColorStop(0.45, 'rgba(0,0,0,0)'); wellG.addColorStop(1, 'rgba(0,0,0,0.30)');
    ctx.fillStyle = wellG; ctx.fillRect(cx - dRX, deckY - dRY, dRX*2, dRY*2);
    ctx.restore();
    // Inner rim highlight — one thin line, the only bright edge up here.
    ctx.strokeStyle = 'rgba(190,225,240,0.35)'; ctx.lineWidth = 0.9*S;
    ctx.beginPath(); ctx.ellipse(cx, deckY, dRX, dRY, 0, Math.PI, Math.PI*2); ctx.stroke();

    // (Its vapour — the cold plume, and the heavy fog spilling down the
    // shell and pooling on the ground — is CoolingTowerPlume's, painted
    // after the scene.)

    // ── Rim aviation lights ──────────────────────────────────────────
    const blink = Math.sin(t*3) > 0.2;
    [-1, 1].forEach(sd => {
      const lx = cx + sd*(dRX + 3*S), ly = deckY;
      ctx.fillStyle = blink ? '#ff3020' : '#501810'; ctx.beginPath(); ctx.arc(lx, ly, 2.4*S, 0, Math.PI*2); ctx.fill();
      if (blink) { ctx.fillStyle = 'rgba(255,60,40,0.25)'; ctx.beginPath(); ctx.arc(lx, ly, 8*S, 0, Math.PI*2); ctx.fill(); }
    });

    // ── Chiller houses on each port ──────────────────────────────────
    [[hpX, hpY, !!e._hotConnected, '#4a90e0'], [cpX, cpY, !!e._coolConnected, '#ffffff']].forEach(([x, y, lit, col], i) => {
      _wfShadow(x, y, phW, phH, S, 2*S);
      ctx.fillStyle = '#39464e'; ctx.strokeStyle = '#0a1216'; ctx.lineWidth = S;
      ctx.beginPath(); ctx.roundRect(x, y, phW, phH, 2.5*S); _fillMetalG(ctx); ctx.stroke();
      _wfHazardStripe(x, y + phH - 3*S, phW, 3*S, S);
      // twin compressor fans per house — this is a chiller train, not a pump
      _fcFan(x + phW*0.30, y + phH*0.42, phH*0.24, S, t + i, act, 16);
      _fcFan(x + phW*0.70, y + phH*0.42, phH*0.24, S, t + i + 0.5, act, 16);
      ctx.fillStyle = e._pumpTripped ? (Math.sin(t*8) > 0 ? '#ff3020' : '#501810') : lit && on ? col : '#2a2e30';
      ctx.beginPath(); ctx.arc(x + phW - 4*S, y + 4*S, 1.6*S, 0, Math.PI*2); ctx.fill();
      if (e._pumpTripped) {
        ctx.strokeStyle = `rgba(255,60,40,${(0.5 + 0.4*Math.sin(t*8)).toFixed(3)})`; ctx.lineWidth = 1.6*S;
        ctx.strokeRect(x - 1*S, y - 1*S, phW + 2*S, phH + 2*S);
      }
    });

    _portPipe(aHot,  S, t, { fluid: '#4a90e0', label: 'COOL IN',  on: !!e._hotConnected,  out: false, flow: act });
    _portPipe(aCool, S, t, { fluid: '#ffffff', label: 'CRYO OUT', on: !!e._coolConnected, out: true,  flow: act });

    const temp = e._waterTempOut;
    const plateY = py + H - H0*0.045;
    if (e._pumpTripped) _wfPlate(`CHILLERS TRIPPED${e.powered ? `: ${Math.ceil(e._pumpRestart || 0)}s` : ''}`, cx, plateY, S, '#ff5030', true);
    else _wfPlate(temp != null ? `CRYO COOLING  ${Math.round(temp)}°C` : 'CRYOGENIC COOLING TOWER', cx, plateY, S, accent, act);
    _wfLamp(px + W - 7*S, py + 7*S, S, t, accent, on);
    ctx.restore();
  }

function renderSteamTurbine(e, px, py, t) {
    if (RenderSplit.wholePass(e, () => renderSteamTurbine(e, px, py, t))) return;
    if (_nkOK(e, 'st', 14, 10)) return _stArt(e, px, py, t);
    // Turbine hall seen from above, on a checker-plate deck ringed by a
    // handrail. Along the shaft: the stop valve, a tapered HP casing and two
    // double-flow LP casings (barrels with conical ends, bolted split
    // flanges, exhaust hoods dropping to the condenser, and a sight slot
    // where the blade rows blur past), bearing pedestals and coupling guards
    // between them, then the generator with its hydrogen coolers and
    // exciter. Three phase-bus ducts carry the output to the transformer
    // yard (radiator banks, bushings, conservator). Below the deck: lube-oil
    // skid, condenser tube bundle and the control cabin (OUT readout + RPM
    // dial). The rotor spins up and coasts down instead of snapping on/off
    // (e._spin / e._phase, render-only state). The shaft runs along the STEAM
    // IN row from SteamTurbineSystem.getStubs(), so older, smaller turbines
    // line up too. No backdrop.
    const def = EntityDefs[T.STEAMTURBINE];
    const W = (e.width || def.width) * TILE, H = (e.height || def.height) * TILE;
    const hasPower  = !!e._hasPower;
    const gen       = !!e._generating;
    const connected = !!e._steamConnected;
    const S = TILE / 40;
    const accent = '#40e0ff';
    // Static/animated split (spec after this function): Sp the baked hall,
    // Ap the gland-steam wisps, status lamp and network highlight on top.
    const Sp = SplitPhase.wantStatic(), Ap = SplitPhase.wantOver();
    ctx.save();

    // Rotor inertia: ~2.5 s to spin up or coast down.
    const dtR = Math.max(0, Math.min(0.25, t - (e._spinT ?? t)));
    e._spinT = t;
    e._spin  = (e._spin ?? (gen ? 1 : 0)) + ((gen ? 1 : 0) - (e._spin ?? 0)) * Math.min(1, dtR / 2.5);
    e._phase = (e._phase || 0) + dtR * e._spin;
    const spin = e._spin, ph = e._phase, turning = spin > 0.02;

    const aIn = _portAnchor(e, px, py, W, H, SteamTurbineSystem.getStubs(e).steamIn);
    const axisY = aIn.y;
    const U = Math.min(H*0.5, W*0.36);                 // casing size unit
    const casings = [
      { x0: 0.085, x1: 0.195, hl: 0.12, hr: 0.21, label: 'HP' },
      { x0: 0.225, x1: 0.370, hl: 0.17, hr: 0.17, hh: 0.30, label: 'LP1', lp: true },
      { x0: 0.400, x1: 0.545, hl: 0.17, hr: 0.17, hh: 0.30, label: 'LP2', lp: true },
    ];
    const gX0 = px + W*0.585, gX1 = px + W*0.765, gHH = U*0.27;
    const dkX = px + W*0.04, dkY = Math.max(py + H*0.12, axisY - U*0.64), dkW = W*0.80;
    const dkH = Math.min(py + H*0.70, axisY + U*0.64) - dkY;
    const cdX = px + W*0.21, cdY = dkY + dkH + 6*S, cdW = W*0.36, cdH = py + H*0.93 - cdY;
    const loX = px + W*0.05, loY = cdY, loW = W*0.13, loH = cdH;
    const ccX = px + W*0.60, ccY = cdY, ccW = W*0.22, ccH = cdH;

    // Horizontal-cylinder shading shared by every casing.
    const cylGrad = (y0, y1, dark) => {
      const g = ctx.createLinearGradient(0, y0, 0, y1);
      g.addColorStop(0,    dark ? '#1c2a30' : '#2c3e46');
      g.addColorStop(0.30, dark ? '#6a8490' : '#8aa6b0');
      g.addColorStop(0.44, dark ? '#a8c0c8' : '#dcebef');
      g.addColorStop(0.56, dark ? '#7a929c' : '#9ab4bc');
      g.addColorStop(1,    dark ? '#141e22' : '#1c2a30');
      return g;
    };

    // ── Deck: checker plate, handrail, hazard edge ──
    if (Sp) {
    _wfShadow(dkX, dkY, dkW, dkH, S, 4*S);
    ctx.fillStyle = '#4e575c'; ctx.strokeStyle = '#1e2428'; ctx.lineWidth = 1.5*S;
    ctx.beginPath(); ctx.roundRect(dkX, dkY, dkW, dkH, 4*S); ctx.fill(); ctx.stroke();
    _bldGrain(ctx, 'stain', 0.6);
    ctx.save(); ctx.beginPath(); ctx.roundRect(dkX, dkY, dkW, dkH, 4*S); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.lineWidth = 1.2*S; ctx.lineCap = 'round';
    const cp = 6*S;
    // Every tread mark in one path and one stroke. They never overlap, so it
    // paints what a stroke apiece did — and that was some 3,200 strokes per
    // turbine per frame, most of the cost of drawing one.
    ctx.beginPath();
    for (let yy = dkY + cp/2, r = 0; yy < dkY + dkH; yy += cp, r++) {
      for (let xx = dkX + (r % 2 ? cp/2 : 0); xx < dkX + dkW; xx += cp) {
        const d = (r + Math.round((xx - dkX)/cp)) % 2 ? 1 : -1;
        ctx.moveTo(xx - 1.4*S, yy - 1.4*S*d); ctx.lineTo(xx + 1.4*S, yy + 1.4*S*d);
      }
    }
    ctx.stroke();
    // soft pool of light under the train while it runs
    if (spin > 0.05) {
      const lg = ctx.createRadialGradient(px + W*0.35, axisY, 4*S, px + W*0.35, axisY, W*0.36);
      lg.addColorStop(0, `rgba(64,224,255,${0.10*spin})`); lg.addColorStop(1, 'rgba(64,224,255,0)');
      ctx.fillStyle = lg; ctx.fillRect(dkX, dkY, dkW, dkH);
    }
    ctx.restore();
    ctx.strokeStyle = '#d8a820'; ctx.lineWidth = 1.4*S; ctx.setLineDash([7*S, 3*S]);
    ctx.beginPath(); ctx.roundRect(dkX + 4*S, dkY + 4*S, dkW - 8*S, dkH - 12*S, 3*S); ctx.stroke();
    ctx.setLineDash([]);
    _wfHazardStripe(dkX, dkY + dkH - 5*S, dkW, 4*S, S);

    // ── LP exhaust hoods (under the barrels, dropping to the condenser) ──
    casings.filter(c => c.lp).forEach(c => {
      const x0 = px + W*c.x0 - 3*S, x1 = px + W*c.x1 + 3*S, hh = U*c.hh*1.12;
      ctx.fillStyle = '#2e3a40'; ctx.strokeStyle = '#10181c'; ctx.lineWidth = 1.2*S;
      ctx.beginPath(); ctx.roundRect(x0, axisY - hh, x1 - x0, hh*2, 3*S); _fillMetalG(ctx); ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = S;
      for (let x = x0 + 5*S; x < x1 - 3*S; x += 5*S) {
        ctx.beginPath(); ctx.moveTo(x, axisY - hh + 2*S); ctx.lineTo(x, axisY - hh + 7*S);
        ctx.moveTo(x, axisY + hh - 7*S); ctx.lineTo(x, axisY + hh - 2*S); ctx.stroke();
      }
      // exhaust trunk down to the condenser, cooling water flowing
      const mx = (x0 + x1)/2;
      _wfPipe([[mx, axisY + hh], [mx, cdY + 4*S]], S, t, gen, 'rgba(90,190,255,0.9)');
    });

    // ── Steam inlet + stop valve ──
    _wfPipe([[px + 12*S, axisY], [px + W*casings[0].x0, axisY]], S, t, gen, 'rgba(240,250,255,0.95)');
    const svX = px + W*0.05, svR = 7.5*S;
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(svX + 3*S, axisY + 4*S, svR + 2*S, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#3a4a52'; ctx.strokeStyle = '#10181c'; ctx.lineWidth = 1.2*S;
    ctx.beginPath(); ctx.arc(svX, axisY, svR + 1.5*S, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8a1a14'; ctx.beginPath(); ctx.arc(svX, axisY, svR*0.8, 0, Math.PI*2); ctx.fill();   // red handwheel
    ctx.strokeStyle = connected ? accent : '#c04030'; ctx.lineWidth = 1.5*S;
    ctx.save(); ctx.translate(svX, axisY); ctx.rotate(connected ? 0 : Math.PI/4);
    for (let q = 0; q < 3; q++) { ctx.rotate(Math.PI/3); ctx.beginPath(); ctx.moveTo(-svR*0.8, 0); ctx.lineTo(svR*0.8, 0); ctx.stroke(); }
    ctx.restore();
    ctx.fillStyle = '#c8d0d4'; ctx.beginPath(); ctx.arc(svX, axisY, 1.8*S, 0, Math.PI*2); ctx.fill();

    // ── Shaft ──
    ctx.lineCap = 'butt';
    ctx.strokeStyle = '#10161a'; ctx.lineWidth = 9*S;
    ctx.beginPath(); ctx.moveTo(px + W*0.19, axisY); ctx.lineTo(gX0, axisY); ctx.stroke();
    const sg = ctx.createLinearGradient(0, axisY - 3*S, 0, axisY + 3*S);
    sg.addColorStop(0, '#7a8488'); sg.addColorStop(0.45, '#e4eaec'); sg.addColorStop(1, '#5a6468');
    ctx.strokeStyle = sg; ctx.lineWidth = 6*S; ctx.stroke();
    ctx.strokeStyle = 'rgba(30,36,40,0.7)';
    ctx.setLineDash([2*S, 5*S]); ctx.lineDashOffset = -ph*90*S; ctx.stroke();
    ctx.setLineDash([]); ctx.lineDashOffset = 0;

    // ── Casings ──
    casings.forEach((c, i) => {
      const x0 = px + W*c.x0, x1 = px + W*c.x1, w = x1 - x0;
      const hl = U*c.hl, hr = U*c.hr, hm = c.lp ? U*c.hh : hr;
      const cone = c.lp ? w*0.24 : w*0.55;
      const outline = () => {
        ctx.beginPath();
        ctx.moveTo(x0, axisY - hl);
        ctx.lineTo(x0 + cone, axisY - hm);
        ctx.lineTo(x1 - (c.lp ? cone : 0), axisY - hm);
        ctx.lineTo(x1, axisY - hr);
        ctx.lineTo(x1, axisY + hr);
        ctx.lineTo(x1 - (c.lp ? cone : 0), axisY + hm);
        ctx.lineTo(x0 + cone, axisY + hm);
        ctx.lineTo(x0, axisY + hl);
        ctx.closePath();
      };
      ctx.lineJoin = 'round';
      ctx.save(); ctx.translate(5*S, 6*S); outline(); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill(); ctx.restore();
      outline(); ctx.fillStyle = cylGrad(axisY - hm, axisY + hm, false); _fillMetalG(ctx);
      ctx.strokeStyle = '#10181c'; ctx.lineWidth = 1.3*S; ctx.stroke();
      // lagging seams at the cone breaks + panel joints
      ctx.save(); outline(); ctx.clip();
      ctx.strokeStyle = 'rgba(20,30,34,0.35)'; ctx.lineWidth = S;
      const seams = c.lp ? [x0 + cone, x1 - cone, (x0 + x1)/2] : [x0 + cone, x0 + cone*0.5];
      seams.forEach(sx => { ctx.beginPath(); ctx.moveTo(sx, axisY - hm); ctx.lineTo(sx, axisY + hm); ctx.stroke(); });
      ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(x0, axisY - hm*0.62, w, hm*0.14);   // specular band
      ctx.restore();
      // bolted horizontal split flange
      ctx.strokeStyle = '#243238'; ctx.lineWidth = 2.2*S;
      ctx.beginPath(); ctx.moveTo(x0 + 2*S, axisY); ctx.lineTo(x1 - 2*S, axisY); ctx.stroke();
      ctx.fillStyle = '#d8b830';
      for (let x = x0 + 5*S; x < x1 - 3*S; x += 6*S) { ctx.beginPath(); ctx.arc(x, axisY - 2*S, 0.9*S, 0, Math.PI*2); ctx.arc(x, axisY + 2*S, 0.9*S, 0, Math.PI*2); ctx.fill(); }
      // blade-row sight slot: rows blur past as the rotor turns
      if (c.lp) {
        const sw = w*0.30, sh = Math.max(4*S, hm*0.26), sx = (x0 + x1)/2 - sw/2, sy = axisY - hm*0.72;
        ctx.fillStyle = '#060c10'; ctx.strokeStyle = '#1a262c'; ctx.lineWidth = S;
        ctx.beginPath(); ctx.roundRect(sx, sy, sw, sh, sh*0.4); ctx.fill(); ctx.stroke();
        ctx.save(); ctx.beginPath(); ctx.roundRect(sx, sy, sw, sh, sh*0.4); ctx.clip();
        const off = (ph*140*S) % (3*S);
        ctx.strokeStyle = `rgba(${turning ? '150,230,255' : '90,110,120'},${0.45 + 0.4*spin})`; ctx.lineWidth = 1.1*S;
        for (let x = sx - sh + off; x < sx + sw + sh; x += 3*S) { ctx.beginPath(); ctx.moveTo(x, sy + sh); ctx.lineTo(x + sh*0.8, sy); ctx.stroke(); }
        if (turning) { ctx.fillStyle = `rgba(64,224,255,${0.25*spin})`; ctx.fillRect(sx, sy, sw, sh); }
        ctx.restore();
      }
      // running glow
      if (spin > 0.05) {
        outline(); ctx.strokeStyle = `rgba(64,224,255,${(0.2 + 0.2*Math.sin(t*4 + i))*spin})`; ctx.lineWidth = 3*S; ctx.stroke();
      }
      ctx.fillStyle = 'rgba(16,24,28,0.85)'; ctx.font = `bold ${Math.max(4, 6*S)}px Courier New`; ctx.textAlign = 'center';
      ctx.fillText(c.label, (x0 + x1)/2, axisY + hm*0.62);
      // bearing pedestal + coupling guard to the next machine
      const nx = i < casings.length - 1 ? px + W*casings[i + 1].x0 : gX0;
      const kx = (x1 + nx)/2;
      ctx.fillStyle = '#2a3034'; ctx.strokeStyle = '#0c1012'; ctx.lineWidth = S;
      ctx.beginPath(); ctx.roundRect(kx - 4*S, axisY - 12*S, 8*S, 24*S, 2*S); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e0a020'; ctx.strokeStyle = '#4a3408';
      ctx.beginPath(); ctx.roundRect(kx - 5*S, axisY - 7*S, 10*S, 14*S, 3*S); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(kx - 5*S, axisY + 1*S, 10*S, 1.2*S);
    });

    // ── Crossover pipes (HP exhaust arcing over to both LP casings) ──
    const hpMid = px + W*(casings[0].x0 + casings[0].x1)/2;
    [casings[1], casings[2]].forEach((c, i) => {
      const mx = px + W*(c.x0 + c.x1)/2;
      const topY = Math.max(py + 6*S, axisY - U*0.64 - (8 + i*7)*S);
      const y0 = axisY - U*casings[0].hr*0.8, y1 = axisY - U*c.hh*0.85;
      const cx = (hpMid + mx)/2;
      const arc = (dx, dy) => { ctx.beginPath(); ctx.moveTo(hpMid + dx, y0 + dy); ctx.quadraticCurveTo(cx + dx, topY + dy, mx + dx, y1 + dy); };
      ctx.lineCap = 'round';
      arc(5*S, 6*S); ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 11*S; ctx.stroke();
      arc(0, 0); ctx.strokeStyle = '#10181c'; ctx.lineWidth = 11*S; ctx.stroke();
      ctx.strokeStyle = '#7e9098'; ctx.lineWidth = 8*S; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 2*S; arc(-1.5*S, -1.5*S); ctx.stroke();
      if (gen) {
        arc(0, 0); ctx.strokeStyle = 'rgba(240,250,255,0.9)'; ctx.lineWidth = 2.5*S;
        ctx.setLineDash([4*S, 6*S]); ctx.lineDashOffset = -t*24*S; ctx.stroke();
        ctx.setLineDash([]); ctx.lineDashOffset = 0;
      }
      // flange rings at both ends and an expansion bellows at the crown
      const q = (u) => {
        const x = (1-u)*(1-u)*hpMid + 2*(1-u)*u*cx + u*u*mx, y = (1-u)*(1-u)*y0 + 2*(1-u)*u*topY + u*u*y1;
        const dx = 2*(1-u)*(cx - hpMid) + 2*u*(mx - cx), dy = 2*(1-u)*(topY - y0) + 2*u*(y1 - topY);
        const l = Math.hypot(dx, dy) || 1;
        return { x, y, nx: -dy/l, ny: dx/l, tx: dx/l, ty: dy/l };
      };
      [0.1, 0.9].forEach(u => {
        const p = q(u);
        ctx.strokeStyle = '#243036'; ctx.lineWidth = 2.4*S; ctx.lineCap = 'butt';
        ctx.beginPath(); ctx.moveTo(p.x - p.nx*6.5*S, p.y - p.ny*6.5*S); ctx.lineTo(p.x + p.nx*6.5*S, p.y + p.ny*6.5*S); ctx.stroke();
      });
      const b = q(0.5);
      ctx.strokeStyle = '#3a4a52'; ctx.lineWidth = 1.2*S;
      for (let k = -2; k <= 2; k++) {
        const ox = b.x + b.tx*k*2*S, oy = b.y + b.ty*k*2*S;
        ctx.beginPath(); ctx.moveTo(ox - b.nx*5.5*S, oy - b.ny*5.5*S); ctx.lineTo(ox + b.nx*5.5*S, oy + b.ny*5.5*S); ctx.stroke();
      }
    });

    // ── Generator: stator, H₂ coolers, glowing air-gap, exciter ──
    [-1, 1].forEach(sd => {
      const cy = axisY + sd*(gHH + 3*S);
      ctx.fillStyle = '#3a4a50'; ctx.strokeStyle = '#0e161a'; ctx.lineWidth = S;
      ctx.beginPath(); ctx.roundRect(gX0 + (gX1 - gX0)*0.18, cy - 3.5*S, (gX1 - gX0)*0.64, 7*S, 2*S); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      for (let x = gX0 + (gX1 - gX0)*0.22; x < gX0 + (gX1 - gX0)*0.8; x += 2.5*S) { ctx.beginPath(); ctx.moveTo(x, cy - 2.5*S); ctx.lineTo(x, cy + 2.5*S); ctx.stroke(); }
    });
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.roundRect(gX0 + 5*S, axisY - gHH + 6*S, gX1 - gX0, gHH*2, gHH*0.55); ctx.fill();
    ctx.fillStyle = cylGrad(axisY - gHH, axisY + gHH, true); ctx.strokeStyle = '#0a1014'; ctx.lineWidth = 1.3*S;
    ctx.beginPath(); ctx.roundRect(gX0, axisY - gHH, gX1 - gX0, gHH*2, gHH*0.55); _fillMetalG(ctx); ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.roundRect(gX0, axisY - gHH, gX1 - gX0, gHH*2, gHH*0.55); ctx.clip();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.4*S;
    for (let x = gX0 + 7*S; x < gX1 - 5*S; x += 5*S) { ctx.beginPath(); ctx.moveTo(x, axisY - gHH); ctx.lineTo(x, axisY + gHH); ctx.stroke(); }
    ctx.restore();
    // stator end-bells
    [gX0 + 3*S, gX1 - 3*S].forEach(x => { ctx.fillStyle = '#1e2a30'; ctx.beginPath(); ctx.ellipse(x, axisY, 3*S, gHH*0.8, 0, 0, Math.PI*2); ctx.fill(); });
    const glow = spin > 0.05 ? 0.55*spin + 0.35*spin*Math.sin(t*7) : 0;
    ctx.fillStyle = spin > 0.05 ? `rgba(120,240,255,${0.3 + glow})` : '#0a1216';
    ctx.beginPath(); ctx.roundRect(gX0 + 8*S, axisY - 2.5*S, gX1 - gX0 - 16*S, 5*S, 2*S); ctx.fill();
    if (spin > 0.05) drawGlowHalo((gX0 + gX1)/2, axisY, (gX1 - gX0)*0.55, [[0, 'rgba(90,230,255,0.9)'], [1, 'transparent']], 0.22*spin);
    ctx.fillStyle = 'rgba(200,230,240,0.75)'; ctx.font = `bold ${Math.max(4, 5.5*S)}px Courier New`; ctx.textAlign = 'center';
    ctx.fillText('GEN', (gX0 + gX1)/2, axisY - gHH*0.45);
    ctx.fillStyle = '#4a5a62'; ctx.strokeStyle = '#10181c'; ctx.lineWidth = S;
    ctx.beginPath(); ctx.roundRect(gX1 + 2*S, axisY - gHH*0.55, 15*S, gHH*1.1, 3*S); ctx.fill(); ctx.stroke();
    _fcFan(gX1 + 9.5*S, axisY, Math.min(5.5*S, gHH*0.4), S, ph*1.5, turning, 12);

    // ── Isolated-phase bus to the transformer yard ──
    const tyX = px + W*0.855, tyY = py + H*0.12, tyW = W*0.125, tyH = H*0.76;
    const busX0 = gX1 + 17*S;
    [-4.5, 0, 4.5].forEach((o, i) => {
      const y = axisY + o*S;
      ctx.strokeStyle = '#10161a'; ctx.lineWidth = 4*S; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(busX0, y); ctx.lineTo(tyX + tyW*0.12, y); ctx.stroke();
      ctx.strokeStyle = '#7a8a90'; ctx.lineWidth = 2.6*S; ctx.stroke();
      if (gen) {
        ctx.strokeStyle = 'rgba(255,220,120,0.95)'; ctx.lineWidth = 1.2*S;
        ctx.setLineDash([2*S, 5*S]); ctx.lineDashOffset = -t*22*S - i*2*S; ctx.stroke();
        ctx.setLineDash([]); ctx.lineDashOffset = 0;
      }
    });

    // ── Transformer yard: gravel pad, two main transformers ──
    ctx.fillStyle = '#3e3c34'; ctx.strokeStyle = '#1a1814'; ctx.lineWidth = S;
    ctx.beginPath(); ctx.roundRect(tyX - 3*S, tyY - 3*S, tyW + 6*S, tyH + 6*S, 3*S); _fillMetalG(ctx); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    for (let q = 0; q < 70; q++) {
      const gx = tyX - 2*S + ((q*37) % 97)/97*(tyW + 4*S), gy = tyY - 2*S + ((q*53) % 89)/89*(tyH + 4*S);
      ctx.fillRect(gx, gy, 1.2*S, 1.2*S);
    }
    const units = [tyY + tyH*0.03, tyY + tyH*0.53].map(yy => ({ yy, bh: tyH*0.44 }));
    const trunkX = tyX + tyW*0.12;
    // LV bus riser down the yard's left edge, tapping into both transformers
    ctx.strokeStyle = '#10161a'; ctx.lineWidth = 5*S; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(trunkX, units[0].yy + units[0].bh*0.5); ctx.lineTo(trunkX, units[1].yy + units[1].bh*0.5); ctx.stroke();
    ctx.strokeStyle = '#7a8a90'; ctx.lineWidth = 3*S; ctx.stroke();
    if (gen) {
      ctx.strokeStyle = 'rgba(255,220,120,0.95)'; ctx.lineWidth = 1.2*S;
      ctx.setLineDash([2*S, 5*S]); ctx.lineDashOffset = -t*22*S; ctx.stroke();
      ctx.setLineDash([]); ctx.lineDashOffset = 0;
    }
    units.forEach(({ yy, bh }, i) => {
      const tx = tyX + tyW*0.24, tw = tyW*0.50;
      // LV tap from the riser
      ctx.strokeStyle = '#10161a'; ctx.lineWidth = 4*S;
      ctx.beginPath(); ctx.moveTo(trunkX, yy + bh*0.5); ctx.lineTo(tx + 2*S, yy + bh*0.5); ctx.stroke();
      ctx.strokeStyle = '#7a8a90'; ctx.lineWidth = 2.4*S; ctx.stroke();
      // radiator bank on the right: finned panels
      const rx = tx + tw + 1.5*S, rw = tyX + tyW - rx - 1*S;
      ctx.fillStyle = '#2e362c'; ctx.fillRect(rx, yy + bh*0.08, rw, bh*0.84);
      for (let y = yy + bh*0.1; y < yy + bh*0.9 - 1.5*S; y += 2.6*S) {
        ctx.fillStyle = '#6a7a64'; ctx.fillRect(rx + 0.5*S, y, rw - 1*S, 1.5*S);
      }
      // main tank
      _wfShadow(tx, yy, tw, bh, S, 2*S);
      const tg = ctx.createLinearGradient(tx, 0, tx + tw, 0);
      tg.addColorStop(0, '#4e5e50'); tg.addColorStop(0.35, '#8a9c86'); tg.addColorStop(1, '#3a463a');
      ctx.fillStyle = tg; ctx.strokeStyle = '#141a14'; ctx.lineWidth = 1.2*S;
      ctx.beginPath(); ctx.roundRect(tx, yy, tw, bh, 2*S); _fillMetalG(ctx); ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = S;
      ctx.beginPath(); ctx.moveTo(tx + 2*S, yy + bh*0.32); ctx.lineTo(tx + tw - 2*S, yy + bh*0.32); ctx.stroke();
      // conservator: a small horizontal drum across the top
      ctx.fillStyle = cylGrad(yy + 2*S, yy + 8*S, true);
      ctx.strokeStyle = '#141a14';
      ctx.beginPath(); ctx.roundRect(tx + 3*S, yy + 2.5*S, tw - 6*S, 6*S, 3*S); ctx.fill(); ctx.stroke();
      // three HV bushings seen from above: porcelain skirts + terminal
      const br = Math.min(4.5*S, tw*0.11);
      for (let q = 0; q < 3; q++) {
        const bx = tx + tw*(0.2 + q*0.3), by = yy + bh*0.62;
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(bx + 2*S, by + 2.5*S, br, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = '#b86a44'; ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI*2); ctx.fill();
        ctx.strokeStyle = '#6a3a22'; ctx.lineWidth = 0.8*S;
        [0.72, 0.46].forEach(f => { ctx.beginPath(); ctx.arc(bx, by, br*f, 0, Math.PI*2); ctx.stroke(); });
        ctx.fillStyle = '#e0e4e4'; ctx.beginPath(); ctx.arc(bx, by, br*0.28, 0, Math.PI*2); ctx.fill();
        if (gen && Math.sin(t*11 + q*2.3 + i*1.7) > 0.93) {
          ctx.strokeStyle = 'rgba(210,245,255,0.95)'; ctx.lineWidth = 1.2*S;
          ctx.beginPath(); ctx.moveTo(bx, by - 2*S); ctx.lineTo(bx + 3*S, by - 6*S); ctx.lineTo(bx - 1*S, by - 9*S); ctx.stroke();
          drawGlowHalo(bx, by, 6*S, [[0, 'rgba(200,240,255,0.9)'], [1, 'transparent']], 0.5);
        }
      }
      // rating plate
      ctx.fillStyle = '#e8e0c0'; ctx.fillRect(tx + tw*0.28, yy + bh - 6*S, tw*0.44, 3*S);
    });

    // ── Below the deck: lube-oil skid, condenser, control cabin ──
    if (cdH > 10*S) {
      // lube-oil skid: two pumps with motors and a reservoir
      _wfShadow(loX, loY, loW, loH, S, 2*S);
      ctx.fillStyle = '#5a5238'; ctx.strokeStyle = '#1e1a10'; ctx.lineWidth = S;
      ctx.beginPath(); ctx.roundRect(loX, loY, loW, loH, 2*S); _fillMetalG(ctx); ctx.stroke();
      ctx.fillStyle = '#3a3420'; ctx.fillRect(loX + 3*S, loY + loH*0.62, loW - 6*S, loH*0.3);
      for (let q = 0; q < 2; q++) {
        const ox = loX + loW*(0.3 + q*0.4), oy = loY + loH*0.34, orr = Math.min(loW*0.15, loH*0.22);
        ctx.fillStyle = '#8a7a40'; ctx.beginPath(); ctx.arc(ox, oy, orr, 0, Math.PI*2); ctx.fill();
        ctx.strokeStyle = '#2a2410'; ctx.stroke();
        ctx.save(); ctx.translate(ox, oy); ctx.rotate(ph*9 + q);
        ctx.strokeStyle = '#2a2410'; ctx.lineWidth = 1.2*S;
        ctx.beginPath(); ctx.moveTo(-orr*0.7, 0); ctx.lineTo(orr*0.7, 0); ctx.moveTo(0, -orr*0.7); ctx.lineTo(0, orr*0.7); ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#e8c860'; ctx.font = `bold ${Math.max(4, 5*S)}px Courier New`; ctx.textAlign = 'center';
      ctx.fillText('LUBE', loX + loW/2, loY + loH*0.8);

      // condenser: shell with water boxes and a tube bundle
      _wfShadow(cdX, cdY, cdW, cdH, S, 3*S);
      ctx.fillStyle = '#3e4c54'; ctx.strokeStyle = '#10181c'; ctx.lineWidth = 1.2*S;
      ctx.beginPath(); ctx.roundRect(cdX, cdY, cdW, cdH, 3*S); _fillMetalG(ctx); ctx.stroke();
      const wb = Math.min(10*S, cdW*0.1);
      [cdX + 2*S, cdX + cdW - wb - 2*S].forEach(x => {
        ctx.fillStyle = '#2a5a78'; ctx.beginPath(); ctx.roundRect(x, cdY + 2*S, wb, cdH - 4*S, 2*S); ctx.fill();
        ctx.strokeStyle = '#10181c'; ctx.stroke();
      });
      ctx.save(); ctx.beginPath(); ctx.rect(cdX + wb + 4*S, cdY + 3*S, cdW - 2*wb - 8*S, cdH - 6*S); ctx.clip();
      ctx.strokeStyle = gen ? 'rgba(90,190,255,0.5)' : 'rgba(0,0,0,0.3)'; ctx.lineWidth = S;
      for (let y = cdY + 4*S; y < cdY + cdH - 3*S; y += 3*S) { ctx.beginPath(); ctx.moveTo(cdX, y); ctx.lineTo(cdX + cdW, y); ctx.stroke(); }
      if (gen) {
        ctx.strokeStyle = 'rgba(160,225,255,0.8)'; ctx.lineWidth = S;
        ctx.setLineDash([3*S, 9*S]); ctx.lineDashOffset = -t*18*S;
        for (let y = cdY + 4*S; y < cdY + cdH - 3*S; y += 6*S) { ctx.beginPath(); ctx.moveTo(cdX, y); ctx.lineTo(cdX + cdW, y); ctx.stroke(); }
        ctx.setLineDash([]); ctx.lineDashOffset = 0;
      }
      ctx.restore();

      // control cabin: OUT readout + RPM dial
      _wfShadow(ccX, ccY, ccW, ccH, S, 2*S);
      ctx.fillStyle = '#4a5860'; ctx.strokeStyle = '#141c20'; ctx.lineWidth = 1.2*S;
      ctx.beginPath(); ctx.roundRect(ccX, ccY, ccW, ccH, 3*S); _fillMetalG(ctx); ctx.stroke();
      const dR = Math.min(ccH*0.36, ccW*0.18), dX = ccX + 4*S + dR, dY = ccY + ccH/2;
      ctx.fillStyle = '#0a1014'; ctx.strokeStyle = '#203038'; ctx.lineWidth = S;
      ctx.beginPath(); ctx.arc(dX, dY, dR, 0, Math.PI*2); _fillMetalG(ctx); ctx.stroke();
      const a0 = Math.PI*0.75, a1 = Math.PI*2.25;
      ctx.strokeStyle = 'rgba(64,224,255,0.35)'; ctx.lineWidth = 1.2*S;
      ctx.beginPath(); ctx.arc(dX, dY, dR*0.8, a0, a1); ctx.stroke();
      ctx.strokeStyle = '#ff5040'; ctx.beginPath(); ctx.arc(dX, dY, dR*0.8, a1 - 0.35, a1); ctx.stroke();
      const na = a0 + (a1 - a0)*0.82*spin + (turning ? 0.02*Math.sin(t*13) : 0);
      ctx.strokeStyle = turning ? '#80e8ff' : '#5a6a70'; ctx.lineWidth = 1.2*S;
      ctx.beginPath(); ctx.moveTo(dX, dY); ctx.lineTo(dX + Math.cos(na)*dR*0.75, dY + Math.sin(na)*dR*0.75); ctx.stroke();
      ctx.fillStyle = '#c8d0d4'; ctx.beginPath(); ctx.arc(dX, dY, 1.2*S, 0, Math.PI*2); ctx.fill();
      const panX = dX + dR + 3*S, panY = ccY + 4*S, panW = ccX + ccW - 4*S - panX, panH = ccH - 8*S;
      ctx.fillStyle = '#060a0c'; ctx.strokeStyle = '#203038'; ctx.lineWidth = S;
      ctx.beginPath(); ctx.roundRect(panX, panY, panW, panH, S*2); _fillMetalG(ctx); ctx.stroke();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const fs = Math.max(4, Math.min(panH*0.3, 7*S));
      ctx.font = `bold ${fs}px Courier New`;
      ctx.fillStyle = gen ? '#80e8ff' : '#ff4040';
      ctx.fillText(`OUT:${formatPower(Math.round(e._currentOutput||0))}`, panX + panW/2, panY + panH*0.34);
      ctx.fillStyle = turning ? 'rgba(128,232,255,0.7)' : 'rgba(255,64,64,0.6)';
      ctx.font = `${Math.max(4, fs*0.85)}px Courier New`;
      ctx.fillText(`${Math.round(3000*spin)} RPM`, panX + panW/2, panY + panH*0.7);
      ctx.textBaseline = 'alphabetic';
    }
    }   // Sp

    // gland-seal steam wisps off the LP casings while running
    if (Ap) casings.filter(c => c.lp).forEach((c, i) => _wfSmoke(px + W*(c.x0 + c.x1)/2 + 6*S, axisY - U*c.hh - 2*S, S*0.5, t + i, '240,250,255', gen, 0.3));

    if (Sp) {
    _portPipe(aIn, S, t, { fluid: '#40e0ff', label: 'STEAM IN', on: connected, out: false, flow: gen });

    _wfPlate('STEAM TURBINE', px + W*0.44, py + H*0.05, S, accent, gen);
    }
    if (Ap) {
    _wfLamp(px + W - 7*S, py + 7*S, S, t, hasPower ? accent : '#ff4040', true);
    drawNetworkHighlight(e, px, py, t);
    }
    ctx.restore();
  }

/* Static/animated split for the steam turbine, zoomed out (SPLIT_FAR_ZOOM):
   the hall is baked; the gland-steam wisps off the LP casings, the status
   lamp and the network highlight are drawn live over it. Its other motion
   (shaft and flow dashes, the casing and air-gap glow, fans, the RPM dial)
   is a pixel or two across there and is baked at the rotor's speed, re-baked
   in steps as it spins up or coasts down. Closer in it is baked whole. */
RenderSplit.register(T.STEAMTURBINE, {
  whole() { return Camera.zoom > SPLIT_FAR_ZOOM; },
  key(e) {
    return (e._generating ? 'g' : '-') + (e._hasPower ? 'p' : '-') + (e._steamConnected ? 'c' : '-')
      + Math.round((e._spin || 0) * 4);
  },
});


// renderOilDeposit — see render_deposits.js

// Shared scaffolding for the oil, uranium, sulfur and lithium deposit sprites. All are
// authored in a 100-unit square scaled to the footprint (2×2 up to 4×4), with
// a stable per-deposit random stream so every deposit is laid out differently
// but never changes from frame to frame.
function _depositKit(e, px, py) {
  const w = (e.width || 2) * TILE, h = (e.height || 2) * TILE;
  const k = w / 100;
  const X = (v) => px + v*k, Y = (v) => py + v*(h / 100);
  const S = (n) => { const x = Math.sin((e.col || 0)*127.1 + (e.row || 0)*311.7 + n*74.3)*43758.5453; return x - Math.floor(x); };
  // Smooth irregular closed outline around (cx, cy); leaves the path open for fill/stroke.
  const blob = (cx, cy, rx, ry, jit, seed, n = 14) => {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI*2, r = 1 - jit + S(seed + i)*jit*2;
      pts.push([X(cx + Math.cos(a)*rx*r), Y(cy + Math.sin(a)*ry*r)]);
    }
    ctx.beginPath();
    let mx = (pts[n - 1][0] + pts[0][0]) / 2, my = (pts[n - 1][1] + pts[0][1]) / 2;
    ctx.moveTo(mx, my);
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    }
    ctx.closePath();
  };
  const poly = (pts) => { ctx.beginPath(); ctx.moveTo(X(pts[0][0]), Y(pts[0][1])); for (let i = 1; i < pts.length; i++) ctx.lineTo(X(pts[i][0]), Y(pts[i][1])); ctx.closePath(); };
  const ell  = (x, y, rx, ry) => { ctx.beginPath(); ctx.ellipse(X(x), Y(y), rx*k, ry*k, 0, 0, Math.PI*2); };
  const line = (x1, y1, x2, y2, col, lw) => { ctx.strokeStyle = col; ctx.lineWidth = lw*k; ctx.beginPath(); ctx.moveTo(X(x1), Y(y1)); ctx.lineTo(X(x2), Y(y2)); ctx.stroke(); };
  // Irregular rock: n vertices round (x, y) at radius r, with a lit upper face.
  const rock = (x, y, r, seed, body, face, shade = 'rgba(0,0,0,0.4)') => {
    const n = 6, pts = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI*2 + S(seed)*0.8, rr = r*(0.72 + S(seed + i + 1)*0.4);
      pts.push([x + Math.cos(a)*rr, y + Math.sin(a)*rr*0.78]);
    }
    poly(pts.map(([a, b]) => [a + r*0.18, b + r*0.26])); ctx.fillStyle = shade; ctx.fill();
    poly(pts); ctx.fillStyle = body; ctx.fill();
    poly([[x, y], ...pts.filter(([, b]) => b <= y + r*0.1)]); ctx.fillStyle = face; ctx.fill();
    return pts;
  };
  // Scorched/dead grass tufts round the rim of the patch.
  const tufts = (col, seed, count) => {
    ctx.strokeStyle = col; ctx.lineWidth = Math.max(0.6, 0.7*k);
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const a = i / count * Math.PI*2 + S(seed + i)*0.35;
      const gx = 50 + Math.cos(a)*45, gy = 52 + Math.sin(a)*42;
      for (let b = -1; b <= 1; b++) { ctx.moveTo(X(gx + b*1.2), Y(gy)); ctx.lineTo(X(gx + b*2.2), Y(gy - 3 - S(seed + i + b + 9)*2.5)); }
    }
    ctx.stroke();
  };
  return { w, h, k, X, Y, S, blob, poly, ell, line, rock, tufts, size: e.width || 2 };
}

// renderUraniumDeposit — see render_deposits.js

// renderSulfurDeposit — see render_deposits.js

// renderLithiumDeposit — see render_deposits.js

function _renderPumpJackPainted(e, px, py, t) {
    // (The hand-drawn MK1, kept as the fallback of the rendered one below.)
    // Pump Jack — a 5×5 beam pump ("nodding donkey") centred on its oil deposit.
    // A steel A-frame samson post carries a safety-yellow walking beam; the
    // horsehead on its front end lifts the bridle cables and polished rod in
    // and out of the wellhead, while the tail end is driven by a pitman arm
    // off a red crank and counterweights turning on the gearbox, belted from
    // an electric motor behind a safety rail. The wellhead's flowline runs
    // down to the OUT stub at bottom-centre, and a control panel shows the
    // running light and the reservoir pressure gauge.
    //
    // The crank keeps its own phase on the entity, so it only turns while
    // the pump actually runs (powered, not depleted) and stops mid-stroke
    // when the power goes; it runs at one steady speed, matching the steady pump rate. The oil
    // stain round the wellhead spreads as the deposit is worked out.
    // Authored in a 120-unit square scaled by `u`.
    const w = (e.width || 3) * TILE, h = (e.height || 3) * TILE;
    const u = Math.min(w, h) / 120;
    const X = (v) => px + v*u, Y = (v) => py + v*u;
    const on = e.powered;
    const pressure = e._pressure !== undefined ? e._pressure : 1.0;
    const depleted = pressure <= 0;
    const running = on && !depleted;
    const detail = Camera.zoom > 0.5;
    const dark = DayNight.darkness();
    const R  = (x, y, ww, hh, c) => { ctx.fillStyle = c; ctx.fillRect(X(x), Y(y), ww*u, hh*u); };
    const RR = (x, y, ww, hh, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(X(x), Y(y), ww*u, hh*u, r*u); ctx.fill(); };
    const dot = (x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(X(x), Y(y), r*u, 0, Math.PI*2); ctx.fill(); };
    const ln = (x1, y1, x2, y2, c, lw) => { ctx.strokeStyle = c; ctx.lineWidth = lw*u; ctx.beginPath(); ctx.moveTo(X(x1), Y(y1)); ctx.lineTo(X(x2), Y(y2)); ctx.stroke(); };
    // OUT stub x in sprite units — the centre of the port tile the pipe
    // network uses (col + floor(width/2)), so a jack on a wide deposit
    // still meets the pipe (see the pump-jack rule in render_mining_conveyor).
    const SX = (Math.floor((e.width || 3) / 2) + 0.5) * TILE / u;
    const SY = h / u;                                 // bottom edge of the footprint

    // Crank phase, advanced only while running
    if (e._pjLastT === undefined) { e._pjLastT = t; e._pjPhase = 0; }
    const dt = Math.max(0, Math.min(0.1, t - e._pjLastT));
    e._pjLastT = t;
    if (running) e._pjPhase += dt * 1.6;
    const th = e._pjPhase;
    const beamA = 0.2 * Math.sin(th);

    const STEEL = on ? '#4c535c' : '#3e434a', STEEL_HI = on ? '#6a737e' : '#565c64';
    const YELLOW = on ? '#e0b020' : '#a8872a';

    ctx.save();
    ctx.lineCap = 'round';

    // ── Gravel pad, oil stain, concrete base ─────────────────────────
    RR(4, 86, 112, 30, 8, '#6e6658');
    if (detail) {
      ctx.fillStyle = 'rgba(40,36,30,0.35)';
      for (let k = 0; k < 18; k++) { const gx = 8 + ((k*37) % 104), gy = 90 + ((k*53) % 22); ctx.fillRect(X(gx), Y(gy), 1.2*u, 1*u); }
    }
    {
      const spread = 12 + (1 - pressure) * 16;
      const sg = ctx.createRadialGradient(X(24), Y(104), 0, X(24), Y(104), spread*u);
      sg.addColorStop(0, 'rgba(18,14,10,0.75)'); sg.addColorStop(0.6, 'rgba(40,50,46,0.45)'); sg.addColorStop(1, 'rgba(40,50,46,0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(X(24), Y(104), spread*u, spread*0.45*u, 0, 0, Math.PI*2); ctx.fill();
      if (detail && running) {                       // iridescent sheen on the slick
        ctx.fillStyle = `rgba(160,120,200,${0.12 + 0.06*Math.sin(t*1.3)})`;
        ctx.beginPath(); ctx.ellipse(X(20), Y(102), 5*u, 1.6*u, 0.2, 0, Math.PI*2); ctx.fill();
      }
    }
    R(40, 96, 74, 8, '#aaa498'); R(40, 102.5, 74, 1.5, '#8a857a');

    // ── Flowline: wellhead tee → down → OUT stub ─────────────────────
    const flow = on && e._pipeConnected;
    const pipeC = flow ? '#6a5020' : '#4a4640';
    ln(30, 73, 36, 73, pipeC, 3.2); ln(36, 73, 36, 109, pipeC, 3.2); ln(36, 109, SX, 109, pipeC, 3.2); ln(SX, 109, SX, SY - 2, pipeC, 3.2);
    if (flow && running && detail) {
      ctx.save(); ctx.setLineDash([2*u, 3.5*u]); ctx.lineDashOffset = -t*14*u;
      ctx.strokeStyle = '#d8a030'; ctx.lineWidth = 1.2*u; ctx.beginPath();
      ctx.moveTo(X(30), Y(73)); ctx.lineTo(X(36), Y(73)); ctx.lineTo(X(36), Y(109)); ctx.lineTo(X(SX), Y(109)); ctx.lineTo(X(SX), Y(SY - 2)); ctx.stroke();
      ctx.restore();
    }

    // ── Wellhead (Christmas tree) ────────────────────────────────────
    R(15, 84, 14, 12, '#5a5e62');                    // casing head
    R(13, 82, 18, 3, '#6a6e72');
    R(17, 74, 10, 9, '#8a2a22');                     // master valve
    R(12, 70, 20, 5, '#6a6e72');                     // flow tee
    R(18, 64, 8, 6, '#5a5e62');                      // stuffing box
    for (const vx of [12, 32]) {
      ctx.strokeStyle = '#c83a2e'; ctx.lineWidth = 1.2*u;
      ctx.beginPath(); ctx.arc(X(vx), Y(72.5), 3.2*u, 0, Math.PI*2); ctx.stroke();
      ln(vx - 3.2, 72.5, vx + 3.2, 72.5, '#c83a2e', 0.7);
    }
    ctx.strokeStyle = '#c83a2e'; ctx.lineWidth = 1.2*u;
    ctx.beginPath(); ctx.arc(X(22), Y(78.5), 3*u, 0, Math.PI*2); ctx.stroke();

    // ── Samson post (A-frame) ────────────────────────────────────────
    const PV = { x: 59, y: 34 };
    ln(47, 98, PV.x - 1.5, PV.y + 3, STEEL, 3.4);
    ln(71, 98, PV.x + 1.5, PV.y + 3, STEEL, 3.4);
    ln(48, 98, PV.x - 0.5, PV.y + 3, STEEL_HI, 0.8);
    if (detail) {
      for (const f of [0.3, 0.6]) {
        const ly = 98 + (PV.y + 3 - 98) * f;
        const lx0 = 47 + (PV.x - 1.5 - 47) * f, lx1 = 71 + (PV.x + 1.5 - 71) * f;
        ln(lx0, ly, lx1, ly, STEEL, 1.6);
      }
      ln(49, 92, 68, 66, STEEL, 1); ln(69, 92, 50, 66, STEEL, 1);
      for (let y = 90; y > 44; y -= 6) ln(62.5 + (98 - y)*0.03, y, 66 + (98 - y)*0.03 - (98 - y)*0.12, y, STEEL_HI, 0.6);   // ladder rungs
    }
    RR(44, 96, 8, 3, 1, '#5a5e62'); RR(67, 96, 8, 3, 1, '#5a5e62');

    // ── Gearbox, cranks and counterweights ───────────────────────────
    const G = { x: 92, y: 78 };
    const cs = Math.cos(th), sn = Math.sin(th);
    // counterweight (opposite the crank pin)
    ctx.save();
    ctx.translate(X(G.x), Y(G.y)); ctx.rotate(th + Math.PI);
    ctx.fillStyle = on ? '#b8302a' : '#7a2a24';
    ctx.beginPath(); ctx.moveTo(0, -3*u); ctx.lineTo(13*u, -7*u); ctx.arc(0, 0, 14*u, -0.52, 0.52); ctx.lineTo(0, 3*u); ctx.closePath(); _fillMetalG(ctx);
    ctx.restore();
    RR(84, 70, 16, 16, 3, '#3a3e44');                // gearbox housing
    R(86, 72, 12, 2, 'rgba(255,255,255,0.12)');
    // crank arm
    const CP = { x: G.x + 10*cs, y: G.y + 10*sn };
    ln(G.x, G.y, CP.x, CP.y, on ? '#c8342c' : '#8a3028', 3.6);
    dot(G.x, G.y, 2.2, '#8a8e92');
    dot(CP.x, CP.y, 1.8, '#d8dcde');

    // ── Walking beam, horsehead, equalizer ───────────────────────────
    const rot = (dx, dy) => ({ x: PV.x + dx*Math.cos(beamA) - dy*Math.sin(beamA), y: PV.y + dx*Math.sin(beamA) + dy*Math.cos(beamA) });
    const TP = rot(33, 3);                            // equalizer / pitman pin
    // pitman arm from crank pin up to the equalizer
    ln(CP.x, CP.y, TP.x, TP.y, '#6a7078', 2.2);
    ln(CP.x + 0.8, CP.y, TP.x + 0.8, TP.y, 'rgba(255,255,255,0.18)', 0.6);
    ctx.save();
    ctx.translate(X(PV.x), Y(PV.y)); ctx.rotate(beamA);
    // beam shadow + body
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(-38*u, -2*u, 74*u, 8*u);
    ctx.fillStyle = YELLOW; ctx.fillRect(-38*u, -4*u, 74*u, 7*u);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-38*u, 1.8*u, 74*u, 1.2*u);
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(-36*u, -3.5*u, 70*u, 1*u);
    // equalizer bar at the tail
    ctx.fillStyle = STEEL; ctx.fillRect(30*u, -2*u, 6*u, 7*u);
    // horsehead
    ctx.fillStyle = on ? '#2a2c30' : '#232427';
    ctx.beginPath();
    ctx.moveTo(-36*u, -9*u);
    ctx.quadraticCurveTo(-49*u, -8*u, -50*u, 3*u);
    ctx.quadraticCurveTo(-50*u, 12*u, -44*u, 16*u);
    ctx.lineTo(-38*u, 8*u);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = YELLOW; ctx.lineWidth = 1.2*u;
    ctx.beginPath(); ctx.moveTo(-40*u, -6*u); ctx.quadraticCurveTo(-46*u, -4*u, -46.5*u, 3*u); ctx.stroke();
    // saddle bearing
    ctx.fillStyle = STEEL; ctx.fillRect(-4*u, 2*u, 8*u, 5*u);
    ctx.restore();
    dot(PV.x, PV.y + 4.5, 1.8, '#8a8e92');

    // bridle cables from the horsehead face down to the carrier bar, and the
    // polished rod from the carrier bar into the stuffing box
    const HF = rot(-49, 8);
    const carrierY = HF.y + 12;
    ln(HF.x - 1.2, HF.y, 20.8, carrierY, '#2a2a2c', 0.7);
    ln(HF.x + 1.2, HF.y, 23.2, carrierY, '#2a2a2c', 0.7);
    R(18.5, carrierY - 0.8, 7, 1.6, '#3a3e44');
    ln(22, carrierY, 22, 64, running ? '#e8ecee' : '#b8bcc0', 1.4);
    if (running && detail) ln(22.5, carrierY + 1, 22.5, 63, 'rgba(255,255,255,0.5)', 0.4);

    // ── Motor, belt guard, safety rail ───────────────────────────────
    RR(100, 83, 14, 12, 2, on ? '#2e5a8a' : '#2a4058');
    if (detail) for (let k = 0; k < 4; k++) R(101.5, 85 + k*2.6, 11, 0.7, 'rgba(0,0,0,0.3)');
    dot(104, 89, 1.8, '#8a8e92');
    // belt guard from motor pulley to gearbox sheave
    ctx.fillStyle = YELLOW;
    ctx.beginPath(); ctx.moveTo(X(98), Y(74)); ctx.lineTo(X(104), Y(86)); ctx.lineTo(X(107), Y(84)); ctx.lineTo(X(101), Y(71)); ctx.closePath(); ctx.fill();
    if (detail) {                                   // low guard rail in front of the crank
      ctx.strokeStyle = YELLOW; ctx.lineWidth = 0.9*u; ctx.beginPath();
      for (const gx of [78, 90]) { ctx.moveTo(X(gx), Y(98)); ctx.lineTo(X(gx), Y(90)); }
      ctx.moveTo(X(78), Y(91)); ctx.lineTo(X(90), Y(91));
      ctx.moveTo(X(78), Y(95)); ctx.lineTo(X(90), Y(95));
      ctx.stroke();
    }

    // ── Control panel: running light and pressure gauge ──────────────
    RR(94, 100, 22, 14, 1.5, '#8a9094');
    R(95.5, 101.5, 19, 11, '#6a7074');
    const ledC = !on ? '#6a5020' : depleted ? (Math.sin(t*5) > 0 ? '#ff3020' : '#6a1810') : '#50e050';
    if (on && dark > 0.3 && detail) { ctx.fillStyle = depleted ? 'rgba(255,60,40,0.3)' : 'rgba(80,230,80,0.3)'; ctx.beginPath(); ctx.arc(X(99), Y(104.5), 5*u, 0, Math.PI*2); ctx.fill(); }
    dot(99, 104.5, 1.6, ledC);
    dot(109, 107, 4.4, '#f2f0e8');
    ctx.strokeStyle = 'rgba(40,40,40,0.6)'; ctx.lineWidth = 0.4*u;
    for (let i = 0; i <= 6; i++) {
      const a = -Math.PI*0.85 + i*(Math.PI*1.7/6);
      ctx.beginPath(); ctx.moveTo(X(109 + Math.cos(a)*3), Y(107 + Math.sin(a)*3)); ctx.lineTo(X(109 + Math.cos(a)*4), Y(107 + Math.sin(a)*4)); ctx.stroke();
    }
    const needleA = -Math.PI*0.85 + pressure * Math.PI*1.7;
    ln(109, 107, 109 + Math.cos(needleA)*3.4, 107 + Math.sin(needleA)*3.4, pressure > 0.5 ? '#2a8a2a' : pressure > 0.2 ? '#c08a10' : '#c82a20', 0.8);

    // ── OUT stub at bottom-centre, reaching into the tile below ──────
    {
      const connected = e._pipeConnected;
      RR(SX - 4, SY - 4, 8, 10, 1, connected ? '#6a5020' : '#4a4640');
      RR(SX - 6, SY - 5, 12, 2.5, 0.8, connected ? '#8a6a30' : '#5e5a54');
      RR(SX - 6, SY + 4, 12, 2.5, 0.8, connected ? '#8a6a30' : '#5e5a54');
      ctx.font = `bold ${Math.max(4, Math.round(5*u))}px Arial, sans-serif`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = connected ? 'rgba(220,170,60,0.95)' : 'rgba(120,100,70,0.8)';
      ctx.fillText('OUT', X(SX + 8), Y(SY + 0.5));
    }

    // ── Reservoir pressure tag ───────────────────────────────────────
    {
      const label = depleted ? 'DEPLETED' : `${Math.round(pressure*100)}%`;
      ctx.font = `bold ${Math.max(5, Math.round(6.5*u))}px Arial, sans-serif`;
      const tw = ctx.measureText(label).width / u + 6;
      RR(3, 3, tw, 10, 2, depleted ? 'rgba(120,20,16,0.85)' : 'rgba(20,24,20,0.7)');
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = depleted ? '#ffb0a0' : pressure > 0.5 ? '#a8e080' : pressure > 0.2 ? '#e8c050' : '#ff8060';
      ctx.fillText(label, X(6), Y(8.3));
    }

    // (No footprint-wide overlay for unpowered or depleted: the machinery's
    // own colours, the stopped crank, the status light and the tag carry it.)

    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.restore();
  }

function _renderPumpJackMK2Painted(e, px, py, t) {
    // (The hand-drawn MK2, kept as the fallback of the rendered one below.)
    // Pump Jack MK2 — a 6×6 heavy beam pump centred over its deposit. Same
    // anatomy as the MK1 (renderPumpJack) scaled up and re-kitted: a graphite
    // twin-braced samson post, a gunmetal walking beam with a cyan stripe and
    // an LED-edged horsehead, twin counterweights on a heavier gearbox, and a
    // variable-frequency drive cabinet whose screen shows the stroke rate and
    // reservoir pressure. Associated gas is burned off at a flare stack while
    // it pumps, and a floodlight mast lights the pad after dark.
    //
    // The crank strokes 30% faster than the MK1's, matching its pump rate,
    // and like the MK1 keeps its own phase so it stops mid-stroke unpowered.
    // Authored in a 160-unit square scaled by `u`.
    const w = (e.width || 4) * TILE, h = (e.height || 4) * TILE;
    const u = Math.min(w, h) / 160;
    const X = (v) => px + v*u, Y = (v) => py + v*u;
    const on = e.powered;
    const pressure = e._pressure !== undefined ? e._pressure : 1.0;
    const depleted = pressure <= 0;
    const running = on && !depleted;
    const detail = Camera.zoom > 0.45;
    const dark = DayNight.darkness();
    const R  = (x, y, ww, hh, c) => { ctx.fillStyle = c; ctx.fillRect(X(x), Y(y), ww*u, hh*u); };
    const RR = (x, y, ww, hh, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(X(x), Y(y), ww*u, hh*u, r*u); ctx.fill(); };
    const dot = (x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(X(x), Y(y), r*u, 0, Math.PI*2); ctx.fill(); };
    const ln = (x1, y1, x2, y2, c, lw) => { ctx.strokeStyle = c; ctx.lineWidth = lw*u; ctx.beginPath(); ctx.moveTo(X(x1), Y(y1)); ctx.lineTo(X(x2), Y(y2)); ctx.stroke(); };
    const glow = (x, y, r, rgba) => {
      const g = ctx.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), r*u);
      g.addColorStop(0, rgba); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(X(x - r), Y(y - r), 2*r*u, 2*r*u);
    };

    if (e._pjLastT === undefined) { e._pjLastT = t; e._pjPhase = 0; }
    const dt = Math.max(0, Math.min(0.1, t - e._pjLastT));
    e._pjLastT = t;
    if (running) e._pjPhase += dt * 1.6 * (OilSystem.PUMPJACK2_RATE_MULT || 1.3);
    const th = e._pjPhase;
    const beamA = 0.2 * Math.sin(th);

    const FRAME  = on ? '#34383e' : '#2c2f34', FRAME_HI = on ? '#5a616a' : '#474c52';
    const BEAM   = on ? '#5a6068' : '#4a4e54';
    const CYAN   = on ? '#40c8e0' : '#2e7482';
    const CWT    = on ? '#1e2226' : '#1a1c1f';

    ctx.save();
    ctx.lineCap = 'round';

    // ── Concrete pad with a hazard-striped kerb, oil stain ───────────
    RR(4, 110, 152, 46, 6, '#8a877e');
    if (detail) {
      ctx.save();
      ctx.beginPath(); ctx.roundRect(X(4), Y(110), 152*u, 46*u, 6*u); ctx.clip();
      ctx.fillStyle = '#d8b020'; ctx.fillRect(X(4), Y(110), 152*u, 3*u);
      ctx.fillStyle = '#1e1e20';
      for (let x = 0; x < 160; x += 8) { ctx.beginPath(); ctx.moveTo(X(x), Y(113)); ctx.lineTo(X(x + 4), Y(110)); ctx.lineTo(X(x + 7), Y(110)); ctx.lineTo(X(x + 3), Y(113)); ctx.fill(); }
      ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 0.5*u;       // slab joints
      for (const jx of [56, 104]) { ctx.beginPath(); ctx.moveTo(X(jx), Y(113)); ctx.lineTo(X(jx), Y(156)); ctx.stroke(); }
      ctx.restore();
    }
    {
      const spread = 14 + (1 - pressure) * 18;
      const sg = ctx.createRadialGradient(X(34), Y(140), 0, X(34), Y(140), spread*u);
      sg.addColorStop(0, 'rgba(18,14,10,0.7)'); sg.addColorStop(0.6, 'rgba(40,50,46,0.4)'); sg.addColorStop(1, 'rgba(40,50,46,0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(X(34), Y(140), spread*u, spread*0.42*u, 0, 0, Math.PI*2); ctx.fill();
    }
    R(56, 128, 100, 9, '#b4b0a6'); R(56, 135, 100, 2, '#8e8a80');          // machinery plinth

    // ── Floodlight mast (behind everything) ──────────────────────────
    const lampOn = on && dark > 0.25;
    ln(150, 128, 150, 22, '#5a5e62', 2);
    if (detail) for (let y = 120; y > 28; y -= 10) ln(148.4, y, 151.6, y - 5, '#6a6e72', 0.5);
    RR(141, 17, 13, 6, 1.5, '#3a3e44');
    R(142.5, 21.5, 10, 1.5, lampOn ? '#fff4d0' : '#6a6e72');
    if (lampOn) {
      ctx.fillStyle = `rgba(255,240,200,${(0.10 * Math.min(1, dark * 1.6)).toFixed(3)})`;
      ctx.beginPath(); ctx.moveTo(X(142), Y(23)); ctx.lineTo(X(153), Y(23)); ctx.lineTo(X(118), Y(150)); ctx.lineTo(X(40), Y(150)); ctx.closePath(); ctx.fill();
      glow(147.5, 22, 10, 'rgba(255,240,200,0.5)');
    }

    // ── Flare stack: burns associated gas while pumping ──────────────
    R(7, 62, 5, 66, '#6a6e72'); R(7, 62, 1.5, 66, 'rgba(255,255,255,0.15)');
    R(5, 58, 9, 5, '#4a4e54');
    RR(4, 124, 11, 6, 1, '#5a5e62');
    if (detail) for (const gy of [80, 100]) ln(12, gy, 20, gy + 16, '#5a5e62', 0.6);   // guy wires
    if (running) {
      const fl = 1 + 0.25*Math.sin(t*11) + 0.15*Math.sin(t*23 + 1);
      glow(9.5, 50, 14, `rgba(255,150,40,${(0.35 + 0.25*dark).toFixed(3)})`);
      ctx.fillStyle = '#ff8a20';
      ctx.beginPath(); ctx.moveTo(X(6), Y(58)); ctx.quadraticCurveTo(X(4), Y(50 - 3*fl), X(9.5 + Math.sin(t*7)*1.5), Y(58 - 14*fl)); ctx.quadraticCurveTo(X(15), Y(50 - 3*fl), X(13), Y(58)); ctx.fill();
      ctx.fillStyle = '#ffe070';
      ctx.beginPath(); ctx.moveTo(X(8), Y(58)); ctx.quadraticCurveTo(X(7.5), Y(53), X(9.5), Y(58 - 7*fl)); ctx.quadraticCurveTo(X(11.5), Y(53), X(11), Y(58)); ctx.fill();
    } else {
      dot(9.5, 57, 1, on ? '#4a7ad8' : '#3a3e44');                    // pilot
    }

    // ── Flowline: wellhead tee → down → OUT stub ─────────────────────
    const flow = on && e._pipeConnected;
    const pipeC = flow ? '#6a5020' : '#4a4640';
    ln(44, 98, 50, 98, pipeC, 4); ln(50, 98, 50, 148, pipeC, 4); ln(50, 148, 100, 148, pipeC, 4); ln(100, 148, 100, 158, pipeC, 4);
    if (detail) for (const [cx, cy] of [[50, 118], [74, 148]]) R(cx - 3, cy - 1, 6, 2, '#5a5e62');   // flanges
    if (flow && running && detail) {
      ctx.save(); ctx.setLineDash([2.5*u, 4*u]); ctx.lineDashOffset = -t*18*u;
      ctx.strokeStyle = '#d8a030'; ctx.lineWidth = 1.5*u; ctx.beginPath();
      ctx.moveTo(X(44), Y(98)); ctx.lineTo(X(50), Y(98)); ctx.lineTo(X(50), Y(148)); ctx.lineTo(X(100), Y(148)); ctx.lineTo(X(100), Y(158)); ctx.stroke();
      ctx.restore();
    }

    // ── Wellhead (Christmas tree) ────────────────────────────────────
    R(21, 114, 18, 16, '#5a5e62');
    R(18, 111, 24, 4, '#6a6e72');
    R(24, 100, 12, 11, '#1e5a7a');                   // master valve (MK2 blue)
    R(17, 94, 26, 6, '#6a6e72');                     // flow tee
    R(25, 86, 10, 8, '#5a5e62');                     // stuffing box
    for (const vx of [17, 43]) {
      ctx.strokeStyle = CYAN; ctx.lineWidth = 1.4*u;
      ctx.beginPath(); ctx.arc(X(vx), Y(97), 3.8*u, 0, Math.PI*2); ctx.stroke();
      ln(vx - 3.8, 97, vx + 3.8, 97, CYAN, 0.8);
    }
    ctx.strokeStyle = CYAN; ctx.lineWidth = 1.4*u;
    ctx.beginPath(); ctx.arc(X(30), Y(105.5), 3.6*u, 0, Math.PI*2); ctx.stroke();

    // ── Samson post: twin-braced A-frame with a platform ─────────────
    const PV = { x: 80, y: 44 };
    for (const [bx, sgn] of [[62, -1], [98, 1]]) {
      ln(bx, 130, PV.x + sgn*2, PV.y + 4, FRAME, 4.6);
      ln(bx + (sgn < 0 ? 1.2 : -1.2), 130, PV.x + sgn*0.8, PV.y + 4, FRAME_HI, 1);
    }
    if (detail) {
      for (const f of [0.28, 0.55, 0.78]) {
        const ly = 130 + (PV.y + 4 - 130) * f;
        const lx0 = 62 + (PV.x - 2 - 62) * f, lx1 = 98 + (PV.x + 2 - 98) * f;
        ln(lx0, ly, lx1, ly, FRAME, 2);
      }
      ln(64, 124, 92, 86, FRAME, 1.2); ln(96, 124, 68, 86, FRAME, 1.2);
      ln(70, 105, 90, 67, FRAME, 1.0); ln(90, 105, 70, 67, FRAME, 1.0);
      for (let y = 124; y > 56; y -= 7) ln(84.5 + (130 - y)*0.02, y, 89 - (130 - y)*0.1, y, FRAME_HI, 0.7);   // ladder
      // work platform under the saddle, with a rail
      R(70, 55, 20, 2.2, FRAME_HI);
      ln(70, 55, 70, 49, CYAN, 0.8); ln(90, 55, 90, 49, CYAN, 0.8); ln(70, 50, 90, 50, CYAN, 0.8);
    }
    RR(58, 128, 10, 4, 1, '#5a5e62'); RR(92, 128, 10, 4, 1, '#5a5e62');

    // ── Gearbox, cranks and twin counterweights ──────────────────────
    const G = { x: 124, y: 104 };
    const cs = Math.cos(th), sn = Math.sin(th);
    for (const off of [-2.5, 2.5]) {
      ctx.save();
      ctx.translate(X(G.x + off), Y(G.y)); ctx.rotate(th + Math.PI);
      ctx.fillStyle = CWT;
      ctx.beginPath(); ctx.moveTo(0, -4*u); ctx.lineTo(17*u, -9*u); ctx.arc(0, 0, 19*u, -0.52, 0.52); ctx.lineTo(0, 4*u); ctx.closePath(); _fillMetalG(ctx);
      ctx.strokeStyle = CYAN; ctx.lineWidth = 0.9*u;
      ctx.beginPath(); ctx.arc(0, 0, 18*u, -0.48, 0.48); ctx.stroke();
      ctx.restore();
    }
    RR(113, 93, 22, 22, 4, '#2a2e34');               // gearbox housing
    R(115.5, 95.5, 17, 2.5, 'rgba(255,255,255,0.12)');
    if (detail) for (const [bx, by] of [[116, 111], [132, 111], [116, 97.5], [132, 97.5]]) dot(bx, by, 0.9, '#6a6e72');
    const CP = { x: G.x + 13*cs, y: G.y + 13*sn };
    ln(G.x, G.y, CP.x, CP.y, on ? '#3a3e44' : '#2e3136', 5);
    ln(G.x, G.y, CP.x, CP.y, CYAN, 0.8);
    dot(G.x, G.y, 3, '#8a8e92');
    dot(CP.x, CP.y, 2.3, '#d8dcde');

    // ── Walking beam, horsehead, equalizer ───────────────────────────
    const rot = (dx, dy) => ({ x: PV.x + dx*Math.cos(beamA) - dy*Math.sin(beamA), y: PV.y + dx*Math.sin(beamA) + dy*Math.cos(beamA) });
    const TP = rot(44, 4);
    // twin pitman arms
    for (const o of [-1.4, 1.4]) ln(CP.x + o, CP.y, TP.x + o, TP.y, '#6a7078', 2.2);
    ctx.save();
    ctx.translate(X(PV.x), Y(PV.y)); ctx.rotate(beamA);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-50*u, -2*u, 100*u, 10*u);
    ctx.fillStyle = BEAM; ctx.fillRect(-50*u, -5.5*u, 100*u, 10*u);                // I-beam
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(-48*u, -5*u, 96*u, 1.2*u);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(-50*u, 3*u, 100*u, 1.5*u);
    ctx.fillStyle = CYAN; ctx.fillRect(-46*u, -1.2*u, 92*u, 1.6*u);                  // accent stripe
    if (detail) {
      ctx.font = `bold ${Math.max(3, 4.6*u)}px Arial, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(10,14,18,0.9)'; ctx.fillRect(12*u, -4.6*u, 14*u, 8*u);
      ctx.fillStyle = CYAN; ctx.fillText('MK2', 19*u, -0.5*u);
    }
    ctx.fillStyle = FRAME; ctx.fillRect(40*u, -3*u, 8*u, 10*u);                      // equalizer
    // horsehead with an LED edge
    ctx.fillStyle = on ? '#1e2024' : '#18191c';
    ctx.beginPath();
    ctx.moveTo(-48*u, -12*u);
    ctx.quadraticCurveTo(-65*u, -11*u, -66*u, 4*u);
    ctx.quadraticCurveTo(-66*u, 16*u, -58*u, 21*u);
    ctx.lineTo(-50*u, 10*u);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = CYAN; ctx.lineWidth = 1.6*u;
    if (on && dark > 0.3) { ctx.shadowColor = '#40c8e0'; ctx.shadowBlur = 8*u; }
    ctx.beginPath(); ctx.moveTo(-52*u, -8.5*u); ctx.quadraticCurveTo(-61*u, -6*u, -61.5*u, 4*u); ctx.quadraticCurveTo(-61.5*u, 12*u, -56.5*u, 16*u); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = FRAME; ctx.fillRect(-5*u, 3*u, 10*u, 6*u);                       // saddle bearing
    ctx.restore();
    dot(PV.x, PV.y + 6, 2.3, '#8a8e92');

    // bridle cables and polished rod into the stuffing box
    const HF = rot(-65, 10);
    const carrierY = HF.y + 14;
    ln(HF.x - 1.5, HF.y, 28.6, carrierY, '#2a2a2c', 0.9);
    ln(HF.x + 1.5, HF.y, 31.4, carrierY, '#2a2a2c', 0.9);
    R(26, carrierY - 1, 8, 2, '#3a3e44');
    ln(30, carrierY, 30, 86, running ? '#e8ecee' : '#b8bcc0', 1.7);
    if (running && detail) ln(30.6, carrierY + 1, 30.6, 85, 'rgba(255,255,255,0.5)', 0.5);

    // ── Electric drive: motor, belt guard ────────────────────────────
    RR(136, 108, 18, 16, 2.5, on ? '#1e4a6a' : '#1c3040');
    if (detail) for (let k = 0; k < 5; k++) R(137.5, 110.5 + k*2.6, 15, 0.8, 'rgba(0,0,0,0.3)');
    dot(141, 116, 2.2, '#8a8e92');
    ctx.fillStyle = CYAN;
    ctx.beginPath(); ctx.moveTo(X(131), Y(97)); ctx.lineTo(X(139), Y(112)); ctx.lineTo(X(143), Y(110)); ctx.lineTo(X(135), Y(94)); ctx.closePath(); ctx.fill();

    // ── VFD cabinet: screen with stroke rate + pressure ──────────────
    RR(104, 138, 48, 18, 2, '#9aa0a4');
    R(106, 140, 44, 14, '#6a7074');
    R(108, 141.5, 26, 11, on ? '#081a20' : '#1a1e20');
    if (on) {
      ctx.font = `bold ${Math.max(3, 4.2*u)}px Courier New, monospace`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = depleted ? '#ff6050' : '#60e8ff';
      const spm = running ? (1.6 * (OilSystem.PUMPJACK2_RATE_MULT || 1.3) * 60 / (2*Math.PI)).toFixed(1) : '0.0';
      ctx.fillText(depleted ? 'DRY' : `${spm}SPM`, X(109), Y(144.5));
      R(109, 148.5, 24, 2.2, 'rgba(96,232,255,0.15)');
      R(109, 148.5, 24 * pressure, 2.2, pressure > 0.5 ? '#50e070' : pressure > 0.2 ? '#e0b030' : '#ff5040');
      if (dark > 0.3) glow(121, 147, 16, 'rgba(96,232,255,0.18)');
    }
    const ledC = !on ? '#6a5020' : depleted ? (Math.sin(t*5) > 0 ? '#ff3020' : '#6a1810') : '#50e050';
    if (on && dark > 0.3 && detail) glow(140, 144, 5, depleted ? 'rgba(255,60,40,0.4)' : 'rgba(80,230,80,0.4)');
    dot(140, 144, 1.8, ledC);
    dot(146, 144, 1.8, on ? '#40c8e0' : '#2a4a52');
    if (detail) { R(137, 149, 12, 1.2, '#3a3e44'); R(137, 151.5, 12, 1.2, '#3a3e44'); }

    // ── OUT stub, reaching into the tile below ───────────────────────
    // Centred on column col+2 (x=100) — the tile the pipe renderer treats as
    // the port (col + floor(width/2)); x=80 sat on the line between two tiles.
    {
      const connected = e._pipeConnected;
      RR(96, 156, 8, 10, 1, connected ? '#6a5020' : '#4a4640');
      RR(94, 155, 12, 2.5, 0.8, connected ? '#8a6a30' : '#5e5a54');
      ctx.font = `bold ${Math.max(4, Math.round(5*u))}px Arial, sans-serif`;
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillStyle = connected ? 'rgba(220,170,60,0.95)' : 'rgba(120,100,70,0.8)';
      ctx.fillText('OUT', X(92), Y(158.5));
    }

    // ── Reservoir pressure tag + tier badge ──────────────────────────
    {
      const label = depleted ? 'DEPLETED' : `${Math.round(pressure*100)}%`;
      ctx.font = `bold ${Math.max(5, Math.round(6.5*u))}px Arial, sans-serif`;
      const tw = ctx.measureText(label).width / u + 6;
      RR(3, 3, tw, 10, 2, depleted ? 'rgba(120,20,16,0.85)' : 'rgba(20,24,20,0.7)');
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = depleted ? '#ffb0a0' : pressure > 0.5 ? '#a8e080' : pressure > 0.2 ? '#e8c050' : '#ff8060';
      ctx.fillText(label, X(6), Y(8.3));
      RR(tw + 5, 3, 17, 10, 2, 'rgba(10,30,38,0.8)');
      ctx.fillStyle = CYAN; ctx.fillText('MK2', X(tw + 7), Y(8.3));
    }

    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.restore();
  }

/* ── Pump Jacks, rendered ────────────────────────────────────────────────
   Built and rendered in Blender (scripts/render_pump_jack.py, Poly Haven
   scans), seen from the south with the camera tilted 30°, like the
   geothermal well. Per tier (1 = MK1, 2 = MK2), seven sprites in one frame
   centred on the middle of the old sprite's 120/160-unit box:
     img/pumpjack<N>_base    base rails, samson post, gear reducer, motor,
                             belt guard, wellhead, guard rail, panel / VFD
                             cabinet (MK2: flare stack, mast), with shadows
     img/pumpjack<N>_gear    the reducer, motor and belt guard again, no
                             shadow: drawn over the back crank
     img/pumpjack<N>_fence   the guard rail again, drawn over the front crank
     img/pumpjack<N>_beam    walking beam + horsehead + equalizer bearing at rest
     img/pumpjack<N>_beamsh  the beam's shadow alone
     img/pumpjack<N>_crank   the front (south) crank and counterweights, pin due east
     img/pumpjack<N>_crankb  the back (north) crank, the same
   Draw order: base | beam shadow, back crank, back pitman, gear, front
   crank, front pitman, fence, equalizer, beam, bridle and rod.
   The beam and the cranks only turn about a north-south axis, which the
   tilted camera shows as one affine map of the sprite (rotation in the x-z
   plane, z squashed by tan 30°): _pjTurn. It only holds near the sprite's
   own plane, so what spans the jack's width is drawn in code: the pitman
   arms, the equalizer bar (L.eqy either side of the axis), bridle, carrier
   bar and polished rod, from PUMPJACK_LAYOUT (metres, printed
   by the script as LAYOUT; re-paste after a re-render), as are the stain,
   flowline, OUT stub, status light, gauge / VFD screen, flare and tag.
   Static/animated split below (RenderSplit.register): everything that
   moves, blinks or changes with pressure is drawn live over the bitmap.
   Until the images load, or while image fills are off, the painted
   renderers above are drawn. */
const PUMPJACK_LAYOUT = {
  sun: [0.3818, -0.4727],
  1: { flow: [-1.45, -0.3], led: [2.0, -1.99, 1.12], gauge: [2.35, -1.99, 0.95], f: 1.0, axis: -0.3,
       pivot: [-0.05, 3.2], rh: 1.85, well: [-1.9, 1.22], crank: [1.5, -0.96, 1.3], cb: 0.36, rc: 0.5,
       tail: [1.55, -0.05], eqy: 0.76, frame: 7.0, res: 560 },
  2: { flow: [-1.9333, -0.4], screen: [2.0, -3.56, 1.16, 1.3333, 0.6667], led: [3.2, -3.56, 1.4267],
       flare: [-3.5333, 1.3333, 4.9867], lamp: [3.3333, 1.0667, 4.9867], f: 1.3333, axis: -0.4,
       pivot: [-0.0667, 4.2667], rh: 2.4667, well: [-2.5333, 1.6267], crank: [2.0, -1.28, 1.7333], cb: 0.48, rc: 0.6667,
       tail: [2.0667, -0.0667], eqy: 1.0133, frame: 9.3333, res: 746 },
};
const _PJ_TAN = Math.tan(Math.PI / 6);
const PumpJackArt = (() => {
  const ims = new Map();
  let failed = false;
  function get(name) {
    if (failed) return null;
    let im = ims.get(name);
    if (!im) {
      im = new Image();
      im.onerror = () => { failed = true; };
      im.src = `img/pumpjack${name}.png`;
      ims.set(name, im);
    }
    return im.complete && im.naturalWidth ? im : null;
  }
  return {
    get,
    ready(tier) {
      if (_imageFillsOff) return false;
      let ok = true;
      for (const p of ['base', 'gear', 'fence', 'beam', 'beamsh', 'crank', 'crankb']) if (!get(tier + '_' + p)) ok = false;   // ask for all of them
      return ok;
    },
    // The MK2's floodlight and both tiers' status lights, over the night
    // overlay (render_main_loop.js, beside SiteYard.renderNight).
    renderNight(g, dark, cStart, cEnd, rStart, rEnd) {
      if (dark < 0.25 || failed) return;
      const a = Math.min(1, (dark - 0.25) / 0.35);
      g.save();
      g.globalCompositeOperation = 'lighter';
      for (const tier of [1, 2]) {
        if (!this.ready(tier)) continue;
        for (const e of EntityRegistry.getByType(tier === 1 ? T.PUMPJACK : T.PUMPJACK2)) {
          if (!e.powered || e.col + (e.width || 3) + 2 < cStart || e.col - 1 > cEnd || e.row + (e.height || 3) + 2 < rStart || e.row - 3 > rEnd) continue;
          const P = _pjFrame(e, e.col * TILE, e.row * TILE, tier), L = P.L, S = P.S;
          const depleted = (e._pressure !== undefined ? e._pressure : 1) <= 0;
          const [lx, ly] = P.proj(L.led[0], L.led[1], L.led[2]);
          const lc = depleted ? 'rgba(255,60,40,' : 'rgba(80,230,80,';
          let gr = g.createRadialGradient(lx, ly, 0, lx, ly, 5 * S);
          gr.addColorStop(0, lc + (0.6 * a) + ')'); gr.addColorStop(1, lc + '0)');
          g.fillStyle = gr; g.fillRect(lx - 5 * S, ly - 5 * S, 10 * S, 10 * S);
          if (L.lamp) {
            const [mx, my] = P.proj(L.lamp[0], L.lamp[1], L.lamp[2]);
            const [fx, fy] = P.proj(L.pivot[0] * 0.5, L.axis - 0.6, 0);         // where its beam lands
            gr = g.createRadialGradient(fx, fy, 0, fx, fy, 70 * S);
            gr.addColorStop(0, `rgba(255,240,200,${0.22 * a})`); gr.addColorStop(1, 'rgba(255,240,200,0)');
            g.fillStyle = gr; g.fillRect(fx - 70 * S, fy - 70 * S, 140 * S, 140 * S);
            gr = g.createRadialGradient(mx, my, 0, mx, my, 9 * S);
            gr.addColorStop(0, `rgba(255,246,220,${a})`); gr.addColorStop(0.3, `rgba(255,236,190,${0.5 * a})`); gr.addColorStop(1, 'rgba(255,230,180,0)');
            g.fillStyle = gr; g.fillRect(mx - 9 * S, my - 9 * S, 18 * S, 18 * S);
          }
        }
      }
      g.restore();
    },
  };
})();

// Where a tier-`tier` jack drawn at (px, py) puts things: proj(x, y, z) maps
// metres (east, north, up from the box's centre) to world px.
// The sprites are authored for a 3×3 (MK1) and 4×4 (MK2) box; the jacks are
// now 5×5 and 6×6 (Pierce, 2026-11-29), so the machinery is scaled up by
// footprint / authored size and centred on the footprint. A jack saved at
// the old size keeps it and draws exactly as before. S is the scaled unit
// (everything on the machine); S0 the plain tile unit, for what sits on the
// lot's own tiles (the OUT stub, its flowline, the pressure tag).
const _PJ_AUTHORED = { 1: 3, 2: 4 };
function _pjFrame(e, px, py, tier) {
  const L = PUMPJACK_LAYOUT[tier], S0 = TILE / 40, A = _PJ_AUTHORED[tier];
  const w = e.width || A, h = e.height || A, g = Math.max(1, Math.min(w, h) / A);
  const S = S0 * g, M = 20 * S;
  const cx = px + w * TILE / 2, cy = py + h * TILE / 2;
  return { L, S, S0, g, M, cx, cy, k: M / 80,          // k: world px per sprite px
    proj: (x, y, z) => [cx + x * M, cy - (y + z * _PJ_TAN) * M] };
}

// Draw sprite `im` (the whole frame) turned by angle a about the north-south
// axis through screen point (ox, oy) — see the header above.
function _pjTurn(P, im, a, ox, oy) {
  const c = Math.cos(a), s = Math.sin(a), half = P.L.res / 2 * P.k;
  ctx.save();
  ctx.translate(ox, oy);
  ctx.transform(c, -_PJ_TAN * s, s / _PJ_TAN, c, 0, 0);
  ctx.drawImage(im, P.cx - half - ox, P.cy - half - oy, half * 2, half * 2);
  ctx.restore();
}

function renderPumpJack(e, px, py, t)    { _renderPumpJackArt(e, px, py, t, 1); }
function renderPumpJackMK2(e, px, py, t) { _renderPumpJackArt(e, px, py, t, 2); }

function _renderPumpJackArt(e, px, py, t, tier) {
  if (!PumpJackArt.ready(tier)) {
    // The painted jack has no split: baked whole (frozen) until the art loads.
    if (SplitPhase.cur === 'over') return;
    (tier === 1 ? _renderPumpJackPainted : _renderPumpJackMK2Painted)(e, px, py, t);
    return;
  }
  const P = _pjFrame(e, px, py, tier), L = P.L, S = P.S, M = P.M, proj = P.proj;
  const on = e.powered;
  const pressure = e._pressure !== undefined ? e._pressure : 1.0;
  const depleted = pressure <= 0, running = on && !depleted;
  const detail = Camera.zoom > 0.45;
  const Sp = SplitPhase.wantStatic(), Ap = SplitPhase.wantOver();
  const mk2 = tier === 2;

  // Crank phase, advanced only while running (stops mid-stroke unpowered).
  if (e._pjLastT === undefined) { e._pjLastT = t; e._pjPhase = 0; }
  const dt = Math.max(0, Math.min(0.1, t - e._pjLastT));
  e._pjLastT = t;
  if (running) e._pjPhase += dt * 1.6 * (mk2 ? (OilSystem.PUMPJACK2_RATE_MULT || 1.3) : 1);
  const th = e._pjPhase;
  // The beam follows the crank: the tail rises as the pin does.
  const Lt = L.tail[0];
  const a = Math.asin(Math.max(-1, Math.min(1, L.rc * Math.sin(th) / Lt)));

  ctx.save();
  ctx.lineCap = 'round';

  if (Sp) {
    // ── Oil stain round the wellhead, spreading as the deposit is worked out ──
    const [wx, wy] = proj(L.well[0], L.axis, 0);
    const spread = (12 + (1 - pressure) * 16) * S * L.f;
    const sg = ctx.createRadialGradient(wx, wy, 0, wx, wy, spread);
    sg.addColorStop(0, 'rgba(18,14,10,0.7)'); sg.addColorStop(0.6, 'rgba(40,50,46,0.4)'); sg.addColorStop(1, 'rgba(40,50,46,0)');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(wx, wy + 4 * S, spread, spread * 0.6, 0, 0, Math.PI * 2); ctx.fill();

    // ── The rendered machinery ──
    const half = L.res / 2 * P.k;
    ctx.drawImage(PumpJackArt.get(tier + '_base'), P.cx - half, P.cy - half, half * 2, half * 2);

    // ── Flowline: down from the tee, along the ground to the OUT stub ──
    // On the lot's own tiles (S0): the stub is the tile below the bottom
    // centre, where pumpJackOut puts it, whatever the jack's size.
    { const S = P.S0;
    const SX = (Math.floor((e.width || 3) / 2) + 0.5) * 40;                  // box units (see the painted jack)
    const SY = (e.height || 3) * 40;
    const runY = py + (SY - (mk2 ? 12 : 16)) * S;
    const [fx, fy] = proj(L.flow[0], L.flow[1], 0);
    const conn = e._pipeConnected;
    const pal = conn ? ['#4a3a20', '#9a7a48', '#6a5430', '#4a3a22', '#2a2014'] : ['#3a3836', '#7a7670', '#575450', '#3a3835', '#222120'];
    const pts = [[fx, fy], [fx, runY], [px + SX * S, runY], [px + SX * S, py + (SY - 3) * S]];
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let i = 0; i + 1 < pts.length; i++) {                // its shadow on the gravel
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
      ctx.fillRect(Math.min(x0, x1) - 1.6 * S + 1.2 * S, Math.min(y0, y1) - 1.6 * S + 1.4 * S, Math.abs(x1 - x0) + 3.2 * S, Math.abs(y1 - y0) + 3.2 * S);
    }
    _geoPipe(pts, 1.2 * S, 1.6 * S * L.f, S, detail, false, pal, 'metal');

    // ── OUT stub, reaching into the tile below (as the painted jack) ──
    const RR = (x, y, ww, hh, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(px + x * S, py + y * S, ww * S, hh * S, r * S); ctx.fill(); };
    RR(SX - 4, SY - 4, 8, 10, 1, conn ? '#6a5020' : '#4a4640');
    RR(SX - 6, SY - 5, 12, 2.5, 0.8, conn ? '#8a6a30' : '#5e5a54');
    RR(SX - 6, SY + 4, 12, 2.5, 0.8, conn ? '#8a6a30' : '#5e5a54');
    ctx.font = `bold ${Math.max(4, Math.round(5 * S))}px Arial, sans-serif`;
    ctx.textAlign = mk2 ? 'right' : 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = conn ? 'rgba(220,170,60,0.95)' : 'rgba(120,100,70,0.8)';
    ctx.fillText('OUT', px + (mk2 ? SX - 8 : SX + 8) * S, py + (SY + 0.5) * S);
    }
  }

  if (Ap) {
    const [ox, oy] = proj(L.pivot[0], L.axis, L.pivot[1]);
    // ── The beam's shadow, swinging with it ──
    {
      const [qx, qy] = proj(L.pivot[0] + PUMPJACK_LAYOUT.sun[0] * L.pivot[1], L.axis + PUMPJACK_LAYOUT.sun[1] * L.pivot[1], 0);
      const sa = Math.sin(a), half = L.res / 2 * P.k;
      ctx.save();
      ctx.translate(qx, qy);
      ctx.transform(1 + PUMPJACK_LAYOUT.sun[0] * sa, -PUMPJACK_LAYOUT.sun[1] * sa, 0, 1, 0, 0);
      ctx.drawImage(PumpJackArt.get(tier + '_beamsh'), P.cx - half - qx, P.cy - half - qy, half * 2, half * 2);
      ctx.restore();
    }
    // Where the equalizer is: the beam's tail, turned with it.
    const tx = L.pivot[0] + L.tail[0] * Math.cos(a) - L.tail[1] * Math.sin(a);
    const tz = L.pivot[1] + L.tail[0] * Math.sin(a) + L.tail[1] * Math.cos(a);
    const rod = (p, q, w, c) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); };
    // A pitman arm: the wrist pin of the crank in plane cy (outboard side
    // `side`) up to that end of the equalizer. Both cranks turn together.
    const pitman = (cy, side, col) => {
      const pin = proj(L.crank[0] + L.rc * Math.cos(th), cy + side * 0.1 * L.f, L.crank[2] + L.rc * Math.sin(th));
      const tp = proj(tx, L.axis + side * L.eqy, tz);
      rod(pin, tp, 2.6 * S * L.f, col);
      rod([pin[0] - 0.6 * S, pin[1]], [tp[0] - 0.6 * S, tp[1]], 0.8 * S, 'rgba(255,255,255,0.28)');
      ctx.fillStyle = '#c8ccce'; ctx.beginPath(); ctx.arc(pin[0], pin[1], 1.2 * S * L.f, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(tp[0], tp[1], 1.0 * S * L.f, 0, Math.PI * 2); ctx.fill();
    };
    // ── Back crank and pitman, behind the reducer (drawn again over them) ──
    let [gx, gy] = proj(L.crank[0], L.cb, L.crank[2]);
    _pjTurn(P, PumpJackArt.get(tier + '_crankb'), th, gx, gy);
    pitman(L.cb, 1, mk2 ? '#24282c' : '#40474e');
    const half = L.res / 2 * P.k;
    ctx.drawImage(PumpJackArt.get(tier + '_gear'), P.cx - half, P.cy - half, half * 2, half * 2);
    // ── Front crank and pitman ──
    [gx, gy] = proj(L.crank[0], L.crank[1], L.crank[2]);
    _pjTurn(P, PumpJackArt.get(tier + '_crank'), th, gx, gy);
    pitman(L.crank[1], -1, mk2 ? '#2c3034' : '#505860');
    // ── Guard rail in front of the cranks ──
    ctx.drawImage(PumpJackArt.get(tier + '_fence'), P.cx - half, P.cy - half, half * 2, half * 2);
    // ── Equalizer bar across the beam's tail, over both pitman arms ──
    const e0 = proj(tx, L.axis - L.eqy - 0.07 * L.f, tz), e1 = proj(tx, L.axis + L.eqy + 0.07 * L.f, tz);
    rod(e0, e1, 3.4 * S * L.f, mk2 ? '#3c4044' : '#62686e');
    rod([e0[0] - 0.9 * S * L.f, e0[1]], [e1[0] - 0.9 * S * L.f, e1[1]], 0.8 * S, 'rgba(255,255,255,0.3)');
    // ── Walking beam and horsehead ──
    _pjTurn(P, PumpJackArt.get(tier + '_beam'), a, ox, oy);
    // ── Bridle cables, carrier bar, polished rod ──
    const hz = L.pivot[1] - L.rh * Math.sin(a), hx = L.pivot[0] - L.rh * Math.cos(a);
    const carZ = hz - 0.95 * L.f;
    for (const dy of [-0.07, 0.07]) rod(proj(hx, L.axis + dy * L.f, hz), proj(L.well[0], L.axis + dy * L.f, carZ), 0.7 * S, '#1a1a1c');
    const c0 = proj(L.well[0] - 0.14 * L.f, L.axis - 0.1, carZ), c1 = proj(L.well[0] + 0.14 * L.f, L.axis - 0.1, carZ);
    rod(c0, c1, 1.8 * S, '#3a3e44');
    const rTop = proj(L.well[0], L.axis, carZ), rBot = proj(L.well[0], L.axis, L.well[1]);
    rod(rTop, rBot, 1.3 * S * L.f, running ? '#e8ecee' : '#b8bcc0');
    if (running && detail) rod([rTop[0] + 0.4 * S, rTop[1]], [rBot[0] + 0.4 * S, rBot[1]], 0.4 * S, 'rgba(255,255,255,0.55)');

    // ── Status light; MK1 pressure gauge / MK2 VFD screen ──
    const [lx, ly] = proj(L.led[0], L.led[1], L.led[2]);
    ctx.fillStyle = !on ? '#4a3a1a' : depleted ? (Math.sin(t * 5) > 0 ? '#ff3020' : '#6a1810') : '#50e050';
    ctx.beginPath(); ctx.arc(lx, ly, 1.3 * S, 0, Math.PI * 2); ctx.fill();
    if (!mk2) {
      const [gX, gY] = proj(L.gauge[0], L.gauge[1], L.gauge[2]);
      const gr = 3.4 * S;
      ctx.fillStyle = '#f0eee6'; ctx.beginPath(); ctx.ellipse(gX, gY, gr, gr * 0.75, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = 0.5 * S; ctx.stroke();
      const na = -Math.PI * 0.85 + pressure * Math.PI * 1.7;
      ctx.strokeStyle = pressure > 0.5 ? '#2a8a2a' : pressure > 0.2 ? '#c08a10' : '#c82a20'; ctx.lineWidth = 0.7 * S;
      ctx.beginPath(); ctx.moveTo(gX, gY); ctx.lineTo(gX + Math.cos(na) * gr * 0.85, gY + Math.sin(na) * gr * 0.65); ctx.stroke();
    } else if (on) {
      const [sx, sy, sz, sw, sh] = L.screen;
      const [scx, scy] = proj(sx, sy, sz), w = sw * M * 0.9, h = sh * _PJ_TAN * M * 0.85;
      ctx.font = `bold ${Math.max(3, h * 0.42)}px Courier New, monospace`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = depleted ? '#ff6050' : '#60e8ff';
      const spm = running ? (1.6 * (OilSystem.PUMPJACK2_RATE_MULT || 1.3) * 60 / (2 * Math.PI)).toFixed(1) : '0.0';
      ctx.fillText(depleted ? 'DRY' : `${spm}SPM`, scx - w / 2 + 1.5 * S, scy - h * 0.18);
      ctx.fillStyle = 'rgba(96,232,255,0.15)'; ctx.fillRect(scx - w / 2 + 1.5 * S, scy + h * 0.2, w - 3 * S, h * 0.18);
      ctx.fillStyle = pressure > 0.5 ? '#50e070' : pressure > 0.2 ? '#e0b030' : '#ff5040';
      ctx.fillRect(scx - w / 2 + 1.5 * S, scy + h * 0.2, (w - 3 * S) * pressure, h * 0.18);
    }

    // ── MK2: the flare burns associated gas while it pumps ──
    if (mk2) {
      const [fx, fy] = proj(L.flare[0], L.flare[1], L.flare[2]);
      if (running) {
        const fl = 1 + 0.25 * Math.sin(t * 11) + 0.15 * Math.sin(t * 23 + 1);
        const dk = DayNight.darkness();
        const g = ctx.createRadialGradient(fx, fy - 6 * S, 0, fx, fy - 6 * S, 16 * S);
        g.addColorStop(0, `rgba(255,150,40,${(0.35 + 0.25 * dk).toFixed(3)})`); g.addColorStop(1, 'rgba(255,150,40,0)');
        ctx.fillStyle = g; ctx.fillRect(fx - 16 * S, fy - 22 * S, 32 * S, 32 * S);
        ctx.fillStyle = '#ff8a20';
        ctx.beginPath(); ctx.moveTo(fx - 3.5 * S, fy); ctx.quadraticCurveTo(fx - 5.5 * S, fy - 8 * S * fl, fx + Math.sin(t * 7) * 1.5 * S, fy - 15 * S * fl);
        ctx.quadraticCurveTo(fx + 5.5 * S, fy - 8 * S * fl, fx + 3.5 * S, fy); ctx.fill();
        ctx.fillStyle = '#ffe070';
        ctx.beginPath(); ctx.moveTo(fx - 1.5 * S, fy); ctx.quadraticCurveTo(fx - 2 * S, fy - 5 * S, fx, fy - 7.5 * S * fl); ctx.quadraticCurveTo(fx + 2 * S, fy - 5 * S, fx + 1.5 * S, fy); ctx.fill();
      } else {
        ctx.fillStyle = on ? '#4a7ad8' : '#3a3e44'; ctx.beginPath(); ctx.arc(fx, fy - 1 * S, 1 * S, 0, Math.PI * 2); ctx.fill();   // pilot
      }
    }

    // ── Reservoir pressure tag (+ tier badge), in the lot's corner ──
    { const S = P.S0;
    const label = depleted ? 'DEPLETED' : `${Math.round(pressure * 100)}%`;
    ctx.font = `bold ${Math.max(5, Math.round(6.5 * S))}px Arial, sans-serif`;
    const tw = ctx.measureText(label).width / S + 6;
    ctx.fillStyle = depleted ? 'rgba(120,20,16,0.85)' : 'rgba(20,24,20,0.7)';
    ctx.beginPath(); ctx.roundRect(px + 3 * S, py + 3 * S, tw * S, 10 * S, 2 * S); ctx.fill();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = depleted ? '#ffb0a0' : pressure > 0.5 ? '#a8e080' : pressure > 0.2 ? '#e8c050' : '#ff8060';
    ctx.fillText(label, px + 6 * S, py + 8.3 * S);
    if (mk2) {
      ctx.fillStyle = 'rgba(10,30,38,0.8)'; ctx.beginPath(); ctx.roundRect(px + (tw + 5) * S, py + 3 * S, 17 * S, 10 * S, 2 * S); ctx.fill();
      ctx.fillStyle = on ? '#40c8e0' : '#2e7482'; ctx.fillText('MK2', px + (tw + 7) * S, py + 8.3 * S);
    }
    }
  }

  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.restore();
}

/* Static/animated split for both pump jacks: the bitmap holds the rendered
   machinery, stain, flowline and OUT stub; the beam and its shadow, crank,
   pitman, bridle and rod, status light, gauge / VFD screen, flare and tag
   are drawn live on top, so the beam nods at the frame rate in every tier
   (alwaysLive, as the coal mine). */
for (const _pjType of [T.PUMPJACK, T.PUMPJACK2]) {
  RenderSplit.register(_pjType, {
    alwaysLive: true,
    key(e) {
      const p = e._pressure !== undefined ? e._pressure : 1;
      return (e.powered ? 'p' : '-') + (e._pipeConnected ? 'c' : '-') + Math.round(p * 20)
        + (PumpJackArt.ready(_pjType === T.PUMPJACK ? 1 : 2) ? 'r' : '-') + (Camera.zoom > 0.45 ? 'z' : '-');
    },
  });
}

// Per-fluid palette for the generalized Liquid Storage Tank — makes the
// currently-held fluid visually apparent at a glance instead of every tank
// always reading as oil. Falls back to 'oil' for legacy saves/empty tanks
// so an unset e._liquidType still renders exactly as it always has.
const LIQUID_PALETTES = {
  oil:   { top: '200,140,30', mid: '160,100,20', bot: '80,50,10',   shimmer: '255,200,80', accent: '#6a5020', gauge: '#c09030', vapor: '#c0a060', label: '180,140,50', stub: '#785020', name: 'OIL' },
  water: { top: '40,190,220', mid: '20,150,190', bot: '8,70,100',   shimmer: '150,240,255', accent: '#20a8c0', gauge: '#20d4c8', vapor: '#80ecff', label: '60,200,220', stub: '#206880', name: 'WATER' },
  acid:  { top: '224,200,50', mid: '184,160,30', bot: '90,74,10',   shimmer: '255,240,140', accent: '#a08018', gauge: '#e0c040', vapor: '#e8d060', label: '224,192,64', stub: '#a08018', name: 'ACID' },
  // Fuel oil matches the pipe droplets (#e8d040 core, #a0c020 glow — render_mining_conveyor.js)
  fuel:  { top: '232,208,64', mid: '196,180,40', bot: '96,100,16',  shimmer: '240,240,140', accent: '#a0a020', gauge: '#e8d040', vapor: '#d8e070', label: '232,208,64',  stub: '#a0a020', name: 'FUEL' },
};

function renderOilStorage(e, px, py, t) {
    if (_ostOK(e)) return _ostArt(e, px, py, t);   // rendered (end of this file)
    // Liquid Storage Tank: a 3/4-view steel tank inside a containment berm,
    // with a liquid-colour band, a floating roof that sinks as the tank
    // drains, a level gauge board, spiral stairs, a roof vent, a hazard sign
    // for the stored liquid and straight stub pipes on one face
    // (OilSystem.tankStubs / resolveTankPorts). R flips both stubs
    // left ↔ right; IN/OUT labels follow whatever is plugged into each stub.
    // Palette from LIQUID_PALETTES[e._liquidType].
    const ports = OilSystem.resolveTankPorts(e);
    const right = ports.right;
    // A 6×6 tank is drawn exactly as the 7×7 one was: laid out on that plot,
    // which adds back the empty top row and the empty column on the far side
    // from the stubs. Nothing but the vapour reaches into either.
    const plot6 = (e.width || 5) === 6;
    const plotCol = plot6 && right ? e.col - 1 : e.col, plotRow = plot6 ? e.row - 1 : e.row;
    px -= (e.col - plotCol) * TILE;
    py -= (e.row - plotRow) * TILE;
    const plotW = plot6 ? 7 : (e.width || 5);
    const w = plotW * TILE;
    const h = (plot6 ? 7 : (e.height || 5)) * TILE;
    const crude   = e._crude || 0;
    const cap     = OilSystem.getTankCapacity();
    const fill    = Math.max(0, Math.min(1, crude / cap));
    const powered = !e._lightningDamaged;   // passive tank — lit whenever it's intact, grid or no grid
    const S = TILE / 40;
    // The shell's own detail (stairs, gauge, sign, rails) is sized to the tank;
    // the nozzles and labels stay at pipe scale so they still meet the pipes.
    const D = S * Math.max(1, plotW / 5);
    const pal = LIQUID_PALETTES[e._liquidType] || LIQUID_PALETTES.oil;
    const liq = e._liquidType;
    ctx.save();

    // Stub Y in local footprint space (row centres of the two port tiles).
    const stubY = (stub) => py + (stub.r - plotRow + 0.5) * TILE;
    const inY = stubY(ports.in), outY = stubY(ports.out);
    // The footprint edge the ports sit on, where the adjacent pipe tile joins.
    const faceX = right ? px + w : px;
    // The shell sits toward whichever face carries the ports, mirrored when R
    // flips them, so both sides get the same short nozzle run. A fixed centre
    // left the left-hand stubs nearly three times longer than the right.
    const cx = px + w*(right ? 0.58 : 0.42), rx = w*0.30, ry = h*0.09;
    const topY = py + h*0.27, botY = py + h*0.80;
    const H = botY - topY;
    const C = (on, off) => powered ? on : off;
    const fine = Camera.zoom > 0.5;         // small detail is skipped when it would be a pixel or less
    // The same tank always weathers the same way.
    const rnd = (i) => { const v = Math.sin(((plotCol || 0)*73 + (plotRow || 0)*151 + i*7.13)*12.9898)*43758.5453; return v - Math.floor(v); };

    // ── Containment bund: a low concrete ring on a gravel pad ──
    const bRx = rx*1.3, bRy = h*0.125, bWall = 4*D;
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(cx + 4*D, botY + bWall + 3*D, bRx, bRy, 0, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = C('#6f6b62', '#45423c');                                        // outer face of the wall
    ctx.beginPath(); ctx.ellipse(cx, botY + bWall, bRx, bRy, 0, 0, Math.PI*2); _fillMetalG(ctx);
    ctx.fillStyle = C('#a8a397', '#5f5b53');                                        // its top
    ctx.beginPath(); ctx.ellipse(cx, botY, bRx, bRy, 0, 0, Math.PI*2); _fillMetalG(ctx);
    ctx.fillStyle = C('#4b463d', '#34312b');                                        // inner face of the far side
    ctx.beginPath(); ctx.ellipse(cx, botY, bRx - 3.5*D, bRy - 2.5*D, 0, 0, Math.PI*2); _fillMetalG(ctx);
    ctx.fillStyle = C('#6c6557', '#423e36');                                        // gravel floor
    ctx.beginPath(); ctx.ellipse(cx, botY + bWall*0.5, bRx - 3.5*D, bRy - 2.5*D - bWall*0.5, 0, 0, Math.PI*2); _fillMetalG(ctx);
    if (fine) {
      for (let i = 0; i < 22; i++) {
        const a = rnd(i + 40)*Math.PI*2, d = 0.72 + rnd(i + 70)*0.24;
        ctx.fillStyle = i % 2 ? 'rgba(160,152,134,0.5)' : 'rgba(40,36,30,0.45)';
        ctx.fillRect(cx + Math.cos(a)*(bRx - 3.5*D)*d, botY + bWall*0.5 + Math.sin(a)*(bRy - 2.5*D - bWall*0.5)*d, 1.2*D, 1.2*D);
      }
    }


    // ── Stub nozzles (aligned with each port; no manifold loop) ──
    // Each is a steel nozzle: a reinforcing pad welded to the shell, a
    // shaded pipe run with flowing liquid out to the footprint face, and a
    // bolted bronze flange capping the end where the adjacent pipe joins.
    const col = `rgba(${pal.top},0.95)`;
    const tankSideX = cx + (right ? rx - 2*S : -rx + 2*S);
    const dir = right ? 1 : -1;               // +1 = nozzle runs rightward out of the shell
    const nozzle = (y, flowing, outward) => {
      const x0 = tankSideX, x1 = faceX;
      const lo = Math.min(x0, x1), len = Math.abs(x1 - x0);
      // pipe body: dark casing, steel core, top highlight
      ctx.fillStyle = '#141410';
      ctx.fillRect(lo, y - 3.5*S, len, 7*S);
      const pg = ctx.createLinearGradient(0, y - 3*S, 0, y + 3*S);
      pg.addColorStop(0,   powered ? '#8a8e88' : '#44463f');
      pg.addColorStop(0.4, powered ? '#5c5f56' : '#34362f');
      pg.addColorStop(1,   powered ? '#2e302a' : '#1e2019');
      ctx.fillStyle = pg;
      ctx.fillRect(lo, y - 2.6*S, len, 5.2*S);
      if (flowing) {
        ctx.save();
        ctx.beginPath(); ctx.rect(lo, y - 2*S, len, 4*S); ctx.clip();
        ctx.strokeStyle = col; ctx.lineWidth = 2*S; ctx.lineCap = 'round';
        // dashes travel away from the shell on OUT, toward it on IN
        ctx.setLineDash([3*S, 5*S]);
        ctx.lineDashOffset = (outward ? -1 : 1) * dir * t * 16*S;
        ctx.beginPath(); ctx.moveTo(lo - 8*S, y); ctx.lineTo(lo + len + 8*S, y); ctx.stroke();
        ctx.restore();
      }
      // weld pad on the shell
      ctx.fillStyle = powered ? '#6a6c66' : '#34362f';
      ctx.fillRect(x0 - (right ? 1.5*S : 0.5*S), y - 5.5*S, 2*S, 11*S);
      // bolted bronze connection flange capping the end at the face, where
      // the adjacent pipe tile joins
      const fx = x1 - dir*2.5*S;
      ctx.fillStyle = '#141410';
      ctx.fillRect(fx - 2.5*S, y - 6*S, 5*S, 12*S);
      ctx.fillStyle = powered ? '#7a5a30' : '#3e3020';
      ctx.fillRect(fx - 1.8*S, y - 5.3*S, 3.6*S, 10.6*S);
      ctx.fillStyle = powered ? '#c8b080' : '#5a5040';
      ctx.beginPath(); ctx.arc(fx, y - 3.6*S, 0.9*S, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(fx, y + 3.6*S, 0.9*S, 0, Math.PI*2); ctx.fill();
    };
    nozzle(inY,  powered && !!e._pipeConnected && fill < 0.999, false);
    nozzle(outY, powered && !!e._pipeConnected && fill > 0.001, true);

    // ── Tank shadow ──
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath(); ctx.ellipse(cx + 8*D, botY + 5*D, rx*1.02, ry*1.1, 0, 0, Math.PI*2); ctx.fill();

    // ── Shell ──
    const shellPath = () => { ctx.beginPath(); ctx.moveTo(cx - rx, topY); ctx.lineTo(cx - rx, botY); ctx.ellipse(cx, botY, rx, ry, 0, Math.PI, 0, true); ctx.lineTo(cx + rx, topY); ctx.closePath(); };
    // Round-looking steel: a dark turning edge, a broad highlight left of
    // centre, a core shadow, and a little light bounced back on the far side.
    const sg = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
    sg.addColorStop(0,    C('#868c93', '#3e4044'));
    sg.addColorStop(0.07, C('#bcc1c6', '#585a5e'));
    sg.addColorStop(0.30, C('#f3f5f5', '#7c7e82'));
    sg.addColorStop(0.52, C('#d3d7da', '#66686c'));
    sg.addColorStop(0.86, C('#7f858c', '#383a3e'));
    sg.addColorStop(1,    C('#9aa0a6', '#46484c'));
    ctx.fillStyle = sg;
    shellPath(); _fillMetalG(ctx);

    ctx.save();
    shellPath(); ctx.clip();
    // plate courses: a dark weld line with a lit edge under it, and the
    // vertical welds staggered from one course to the next
    const COURSES = 5;
    for (let k = 1; k < COURSES; k++) {
      const y = topY + H*k/COURSES;
      ctx.strokeStyle = 'rgba(50,54,60,0.34)'; ctx.lineWidth = D;
      ctx.beginPath(); ctx.ellipse(cx, y, rx, ry, 0, 0, Math.PI); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 0.6*D;
      ctx.beginPath(); ctx.ellipse(cx, y + D, rx, ry, 0, 0.2, Math.PI - 0.2); ctx.stroke();
    }
    if (fine) {
      ctx.strokeStyle = 'rgba(50,54,60,0.20)'; ctx.lineWidth = 0.7*D;
      for (let k = 0; k < COURSES; k++) {
        for (let j = 0; j < 4; j++) {
          const a = Math.PI*(0.12 + (j + (k % 2 ? 0.5 : 0))*0.22);
          if (a > Math.PI*0.94) continue;
          const x = cx + Math.cos(a)*rx, dy = Math.sin(a)*ry;
          ctx.beginPath(); ctx.moveTo(x, topY + H*k/COURSES + dy); ctx.lineTo(x, topY + H*(k + 1)/COURSES + dy); ctx.stroke();
        }
      }
    }
    // liquid colour band, painted round the top course
    const bandY = topY + H*0.15, bandH = 7*D;
    ctx.fillStyle = C(pal.accent, '#4a4030');
    ctx.beginPath();
    ctx.ellipse(cx, bandY - bandH/2, rx, ry, 0, 0, Math.PI);
    ctx.ellipse(cx, bandY + bandH/2, rx, ry, 0, Math.PI, 0, true);
    ctx.closePath(); _fillMetalG(ctx);
    // the band turns with the shell: shade it the way the steel is shaded
    const bg = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
    bg.addColorStop(0, 'rgba(0,0,0,0.38)'); bg.addColorStop(0.3, 'rgba(255,255,255,0.22)');
    bg.addColorStop(0.55, 'rgba(0,0,0,0)'); bg.addColorStop(1, 'rgba(0,0,0,0.36)');
    ctx.fillStyle = bg; ctx.fill();
    // weathering: rust runs down from the band, grime where the shell meets the ground
    if (fine) {
      for (let i = 0; i < 5; i++) {
        const a = Math.PI*(0.1 + rnd(i)*0.8);
        const x = cx + Math.cos(a)*rx, y0 = bandY + bandH/2 + Math.sin(a)*ry;
        const len = H*(0.14 + rnd(i + 9)*0.3), sw = (1.2 + rnd(i + 20)*2)*D;
        const rg2 = ctx.createLinearGradient(0, y0, 0, y0 + len);
        rg2.addColorStop(0, `rgba(122,74,34,${C(0.26, 0.14)})`); rg2.addColorStop(1, 'rgba(122,74,34,0)');
        ctx.fillStyle = rg2; ctx.fillRect(x - sw/2, y0, sw, len);
      }
    }
    const gg = ctx.createLinearGradient(0, botY - 12*D, 0, botY + ry);
    gg.addColorStop(0, 'rgba(46,40,30,0)'); gg.addColorStop(1, 'rgba(46,40,30,0.42)');
    ctx.fillStyle = gg; ctx.fillRect(cx - rx, botY - 12*D, rx*2, ry + 12*D);
    ctx.restore();

    // wind girder: the stiffening ring that stands proud just under the rim
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1.2*D;
    ctx.beginPath(); ctx.ellipse(cx, topY + 6.4*D, rx + D, ry, 0, 0.02, Math.PI - 0.02); ctx.stroke();
    ctx.strokeStyle = C('#b4b9be', '#5c5e62'); ctx.lineWidth = 2.2*D;
    ctx.beginPath(); ctx.ellipse(cx, topY + 4.6*D, rx + D, ry, 0, 0, Math.PI); ctx.stroke();

    // ── Spiral stair: stringer, treads and a handrail on posts ──
    const stair = (u) => { const a = Math.PI*(0.95 - u*0.75); return [cx + Math.cos(a)*rx, botY - H*u + Math.sin(a)*ry]; };
    const STEPS = 20, railUp = 5*D;
    const run = (lift) => { ctx.beginPath(); for (let i = 0; i <= STEPS; i++) { const [x, y] = stair(i/STEPS); i ? ctx.lineTo(x, y - lift) : ctx.moveTo(x, y - lift); } ctx.stroke(); };
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 3*D; run(-1.5*D);          // shadow on the shell
    ctx.strokeStyle = C('#4a4e54', '#2a2c30'); ctx.lineWidth = 2.4*D; run(0);         // stringer
    ctx.strokeStyle = C('#9aa0a6', '#4a4c50'); ctx.lineWidth = 0.8*D;
    for (let i = 0; i <= STEPS; i++) { const [x, y] = stair(i/STEPS); ctx.beginPath(); ctx.moveTo(x - 1.6*D, y - 0.4*D); ctx.lineTo(x + 1.6*D, y - 0.4*D); ctx.stroke(); }
    ctx.strokeStyle = C('#e0a020', '#6a5a30'); ctx.lineWidth = 0.8*D;
    for (let i = 0; i <= STEPS; i += 4) { const [x, y] = stair(i/STEPS); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - railUp); ctx.stroke(); }
    ctx.lineWidth = 1.3*D; run(railUp);
    ctx.lineCap = 'butt';
    // landing where the stair meets the rim
    { const [lx, ly] = stair(1);
      ctx.fillStyle = C('#4a4e54', '#2a2c30'); ctx.fillRect(lx - 2*D, ly - 1.2*D, 8*D, 2.2*D);
      ctx.strokeStyle = C('#e0a020', '#6a5a30'); ctx.lineWidth = D;
      ctx.beginPath(); ctx.moveTo(lx + 6*D, ly - 1.2*D); ctx.lineTo(lx + 6*D, ly - railUp - 1.2*D); ctx.lineTo(lx, ly - railUp); ctx.stroke(); }

    // ── Level gauge: a sight glass up the shell with a float marker ──
    const gbW = 6*D, gbX = cx - rx*0.74 - gbW/2, gbY = topY + ry + 13*D, gbH = H*0.46;
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.roundRect(gbX + 1.5*D, gbY + 1.5*D, gbW, gbH, 2*D); ctx.fill();
    ctx.fillStyle = C('#2a2e34', '#1c1e22'); ctx.beginPath(); ctx.roundRect(gbX, gbY, gbW, gbH, 2*D); ctx.fill();
    ctx.fillStyle = '#0b0e12'; ctx.fillRect(gbX + 1.5*D, gbY + 2*D, gbW - 3*D, gbH - 4*D);
    const gIn = gbH - 4*D, gLv = gbY + 2*D + gIn*(1 - fill);
    if (fill > 0) {
      ctx.globalAlpha = powered ? 1 : 0.55;
      ctx.fillStyle = pal.gauge;   // always the liquid's colour; the level shows how full
      ctx.fillRect(gbX + 1.5*D, gLv, gbW - 3*D, gIn*fill);
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(gbX + 1.5*D, gLv, 0.8*D, gIn*fill);
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = 'rgba(40,44,50,0.7)'; ctx.lineWidth = 0.6*D;
    for (let k = 0; k <= 4; k++) { const y = gbY + 2*D + gIn*k/4; ctx.beginPath(); ctx.moveTo(gbX + gbW, y); ctx.lineTo(gbX + gbW + (k % 2 ? 2 : 3.5)*D, y); ctx.stroke(); }
    // float marker riding the level
    ctx.fillStyle = C('#f4f4f0', '#8a8a86');
    ctx.beginPath(); ctx.moveTo(gbX - 0.5*D, gLv); ctx.lineTo(gbX - 4*D, gLv - 2.2*D); ctx.lineTo(gbX - 4*D, gLv + 2.2*D); ctx.closePath(); ctx.fill();

    // ── Hazard sign ──
    const hsX = cx - rx*0.24, hsY = topY + H*0.42;
    if (liq) {
      ctx.save(); ctx.translate(hsX, hsY); ctx.rotate(Math.PI/4);
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(-8*D, -8*D, 18*D, 18*D);
      ctx.fillStyle = liq === 'water' ? '#e8f4ff' : '#ffffff'; ctx.strokeStyle = liq === 'acid' ? '#1a1a1a' : liq === 'water' ? '#2a6ac0' : '#c02020'; ctx.lineWidth = 1.5*D;
      ctx.fillRect(-9*D, -9*D, 18*D, 18*D); ctx.strokeRect(-9*D, -9*D, 18*D, 18*D);
      ctx.restore();
      ctx.save(); ctx.translate(hsX, hsY);
      if (liq === 'oil' || liq === 'fuel') {
        ctx.fillStyle = '#d02020';
        ctx.beginPath(); ctx.moveTo(0, -7*D); ctx.quadraticCurveTo(6*D, -1*D, 3.5*D, 5*D); ctx.quadraticCurveTo(0, 7*D, -3.5*D, 5*D); ctx.quadraticCurveTo(-6*D, -1*D, 0, -7*D); ctx.fill();
        ctx.fillStyle = '#ffd040'; ctx.beginPath(); ctx.moveTo(0, -1*D); ctx.quadraticCurveTo(2.5*D, 2*D, 1.5*D, 4.5*D); ctx.lineTo(-1.5*D, 4.5*D); ctx.quadraticCurveTo(-2.5*D, 2*D, 0, -1*D); ctx.fill();
      } else if (liq === 'acid') {
        ctx.fillStyle = '#1a1a1a';
        ctx.fillRect(-6*D, -5*D, 4*D, 5*D); ctx.fillRect(2*D, -5*D, 4*D, 5*D);
        ctx.fillRect(-7*D, 3*D, 14*D, 3*D);
      } else if (liq === 'water') {
        ctx.fillStyle = '#2a7ad0';
        ctx.beginPath(); ctx.moveTo(0, -7*D); ctx.quadraticCurveTo(6*D, 1*D, 0, 6*D); ctx.quadraticCurveTo(-6*D, 1*D, 0, -7*D); ctx.fill();
      }
      ctx.restore();
    }

    // ── Open top: rim, interior, floating roof ──
    ctx.fillStyle = C('#3a3c40', '#1a1c1e');
    ctx.beginPath(); ctx.ellipse(cx, topY, rx, ry, 0, 0, Math.PI*2); _fillMetalG(ctx);
    ctx.save();
    ctx.beginPath(); ctx.ellipse(cx, topY, rx - 3*D, ry - 2*D, 0, 0, Math.PI*2); ctx.clip();
    // inside of the shell: dark at the lip, stained the liquid's colour lower down
    const drop = (1 - fill) * ry * 0.9;
    const ig = ctx.createLinearGradient(0, topY - ry, 0, topY + ry);
    ig.addColorStop(0, '#101214'); ig.addColorStop(0.45, liq ? `rgba(${pal.bot},1)` : '#1c1e20'); ig.addColorStop(1, '#16181a');
    ctx.fillStyle = ig; _fillRectMetalG(ctx, cx - rx, topY - ry, rx*2, ry*2);
    const deckY = topY + drop + ry*0.1;
    if (fill > 0.01) {
      const lg = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
      lg.addColorStop(0, `rgba(${pal.bot},0.95)`); lg.addColorStop(0.5, `rgba(${pal.mid},0.95)`); lg.addColorStop(1, `rgba(${pal.bot},0.95)`);
      ctx.fillStyle = lg; ctx.beginPath(); ctx.ellipse(cx, topY + drop, rx - 3*D, ry - 2*D, 0, 0, Math.PI*2); ctx.fill();
      if (fine) {
        ctx.globalAlpha = 0.25 + 0.15*Math.sin(t*0.8);
        ctx.fillStyle = `rgba(${pal.shimmer},0.7)`;
        ctx.beginPath(); ctx.ellipse(cx - rx*0.3 + Math.sin(t*0.5)*rx*0.2, topY + drop - ry*0.3, rx*0.3, ry*0.2, 0, 0, Math.PI*2); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    // floating roof deck: a pontoon ring round a plated centre
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(cx, deckY + 1.5*D, rx*0.84, ry*0.8, 0, 0, Math.PI*2); ctx.fill();
    const rg = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
    rg.addColorStop(0, C('#8a9095', '#44464a')); rg.addColorStop(0.35, C('#dfe2e4', '#6c6e72')); rg.addColorStop(1, C('#7a8085', '#383a3e'));
    ctx.fillStyle = rg; ctx.beginPath(); ctx.ellipse(cx, deckY, rx*0.82, ry*0.78, 0, 0, Math.PI*2); _fillMetalG(ctx);
    ctx.strokeStyle = 'rgba(40,44,50,0.45)'; ctx.lineWidth = 0.8*D;
    ctx.beginPath(); ctx.ellipse(cx, deckY, rx*0.66, ry*0.62, 0, 0, Math.PI*2); ctx.stroke();
    ctx.strokeStyle = 'rgba(40,44,50,0.3)';
    for (let k = 0; k < 8; k++) { const a = k*Math.PI/4 + 0.2; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a)*rx*0.12, deckY + Math.sin(a)*ry*0.12); ctx.lineTo(cx + Math.cos(a)*rx*0.66, deckY + Math.sin(a)*ry*0.62); ctx.stroke(); }
    ctx.fillStyle = C('#5a5e62', '#2a2c30'); ctx.beginPath(); ctx.ellipse(cx, deckY, rx*0.12, ry*0.12, 0, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = C('#8a8e92', '#3a3c40'); ctx.beginPath(); ctx.ellipse(cx, deckY - 0.8*D, rx*0.08, ry*0.08, 0, 0, Math.PI*2); ctx.fill();
    // rolling ladder from the rim down onto the deck: it lies flatter as the roof rises
    if (fine) {
      const l0x = cx - rx*0.58, l0y = topY - ry*0.52, l1x = cx - rx*0.14, l1y = deckY - ry*0.1;
      ctx.strokeStyle = C('#e0a020', '#6a5a30'); ctx.lineWidth = 0.9*D;
      for (const o of [-1.4*D, 1.4*D]) { ctx.beginPath(); ctx.moveTo(l0x, l0y + o); ctx.lineTo(l1x, l1y + o); ctx.stroke(); }
      ctx.lineWidth = 0.6*D;
      for (let k = 1; k < 7; k++) { const x = l0x + (l1x - l0x)*k/7, y = l0y + (l1y - l0y)*k/7; ctx.beginPath(); ctx.moveTo(x, y - 1.4*D); ctx.lineTo(x, y + 1.4*D); ctx.stroke(); }
    }
    ctx.restore();
    ctx.strokeStyle = C('#eef0f0', '#6a6c70'); ctx.lineWidth = 2*D;
    ctx.beginPath(); ctx.ellipse(cx, topY, rx, ry, 0, 0, Math.PI*2); ctx.stroke();
    // handrail round the back of the rim
    ctx.strokeStyle = C('#e0a020', '#6a5a30'); ctx.lineWidth = D;
    for (let k = 0; k < 10; k++) { const a = Math.PI + k*Math.PI/9; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a)*rx, topY + Math.sin(a)*ry); ctx.lineTo(cx + Math.cos(a)*rx, topY + Math.sin(a)*ry - 3.5*D); ctx.stroke(); }
    ctx.lineWidth = 0.8*D;
    ctx.beginPath(); ctx.ellipse(cx, topY - 3.5*D, rx, ry, 0, Math.PI, Math.PI*2); ctx.stroke();

    // ── Roof vent + vapour ──
    const vpx = cx + rx*0.55, vpy = topY - ry*0.55;
    ctx.fillStyle = powered ? '#8a8e92' : '#3a3c40'; ctx.fillRect(vpx - 2.5*D, vpy - 9*D, 5*D, 9*D);
    ctx.fillStyle = powered ? '#5a5e62' : '#2a2c30'; ctx.fillRect(vpx - 4.5*D, vpy - 11*D, 9*D, 3*D);
    if (powered && fill > 0) {
      for (let vi = 0; vi < 3; vi++) {
        const p = (t*0.4 + vi/3) % 1;
        ctx.fillStyle = pal.vapor; ctx.globalAlpha = 0.35*(1 - p);
        ctx.beginPath(); ctx.arc(vpx + p*6*D, vpy - 13*D - p*14*D, (2 + p*4)*D, 0, Math.PI*2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // ── Full warning ──
    if (fill >= 0.98 && powered) {
      ctx.save();
      ctx.globalAlpha = 0.35 + 0.3*Math.sin(t*4);
      ctx.strokeStyle = '#ff4010'; ctx.lineWidth = 3*D;
      ctx.beginPath(); ctx.ellipse(cx, topY, rx + 3*D, ry + 2*D, 0, 0, Math.PI*2); ctx.stroke();
      ctx.restore();
    }

    // ── Stub labels: both on one face (left default, right when R-rotated).
    // Labels follow resolved IN/OUT from OilSystem.resolveTankPorts. The
    // stubs themselves are the steel nozzles drawn above. Nothing plugged
    // into either stub: the roles are only a default, so no labels.
    if (ports.known) [
      { stub: ports.in,  label: 'IN'  },
      { stub: ports.out, label: 'OUT' },
    ].forEach(({ stub, label }) => {
      const sy = stubY(stub);
      const connected = e._pipeConnected;
      ctx.font = `${Math.max(4, S*5)}px Courier New`;
      ctx.fillStyle = connected ? `rgba(${pal.label},0.9)` : 'rgba(70,55,20,0.6)';
      ctx.textAlign = right ? 'left' : 'right';
      ctx.fillText(label, right ? faceX + S*5 : faceX - S*5, sy + S*2);
    });

    const statusText = !powered ? 'OFFLINE' : fill > 0.001 ? `${pal.name} ${Math.round(fill * 100)}%` : 'EMPTY';
    const plateCol = !powered ? '#8a7a50' : `rgb(${pal.label})`;
    _wfPlate(statusText, cx, py + h*0.955, S, plateCol, powered);
    ctx.restore();
  }

// The refinery's port spools (CRUDE IN, FUEL OUT, and LPG OUT once unlocked)
// with their tags, shared by the painted renderer and the rendered art.
function _refStubs(e, px, py, w, h, S, t) {
    const powered = e.powered, running = powered && (e._refStatus || 'offline') === 'running';
    const lpgPort = refineryLpgUnlocked();
    const inRow  = Math.floor((e.height || 4) / 2), outCol = Math.floor((e.width || 5) / 2);
    const inY = py + inRow*TILE + TILE/2, outX = px + outCol*TILE + TILE/2;
    const STUB_LEN = 22*S, lpgY = py + TILE/2;
    // ── Pipe stubs ──
    // Each port is a short flanged spool running in from the face: a bolted
    // flange on the building edge where the pipe tile meets it, a gate valve
    // with a handwheel, a colour band (dark for crude, amber for fuel oil)
    // and a status lamp. The lamp is red with no pipe on the port tile, amber
    // once one is laid, green while product is actually moving — at which
    // point the handwheel turns and chevrons run along the spool.
    const _portPipe = (c, r) => {
      if (!GridManager.inBounds(c, r)) return false;
      const p = GridManager.getEntity(c, r);
      return !!p && (p.type === T.PIPE || p.type === T.UNDERGNDPIPE || !!p._underPipe);
    };
    const inPiped  = _portPipe(e.col - 1, e.row + inRow);
    const outPiped = _portPipe(e.col + outCol, e.row + (e.height || 4));
    const lpgPiped = lpgPort && _portPipe(e.col + (e.width || 5), e.row);
    const _stub = (ox, oy, ang, band, chevron, piped, flowing, flowIn) => {
      if (_portReady()) {
        const a = ang === 0 ? { face: 'left', x: ox, y: oy, dx: -1, dy: 0 }
                : ang < 0   ? { face: 'bottom', x: ox, y: oy, dx: 0, dy: 1 }
                :             { face: 'right', x: ox, y: oy, dx: 1, dy: 0 };
        _portPipeArt(a, S, t, { fluid: band, on: powered && piped, out: !flowIn, flow: flowing });
        return;
      }
      ctx.save();
      ctx.translate(ox, oy); ctx.rotate(ang);
      // Local frame: the face edge is x = 0, +x runs into the building.
      const L = STUB_LEN;
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(2*S, -3*S, L, 11*S);
      const pg = ctx.createLinearGradient(0, -5.5*S, 0, 5.5*S);
      pg.addColorStop(0, powered ? '#9a948a' : '#5a5650'); pg.addColorStop(0.35, powered ? '#6a645a' : '#3e3a36'); pg.addColorStop(1, '#221e1a');
      ctx.fillStyle = pg; ctx.fillRect(0, -5.5*S, L, 11*S);
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(0, -4.2*S, L, 1.2*S);
      ctx.fillStyle = band; ctx.fillRect(L*0.64, -5.5*S, 3.5*S, 11*S);
      if (flowing) {
        ctx.fillStyle = chevron;
        for (let k = 0; k < 3; k++) {
          let u = ((t * 0.9) + k / 3) % 1;
          if (!flowIn) u = 1 - u;
          const cx = 5*S + u * (L - 10*S), d = flowIn ? 1 : -1;
          ctx.beginPath(); ctx.moveTo(cx - 2*S*d, -3*S); ctx.lineTo(cx + 2*S*d, 0); ctx.lineTo(cx - 2*S*d, 3*S); ctx.closePath(); ctx.fill();
        }
      }
      // Flanges: outer on the face edge, inner where the spool meets the plant.
      for (const fx of [0, L - 4*S]) {
        ctx.fillStyle = '#3a3630'; ctx.strokeStyle = '#141210'; ctx.lineWidth = S;
        ctx.beginPath(); ctx.roundRect(fx, -8.5*S, 4*S, 17*S, S); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#a8a298';
        for (const by of [-6.5, -2.2, 2.2, 6.5]) { ctx.beginPath(); ctx.arc(fx + 2*S, by*S, 0.9*S, 0, Math.PI*2); ctx.fill(); }
      }
      // Gate valve + handwheel.
      const vx = L*0.38;
      ctx.fillStyle = '#2a2622'; ctx.strokeStyle = '#141210'; ctx.lineWidth = 0.8*S;
      ctx.beginPath(); ctx.roundRect(vx - 3*S, -7*S, 6*S, 14*S, 1.2*S); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.translate(vx, 0); ctx.rotate(flowing ? t*2.2 : 0.4);
      ctx.strokeStyle = '#141210'; ctx.lineWidth = 2.6*S;
      ctx.beginPath(); ctx.arc(0, 0, 4.8*S, 0, Math.PI*2); ctx.stroke();
      ctx.strokeStyle = band; ctx.lineWidth = 1.6*S;
      ctx.beginPath(); ctx.arc(0, 0, 4.8*S, 0, Math.PI*2); ctx.stroke();
      ctx.lineWidth = S;
      for (let k = 0; k < 3; k++) { const a = k*Math.PI*2/3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a)*4.8*S, Math.sin(a)*4.8*S); ctx.stroke(); }
      ctx.fillStyle = '#d8d0c0'; ctx.beginPath(); ctx.arc(0, 0, 1.3*S, 0, Math.PI*2); ctx.fill();
      ctx.restore();
      // Status lamp on the outer flange.
      const lamp = !powered ? '#3a2a24' : flowing ? '#40e070' : piped ? '#ffb020' : (Math.sin(t*4) > 0 ? '#e03020' : '#601810');
      const lx = L*0.72, ly = -8.5*S;
      ctx.fillStyle = '#1a1814'; ctx.beginPath(); ctx.arc(lx, ly, 2.8*S, 0, Math.PI*2); ctx.fill();
      if (powered) { ctx.fillStyle = lamp; ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.arc(lx, ly, 4.5*S, 0, Math.PI*2); ctx.fill(); ctx.globalAlpha = 1; }
      ctx.fillStyle = lamp; ctx.beginPath(); ctx.arc(lx, ly, 1.9*S, 0, Math.PI*2); ctx.fill();
      ctx.restore();
    };
    // Label plate just outside the face, beside where the pipe comes in.
    const _stubLabel = (x, y, align, label, band, lit) => {
      ctx.font = `bold ${Math.max(6, 7*S)}px Courier New`;
      const tw = ctx.measureText(label).width, ph = 11*S, pw = tw + 9*S;
      const x0 = align === 'right' ? x - pw : x;
      ctx.fillStyle = 'rgba(12,10,6,0.82)'; ctx.strokeStyle = lit ? band : '#3a3020'; ctx.lineWidth = 0.8*S;
      ctx.beginPath(); ctx.roundRect(x0, y - ph/2, pw, ph, 1.5*S); ctx.fill(); ctx.stroke();
      ctx.fillStyle = band; ctx.fillRect(x0 + 2*S, y - ph/2 + 2*S, 2.5*S, ph - 4*S);
      ctx.fillStyle = lit ? '#f0e0c0' : 'rgba(170,150,110,0.8)';
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(label, x0 + 6.5*S, y + 0.5*S);
      ctx.textBaseline = 'alphabetic';
    };
    const inFlow  = running;
    const outFlow = powered && outPiped && (e._fuelOil || 0) > 0.5;
    _stub(px, inY, 0, '#6a5438', 'rgba(200,170,120,0.85)', inPiped, inFlow, true);
    _stub(outX, py + h, -Math.PI/2, '#ffb040', 'rgba(255,220,140,0.9)', outPiped, outFlow, false);
    _stubLabel(px - 2*S, inY - 14*S, 'right', 'CRUDE IN', '#a07c4c', powered && inPiped);
    _stubLabel(outX + 11*S, py + h + 9*S, 'left', 'FUEL OUT', '#ffb040', powered && outPiped);
    if (lpgPort) {
      const lpgFlow = powered && lpgPiped && (e._lpg || 0) > 0.5;
      _stub(px + w, lpgY, Math.PI, '#ff7a5a', 'rgba(255,170,150,0.9)', lpgPiped, lpgFlow, false);
      _stubLabel(px + w + 2*S, lpgY - 14*S, 'left', 'LPG OUT', '#ff7a5a', powered && lpgPiped);
    }
}

function renderRefinery(e, px, py, t) {
    if (_nkOK(e, 'ref', 7, 6)) return _refArt(e, px, py, t);
    // Oil Refinery: brick fired heater with glowing burners → tall
    // distillation column with platforms and ladder → overhead fin-fan
    // cooler, a catalytic cracker sphere and a floating-roof fuel oil tank
    // that fills with _fuelOil; a bubbling sludge pit tracks _sludgeWaste,
    // and the flare burns tall while LPG is being flared (pilot otherwise —
    // including while every unit is going to LPG OUT). CRUDE IN stub on the
    // left face (row floor(h/2)), FUEL OUT on the bottom face (col floor(w/2)),
    // and once unlocked LPG OUT on the right face's top row — the tiles the
    // pipe renderer joins to. No backdrop.
    const w  = (e.width  || 5) * TILE;
    const h  = (e.height || 4) * TILE;
    const powered  = e.powered;
    const status   = e._refStatus || 'offline';
    const running  = powered && status === 'running';
    // Flaring unless the refinery is known to be recovering every unit of LPG.
    const flaring  = running && !(e._lpgFlareRate === 0 && (e._lpgRate || 0) > 0);
    const lpgPort  = refineryLpgUnlocked();
    const fuelFill = Math.min(1, (e._fuelOil || 0) / (EntityDefs[T.REFINERY].fuelCapacity || 400));
    const sludge   = Math.min(1, (e._sludgeWaste || 0) / 100);
    const S = TILE / 40;
    const accent = '#ffa030';
    ctx.save();

    const inRow  = Math.floor((e.height || 4) / 2), outCol = Math.floor((e.width || 5) / 2);
    const inY = py + inRow*TILE + TILE/2, outX = px + outCol*TILE + TILE/2;
    const STUB_LEN = 22*S;
    // Heater starts clear of the CRUDE IN spool.
    const fhX = px + Math.max(w*0.05, STUB_LEN + 2*S), fhY = py + h*0.46, fhW = w*0.25, fhH = h*0.34;
    const dcX = px + w*0.40, dcTop = py + h*0.07, dcBot = py + h*0.84, dcR = w*0.05;
    const ffX = px + w*0.50, ffY = py + h*0.07, ffW = w*0.26, ffH = h*0.16;
    const spX = px + w*0.62, spY = py + h*0.43, spR = w*0.075;
    const tkX = px + w*0.86, tkY = py + h*0.36, tkR = w*0.11;
    const slX = px + w*0.60, slY = py + h*0.66, slW = w*0.20, slH = h*0.20;

    // ── Pipework ──
    _wfPipe([[px + STUB_LEN, inY], [fhX + 2*S, inY]], S, t, running, 'rgba(60,50,40,0.95)');
    _wfPipe([[fhX + fhW, fhY + fhH*0.3], [dcX - dcR, fhY + fhH*0.3]], S, t, running, 'rgba(255,150,60,0.95)');
    _wfPipe([[dcX, dcTop + 6*S], [ffX + ffW*0.5, dcTop + 6*S], [ffX + ffW*0.5, ffY + ffH]], S, t, running, 'rgba(240,240,230,0.9)');
    _wfPipe([[ffX + ffW, ffY + ffH*0.5], [tkX, ffY + ffH*0.5], [tkX, tkY - tkR]], S, t, running, 'rgba(255,190,70,0.95)');
    _wfPipe([[dcX + dcR, spY], [spX - spR, spY]], S, t, running, 'rgba(255,170,80,0.9)');
    _wfPipe([[spX, spY + spR], [spX, slY]], S, t, running, 'rgba(40,34,26,0.9)');
    _wfPipe([[tkX, tkY + tkR], [tkX, py + h*0.92], [outX, py + h*0.92], [outX, py + h - STUB_LEN]], S, t, powered && fuelFill > 0.005, 'rgba(255,190,70,0.95)');
    // LPG off the condenser to the LPG OUT spool (top row, right face).
    const lpgY = py + TILE/2;
    if (lpgPort) _wfPipe([[ffX + ffW, lpgY], [px + w - STUB_LEN, lpgY]], S, t, powered && (e._lpg || 0) > 0.5, 'rgba(255,130,100,0.95)');

    // ── Flare stack ──
    const flX = px + w*0.12, flTop = py + h*0.05, flBase = fhY;
    ctx.strokeStyle = 'rgba(200,200,190,0.25)'; ctx.lineWidth = 0.8*S;
    [-10, 10].forEach(dx => { ctx.beginPath(); ctx.moveTo(flX, flTop + 8*S); ctx.lineTo(flX + dx*S, flBase); ctx.stroke(); });
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(flX - 2.5*S + 4*S, flTop + 5*S, 5*S, flBase - flTop);
    ctx.fillStyle = '#4a4a44'; ctx.fillRect(flX - 2.5*S, flTop, 5*S, flBase - flTop);
    [0, 2, 4].forEach(k => { ctx.fillStyle = k % 4 ? '#e8e8e0' : '#b03020'; ctx.fillRect(flX - 2.5*S, flTop + k*3.5*S, 5*S, 3.5*S); });
    if (flaring) {
      const fh = 20*S*(1 + 0.2*Math.sin(t*9) + 0.08*Math.sin(t*23));
      const sway = Math.sin(t*2.3)*2*S;
      ctx.fillStyle = 'rgba(255,140,40,0.14)'; ctx.beginPath(); ctx.arc(flX, flTop - fh*0.5, fh, 0, Math.PI*2); ctx.fill();
      const flame = (fw, fhh, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(flX - fw, flTop); ctx.quadraticCurveTo(flX - fw*1.1, flTop - fhh*0.5, flX + sway, flTop - fhh); ctx.quadraticCurveTo(flX + fw*1.1, flTop - fhh*0.5, flX + fw, flTop); ctx.closePath(); ctx.fill(); };
      flame(5*S, fh, 'rgba(255,110,30,0.9)');
      flame(3*S, fh*0.62, 'rgba(255,220,100,0.95)');
      // Scrubbed: steam-assisted tip — a ring of steam jets, and the flame
      // burns smokeless (white wisps instead of soot).
      if (e._scrubber) {
        ctx.fillStyle = 'rgba(235,245,250,0.55)';
        [-1, 1].forEach(d => { ctx.beginPath(); ctx.ellipse(flX + d*4*S, flTop - 1.5*S, 2*S, 1*S, 0, 0, Math.PI*2); ctx.fill(); });
      }
      for (let k = 0; k < 3; k++) {
        const p = (t*0.4 + k/3) % 1;
        ctx.fillStyle = e._scrubber ? `rgba(240,246,250,${0.3*(1 - p)})` : `rgba(50,46,40,${0.35*(1 - p)})`;
        ctx.beginPath(); ctx.arc(flX + sway + p*10*S, flTop - fh - p*16*S, (3 + p*6)*S, 0, Math.PI*2); ctx.fill();
      }
    } else if (powered) {
      ctx.fillStyle = 'rgba(255,170,60,0.7)'; ctx.beginPath(); ctx.ellipse(flX, flTop - 3*S, 2*S, 3.5*S, 0, 0, Math.PI*2); ctx.fill();
    }

    // ── Fired heater ──
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(fhX + 5*S, fhY + 6*S, fhW, fhH);
    ctx.fillStyle = powered ? '#8a4630' : '#4a2a20'; _fillRectMetalG(ctx, fhX, fhY, fhW, fhH);
    ctx.strokeStyle = 'rgba(40,18,10,0.35)'; ctx.lineWidth = 0.7*S;
    let row = 0;
    for (let y = fhY + 4*S; y < fhY + fhH; y += 4*S, row++) {
      ctx.beginPath(); ctx.moveTo(fhX, y); ctx.lineTo(fhX + fhW, y); ctx.stroke();
      for (let x = fhX + (row % 2 ? 4*S : 0); x < fhX + fhW; x += 8*S) { ctx.beginPath(); ctx.moveTo(x, y - 4*S); ctx.lineTo(x, y); ctx.stroke(); }
    }
    ctx.fillStyle = '#3a2a22'; ctx.fillRect(fhX - 1*S, fhY - 3*S, fhW + 2*S, 4*S);
    for (let k = 0; k < 3; k++) {
      const bx = fhX + fhW*(0.12 + k*0.30), by = fhY + fhH*0.52, bw = fhW*0.18, bh = fhH*0.30;
      const g = ctx.createLinearGradient(0, by, 0, by + bh);
      g.addColorStop(0, running ? `rgba(255,${200 + k*10},90,${0.85 + 0.15*Math.sin(t*8 + k)})` : '#2a1a14');
      g.addColorStop(1, running ? '#c03010' : '#140c0a');
      ctx.fillStyle = g; ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = '#1a0e0a'; ctx.lineWidth = S; ctx.strokeRect(bx, by, bw, bh);
    }
    if (running) { ctx.fillStyle = 'rgba(255,120,40,0.15)'; ctx.beginPath(); ctx.ellipse(fhX + fhW/2, fhY + fhH*0.68, fhW*0.6, fhH*0.35, 0, 0, Math.PI*2); ctx.fill(); }
    // heater stack
    const hsX = fhX + fhW*0.75;
    ctx.fillStyle = '#5a5046'; ctx.fillRect(hsX - 2.5*S, fhY - 18*S, 5*S, 16*S);
    if (e._scrubber) {
      // Flue-gas scrubber (fitted from the panel): the heater stack
      // goosenecks into an absorber tower between the flare and the column.
      const scR = 10*S, scX = Math.min(hsX - 10*S - scR, dcX - dcR - 6*S - scR), scTop = py + h*0.13, scBase = fhY - 3*S;
      const dY = fhY - 30*S;
      _scrubberTower(scX, scTop, scBase, scR, S, t, running, -1);
      _scrubberDuct([[hsX, fhY - 17*S], [hsX, dY], [scX + scR - 1*S, dY]], S, t, running);
      if (running && Camera.zoom > 0.45) _scrubberVapour(scX, scTop - 4*S, S, t, 4, 0.8);
    } else {
      _wfSmoke(hsX, fhY - 19*S, S*0.5, t, '110,104,96', running, 0.35);
    }

    // ── Distillation column ──
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.roundRect(dcX - dcR + 5*S, dcTop + 6*S, dcR*2, dcBot - dcTop, dcR*0.7); ctx.fill();
    const cg = ctx.createLinearGradient(dcX - dcR, 0, dcX + dcR, 0);
    cg.addColorStop(0, powered ? '#8a9096' : '#4a4e52'); cg.addColorStop(0.35, powered ? '#eef0f2' : '#7a7e82'); cg.addColorStop(1, powered ? '#565c62' : '#2a2e32');
    ctx.fillStyle = cg; ctx.strokeStyle = '#1a1e22'; ctx.lineWidth = 1.2*S;
    ctx.beginPath(); ctx.roundRect(dcX - dcR, dcTop, dcR*2, dcBot - dcTop, dcR*0.7); _fillMetalG(ctx); ctx.stroke();
    ctx.fillStyle = powered ? '#f4f6f6' : '#6a6e72'; ctx.beginPath(); ctx.ellipse(dcX, dcTop + 2*S, dcR, dcR*0.45, 0, 0, Math.PI*2); ctx.fill();
    for (let k = 0; k < 4; k++) {
      const y = dcTop + (dcBot - dcTop)*(0.18 + k*0.2);
      ctx.fillStyle = '#e0a020'; ctx.fillRect(dcX - dcR - 4*S, y, dcR*2 + 8*S, 2*S);
      ctx.strokeStyle = 'rgba(224,160,32,0.7)'; ctx.lineWidth = 0.7*S;
      ctx.beginPath(); ctx.moveTo(dcX - dcR - 4*S, y); ctx.lineTo(dcX - dcR - 4*S, y - 4*S); ctx.moveTo(dcX + dcR + 4*S, y); ctx.lineTo(dcX + dcR + 4*S, y - 4*S); ctx.stroke();
      if (running) {
        ctx.fillStyle = `rgba(255,${160 + k*20},60,${0.25 + 0.15*Math.sin(t*2 - k)})`;
        ctx.fillRect(dcX - dcR + 2*S, y - 6*S, dcR*2 - 4*S, 4*S);
      }
    }
    ctx.strokeStyle = '#2a2e32'; ctx.lineWidth = 0.8*S;
    const ldx = dcX + dcR*0.45;
    ctx.beginPath(); ctx.moveTo(ldx - 1.5*S, dcTop + 8*S); ctx.lineTo(ldx - 1.5*S, dcBot - 4*S); ctx.moveTo(ldx + 1.5*S, dcTop + 8*S); ctx.lineTo(ldx + 1.5*S, dcBot - 4*S); ctx.stroke();
    for (let y = dcTop + 10*S; y < dcBot - 4*S; y += 3*S) { ctx.beginPath(); ctx.moveTo(ldx - 1.5*S, y); ctx.lineTo(ldx + 1.5*S, y); ctx.stroke(); }

    // ── Fin-fan cooler ──
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.roundRect(ffX + 4*S, ffY + 5*S, ffW, ffH, 2*S); ctx.fill();
    ctx.fillStyle = powered ? '#5a6468' : '#2a3034'; ctx.strokeStyle = '#1a2024'; ctx.lineWidth = S;
    ctx.beginPath(); ctx.roundRect(ffX, ffY, ffW, ffH, 2*S); _fillMetalG(ctx); ctx.stroke();
    for (let k = 0; k < 3; k++) _fcFan(ffX + ffW*(0.18 + k*0.32), ffY + ffH*0.5, Math.min(ffW/7, ffH*0.4), S, t + k*0.3, powered, running ? 9 : 2);

    // ── Cat cracker sphere ──
    ctx.fillStyle = '#4a4a4e';
    [-0.6, 0.6].forEach(f => ctx.fillRect(spX + f*spR - 1.5*S, spY, 3*S, spR + 6*S));
    _fcSphere(spX, spY, spR, S, t, 0, accent, powered, '');
    if (running) { ctx.strokeStyle = `rgba(255,150,60,${0.4 + 0.3*Math.sin(t*3)})`; ctx.lineWidth = 2*S; ctx.beginPath(); ctx.arc(spX, spY, spR + 2.5*S, 0, Math.PI*2); ctx.stroke(); }

    // ── Floating-roof fuel oil tank ──
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.arc(tkX + 5*S, tkY + 6*S, tkR, 0, Math.PI*2); ctx.fill();
    const tg = ctx.createRadialGradient(tkX - tkR*0.4, tkY - tkR*0.4, tkR*0.1, tkX, tkY, tkR);
    tg.addColorStop(0, powered ? '#ffffff' : '#6a6c70'); tg.addColorStop(0.7, powered ? '#c4c8cc' : '#4a4c50'); tg.addColorStop(1, powered ? '#7a7e82' : '#2a2c30');
    ctx.fillStyle = tg; ctx.beginPath(); ctx.arc(tkX, tkY, tkR, 0, Math.PI*2); _fillMetalG(ctx);
    const ir = tkR - 3*S;
    ctx.fillStyle = '#1a1612'; ctx.beginPath(); ctx.arc(tkX, tkY, ir, 0, Math.PI*2); _fillMetalG(ctx);
    if (fuelFill > 0.01) {
      const fg = ctx.createRadialGradient(tkX, tkY, 1, tkX, tkY, ir);
      fg.addColorStop(0, '#e0a040'); fg.addColorStop(1, '#8a5010');
      ctx.fillStyle = fg; ctx.globalAlpha = 0.4 + fuelFill*0.6;
      ctx.beginPath(); ctx.arc(tkX, tkY, ir, 0, Math.PI*2); ctx.fill(); ctx.globalAlpha = 1;
    }
    const roofR = ir*(0.55 + 0.35*fuelFill);
    ctx.fillStyle = powered ? '#b8bcc0' : '#4a4c50'; ctx.beginPath(); ctx.arc(tkX, tkY, roofR, 0, Math.PI*2); _fillMetalG(ctx);
    ctx.strokeStyle = 'rgba(40,44,50,0.4)'; ctx.lineWidth = 0.8*S;
    for (let k = 0; k < 8; k++) { const a = k*Math.PI/4; ctx.beginPath(); ctx.moveTo(tkX, tkY); ctx.lineTo(tkX + Math.cos(a)*roofR, tkY + Math.sin(a)*roofR); ctx.stroke(); }
    ctx.strokeStyle = '#141008'; ctx.lineWidth = 3*S;
    ctx.beginPath(); ctx.arc(tkX, tkY, tkR + 2*S, 0, Math.PI*2); ctx.stroke();
    if (fuelFill > 0) {
      ctx.strokeStyle = fuelFill > 0.9 && powered && Math.sin(t*6) > 0 ? '#ff4020' : accent;
      ctx.globalAlpha = powered ? 0.95 : 0.5; ctx.lineWidth = 2.2*S;
      ctx.beginPath(); ctx.arc(tkX, tkY, tkR + 2*S, -Math.PI/2, -Math.PI/2 + Math.PI*2*fuelFill); ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // ── Sludge pit ──
    ctx.fillStyle = '#6a5e4c'; ctx.beginPath(); ctx.roundRect(slX, slY, slW, slH, 4*S); _fillMetalG(ctx);
    ctx.strokeStyle = '#3a3226'; ctx.lineWidth = S; ctx.stroke();
    const six = slX + 3*S, siy = slY + 3*S, siw = slW - 6*S, sih = slH - 6*S;
    ctx.fillStyle = '#14100c'; ctx.beginPath(); ctx.roundRect(six, siy, siw, sih, 3*S); _fillMetalG(ctx);
    if (sludge > 0.01) {
      ctx.save(); ctx.beginPath(); ctx.roundRect(six, siy, siw, sih, 3*S); ctx.clip();
      const lvl = siy + sih*(1 - sludge);
      ctx.fillStyle = sludge >= 1 ? (Math.sin(t*5) > 0 ? '#5a1a10' : '#2a120c') : '#2e2616';
      ctx.fillRect(six, lvl, siw, siy + sih - lvl);
      if (running) {
        for (let k = 0; k < 4; k++) {
          const p = (t*0.6 + k*0.3) % 1;
          ctx.strokeStyle = `rgba(140,120,80,${0.6*(1 - p)})`; ctx.lineWidth = 0.8*S;
          ctx.beginPath(); ctx.arc(six + siw*(0.2 + k*0.2), lvl + (siy + sih - lvl)*0.5, (0.8 + p*2.5)*S, 0, Math.PI*2); ctx.stroke();
        }
      }
      ctx.restore();
    }
    ctx.fillStyle = sludge >= 1 ? '#ff5030' : (powered ? '#d0b080' : '#6a5a40');
    ctx.font = `bold ${Math.max(4, 4.5*S)}px Arial, sans-serif`; ctx.textAlign = 'center';
    ctx.fillText(`SLUDGE ${Math.round(sludge*100)}%`, slX + slW/2, slY - 2*S);

    _refStubs(e, px, py, w, h, S, t);

    const statusText = e._decommissioned ? 'DECOMMISSIONED' : {
      running:    `REFINERY ${Math.round(fuelFill*100)}%`,
      no_crude:   'NO CRUDE',
      full:       'FUEL FULL',
      waste_full: 'SLUDGE FULL',
      offline:    'OFFLINE',
    }[status] || 'OFFLINE';
    const statusColor = { running: accent, no_crude: '#ff7040', full: '#ff9020', waste_full: '#ff3030', offline: '#8a7a50' }[status] || '#8a7a50';
    _wfPlate(statusText, px + w*0.66, py + h*0.035, S, statusColor, powered);
    ctx.restore();
  }

/* ── Nuclear Reactor, Cooling Tower, Steam Turbine, rendered ────────────
   Built in Blender (scripts/render_nuclear.py, sharing the coal/hydro scene
   and materials), authored 1:1 at the current footprints (17x17, 9x10,
   14x10; an older, smaller building keeps the painted art). Static/live
   split as the painted renderers: the base sprite, ports, plates and
   readouts are the static pass (SplitPhase), the motion the live one.
   Live: the reactor's pool glow and bridge crane, the Cherenkov ring round
   the containment, core heat, steam off the generator hall, aviation and
   yard lights; the tower's rim lights and pump lamps (its plume is
   CoolingTowerPlume's, from the rendered throat); the turbine's gland
   steam, spinning couplings, generator glow and control readout. */
const NUKE_LAYOUT = {
  nr: {"frame":48.0,"off":6.0,"dome":[-1.5,2.5,8.0,11.0],"domeTop":[-5.1,6.1,17.628],"hatch":[0.7,-7.4,3.6],"stackTop":[-11.0,15.0,28.4],"vents":[[11.9,4.4,16.5],[11.9,8.6,16.5],[11.9,12.8,16.5]],"panel":[8.8,15.0,-3.2,-6.8,7.5],"casks":[[7.8,-15.4,2.9],[9.4,-15.4,2.9],[11.0,-15.4,2.9]],"pool":[-10.3,3.7,-15.3,-8.1,1.55],"lamps":[[-9.05,-3.5,5.9],[5.95,-5.5,5.9],[5.95,13.5,5.9]],"crane":[-9.8,2.6]},
  ct: {"frame":34.0,"off":2.6,"top":[0.0,0.4,17.0,5.019],"rim":[[-5.319,0.4,17.6],[5.319,0.4,17.6]],"pumps":[[-7.6,3.15,1.4],[7.6,-2.05,1.4]]},
  st: {"frame":32.0,"off":1.6,"casings":[[-11.2,-8.3,1.55],[-7.4,-3.4,1.95],[-2.5,1.5,1.95]],"axis":[1.0,3.6],"valve":[-12.3,1.0,6.5],"gen":[2.6,7.2,1.0,3.6,1.6],"trafo":[[11.7,1.4,3.5],[11.7,6.0,3.5]],"panel":[2.1,6.7,-5.3,-8.1,3.5]},
};
function _nkFrame(e, px, py, name) {
  const L = NUKE_LAYOUT[name], W = (e.width || EntityDefs[e.type].width) * TILE, H = (e.height || EntityDefs[e.type].height) * TILE;
  return _cwFrame(L, px + W / 2, py + H / 2, 1, 1);
}
function _nkText(lines, P, panel, S) {
  const [x0, x1, yT, yB, z] = panel, [ax, ay] = P(x0, yT, z), [bx, by] = P(x1, yB, z);
  const h = by - ay, fs = Math.max(4, Math.min(h / (lines.length + 0.6), (bx - ax) / 9.5));
  ctx.font = `bold ${fs.toFixed(1)}px Courier New`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  lines.forEach(([txt, col], i) => { ctx.fillStyle = col; ctx.fillText(txt, ax + 2 * S, ay + h * (i + 0.8) / (lines.length + 0.6)); });
  ctx.textBaseline = 'alphabetic';
}
function _nkAvLight(x, y, S, on) {
  ctx.fillStyle = on ? '#ff3020' : '#501810'; ctx.beginPath(); ctx.arc(x, y, 2.4 * S, 0, Math.PI * 2); ctx.fill();
  if (on) { ctx.fillStyle = 'rgba(255,60,40,0.25)'; ctx.beginPath(); ctx.arc(x, y, 8 * S, 0, Math.PI * 2); ctx.fill(); }
}

function _nrArt(e, px, py, t) {
  const Sp = SplitPhase.wantStatic(), Ap = SplitPhase.wantOver();
  const L = NUKE_LAYOUT.nr, def = EntityDefs[T.NUCLEARREACTOR];
  const W = (e.width || EntityDefs[e.type].width) * TILE, H = (e.height || EntityDefs[e.type].height) * TILE, S = TILE / 40, TAU = Math.PI * 2;
  const F = _nkFrame(e, px, py, 'nr'), { P, M } = F;
  const gen = !!e._generating, accent = '#70ff80';
  const rodPct = Math.min(1, (e._rodBuffer || 0) / (def.rodCapacity || 50));
  const wastePct = Math.min(1, (e._spentFuel || 0) / (def.spentFuelCapacity || 100));
  const dark = DayNight.darkness();
  const [x0, x1, y0, y1, pz] = L.pool, [qx0, qy0] = P(x0, y1, pz), [qx1, qy1] = P(x1, y0, pz);
  ctx.save();
  if (Sp) {
    F.draw(CoalWaterArt.get('nr_base'));
    // the pool's light, breathing with the core
    const glow = gen ? 0.55 : (rodPct > 0 ? 0.3 : 0.12);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient((qx0 + qx1) / 2, (qy0 + qy1) / 2, 2, (qx0 + qx1) / 2, (qy0 + qy1) / 2, (qx1 - qx0) * 0.6);
    g.addColorStop(0, `rgba(90,190,255,${(0.35 * glow).toFixed(3)})`); g.addColorStop(1, 'rgba(40,110,230,0)');
    ctx.fillStyle = g; ctx.fillRect(qx0, qy0, qx1 - qx0, qy1 - qy0);
    ctx.restore();
    // control room readout on the roof panel
    _nkText([[`STM:${gen ? formatPower(Math.round(e._currentOutput || 0)) : ' 0 kW'}`, gen ? '#00ff60' : '#ff4040'],
             [`ROD:${Math.round(rodPct * 100).toString().padStart(3)}%`, rodPct < 0.2 ? '#ff6040' : '#a0ff60'],
             [`WST:${Math.round(wastePct * 100).toString().padStart(3)}%`, wastePct > 0.8 ? '#ff8020' : '#60d060']], P, L.panel, S);
    // casks fill with the spent fuel
    L.casks.forEach(([x, y, z], i) => {
      const [cx, cy] = P(x, y, z), full = i < Math.round(wastePct * 3);
      ctx.fillStyle = full ? '#d8d040' : '#3a3a28'; ctx.beginPath(); ctx.arc(cx, cy, 2 * S, 0, TAU); ctx.fill();
    });
    const st = NuclearSystem.getStubs(e);
    _portBelt(_portAnchor(e, px, py, W, H, st.rodIn), S, t, { belt: '#90ff60', label: 'ROD IN', on: !!e._hasRods, out: false });
    _portPipe(_portAnchor(e, px, py, W, H, st.steamOut), S, t, { fluid: '#e8f4ff', label: 'STEAM OUT', on: gen, out: true, flow: gen });
    _portPipe(_portAnchor(e, px, py, W, H, st.coolIn), S, t, { fluid: '#5ac8ff', label: 'COOL IN', on: !!e._cooled, out: false, flow: !!e._cooled });
    _portBelt(_portAnchor(e, px, py, W, H, st.wasteOut), S, t, { belt: '#d0e040', label: 'SPENT FUEL OUT', on: !!e._wasteOut, out: true });
    _wfPlate('NUCLEAR REACTOR', px + W * 0.3, py + H - 8 * S, S, accent, gen);
  }
  if (Ap) {
    // light sweeping the pool, and the bridge crane travelling over it
    if (gen) {
      ctx.save(); ctx.beginPath(); ctx.rect(qx0, qy0, qx1 - qx0, qy1 - qy0); ctx.clip();
      ctx.fillStyle = 'rgba(180,230,255,0.18)';
      for (let q = 0; q < 3; q++) { const f = (t * 0.3 + q / 3) % 1; ctx.fillRect(qx0 + f * (qx1 - qx0), qy0, 2.5 * S, qy1 - qy0); }
      ctx.restore();
    }
    const [c0, c1] = L.crane, cxm = c0 + (c1 - c0) * (0.5 + 0.45 * Math.sin(gen ? t * 0.4 : 0));
    const [kx] = P(cxm, 0, 0); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(kx + 3 * S, qy0, 0.9 * M, qy1 - qy0);
    F.draw(CoalWaterArt.get('nr_crane'), cxm * M, 0);
    // Cherenkov ring round the top of the containment wall
    const [dx, dy, dr, dz] = L.dome;
    if (gen) {
      const pulse = 0.4 + 0.3 * Math.sin(t * 1.8);
      ctx.beginPath();
      for (let i = 0; i <= 64; i++) { const a = Math.PI * i / 64, [x, y] = P(dx + Math.cos(a + Math.PI) * dr, dy + Math.sin(a + Math.PI) * dr, dz); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.strokeStyle = `rgba(112,255,128,${(pulse * 0.35).toFixed(3)})`; ctx.lineWidth = 7 * S; ctx.stroke();
      ctx.strokeStyle = `rgba(160,255,170,${pulse.toFixed(3)})`; ctx.lineWidth = 2 * S; ctx.stroke();
    }
    // core heat glows through the dome, throbbing once critical
    const heat = e._coreHeat || 0;
    if (heat > 0.02) {
      const [hx, hy] = P(dx, dy, dz + dr * 0.5), R = dr * 1.3 * M, crit = heat >= 1;
      const beat = crit ? 0.6 + 0.4 * Math.sin(t * 9) : 0.8 + 0.2 * Math.sin(t * 3);
      const hg = ctx.createRadialGradient(hx, hy, R * 0.08, hx, hy, R);
      hg.addColorStop(0, `rgba(255,${Math.round(200 - 170 * heat)},40,${(0.55 * heat * beat).toFixed(3)})`);
      hg.addColorStop(0.7, `rgba(255,${Math.round(120 - 100 * heat)},20,${(0.3 * heat * beat).toFixed(3)})`);
      hg.addColorStop(1, 'rgba(255,40,0,0)');
      ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(hx, hy, R, 0, TAU); ctx.fill();
      if (heat > 0.5) { const [sx, sy] = P(...L.domeTop); _wfSmoke(sx, sy, S * (0.8 + heat), t, '255,240,230', true, 0.25 + 0.35 * heat); }
    }
    // steam off the generator hall
    L.vents.forEach((v, i) => { const [x, y] = P(...v); _wfSmoke(x, y, S * 0.9, t + i * 0.7, '240,244,240', gen, 0.55); });
    // aviation lights, yard lamps
    const av = Math.sin(t * 3) > 0.3;
    for (const p of [L.domeTop, L.stackTop]) { const [x, y] = P(...p); _nkAvLight(x, y, S, av); }
    if (dark > 0.3) for (const p of L.lamps) {
      const [x, y] = P(...p), r = 22 * S, g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255,236,190,${(0.45 * dark).toFixed(3)})`); g.addColorStop(1, 'rgba(255,236,190,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    _wfLamp(px + W - 7 * S, py + 7 * S, S, t, gen ? accent : '#ff4040', true);
  }
  ctx.restore();
}

function _ctArt(e, px, py, t) {
  const Sp = SplitPhase.wantStatic(), Ap = SplitPhase.wantOver();
  const L = NUKE_LAYOUT.ct, W = (e.width || EntityDefs[e.type].width) * TILE, H = (e.height || EntityDefs[e.type].height) * TILE, S = TILE / 40, TAU = Math.PI * 2;
  const F = _nkFrame(e, px, py, 'ct'), { P } = F;
  const on = e.powered, accent = '#60c0e0';
  const act = !!e._active && !!e._hotConnected && !!e._coolConnected && on && !e._pumpTripped;
  ctx.save();
  if (Sp) {
    F.draw(CoalWaterArt.get('ct_base'));
    const cst = CoolingTowerSystem.getStubs(e);
    _portPipe(_portAnchor(e, px, py, W, H, cst.hotIn), S, t, { fluid: '#4a90e0', label: 'H₂O IN', on: !!e._hotConnected, out: false, flow: act });
    _portPipe(_portAnchor(e, px, py, W, H, cst.coldOut), S, t, { fluid: '#5ac8ff', label: 'COOL OUT', on: !!e._coolConnected, out: true, flow: act });
    const temp = e._waterTempOut, cx = px + W / 2;
    if (e._pumpTripped) _wfPlate(`PUMPS TRIPPED${e.powered ? `: ${Math.ceil(e._pumpRestart || 0)}s` : ''}`, cx, py + H * 0.965, S, '#ff5030', true);
    else _wfPlate(temp != null ? `COOLING  ${Math.round(temp)}°C` : 'COOLING TOWER', cx, py + H * 0.965, S, accent, act);
  }
  if (Ap) {
    const blink = Math.sin(t * 3) > 0.2;
    for (const p of L.rim) { const [x, y] = P(...p); _nkAvLight(x, y, S, blink); }
    L.pumps.forEach((p, i) => {
      const [x, y] = P(...p), lit = i ? !!e._coolConnected : !!e._hotConnected;
      ctx.fillStyle = e._pumpTripped ? (Math.sin(t * 8) > 0 ? '#ff3020' : '#501810') : lit && on ? (i ? '#5ac8ff' : '#4a90e0') : '#2a2e30';
      ctx.beginPath(); ctx.arc(x, y, 1.6 * S, 0, TAU); ctx.fill();
      if (e._pumpTripped) { ctx.strokeStyle = `rgba(255,60,40,${(0.5 + 0.4 * Math.sin(t * 8)).toFixed(3)})`; ctx.lineWidth = 1.5 * S; ctx.beginPath(); ctx.arc(x, y, 9 * S, 0, TAU); ctx.stroke(); }
    });
    _wfLamp(px + W - 7 * S, py + 7 * S, S, t, accent, on);
  }
  ctx.restore();
}
// The rendered tower's throat, for CoolingTowerPlume.
function _ctThroat(e) {
  const L = NUKE_LAYOUT.ct, W = (e.width || EntityDefs[e.type].width) * TILE, H = (e.height || EntityDefs[e.type].height) * TILE, M = 20 * (TILE / 40);
  const [x, y, z, r] = L.top;
  const cx = e.col * TILE + W / 2 + x * M, topY = e.row * TILE + H / 2 - (y + z * _CW_TAN) * M, topHW = r * M;
  return { cx, topY, topHW, H, mRX: topHW * 0.93, mRY: topHW * 0.93, cold: false, rendered: true };
}

function _stArt(e, px, py, t) {
  const Sp = SplitPhase.wantStatic(), Ap = SplitPhase.wantOver();
  const L = NUKE_LAYOUT.st, W = (e.width || EntityDefs[e.type].width) * TILE, H = (e.height || EntityDefs[e.type].height) * TILE, S = TILE / 40, TAU = Math.PI * 2;
  const F = _nkFrame(e, px, py, 'st'), { P, M } = F;
  const gen = !!e._generating, connected = !!e._steamConnected, accent = '#40e0ff';
  // rotor inertia, as the painted turbine (render-only state)
  const dtR = Math.max(0, Math.min(0.25, t - (e._spinT ?? t)));
  e._spinT = t;
  e._spin = (e._spin ?? (gen ? 1 : 0)) + ((gen ? 1 : 0) - (e._spin ?? 0)) * Math.min(1, dtR / 2.5);
  e._phase = (e._phase || 0) + dtR * e._spin;
  const spin = e._spin, ph = e._phase;
  const [ay, az] = L.axis;
  ctx.save();
  if (Sp) {
    F.draw(CoalWaterArt.get('st_base'));
    const rpm = Math.round(3000 * spin);
    _nkText([[`OUT:${gen ? formatPower(Math.round(e._currentOutput || 0)) : ' 0 kW'}`, gen ? '#40ff90' : '#ff4040'],
             [`RPM:${rpm.toString().padStart(5)}`, spin > 0.95 ? '#40e0ff' : spin > 0.02 ? '#ffc040' : '#6a7a80']], P, L.panel, S);
    _portPipe(_portAnchor(e, px, py, W, H, SteamTurbineSystem.getStubs(e).steamIn), S, t, { fluid: '#40e0ff', label: 'STEAM IN', on: connected, out: false, flow: gen });
    _wfPlate('STEAM TURBINE', px + W * 0.44, py + H * 0.05, S, accent, gen);
  }
  if (Ap) {
    // the couplings turning between the casings: a bright flat on each guard sweeping round
    if (spin > 0.02) for (const x of [-7.85, -2.95, 2.0, 7.6]) {
      const a = ph * 40 + x, [cx, cy] = P(x, ay + Math.cos(a) * 0.35, az + Math.sin(a) * 0.35 + 0.1);
      ctx.fillStyle = `rgba(255,255,255,${(0.35 + 0.4 * Math.max(0, Math.sin(a))) * Math.min(1, spin * 2)})`;
      ctx.fillRect(cx - 1.2 * S, cy - 0.6 * S, 2.4 * S, 1.2 * S);
    }
    // generator air gap glowing with load
    if (gen) {
      const [g0, g1, gy, gz, gr] = L.gen;
      for (const gx of [g0, g1]) {
        const [x, y] = P(gx, gy, gz + gr * 0.2);
        ctx.fillStyle = `rgba(96,208,255,${(0.35 + 0.15 * Math.sin(t * 5 + gx)).toFixed(3)})`;
        ctx.beginPath(); ctx.ellipse(x, y, 1.2 * S, gr * M * 0.9, 0, 0, TAU); ctx.fill();
      }
      for (const p of L.trafo) { const [x, y] = P(...p); ctx.fillStyle = `rgba(255,200,120,${(0.25 + 0.1 * Math.sin(t * 7 + p[1])).toFixed(3)})`; ctx.beginPath(); ctx.arc(x, y, 4 * S, 0, TAU); ctx.fill(); }
    }
    // gland steam wisping off the casing ends
    L.casings.forEach(([c0, c1, r], i) => {
      const [x, y] = P(c1, ay, az + r * 0.6);
      _wfSmoke(x, y, S * 0.5, t + i * 0.9, '235,242,245', spin > 0.3, 0.35);
    });
    _wfLamp(px + W - 7 * S, py + 7 * S, S, t, gen ? accent : '#ff4040', true);
    drawNetworkHighlight(e, px, py, t);
  }
  ctx.restore();
}

// Rendered art only for a building at its current size; an older, smaller
// one keeps the painted renderer, whose layout follows its own stubs.
function _nkOK(e, kind, w, h) {
  const def = EntityDefs[e.type];
  return (e.width || def.width) === w && (e.height || def.height) === h && typeof CoalWaterArt !== 'undefined' && CoalWaterArt.ready(kind);
}

/* ── Uranium Mine, Fuel Plant, Chemical Plant, Waste Facility, rendered ──
   Built in Blender (scripts/render_nuclear2.py, on render_nuclear.py's
   materials), authored 1:1 at the current footprints; an older, smaller
   building keeps the painted art (_nkOK). Ports are the same live widgets
   as the painted renderers (the uranium mine's rail stub, the fuel plant's
   _fpStubs, the chemical plant's port kit on whichever faces its rotation
   puts them). Live: carts on the rails, the collar's glow and the Geiger
   click; leach agitators, the centrifuge hall's glow, rods lighting as the
   rack fills and pellets on the line; the chemical plant's furnace sight
   ports, molten-sulfur pit, sulfur on the belt, water and acid pulsing
   through its pipes, converter bed lamps, fans, safety-valve bursts, tail
   stack plume and beacon, and the acid level; casks filling the yard, the gantry crane and the transfer cart. */
const NUKE2_LAYOUT = {
  um0: {"frame":20.0,"off":4.0,"rail":[-2.6,2.4],"railY":-4.0,"collar":[-0.6,1.0,0.45,1.0,0.55],"sheave":[-0.6,1.15,9.05],"stack":[-3.4,4.35,5.65],"geiger":[3.6,4.35,3.3]},
  um1: {"frame":20.0,"off":4.0,"rail":[-2.4,2.6],"railY":-4.0,"collar":[0.6,1.0,0.45,1.0,0.55],"sheave":[0.6,1.15,9.05],"stack":[3.4,4.35,5.65],"geiger":[-3.6,4.35,3.3]},
  fp: {"frame":30.0,"off":3.0,"tanks":[[-7.6,4.2,3.32,1.6],[-4.0,4.2,3.32,1.6],[-7.6,7.4,3.32,1.0]],"hall":[-1.9,3.3,1.0,8.6,5.5],"rods":[[4.8,1.75,2.75],[4.8,2.621,2.75],[4.8,3.493,2.75],[4.8,4.364,2.75],[4.8,5.236,2.75],[4.8,6.107,2.75],[4.8,6.979,2.75],[4.8,7.85,2.75],[5.56,1.75,2.75],[5.56,2.621,2.75],[5.56,3.493,2.75],[5.56,4.364,2.75],[5.56,5.236,2.75],[5.56,6.107,2.75],[5.56,6.979,2.75],[5.56,7.85,2.75],[6.32,1.75,2.75],[6.32,2.621,2.75],[6.32,3.493,2.75],[6.32,4.364,2.75],[6.32,5.236,2.75],[6.32,6.107,2.75],[6.32,6.979,2.75],[6.32,7.85,2.75],[7.08,1.75,2.75],[7.08,2.621,2.75],[7.08,3.493,2.75],[7.08,4.364,2.75],[7.08,5.236,2.75],[7.08,6.107,2.75],[7.08,6.979,2.75],[7.08,7.85,2.75],[7.84,1.75,2.75],[7.84,2.621,2.75],[7.84,3.493,2.75],[7.84,4.364,2.75],[7.84,5.236,2.75],[7.84,6.107,2.75],[7.84,6.979,2.75],[7.84,7.85,2.75],[8.6,1.75,2.75],[8.6,2.621,2.75],[8.6,3.493,2.75],[8.6,4.364,2.75],[8.6,5.236,2.75],[8.6,6.107,2.75],[8.6,6.979,2.75],[8.6,7.85,2.75]],"line":[[0.8,-3.2,1.06],[6.6,-3.2,1.06]],"booth":[6.04,-5.4,2.3]},
  cp: {"frame":30.0,"off":3.4,"pit":[-4.8,-2.4,-7.0,-5.0,0.47],"peeps":[[-7.6,-0.34,1.45],[-6.1,-0.34,1.45],[-4.9,-0.34,1.45],[-3.8,-0.34,1.45]],"burner":[-8.85,0.9,1.45],"vent":[-4.6,0.9,5.25],"stackB":[-5.8,0.9,4.7],"beds":[[1.3,2.36,1.3],[1.3,2.36,3.3],[1.3,2.36,5.3],[1.3,2.36,7.3]],"towers":[[4.6,4.8,10.15],[7.2,4.8,9.35]],"stackT":[8.0,7.75,17.1],"gauge":[7.3,-6.58,0.35,3.3],"ctrlWin":[[-0.0,-7.46,1.9,0.35,0.4],[0.9,-7.46,1.9,0.35,0.4],[1.8,-7.46,1.9,0.35,0.4]],"fans":[[-7.2,5.8,3.28,0.66],[-5.6,5.8,3.28,0.66],[-4.0,5.8,3.28,0.66]],"res":900,"flows":{"0":{"water":[[-9.1,6.0,0.6],[-8.6,6.0,0.6],[-8.6,6.0,4.12],[-8.6,-2.2,4.12],[6.0,-2.2,4.12],[6.0,0.8,4.12],[6.0,0.8,1.6]],"acid":[[4.8,-4.1,1.0],[4.8,-3.0,1.0],[4.8,-3.0,4.12],[-1.0,-3.0,4.12],[-1.0,-8.0,4.12],[-1.0,-8.0,0.6],[-1.0,-8.1,0.6]],"acidIn":[[7.6,0.3,1.2],[7.6,0.3,3.5],[7.6,-5.0,3.5],[7.6,-5.0,3.0]],"belt":[[-7.0,-8.4,0.65],[-6.4,-5.6,2.55]]},"1":{"water":[[-7.0,8.1,0.6],[-7.0,8.0,0.6],[-7.0,8.0,4.12],[-7.0,-2.2,4.12],[6.0,-2.2,4.12],[6.0,0.8,4.12],[6.0,0.8,1.6]],"acid":[[4.8,-4.1,1.0],[4.8,-3.0,1.0],[4.8,-3.0,4.12],[-8.6,-3.0,4.12],[-8.6,2.0,4.12],[-8.6,2.0,0.6],[-9.1,2.0,0.6]],"acidIn":[[7.6,0.3,1.2],[7.6,0.3,3.5],[7.6,-5.0,3.5],[7.6,-5.0,3.0]],"belt":[[-9.1,6.0,0.65],[-9.1,-5.6,0.65],[-6.4,-5.6,2.55]]},"2":{"water":[[9.1,6.0,0.6],[8.6,6.0,0.6],[8.6,6.0,4.12],[8.6,-2.2,4.12],[6.0,-2.2,4.12],[6.0,0.8,4.12],[6.0,0.8,1.6]],"acid":[[4.8,-4.1,1.0],[4.8,-3.0,1.0],[4.8,-3.0,4.12],[-1.0,-3.0,4.12],[-1.0,8.0,4.12],[-1.0,8.0,0.6],[-1.0,8.1,0.6]],"acidIn":[[7.6,0.3,1.2],[7.6,0.3,3.5],[7.6,-5.0,3.5],[7.6,-5.0,3.0]],"belt":[[-7.0,8.1,0.65],[-9.1,8.1,0.65],[-9.1,-5.6,0.65],[-6.4,-5.6,2.55]]},"3":{"water":[[-7.0,-8.1,0.6],[-7.0,-8.0,0.6],[-7.0,-8.0,4.12],[-7.0,-2.2,4.12],[6.0,-2.2,4.12],[6.0,0.8,4.12],[6.0,0.8,1.6]],"acid":[[4.8,-4.1,1.0],[4.8,-3.0,1.0],[4.8,-3.0,4.12],[8.6,-3.0,4.12],[8.6,2.0,4.12],[8.6,2.0,0.6],[9.1,2.0,0.6]],"acidIn":[[7.6,0.3,1.2],[7.6,0.3,3.5],[7.6,-5.0,3.5],[7.6,-5.0,3.0]],"belt":[[9.1,6.0,0.65],[9.1,-8.2,0.65],[-5.4,-8.2,0.65],[-6.4,-5.6,2.55]]}}},
  nw: {"frame":36.0,"off":3.6,"sky":[-10.9,-1.1,2.2,8.86],"door":[-6.0,-3.55,3.5],"hallWin":[[-3.84,-3.43,2.2],[-2.868,-3.43,2.2],[-1.896,-3.43,2.2]],"hotWin":[-8.0,-9.06,1.8,1.2,0.5],"stackTop":[-3.4,-7.2,20.35],"cells":[[4.4,-4.9],[6.4,-4.9],[8.4,-4.9],[10.4,-4.9],[4.4,-1.9],[6.4,-1.9],[8.4,-1.9],[10.4,-1.9],[4.4,1.1],[6.4,1.1],[8.4,1.1],[10.4,1.1],[4.4,4.1],[6.4,4.1],[8.4,4.1],[10.4,4.1],[4.4,7.1],[6.4,7.1],[8.4,7.1],[10.4,7.1]],"rail":[[-6.0,-3.6],[-6.0,-8.6],[7.4,-8.6],[7.4,-6.0]],"gauge":[1.8,-5.32,0.2,2.0],"caskH":3.3,"crane":[-4.9,7.1]},
};
function _nk2Frame(e, px, py, L) {
  const def = EntityDefs[e.type], W = (e.width || def.width) * TILE, H = (e.height || def.height) * TILE;
  return { W, H, F: _cwFrame(L, px + W / 2, py + H / 2, 1, 1) };
}

function _umArt(e, px, py, t) {
  const Sp = SplitPhase.wantStatic(), Ap = SplitPhase.wantOver();
  const side = ((e._rotation || 0) % 2) === 0 ? 0 : 1, L = NUKE2_LAYOUT['um' + side];
  const { W, H, F } = _nk2Frame(e, px, py, L), { P, M } = F, S = TILE / 40, TAU = Math.PI * 2;
  const on = e.powered, accent = '#7cff70';
  const dry = e._linkedDeposit && typeof isDepositExhausted === 'function' && isDepositExhausted(e._linkedDeposit);
  const running = on && !dry;
  ctx.save();
  if (Sp) {
    F.draw(CoalWaterArt.get('um_base_' + side));
    _wfPlate('URANIUM MINE', px + W * 0.64, py + H * 0.035, S, accent, on);
  }
  if (Ap) {
    // the shaft glowing green up through the collar
    const [cx, cy, cz, cw, ch] = L.collar, [gx, gy] = P(cx, cy, cz);
    if (on) {
      const g = ctx.createRadialGradient(gx, gy, 1, gx, gy, cw * M * 0.9);
      g.addColorStop(0, `rgba(140,255,120,${(0.6 + 0.2 * Math.sin(t * 2.4)).toFixed(3)})`); g.addColorStop(1, 'rgba(40,120,40,0)');
      ctx.fillStyle = g; ctx.fillRect(gx - cw * M, gy - ch * M, cw * M * 2, ch * M * 2);
    }
    // ore carts shuttling along the rail
    // two carts coupled as one train (1.5 m apart), so they never pass
    // through each other; it eases along and waits at each end
    const [r0, r1] = L.rail, a = r0 + 0.75, b = r1 - 0.75;
    let k = 0;
    if (running) {
      const ph = (t * 0.07) % 1, sm = u => u * u * (3 - 2 * u);
      k = ph < 0.2 ? 0 : ph < 0.5 ? sm((ph - 0.2) / 0.3) : ph < 0.7 ? 1 : 1 - sm((ph - 0.7) / 0.3);
    }
    const c = a + (b - a) * k;
    for (const d of [-0.75, 0.75]) F.draw(CoalWaterArt.get('um_cart'), (c + d) * M, 0);
    // winding-house smoke, the Geiger counter clicking
    if (running) { const [sx, sy] = P(...L.stack); _wfSmoke(sx, sy, S * 0.6, t, '120,116,110', true, 0.4); }
    const [kx, ky] = P(...L.geiger), click = on && ((t * 5) % 1) < 0.3;
    ctx.fillStyle = click ? '#c0ff90' : (on ? '#3a8a30' : '#2a3a24'); ctx.beginPath(); ctx.arc(kx, ky, 1.6 * S, 0, TAU); ctx.fill();
    _wfLamp(px + W - 7 * S, py + 7 * S, S, t, accent, on);
  }
  if (Sp && typeof UraniumSystem !== 'undefined') _coalMineOutStub(e, px, py, W, H, t, running, null, UraniumSystem.outputPort(e));
  ctx.restore();
}

function _fpArt(e, px, py, t) {
  const Sp = SplitPhase.wantStatic(), Ap = SplitPhase.wantOver();
  const L = NUKE2_LAYOUT.fp, def = EntityDefs[T.FUELPLANT];
  const { W, H, F } = _nk2Frame(e, px, py, L), { P, M } = F, S0 = TILE / 40, TAU = Math.PI * 2;
  const S = S0 * Math.max(1, Math.min(W / (8 * TILE), H / (7 * TILE)));     // the painted stubs' scale
  const on = e.powered, accent = '#a0ff60', active = on && e._hasAcid && e._hasUranium;
  const rodFill = Math.min(1, (e._rods || 0) / (def.rodCapacity || 150));
  ctx.save();
  if (Sp) {
    F.draw(CoalWaterArt.get('fp_base'));
    // rods glow on the rack as the output buffer fills
    const lit = Math.round(rodFill * L.rods.length);
    L.rods.forEach((p, i) => {
      if (i >= lit) return;
      const [x, y] = P(...p);
      ctx.fillStyle = 'rgba(160,255,110,0.9)'; ctx.beginPath(); ctx.arc(x, y, 1.3 * S0, 0, TAU); ctx.fill();
    });
    _fpStubs(e, px, py, W, H, S, t);
    _wfPlate('FUEL FABRICATION', px + W * 0.53, py + H * 0.045, S, accent, on);
  }
  if (Ap) {
    // agitators turning in the leach tanks
    for (const [x, y, z, r] of L.tanks) {
      const [ox, oy] = P(x, y, z), a = active ? t * 3 : 0.5, rr = r * M * 0.7;
      ctx.strokeStyle = 'rgba(30,34,38,0.7)'; ctx.lineWidth = 1.2 * S0; ctx.beginPath();
      for (let b = 0; b < 2; b++) { const q = a + b * Math.PI; ctx.moveTo(ox, oy); ctx.lineTo(ox + Math.cos(q) * rr, oy + Math.sin(q) * rr); }
      ctx.stroke();
    }
    // the centrifuge hall glowing under its glass
    if (active) {
      const [x0, x1, y0, y1, z] = L.hall, [ax, ay] = P(x0, y1, z), [bx, by] = P(x1, y0, z);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(110,255,120,${(0.12 + 0.05 * Math.sin(t * 2)).toFixed(3)})`; ctx.fillRect(ax, ay, bx - ax, by - ay);
      ctx.restore();
      // pellets riding the rod line
      for (let q = 0; q < 4; q++) {
        const f = (t * 0.35 + q / 4) % 1, [lx, ly] = _cwAlong(P, L.line, f);
        ctx.fillStyle = '#c8ff80'; ctx.fillRect(lx - 1.2 * S0, ly - 0.8 * S0, 2.4 * S0, 1.6 * S0);
      }
    }
    const [bx, by] = P(...L.booth);
    ctx.fillStyle = on ? (Math.sin(t * 2) > 0 ? '#a0ff60' : '#406a28') : '#2a3222'; ctx.fillRect(bx - 1.5 * S0, by - 0.8 * S0, 3 * S0, 1.6 * S0);
    _wfLamp(px + W - 7 * S0, py + 7 * S0, S0, t, accent, on);
  }
  ctx.restore();
}

// Dots riding a pipe or belt polyline (metres), spaced `gap` m, moving `v` m/s.
function _cpFlow(P, pts, t, v, gap, col, r) {
  if (!pts || pts.length < 2) return;
  let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
  const n = Math.max(1, Math.round(len / gap)), sh = ((t * v) / len) % 1;
  ctx.fillStyle = col;
  for (let k = 0; k < n; k++) {
    const [x, y] = _cwAlong(P, pts, (k / n + sh) % 1);
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
}

function _cpArt(e, px, py, t) {
  const Sp = SplitPhase.wantStatic(), Ap = SplitPhase.wantOver();
  const L = NUKE2_LAYOUT.cp, def = EntityDefs[T.CHEMICALPLANT], rot = (e._rotation || 0) & 3;
  const { W, H, F } = _nk2Frame(e, px, py, L), { P, M } = F, S = TILE / 40, TAU = Math.PI * 2;
  const on = e.powered, accent = '#40e0c0', running = on && !!e._sulfurConveyor && !!e._waterConnected;
  const acidFill = Math.min(1, (e._acid || 0) / (def.acidCapacity || 300));
  const fl = (L.flows && L.flows[rot]) || {};
  const seed = ((e.col || 0) * 7 + (e.row || 0) * 13) % 17;              // desyncs neighbouring plants
  ctx.save();
  if (Sp) {
    F.draw(CoalWaterArt.get('cp_' + rot));
    // acid level in the tank's sight strip
    const [gx, gy, z0, z1] = L.gauge, [ax, ay] = P(gx, gy, z0 + (z1 - z0) * acidFill), [bx, by] = P(gx, gy, z0);
    ctx.fillStyle = 'rgba(240,210,70,0.9)'; ctx.fillRect(ax - 1.1 * S, ay, 2.2 * S, by - ay);
    const st = ChemicalSystem.getStubs(e), LBL = 1.15;
    const aWater = _portAnchor(e, px, py, W, H, st.pipeStubs[0]), aAcid = _portAnchor(e, px, py, W, H, st.pipeStubs[1]), aSulf = _portAnchor(e, px, py, W, H, st.convStubs[0]);
    _portPipe(aWater, S, t, { fluid: '#40c0e0', label: 'H₂O IN', on: !!e._waterConnected, out: false, flow: running, labelScale: LBL });
    _portBelt(aSulf, S, t, { belt: '#ffd83a', label: 'SULFUR IN', on: !!e._sulfurConveyor, out: false, labelScale: LBL });
    _portPipe(aAcid, S, t, { fluid: '#e0c040', label: 'ACID OUT', on: !!e._acidPipeOut, out: true, flow: running, labelScale: LBL });
    _wfPlate('CHEMICAL PLANT', px + W * 0.63, py + H * 0.06, S, accent, on);
  }
  if (Ap) {
    // molten sulfur: an amber sheen drifting over the pit, steam off it while it runs
    if (fl && L.pit) {
      const [x0, x1, y0, y1, z] = L.pit, [ax, ay] = P(x0, y1, z), [bx, by] = P(x1, y0, z);
      const hot = running ? 1 : (on ? 0.45 : 0);
      if (hot) {
        ctx.save(); ctx.beginPath(); ctx.rect(ax, ay, bx - ax, by - ay); ctx.clip();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(255,120,20,${(0.22 * hot).toFixed(3)})`; ctx.fillRect(ax, ay, bx - ax, by - ay);
        for (let k = 0; k < 3; k++) {
          const f = (t * 0.07 + k / 3 + seed * 0.05) % 1, cx = ax + (bx - ax) * f, cy = ay + (by - ay) * (0.5 + 0.35 * Math.sin(t * 0.5 + k * 2.1));
          const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, (bx - ax) * 0.35);
          g.addColorStop(0, `rgba(255,170,50,${(0.5 * hot).toFixed(3)})`); g.addColorStop(1, 'rgba(255,120,20,0)');
          ctx.fillStyle = g; ctx.fillRect(ax, ay, bx - ax, by - ay);
        }
        ctx.restore();
      }
      _wfSmoke((ax + bx) / 2, (ay + by) / 2, S * 0.45, t + 0.7, '245,240,220', running, 0.3);
    }
    // sulfur lumps riding the belt in and tumbling onto the pile
    if (on && e._sulfurConveyor && fl.belt) {
      _cpFlow(P, fl.belt, t, 0.9, 0.9, '#f2d22a', 1.3 * S);
      const hp = fl.belt[fl.belt.length - 1];
      for (let k = 0; k < 2; k++) {
        const f = (t * 1.3 + k * 0.5) % 1, [x, y] = P(hp[0], hp[1] - 0.3, hp[2] - 0.2 - f * 1.4);
        ctx.fillStyle = '#ffe040'; ctx.fillRect(x - 1.1 * S, y - 1.1 * S, 2.2 * S, 2.2 * S);
      }
    }
    // the furnace: fire showing through its sight ports, the burner gun's flare
    const fire = running ? 1 : (on ? 0.3 : 0);
    if (fire) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      L.peeps.forEach((p, i) => {
        const [x, y] = P(...p), fk = 0.7 + 0.3 * Math.sin(t * 9 + i * 1.7) * Math.sin(t * 5.3 + i);
        const r = 8 * S, g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(255,${running ? 200 : 110},80,${(0.95 * fire * fk).toFixed(3)})`); g.addColorStop(0.35, `rgba(255,110,20,${(0.5 * fire * fk).toFixed(3)})`); g.addColorStop(1, 'rgba(255,60,0,0)');
        ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
      });
      const [bx, by] = P(...L.burner), r = 8 * S * fire, g = ctx.createRadialGradient(bx, by, 0, bx, by, r);
      g.addColorStop(0, `rgba(120,170,255,${(0.6 + 0.2 * Math.sin(t * 13)).toFixed(3)})`); g.addColorStop(1, 'rgba(60,90,255,0)');   // sulfur burns blue
      ctx.fillStyle = g; ctx.fillRect(bx - r, by - r, 2 * r, 2 * r);
      ctx.restore();
    }
    // converter bed lamps: a hot chase down the four beds while it runs
    L.beds.forEach((p, i) => {
      const [x, y] = P(...p), k = running ? 0.55 + 0.45 * Math.max(0, Math.sin(t * 2.2 - i * 0.9)) : 0;
      ctx.fillStyle = !on ? '#2a2220' : running ? `rgba(255,${Math.round(120 + 70 * (1 - i / 3))},40,${k.toFixed(3)})` : '#3c8a3c';
      ctx.fillRect(x - 1.6 * S, y - 1.1 * S, 3.2 * S, 2.2 * S);
      if (running) { ctx.fillStyle = `rgba(255,140,40,${(0.18 * k).toFixed(3)})`; ctx.fillRect(x - 4 * S, y - 3 * S, 8 * S, 6 * S); }
    });
    // water in, acid round the loop and out to the port
    if (running) {
      _cpFlow(P, fl.water, t, 2.2, 1.4, 'rgba(110,210,255,0.85)', 1.0 * S);
      _cpFlow(P, fl.acidIn, t, 1.6, 1.2, 'rgba(255,225,80,0.9)', 1.0 * S);
    }
    if (on && e._acidPipeOut && (e._acid || 0) > 0.5 && fl.acid) _cpFlow(P, fl.acid.slice(1), t, 1.8, 1.4, 'rgba(255,225,80,0.9)', 1.0 * S);
    // cooler fans
    for (const [x, y, z, r] of L.fans) {
      const [fx, fy] = P(x, y, z), a = on ? t * (running ? 9 : 3) + x : 0.4 + x, rr = r * M * 0.95;
      ctx.strokeStyle = 'rgba(70,76,82,0.95)'; ctx.lineWidth = 1.5 * S; ctx.beginPath();
      for (let b = 0; b < 4; b++) { const q = a + b * TAU / 4; ctx.moveTo(fx, fy); ctx.lineTo(fx + Math.cos(q) * rr, fy + Math.sin(q) * rr * 0.87); }
      ctx.stroke();
    }
    // stacks: the tail stack's plume while it runs, the start-up vent while it warms
    const [tx, ty] = P(...L.stackT);
    // A scrubber fitted from the panel (the rendered plant used to leave it
    // out: Pierce, 2026-12-14): the tail gas is ducted off the stack to an
    // SO2 scrubber tower on the free strip east of it, and what leaves is the
    // scrubber's white vapour instead of the stack's plume.
    if (e._scrubber) {
      const [gx, gy, gz] = L.stackT, scR = 10 * S, [scX, scTop] = P(gx + 1.25, gy - 1.6, 7.2), scBase = P(gx + 1.25, gy - 2.1, 0)[1];
      const [dx0, dy0] = P(gx, gy, 6.2);
      _scrubberDuct([[dx0, dy0], [dx0, scTop + 6 * S], [scX - scR + 1 * S, scTop + 6 * S]], S, t, running);
      _scrubberTower(scX, scTop, scBase, scR, S, t, running, 1);
      if (running && Camera.zoom > 0.45) _scrubberVapour(scX, scTop - 4 * S, S, t, 4, 0.8);
    } else _wfSmoke(tx, ty, S * 0.9, t, '236,238,234', running, 0.5);
    const [sx, sy] = P(...L.stackB); _wfSmoke(sx, sy, S * 0.5, t + 2, '210,200,150', on && !running, 0.4);
    // the steam drum's safety valve lifting now and then
    if (running) {
      const ph = (t + seed * 0.7) % 11;
      if (ph < 1.8) {
        const [vx, vy] = P(...L.vent), f = ph / 1.8;
        for (let k = 0; k < 4; k++) {
          const q = Math.max(0, f - k * 0.12); if (q <= 0) continue;
          ctx.fillStyle = `rgba(250,250,250,${(0.55 * (1 - q)).toFixed(3)})`;
          ctx.beginPath(); ctx.arc(vx + q * 3 * S, vy - q * 22 * S, (2 + q * 9) * S, 0, TAU); ctx.fill();
        }
      }
    }
    // aircraft beacon on the stack, control-room screens
    if (on && ((t + seed * 0.3) % 1.6) < 0.25) {
      ctx.fillStyle = 'rgba(255,40,30,0.95)'; ctx.beginPath(); ctx.arc(tx, ty - 1.5 * S, 1.8 * S, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,40,30,0.22)'; ctx.beginPath(); ctx.arc(tx, ty - 1.5 * S, 7 * S, 0, TAU); ctx.fill();
    }
    if (on) L.ctrlWin.forEach(([x, y, z, w, h], i) => {
      const [cx, cy] = P(x, y, z), k = 0.5 + 0.15 * Math.sin(t * 3 + i * 2) + (((t * 4 + i * 7) | 0) % 9 === 0 ? 0.2 : 0);
      ctx.fillStyle = `rgba(120,230,220,${k.toFixed(3)})`; ctx.fillRect(cx - w * M, cy - h * M, 2 * w * M, 2 * h * M);
    });
    _wfLamp(px + W - 7 * S, py + 7 * S, S, t, accent, on);
  }
  ctx.restore();
}

function _nwArt(e, px, py, t) {
  const Sp = SplitPhase.wantStatic(), Ap = SplitPhase.wantOver();
  const L = NUKE2_LAYOUT.nw, { fill } = _wfDims(e, T.NUCLEARWASTE);
  const { W, H, F } = _nk2Frame(e, px, py, L), { P, M } = F, S = TILE / 40, TAU = Math.PI * 2;
  const on = e.powered, accent = '#8cf050';
  ctx.save();
  if (Sp) {
    F.draw(CoalWaterArt.get('nw_base'));
    // casks fill the yard from the front row back; drawn back to front
    const n = L.cells.length, loaded = Math.min(n, 4 + Math.round(fill * (n - 4)));
    const cask = CoalWaterArt.get('nw_cask');
    const cells = L.cells.slice(0, loaded).sort((a, b) => b[1] - a[1]);
    for (const [x, y] of cells) F.draw(cask, x * M, -y * M);
    const [gx, gy, z0, z1] = L.gauge, [ax, ay] = P(gx, gy, z1), [, by] = P(gx, gy, z0);
    _wfGauge(ax - 3 * S, ay, 6 * S, by - ay, S, fill, accent, on);
    _wfPlate('NUCLEAR WASTE', px + W * 0.5, py + H * 0.965, S, accent, on);
  }
  if (Ap) {
    // a light scanning along the hall's ridge skylight
    if (on) {
      const [x0, x1, y, z] = L.sky, f = (t * 0.25) % 1, [lx, ly] = P(x0 + (x1 - x0) * f, y, z);
      const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, 14 * S);
      g.addColorStop(0, 'rgba(160,255,110,0.55)'); g.addColorStop(1, 'rgba(160,255,110,0)');
      ctx.fillStyle = g; ctx.fillRect(lx - 14 * S, ly - 14 * S, 28 * S, 28 * S);
      for (const p of L.hallWin) { const [wx, wy] = P(...p); ctx.fillStyle = `rgba(140,240,90,${(0.45 + 0.2 * Math.sin(t * 1.5 + wx)).toFixed(3)})`; ctx.fillRect(wx - 3 * S, wy - 2.5 * S, 6 * S, 5 * S); }
      const [hx, hy, hz, hw, hh] = L.hotWin, [cx, cy] = P(hx, hy, hz);
      ctx.fillStyle = `rgba(120,255,90,${(0.5 + 0.25 * Math.sin(t * 3)).toFixed(3)})`; ctx.fillRect(cx - hw * M, cy - hh * M, hw * M * 2, hh * M * 2);
    }
    // the gantry crane working along the yard, the transfer cart on the rail
    const [c0, c1] = L.crane, cy_ = c0 + (c1 - c0) * (0.5 + 0.45 * Math.sin(on ? t * 0.2 : 0));
    F.draw(CoalWaterArt.get('nw_crane'), 0, -cy_ * M);
    const rail = L.rail, lens = [];
    let tot = 0; for (let i = 0; i < rail.length - 1; i++) { const d = Math.hypot(rail[i + 1][0] - rail[i][0], rail[i + 1][1] - rail[i][1]); lens.push(d); tot += d; }
    const ph = on ? (t * 0.04) % 1 : 0.1, tri = ph < 0.5 ? ph * 2 : 2 - ph * 2;
    let d = tri * tot, i = 0; while (i < lens.length - 1 && d > lens[i]) { d -= lens[i]; i++; }
    const u = Math.min(1, d / lens[i]), cx2 = rail[i][0] + (rail[i + 1][0] - rail[i][0]) * u, cy2 = rail[i][1] + (rail[i + 1][1] - rail[i][1]) * u;
    F.draw(CoalWaterArt.get('nw_cart'), cx2 * M, -cy2 * M);
    // the vent stack's beacon, the door lamp
    const [bx, by] = P(...L.stackTop), beacon = on && Math.sin(t * 3) > 0.3;
    ctx.fillStyle = beacon ? '#ff3020' : '#501810'; ctx.beginPath(); ctx.arc(bx, by, 2.2 * S, 0, TAU); ctx.fill();
    if (beacon) { ctx.fillStyle = 'rgba(255,60,40,0.25)'; ctx.beginPath(); ctx.arc(bx, by, 8 * S, 0, TAU); ctx.fill(); }
    const [dx, dy] = P(...L.door); ctx.fillStyle = on ? (Math.sin(t * 2) > 0 ? '#a0ff60' : '#406a28') : '#2a3222'; ctx.fillRect(dx - 4 * S, dy - 1 * S, 8 * S, 2 * S);
    _wfLamp(px + W - 7 * S, py + 7 * S, S, t, accent, on);
  }
  ctx.restore();
}

/* ── Fuel Power Generator, Oil Refinery, Storage Container, rendered ────
   Built in Blender (scripts/render_fuel.py, on render_nuclear.py's
   materials), authored 1:1 at the current footprints (7x6, 7x6, 5x5); an
   older, smaller building keeps the painted art (_nkOK). No ground of their
   own: SiteYard lays the slab and props. Everything that moves or reads out
   is live, as in the painted renderers: the genset's fan, the inline-6 firing
   in its inspection window, injector rail, turbo, rotor, rain cap and smoke,
   heat, console dials and FUEL IN spool; the refinery's burners, flare, fin
   fans, floating roof riding the fuel level, sludge bubbling and its spools;
   the bin's heap in the stored material's colour, belts, gauge, beacon. */
const FUEL_LAYOUT = {
  fg: {"frame":17.0,"off":0.4,"gauge":[-0.6,-1.93,0.45,2.8],"fan":[-4.9,0,3.25,0.82],"bay":[-3.4,0.9,-0.87,1.0,2.12],"rail":[[-3.5,-0.75,2.47],[1.0,-0.75,2.47]],"manifold":[[-3.4,0.6,2.4],[1.1,0.6,2.4]],"turbo":[1.45,0.55,2.65],"pulley":[-3.92,-0.6,0.95],"rotor":[3.3,-0.55,2.6,0.3],"silencer":[-3.1,2.0,1.35,3.45],"stack":[-2.4,1.35,6.08,0.33],"console":[4.82,6.38,-0.55,2.45,1.279,2.461],"bushings":[[2.2,-3.0,1.7],[2.9,-3.0,1.7],[3.6,-3.0,1.7]],"spoolY":-1.0,"scrubTop":[2.9,0.3,6.8],"gov":{"fly":[1.85,-1.45,3.142,0.77],"lamp":[1.85,-1.73,1.546],"lever":[0.982,-1.45,2.302]}},
  ref: {"frame":26.0,"off":4.4,"burners":[[-5.25,-3.28,0.7],[-4.55,-3.28,0.7],[-3.85,-3.28,0.7],[-3.15,-3.28,0.7]],"heaterStack":[-4.2,-1.3,6.45],"colTop":[-1.3,-0.2,14.6],"fans":[[0.65,4.15,4.56,0.5],[1.95,4.15,4.56,0.5],[3.25,4.15,4.56,0.5]],"tank":[4.95,1.0,1.75,3.3],"pit":[1.35,4.25,-4.45,-2.45,0.28],"flare":[-5.4,4.6,15.65],"roofTravel":2.7},
  sb0: {"frame":15.0,"off":1.2,"gauge":[-2.6,-3.5,0.8,3.4],"feed":[[-4.6,0.0,0.75],[-3.6,0.0,0.75],[-2.6,0.0,5.35]],"out":[[3.9,0.0,0.75],[4.6,0.0,0.75]],"beacon":[1.5,-3.4,5.5],"B":3.4,"BH":4.2},
  sb1: {"frame":15.0,"off":1.2,"gauge":[2.6,-3.5,0.8,3.4],"feed":[[4.6,0.0,0.75],[3.6,0.0,0.75],[2.6,0.0,5.35]],"out":[[-3.9,0.0,0.75],[-4.6,0.0,0.75]],"beacon":[-1.5,-3.4,5.5],"B":3.4,"BH":4.2},
};

function _fgArt(e, px, py, t) {
  const Sp = SplitPhase.wantStatic(), Ap = SplitPhase.wantOver();
  const L = FUEL_LAYOUT.fg, def = EntityDefs[T.FUELGEN];
  const W = (e.width || def.width) * TILE, H = (e.height || def.height) * TILE;
  const F = _cwFrame(L, px + W / 2, py + H / 2, 1, 1), { P, D, M } = F;
  const S0 = TILE / 40, Sp2 = W / 200, TAU = Math.PI * 2;
  const on = !!e._fuelled, rpm = e._fgRpm || 0, heat = e._fgHeat || 0, phase = e._fgPhase || 0;
  const state = e._fgState || (on ? 'running' : 'nofuel'), throttle = e._fgThrottle || 'normal';
  const critical = state === 'critical', tripped = state === 'overheat' || critical, cranking = state === 'cranking';
  const burning = on && state !== 'coasting', detail = Camera.zoom > 0.5;
  const fuelPct = Math.min(1, (e._fuelTank || 0) / 60), hot = Math.max(0, Math.min(1, (heat - 0.35) / 0.65));
  const blink = Math.sin(t * 9) > 0, accent = '#ffa020';
  const lerp = (a, b, k) => Math.round(a + (b - a) * k);
  const heatTint = (a, b, k) => `rgb(${lerp(a[0], b[0], k)},${lerp(a[1], b[1], k)},${lerp(a[2], b[2], k)})`;
  ctx.save();
  if (Ap && (on || hot > 0.3) && detail) {
    const [gx, gy] = P(-1.2, 0, 1.6), r = W * 0.42;
    const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
    g.addColorStop(0, `rgba(255,${lerp(150, 50, hot)},20,${(0.12 + 0.16 * hot + 0.06 * Math.sin(t * 2.3)).toFixed(3)})`); g.addColorStop(1, 'rgba(255,80,10,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(gx, gy, r, 0, TAU); ctx.fill();
  }
  if (Sp) {
    F.draw(CoalWaterArt.get('fg_base'));
    // fuel sight gauge along the skid's face
    const [gx0, gy, gz, glen] = L.gauge, [ax, ay] = P(gx0, gy, gz + 0.12), [bx, by] = P(gx0 + glen, gy, gz - 0.12);
    ctx.fillStyle = '#0e0c08'; ctx.fillRect(ax, ay, bx - ax, by - ay);
    ctx.fillStyle = fuelPct < 0.1 && blink ? '#ff3020' : '#ffb030'; ctx.fillRect(ax, ay, (bx - ax) * Math.max(fuelPct, 0.04), by - ay);
    // the console: tach, heat bar, mode, fuel, e-stop, LEDs
    const [c0, c1, y0, y1, z0, z1] = L.console, [qx0, qy0] = P(c0, y1, z1), [qx1, qy1] = P(c1, y0, z0);
    _fgPanel(qx0, qy0, qx1 - qx0, qy1 - qy0, { rpm, heat, throttle, fuelPct, tripped, cranking, burning, blink, detail, accent }, t);
    _fgSpool(e, px, py, W, H, Sp2, t, burning, detail);
  }
  if (Ap) {
    if (e._scrubber) F.draw(CoalWaterArt.get('fg_scrubber'));
    // radiator fan turning with the engine
    const [fx, fy, fz, fr] = L.fan, [ox, oy] = P(fx, fy, fz);
    _cwTurned(CoalWaterArt.get('fg_fan'), [D(1, 0, 0), D(0, 1, 0)], phase * 1.1, ox, oy, F);
    if (rpm > 0.3) { const g = ctx.createRadialGradient(ox, oy, fr * M * 0.2, ox, oy, fr * M); g.addColorStop(0, `rgba(170,176,180,${(0.25 * Math.min(1, rpm)).toFixed(3)})`); g.addColorStop(1, 'rgba(170,176,180,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ox, oy, fr * M, 0, TAU); ctx.fill(); }
    F.draw(CoalWaterArt.get('fg_guard'));
    // the inline-6 through its inspection window, firing order 1-5-3-6-2-4
    {
      const [x0, x1, y, z0, z1] = L.bay, [bx0, by0] = P(x0, y, z1), [bx1, by1] = P(x1, y, z0);
      const bw = bx1 - bx0, bh = by1 - by0, k = bh / 28;
      ctx.save(); ctx.beginPath(); ctx.rect(bx0, by0, bw, bh); ctx.clip();
      if (rpm > 0.02) { const sh = k * (cranking ? 0.9 : 0.45) * Math.min(1.4, rpm + (cranking ? 0.6 : 0)); ctx.translate(Math.sin(t * 71) * sh, Math.cos(t * 53) * sh); }
      const FIRE = [0, 4, 2, 5, 1, 3].map(q => q * TAU / 6), pitch = bw / 6, cylW = pitch * 0.76, cylH = bh - 3 * k, cylY = by0 + 1.5 * k;
      for (let i = 0; i < 6; i++) {
        const cylX = bx0 + i * pitch + (pitch - cylW) / 2, a = phase + FIRE[i], pos = (1 - Math.cos(a)) / 2, pY = cylY + 2 * k + pos * (cylH - 9 * k);
        ctx.fillStyle = '#0a0804'; ctx.strokeStyle = heatTint([90, 90, 96], [230, 70, 30], hot); ctx.lineWidth = 1.1 * k;
        ctx.beginPath(); ctx.roundRect(cylX, cylY, cylW, cylH, 1.5 * k); ctx.fill(); ctx.stroke();
        if (burning) {
          const ph = ((a % TAU) + TAU) % TAU;
          if (ph < 1.0) { const q = 1 - ph, boost = throttle === 'overdrive' ? 1 : throttle === 'eco' ? 0.55 : 0.8; ctx.fillStyle = `rgba(255,${lerp(220, 120, q)},50,${q * 0.8 * boost})`; ctx.fillRect(cylX + 1.1 * k, cylY + 1.1 * k, cylW - 2.2 * k, Math.max(0, pY - cylY - 1.1 * k)); }
        }
        ctx.strokeStyle = '#8a8c90'; ctx.lineWidth = 1.3 * k; ctx.beginPath(); ctx.moveTo(cylX + cylW / 2, pY + 4 * k); ctx.lineTo(cylX + cylW / 2 + Math.sin(a) * 1.8 * k, cylY + cylH); ctx.stroke();
        const pg = ctx.createLinearGradient(cylX, 0, cylX + cylW, 0); pg.addColorStop(0, '#9aa0a4'); pg.addColorStop(0.5, '#e8ecee'); pg.addColorStop(1, '#6a7074');
        ctx.fillStyle = on ? pg : '#5a5c60'; ctx.beginPath(); ctx.roundRect(cylX + 0.8 * k, pY, cylW - 1.6 * k, 4 * k, k); ctx.fill();
      }
      ctx.restore();
      if (tripped) { ctx.strokeStyle = blink ? '#ff3020' : '#802010'; ctx.lineWidth = 1.5 * S0; ctx.strokeRect(bx0 - 2, by0 - 2, bw + 4, bh + 4); }
    }
    // fuel running along the injector rail, the manifold glowing with heat
    if (burning && detail) {
      const [a, b] = L.rail, [ax, ay] = P(...a), [bx, by] = P(...b);
      ctx.strokeStyle = 'rgba(255,176,48,0.95)'; ctx.lineWidth = 0.9 * S0; ctx.setLineDash([2 * S0, 3 * S0]); ctx.lineDashOffset = -t * 14 * S0;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
    }
    if (hot > 0.05) {
      const [a, b] = L.manifold, [ax, ay] = P(...a), [bx, by] = P(...b);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      ctx.strokeStyle = `rgba(255,${lerp(140, 60, hot)},30,${(0.6 * hot).toFixed(3)})`; ctx.lineWidth = 0.32 * M;
      if (hot > 0.5) { ctx.shadowColor = '#ff3010'; ctx.shadowBlur = 10 * S0 * (hot - 0.5) * 2; }
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      const [s0, s1, sy, sz] = L.silencer, [cx0, cy0] = P(s0, sy, sz), [cx1] = P(s1, sy, sz);
      ctx.strokeStyle = `rgba(255,${lerp(170, 90, hot)},60,${(0.35 * hot).toFixed(3)})`; ctx.lineWidth = 0.8 * M; ctx.shadowBlur = 0;
      ctx.beginPath(); ctx.moveTo(cx0, cy0); ctx.lineTo(cx1, cy0); ctx.stroke();
      ctx.restore();
    }
    // turbo and the alternator rotor, spinning
    {
      const [tx, ty] = P(...L.turbo), tr = 0.28 * M;
      ctx.save(); ctx.translate(tx, ty); ctx.rotate(phase * 3); ctx.strokeStyle = '#e0e4e8'; ctx.lineWidth = 0.8 * S0;
      for (let b = 0; b < 6; b++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(tr * 0.4, -tr * 0.2, tr * 0.75, 0); ctx.stroke(); }
      ctx.restore();
      const [rx, ry, , rr0] = L.rotor, [ux, uy] = P(rx, ry, L.rotor[2]), rr = rr0 * M;
      ctx.save(); ctx.translate(ux, uy); ctx.rotate(phase); ctx.strokeStyle = on ? '#c87a3a' : '#5a4030'; ctx.lineWidth = 1.3 * S0;
      for (let q = 0; q < 4; q++) { ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(-rr * 0.8, 0); ctx.lineTo(rr * 0.8, 0); ctx.stroke(); }
      ctx.restore();
      if (on) { ctx.fillStyle = `rgba(120,200,255,${(0.15 + 0.15 * Math.sin(t * 6)).toFixed(3)})`; ctx.beginPath(); ctx.arc(ux, uy, rr, 0, TAU); ctx.fill(); }
    }
    // the stack: rain-cap flap lifting with RPM, smoke following the throttle
    {
      const [sxm, sym, szm, srm] = L.stack, [sx, stkTop] = P(sxm, sym, szm), sw = srm * 2 * M, S = S0 * 1.2;
      const puffs = throttle === 'overdrive' ? 7 : throttle === 'eco' ? 3 : 5, smokeDark = throttle === 'overdrive' ? 0.55 : throttle === 'eco' ? 0 : 0.25;
      if (!e._scrubber) {
        const kick = (e._fgBackfire || 0) > 0 || (e._fgIgniteFx || 0) > 0;
        const lift = kick ? 1.45 : rpm > 0.02 ? Math.min(1.25, 0.3 + rpm * 0.7) + Math.sin(t * 31) * 0.1 * Math.min(1, rpm) : 0;
        ctx.save(); ctx.translate(sx + sw / 2, stkTop); ctx.rotate(-lift);
        const fg = ctx.createLinearGradient(0, -1.6 * S, 0, 1.6 * S); fg.addColorStop(0, '#c8ccd0'); fg.addColorStop(0.4, '#8a9094'); fg.addColorStop(1, '#4a4e52');
        ctx.fillStyle = fg; ctx.strokeStyle = '#24272a'; ctx.lineWidth = 0.6 * S; ctx.beginPath(); ctx.roundRect(-sw, -1.4 * S, sw, 2.8 * S, 1 * S); ctx.fill(); ctx.stroke();
        ctx.restore();
        if (detail && burning) for (let q = 0; q < puffs; q++) {
          const pt = (t * 0.6 * Math.max(0.6, rpm) + q / puffs) % 1, g0 = lerp(140, 40, smokeDark);
          ctx.fillStyle = `rgba(${g0},${g0 - 6},${g0 - 14},${((1 - pt) * 0.5).toFixed(3)})`;
          ctx.beginPath(); ctx.arc(sx + Math.sin(pt * 3 + q) * 3 * S + pt * 10 * S, stkTop - 2 * S - pt * 32 * S, (3.5 + pt * 10) * S, 0, TAU); ctx.fill();
        }
        if (detail && cranking) for (let q = 0; q < 2; q++) { const pt = (t * 1.8 + q * 0.5) % 1; ctx.fillStyle = `rgba(138,132,120,${((1 - pt) * 0.3).toFixed(3)})`; ctx.beginPath(); ctx.arc(sx + pt * 3 * S, stkTop - pt * 18 * S, (2 + pt * 5) * S, 0, TAU); ctx.fill(); }
        if ((e._fgIgniteFx || 0) > 0) { const q = 1 - e._fgIgniteFx / 1.2; for (let j = 0; j < 3; j++) { ctx.fillStyle = `rgba(${j === 1 ? '34,30,24' : '20,18,16'},${((1 - q) * 0.75).toFixed(3)})`; ctx.beginPath(); ctx.arc(sx + (j - 1) * 5 * S * q, stkTop - q * (26 + j * 8) * S, (6 + q * (16 + j * 4)) * S, 0, TAU); ctx.fill(); } }
        if ((e._fgBackfire || 0) > 0) {
          const q = e._fgBackfire / 0.4, fh = (14 + 14 * q) * S;
          ctx.save(); ctx.globalAlpha = Math.min(1, q * 1.4);
          const fl = ctx.createLinearGradient(sx, stkTop, sx, stkTop - fh); fl.addColorStop(0, '#fff0a0'); fl.addColorStop(0.4, '#ff9020'); fl.addColorStop(1, 'rgba(255,40,0,0)');
          ctx.fillStyle = fl; ctx.beginPath(); ctx.moveTo(sx - 4.5 * S, stkTop - S); ctx.quadraticCurveTo(sx - 6 * S, stkTop - fh * 0.6, sx, stkTop - fh); ctx.quadraticCurveTo(sx + 6 * S, stkTop - fh * 0.6, sx + 4.5 * S, stkTop - S); ctx.fill();
          ctx.restore();
        }
      } else if (burning && detail && typeof _scrubberVapour === 'function') {
        const [vx, vy] = P(...L.scrubTop); _scrubberVapour(vx, vy, S0, t, puffs, 0.9);
      }
    }
    // steam off an overheating block, sparks off the transformer bushings
    if (detail && (heat > 0.85 || tripped)) {
      const amt = tripped ? 1 : (heat - 0.85) / 0.15;
      for (let q = 0; q < 4; q++) {
        const st = (t * 0.45 + q * 0.25) % 1, [x, y] = P(-3.0 + q * 1.2, -0.2, 2.8);
        ctx.fillStyle = `rgba(238,238,232,${((1 - st) * 0.4 * amt).toFixed(3)})`; ctx.beginPath(); ctx.arc(x + Math.sin(st * 5 + q) * 3 * S0, y - st * 24 * S0, (3 + st * 7) * S0, 0, TAU); ctx.fill();
      }
    }
    if (on && detail) L.bushings.forEach((b, q) => {
      if (Math.sin(t * 11 + q * 2.3) <= 0.93) return;
      const [x, y] = P(...b); ctx.strokeStyle = 'rgba(210,245,255,0.95)'; ctx.lineWidth = S0;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 3 * S0, y - 3 * S0); ctx.lineTo(x - S0, y - 6 * S0); ctx.stroke();
    });
  }
  if (Sp && !e._ghost) {
    const outW = Math.round((e.def && e.def.powerOutput) || 0);
    let label, labelCol;
    if (state === 'wrecked') { label = 'WRECKED'; labelCol = '#8a6a30'; }
    else if (critical) { label = `MELTDOWN ${MeltdownSystem.fmtGame(MeltdownSystem.timeLeft(e) || 0)}`; labelCol = blink ? '#ff4630' : '#ffbe3c'; }
    else if (tripped) { label = `OVERHEAT ${Math.ceil(e._fgTrip || 0)}s`; labelCol = blink ? '#ff4630' : '#ffbe3c'; }
    else if (cranking) { label = 'CRANKING' + '.'.repeat(1 + Math.floor(t * 3) % 3); labelCol = '#ffbe3c'; }
    else if (on) { label = `DIESEL GEN  ${formatPower(outW)}`; labelCol = accent; }
    else if (state === 'nogrid') { label = 'NO GRID'; labelCol = '#8a6a30'; }
    else { label = 'NO FUEL'; labelCol = '#8a6a30'; }
    _wfPlate(label, px + W * 0.5, py + H * 0.955, Sp2, labelCol, on || tripped || cranking);
  }
  ctx.restore();
  if (Ap) drawNetworkHighlight(e, px, py, t);
}
// The genset console: tach with its red band and RPM, heat bar, throttle
// mode, fuel %, e-stop, run/crank/fault LEDs, laid out to fit (pw x ph).
function _fgPanel(x, y, pw, ph, s, t) {
  const TAU = Math.PI * 2, k = Math.min(pw / 25, ph / 84);
  const cx = x + pw / 2;
  ctx.fillStyle = '#0a0e0c'; ctx.beginPath(); ctx.roundRect(x, y, pw, ph, 2 * k); ctx.fill();
  const tY = y + 14 * k, tR = 9 * k, A0 = Math.PI * 0.8, A1 = Math.PI * 2.2;
  const angOf = v => A0 + Math.min(1, Math.max(0, v / 1.5)) * (A1 - A0);
  ctx.fillStyle = '#f0ece0'; ctx.beginPath(); ctx.arc(cx, tY, tR + 2 * k, 0, TAU); ctx.fill();
  ctx.lineWidth = 2 * k;
  ctx.strokeStyle = '#3a8a40'; ctx.beginPath(); ctx.arc(cx, tY, tR, A0, angOf(1.2)); ctx.stroke();
  ctx.strokeStyle = '#c02010'; ctx.beginPath(); ctx.arc(cx, tY, tR, angOf(1.2), A1); ctx.stroke();
  const na = angOf(s.rpm + (s.rpm > 0.05 ? Math.sin(t * 37) * 0.012 * s.rpm : 0));
  ctx.strokeStyle = s.rpm > 1.2 ? '#ff2010' : '#1a1a1a'; ctx.lineWidth = 1.2 * k;
  ctx.beginPath(); ctx.moveTo(cx, tY); ctx.lineTo(cx + Math.cos(na) * tR * 0.9, tY + Math.sin(na) * tR * 0.9); ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (s.detail) { ctx.fillStyle = 'rgba(60,220,80,0.8)'; ctx.font = `${Math.max(3, 5 * k)}px Courier New`; ctx.fillText(`${Math.round(s.rpm * 1800)}`, cx, tY + tR + 6 * k); }
  const hbX = x + 3 * k, hbY = y + 32 * k, hbW = pw - 6 * k, hbH = 4 * k;
  ctx.fillStyle = '#070a06'; ctx.fillRect(hbX, hbY, hbW, hbH);
  ctx.fillStyle = s.heat > 0.9 ? (s.blink ? '#ff3020' : '#801810') : s.heat > 0.7 ? '#e0a020' : '#40c040'; ctx.fillRect(hbX, hbY, hbW * Math.min(1, s.heat), hbH);
  const modeDef = EntityDefs[T.FUELGEN].throttleModes[s.throttle];
  ctx.fillStyle = modeDef ? modeDef.color : s.accent; ctx.font = `bold ${Math.max(3, 6.5 * k)}px Courier New`;
  ctx.fillText(s.throttle === 'overdrive' ? 'OVRD' : s.throttle === 'eco' ? 'ECO' : 'NORM', cx, y + 45 * k);
  ctx.fillStyle = s.fuelPct < 0.2 ? '#e83020' : '#30e840'; ctx.font = `bold ${Math.max(3, 5.5 * k)}px Courier New`;
  ctx.fillText(`F${Math.round(s.fuelPct * 100)}%`, cx, y + 55 * k);
  ctx.fillStyle = '#e8b820'; ctx.beginPath(); ctx.arc(cx, y + 66 * k, 4 * k, 0, TAU); ctx.fill();
  ctx.fillStyle = s.tripped && s.blink ? '#ff4030' : '#c41c12'; ctx.beginPath(); ctx.arc(cx, y + 66 * k, 2.7 * k, 0, TAU); ctx.fill();
  [[x + pw * 0.2, s.burning, '#20ff20', '#0a1a08'], [x + pw * 0.5, s.cranking && s.blink, '#ffb010', '#1a0e04'], [x + pw * 0.8, (s.tripped || s.heat > 0.9) && s.blink, '#ff3020', '#1a0604']]
    .forEach(([lx, lit, col, dim]) => { ctx.fillStyle = lit ? col : dim; ctx.beginPath(); ctx.arc(lx, y + ph - 6 * k, 2.3 * k, 0, TAU); ctx.fill(); });
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
}
// The genset's FUEL IN spool on the left face and its ground tag (as the
// painted renderer: red lamp with no pipe, amber once piped, green flowing).
function _fgSpool(e, px, py, w, h, S, t, burning, detail) {
  const TAU = Math.PI * 2, stubY = py + TILE * 3 + TILE / 2, inRow = Math.floor((e.height || 6) / 2);
  const ip = !e._ghost && GridManager.inBounds(e.col - 1, e.row + inRow) ? GridManager.getEntity(e.col - 1, e.row + inRow) : null;
  const piped = !!ip && (ip.type === T.PIPE || ip.type === T.UNDERGNDPIPE || !!ip._underPipe);
  const L = 16 * S;
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(px + 2 * S, stubY - 2 * S, L, 9 * S);
  const spg = ctx.createLinearGradient(0, stubY - 4.5 * S, 0, stubY + 4.5 * S);
  spg.addColorStop(0, '#9a948a'); spg.addColorStop(0.35, '#6a645a'); spg.addColorStop(1, '#221e1a');
  ctx.fillStyle = spg; ctx.fillRect(px, stubY - 4.5 * S, L, 9 * S);
  ctx.fillStyle = '#ffb040'; ctx.fillRect(px + L * 0.62, stubY - 4.5 * S, 2.5 * S, 9 * S);
  if (burning && detail) {
    ctx.fillStyle = 'rgba(255,220,140,0.9)';
    for (let q = 0; q < 2; q++) { const cx = px + 4 * S + ((t * 0.9 + q / 2) % 1) * (L - 8 * S); ctx.beginPath(); ctx.moveTo(cx - 1.6 * S, stubY - 2.4 * S); ctx.lineTo(cx + 1.6 * S, stubY); ctx.lineTo(cx - 1.6 * S, stubY + 2.4 * S); ctx.closePath(); ctx.fill(); }
  }
  for (const fx of [px, px + L - 3 * S]) {
    ctx.fillStyle = '#3a3630'; ctx.strokeStyle = '#141210'; ctx.lineWidth = S; ctx.beginPath(); ctx.roundRect(fx, stubY - 7 * S, 3 * S, 14 * S, S); ctx.fill(); ctx.stroke();
  }
  ctx.save(); ctx.translate(px + L * 0.36, stubY); ctx.rotate(burning ? t * 2.2 : 0.4);
  ctx.strokeStyle = '#141210'; ctx.lineWidth = 2.2 * S; ctx.beginPath(); ctx.arc(0, 0, 4 * S, 0, TAU); ctx.stroke();
  ctx.strokeStyle = '#ffb040'; ctx.lineWidth = 1.3 * S; ctx.beginPath(); ctx.arc(0, 0, 4 * S, 0, TAU); ctx.stroke();
  ctx.lineWidth = 0.9 * S; for (let q = 0; q < 3; q++) { const a = q * TAU / 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 4 * S, Math.sin(a) * 4 * S); ctx.stroke(); }
  ctx.restore();
  if (!e._ghost) {
    const lamp = burning ? '#40e070' : piped ? '#ffb020' : (Math.sin(t * 4) > 0 ? '#e03020' : '#601810'), lx = px + L * 0.78, ly = stubY - 8 * S;
    ctx.fillStyle = '#1a1814'; ctx.beginPath(); ctx.arc(lx, ly, 2.4 * S, 0, TAU); ctx.fill();
    ctx.fillStyle = lamp; ctx.beginPath(); ctx.arc(lx, ly, 1.6 * S, 0, TAU); ctx.fill();
  }
  ctx.font = `bold ${Math.max(5, 6 * S)}px Courier New`;
  const label = 'FUEL IN', ph = 9 * S, pw = ctx.measureText(label).width + 8 * S, x0 = px + 4 * S, ly = stubY + 14 * S;
  ctx.fillStyle = 'rgba(12,10,6,0.85)'; ctx.strokeStyle = burning ? '#ffb040' : '#3a3020'; ctx.lineWidth = 0.8 * S;
  ctx.beginPath(); ctx.roundRect(x0, ly - ph / 2, pw, ph, 1.5 * S); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffb040'; ctx.fillRect(x0 + 2 * S, ly - ph / 2 + 2 * S, 2 * S, ph - 4 * S);
  ctx.fillStyle = burning ? '#f0e0c0' : 'rgba(170,150,110,0.85)'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x0 + 5.5 * S, ly + 0.4 * S); ctx.textBaseline = 'alphabetic';
}

function _refArt(e, px, py, t) {
  const Sp = SplitPhase.wantStatic(), Ap = SplitPhase.wantOver();
  const L = FUEL_LAYOUT.ref, def = EntityDefs[T.REFINERY];
  const W = (e.width || def.width) * TILE, H = (e.height || def.height) * TILE;
  const F = _cwFrame(L, px + W / 2, py + H / 2, 1, 1), { P, M } = F, S = TILE / 40, TAU = Math.PI * 2;
  const powered = e.powered, status = e._refStatus || 'offline', running = powered && status === 'running';
  const flaring = running && !(e._lpgFlareRate === 0 && (e._lpgRate || 0) > 0);
  const fuelFill = Math.min(1, (e._fuelOil || 0) / (def.fuelCapacity || 400)), sludge = Math.min(1, (e._sludgeWaste || 0) / 100);
  ctx.save();
  if (Sp) {
    F.draw(CoalWaterArt.get('ref_base'));
    // the floating roof riding the fuel level, seen down the tank's open top
    const [tx, ty, tr, th] = L.tank, [ox, oy] = P(tx, ty, th);
    ctx.save(); ctx.beginPath(); ctx.arc(ox, oy, (tr - 0.05) * M, 0, TAU); ctx.clip();
    F.draw(CoalWaterArt.get('ref_roof'), 0, -fuelFill * L.roofTravel * _CW_TAN * M);
    ctx.restore();
    // sludge level tag
    const [x0, x1, y0, y1, z] = L.pit, [lx, ly] = P((x0 + x1) / 2, y1, z + 0.5);
    ctx.fillStyle = sludge >= 1 ? '#ff5030' : (powered ? '#d0b080' : '#6a5a40');
    ctx.font = `bold ${Math.max(4, 4.5 * S)}px Arial, sans-serif`; ctx.textAlign = 'center';
    ctx.fillText(`SLUDGE ${Math.round(sludge * 100)}%`, lx, ly - 2 * S); ctx.textAlign = 'left';
    _refStubs(e, px, py, W, H, S, t);
    const statusText = e._decommissioned ? 'DECOMMISSIONED' : ({ running: `REFINERY ${Math.round(fuelFill * 100)}%`, no_crude: 'NO CRUDE', full: 'FUEL FULL', waste_full: 'SLUDGE FULL', offline: 'OFFLINE' }[status] || 'OFFLINE');
    const statusColor = { running: '#ffa030', no_crude: '#ff7040', full: '#ff9020', waste_full: '#ff3030', offline: '#8a7a50' }[status] || '#8a7a50';
    _wfPlate(statusText, px + W * 0.66, py + H * 0.035, S, statusColor, powered);
  }
  if (Ap) {
    // burners glowing in the heater's ports, its stack, the column venting
    L.burners.forEach((b, i) => {
      const [x, y] = P(...b);
      if (!running) { ctx.fillStyle = 'rgba(40,24,12,0.8)'; ctx.fillRect(x - 3 * S, y - 1.6 * S, 6 * S, 3.2 * S); return; }
      const f = 0.75 + 0.25 * Math.sin(t * 9 + i * 1.7), g = ctx.createRadialGradient(x, y, 0, x, y, 8 * S);
      g.addColorStop(0, `rgba(255,220,120,${f.toFixed(3)})`); g.addColorStop(0.4, `rgba(255,120,30,${(0.6 * f).toFixed(3)})`); g.addColorStop(1, 'rgba(255,80,10,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 8 * S, y - 8 * S, 16 * S, 16 * S);
    });
    // the heater stack: smoke, or with a scrubber fitted, a duct over to the
    // absorber tower in the open ground north-west of the heater and white
    // vapour off its top (the rendered plant used to leave the scrubber out)
    { const [x, y] = P(...L.heaterStack);
      if (e._scrubber) {
        const scR = 10 * S, scX = px + W * 0.215, scTop = py + H * 0.12, scBase = py + H * 0.40, dY = Math.min(y - 4 * S, scTop + (scBase - scTop) * 0.25);
        _scrubberDuct([[x, y], [x, dY], [scX + scR - 1 * S, dY]], S, t, running);
        _scrubberTower(scX, scTop, scBase, scR, S, t, running, -1);
        if (running && Camera.zoom > 0.45) _scrubberVapour(scX, scTop - 4 * S, S, t, 4, 0.8);
      } else _wfSmoke(x, y, S * 0.8, t, '90,84,78', running, 0.45); }
    { const [x, y] = P(...L.colTop); _wfSmoke(x, y, S * 0.5, t + 1.3, '235,238,240', running, 0.3); }
    // the flare: tall while flaring, a pilot otherwise
    {
      const [fx, fy] = P(...L.flare), big = flaring ? 1 : powered ? 0.25 : 0;
      if (big > 0) {
        const fh = (10 + 22 * big + 3 * Math.sin(t * 13)) * S, fw = (3 + 5 * big) * S, sway = Math.sin(t * 2.3) * 3 * S * big;
        if (big >= 1) { const g = ctx.createRadialGradient(fx, fy - fh * 0.4, 0, fx, fy - fh * 0.4, fh); g.addColorStop(0, 'rgba(255,170,60,0.28)'); g.addColorStop(1, 'rgba(255,120,30,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(fx, fy - fh * 0.4, fh, 0, TAU); ctx.fill(); }
        const fl = ctx.createLinearGradient(fx, fy, fx, fy - fh); fl.addColorStop(0, '#fff4c0'); fl.addColorStop(0.35, '#ffb030'); fl.addColorStop(0.75, 'rgba(255,90,20,0.8)'); fl.addColorStop(1, 'rgba(255,60,10,0)');
        ctx.fillStyle = fl; ctx.beginPath(); ctx.moveTo(fx - fw, fy); ctx.quadraticCurveTo(fx - fw * 1.3 + sway, fy - fh * 0.55, fx + sway * 1.6, fy - fh); ctx.quadraticCurveTo(fx + fw * 1.3 + sway, fy - fh * 0.55, fx + fw, fy); ctx.fill();
        if (big >= 1) _wfSmoke(fx + sway * 1.6, fy - fh, S * 0.9, t, '70,66,62', true, 0.35);
      }
    }
    // fin fans
    for (const [x, y, z, r] of L.fans) {
      const [fx, fy] = P(x, y, z), a = powered ? t * (running ? 10 : 4) : 0.4, rr = r * M * 0.95;
      ctx.strokeStyle = 'rgba(60,66,72,0.95)'; ctx.lineWidth = 1.5 * S; ctx.beginPath();
      for (let b = 0; b < 4; b++) { const q = a + b * TAU / 4; ctx.moveTo(fx, fy); ctx.lineTo(fx + Math.cos(q) * rr, fy + Math.sin(q) * rr); }
      ctx.stroke();
    }
    // sludge bubbling in the pit
    if (sludge > 0.02) {
      const [x0, x1, y0, y1, z] = L.pit;
      for (let q = 0; q < 5; q++) {
        const ph = (t * (0.5 + 0.4 * sludge) + q * 0.37) % 1, hx = x0 + (x1 - x0) * ((q * 0.61 + 0.13) % 1), hy = y0 + (y1 - y0) * ((q * 0.37 + 0.29) % 1);
        const [bx, by] = P(hx, hy, z);
        ctx.strokeStyle = `rgba(120,100,70,${((1 - ph) * 0.7).toFixed(3)})`; ctx.lineWidth = 0.8 * S;
        ctx.beginPath(); ctx.arc(bx, by, (0.6 + ph * 2.2) * S, 0, TAU); ctx.stroke();
      }
    }
  }
  ctx.restore();
}

const _SB_HEAP_LEVELS = 24;   // sb_heap_<side>_<0..23> (scripts/render_fuel.py)
const _sbHeapCache = new Map();
function _sbHeap(side, level, mat, col) {
  const key = side + '|' + level + '|' + mat;
  let cv = _sbHeapCache.get(key);
  if (cv) return cv;
  const im = CoalWaterArt.get('sb_heap_' + side + '_' + level);
  if (!im || !im.complete || !im.naturalWidth) return null;
  cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight;
  const g = cv.getContext('2d');
  g.drawImage(im, 0, 0);
  // the material's colour lifted, so the grey heap's lumps and shading survive
  // the multiply instead of going near black (coal especially)
  const h = col.replace('#', ''), lift = [0, 2, 4].map(i => Math.min(255, Math.round(parseInt(h.slice(i, i + 2), 16) * 1.55 + 28)));
  g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgb(${lift.join(',')})`; g.fillRect(0, 0, cv.width, cv.height);
  g.globalCompositeOperation = 'destination-in'; g.drawImage(im, 0, 0);
  _sbHeapCache.set(key, cv);
  return cv;
}
const _SB_MAT = { coal: '#4a4c58', uranium: '#5ac070', sulfur: '#f0d040', lithium: '#c8dce6', compound: '#9a80d0', rods: '#7ab050', pellets: '#50b8c8', he3pellets: '#a888d8', recovered: '#8a9670', plutonium: '#a0a6b4', mox: '#5aa8a0' };
const _SB_GLOW = { uranium: '80,255,130', rods: '160,255,96', pellets: '112,240,255', he3pellets: '200,144,255', plutonium: '255,154,80', mox: '112,232,208' };
// Lumps of a material on a belt along a path: irregular, shaded, with a
// highlight on the lit side, in the material's colour.
function _beltLumps(P, path, t, speed, n, S, seed, col) {
  const h = col.replace('#', ''), c = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
  const dark = `rgb(${c.map(v => Math.round(v * 0.55)).join(',')})`, lit = `rgb(${c.map(v => Math.min(255, Math.round(v * 1.35 + 40))).join(',')})`;
  for (let k = 0; k < n; k++) {
    const f = (t * speed + k / n + ((k * 0.37) % 0.05)) % 1, [x, y] = _cwAlong(P, path, f);
    const v = Math.sin((k + seed) * 12.9898) * 43758.5, j = v - Math.floor(v), r = (1.8 + 1.2 * j) * S, ox = (j - 0.5) * 3.2 * S;
    ctx.fillStyle = dark; ctx.beginPath();
    for (let q = 0; q < 6; q++) { const a = q * 1.047 + j * 3, rr = r * (0.72 + 0.32 * Math.sin(q * 2.1 + k)); if (q) ctx.lineTo(x + ox + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.85); else ctx.moveTo(x + ox + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.85); }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x + ox - r * 0.15, y - r * 0.15, r * 0.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = lit; ctx.fillRect(x + ox - r * 0.5, y - r * 0.55, r * 0.45, r * 0.3);
  }
}
// A stream of lumps falling from (x, y0) down to y1, spreading a little.
function _beltPour(x, y0, y1, t, n, S, col) {
  const h = col.replace('#', ''), c = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
  for (let k = 0; k < n; k++) {
    const f = (t * 1.6 + k / n) % 1, r = (1.5 + 0.9 * ((k * 0.61) % 1)) * S;
    const xx = x + Math.sin(k * 5.3 + t * 2) * 1.6 * S * f, yy = y0 + (y1 - y0) * f * f;
    ctx.fillStyle = `rgb(${c.map(v => Math.round(v * 0.6)).join(',')})`; ctx.fillRect(xx - r / 2, yy - r / 2, r, r);
    ctx.fillStyle = `rgb(${c.map(v => Math.min(255, Math.round(v * 1.3 + 40))).join(',')})`; ctx.fillRect(xx - r / 2, yy - r / 2, r * 0.45, r * 0.35);
  }
  ctx.fillStyle = `rgba(${c.join(',')},0.18)`; ctx.beginPath(); ctx.ellipse(x, y1, 4 * S, 1.6 * S, 0, 0, Math.PI * 2); ctx.fill();   // dust where it lands
}
function _sbArt(e, px, py, t) {
  const Sp = SplitPhase.wantStatic(), Ap = SplitPhase.wantOver();
  const side = ((e._rotation || 0) % 2) === 1 ? 1 : 0, L = FUEL_LAYOUT['sb' + side];
  const W = (e.width || 5) * TILE, H = (e.height || 5) * TILE;
  const F = _cwFrame(L, px + W / 2, py + H / 2, 1, 1), { P, M } = F, S = TILE / 40, TAU = Math.PI * 2, u = Math.min(W, H) / 200;
  const cap = typeof SolidStorageSystem !== 'undefined' ? SolidStorageSystem.CAPACITY : 1000;
  const stored = e._stored || 0, fill = Math.max(0, Math.min(1, stored / cap));
  const online = !e._lightningDamaged, filling = online && (e._inRate || 0) > 0.3, draining = online && !!e._pushing;
  const mat = e._solidType || 'coal', dark = DayNight.darkness();
  ctx.save();
  if (Sp) {
    F.draw(CoalWaterArt.get('sb_base_' + side));
    // the heap, seen over the rim, in the stored material's colour
    if (stored > 0) {
      // 24 rendered levels (a heap under the chute first, then spreading,
      // then rising), the two either side of the fill crossfaded so the
      // heap grows smoothly instead of popping from size to size (Pierce,
      // 2026-12-01). The renders hold the bin out, so the guard rail and
      // near wall stay in front of the heap.
      const col = _SB_MAT[mat] || _SB_MAT.coal, pos = fill * (_SB_HEAP_LEVELS - 1);
      const k0 = Math.min(_SB_HEAP_LEVELS - 1, Math.floor(pos)), k1 = Math.min(_SB_HEAP_LEVELS - 1, k0 + 1), a1 = pos - k0;
      const im = _sbHeap(side, k0, mat, col), im1 = k1 !== k0 && a1 > 0.02 ? _sbHeap(side, k1, mat, col) : null;
      if (im) {
        const B = L.B, [ax, ay] = P(-B + 0.1, B - 0.1, L.BH + 1.4), [bx, by] = P(B - 0.1, -B + 0.1, L.BH);
        ctx.save(); ctx.beginPath(); ctx.rect(ax, ay, bx - ax, by - ay); ctx.clip();
        const gl = _SB_GLOW[mat];
        const lay = (img, a) => {
          ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a; ctx.drawImage(img, F.fx, F.fy, F.fw, F.fh);
          if (gl && dark > 0.2) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35 * dark * a; ctx.drawImage(img, F.fx, F.fy, F.fw, F.fh); }   // the heap itself glows, not the whole bin
        };
        lay(im, 1);
        if (im1) lay(im1, a1);
        ctx.restore();
      }
    }
    if (e._lightningDamaged) { const B = L.B, [ax, ay] = P(-B, B, L.BH), [bx, by] = P(B, -B, 0); ctx.fillStyle = 'rgba(20,10,6,0.4)'; ctx.fillRect(ax, ay, bx - ax, by - ay); }
    // level gauge on the front wall
    const [gx, gy, z0, z1] = L.gauge, [lx0, ly1] = P(gx, gy, z0 + (z1 - z0) * fill), [, ly0] = P(gx, gy, z0);
    ctx.fillStyle = fill > 0.9 ? '#ff6040' : fill > 0.6 ? '#e8b030' : '#60c060'; ctx.fillRect(lx0 - 0.12 * M, ly1, 0.24 * M, ly0 - ly1);
    // ports: steel-framed belt stubs (as the painted bin), IN and OUT tags
    const cy = py + H / 2, flip = side === 1;
    if (_portReady()) {
      const tint = _SB_MAT[mat] || '#9aa0b0';
      _portBeltArt(flip ? { face: 'right', x: px + W, y: cy, dx: 1, dy: 0 } : { face: 'left', x: px, y: cy, dx: -1, dy: 0 }, u, t, { belt: tint, on: filling, out: false });
      _portBeltArt(flip ? { face: 'left', x: px, y: cy, dx: -1, dy: 0 } : { face: 'right', x: px + W, y: cy, dx: 1, dy: 0 }, u, t, { belt: tint, on: draining, out: true });
    } else {
    _sbBeltStub(flip ? px + W - 14 * u : px - 8 * u, 22 * u, cy, flip ? -1 : 1, filling, u, t, _SB_MAT[mat] || '#666b7c');
    _sbBeltStub(flip ? px - 8 * u : px + W - 16 * u, 24 * u, cy, flip ? -1 : 1, draining, u, t, _SB_MAT[mat] || '#666b7c');
    }
    ctx.font = `bold ${Math.max(4, Math.round(5.5 * u))}px Arial, sans-serif`; ctx.textBaseline = 'middle';
    ctx.fillStyle = filling ? 'rgba(220,170,90,0.95)' : 'rgba(150,120,80,0.8)'; ctx.textAlign = flip ? 'right' : 'left';
    ctx.fillText('IN', flip ? px + W - 2 * u : px + 2 * u, cy + 12 * u);
    ctx.fillStyle = draining ? 'rgba(220,170,90,0.95)' : 'rgba(150,120,80,0.8)'; ctx.textAlign = flip ? 'left' : 'right';
    ctx.fillText('OUT', flip ? px + 2 * u : px + W - 2 * u, cy + 14 * u);
    if (!e._ghost) {
      const label = !online ? 'OFFLINE' : stored <= 0 ? 'EMPTY' : `${Math.round(fill * 100)}%`;
      ctx.font = `bold ${Math.max(5, Math.round(8 * u))}px Arial, sans-serif`;
      const tw = ctx.measureText(label).width + 8 * u;
      ctx.fillStyle = !online ? 'rgba(120,20,16,0.85)' : 'rgba(20,18,14,0.75)'; ctx.beginPath(); ctx.roundRect(px + 4 * u, py + 2 * u, tw, 12 * u, 2 * u); ctx.fill();
      ctx.textAlign = 'left'; ctx.fillStyle = !online ? '#ffb0a0' : fill > 0.9 ? '#ff9070' : '#e8c070'; ctx.fillText(label, px + 8 * u, py + 8.5 * u);
    }
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  }
  if (Ap) {
    // (no lumps riding the feed belt or the feeder: the heap growing and the
    // dock chevrons running say it is filling or emptying)
    // beacon: amber flash when full, steady green while holding stock
    const full = fill >= 0.99, lit = online && (full ? Math.sin(t * 6) > 0 : true);
    const bc = !online ? '#3a2a20' : full ? (lit ? '#ffb020' : '#6a4a10') : (stored > 0 || filling ? '#50d060' : '#4a6a4a');
    const [bx, by] = P(...L.beacon); ctx.fillStyle = bc; ctx.beginPath(); ctx.arc(bx, by, 2 * S, 0, TAU); ctx.fill();
    if (online && lit && dark > 0.3) { const g = ctx.createRadialGradient(bx, by, 0, bx, by, 12 * S); g.addColorStop(0, full ? 'rgba(255,176,32,0.45)' : 'rgba(80,208,96,0.3)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(bx - 12 * S, by - 12 * S, 24 * S, 24 * S); }
  }
  ctx.restore();
}
// A steel-framed belt stub laid along x from x0 (len long), centred on cy:
// side rails, belt deck, rollers turning while it runs, cargo, an arrow.
function _sbBeltStub(x0, len, cy, dir, running, u, t, cargo) {
  const bw = 16 * u, y0 = cy - bw / 2, trim = '#e0b060';
  ctx.fillStyle = running ? trim : '#8a8a74'; ctx.fillRect(x0, y0 - 1.5 * u, len, 2 * u); ctx.fillRect(x0, y0 + bw - 0.5 * u, len, 2 * u);
  ctx.fillStyle = running ? '#2e3428' : '#44463c'; ctx.fillRect(x0, y0 + 0.5 * u, len, bw - u);
  ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, len, bw); ctx.clip();
  const step = 4 * u, ph = running ? ((t * 1.2) % 1) * step * dir : 0;
  ctx.strokeStyle = running ? 'rgba(210,220,190,0.45)' : 'rgba(160,160,140,0.35)'; ctx.lineWidth = 0.8 * u; ctx.beginPath();
  for (let x = x0 - step; x <= x0 + len + step; x += step) { ctx.moveTo(x + ph, y0 + u); ctx.lineTo(x + ph, y0 + bw - u); }
  ctx.stroke();
  if (running) for (let q = 0; q < 3; q++) {                // lumps of the material, not dots
    const f = (t * 0.6 + q / 3) % 1, x = dir > 0 ? x0 + f * len : x0 + len - f * len, r = (2 + (q % 2)) * u, y = cy + (q - 1) * 2.4 * u;
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath();
    for (let k = 0; k < 6; k++) { const a = k * 1.047 + q, rr = r * (0.75 + 0.3 * Math.sin(k * 2.1 + q)); if (k) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = cargo; ctx.beginPath(); ctx.arc(x - r * 0.15, y - r * 0.15, r * 0.62, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x - r * 0.5, y - r * 0.55, r * 0.45, r * 0.3);
  }
  ctx.restore();
  const ax = dir > 0 ? x0 + len - 4 * u : x0 + 4 * u;
  ctx.fillStyle = running ? trim : 'rgba(200,200,170,0.7)';
  ctx.beginPath(); ctx.moveTo(ax + dir * 2.5 * u, cy); ctx.lineTo(ax - dir * 1.5 * u, cy - 3 * u); ctx.lineTo(ax - dir * 1.5 * u, cy + 3 * u); ctx.closePath(); ctx.fill();
}

/* ── Advanced nuclear chain, rendered ────────────────────────────────────
   Spent Fuel Pool, Reprocessing Plant, Advanced Fuel Processing and the
   Advanced Reactor, built in Blender (scripts/render_advnuke.py, sharing the
   Hyperion / nuclear / coal scene and materials), authored 1:1 at their
   default footprints and rotation; a building turned or sized otherwise
   (old saves) keeps its painted art, as does anything drawn while the
   images load or image fills are off. ADVNUKE_LAYOUT is the script's
   an_layout.json (re-paste after a re-render): sprite rects [x0, x1, v0, v1]
   in metres from the footprint's centre (v = y + z·tan30, up the screen)
   and the anchors the live parts hang on. Live: everything that shows what
   the plant is doing (water, Cherenkov light, fill levels, cranes and
   bridges, fans, heat, smoke, readouts, lamps) and the ports. */
const ADVNUKE_LAYOUT = {"sfp": {"fans": [[-9.35, 5.55, 4.62, 1.25], [-9.35, 2.45, 4.62, 1.25]], "vent": [9.45, 0.0, 8.7], "panel": [[7.9, -6.5, 4.6], [11.0, -6.5, 4.6], [7.9, -5.1, 5.6]], "deck": 1.2, "basin": [-6.6, 6.8, -6.1, 6.1], "rack": [-6.6, 3.45, -6.1, 6.1, 0.5], "pit": [4.12, 6.8, -6.1, 6.1], "cart": [9.45, 3.0, 1.8], "monitors": [[-7.0, 7.1, 2.56], [7.2, 7.1, 2.56], [-7.0, -7.1, 2.56], [7.2, -7.1, 2.56]], "lamp": [11.0, 6.7, 6.1], "bridgeX": [-5.7, 5.9], "frame": [-12, 12, -8, 8], "rect": [-12.3, 15.581, -12.362, 13.15], "bridgeRect": [-1.1, 2.155, -8.506, 8.759]}, "rep": {"pool": [-14.43, -6.05, 4.48, 11.25, 2.0], "poolRacks": [[-13.424, 9.219], [-11.832, 9.219], [-10.24, 9.219], [-8.648, 9.219], [-7.056, 9.219], [-13.424, 6.376], [-11.832, 6.376], [-10.24, 6.376], [-8.648, 6.376], [-7.056, 6.376]], "dissolver": [-7.84, -1.43, 1.5, 1.05], "cols": [[-2.24, 5.98, 15.0, 0.62], [0.32, 5.98, 15.0, 0.62], [2.88, 5.98, 15.0, 0.62]], "settlers": [[-2.72, -1.43, 1.6, 0.78], [-1.44, -1.43, 1.6, 0.78], [-0.16, -1.43, 1.6, 0.78], [1.12, -1.43, 1.6, 0.78], [2.4, -1.43, 1.6, 0.78], [3.68, -1.43, 1.6, 0.78]], "melter": [12.16, 2.6, 2.85], "cans": [[7.39, -2.21, 1.82, 0.42], [8.658, -2.21, 1.82, 0.42], [9.926, -2.21, 1.82, 0.42], [11.194, -2.21, 1.82, 0.42], [12.462, -2.21, 1.82, 0.42], [13.73, -2.21, 1.82, 0.42]], "stack": [10.24, 9.36, 26.8, 0.9], "silo": [-7.68, -8.97, 6.3, 1.5], "gloves": [[0.613, -9.62, 1.35, 0.965], [2.178, -9.62, 1.35, 0.965], [3.742, -9.62, 1.35, 0.965], [5.307, -9.62, 1.35, 0.965]], "panel": [[8.5, -11.18, 5.2], [12.78, -11.18, 5.2], [8.5, -9.36, 6.4]], "frame": [-16, 16, -13, 13], "lamp": [15.4, 12.4, 0.4], "gauges": {"hlw": [14.24, 4.16, 2.7], "u": [-3.36, -6.76, 1.7], "pu": [6.56, -6.76, 1.7]}, "rect": [-16.3, 26.924, -26.454, 25.448]}, "mox": {"hoppers": [[-10, 8.19, 5.5, 1.3], [10, 8.19, 5.5, 1.3]], "mill": [0.0, 6.63, 1.9, 1.3], "press": [-7.85, -2.08, 2.6], "gloves": [[-4.2, -1.93, 1.85, 2.4], [-0.6, -1.93, 1.85, 2.4], [3.0, -1.93, 1.85, 2.4], [6.6, -1.93, 1.85, 2.4]], "kiln": [-6.55, 12.4, -7.8, 1.2, 0.5], "ogStack": [-10.45, -9.66, 7.9], "rods": [2.31, 6.21, -11.57, -10.01, 0.9], "panel": [[8.85, -11.36, 3.4], [13.59, -11.36, 3.4], [8.85, -9.032, 4.6]], "frame": [-15, 15, -13, 13], "lamp": [14.4, 12.4, 0.5], "rect": [-15.3, 18.425, -17.169, 17.919]}, "adv": {"valves": [[-17.9, 16, 5.2, 0.8], [-17.9, 2, 5.2, 0.8], [-17.9, -16, 5.2, 0.8]], "piers": [[3.835, 7.2, 10.65], [-2.4, 10.8, 10.65], [-8.635, 7.2, 10.65], [-8.635, 0.0, 10.65], [-2.4, -3.6, 10.65], [3.835, 0.0, 10.65]], "core": [-2.4, 3.6, 9.72, 7.2], "ihx": [[-12.792, 9.6, 8.0, 2.3, -11.362, 11.03, 8.7], [7.992, 9.6, 8.0, 2.3, 9.422, 11.03, 8.7], [-2.4, -8.4, 8.0, 2.3, -0.97, -6.97, 8.7]], "magazine": [-14.4, -4.4, 13.8, 18.2, 2.87], "dracs": [[-1.617, 16.4, 4.02, 0.82], [0.35, 16.4, 4.02, 0.82], [2.317, 16.4, 4.02, 0.82], [4.883, 16.4, 4.02, 0.82], [6.85, 16.4, 4.02, 0.82], [8.817, 16.4, 4.02, 0.82]], "sg": [[13.403, 15.716, 10.8, 1.55], [17.497, 15.716, 10.8, 1.55], [13.403, 9.284, 10.8, 1.55], [17.497, 9.284, 10.8, 1.55]], "sgHall": [11.0, 19.9, 5.8, 19.2, 7.0], "panel": [[11.5, -0.2, 6.2], [19.4, -0.2, 6.2], [11.5, 3.6, 8.4]], "casks": [[6.314, -15.456, 3.97, 0.6], [8.037, -15.456, 3.97, 0.6], [9.76, -15.456, 3.97, 0.6], [11.482, -15.456, 3.97, 0.6], [13.205, -15.456, 3.97, 0.6], [14.928, -15.456, 3.97, 0.6], [16.651, -15.456, 3.97, 0.6], [6.314, -17.768, 3.97, 0.6], [8.037, -17.768, 3.97, 0.6], [9.76, -17.768, 3.97, 0.6], [11.482, -17.768, 3.97, 0.6], [13.205, -17.768, 3.97, 0.6], [14.928, -17.768, 3.97, 0.6], [16.651, -17.768, 3.97, 0.6]], "graphite": [-14.1, -3.9, -16.7, -12.3, 1.87], "cryo": [1.0, -15.2, 5.6, 2.1], "stack": [9.2, -9.8, 29.5, 0.8], "frame": [-21, 21, -21, 21], "lamp": [20.4, 20.4, 0.4], "sgAv": [19.3, 18.6, 7.6], "craneX": [5.8, 18.0], "craneY": [-19.4, -12.6], "rect": [-21.3, 32.94, -35.711, 26.5], "craneRect": [-1.2, 3.348, -22.76, -8.725]}};
const AdvNukeArt = (() => {
  const ims = new Map();
  let failed = false;
  const NEED = { sfp: ['sfp_base', 'sfp_bridge', 'hyp_fan'], rep: ['rep_base'], mox: ['mox_base'], adv: ['adv_base', 'adv_crane', 'hyp_fan'] };
  function get(name) {
    if (failed) return null;
    let im = ims.get(name);
    if (!im) { im = new Image(); im.onerror = () => { failed = true; }; im.src = `img/${name}.png`; ims.set(name, im); }
    return im.complete && im.naturalWidth ? im : null;
  }
  return {
    get,
    ready(kind) {
      if (!ADVNUKE_LAYOUT || !ADVNUKE_LAYOUT[kind] || (typeof _imageFillsOff !== 'undefined' && _imageFillsOff)) return false;
      let ok = true;
      for (const n of NEED[kind]) if (!get(n)) ok = false;
      return ok;
    },
  };
})();
function _anOK(e, kind, w, h) {
  return (e._rotation || 0) === 0 && (e.width || w) === w && (e.height || h) === h && AdvNukeArt.ready(kind);
}
// Projection for a building centred in its footprint: P(x, y, z) in metres
// to world px, and draw(img, rect, dx, dy) to lay a sprite over its rect.
function _anFrame(e, px, py) {
  const W = (e.width || EntityDefs[e.type].width) * TILE, H = (e.height || EntityDefs[e.type].height) * TILE;
  const M = 20 * (TILE / 40), cx = px + W / 2, cy = py + H / 2, TN = Math.tan(Math.PI / 6);
  const P = (x, y, z = 0) => [cx + x * M, cy - (y + z * TN) * M];
  const draw = (im, rect, dx = 0, dy = 0) => { if (!im) return; const [x0, x1, v0, v1] = rect; ctx.drawImage(im, cx + (x0 + dx) * M, cy - (v1 + dy) * M, (x1 - x0) * M, (v1 - v0) * M); };
  return { W, H, M, P, draw };
}
// A fan's blades (Hyperion's hall fan sprite) turning in the ground plane.
function _anFan(F, x, y, z, r, ang) {
  const im = AdvNukeArt.get('hyp_fan'); if (!im) return;
  const [ax, ay] = F.P(x, y, z), k = r / 1.85 * F.M;
  ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang);
  ctx.drawImage(im, -2.2 * k, -2.2 * k, 4.4 * k, 4.4 * k); ctx.restore();
}
// Readout lines on a raked board: p0 bottom-left, p1 bottom-right, p2 top-left.
function _anBoard(F, pts, lines, S, glowRGB) {
  const [b0, b1, b2] = pts.map(p => F.P(...p)), x = b0[0], y = b2[1], w = b1[0] - b0[0], h = b0[1] - b2[1];
  if (glowRGB) { ctx.fillStyle = `rgba(${glowRGB},0.08)`; ctx.fillRect(x, y, w, h); }
  const fs = Math.max(3.5, Math.min(h / (lines.length + 0.5), w / 11));
  ctx.font = `bold ${fs.toFixed(1)}px Courier New`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  lines.forEach(([txt, col], i) => { ctx.fillStyle = col; ctx.fillText(txt, x + 2 * S, y + h * (i + 0.75) / (lines.length + 0.5)); });
  ctx.textBaseline = 'alphabetic';
}
// A soft round glow: the colour at alpha a in the middle, fading to nothing
// at r. Drawn from one cached blob per colour (alpha 1 to 0) at globalAlpha
// a: the same falloff as the radial gradient it replaced, without building
// a gradient (and the GPU its shader) for every glow every frame.
// cpu: a copy for a CPU canvas (ctxIsCpu: building measuring, icon
// thumbnails), where a GPU blob made every glow wait on a read-back.
const _anGlowBlobs = new Map();
const _anGlowPaint = (g, rgb) => {
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
};
// The first ANGLOW_PLACES colours have a place on the sprite sheet instead
// (SpriteSheet), so a row of lamps is one picture; any after that a blob each.
const ANGLOW_PLACES = 96, _anGlowAt = new Map();
function _anGlowPlace(rgb) {
  let s = _anGlowAt.get(rgb);
  if (s === undefined && _anGlowAt.size < ANGLOW_PLACES) _anGlowAt.set(rgb, s = SpriteSheet.put(128, 128, g => _anGlowPaint(g, rgb)));
  return s || null;
}
function _anGlowBlob(rgb, cpu) {
  const key = cpu ? rgb + '|cpu' : rgb;
  let c = _anGlowBlobs.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = c.height = 128;
    _anGlowPaint(cpu ? c.getContext('2d', { willReadFrequently: true }) : c.getContext('2d'), rgb);
    if (_anGlowBlobs.size > 256) _anGlowBlobs.clear();
    _anGlowBlobs.set(key, c);
  }
  return c;
}
function _anGlow(x, y, r, rgb, a) {
  if (a <= 0.005 || !(r > 0)) return;
  const ga = ctx.globalAlpha;
  ctx.globalAlpha = ga * Math.min(1, a);
  const cpu = ctxIsCpu(ctx), s = cpu ? null : _anGlowPlace(rgb);
  if (s) ctx.drawImage(s.cv, s.x, s.y, s.w, s.h, x - r, y - r, r * 2, r * 2);
  else ctx.drawImage(_anGlowBlob(rgb, cpu), x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = ga;
}

// ── Spent Fuel Pool ──
function _sfpArt(e, px, py, t) {
  const L = ADVNUKE_LAYOUT.sfp, def = EntityDefs[T.SPENTFUELPOOL], F = _anFrame(e, px, py), { P, M } = F;
  const on = e.powered, S = TILE / 40, cap = def.spentFuelCapacity || 400;
  const cooling = e._cooling || 0, ready = e._ready || 0, held = cooling + ready, fill = Math.min(1, held / cap);
  const accent = '#6ec8ff', DZ = L.deck;
  ctx.save();
  F.draw(AdvNukeArt.get('sfp_base'), L.rect);
  // The basin, seen through its opening in the deck.
  const [bx0, bx1, by0, by1] = L.basin, [ox0, oy0] = P(bx0, by1, DZ), [ox1, oy1] = P(bx1, by0, DZ);
  ctx.save(); ctx.beginPath(); ctx.rect(ox0, oy0, ox1 - ox0, oy1 - oy0); ctx.clip();
  // The rack is the fill gauge: cells light from the bottom row up, the
  // ones still on the cooling clock paler and brighter (as the painted pool).
  const [rx0, rx1, ry0, ry1, rz] = L.rack, NC = 10, NR = 10, cw = (rx1 - rx0) / NC, ch = (ry1 - ry0) / NR;
  const lit = Math.round(fill * NC * NR), hot = held > 0 ? Math.round((cooling / held) * lit) : 0;
  const gp = Math.ceil(Math.max(cw, ch) * M * 1.9), gH = _sfpGlowSprite(gp, true), gC = _sfpGlowSprite(gp, false);
  for (let i = 0; i < lit; i++) {
    const col = i % NC, up = Math.floor(i / NC), isHot = i >= lit - hot;
    const [cx, cy] = P(rx0 + (col + 0.5) * cw, ry0 + (up + 0.5) * ch, rz);
    const puls = on ? (isHot ? 0.75 + 0.25 * Math.sin(t * 3.4 + i * 0.7) : 0.5 + 0.1 * Math.sin(t * 1.5 + i * 0.4)) : 0.22;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = puls; ctx.drawImage(isHot ? gH : gC, cx - gp / 2, cy - gp / 2); ctx.restore();
    const aw = cw * M * 0.62, ah = ch * M * 0.62;
    ctx.fillStyle = isHot ? 'rgba(90,150,180,0.95)' : 'rgba(44,86,118,0.95)'; ctx.fillRect(cx - aw / 2, cy - ah / 2, aw, ah);
    ctx.strokeStyle = isHot ? 'rgba(210,244,255,0.8)' : 'rgba(120,190,235,0.6)'; ctx.lineWidth = 0.7 * S; ctx.strokeRect(cx - aw / 2, cy - ah / 2, aw, ah);
  }
  // The cask waiting in the pit.
  if (ready > 0) {
    const [qx0, qx1] = L.pit, [kx, ky] = P((qx0 + qx1) / 2, (by0 + by1) / 2, 0.4), kr = (qx1 - qx0) * 0.3 * M;
    ctx.fillStyle = '#3a4147'; ctx.strokeStyle = '#12171a'; ctx.lineWidth = 1.2 * S;
    ctx.beginPath(); ctx.arc(kx, ky, kr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#596268'; ctx.beginPath(); ctx.arc(kx, ky, kr * 0.62, 0, Math.PI * 2); ctx.stroke();
    if (on) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; _anGlow(kx, ky, kr * 1.9, '120,210,255', 0.16 + 0.07 * Math.sin(t * 1.8)); ctx.restore(); }
  }
  const [wx0, wy0] = P(bx0, by1, DZ - 0.25), [wx1, wy1] = P(bx1, by0, DZ - 0.25);
  BldWater.draw(ctx, 'rect', wx0, wy0, wx1 - wx0, wy1 - wy0, t, { depth: 0.35, a: 0.55, still: !on, glow: on ? '90,190,255' : null });
  ctx.restore();
  // The refuelling bridge: sweeps the basin while fuel comes in, parks otherwise.
  const moving = (e._intakeThisTick || 0) > 0;
  const dtB = Math.min(0.1, Math.max(0, t - (e._bridgeLastT ?? t))); e._bridgeLastT = t;
  const tgt = moving ? 0.5 - 0.5 * Math.cos(t * 0.45) : 0.32;
  e._bridgePos = (e._bridgePos ?? tgt) + (tgt - (e._bridgePos ?? tgt)) * Math.min(1, dtB * 2.5);
  const [bxa, bxb] = L.bridgeX;
  F.draw(AdvNukeArt.get('sfp_bridge'), L.bridgeRect, bxa + (bxb - bxa) * e._bridgePos);
  if (moving) { const [gx, gy] = P(bxa + (bxb - bxa) * e._bridgePos, 0.4, DZ + 1.9); ctx.fillStyle = `rgba(255,190,90,${(0.5 + 0.5 * Math.sin(t * 7)).toFixed(3)})`; ctx.beginPath(); ctx.arc(gx, gy, 2 * S, 0, Math.PI * 2); ctx.fill(); }
  // Decay heat boiling off fresh fuel.
  if (on && cooling > 0.01) {
    for (let q = 0; q < 4; q++) {
      const ph = (t * 0.45 + q / 4) % 1, [sx, sy] = P(rx0 + (rx1 - rx0) * (0.15 + 0.22 * q), ry1 - 2, DZ);
      ctx.globalAlpha = 0.16 * (1 - ph); ctx.fillStyle = '#dff2ff';
      ctx.beginPath(); ctx.ellipse(sx + Math.sin(t * 0.8 + q) * 5 * S, sy - ph * 16 * S, (5 + 7 * ph) * S, (3 + 5 * ph) * S, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // Cooler fans, the cart's cask, radiation monitors, readout, lamp, ports.
  L.fans.forEach(([x, y, z, r], q) => _anFan(F, x, y, z, r, on ? t * 6 + q : q));
  if (ready > 0) { const [kx, ky] = P(...L.cart); ctx.fillStyle = '#5a646a'; ctx.beginPath(); ctx.arc(kx, ky, 0.7 * M, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#e8c820'; ctx.beginPath(); ctx.arc(kx, ky, 0.2 * M, 0, Math.PI * 2); ctx.fill(); }
  L.monitors.forEach((m, q) => { const [mx, my] = P(...m), lt = on && Math.sin(t * 2 + q * 1.6) > -0.6; ctx.fillStyle = lt ? (cooling > 0.01 ? '#ffc040' : '#60e090') : '#2c3234'; ctx.beginPath(); ctx.arc(mx, my, 1.6 * S, 0, Math.PI * 2); ctx.fill(); });
  _anBoard(F, L.panel, [[`FILL ${Math.round(fill * 100).toString().padStart(3)}%`, on ? accent : '#ff5040'],
    [`COOL ${Math.round(cooling).toString().padStart(4)}`, cooling > 0.01 ? '#ffc040' : '#60a0a0'],
    [`RDY  ${Math.round(ready).toString().padStart(4)}`, ready > 0 ? '#60e090' : '#60a0a0']], S, on ? '110,200,255' : null);
  const st = SpentFuelPoolSystem.getStubs(e), W = F.W, H = F.H;
  _portBelt(_portAnchor(e, px, py, W, H, st.spentIn), S, t, { belt: '#d0e040', label: 'SPENT FUEL IN', on: !!e._hasSpentFuel, out: false });
  _portBelt(_portAnchor(e, px, py, W, H, st.spentOut), S, t, { belt: '#d0e040', label: 'COOLED FUEL OUT', on: !!e._outLinked && ready > 0, out: true });
  { const [lx, ly] = P(...L.lamp); _wfLamp(lx, ly, S, t, accent, on && ready > 0); }
  ctx.restore();
}

// ── Reprocessing Plant ──
function _repArt(e, px, py, t) {
  const L = ADVNUKE_LAYOUT.rep, def = EntityDefs[T.REPROCESSOR], F = _anFrame(e, px, py), { P, M } = F;
  const on = e.powered, active = !!e._running, S = TILE / 40;
  const accent = '#b070ff', plutColor = '#ff8a30', uColor = '#8ad860', hlwColor = '#ffd020';
  const plutFill = Math.min(1, (e._plutonium || 0) / (def.plutoniumCapacity || 100));
  const uFill = Math.min(1, (e._recovered || 0) / (def.recoveredCapacity || 200));
  const hlwFill = Math.min(1, (e._hlw || 0) / (def.hlwCapacity || 100));
  ctx.save();
  F.draw(AdvNukeArt.get('rep_base'), L.rect);
  // Reception pool: assemblies glowing under the water, the bridge crane.
  const [qx0, qx1, qy0, qy1, qz] = L.pool, [ax0, ay0] = P(qx0, qy1, qz), [ax1, ay1] = P(qx1, qy0, qz);
  ctx.save(); ctx.beginPath(); ctx.rect(ax0, ay0, ax1 - ax0, ay1 - ay0); ctx.clip();
  const n = e._hasSpentFuel ? 8 : 0;
  L.poolRacks.forEach(([x, y], i) => {
    if (i >= n) return;
    const [cx, cy] = P(x, y, 0.6), pl = on ? 0.6 + 0.3 * Math.sin(t * 2.3 + i) : 0.25;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; _anGlow(cx, cy, 1.6 * M, '120,200,255', 0.5 * pl); ctx.restore();
    ctx.fillStyle = `rgba(200,236,255,${(0.75 * pl).toFixed(3)})`; ctx.fillRect(cx - 0.45 * M, cy - 0.9 * M, 0.9 * M, 1.8 * M);
  });
  BldWater.draw(ctx, 'rect', ax0, ay0, ax1 - ax0, ay1 - ay0, t, { depth: 0.35, a: 0.6, still: !on, glow: on ? '90,190,255' : null });
  const cxr = qx0 + (qx1 - qx0) * (active ? 0.5 + 0.35 * Math.sin(t * 0.5) : 0.72);
  { const [bx, by0] = P(cxr, qy1, qz + 0.8), [, by1] = P(cxr, qy0, qz + 0.8);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(bx - 0.1 * M + 3 * S, by0, 0.4 * M, by1 - by0);
    const bg = ctx.createLinearGradient(bx - 0.2 * M, 0, bx + 0.2 * M, 0); bg.addColorStop(0, '#6a7278'); bg.addColorStop(0.45, '#e2e6ea'); bg.addColorStop(1, '#4a5258');
    ctx.fillStyle = bg; ctx.fillRect(bx - 0.2 * M, by0, 0.4 * M, by1 - by0);
    const hy = by0 + (by1 - by0) * (0.32 + (active ? 0.22 * Math.sin(t * 0.8) : 0.1));
    ctx.fillStyle = '#d5dbe0'; ctx.fillRect(bx - 0.35 * M, hy, 0.7 * M, 0.5 * M); }
  ctx.restore();
  // Dissolver turning, the pulsed columns' crowns, the mixer-settlers.
  if (active) {
    const [dx, dy, dz, dr] = L.dissolver, [cx, cy] = P(dx, dy, dz + dr);
    ctx.strokeStyle = 'rgba(30,34,40,0.6)'; ctx.lineWidth = 1.2 * S;
    for (let q = 0; q < 4; q++) { const o = ((t * 0.6 + q / 4) % 1 - 0.5) * 3.0 * M; ctx.beginPath(); ctx.moveTo(cx + o, cy - 0.3 * M); ctx.lineTo(cx + o, cy + 0.3 * M); ctx.stroke(); }
  }
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  L.cols.forEach(([x, y, z], q) => { const [cx, cy] = P(x, y, z + 0.6), b = active ? 0.45 + 0.35 * Math.sin(t * 3 + q * 2) : 0; _anGlow(cx, cy, 1.4 * M, '176,112,255', on ? 0.12 + 0.5 * b : 0); });
  L.settlers.forEach(([x, y, z, w], q) => { const [cx, cy] = P(x, y, z), mix = q % 2 === 0; if (!active) return; ctx.fillStyle = mix ? `rgba(220,210,120,${(0.3 + 0.2 * Math.sin(t * 4 + q)).toFixed(3)})` : 'rgba(176,112,255,0.35)'; ctx.fillRect(cx - w * M / 2, cy - 0.4 * M, w * M, 0.8 * M); });
  // the melter's heat, glovebox windows, the canisters filling with glass
  if (active) { const [mx, my] = P(...L.melter); _anGlow(mx, my, 1.6 * M, '255,140,60', 0.45 + 0.15 * Math.sin(t * 2.2)); }
  L.gloves.forEach(([x, y, z, w]) => { const [gx, gy] = P(x, y, z); ctx.fillStyle = active ? 'rgba(255,170,90,0.35)' : on ? 'rgba(120,200,180,0.18)' : 'rgba(0,0,0,0)'; ctx.fillRect(gx - w * M / 2, gy - 0.25 * M, w * M, 0.5 * M); });
  ctx.restore();
  const nLit = Math.round(hlwFill * L.cans.length);
  L.cans.forEach(([x, y, z, r], q) => { if (q >= nLit) return; const [cx, cy] = P(x, y, z); ctx.fillStyle = '#c8a828'; ctx.beginPath(); ctx.arc(cx, cy, r * M * 0.8, 0, Math.PI * 2); ctx.fill(); ctx.save(); ctx.globalCompositeOperation = 'lighter'; _anGlow(cx, cy, r * M * 2, '255,210,80', 0.35); ctx.restore(); });
  // Off-gas plume while the head end dissolves.
  { const [sx, sy] = P(L.stack[0], L.stack[1], L.stack[2]); _wfSmoke(sx, sy, S * 1.2, t, '232,236,240', active, 0.45); }
  // Gauges, control board, lamp, plate, ports.
  const gp = (k, f, c) => { const [gx, gy] = P(...L.gauges[k]); _wfGauge(gx, gy, 6 * S, 1.6 * M, S, f, c, on); };
  gp('hlw', hlwFill, hlwColor); gp('u', uFill, uColor); gp('pu', plutFill, plutColor);
  _anBoard(F, L.panel, [[active ? 'PUREX ON LINE' : on ? 'STANDBY' : 'NO POWER', active ? '#c8a0ff' : on ? '#ffc040' : '#ff5040'],
    [`Pu ${Math.round(plutFill * 100).toString().padStart(3)}%  U ${Math.round(uFill * 100).toString().padStart(3)}%`, '#a0e0a0'],
    [`HLW ${Math.round(hlwFill * 100).toString().padStart(3)}%`, hlwFill > 0.9 ? '#ff6040' : '#ffd060']], S, on ? '176,112,255' : null);
  const st = ReprocessingSystem.getStubs(e), W = F.W, H = F.H;
  const leaving = (linked, kind) => !!linked && typeof BeltCargo !== 'undefined' && BeltCargo.sinceOut(e, kind) < 1.5;
  _portBelt(_portAnchor(e, px, py, W, H, st.spentIn), S, t, { belt: '#d0e040', label: 'SPENT FUEL IN', on: !!e._hasSpentFuel, out: false });
  _portPipe(_portAnchor(e, px, py, W, H, st.waterIn), S, t, { fluid: '#40c0e0', label: 'WATER IN', on: !!e._waterConnected, out: false, flow: active });
  _portBelt(_portAnchor(e, px, py, W, H, st.plutoniumOut), S, t, { belt: plutColor, label: 'PLUTONIUM OUT', on: !!e._plutoniumConveyorOut, moving: leaving(e._plutoniumConveyorOut, 'plutonium'), out: true });
  _portBelt(_portAnchor(e, px, py, W, H, st.recoveredOut), S, t, { belt: uColor, label: 'RECOVERED U OUT', on: !!e._recoveredConveyorOut, moving: leaving(e._recoveredConveyorOut, 'recovered'), out: true });
  const status = !on ? 'OFFLINE' : e._blockedBy ? `${String(e._blockedBy).toUpperCase()} FULL` : active ? 'REPROCESSING' : 'IDLE';
  _wfPlate(status, px + W * 0.51, py + H * 0.02, S, active ? accent : on ? '#c0a060' : '#8a7a50', on);
  { const [lx, ly] = P(...L.lamp); _wfLamp(lx, ly, S, t, accent, active); }
  ctx.restore();
}

// ── Advanced Fuel Processing (MOX) ──
function _moxArt(e, px, py, t) {
  const L = ADVNUKE_LAYOUT.mox, def = EntityDefs[T.MOXPLANT], F = _anFrame(e, px, py), { P, M } = F;
  const on = e.powered, active = !!e._running, S = TILE / 40;
  const accent = '#ff9060', plutColor = '#ff8a30', uColor = '#8ad860', moxColor = '#ffc24a';
  const moxFill = Math.min(1, (e._mox || 0) / (def.moxCapacity || 300));
  ctx.save();
  F.draw(AdvNukeArt.get('mox_base'), L.rect);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  // the mill's drum glinting as it turns, the press ram, the boxes lit
  if (active) {
    const [mx, my, mz, mr] = L.mill, [cx, cy] = P(mx, my, mz + mr);
    for (let q = 0; q < 3; q++) { const o = ((t * 0.5 + q / 3) % 1 - 0.5) * 3.0 * M; ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(cx + o, cy - 0.5 * M, 0.25 * M, 1.0 * M); }
    const [rx, ry] = P(...L.press); _anGlow(rx, ry, 1.2 * M, '255,150,90', 0.25 + 0.25 * Math.max(0, Math.sin(t * 4)));
  }
  L.gloves.forEach(([x, y, z, w], q) => { const [gx, gy] = P(x, y, z); ctx.fillStyle = active ? `rgba(255,190,120,${(0.3 + 0.08 * Math.sin(t * 2 + q)).toFixed(3)})` : on ? 'rgba(140,200,190,0.15)' : 'rgba(0,0,0,0)'; ctx.fillRect(gx - w * M / 2, gy - 0.3 * M, w * M, 0.6 * M); });
  // The tunnel kiln: pellets heating along it, cold at the charge end and
  // white at the soak zone, through the sight slot in its front.
  { const [k0, k1, ky, kz, kh] = L.kiln, [ax, ay] = P(k0, ky, kz + kh / 2), [bx] = P(k1, ky, kz), a = active ? 1 : on ? 0.25 : 0;
    if (a > 0) {
      const g = ctx.createLinearGradient(ax, 0, bx, 0);
      g.addColorStop(0, `rgba(255,90,30,${(0.15 * a).toFixed(3)})`); g.addColorStop(0.55, `rgba(255,170,80,${(0.7 * a).toFixed(3)})`); g.addColorStop(0.8, `rgba(255,240,200,${(0.9 * a).toFixed(3)})`); g.addColorStop(1, `rgba(255,150,70,${(0.4 * a).toFixed(3)})`);
      ctx.fillStyle = g; ctx.fillRect(ax, ay - kh * 0.3 * M, bx - ax, kh * 0.6 * M);
      _anGlow(ax + (bx - ax) * 0.78, ay, 2.6 * M, '255,200,120', 0.3 * a);
    } }
  // rods in the loading bay glow with the MOX buffer
  { const [r0, r1, ry0, ry1, rz] = L.rods, n = 7, lit = Math.round(moxFill * n);
    for (let q = 0; q < lit; q++) { const x = r0 + (r1 - r0) * q / (n - 1), [ax, ay] = P(x, ry1, rz), [, by] = P(x, ry0, rz); ctx.strokeStyle = 'rgba(255,194,74,0.7)'; ctx.lineWidth = 2.2 * S; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax, by); ctx.stroke(); } }
  ctx.restore();
  { const [sx, sy] = P(...L.ogStack); _wfSmoke(sx, sy, S * 0.8, t, '236,238,240', active, 0.25); }
  _anBoard(F, L.panel, [[active ? 'MOX LINE RUNNING' : on ? (e._hasPlutonium ? 'WAITING FOR U' : 'WAITING FOR Pu') : 'NO POWER', active ? '#ffc890' : on ? '#ffc040' : '#ff5040'],
    [`MOX ${Math.round(moxFill * 100).toString().padStart(3)}%`, moxColor],
    [`Pu ${e._hasPlutonium ? 'OK ' : '-- '} U ${e._hasUranium ? 'OK' : '--'}`, '#a0e0a0']], S, on ? '255,144,96' : null);
  const st = MoxPlantSystem.getStubs(e), W = F.W, H = F.H;
  _portBelt(_portAnchor(e, px, py, W, H, st.plutoniumIn), S, t, { belt: plutColor, label: 'PuO₂ IN', on: !!e._hasPlutonium, out: false });
  _portBelt(_portAnchor(e, px, py, W, H, st.uraniumIn), S, t, { belt: uColor, label: 'UO₂ IN', on: !!e._hasUranium, out: false });
  _portBelt(_portAnchor(e, px, py, W, H, st.moxOut), S, t, { belt: moxColor, label: 'MOX OUT', on: !!e._moxConveyorOut, out: true });
  _wfPlate(active ? 'MOX FABRICATION' : on ? 'MOX IDLE' : 'OFFLINE', px + W * 0.5, py + H * 0.02, S, active ? accent : '#8a7a50', on);
  { const [lx, ly] = P(...L.lamp); _wfLamp(lx, ly, S, t, accent, active); }
  ctx.restore();
}

// ── Advanced (MOX fast) Reactor ──
function _advArt(e, px, py, t) {
  const L = ADVNUKE_LAYOUT.adv, def = EntityDefs[T.ADVREACTOR], F = _anFrame(e, px, py), { P, M } = F;
  const S = TILE / 40, TAU = Math.PI * 2, gen = !!e._generating, accent = '#40ffd0';
  const rodPct = Math.min(1, (e._rodBuffer || 0) / (def.rodCapacity || 50));
  const wastePct = Math.min(1, (e._spentFuel || 0) / (def.spentFuelCapacity || 100));
  const heat = e._coreHeat || 0, crit = heat >= 1, cOn = !!e._cooled;
  const grPct = Math.min(1, (e._graphite || 0) / (def.graphiteCapacity || 40));
  const grOpen = typeof Progression !== 'undefined' && Progression.isUnlocked && Progression.isUnlocked(T.GRAPHITEFURNACE);
  const flash = Math.sin(t * 8) > 0;
  const lampCol = (heat > 0.75 || crit) ? (flash ? '#ff3020' : '#501810') : gen ? accent : (e._hasRods || rodPct > 0) ? '#ffb020' : null;
  const hexPath = (cx, cy, r, rot) => { ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = (rot || 0) + i * Math.PI / 3; i ? ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } ctx.closePath(); };
  ctx.save();
  F.draw(AdvNukeArt.get('adv_base'), L.rect);
  // ── The core, seen in the head on the containment roof ──
  const [kx, ky, kz, kdr] = L.core, [dcx, dcy] = P(kx, ky, kz), dr = kdr * M;
  const cr = dr * 0.098, sp = cr * 1.06, load = gen ? 1 : (rodPct > 0 ? 0.25 : 0.08);
  const hm = Math.max(0, (heat - 0.35) / 0.65);
  const rC = Math.round(64 + 191 * hm), gC = Math.round(255 - 150 * hm), bC = Math.round(208 - 190 * hm);
  for (let q = -3; q <= 3; q++) for (let r2 = -3; r2 <= 3; r2++) {
    if (Math.abs(q + r2) > 3) continue;
    const ax = dcx + sp * 1.5 * q, ay = dcy + sp * Math.sqrt(3) * (r2 + q / 2), d = Math.hypot(ax - dcx, ay - dcy) / (sp * 5);
    const lv = load * (0.72 + 0.28 * Math.sin(t * 2.4 + q * 1.7 + r2 * 2.3)) * (1 - d * 0.4);
    ctx.fillStyle = `rgba(${rC},${gC},${bC},${(0.18 + 0.77 * lv).toFixed(3)})`; hexPath(ax, ay, cr, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(8,16,14,0.75)'; ctx.lineWidth = 0.8 * S; ctx.stroke();
    ctx.fillStyle = 'rgba(6,12,10,0.7)'; ctx.beginPath(); ctx.arc(ax, ay, cr * 0.3, 0, TAU); ctx.fill();
  }
  if (load > 0.2 || heat > 0.02) {
    const hb = crit ? 0.55 + 0.45 * Math.sin(t * 9) : 0.85 + 0.15 * Math.sin(t * 2.6), a0 = (0.22 * load + 0.55 * heat) * hb;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; _anGlow(dcx, dcy, dr * 1.3, `${rC},${Math.round(255 - 170 * hm)},${bC}`, a0); ctx.restore();
    if (heat > 0.5) _wfSmoke(dcx + dr * 0.25, dcy - dr * 0.7, S * (0.9 + heat), t, '255,238,228', true, 0.25 + 0.35 * heat);
  }
  if (e._reflected) { ctx.strokeStyle = 'rgba(170,180,196,0.7)'; ctx.lineWidth = 1.4 * S; hexPath(dcx, dcy, dr * 0.71, 0); ctx.stroke(); }
  // the rotating shield plug's two eccentric decks
  { const spin = gen ? t * 0.10 : 0.8; ctx.save(); ctx.translate(dcx, dcy);
    [[dr * 0.60, spin, 'rgba(150,164,158,0.55)'], [dr * 0.34, -spin * 1.7, 'rgba(184,198,190,0.6)']].forEach(([pr, ang, col], i) => {
      ctx.save(); ctx.rotate(ang); ctx.translate(i ? dr * 0.16 : 0, 0);
      ctx.strokeStyle = col; ctx.lineWidth = 2 * S; ctx.beginPath(); ctx.arc(0, 0, pr, 0, TAU); ctx.stroke();
      ctx.fillStyle = gen ? accent : '#5a6461'; ctx.beginPath(); ctx.arc(pr, 0, 2.4 * S, 0, TAU); ctx.fill();
      if (i) { ctx.fillStyle = '#c8a828'; ctx.fillRect(0, -3 * S, pr * 0.9, 6 * S); }
      ctx.restore(); });
    ctx.restore(); _wfTrefoil(dcx, dcy, dr * 0.1, '#e8c820', '#1a1608'); }
  // Buttress lamps, IHX sodium rings, the decay-heat fans.
  L.piers.forEach(p => { if (!lampCol) return; const [bx, by] = P(...p); ctx.fillStyle = lampCol; ctx.beginPath(); ctx.arc(bx, by, 2.3 * S, 0, TAU); ctx.fill(); ctx.globalAlpha = 0.28; ctx.beginPath(); ctx.arc(bx, by, 7 * S, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; });
  L.ihx.forEach(([x, y, z, r, pmx, pmy, pmz], i) => {
    if (gen || heat > 0.3) { const [cx, cy] = P(x, y, z), beat = 0.55 + 0.3 * Math.sin(t * 2.2 + i * 2.1); ctx.strokeStyle = heat > 0.75 ? `rgba(255,70,40,${beat.toFixed(3)})` : `rgba(255,160,70,${beat.toFixed(3)})`; ctx.lineWidth = 2.2 * S; ctx.beginPath(); ctx.arc(cx, cy, r * 0.72 * M, 0, TAU); ctx.stroke(); }
    const [qx, qy] = P(pmx, pmy, pmz); ctx.fillStyle = '#1e2624'; ctx.beginPath(); ctx.arc(qx, qy, 0.55 * M, 0, TAU); ctx.fill(); _fcFan(qx, qy, 0.45 * M, S, t + i * 0.8, gen, 7);
  });
  const fansOn = gen || heat > 0.25;
  L.dracs.forEach(([x, y, z, r], q) => _anFan(F, x, y, z, r, fansOn ? t * 7 + q : q));
  // Steam generators: their heads glowing and steaming.
  L.sg.forEach(([x, y, z, r], i) => { const [cx, cy] = P(x, y, z); if (gen) { ctx.fillStyle = `rgba(255,160,90,${(0.35 + 0.22 * Math.sin(t * 2 + i)).toFixed(3)})`; ctx.beginPath(); ctx.arc(cx, cy, r * 0.3 * M, 0, TAU); ctx.fill(); } _wfSmoke(cx + r * 0.3 * M, cy - r * 0.3 * M, S * 0.85, t + i * 0.6, '238,244,242', gen, 0.5); });
  // MOX magazine hatches and graphite blocks, lit with their stores.
  const cells = (rect, cols, rows, frac, rgb) => {
    const [x0, x1, y0, y1, z] = rect, n = cols * rows, lit = Math.round(frac * n), cw = (x1 - x0) / cols, ch = (y1 - y0) / rows;
    for (let i = 0; i < n; i++) {
      const c = i % cols, r = Math.floor(i / cols), [ax, ay] = P(x0 + cw * (c + 0.5) + (r % 2 ? cw * 0.25 : -cw * 0.1), y1 - ch * (r + 0.5), z);
      ctx.fillStyle = i < lit ? `rgba(${rgb},${(0.45 + 0.3 * Math.sin(t * 1.6 + i)).toFixed(3)})` : 'rgba(70,80,78,0.35)';
      hexPath(ax, ay, Math.min(cw, ch) * 0.36 * M, 0); ctx.fill(); ctx.strokeStyle = 'rgba(10,18,16,0.7)'; ctx.lineWidth = 0.8 * S; ctx.stroke();
    }
  };
  cells(L.magazine, 10, 4, rodPct, '64,255,208');
  ctx.save(); if (!grOpen) ctx.globalAlpha *= 0.45; cells(L.graphite, 9, 3, grPct, '190,198,214'); ctx.restore();
  // Casks fill along the rows; the gantry runs while fuel comes out.
  const filled = Math.round(wastePct * L.casks.length);
  L.casks.forEach(([x, y, z, r], q) => { if (q >= filled) return; const [cx, cy] = P(x, y, z); ctx.fillStyle = 'rgba(200,200,144,0.85)'; ctx.beginPath(); ctx.arc(cx, cy, r * 0.75 * M, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(255,235,140,0.45)'; ctx.lineWidth = S; ctx.beginPath(); ctx.arc(cx, cy, r * 0.45 * M, 0, TAU); ctx.stroke(); });
  { const [c0, c1] = L.craneX, u = 0.5 + 0.5 * Math.sin(t * (e._wasteOut ? 0.3 : 0) + 1.1); F.draw(AdvNukeArt.get('adv_crane'), L.craneRect, c0 + (c1 - c0) * u); }
  // Cryo surge tank breathing frost; the vent stack and hall aviation lights.
  if (cOn) { const [tx, ty] = P(...L.cryo); _wfSmoke(tx - 0.6 * M, ty - 0.5 * M, S * 0.7, t, '226,220,255', true, 0.3); }
  const av = Math.sin(t * 3) > 0.3;
  [L.stack, L.sgAv].forEach(p => { const [lx, ly] = P(p[0], p[1], p[2]); ctx.fillStyle = av ? '#ff3020' : '#501810'; ctx.beginPath(); ctx.arc(lx, ly, 2.5 * S, 0, TAU); ctx.fill(); if (av) { ctx.fillStyle = 'rgba(255,60,40,0.25)'; ctx.beginPath(); ctx.arc(lx, ly, 8 * S, 0, TAU); ctx.fill(); } });
  // Valve handwheels on the gallery roof light with their lines.
  [[!!e._hasRods, accent], [gen, '#e8f4ff'], [cOn, '#ffffff']].forEach(([lt, col], i) => { if (!lt) return; const [vx, vy] = P(...L.valves[i]); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = col; ctx.globalAlpha = 0.5; ctx.lineWidth = 1.6 * S; ctx.beginPath(); ctx.arc(vx, vy, L.valves[i][3] * M, 0, TAU); ctx.stroke(); ctx.restore(); });
  // The control board: steam, fuel, casks, a heat bar and the annunciators.
  const live = gen || !!e._hasRods || cOn || heat > 0 || rodPct > 0 || wastePct > 0;
  _anBoard(F, L.panel, [[`STM:${gen ? formatPower(Math.round(e._currentOutput || 0)) : ' 0 kW'}`, gen ? '#00ffc0' : '#ff4040'],
    [`MOX:${Math.round(rodPct * 100).toString().padStart(3)}%`, rodPct < 0.2 ? '#ff6040' : accent],
    [`CSK:${Math.round(wastePct * 100).toString().padStart(3)}%`, wastePct > 0.8 ? '#ff8020' : '#60d0a0'],
    [`HEAT ${'|'.repeat(Math.round(Math.min(1, heat) * 10)).padEnd(10, '.')}`, heat > 0.75 ? '#ff4020' : heat > 0.4 ? '#ffb020' : accent]], S, live ? '64,255,208' : null);
  const st = NuclearSystem.getStubs(e), W = F.W, H = F.H;
  if (st.graphiteIn) { ctx.save(); if (!grOpen) ctx.globalAlpha *= 0.45; _portBelt(_portAnchor(e, px, py, W, H, st.graphiteIn), S, t, { belt: '#c8d0dc', label: grOpen ? 'GRAPHITE IN' : 'GRAPHITE IN (LOCKED)', on: !!e._hasGraphite, out: false }); ctx.restore(); }
  _portBelt(_portAnchor(e, px, py, W, H, st.rodIn), S, t, { belt: accent, label: 'MOX IN', on: !!e._hasRods, out: false });
  _portPipe(_portAnchor(e, px, py, W, H, st.steamOut), S, t, { fluid: '#e8f4ff', label: 'STEAM OUT', on: gen, out: true, flow: gen });
  _portPipe(_portAnchor(e, px, py, W, H, st.coolIn), S, t, { fluid: '#ffffff', label: 'CRYO IN', on: cOn, out: false, flow: cOn });
  _portBelt(_portAnchor(e, px, py, W, H, st.wasteOut), S, t, { belt: '#d0e040', label: 'SPENT FUEL OUT', on: !!e._wasteOut, out: true });
  _wfPlate(crit ? 'CORE CRITICAL' : 'MOX FAST REACTOR', px + W * 0.44, py + H * 0.035, S, crit ? '#ff5030' : accent, gen || crit);
  { const [lx, ly] = P(...L.lamp); _wfLamp(lx, ly, S, t, gen ? accent : '#ff4040', true); }
  ctx.restore();
}

/* ── Cryogenic Cooling Tower, rendered ──────────────────────────────────
   Built in Blender (scripts/render_cryotower.py, sharing render_advnuke.py's
   helpers and colour palette) at its 15×17 footprint; anything else keeps
   the painted tower. CRYOTOWER_LAYOUT is the script's cct_layout.json
   (re-paste after a re-render). The plume and the cold fog are still
   CoolingTowerPlume's: throat() hands it _cctThroat for a rendered tower.
   Live: the six deck fans, the refrigerant mains pulsing while it cools,
   the accumulator drums' charge, pump lamps, plate, ports. */
const CRYOTOWER_LAYOUT = {"cct": {"mains": [[9.0, 7.949], [17.0, 6.931], [26.0, 6.646]], "fans": [[0.0, -6.0, 31.9, 5.937]], "top": [0.0, -6.0, 32.0, 6.904], "shell": [0.0, -6.0, 2.6, 24.0, 32.0, 9.0, 6.5], "tanks": [[-11.3, 4.47, 1.8, 12.2], [-13.7, 4.47, 1.8, 12.2], [11.3, 4.47, 1.8, 12.2], [13.7, 4.47, 1.8, 12.2]], "pumps": [[-12.6, 2.48, 1.25], [12.6, -2.72, 1.25]], "drums": [], "frame": [-15, 15, -17, 17], "lamp": [14.4, 16.4, 0.5], "rect": [-15.3, 28.19, -33.259, 21.137]}};
function _cctOK(e) {
  return !!CRYOTOWER_LAYOUT && (e.width || 15) === 15 && (e.height || 17) === 17 && (e._rotation || 0) === 0
    && !(typeof _imageFillsOff !== 'undefined' && _imageFillsOff) && !!AdvNukeArt.get('cct_base') && !!AdvNukeArt.get('hyp_fan');
}
function _cctThroat(e) {
  const L = CRYOTOWER_LAYOUT.cct, W = (e.width || 15) * TILE, H = (e.height || 17) * TILE, M = 20 * (TILE / 40), TN = Math.tan(Math.PI / 6);
  const [x, y, zt, rt] = L.top, [, , zb, zw, , rb, rw] = L.shell;
  const cx = e.col * TILE + W / 2 + x * M, cy0 = e.row * TILE + H / 2 - y * M;   // the tower's centre on the ground
  const b = (zw - zb) / Math.sqrt((rb / rw) ** 2 - 1), hr = (z) => rw * Math.sqrt(1 + ((z - zw) / b) ** 2);
  const zAt = (sy) => Math.max(zb, Math.min(zt, (cy0 - sy) / (M * TN)));
  const topY = cy0 - zt * TN * M, baseY = cy0 - zb * TN * M;
  return { cx, topY, topHW: rt * M, H: H * 0.8, mRX: rt * M * 0.93, mRY: rt * M * 0.93, cold: true, rendered: true,
           baseY, footY: cy0, baseHW: rb * M, hw: (sy) => hr(zAt(sy)) * M, rimRX: rt * M * 1.04 };
}
function _cctArt(e, px, py, t) {
  const L = CRYOTOWER_LAYOUT.cct, F = _anFrame(e, px, py), { P, M } = F, S = TILE / 40, TAU = Math.PI * 2;
  const on = e.powered, act = !!e._active && !!e._hotConnected && !!e._coolConnected && on && !e._pumpTripped;
  const charge = act ? 0.62 + 0.3 * Math.sin(t * 0.7 + e.col) : on ? 0.35 : 0.12, accent = '#7af0ff';
  ctx.save();
  F.draw(AdvNukeArt.get('cct_base'), L.rect);
  const [cx0, cy0] = L.top;
  // The refrigerant mains: a pulse of cold running round each while it cools.
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  L.mains.forEach(([z, r], i) => {
    const [mx, my] = P(cx0, cy0, z), k = act ? 0.16 + 0.1 * Math.sin(t * 2 - i) : on ? 0.06 : 0;
    if (k <= 0) return;
    ctx.strokeStyle = `rgba(122,240,255,${k.toFixed(3)})`; ctx.lineWidth = 0.3 * M;                     // on the rendered band, not round it
    ctx.beginPath(); ctx.arc(mx, my, r * M, 0.08 * Math.PI, 0.92 * Math.PI); ctx.stroke();               // the near (south) half
    if (act) { const a = (t * 0.8 + i * 0.4) % 1 * Math.PI * 0.84 + 0.08 * Math.PI; _anGlow(mx + Math.cos(a) * r * M, my + Math.sin(a) * r * M, 1.1 * M, '200,250,255', 0.45); }
  });
  // drums' charge, a band of light along each sight strip
  // the cryogenic tanks' sight gauges, filled to the charge
  (L.tanks || []).forEach(([x, y, z0, z1], k) => {
    const lv = Math.max(0.05, Math.min(1, charge + 0.06 * Math.sin(t * 0.5 + k))), [gx, gy0] = P(x, y, z0), [, gy1] = P(x, y, z0 + (z1 - z0) * lv);
    const g = ctx.createLinearGradient(0, gy0, 0, gy1); g.addColorStop(0, 'rgba(122,240,255,0.55)'); g.addColorStop(1, 'rgba(200,250,255,0.85)');
    ctx.fillStyle = g; ctx.fillRect(gx - 0.15 * M, gy1, 0.3 * M, gy0 - gy1);
  });
  ctx.restore();
  L.fans.forEach(([x, y, z, r], q) => _anFan(F, x, y, z, r, act ? t * 7 + q : on ? t * 1.5 + q : q));
  L.pumps.forEach(([x, y, z], i) => { const [lx, ly] = P(x, y, z), lit = i ? !!e._coolConnected : !!e._hotConnected; ctx.fillStyle = e._pumpTripped ? (Math.sin(t * 8) > 0 ? '#ff3020' : '#501810') : lit && on ? (i ? '#ffffff' : '#4a90e0') : '#2a2e30'; ctx.beginPath(); ctx.arc(lx, ly, 2 * S, 0, TAU); ctx.fill(); });
  const cst = CoolingTowerSystem.getStubs(e), W = F.W, H = F.H;
  _portPipe(_portAnchor(e, px, py, W, H, cst.hotIn), S, t, { fluid: '#4a90e0', label: 'COOL IN', on: !!e._hotConnected, out: false, flow: act });
  _portPipe(_portAnchor(e, px, py, W, H, cst.coldOut), S, t, { fluid: '#ffffff', label: 'CRYO OUT', on: !!e._coolConnected, out: true, flow: act });
  const temp = e._waterTempOut, plateY = py + H - 10 * S;
  if (e._pumpTripped) _wfPlate(`CHILLERS TRIPPED${e.powered ? `: ${Math.ceil(e._pumpRestart || 0)}s` : ''}`, px + W / 2, plateY, S, '#ff5030', true);
  else _wfPlate(temp != null ? `CRYO COOLING  ${Math.round(temp)}°C` : 'CRYOGENIC COOLING TOWER', px + W / 2, plateY, S, accent, act);
  { const [lx, ly] = P(...L.lamp); _wfLamp(lx, ly, S, t, accent, on); }
  ctx.restore();
}


/* ── Electrolyzer, rendered ────────────────────────────────────────────
   Built in Blender (scripts/render_fusionfeed.py, elz) on the painted
   upright 8x22 layout: hydrogen sphere, demineraliser skid, the H2 / O2
   separator columns with sight glasses, the cell stack between its blue end
   plates, copper busbars, the teal rectifier cabinet. Live: bubbles rising
   in the sight glasses, the stack's cells pulsing, current in the busbars,
   the rectifier's fans and LEDs, the demineraliser's cycle, the sphere's
   fill, the O2 vent, ports, plate and lamp. Unturned default size only. */
const ELZ_LAYOUT = {"sphere": [0.0, 16.72, 5.2, 3.9], "demin": [[-5.44, 11.88, 3.0], [-4.0, 11.88, 3.0], [-2.56, 11.88, 3.0]], "columns": [[-5.76, -2.68, 2.5, 11.5], [5.76, -2.68, 2.5, 11.5]], "vent": [5.76, -1.5, 15.8], "stack": [-3.52, 3.52, -7.04, 8.8, 2.85], "rectFans": [[-2.918, -12.172, 3.37, 1.0], [1.216, -12.172, 3.37, 1.0]], "leds": [[-3.891, -15.85, 1.0], [-1.459, -15.85, 1.0], [0.973, -15.85, 1.0], [3.405, -15.85, 1.0]], "bars": [[-3.17, -7.34, -3.17, -9.92, 2.2], [3.17, -7.34, 3.17, -9.92, 2.2]], "frame": [-8, 8, -22, 22], "rect": [-8.3, 14.55, -30.038, 31.538]};
function _elzOK(e) {
  return !!ELZ_LAYOUT && (e.width || 8) === 8 && (e.height || 22) === 22 && (e._rotation || 0) === 0
    && !(typeof _imageFillsOff !== 'undefined' && _imageFillsOff) && !!AdvNukeArt.get('elz_base') && !!AdvNukeArt.get('hyp_fan');
}
function _elzArt(e, px, py, t) {
  const L = ELZ_LAYOUT, F = _anFrame(e, px, py), { P, M } = F, S = TILE / 40, TAU = Math.PI * 2;
  const on = !!e.powered, active = on && !!e._waterConnected, accent = '#40c0ff';
  const def = EntityDefs[T.ELECTROLYZER], h2 = Math.min(1, (e._hydrogen || 0) / (def.hydrogenCapacity || 300));
  ctx.save();
  F.draw(AdvNukeArt.get('elz_base'), L.rect);
  L.rectFans.forEach(([x, y, z, r], i) => _anFan(F, x, y, z, r, on ? t * 8 + i * 0.4 : i));
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  // bubbles rising up the separator columns' sight glasses
  if (active) L.columns.forEach(([x, y, z0, z1], i) => {
    for (let k = 0; k < 8; k++) {
      const p = (t * 0.8 + k / 8 + i * 0.3) % 1, [bx, by] = P(x + Math.sin(k * 2.1 + t * 3) * 0.04, y, z0 + p * (z1 - z0));
      _anGlow(bx, by, (0.14 + (k % 2) * 0.06) * M, i ? '255,200,190' : '200,240,255', 0.8 * (1 - p * 0.6));
    }
  });
  // the stack's cells pulsing with current
  if (active) { const [a0, a1, b0, b1, z] = L.stack;
    for (let q = 0; q < 10; q++) { const y = b0 + (b1 - b0) * (q + 0.5) / 10, [cx, cy] = P((a0 + a1) / 2, y, z); _anGlow(cx, cy, (a1 - a0) * 0.45 * M, '90,200,255', Math.max(0, 0.08 + 0.14 * Math.sin(t * 6 + q * 0.7))); } }
  // current in the busbars
  if (active) L.bars.forEach(([x0, y0, x1, y1, z], i) => { const f = (t * 1.5 + i * 0.5) % 1, [gx, gy] = P(x0, y0 + (y1 - y0) * f, z); _anGlow(gx, gy, 0.5 * M, '255,200,120', 0.6); });
  // the demineraliser cycling through its vessels
  L.demin.forEach(([x, y, z], k) => { const [lx, ly] = P(x, y, z), lit = active && Math.floor(t * 1.5) % 3 === k; _anGlow(lx, ly, 0.4 * M, '96,224,255', lit ? 0.85 : 0.08); });
  // the rectifier's indicator LEDs
  L.leds.forEach(([x, y, z], k) => { const [lx, ly] = P(x, y, z); _anGlow(lx, ly, 0.35 * M, !on ? '40,60,48' : k === 3 && active ? '90,220,255' : '96,255,128', on ? (k === 3 && active ? 0.6 + 0.4 * Math.sin(t * 5) : 0.7) : 0.15); });
  ctx.restore();
  // the sphere's fill, round its equator band
  { const [x, y, z, r] = L.sphere, [cx, cy] = P(x, y, z);
    ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(14,20,26,0.55)'; ctx.lineWidth = 0.3 * M; ctx.beginPath(); ctx.arc(cx, cy, (r + 0.35) * M, 0, TAU); ctx.stroke();
    if (h2 > 0) { const warn = on && h2 > 0.85 && Math.sin(t * 6) > 0; ctx.strokeStyle = warn ? '#ff5030' : accent; ctx.globalAlpha = on ? 0.9 : 0.45; ctx.lineWidth = 0.2 * M;
      ctx.beginPath(); ctx.arc(cx, cy, (r + 0.35) * M, -Math.PI / 2, -Math.PI / 2 + TAU * h2); ctx.stroke(); ctx.globalAlpha = 1; }
    ctx.lineCap = 'butt'; }
  { const [vx, vy] = P(...L.vent); _wfSmoke(vx, vy, S * 0.4, t, '245,250,255', active, 0.45); }
  const st = typeof ElectrolyzerSystem !== 'undefined' ? ElectrolyzerSystem.getStubs(e) : null;
  if (st) {
    _portPipe(_portAnchor(e, px, py, F.W, F.H, st.waterStub), S, t, { fluid: '#40c0e0', label: 'WATER IN', on: !!e._waterConnected, out: false, flow: active });
    _portPipe(_portAnchor(e, px, py, F.W, F.H, st.hydrogenStub), S, t, { fluid: '#80e0ff', label: 'H₂ OUT', on: !!e._hydrogenPipeOut, out: true, flow: !!e._hydrogenPipeOut });
  }
  _wfPlate('ELECTROLYZER', px + F.W / 2, py + F.H * 0.955, S, accent, on);
  _wfLamp(px + F.W - 7 * S, py + 7 * S, S, t, accent, on);
  ctx.restore();
}


/* ── Atmosphere Collector, rendered ────────────────────────────────────
   Built in Blender (scripts/render_fusionfeed.py, atm) on the painted
   upright 14x14 layout: twin intake fans on their pad, the banded
   pre-cooler, the frosted cold box, four molecular-sieve vessels, the
   nitrogen bullet tank. Live: the fans, air drawn into them, the cold box's
   glow and vapour, the sieves cycling in pairs, the tank's gauge, port,
   plate and lamp. Unturned default size only. */
const ATM_LAYOUT = {"fans": [[-8.12, 6.72, 2.9, 4.06], [-8.12, -3.36, 2.9, 4.06]], "coldbox": [4.2, 4.76, 9.9, 5.6, 12.88], "vent": [4.2, 4.76, 10.9], "sieves": [[-2.8, -10.08, 5.2], [0.0, -10.08, 5.2], [2.8, -10.08, 5.2], [5.6, -10.08, 5.2]], "gauge": [11.122, -5.66, 8.46, 2.918], "frame": [-14, 14, -14, 14], "rect": [-14.3, 18.597, -19.62, 20.651]};
function _atmOK(e) {
  return !!ATM_LAYOUT && (e.width || 14) === 14 && (e.height || 14) === 14 && (e._rotation || 0) === 0
    && !(typeof _imageFillsOff !== 'undefined' && _imageFillsOff) && !!AdvNukeArt.get('atm_base') && !!AdvNukeArt.get('hyp_fan');
}
function _atmArt(e, px, py, t) {
  const L = ATM_LAYOUT, F = _anFrame(e, px, py), { P, M } = F, S = TILE / 40, TAU = Math.PI * 2;
  const on = !!e.powered, accent = '#a0e0ff';
  const def = EntityDefs[T.ATMOSCOLLECTOR], n2 = Math.min(1, (e._nitrogen || 0) / (def.nitrogenCapacity || 3000));
  ctx.save();
  F.draw(AdvNukeArt.get('atm_base'), L.rect);
  L.fans.forEach(([x, y, z, r], i) => _anFan(F, x, y, z, r, on ? t * 5 + i * 0.37 : i));
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  // faint air drawn in round the intakes
  if (on && Camera.zoom > 0.5) L.fans.forEach(([x, y, z, r], i) => {
    for (let q = 0; q < 8; q++) { const a = q * TAU / 8 + 0.3 + i, p = (t * 0.7 + q / 8) % 1, rr = r * (1.9 - p * 0.8), [gx, gy] = P(x + Math.cos(a) * rr, y + Math.sin(a) * rr, z + 0.3);
      _anGlow(gx, gy, 0.5 * M, '220,245,255', 0.22 * p); }
  });
  // the cold box glowing through its frost
  if (on) { const [x, y, z, w, h] = L.coldbox, [cx, cy] = P(x, y, z); _anGlow(cx, cy, Math.max(w, h) * 0.55 * M, '120,200,255', 0.18 + 0.08 * Math.sin(t * 2)); }
  // the sieves cycling in pairs
  L.sieves.forEach(([x, y, z], i) => { const [lx, ly] = P(x, y, z), lit = on && ((Math.floor(t * 0.5) + (i >> 1)) % 2 === 0); _anGlow(lx, ly, 0.45 * M, lit ? '96,255,144' : '40,58,48', lit ? 0.8 : 0.2); });
  ctx.restore();
  // the tank's gauge, filling south to north
  { const [gx, y0, y1, z] = L.gauge, [ax, ay] = P(gx, y0, z), [, by] = P(gx, y0 + (y1 - y0) * n2, z);
    if (n2 > 0) { ctx.fillStyle = on ? accent : '#4a6a78'; ctx.fillRect(ax - 0.1 * M, by, 0.2 * M, ay - by); } }
  { const [vx, vy] = P(...L.vent); _wfSmoke(vx, vy, S * 0.7, t, '240,250,255', on, 0.55); }
  const st = typeof AtmosphereCollectorSystem !== 'undefined' ? AtmosphereCollectorSystem.getStubs(e) : null;
  if (st) _portPipe(_portAnchor(e, px, py, F.W, F.H, st.nitrogenStub), S, t, { fluid: '#40e0a0', label: 'N₂ OUT', on: !!e._nitrogenPipeOut, out: true, flow: !!e._nitrogenPipeOut });
  _wfPlate('ATMOS COLLECTOR', px + F.W / 2, py + F.H * 0.955, S, accent, on);
  _wfLamp(px + F.W - 7 * S, py + 7 * S, S, t, accent, on);
  ctx.restore();
}


/* ── Haber-Bosch, rendered ─────────────────────────────────────────────
   Built in Blender (scripts/render_fusionfeed.py, hb) on the painted
   upright 22x20 layout, in its real colours: navy motors, red flywheels and
   orange cylinders on the make-up compressors, cream control building under
   a red roof, the red-oxide converter with yellow platforms and ladder,
   orange exchangers, white ammonia spheres banded green, a red-and-white
   flare, colour-coded lines (N2 blue, H2 pale blue, syngas yellow, hot
   orange, NH3 green). Live: cooler fans, catalyst beds glowing in their
   ports, the flare's flame, the separator's level, the spheres filling in
   turn, control room windows, circulator lamp, ports, plate, lamp. */
const HB_LAYOUT = {"flywheels": [[-16.1, 15.0, 1.9, 1.5], [-16.1, -15.0, 1.9, 1.5]], "ctrlWin": [[-18.524, 0.75, 2.0], [-17.028, 0.75, 2.0], [-15.532, 0.75, 2.0], [-14.036, 0.75, 2.0]], "circ": [-5.5, -15.4, 1.85], "beds": [[-1.32, -7.89, 4.0], [-1.32, -7.89, 9.0], [-1.32, -7.89, 14.0], [-1.32, -7.89, 19.0]], "conv": [-1.32, -4.8, 26.0, 3.0], "coolFans": [[4.88, 12.544, 4.62, 1.571], [8.32, 12.544, 4.62, 1.571], [4.88, 6.656, 4.62, 1.571], [8.32, 6.656, 4.62, 1.571]], "sepGlass": [11.3, -1.92, 1.4, 4.4], "flare": [5.28, -16.2, 11.8], "spheres": [[16.06, 10.4, 5.2, 4.0], [16.06, -10.4, 5.2, 4.0]], "frame": [-22, 22, -20, 20], "yA": -1.0, "rect": [-22.3, 33.041, -33.599, 36.177]};
function _hbOK(e) {
  return !!HB_LAYOUT && (e.width || 22) === 22 && (e.height || 20) === 20 && (e._rotation || 0) === 0
    && !(typeof _imageFillsOff !== 'undefined' && _imageFillsOff) && !!AdvNukeArt.get('hb_base') && !!AdvNukeArt.get('hyp_fan');
}
function _hbArt(e, px, py, t) {
  const L = HB_LAYOUT, F = _anFrame(e, px, py), { P, M } = F, S = TILE / 40, TAU = Math.PI * 2;
  const on = !!e.powered, active = on && !!e._hasNitrogen && !!e._hasHydrogen, accent = '#40e070';
  const def = EntityDefs[T.HABERBOSCH], fill = Math.min(1, (e._ammonia || 0) / (def.ammoniaCapacity || 3000));
  const dark = typeof DayNight !== 'undefined' ? DayNight.darkness() : 0;
  ctx.save();
  F.draw(AdvNukeArt.get('hb_base'), L.rect);
  L.coolFans.forEach(([x, y, z, r], i) => _anFan(F, x, y, z, r, active ? t * 7 + i : i));
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  // catalyst beds glowing in the converter's ports
  L.beds.forEach(([x, y, z], b) => { const [gx, gy] = P(x, y, z), heat = active ? 0.55 + 0.3 * Math.sin(t * 2.2 - b) : on ? 0.15 : 0.03; _anGlow(gx, gy, 0.9 * M, '255,150,60', heat); });
  // control room windows, the circulator's run lamp
  if (on) L.ctrlWin.forEach(([x, y, z]) => { const [wx, wy] = P(x, y, z); _anGlow(wx, wy, 0.8 * M, dark > 0.3 ? '255,226,160' : '120,200,230', dark > 0.3 ? 0.5 : 0.2); });
  { const [lx, ly] = P(...L.circ); _anGlow(lx, ly, 0.4 * M, active ? '96,255,128' : '255,80,60', on ? 0.8 : 0.1); }
  ctx.restore();
  // the separator's level glass
  { const [x, y, z0, z1] = L.sepGlass, lvl = active ? 0.55 + 0.12 * Math.sin(t * 1.3) : 0.2, [gx, gy0] = P(x, y, z0), [, gy1] = P(x, y, z0 + (z1 - z0) * lvl);
    ctx.fillStyle = on ? 'rgba(64,224,112,0.85)' : 'rgba(42,90,58,0.8)'; ctx.fillRect(gx - 0.1 * M, gy1, 0.2 * M, gy0 - gy1); }
  // the spheres fill in turn: a band of light climbing each one's equator ring
  L.spheres.forEach(([x, y, z, r], i) => {
    const f = Math.max(0, Math.min(1, i ? fill * 2 - 1 : fill * 2)); if (f <= 0) return;
    const [cx, cy] = P(x, y, z); ctx.lineCap = 'round'; ctx.strokeStyle = on ? (f > 0.97 && Math.sin(t * 6) > 0 ? '#ffd040' : accent) : '#2a5a3a'; ctx.lineWidth = 0.22 * M;
    ctx.beginPath(); ctx.arc(cx, cy, (r + 0.35) * M, -Math.PI / 2, -Math.PI / 2 + TAU * f); ctx.stroke(); ctx.lineCap = 'butt';
  });
  // the purge flare: a flame at the tip, bigger while the loop runs, glowing into the night
  { const [fx, fy] = P(...L.flare), big = active ? 1 : on ? 0.3 : 0;
    if (big > 0) {
      const fl = 0.8 + 0.2 * Math.sin(t * 17) + 0.12 * Math.sin(t * 31 + 1), fh = 2.6 * M * big * fl, lean = Math.sin(t * 2.3) * 0.4 * M * big;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; _anGlow(fx, fy - fh * 0.4, 2.6 * M * big * (1 + dark), '255,140,50', 0.18 + 0.25 * dark); ctx.restore();
      for (const [sc, col] of [[1, 'rgba(255,120,30,0.85)'], [0.66, 'rgba(255,200,70,0.9)'], [0.34, 'rgba(255,250,210,0.95)']]) {
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(fx - 0.32 * M * sc, fy); ctx.quadraticCurveTo(fx - 0.4 * M * sc + lean * 0.4, fy - fh * sc * 0.6, fx + lean * sc, fy - fh * sc);
        ctx.quadraticCurveTo(fx + 0.4 * M * sc + lean * 0.4, fy - fh * sc * 0.6, fx + 0.32 * M * sc, fy); ctx.closePath(); ctx.fill();
      }
    } }
  const st = typeof HaberBoschSystem !== 'undefined' ? HaberBoschSystem.getStubs(e) : null;
  if (st) {
    _portPipe(_portAnchor(e, px, py, F.W, F.H, st.nitrogenIn), S, t, { fluid: '#a0e0ff', label: 'N₂ IN', on: !!e._hasNitrogen, out: false, flow: active });
    _portPipe(_portAnchor(e, px, py, F.W, F.H, st.hydrogenIn), S, t, { fluid: '#80e0ff', label: 'H₂ IN', on: !!e._hasHydrogen, out: false, flow: active });
    _portPipe(_portAnchor(e, px, py, F.W, F.H, st.ammoniaOut), S, t, { fluid: '#40e070', label: 'NH₃ OUT', on: !!e._ammoniaPipeOut, out: true, flow: !!e._ammoniaPipeOut });
  }
  _wfPlate('HABER-BOSCH', px + F.W / 2, py + F.H * 0.97, S * 1.3, accent, on);
  _wfLamp(px + F.W - 7 * S, py + 7 * S, S, t, accent, on);
  ctx.restore();
}


/* ── Isotopic Wash Tower, rendered ─────────────────────────────────────
   Built in Blender (scripts/render_fusionfeed.py, iwt) on the painted
   upright 20x20 layout, in colour: the ice-blue cold tower and the cream,
   orange-traced hot tower joined at their heads, blue water filters, a
   blue-clad control building, teal transformers and chiller, the pink-
   banded enrichment cascade, finishing cells and deuterium sphere, lines
   colour-coded (water blue, catalyst green, deuterium pink). Live: water
   falling tray to tray in the towers' sight glasses, steam off the hot tower,
   the chiller's fans, the cascade glowing brighter stage by stage, the
   finishing cells, the sphere's fill, windows, ports, plate and lamp. */
const IWT_LAYOUT = {"glasses": [[-6.2, -10.59, 4.5, 25.5, 0], [0.2, -10.59, 4.5, 25.5, 1]], "steam": [1.45, -7.25, 32.1], "towers": [[-6.2, -8.0, 30.0, 2.5], [0.2, -8.0, 30.0, 2.5]], "filters": [[-16.0, 15.0, 4.05], [-13.0, 15.0, 4.05]], "ctrlWin": [[-16.832, 1.15, 2.0], [-15.236, 1.15, 2.0], [-13.64, 1.15, 2.0], [-12.044, 1.15, 2.0]], "pump": [-15.0, -15.0, 1.55], "chillFans": [[6.56, 13.6, 3.32, 1.4], [10.4, 13.6, 3.32, 1.4], [14.24, 13.6, 3.32, 1.4]], "cascade": [[4.0, -5.65, 5.5, 11.3], [6.0, -5.58, 4.7, 9.7], [8.0, -5.51, 3.9, 8.1], [10.0, -5.44, 3.1, 6.5]], "cells": [[5.05, -13.8, 1.86], [6.31, -13.8, 1.86], [7.57, -13.8, 1.86], [8.83, -13.8, 1.86], [10.09, -13.8, 1.86], [11.35, -13.8, 1.86]], "sphere": [15.0, -1.0, 4.3, 3.2], "frame": [-20, 20, -20, 20], "rect": [-20.3, 33.19, -36.259, 39.353]};
function _iwtOK(e) {
  return !!IWT_LAYOUT && (e.width || 20) === 20 && (e.height || 20) === 20 && (e._rotation || 0) === 0
    && !(typeof _imageFillsOff !== 'undefined' && _imageFillsOff) && !!AdvNukeArt.get('iwt_base') && !!AdvNukeArt.get('hyp_fan');
}
function _iwtArt(e, px, py, t) {
  const L = IWT_LAYOUT, F = _anFrame(e, px, py), { P, M } = F, S = TILE / 40, TAU = Math.PI * 2;
  const on = !!e.powered, active = on && !!e._waterConnected && !!e._hasAmmonia, accent = '#ff6eb4';
  const def = EntityDefs[T.WASHTOWER], fill = Math.min(1, (e._deuterium || 0) / (def.deuteriumCapacity || 1000));
  const dark = typeof DayNight !== 'undefined' ? DayNight.darkness() : 0;
  ctx.save();
  F.draw(AdvNukeArt.get('iwt_base'), L.rect);
  L.chillFans.forEach(([x, y, z, r], i) => _anFan(F, x, y, z, r, active ? t * 8 + i : i));
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  // water falling tray to tray down each tower's sight glass
  if (active) L.glasses.forEach(([x, y, z0, z1, hot]) => {
    for (let q = 0; q < 12; q++) { const p = (t * 0.6 + q / 12 + hot * 0.4) % 1, [gx, gy] = P(x, y, z1 - p * (z1 - z0)); _anGlow(gx, gy, 0.22 * M, hot ? '255,210,170' : '170,225,255', 0.7); }
  });
  // the enrichment cascade, brighter stage by stage
  L.cascade.forEach(([x, y, z0], i) => { const [gx, gy] = P(x, y, z0); _anGlow(gx, gy, (0.9 + i * 0.25) * M, '255,110,180', active ? (0.15 + i * 0.12) * (0.85 + 0.15 * Math.sin(t * 2.4 + i)) : 0.03); });
  // finishing cells cracking the heavy water
  L.cells.forEach(([x, y, z], i) => { const [gx, gy] = P(x, y, z); _anGlow(gx, gy, 0.6 * M, '255,140,200', active ? 0.35 + 0.3 * Math.max(0, Math.sin(t * 4 + i * 1.3)) : 0.04); });
  if (on) L.ctrlWin.forEach(([x, y, z]) => { const [wx, wy] = P(x, y, z); _anGlow(wx, wy, 0.8 * M, dark > 0.3 ? '255,226,160' : '120,200,230', dark > 0.3 ? 0.5 : 0.2); });
  L.filters.forEach(([x, y, z], i) => { const [lx, ly] = P(x, y, z); _anGlow(lx, ly, 0.35 * M, '96,224,255', active && Math.floor(t) % 2 === i ? 0.8 : 0.1); });
  { const [lx, ly] = P(...L.pump); _anGlow(lx, ly, 0.35 * M, active ? '96,255,128' : '255,80,60', on ? 0.8 : 0.1); }
  ctx.restore();
  // the deuterium sphere's fill
  { const [x, y, z, r] = L.sphere, [cx, cy] = P(x, y, z);
    if (fill > 0) { ctx.lineCap = 'round'; ctx.strokeStyle = on ? (fill > 0.97 && Math.sin(t * 6) > 0 ? '#ffd040' : accent) : '#6a3a52'; ctx.lineWidth = 0.22 * M;
      ctx.beginPath(); ctx.arc(cx, cy, (r + 0.35) * M, -Math.PI / 2, -Math.PI / 2 + TAU * fill); ctx.stroke(); ctx.lineCap = 'butt'; } }
  { const [sx, sy] = P(...L.steam); _wfSmoke(sx, sy, S * 0.9, t, '250,250,255', active, 0.55); }
  const st = typeof IsotopicWashTowerSystem !== 'undefined' ? IsotopicWashTowerSystem.getStubs(e) : null;
  if (st) {
    _portPipe(_portAnchor(e, px, py, F.W, F.H, st.waterIn), S, t, { fluid: '#40c0e0', label: 'H₂O IN', on: !!e._waterConnected, out: false, flow: active });
    _portPipe(_portAnchor(e, px, py, F.W, F.H, st.ammoniaIn), S, t, { fluid: '#40e070', label: 'NH₃ CAT', on: !!e._hasAmmonia, out: false, flow: active });
    _portPipe(_portAnchor(e, px, py, F.W, F.H, st.deuteriumOut), S, t, { fluid: '#ff6eb4', label: 'D₂ OUT', on: !!e._deuteriumPipeOut, out: true, flow: !!e._deuteriumPipeOut });
  }
  _wfPlate('ISOTOPIC WASH', px + F.W * 0.42, py + F.H * 0.97, S * 1.3, accent, on);
  _wfLamp(px + F.W - 7 * S, py + 7 * S, S, t, accent, on);
  ctx.restore();
}


/* ── Lithium Process Plant, rendered ───────────────────────────────────
   Built in Blender (scripts/render_fusionfeed.py, lpp) on the painted
   800 x 720 layout: roads, fenced pad, colour-coded pipe rack, lavender
   silos and evaporators, purple vats and leach tanks, the rust kiln with its
   burner and hoods, cyclone and stack, teal fan cells, the blue sawtooth
   hall, the ore canopy and hopper, clarifier, control room, cars and
   floodlight masts; the feeds from the ports are modelled. Live: the gantry
   crane travelling over the vats (lpp_crane), the fan cells, the kiln's
   burner and heat, the clarifier's turning bridge, crystals glinting,
   steam off the evaporators, stack smoke, the silo's fill, windows and
   floodlights at night, ports, plate and lamp. Unturned default size only. */
const LPP_LAYOUT = {"silos": [[-14.0, 11.5, 10.2, 2.5], [-9.0, 11.5, 10.2, 2.5]], "vats": [[-3.5, 11.5, 1.5, 1.65], [1.0, 11.5, 1.5, 1.65], [5.5, 11.5, 1.5, 1.65], [10.0, 11.5, 1.5, 1.65]], "craneRails": [-4.0, 10.5, 11.55, 3.0], "fans": [[14.5, 15.2, 3.27, 1.0], [17.5, 15.2, 3.27, 1.0]], "hallGlaze": [[-2.938, 1.5, 5.2], [-0.875, 1.5, 5.2], [1.188, 1.5, 5.2], [3.25, 1.5, 5.2], [5.312, 1.5, 5.2], [7.375, 1.5, 5.2], [9.438, 1.5, 5.2], [11.5, 1.5, 5.2]], "evap": [[15.0, 3.5, 13.7], [15.0, -1.5, 13.7]], "burner": [-14.3, -7.25, 1.9], "kiln": [-13.5, 7.0, -5.5, 1.3, 1.9], "stack": [11.0, -9.0, 14.6], "leach": [[6.0, -10.9, 3.05, 1.7], [10.4, -11.8, 3.05, 1.7]], "clarifier": [-14.0, 1.5, 1.5, 2.05], "ctrlWin": [[-7.6, -12.025, 1.8], [-6.45, -12.025, 1.8], [-5.3, -12.025, 1.8], [-4.15, -12.025, 1.8], [-3.0, -12.025, 1.8], [-1.85, -12.025, 1.8]], "floods": [[-18.5, 16.5, 7.8], [18.5, 16.5, 7.8], [-18.5, -17.0, 7.8], [18.5, -17.0, 7.8], [0.0, -3.0, 7.8]], "frame": [-20, 20, -18, 18], "rect": [-20.3, 26.159, -25.554, 26.96], "craneRect": [-1.1, 1.1, 10.7, 17.925]};
function _lppOK(e) {
  return !!LPP_LAYOUT && (e.width || 20) === 20 && (e.height || 18) === 18 && (e._rotation || 0) === 0
    && !(typeof _imageFillsOff !== 'undefined' && _imageFillsOff) && !!AdvNukeArt.get('lpp_base') && !!AdvNukeArt.get('lpp_crane') && !!AdvNukeArt.get('hyp_fan');
}
function _lppArt(e, px, py, t) {
  const L = LPP_LAYOUT, F = _anFrame(e, px, py), { P, M } = F, S = TILE / 40, TAU = Math.PI * 2;
  const def = EntityDefs[T.LITHIUMPROCESSPLANT], on = !!e.powered, active = on && !!e._oreConveyor && !!e._waterConnected, accent = '#c0a0ff';
  const fill = Math.min(1, (e._compound || 0) / (def.compoundCapacity || 300));
  const night = typeof DayNight !== 'undefined' && DayNight.darkness() > 0.3;
  ctx.save();
  F.draw(AdvNukeArt.get('lpp_base'), L.rect);
  L.fans.forEach(([x, y, z, r], i) => _anFan(F, x, y, z, r, on ? t * 8 + i : i));
  // the clarifier's bridge turning
  { const [cx, cy, z, r] = L.clarifier, [mx, my] = P(cx, cy, z), a = on ? t * 0.25 : 0.6;
    ctx.strokeStyle = '#e0b030'; ctx.lineWidth = 0.35 * M; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + Math.cos(a) * r * M, my + Math.sin(a) * r * M); ctx.stroke();
    ctx.strokeStyle = 'rgba(220,240,255,0.35)'; ctx.lineWidth = 0.12 * M; ctx.beginPath(); ctx.arc(mx, my, r * 0.75 * M, a - 0.6, a); ctx.stroke(); ctx.lineCap = 'butt'; }
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  // the kiln: burner flame and heat along the shell
  { const [bx, by, bz] = L.burner, [fx, fy] = P(bx, by, bz);
    if (active) { _anGlow(fx, fy, 2.4 * M, '255,150,50', 0.45 + 0.15 * Math.sin(t * 9)); const [k0, k1, ky, kr, kz] = L.kiln;
      for (let q = 0; q < 5; q++) { const [hx, hy] = P(k0 + (k1 - k0) * (0.08 + q * 0.12), ky, kz + kr); _anGlow(hx, hy, 1.2 * M, '255,120,40', 0.22 - q * 0.04); } } }
  // crystals glinting in the vats, the leach tanks swirling
  if (on) L.vats.forEach(([x, y, z, r], i) => { for (let q = 0; q < 4; q++) { const tw = Math.sin(t * (2 + q * 0.7) + i * 3 + q * 2); if (tw < 0.6) continue; const a = q * 1.7 + i, rr = r * (0.25 + q * 0.18), [gx, gy] = P(x + Math.cos(a) * rr, y + Math.sin(a) * rr, z); _anGlow(gx, gy, 0.25 * M, '240,235,255', (tw - 0.6) * 2); } });
  if (active) L.leach.forEach(([x, y, z, r], i) => { const a = t * 1.2 + i, [gx, gy] = P(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, z); _anGlow(gx, gy, 0.6 * M, '200,180,255', 0.35); });
  if (on) L.ctrlWin.forEach(([x, y, z]) => { const [wx, wy] = P(x, y, z); _anGlow(wx, wy, 0.6 * M, night ? '255,224,160' : '170,200,240', night ? 0.6 : 0.2); });
  if (on && night) L.floods.forEach(([x, y, z]) => { const [lx, ly] = P(x, y, z); _anGlow(lx, ly, 0.5 * M, '255,246,216', 0.9); _anGlow(lx, ly, 5 * M, '255,240,200', 0.12); });
  ctx.restore();
  // the gantry crane travelling over the vats
  { const [x0, x1] = L.craneRails, u = on ? 0.5 + 0.5 * Math.sin(t * 0.25) : 0.3; F.draw(AdvNukeArt.get('lpp_crane'), L.craneRect, x0 + (x1 - x0) * u); }
  // the first silo's fill, round its head
  { const [x, y, z, r] = L.silos[0], [cx, cy] = P(x, y, z);
    if (fill > 0) { const warn = on && fill > 0.85 && Math.sin(t * 6) > 0; ctx.lineCap = 'round'; ctx.strokeStyle = warn ? '#ff5030' : on ? accent : '#4a3c6a'; ctx.lineWidth = 0.22 * M;
      ctx.beginPath(); ctx.arc(cx, cy, (r * 0.75) * M, -Math.PI / 2, -Math.PI / 2 + TAU * fill); ctx.stroke(); ctx.lineCap = 'butt'; } }
  L.evap.forEach(([x, y, z], i) => { const [sx, sy] = P(x, y, z); _wfSmoke(sx, sy, S * 0.8, t + i, '250,248,255', active, 0.5); });
  { const [sx, sy] = P(...L.stack); _wfSmoke(sx, sy, S * 0.8, t, '200,196,206', active, 0.4); }
  const st = typeof LithiumProcessPlantSystem !== 'undefined' ? LithiumProcessPlantSystem.getStubs(e) : null;
  if (st) {
    _portBelt(_portAnchor(e, px, py, F.W, F.H, st.oreIn), S, t, { belt: '#b89cff', label: 'ORE IN', on: !!e._oreConveyor, out: false });
    _portBelt(_portAnchor(e, px, py, F.W, F.H, st.compoundOut), S, t, { belt: '#c0a0ff', label: 'CPD OUT', on: !!e._compoundConveyorOut, out: true });
    _portPipe(_portAnchor(e, px, py, F.W, F.H, st.waterIn), S, t, { fluid: '#40c0e0', label: 'H₂O IN', on: !!e._waterConnected, out: false, flow: active });
  }
  _wfLamp(px + F.W - 7 * S, py + 7 * S, S, t, accent, on);
  ctx.restore();
}


/* ── Liquid Storage Tank, rendered (scripts/render_fusionfeed.py ost) ──
   A white open-top tank in a concrete bund on gravel: navy wind girder,
   gauge board, sign, the nozzles out to its ports (ost_0 left, ost_1 right,
   as R turns it). Live: the floating roof (ost_roof) riding at the liquid's
   level, clipped to the rim so the near wall hides it as it sinks; the band
   (ost_band) in the liquid's colour; the gauge; the sign naming the liquid;
   vapour off the vent when full; ports, plate. 6x6 only (older 5x5 tanks
   keep the painted drawing). */
const OST_LAYOUT = {"0": {"gauge": [0.5, -3.26, 0.8, 5.4], "vent": [-2.9, 2.4, 7.05], "sign": [-2.7, -3.25, 2.0], "frame": [-6, 6, -6, 6], "tank": [-0.7, 0.8, 6.2, 3.9], "rect": [-6.3, 9.112, -9.782, 10.457]}, "1": {"gauge": [-0.5, -3.26, 0.8, 5.4], "vent": [2.9, 2.4, 7.05], "sign": [2.7, -3.25, 2.0], "frame": [-6, 6, -6, 6], "tank": [0.7, 0.8, 6.2, 3.9], "rect": [-6.3, 9.112, -9.782, 10.457]}, "bandRect": [-4.4, 4.4, -3.6, 8.78], "roofRect": [-4.4, 4.4, -3.6, 5.546], "ost": {"r": 3.9, "zt": 6.2, "y": 0.8, "dx": 0.7}};
const _ostBand = new Map();
function _ostOK(e) {
  return !!OST_LAYOUT && (e.width || 6) === 6 && (e.height || 6) === 6
    && !(typeof _imageFillsOff !== 'undefined' && _imageFillsOff) && !!AdvNukeArt.get('ost_0') && !!AdvNukeArt.get('ost_1') && !!AdvNukeArt.get('ost_roof') && !!AdvNukeArt.get('ost_band');
}
// How each liquid's surface looks in the tank (the UI colours stay in
// LIQUID_PALETTES): far / near body colours, how much the far wall mirrors in
// it, the sheen, and an extra: crude and fuel oil carry a faint rainbow film,
// acid fizzes.
const OST_SURFACE = {
  oil:   { far: '58,40,22',  near: '14,10,6',   refl: 0.20, sheen: '255,214,150', sheenA: 0.30, film: 0.10 },
  water: { far: '46,120,160', near: '10,44,74',  refl: 0.30, sheen: '215,240,255', sheenA: 0.40 },
  acid:  { far: '214,222,70', near: '120,140,20', refl: 0.12, sheen: '250,255,190', sheenA: 0.30, fizz: true },
  fuel:  { far: '214,160,44', near: '112,70,10',  refl: 0.18, sheen: '255,236,170', sheenA: 0.32, film: 0.14 },
};
function _ostArt(e, px, py, t) {
  const F = _anFrame(e, px, py), { P, M } = F, S = TILE / 40, TN = Math.tan(Math.PI / 6);
  const ports = OilSystem.resolveTankPorts(e), side = ports.right ? 1 : 0, L = OST_LAYOUT[String(side)];
  const cap = OilSystem.getTankCapacity(), fill = Math.max(0, Math.min(1, (e._crude || 0) / cap));
  const powered = !e._lightningDamaged, pal = LIQUID_PALETTES[e._liquidType] || LIQUID_PALETTES.oil;
  const [cx, cy, zt, r] = L.tank;
  const [rx, ry] = P(cx, cy, zt), rIn = (r - 0.13) * M;      // the rim opening (a circle in this view)
  const Sp = SplitPhase.wantStatic(), Ap = SplitPhase.wantOver();
  ctx.save();
  if (Sp) {
    F.draw(AdvNukeArt.get('ost_' + side), L.rect);
    // the band in the liquid's colour, on the outside of the shell only (its
    // far half used to land on the inside wall, a brown collar round the top)
    { const key = pal.top; let cv = _ostBand.get(key);
      if (!cv) { const im = AdvNukeArt.get('ost_band'); cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight;
        const g = cv.getContext('2d'); g.drawImage(im, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgb(${pal.top})`; g.fillRect(0, 0, cv.width, cv.height);
        g.globalCompositeOperation = 'destination-in'; g.drawImage(im, 0, 0); _ostBand.set(key, cv); }
      ctx.save(); ctx.beginPath(); ctx.rect(px - F.W, py - 2 * F.H, F.W * 3, F.H * 4); ctx.arc(rx, ry, r * M, 0, Math.PI * 2); ctx.clip('evenodd');
      F.draw(cv, OST_LAYOUT.bandRect, cx); ctx.restore(); }
    // the sign naming the liquid
    { const [sx, sy] = P(...L.sign); ctx.font = `bold ${Math.max(4, 0.42 * M)}px Courier New`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = powered ? `rgb(${pal.bot})` : '#4a4030'; ctx.fillText(pal.name, sx, sy); ctx.textBaseline = 'alphabetic'; }
  }
  if (Ap) {
    // Filling / draining: the level moved within the last second.
    const c = e._crude || 0;
    if (e._ostPrevC !== undefined && t !== e._ostPrevT) {
      if (c > e._ostPrevC + 1e-6) e._ostRiseT = t;
      else if (c < e._ostPrevC - 1e-6) e._ostFallT = t;
    }
    e._ostPrevC = c; e._ostPrevT = t;
    const filling = powered && fill < 0.999 && t - (e._ostRiseT ?? -99) < 1.0;
    const draining = powered && fill > 0.002 && t - (e._ostFallT ?? -99) < 1.0;
    const detail = Camera.zoom > 0.45;
    // Where the inflow comes in: the rim on the IN port's side.
    let inA = Math.PI;
    if (ports.in) { const a = _portAnchor(e, px, py, F.W, F.H, ports.in); inA = Math.atan2(a.y - ry, a.x - rx); }
    const ix = rx + Math.cos(inA) * rIn * 0.86, iy = ry + Math.sin(inA) * rIn * 0.86;

    // ── The liquid (Pierce, 2026-11-29: it used to be a roof deck sliding
    // up from the floor, then a flat disc). Lit by the tank's own interior:
    // the colour is multiplied over the sprite, so the wall's shadow lies
    // across it; the far wall is mirrored in it; deeper reads darker; a
    // meniscus where it meets the wall, a wet line above, and rings
    // spreading from wherever it pours in. Clipped to the rim opening, so the
    // near wall hides the surface while it is low.
    if (fill > 0.002) {
      const z = 0.55 + fill * (zt - 1.15), [lx, ly] = P(cx, cy, z), lr = rIn, depth = 1 - fill;
      ctx.save(); ctx.beginPath(); ctx.arc(rx, ry, rIn, 0, Math.PI * 2); ctx.clip();
      ctx.save(); ctx.beginPath(); ctx.arc(lx, ly, lr, 0, Math.PI * 2); ctx.clip();
      const su = OST_SURFACE[e._liquidType] || OST_SURFACE.oil;
      // the interior's own light and shadow, multiplied through
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = powered ? `rgb(${su.far})` : 'rgb(90,84,76)'; ctx.fillRect(lx - lr, ly - lr, lr * 2, lr * 2);
      ctx.globalCompositeOperation = 'source-over';
      // body: lighter toward the far wall (sky in it), darker near
      const body = ctx.createLinearGradient(lx, ly - lr, lx, ly + lr);
      body.addColorStop(0, `rgba(${su.far},0.92)`); body.addColorStop(0.6, `rgba(${su.near},0.95)`); body.addColorStop(1, `rgba(${su.near},0.97)`);
      ctx.fillStyle = powered ? body : 'rgba(40,36,30,0.95)'; ctx.fillRect(lx - lr, ly - lr, lr * 2, lr * 2);
      // the far wall mirrored in the surface
      if (detail) {
        const my = ly - lr;
        ctx.save(); ctx.globalAlpha = su.refl; ctx.translate(0, 2 * my); ctx.scale(1, -1);
        F.draw(AdvNukeArt.get('ost_' + side), L.rect); ctx.restore();
      }
      // deeper = darker (the walls shut the light out)
      ctx.fillStyle = `rgba(0,0,0,${(0.04 + 0.28 * depth).toFixed(3)})`; ctx.fillRect(lx - lr, ly - lr, lr * 2, lr * 2);
      // a soft sheen across the far side
      const sh = ctx.createRadialGradient(lx + lr * 0.25, ly - lr * 0.55, 0, lx + lr * 0.25, ly - lr * 0.55, lr * 0.75);
      sh.addColorStop(0, `rgba(${su.sheen},${(su.sheenA * (1 - 0.45 * depth)).toFixed(3)})`); sh.addColorStop(1, `rgba(${su.sheen},0)`);
      ctx.fillStyle = sh; ctx.fillRect(lx - lr, ly - lr, lr * 2, lr * 2);
      // an oil film: a faint rainbow drifting across crude and fuel oil
      if (su.film && powered && detail) {
        const a = t * 0.05, fx0 = lx + Math.cos(a) * lr * 0.3, fy0 = ly - lr * 0.3 + Math.sin(a * 1.3) * lr * 0.15;
        const fg = ctx.createLinearGradient(fx0 - lr * 0.5, fy0 - lr * 0.2, fx0 + lr * 0.5, fy0 + lr * 0.2);
        ['255,80,80', '255,200,60', '80,220,120', '80,160,255', '200,90,255'].forEach((c, i, arr) => fg.addColorStop(i / (arr.length - 1), `rgba(${c},${(su.film / 3).toFixed(3)})`));
        ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = fg;
        // three nested ovals, so the film fades out at its edge instead of ending in a line
        for (const k of [1, 0.72, 0.45]) { ctx.beginPath(); ctx.ellipse(fx0, fy0, lr * 0.6 * k, lr * 0.26 * k, -0.35 + 0.2 * Math.sin(a), 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
      }
      // acid fizzes: small bubbles rising and popping all over
      if (su.fizz && powered && detail) {
        for (let k = 0; k < 18; k++) {
          const h1 = Math.sin(k * 12.9898) * 43758.5453, h2 = Math.sin(k * 78.233) * 12345.678;
          const fx = h1 - Math.floor(h1), fy = h2 - Math.floor(h2), ph = (t * (0.5 + fx * 0.6) + fy) % 1;
          const bx = lx + (fx * 2 - 1) * lr * 0.85, by = ly + (fy * 2 - 1) * lr * 0.85;
          ctx.strokeStyle = `rgba(${su.sheen},${(0.5 * (1 - ph)).toFixed(3)})`; ctx.lineWidth = 0.03 * M;
          ctx.beginPath(); ctx.arc(bx, by, (0.04 + 0.08 * ph) * M, 0, Math.PI * 2); ctx.stroke();
        }
      }
      // rings spreading from where the inflow lands; a still tank is still
      if (powered && detail) {
        const fx = lx + (ix - rx), fy = ly + (iy - ry);        // under the inlet, on the surface
        ctx.lineWidth = 0.06 * M;
        if (filling) for (let k = 0; k < 4; k++) {
          const ph = (t * 0.9 + k / 4) % 1;
          ctx.strokeStyle = `rgba(${su.sheen},${((1 - ph) * 0.35).toFixed(3)})`;
          ctx.beginPath(); ctx.arc(fx, fy, lr * 0.9 * ph, 0, Math.PI * 2); ctx.stroke();
        }
        if (draining && !filling) {                           // a slow swirl toward the outlet
          ctx.strokeStyle = `rgba(${su.sheen},0.14)`;
          for (let k = 0; k < 2; k++) { const a0 = -t * 0.6 + k * Math.PI; ctx.beginPath(); ctx.arc(lx, ly, lr * (0.35 + 0.2 * k), a0, a0 + 1.2); ctx.stroke(); }
        }
      }
      ctx.restore();   // liquid clip
      // meniscus: the far edge catching the light; a wet stain on the wall just above
      ctx.lineWidth = 0.1 * M;
      ctx.strokeStyle = `rgba(${(OST_SURFACE[e._liquidType] || OST_SURFACE.oil).sheen},${powered ? 0.22 : 0.08})`;
      ctx.beginPath(); ctx.arc(lx, ly, lr - 0.05 * M, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      ctx.lineWidth = 0.22 * M; ctx.strokeStyle = 'rgba(20,14,8,0.16)';
      ctx.beginPath(); ctx.arc(lx, ly - 0.16 * M, lr - 0.02 * M, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      ctx.restore();   // rim clip
    }
    // the fill pipe over the rim, and the stream pouring from it while filling
    { const ox = rx + Math.cos(inA) * rIn * 1.04, oy = ry + Math.sin(inA) * rIn * 1.04;
      ctx.strokeStyle = '#5a6068'; ctx.lineCap = 'round'; ctx.lineWidth = 0.34 * M;
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ix, iy); ctx.stroke();
      ctx.strokeStyle = '#8a9098'; ctx.lineWidth = 0.12 * M;
      ctx.beginPath(); ctx.moveTo(ox, oy - 0.08 * M); ctx.lineTo(ix, iy - 0.08 * M); ctx.stroke();
      ctx.lineCap = 'butt';
      if (filling) {
        const z = 0.55 + fill * (zt - 1.15), drop = (zt - 0.15 - z) * TN * M;
        ctx.save(); ctx.beginPath(); ctx.arc(rx, ry, rIn, 0, Math.PI * 2); ctx.clip();
        const w0 = 0.22 * M, w1 = 0.12 * M, wob = Math.sin(t * 9) * 0.03 * M;
        const sg = ctx.createLinearGradient(ix, iy, ix, iy + drop);
        const su2 = OST_SURFACE[e._liquidType] || OST_SURFACE.oil;
        sg.addColorStop(0, `rgba(${su2.far},0.95)`); sg.addColorStop(1, `rgba(${su2.near},0.9)`);
        ctx.fillStyle = sg;
        ctx.beginPath(); ctx.moveTo(ix - w0 / 2, iy); ctx.lineTo(ix + w0 / 2, iy);
        ctx.lineTo(ix + w1 / 2 + wob, iy + drop); ctx.lineTo(ix - w1 / 2 + wob, iy + drop); ctx.closePath(); ctx.fill();
        // a highlight running down it, and foam where it lands
        ctx.strokeStyle = `rgba(${su2.sheen},0.5)`; ctx.lineWidth = 0.04 * M;
        const u = (t * 2.2) % 1;
        ctx.beginPath(); ctx.moveTo(ix - w0 * 0.15, iy + drop * u * 0.6); ctx.lineTo(ix - w1 * 0.15 + wob, iy + drop * Math.min(1, u * 0.6 + 0.35)); ctx.stroke();
        if (fill > 0.002) {
          for (let k = 0; k < 5; k++) {
            const a = t * 5 + k * 1.3, d = (0.12 + 0.1 * Math.sin(a * 1.7)) * M;
            ctx.fillStyle = `rgba(${su2.sheen},${(0.35 + 0.2 * Math.sin(a)).toFixed(3)})`;
            ctx.beginPath(); ctx.arc(ix + wob + Math.cos(a) * d, iy + drop + Math.sin(a) * d * 0.5, 0.07 * M, 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.restore();
      }
    }
    // the gauge board
    { const [gx, gy, z0, z1] = L.gauge, [ax, ay] = P(gx, gy, z0), [, by] = P(gx, gy, z0 + (z1 - z0) * fill);
      if (fill > 0) { ctx.fillStyle = powered ? `rgba(${pal.top},0.95)` : 'rgba(90,80,60,0.8)'; ctx.fillRect(ax - 0.1 * M, by, 0.2 * M, ay - by); } }
    { const [vx, vy] = P(...L.vent); _wfSmoke(vx, vy, S * 0.5, t, pal.vapor ? parseInt(pal.vapor.slice(1, 3), 16) + ',' + parseInt(pal.vapor.slice(3, 5), 16) + ',' + parseInt(pal.vapor.slice(5, 7), 16) : '220,220,220', powered && fill > 0.85, 0.35); }
    const fluid = '#' + pal.top.split(',').map(v => (+v).toString(16).padStart(2, '0')).join('');
    const conn = !!e._pipeConnected;
    [[ports.in, 'IN', false], [ports.out, 'OUT', true]].forEach(([stub, label, out]) => {
      if (!stub) return;
      _portPipe(_portAnchor(e, px, py, F.W, F.H, stub), S, t, { fluid, label: ports.known ? label : null, on: conn, out, flow: conn && fill > 0 });
    });
    const statusText = !powered ? 'OFFLINE' : fill > 0.001 ? `${pal.name} ${Math.round(fill * 100)}%` : 'EMPTY';
    _wfPlate(statusText, px + F.W / 2 + (side ? 0.7 : -0.7) * M, py + F.H * 0.955, S, !powered ? '#8a7a50' : `rgb(${pal.label})`, powered);
  }
  ctx.restore();
}
// The rendered tank is split: sprite, outside band and sign cached; the
// liquid, its inflow, the gauge, ports and plate drawn live, so the surface
// moves at the frame rate (as the pump jacks' beams do).
RenderSplit.register(T.OILSTORAGE, {
  applies: (e) => _ostOK(e),
  alwaysLive: true,
  key(e) { return (e._liquidType || '-') + (e._lightningDamaged ? 'x' : '-') + (OilSystem.resolveTankPorts(e).right ? 'r' : 'l'); },
});
