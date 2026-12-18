/* ═══════════════════════════════════════════════════════════════════
   EVENTS PANEL
   Click the clock (bottom left: season, day, time) to open the town's
   calendar: what is on now, what is still to come this season, and when
   the season turns. Everything it shows is read from SeasonalEvents,
   Seasons and WeatherEventSystem; it keeps no state of its own beyond
   being open or shut.
   ═══════════════════════════════════════════════════════════════════ */

const EventsPanel = (() => {
  let timer = null;
  let lastHtml = '';
  const el   = () => document.getElementById('events-panel');
  const esc  = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

  const hourLen = () => DayNight.secondsPerGameHour();
  const dayLen  = () => hourLen() * 24;
  // "10:00" or "10:00 AM", the way the clock itself is set to read.
  function clockAt(sec) {
    const h = ((sec / dayLen()) % 1) * 24, hh = Math.floor(h + 1e-6);
    const mm = String(Math.floor(((h + 1e-6) % 1) * 60)).padStart(2, '0');
    if (DayNight.isUse24Hour()) return `${String(hh).padStart(2, '0')}:${mm}`;
    return `${hh % 12 === 0 ? 12 : hh % 12}:${mm} ${hh < 12 ? 'AM' : 'PM'}`;
  }
  function whenText(at) {
    const days = Math.floor(at / dayLen()) - Math.floor(DayNight.getElapsed() / dayLen());
    const day  = days <= 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`;
    return `${day} · ${clockAt(at)}`;
  }

  function row(icon, name, when, lines, cls = '') {
    return `<div class="evp-item ${cls}"><div class="evp-top"><span class="evp-name"><span class="evp-icon">${icon}</span>${esc(name)}</span>` +
           `<span class="evp-when">${esc(when)}</span></div>${lines.map(l => `<div class="evp-line${l.cls ? ' ' + l.cls : ''}">${esc(l.text)}</div>`).join('')}</div>`;
  }

  function build() {
    const seasons = typeof Seasons !== 'undefined' && Seasons.enabled();
    const away    = typeof ContractSystem !== 'undefined' && ContractSystem.isAway && ContractSystem.isAway();
    let html = '';

    if (seasons) {
      html += `<div class="evp-season"><span>${Seasons.icon()} ${esc(Seasons.name())} · day ${Seasons.dayOfSeason()} of ${Seasons.SEASON_DAYS}</span>` +
              `<span class="evp-dim">Day ${DayNight.day()}</span></div>`;
    }

    // ── On now ──
    let nowRows = '';
    const live = seasons && typeof SeasonalEvents !== 'undefined' ? SeasonalEvents.getLive() : null;
    if (live) {
      const ev  = SeasonalEvents.EVENTS.find(e => e.id === live.id);
      const hrs = Math.max(1, Math.ceil((live.end - DayNight.getElapsed()) / hourLen()));
      const lines = [{ text: live.blurb }];
      if (live.twist) lines.push({ text: `Twist: ${live.twist}` });
      if (live.pledged) lines.push({ text: `${live.gold ? 'Gold pledge' : 'Pledge'}: keep ${ev.pledge.what} lit · ${Math.round(live.share * 100)}% so far`, cls: live.share >= live.pass ? 'good' : 'warn' });
      nowRows += row(ev.icon, ev.name, `${hrs}h left`, lines, ev.hazard ? 'hazard' : 'live');
    }
    const wx = typeof WeatherEventSystem !== 'undefined' ? WeatherEventSystem.getActiveEvent() : null;
    if (wx) {
      const label = WeatherEventSystem.labelOf(wx);
      const sp = label.indexOf(' ');
      nowRows += row(sp > 0 ? label.slice(0, sp) : '☁', sp > 0 ? label.slice(sp + 1) : label, 'Now', [{ text: 'Weather over the city right now.' }], 'hazard');
    }
    // A launch count at the spaceport: live once propellant is loading, a date before that.
    const launch = !away && typeof LaunchSystem !== 'undefined' ? LaunchSystem.getNext() : null;
    const surge = launch ? `${(launch.peakKw / 1000).toFixed(1)} MW` : '';
    if (launch && launch.fuelling) {
      const left = Math.max(0, launch.at - DayNight.getElapsed());
      const when = left > 99 ? `${Math.max(1, Math.ceil(left / hourLen() * 60))} min to liftoff` : `T-${Math.ceil(left)}s`;
      nowRows += row('🚀', `Starhaven launch: mission ${launch.mission}`, when,
        [{ text: `Propellant loading: the count draws up to ${surge}.` }, { text: `Starhaven needs ${surge} available at liftoff, or the launch is scrubbed.`, cls: 'warn' }], 'live');
    }
    if (nowRows) html += `<div class="evp-head">On now</div>${nowRows}`;

    // ── Coming up ──
    html += '<div class="evp-head">Coming up</div>';
    if (launch && !launch.fuelling) {
      html += row('🚀', `Starhaven launch: mission ${launch.mission}`, whenText(launch.at),
        [{ text: `${launch.cls}: Starhaven needs ${surge} available at liftoff, or the launch is scrubbed.` }, { text: `Have it there for a ${typeof formatMoney === 'function' ? formatMoney(launch.bonus) : '$' + launch.bonus} bonus.`, cls: 'dim' }], 'live');
    }
    if (!seasons) {
      html += '<div class="evp-empty">Seasons are off in this world, so the town keeps no calendar.</div>';
    } else {
      if (away) html += '<div class="evp-empty">You are away on a contract: the calendar at home is paused until you return.</div>';
      const next = SeasonalEvents.getSchedule().filter(s => s.phase === 'pending' || s.phase === 'warned').sort((a, b) => a.at - b.at);
      for (const s of next) {
        const lines = [{ text: s.blurb }];
        // A twist is news the day before, not a season ahead.
        if (s.twist && s.phase === 'warned') lines.push({ text: `Twist: ${s.twist}` });
        if (!s.relevant)    lines.push({ text: 'Nothing in town takes part in this one yet.', cls: 'dim' });
        else if (s.what)    lines.push({ text: `${s.gold ? 'Gold pledge' : 'Pledge'}: keep ${s.what} lit throughout for ${s.gold ? 'a double' : 'a'} bonus.`, cls: 'dim' });
        html += row(s.icon, s.name, whenText(s.at), lines, s.hazard ? 'hazard' : '');
      }
      if (!next.length) html += '<div class="evp-empty">Nothing else on the calendar this season.</div>';
      const d = Seasons.daysToNext();
      html += row('📅', `${Seasons.nextName()} begins`, `In ${plural(d, 'day')}`, [{ text: 'A new season brings a new calendar.', cls: 'dim' }], 'turn');
    }
    return html;
  }

  // ── The drawn calendar (seasonal_ui.js) ──────────────────────────
  // Same content as build() below, laid out as the town's almanac: the
  // season's fourteen days in a strip with each event on its day, what is
  // on now with its pledge bulbs, then a tear-off date stub per event.
  function buildDrawn() {
    const ui = SeasonalUI;
    const seasons = typeof Seasons !== 'undefined' && Seasons.enabled();
    const away    = typeof ContractSystem !== 'undefined' && ContractSystem.isAway && ContractSystem.isAway();
    const today   = Math.floor(DayNight.getElapsed() / dayLen());
    let html = '';
    const sec = (t) => `<div class="sui-sec">${esc(t)}</div>`;
    const stub = (ec, big, small, extra) => `<div class="sui-date" style="--ec:${ec}"><b>${big}</b><i>${small}</i>${extra ? `<em>${extra}</em>` : ''}</div>`;
    const lineHtml = (l) => `<div class="sui-txt${l.cls ? ' ' + l.cls : ''}">${esc(l.text)}</div>`;

    let sched = [];
    if (seasons) {
      const idx = Seasons.index(), col = ui.SEASON_COL[idx], dos = Seasons.dayOfSeason();
      html += `<div class="sui-head" style="--sc:${col}">${ui.badge(ui.seasonKey(idx), col, 34)}` +
              `<div class="sui-head-t"><b>${esc(Seasons.name())}</b><span>DAY ${dos} OF ${Seasons.SEASON_DAYS} · YEAR ${SeasonalEvents.year ? SeasonalEvents.year() : 1} · DAY ${DayNight.day()}</span></div></div>`;
      // Almanac strip: each day of the season, today marked, events on theirs.
      sched = typeof SeasonalEvents !== 'undefined' ? SeasonalEvents.getSchedule() : [];
      const startDay = today - (dos - 1);
      let cells = '';
      for (let d = 1; d <= Seasons.SEASON_DAYS; d++) {
        const abs = startDay + d - 1;
        const evs = sched.filter(x => Math.floor(x.at / dayLen()) === abs);
        const ev  = evs.length ? SeasonalEvents.EVENTS.find(e => e.id === evs[0].id) : null;
        // An event nothing in town takes part in yet is pencilled in, greyed.
        const off = ev && !evs[0].relevant && evs[0].phase !== 'live';
        const cls = ['sui-dc', d < dos ? 'past' : '', d === dos ? 'today' : '', ev ? 'ev' : '', ev && (evs[0].phase === 'done' || off) ? 'done' : ''].join(' ');
        cells += `<div class="${cls}" style="--sc:${col}${ev ? `;--ec:${off ? '#5b7183' : ui.colourOf(ev)}` : ''}" title="Day ${d}${ev ? ': ' + esc(ev.name) : ''}">${ev ? ui.icon(ev.id, 13) : ''}<span>${d}</span></div>`;
      }
      html += `<div class="sui-almanac">${cells}</div><div class="sui-axis"><span>${esc(Seasons.name().toUpperCase())}</span><span>${esc(Seasons.nextName().toUpperCase())} ›</span></div>`;
    }

    // ── On now ──
    let nowRows = '';
    const live = seasons && typeof SeasonalEvents !== 'undefined' ? SeasonalEvents.getLive() : null;
    if (live) {
      const ev  = SeasonalEvents.EVENTS.find(e => e.id === live.id);
      const ec  = ui.colourOf(ev);
      const hrs = Math.max(1, Math.ceil((live.end - DayNight.getElapsed()) / hourLen()));
      let body = lineHtml({ text: live.blurb });
      if (live.twist) body += lineHtml({ text: `Twist: ${live.twist}` });
      if (live.pledged) {
        const ok = live.share >= live.pass;
        body += ui.meter(live.share, ev.hazard ? 'hazard' : 'live', `<span style="color:${ok ? '#5fdc8a' : '#f0c040'}">${Math.round(live.share * 100)}%</span>`) +
                lineHtml({ text: `${live.gold ? 'Gold pledge' : 'Pledge'}: keep ${ev.pledge.what} lit`, cls: ok ? 'good' : 'warn' });
      }
      nowRows += `<div class="sui-now" style="--ec:${ec}">${ui.eventBadge(ev, 38)}<div class="sui-now-b"><div class="sui-now-n"><b>${esc(ev.name)}</b><span>${hrs}H LEFT</span></div>${body}</div></div>`;
    }
    const wx = typeof WeatherEventSystem !== 'undefined' ? WeatherEventSystem.getActiveEvent() : null;
    if (wx) {
      const label = WeatherEventSystem.labelOf(wx);
      const sp = label.indexOf(' ');
      nowRows += `<div class="sui-row" style="--ec:#8fc8ee">${stub('#8fc8ee', ui.icon('weather', 20), 'NOW')}<div class="sui-row-b"><div class="sui-row-n">${esc(sp > 0 ? label.slice(sp + 1) : label)}</div>${lineHtml({ text: 'Weather over the city right now.' })}</div></div>`;
    }
    const launch = !away && typeof LaunchSystem !== 'undefined' ? LaunchSystem.getNext() : null;
    const surge = launch ? `${(launch.peakKw / 1000).toFixed(1)} MW` : '';
    const launchRow = (whenBig, whenSmall, lines) => `<div class="sui-row" style="--ec:#c9a7ff">${stub('#c9a7ff', whenBig, whenSmall)}<div class="sui-row-b"><div class="sui-row-n">${ui.icon('rocket', 14)}Starhaven launch: mission ${esc(launch.mission)}</div>${lines.map(lineHtml).join('')}</div></div>`;
    if (launch && launch.fuelling) {
      const left = Math.max(0, launch.at - DayNight.getElapsed());
      const when = left > 99 ? `${Math.max(1, Math.ceil(left / hourLen() * 60))}m` : `T-${Math.ceil(left)}`;
      nowRows += launchRow(when, 'LIFTOFF', [{ text: `Propellant loading: the count draws up to ${surge}.` }, { text: `Starhaven needs ${surge} available at liftoff, or the launch is scrubbed.`, cls: 'warn' }]);
    }
    if (nowRows) html += sec('On now') + nowRows;

    // ── Coming up ──
    html += sec('Coming up');
    const dayStub = (at) => { const d = Math.floor(at / dayLen()) - today; return d <= 0 ? ['TDY', 'TODAY'] : d === 1 ? ['TMR', 'TOMORROW'] : [String(d), 'DAYS']; };
    if (launch && !launch.fuelling) {
      const [b, sm] = dayStub(launch.at);
      html += launchRow(b, sm, [{ text: `${launch.cls}: Starhaven needs ${surge} available at liftoff, or the launch is scrubbed.` }, { text: `Have it there for a ${typeof formatMoney === 'function' ? formatMoney(launch.bonus) : '$' + launch.bonus} bonus.`, cls: 'dim' }]);
    }
    if (!seasons) {
      html += '<div class="sui-empty">Seasons are off in this world, so the town keeps no calendar.</div>';
    } else {
      if (away) html += '<div class="sui-empty">You are away on a contract: the calendar at home is paused until you return.</div>';
      const next = sched.filter(s => s.phase === 'pending' || s.phase === 'warned').sort((a, b) => a.at - b.at);
      for (const s of next) {
        const ev = SeasonalEvents.EVENTS.find(e => e.id === s.id);
        const ec = s.relevant ? ui.colourOf(ev) : '#5b7183';
        const [b, sm] = dayStub(s.at);
        const lines = [{ text: s.blurb }];
        // A twist is news the day before, not a season ahead.
        if (s.twist && s.phase === 'warned') lines.push({ text: `Twist: ${s.twist}` });
        if (!s.relevant)    lines.push({ text: 'Nothing in town takes part in this one yet.', cls: 'dim' });
        else if (s.what)    lines.push({ text: `${s.gold ? 'Gold pledge' : 'Pledge'}: keep ${s.what} lit throughout for ${s.gold ? 'a double' : 'a'} bonus.`, cls: 'dim' });
        html += `<div class="sui-row${s.relevant ? '' : ' off'}" style="--ec:${ec}">${stub(ec, b, sm, clockAt(s.at))}<div class="sui-row-b">` +
                `<div class="sui-row-n">${ui.icon(s.id, 14)}${esc(s.name)}${s.hazard ? '<span class="sui-tag">HAZARD</span>' : ''}${s.gold ? '<span class="sui-tag gold">GOLD</span>' : ''}</div>${lines.map(lineHtml).join('')}</div></div>`;
      }
      if (!next.length) html += '<div class="sui-empty">Nothing else on the calendar this season.</div>';
      const d = Seasons.daysToNext(), ni = (Seasons.index() + 1) % 4, nc = ui.SEASON_COL[ni];
      html += `<div class="sui-row" style="--ec:${nc}">${stub(nc, String(d), d === 1 ? 'DAY' : 'DAYS')}<div class="sui-row-b"><div class="sui-row-n">${ui.icon(ui.seasonKey(ni), 14)}${esc(Seasons.nextName())} begins</div>${lineHtml({ text: 'A new season brings a new calendar.', cls: 'dim' })}</div></div>`;
    }
    return html;
  }

  function refresh() {
    const p = el();
    if (!p || !p.classList.contains('visible')) return;
    const drawn = typeof SeasonalUI !== 'undefined';
    p.classList.toggle('sui-cal', drawn);
    const html = drawn ? buildDrawn() : build();
    if (html === lastHtml) return;      // leave the DOM alone unless something changed
    lastHtml = html;
    document.getElementById('evp-body').innerHTML = html;
  }

  function open() {
    const p = el();
    if (!p) return;
    p.classList.add('visible');
    lastHtml = '';
    refresh();
    if (!timer) timer = setInterval(refresh, 500);
  }
  function close() {
    const p = el();
    if (p) p.classList.remove('visible');
    if (timer) { clearInterval(timer); timer = null; }
  }
  const isOpen = () => !!el()?.classList.contains('visible');
  const toggle = () => (isOpen() ? close() : open());

  document.getElementById('clock')?.addEventListener('click', toggle);
  document.getElementById('evp-close')?.addEventListener('click', e => { e.stopPropagation(); close(); });

  return { open, close, toggle, isOpen, refresh };
})();
