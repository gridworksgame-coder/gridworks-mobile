/* ═══════════════════════════════════════════════════════════════════
   SEASONAL EVENTS
   The town's calendar: festivals, rushes and the odd natural hazard,
   three per season (drawn from that season's five or six), each on a day of its own.

   Weather (weather_events.js) is the sky doing things to the grid. These
   are the PEOPLE doing things to it: a spring fair that has every shop on
   the square lit late, an exam season with the schools open till ten, a
   festival of lights in the dark of winter. Each one:

     • is announced a day ahead, so there is time to line up supply
     • pulls harder on the buildings it involves while it runs
       (power_network.js reads demandMult per consumer)
     • carries a pledge: keep every one of those buildings lit for the
       whole event and the town pays a bonus, sized off what those same
       buildings pay you, so it stays worth having in the late game
     • sometimes brings weather of its own (gales, a cold snap)

   Home only. On a contract site the calendar is frozen with the rest of
   the home city (game_loop.js does not tick it while away), and DayNight
   holds the site's clock there, which is not home's.
   ═══════════════════════════════════════════════════════════════════ */

const SeasonalEvents = (() => {

  // Who an effect or pledge is about. `homes` is a plain house (no
  // subtype); `subs` match a building's commercialSubtype whatever its type.
  const CUSTOMER = () => [T.HOUSE, T.COMMERCIAL, T.INDUSTRIAL];
  function matches(sel, e) {
    if (!sel || !e) return false;
    if (sel.homes && e.type === T.HOUSE && !e.commercialSubtype) return true;
    if (sel.shops && e.type === T.COMMERCIAL) return true;
    if (sel.industry && e.type === T.INDUSTRIAL) return true;
    if (sel.lamps && e.type === T.LAMP) return true;
    if (sel.subs && e.commercialSubtype && sel.subs.includes(e.commercialSubtype)) return true;
    if (sel.types && sel.types().includes(e.type)) return true;
    return false;
  }
  // Building types outside houses, shops and industry an event can be about
  // (`sel.types`, a function so T is read once the game has loaded).
  const RESEARCH_T = () => [T.RESEARCH, T.RESEARCH2, T.RESEARCH3, T.MK4RESEARCH, T.MK5RESEARCH, T.UNIVERSITY].filter(Boolean);
  const CIVIC_T    = () => [T.TOWNHALL, T.GOVBUILDING].filter(Boolean);

  // ── The calendar ─────────────────────────────────────────────────
  //
  //   start   hour of the day it begins      hours   how long it runs
  //   effects [{ sel, mult }]                 pledge  who has to stay lit
  //   weather a weather event it brings (only if the sky is quiet)
  //   weatherLabel  what the panels call that weather, if not its own name
  //   noRain  no rain for the whole event: rain already falling is ended,
  //           and EventSystem holds its rain timers off until it is over
  const NIGHTLIFE = ['venue', 'stadium', 'nightclub', 'jazzbar', 'disco', 'superclub', 'supperclub', 'holoarena', 'skycasino', 'bowling'];
  const FOOD      = ['restaurant', 'finedining', 'fastfood', 'donutshop', 'hotdog', 'pizzeria', 'cafe', 'bakery'];
  const HOTELS    = ['hotel', 'motel', 'resorthotel', 'boutiquehotel', 'marina', 'hotsprings'];
  const FARMS     = ['vineyard', 'verticalfarm', 'glasshouse', 'cannery', 'fertilizer', 'bottling', 'fishhatchery'];
  const RETAIL    = ['mall', 'galleria', 'arcade', 'clothing', 'cardealer', 'cornerstore', 'grocery', 'pharmacy'];
  const CHILLED   = ['coldstorage', 'coldchain', 'grocery', 'cornerstore', 'icerink', 'aquarium'];
  const LEARNING  = ['school', 'library', 'sciencemuseum'];
  const CINEMAS   = ['movietheater', 'rialto'];
  const STADIUMS  = ['stadium', 'holoarena'];
  const BARS      = ['jazzbar', 'nightclub', 'disco', 'superclub', 'supperclub', 'bowling', 'venue'];

  const EVENTS = [
    // ── Spring ──
    { id: 'springfair', season: 0, icon: '🎡', name: 'Spring Fair', start: 10, hours: 11,
      blurb: 'Stalls and rides on the square: shops and eateries trade late.',
      effects: [{ sel: { shops: true }, mult: 1.35 }, { sel: { subs: ['amusementpark', 'pavilion', ...FOOD] }, mult: 1.3 }],
      pledge: { sel: { shops: true }, what: 'every shop and business' } },
    { id: 'exams', season: 0, icon: '📚', name: 'Exam Season', start: 7, hours: 15,
      blurb: 'Schools and libraries stay open late for revision.',
      effects: [{ sel: { subs: LEARNING }, mult: 1.7 }, { sel: { homes: true }, mult: 1.05 }],
      pledge: { sel: { subs: LEARNING }, what: 'every school and library' } },
    { id: 'planting', season: 0, icon: '🌱', name: 'Planting Season', start: 5, hours: 20,
      blurb: 'Farms, greenhouses and canneries run flat out to get the year in.',
      effects: [{ sel: { subs: FARMS }, mult: 1.5 }],
      pledge: { sel: { subs: FARMS }, what: 'every farm and food plant' } },
    { id: 'springclean', season: 0, icon: '🧹', name: 'Spring Cleaning Weekend', start: 8, hours: 12,
      blurb: 'Every washing machine and vacuum in town is running.',
      effects: [{ sel: { homes: true }, mult: 1.2 }],
      pledge: { sel: { homes: true }, what: 'every home' } },
    { id: 'springfloods', season: 0, icon: '🌊', name: 'Spring Floods', start: 3, hours: 10, hazard: true,
      blurb: 'Meltwater and heavy rain: the river is up and the storm drains are pumping.',
      weather: 'rainstorm',
      effects: [{ sel: { subs: ['watertreat', 'desal'] }, mult: 1.6 }, { sel: { homes: true }, mult: 1.1 }],
      pledge: { sel: { homes: true }, what: 'every home through the floods' } },

    // ── Summer ──
    { id: 'musicfest', season: 1, icon: '🎶', name: 'Summer Music Festival', start: 16, hours: 10,
      blurb: 'Three stages and a late licence. Half the town is out; the other half is at the bars.',
      effects: [{ sel: { subs: [...NIGHTLIFE, 'amusementpark', 'waterpark'] }, mult: 1.8 }, { sel: { subs: FOOD }, mult: 1.3 }, { sel: { homes: true }, mult: 0.9 }],
      pledge: { sel: { shops: true }, what: 'every venue, shop and bar' } },
    { id: 'tourists', season: 1, icon: '🏖', name: 'Tourist Peak', start: 8, hours: 24,
      blurb: 'Every room in town is booked and the air conditioning never stops.',
      effects: [{ sel: { subs: HOTELS }, mult: 1.5 }, { sel: { subs: FOOD }, mult: 1.3 }],
      pledge: { sel: { subs: [...HOTELS, ...FOOD] }, what: 'every hotel and restaurant' } },
    { id: 'icecream', season: 1, icon: '🍦', name: 'Cold Chain Crunch', start: 11, hours: 9,
      blurb: 'The hottest day of the year: fridges, freezers and the ice rink are working hard.',
      effects: [{ sel: { subs: CHILLED }, mult: 1.4 }],
      pledge: { sel: { subs: CHILLED }, what: 'every cold store and grocer' } },
    { id: 'midsummer', season: 1, icon: '🔥', name: 'Midsummer Night', start: 19, hours: 7,
      blurb: 'Bonfires, street parties and every lamp in town lit till dawn.',
      effects: [{ sel: { lamps: true }, mult: 1.5 }, { sel: { subs: [...NIGHTLIFE, ...FOOD] }, mult: 1.4 }],
      pledge: { sel: { shops: true }, what: 'every business on the night' } },
    { id: 'dryspell', season: 1, icon: '🌵', name: 'Dry Spell', start: 10, hours: 12, hazard: true,
      blurb: 'Not a cloud all day: the heat builds and the water plants run hot.',
      weather: 'heatwave', noRain: true,
      effects: [{ sel: { subs: ['watertreat', 'desal'] }, mult: 1.5 }],
      pledge: { sel: { homes: true }, what: 'every home through the heat' } },

    // ── Autumn ──
    { id: 'harvest', season: 2, icon: '🌾', name: 'Harvest Festival', start: 6, hours: 18,
      blurb: 'The harvest is in: canneries, mills and bakeries work round the clock.',
      effects: [{ sel: { subs: [...FARMS, 'bakery', 'grocery', 'sawmill'] }, mult: 1.5 }],
      pledge: { sel: { industry: true }, what: 'every factory and plant' } },
    { id: 'backtoschool', season: 2, icon: '🎒', name: 'Back to School', start: 7, hours: 10,
      blurb: 'First day of term: every classroom lit and every bus running.',
      effects: [{ sel: { subs: LEARNING }, mult: 1.6 }, { sel: { subs: ['clothing', 'mall', 'galleria', 'arcade'] }, mult: 1.3 }],
      pledge: { sel: { subs: LEARNING }, what: 'every school and library' } },
    { id: 'lanternnight', season: 2, icon: '🏮', name: 'Lantern Night', start: 17, hours: 7,
      blurb: 'At dusk the whole town lets paper lanterns go, and the sky fills with them.',
      effects: [{ sel: { homes: true }, mult: 1.25 }, { sel: { lamps: true }, mult: 1.4 }, { sel: { subs: FOOD }, mult: 1.2 }],
      pledge: { sel: { homes: true }, what: 'every home' } },
    { id: 'spookynight', season: 2, icon: '🎃', name: 'Spooky Night', start: 17, hours: 7,
      blurb: 'Pumpkins on every step, costumes on every street and something moving in the fog.',
      effects: [{ sel: { homes: true }, mult: 1.2 }, { sel: { lamps: true }, mult: 1.3 }, { sel: { subs: ['cornerstore', 'grocery'] }, mult: 1.4 }, { sel: { subs: NIGHTLIFE }, mult: 1.3 }],
      pledge: { sel: { homes: true }, what: 'every home' } },
    { id: 'gales', season: 2, icon: '🍂', name: 'Autumn Gales', start: 14, hours: 8, hazard: true,
      blurb: 'The first big blow of the season. Wind farms will love it; your lines will not.',
      weather: 'storm',
      effects: [{ sel: { homes: true }, mult: 1.1 }],
      pledge: { sel: { homes: true }, what: 'every home through the gales' } },
    { id: 'blackfriday', season: 2, icon: '🛒', name: 'Big Sale Day', start: 6, hours: 16,
      blurb: 'Doors open at six. The car parks are full by seven.',
      effects: [{ sel: { subs: RETAIL }, mult: 1.6 }],
      pledge: { sel: { subs: RETAIL }, what: 'every shop in the sale' } },

    // ── Winter ──
    { id: 'lights', season: 3, icon: '✨', name: 'Festival of Lights', start: 16, hours: 8,
      blurb: 'Every house strung with lights and the high street glowing.',
      effects: [{ sel: { homes: true }, mult: 1.35 }, { sel: { shops: true }, mult: 1.25 }, { sel: { lamps: true }, mult: 1.5 }],
      pledge: { sel: { homes: true }, what: 'every home' } },
    { id: 'shopping', season: 3, icon: '🛍', name: 'Holiday Shopping Rush', start: 9, hours: 12,
      blurb: 'Late opening on every shop in town and queues out of the door.',
      effects: [{ sel: { subs: RETAIL }, mult: 1.6 }, { sel: { subs: FOOD }, mult: 1.2 }],
      pledge: { sel: { shops: true }, what: 'every shop and business' } },
    { id: 'newyear', season: 3, icon: '🎆', name: "New Year's Eve", start: 20, hours: 6,
      blurb: 'Fireworks at midnight. Every party in town wants the lights on until dawn.',
      effects: [{ sel: { homes: true }, mult: 1.2 }, { sel: { subs: NIGHTLIFE }, mult: 2.0 }, { sel: { subs: FOOD }, mult: 1.3 }],
      pledge: { sel: { homes: true, subs: NIGHTLIFE }, what: 'every home and venue' } },
    { id: 'icestorm', season: 3, icon: '🧊', name: 'Ice Storm', start: 2, hours: 12, hazard: true,
      blurb: 'Freezing rain glazes everything. Heating is up and the lines are icing over.',
      weather: 'coldsnap', weatherLabel: '🧊 Ice Storm',
      effects: [{ sel: { homes: true }, mult: 1.15 }, { sel: { industry: true }, mult: 1.1 }],
      pledge: { sel: { homes: true }, what: 'every home through the ice' } },
    { id: 'skating', season: 3, icon: '⛸', name: 'Winter Carnival', start: 12, hours: 10,
      blurb: 'Skating, markets and a parade. The rinks and hot springs are packed.',
      effects: [{ sel: { subs: ['icerink', 'hotsprings', 'pavilion', 'convention', ...FOOD] }, mult: 1.6 }],
      pledge: { sel: { shops: true }, what: 'every business on the route' } },

    // ── From the second year on (minYear) ──
    //   minYear  first year it can be drawn       once     at most once a world
    //   firstIn  the year it is sure to be drawn (its season, its first chance)
    //   surges   [{ at, hours, sel, mult, msg }]: a sharp spike part-way in
    //            (hours into the event), on top of its effects
    //   approval { kept, missed }: what the pledge does to the mayor's approval
    //   solar    a curve over the event, 1 at the ends and 0 in the middle
    //   long     its weather lasts the whole event, not a weather's usual few hours
    { id: 'founders', season: 0, minYear: 2, firstIn: 2, icon: '🎂', name: "Founders' Day", start: 11, hours: 12,
      blurb: (y) => `${y - 1 === 1 ? 'A year' : `${y - 1} years`} since the first pole went up. A parade, a cake the size of a car and fireworks after dark.`,
      effects: [{ sel: { homes: true }, mult: 1.15 }, { sel: { shops: true }, mult: 1.3 }, { sel: { lamps: true }, mult: 1.4 }, { sel: { types: CIVIC_T }, mult: 1.6 }],
      pledge: { sel: { homes: true, shops: true }, what: 'every home and business' }, bonus: 1.5 },
    { id: 'sciencefair', season: 0, minYear: 2, icon: '🔬', name: 'Science Fair', start: 9, hours: 10,
      blurb: 'Every lab in town opens its doors. Model rockets, Tesla coils and a queue for the planetarium.',
      effects: [{ sel: { types: RESEARCH_T }, mult: 1.6 }, { sel: { subs: [...LEARNING, 'planetarium'] }, mult: 1.5 }],
      pledge: { sel: { types: RESEARCH_T, subs: [...LEARNING, 'planetarium'] }, what: 'every lab, school and museum' } },

    { id: 'eclipse', season: 1, minYear: 2, once: true, firstIn: 2, icon: '🌑', name: 'Solar Eclipse', start: 11, hours: 3,
      blurb: 'The moon crosses the sun at midday. For a few minutes it is night: solar panels go dark and the street lights come on.',
      solar: true, jitter: { start: 1, hours: 0 },
      effects: [{ sel: { homes: true }, mult: 1.15 }, { sel: { lamps: true }, mult: 1.8 }, { sel: { subs: ['planetarium', 'sciencemuseum'] }, mult: 1.6 }],
      pledge: { sel: { homes: true }, what: 'every home through the dark' } },
    { id: 'heatdome', season: 1, minYear: 2, icon: '🥵', name: 'Heat Dome', start: 9, hours: 36, hazard: true,
      blurb: 'High pressure parks over the town for a day and a half. No wind, no cloud, and every air conditioner flat out.',
      weather: 'heatwave', weatherLabel: '🥵 Heat Dome', long: true, noRain: true,
      effects: [{ sel: { homes: true }, mult: 1.25 }, { sel: { subs: CHILLED }, mult: 1.35 }, { sel: { subs: ['watertreat', 'desal'] }, mult: 1.5 }],
      pledge: { sel: { homes: true }, what: 'every home through the heat' } },
    { id: 'cupfinal', season: 1, minYear: 2, icon: '⚽', name: 'Cup Final', start: 18, hours: 4, jitter: { start: 1, hours: 0 },
      blurb: 'The home side is in the final. Every bar is full, every TV is on, and at half-time every kettle in town goes on at once.',
      effects: [{ sel: { subs: STADIUMS }, mult: 2.2 }, { sel: { subs: BARS }, mult: 1.5 }, { sel: { homes: true }, mult: 1.1 }],
      surges: [{ at: 1.75, hours: 0.3, sel: { homes: true }, mult: 1.6, msg: 'Half-time: every kettle in town just went on.' },
               { at: 3.75, hours: 0.25, sel: { homes: true }, mult: 1.3, msg: 'Final whistle! The whole town is putting the kettle on.' }],
      pledge: { sel: { homes: true, subs: [...STADIUMS, ...BARS] }, what: 'every home, bar and stadium' } },

    { id: 'election', season: 2, minYear: 2, icon: '🗳', name: 'Election Night', start: 18, hours: 8,
      blurb: 'Polls close at eight and the count runs into the night. A blackout during the count would not look good for anyone.',
      effects: [{ sel: { homes: true }, mult: 1.15 }, { sel: { types: CIVIC_T }, mult: 1.8 }, { sel: { subs: ['radio', 'newspaper'] }, mult: 1.7 }],
      pledge: { sel: { homes: true, types: CIVIC_T, subs: ['radio', 'newspaper'] }, what: 'every home and the count' },
      approval: { kept: 5, missed: -6 } },
    { id: 'filmfest', season: 2, minYear: 2, icon: '🎬', name: 'Film Festival', start: 17, hours: 8,
      blurb: 'Red carpets outside the picture houses, premieres all evening and every hotel booked out by the stars.',
      effects: [{ sel: { subs: CINEMAS }, mult: 2.0 }, { sel: { subs: HOTELS }, mult: 1.35 }, { sel: { subs: FOOD }, mult: 1.25 }],
      pledge: { sel: { subs: [...CINEMAS, ...HOTELS, ...FOOD] }, what: 'every cinema, hotel and restaurant' } },

    { id: 'longestnight', season: 3, minYear: 2, icon: '🕯', name: 'Longest Night', start: 15, hours: 17,
      blurb: 'The shortest day of the year: dark by mid-afternoon, a candle in every window and the lamps on until late morning.',
      effects: [{ sel: { lamps: true }, mult: 1.6 }, { sel: { homes: true }, mult: 1.25 }, { sel: { subs: FOOD }, mult: 1.2 }],
      pledge: { sel: { homes: true }, what: 'every home through the long night' } },
    { id: 'deepfreeze', season: 3, minYear: 2, icon: '🥶', name: 'Deep Freeze', start: 0, hours: 42, hazard: true,
      blurb: 'Arctic air settles in for nearly two days. Pipes freeze, heaters never stop and the lines run cold and heavy.',
      weather: 'coldsnap', weatherLabel: '🥶 Deep Freeze', long: true,
      effects: [{ sel: { homes: true }, mult: 1.3 }, { sel: { industry: true }, mult: 1.15 }, { sel: { subs: ['watertreat'] }, mult: 1.3 }],
      pledge: { sel: { homes: true }, what: 'every home through the freeze' } },
    { id: 'telethon', season: 3, minYear: 2, icon: '📞', name: 'Charity Telethon', start: 18, hours: 6,
      blurb: 'The radio station is live all evening, the phone banks are ringing and every home has it on.',
      effects: [{ sel: { homes: true }, mult: 1.15 }, { sel: { subs: ['radio', 'callcentre', 'newspaper'] }, mult: 2.0 }],
      pledge: { sel: { homes: true, subs: ['radio', 'callcentre'] }, what: 'every home and the phone lines' },
      approval: { kept: 2, missed: -2 } },
  ];
  const byId = id => EVENTS.find(e => e.id === id) || null;
  const WET  = new Set(['rainstorm', 'rainfall']);

  // ── Twists ───────────────────────────────────────────────────────
  // So the same event is not the same every year: when one is drawn it may
  // roll a twist, told on the day-ahead card. A twist can
  //   hours / shift   stretch it, or start it earlier (hours) or later
  //   crowd           scale every boost it has (1.5 = half as much again)
  //   effects         extra boosts on top (a mult under 1 is a drop)
  //   weather         bring weather of its own, if the event brings none
  //   surges          a spike part-way in, as on an event
  //   bonus           scale the pledge bonus
  // Generic ones can land on any festival (not a hazard); an event's own
  // are likelier. Year one rolls one now and then, later years more often.
  const GENERIC_TWISTS = [
    { id: 'extended', name: 'Extended', blurb: 'It is going so well the organisers have kept it running longer.', hours: 1.4 },
    { id: 'early', name: 'Early start', blurb: 'Doors open three hours early.', shift: -3, hours: 1.2 },
    { id: 'packed', name: 'Bigger crowds', blurb: 'Word got out: twice the crowd anyone expected.', crowd: 1.6, bonus: 1.25 },
  ];
  const TWISTS = {
    springfair:  [{ id: 'indoors', name: 'Rained off', blurb: 'Rain moves the fair into the malls: the rides stand idle and the shops are heaving.',
                    weather: 'rainfall', effects: [{ sel: { subs: ['amusementpark', 'pavilion'] }, mult: 0.6 }, { sel: { subs: ['mall', 'galleria', 'arcade'] }, mult: 1.6 }] }],
    exams:       [{ id: 'allnighter', name: 'All-nighters', blurb: 'Finals week: the libraries are not closing at all.', hours: 1.5, effects: [{ sel: { subs: ['library'] }, mult: 1.4 }] }],
    planting:    [{ id: 'latefrost', name: 'Late frost', blurb: 'A frost warning: the glasshouses fire up their heaters.', weather: 'coldsnap', effects: [{ sel: { subs: ['glasshouse', 'verticalfarm'] }, mult: 1.4 }] }],
    springfloods:[{ id: 'damrelease', name: 'Dam release', blurb: 'Upstream they are opening the sluices: the pumps run hours longer.', hours: 1.4, effects: [{ sel: { subs: ['watertreat', 'desal'] }, mult: 1.3 }] }],
    musicfest:   [{ id: 'headliner', name: 'Surprise headliner', blurb: 'A secret headliner is rumoured for late on. When they come on, every venue in town fills.',
                    surges: [{ at: 5, hours: 1.5, sel: { subs: [...NIGHTLIFE, ...FOOD] }, mult: 1.6, msg: 'The surprise headliner is on stage. Every bar in town is packed.' }] }],
    tourists:    [{ id: 'cruise', name: 'Cruise ship in port', blurb: 'A cruise liner docks for the day: three thousand more visitors.', effects: [{ sel: { subs: ['marina', ...HOTELS] }, mult: 1.4 }, { sel: { subs: RETAIL }, mult: 1.3 }] }],
    icecream:    [{ id: 'scorcher', name: 'Scorcher', blurb: 'The hottest day on record: the air conditioning is on everywhere too.', weather: 'heatwave', effects: [{ sel: { homes: true }, mult: 1.15 }] }],
    midsummer:   [{ id: 'warmnight', name: 'Warm night', blurb: 'Too hot to sleep: the parties go on till sunrise.', hours: 1.4, effects: [{ sel: { homes: true }, mult: 1.1 }] }],
    dryspell:    [{ id: 'hosepipe', name: 'Hosepipe ban', blurb: 'A hosepipe ban eases the water plants, but every fan in town is running.', effects: [{ sel: { subs: ['watertreat', 'desal'] }, mult: 0.8 }, { sel: { homes: true }, mult: 1.15 }] }],
    harvest:     [{ id: 'bumper', name: 'Bumper crop', blurb: 'The best harvest in years: the canneries will be at it all night.', hours: 1.3, crowd: 1.5 }],
    backtoschool:[{ id: 'openday', name: 'Open day', blurb: 'Parents are invited in for the evening too.', hours: 1.4, effects: [{ sel: { subs: FOOD }, mult: 1.2 }] }],
    lanternnight:[{ id: 'stillair', name: 'Still air', blurb: 'Not a breath of wind: the lanterns hang over the town for hours.', hours: 1.3, crowd: 1.3 }],
    spookynight: [{ id: 'fullmoon', name: 'Full moon', blurb: 'A full moon on Spooky Night: the bars are running costume parties till three.', hours: 1.3, effects: [{ sel: { subs: NIGHTLIFE }, mult: 1.4 }] }],
    gales:       [{ id: 'secondfront', name: 'Second front', blurb: 'Another band of wind is right behind the first.', hours: 1.5 }],
    blackfriday: [{ id: 'doorbusters', name: 'Doorbusters', blurb: 'Doors open at four this year and the queues formed overnight.', shift: -2, hours: 1.2, crowd: 1.4 }],
    lights:      [{ id: 'contest', name: 'Best-lit street', blurb: 'A best-lit street contest: every house is out to win.', crowd: 1.5, bonus: 1.5 }],
    shopping:    [{ id: 'lastminute', name: 'Last-minute panic', blurb: 'Everyone left it late: the shops open till midnight.', hours: 1.4, crowd: 1.2 }],
    newyear:     [{ id: 'midnight', name: 'Countdown', blurb: 'The whole town is counting down together on the radio.',
                    surges: [{ clock: 23.9, hours: 0.35, sel: { homes: true }, mult: 1.5, msg: 'Midnight! Every light in town just went on at once.' }] }],
    icestorm:    [{ id: 'relentless', name: 'Relentless', blurb: 'The freezing rain will not let up.', hours: 1.4 }],
    skating:     [{ id: 'hardfrost', name: 'Hard frost', blurb: 'Perfect ice: a hard frost brings everyone out.', weather: 'coldsnap', crowd: 1.3 }],
    founders:    [{ id: 'mayorspeech', name: 'Mayor\'s address', blurb: 'The mayor speaks from the City Hall steps at noon.', effects: [{ sel: { types: CIVIC_T }, mult: 1.3 }], bonus: 1.2 }],
    sciencefair: [{ id: 'visitingprof', name: 'Visiting professor', blurb: 'A famous physicist is giving a lecture: the labs stay open late.', hours: 1.4 }],
    cupfinal:    [{ id: 'extratime', name: 'Extra time', blurb: 'If it goes to extra time, nobody is going to bed.', hours: 1.3,
                    surges: [{ at: 4.8, hours: 0.25, sel: { homes: true }, mult: 1.4, msg: 'Penalties! Nobody in town is looking away.' }] }],
    election:    [{ id: 'recount', name: 'Recount', blurb: 'It is neck and neck: the count may run till dawn.', hours: 1.5 }],
    filmfest:    [{ id: 'premiere', name: 'World premiere', blurb: 'A world premiere: the stars are staying in town.', effects: [{ sel: { subs: HOTELS }, mult: 1.3 }], bonus: 1.3 }],
    telethon:    [{ id: 'target', name: 'Record target', blurb: 'They are going for a record total: the phones will ring till late.', hours: 1.4, bonus: 1.3 }],
  };
  const twistById = (evId, id) => (TWISTS[evId] || []).concat(GENERIC_TWISTS).find(t => t.id === id) || null;

  // ── Which year it is, and the town's memory of past events ─────────
  // Year 1 is the world's first YEAR_DAYS days, whatever season it began in.
  function year() {
    if (typeof Seasons === 'undefined' || typeof DayNight === 'undefined') return 1;
    return Math.floor(now() / dayLen() / Math.max(1, Seasons.YEAR_DAYS)) + 1;
  }
  let held    = {};    // event id -> times it has run (to the end, pledged or not)
  let history = {};    // event id -> 'kept' | 'missed', how its last pledge went
  const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

  // One occurrence's shape (kept on the schedule and saved with it):
  //   start, hours  this time's (jittered, twisted)
  //   twist         a twist id, or null
  //   grow          how much bigger than the first time (0 .. 0.6)
  //   gold          a Gold pledge: 99.5% lit for a bigger bonus
  //   carry         'back' (last pledge kept) | 'guarantee' (missed) | null
  //   year          the year it was drawn in
  function variant(ev) {
    const y = year(), n = held[ev.id] || 0;
    const v = { start: ev.start, hours: ev.hours, twist: null, grow: 0, gold: false, carry: null, year: y };
    // Jitter: a festival moves an hour or two and runs a little longer or
    // shorter; a hazard comes when it comes. New Year's Eve stays at midnight.
    const j = ev.jitter || (ev.id === 'newyear' ? { start: 0, hours: 0 } : ev.hazard ? { start: 3, hours: 0.25 } : { start: 2, hours: 0.2 });
    if (j.start) v.start = Math.max(0, Math.min(22, ev.start + Math.round((Math.random() * 2 - 1) * j.start)));
    if (j.hours) v.hours = Math.max(2, Math.round(ev.hours * (1 + (Math.random() * 2 - 1) * j.hours)));
    // Growth: each time a festival comes round it is a little bigger.
    if (!ev.hazard) v.grow = Math.min(0.45, 0.15 * n);
    const last = history[ev.id];
    if (!ev.hazard && last === 'kept' && n > 0) { v.carry = 'back'; v.grow = Math.min(0.6, v.grow + 0.15); }
    if (!ev.hazard && last === 'missed' && n > 0) { v.carry = 'guarantee'; v.gold = true; }
    if (!ev.hazard && !v.gold && y >= 2 && Math.random() < 0.2) v.gold = true;
    // A twist: one in four in the first year, nearly half after.
    const own = TWISTS[ev.id] || [];
    if (Math.random() < (y >= 2 ? 0.45 : 0.25)) {
      const pool = ev.hazard ? own : (own.length && Math.random() < 0.65 ? own : [...own, ...GENERIC_TWISTS]);
      if (pool.length) v.twist = pool[Math.floor(Math.random() * pool.length)].id;
    }
    const tw = v.twist && twistById(ev.id, v.twist);
    if (tw) {
      if (tw.shift) v.start = Math.max(0, Math.min(22, v.start + tw.shift));
      if (tw.hours) v.hours = Math.round(v.hours * tw.hours);
    }
    return v;
  }
  const baseVariant = ev => ({ start: ev.start, hours: ev.hours, twist: null, grow: 0, gold: false, carry: null, year: year() });

  // The boosts this occurrence puts on: the event's own, grown and scaled
  // by its twist's crowd, then the twist's extras.
  function effectsOf(ev, v) {
    const tw = v && v.twist && twistById(ev.id, v.twist);
    const k = (1 + ((v && v.grow) || 0)) * ((tw && tw.crowd) || 1);
    const out = ev.effects.map(f => f.mult > 1 ? { sel: f.sel, mult: 1 + (f.mult - 1) * k } : f);
    if (tw && tw.effects) out.push(...tw.effects);
    return out;
  }
  const surgesOf = (ev, v) => {
    const tw = v && v.twist && twistById(ev.id, v.twist);
    return [...(ev.surges || []), ...((tw && tw.surges) || [])];
  };
  const blurbOf = (ev, v) => typeof ev.blurb === 'function' ? ev.blurb((v && v.year) || year()) : ev.blurb;
  // The lines under the blurb: what is different this time.
  function notesOf(ev, v) {
    if (!v) return [];
    const out = [];
    const tw = v.twist && twistById(ev.id, v.twist);
    if (tw) out.push(`<b>${tw.name}:</b> ${tw.blurb}`);
    if (v.carry === 'back') out.push('<b>Back by popular demand</b> after last year, and bigger.');
    else if (v.carry === 'guarantee') out.push('<b>After last year\'s blackout</b> the organisers want a guarantee.');
    else if (v.grow > 0) out.push(`The ${ordinal((held[ev.id] || 0) + 1)} one: bigger than ever.`);
    if (v.gold) out.push(`<b>Gold pledge:</b> ${Math.round(GOLD_PASS * 100)}% lit pays double.`);
    return out;
  }
  const notesText = (ev, v) => notesOf(ev, v).map(s => s.replace(/<[^>]+>/g, '')).join(' ');

  // Each season's three events land in these bands (days into the season,
  // 0-based), so they are spread out rather than bunched.
  const BANDS = [[2, 4], [6, 8], [10, 12]];
  // From the second year the town has four a season.
  const BANDS4 = [[1, 3], [4, 6], [7, 9], [10, 12]];
  const GOLD_PASS = 0.995;        // a Gold pledge: lit all but a moment of it
  const GOLD_BONUS = 2;
  const PLEDGE_PASS = 0.97;       // share of the time the pledged buildings must be lit
  // A home-wide pledge (Dry Spell, Ice Storm, Festival of Lights...) is the
  // whole residential income for half a day, so at 0.5 a big town was paid
  // ~70k for one heat wave. 0.15 keeps it worth chasing without that.
  const BONUS_SHARE = 0.15;       // bonus = this share of what they pay over the event
  const BONUS_FLOOR = 1000;
  const MIN_TARGETS = 3;          // a town with fewer has nothing to celebrate yet

  // ── State ────────────────────────────────────────────────────────
  let schedule  = [];      // [{ id, at, end, phase }]  at/end in DayNight seconds; phase: pending|warned|live|done
  let forSeason = -1;      // season index the schedule was drawn for
  let live      = null;    // { id, end, targets: Set, lit, total, fees }
  let lastYear  = {};      // season -> [ids] drawn last time, to avoid back-to-back repeats
  let liveMults = null;    // [{ sel, mult }] for the event running, or null
  let liveSurges = null;   // [{ from, to, sel, mult, msg, told }] in DayNight seconds, or null
  let newsShown = false;   // the year-two calendar note has been shown

  const dayLen = () => DayNight.secondsPerGameHour() * 24;
  // NotificationStack.push drops a card whose tag is already showing, so a
  // fresh one (tomorrow's event, this event's result) clears the last first.
  function card(opts) {
    if (typeof NotificationStack === 'undefined') return;
    NotificationStack.dismissTag?.(opts.tag);
    NotificationStack.push(opts);
  }
  const now    = () => DayNight.getElapsed();
  // The look (seasonal_ui.js): a card in the season's colours with the
  // event's own badge, a kicker line and, for a pledge, the string of bulbs.
  const UI = () => typeof SeasonalUI !== 'undefined' ? SeasonalUI : null;
  function look(ev, extra) {
    const ui = UI();
    if (!ui) return {};
    return { kind: 'season', iconHtml: ui.eventBadge(ev, 34), accent: ui.colourOf(ev), ...extra };
  }
  const hrsLeft = (end) => Math.max(1, Math.ceil(Math.max(0, end - now()) / DayNight.secondsPerGameHour()));
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const on     = () => typeof Seasons !== 'undefined' && Seasons.enabled();

  // The schedule is redrawn when the season turns. The index alone is
  // enough: the same index only comes round again after the other three.
  const seasonKey = () => Seasons.index();

  function drawSchedule() {
    const idx = Seasons.index();
    const startDay = Math.floor(now() / dayLen()) - (Seasons.dayOfSeason() - 1);
    const y = year();
    const bands = y >= 2 ? BANDS4 : BANDS;
    // What this year can have: a second-year event waits for year two, and
    // a once-a-world one (the eclipse) does not come back.
    const pool = EVENTS.filter(e => e.season === idx && (e.minYear || 1) <= y && !(e.once && held[e.id]));
    // Last year's go to the back of the queue; one that has never run yet
    // goes to the front, and one sure to come this year (firstIn) first of all.
    const prev = lastYear[idx] || [];
    const shuffled = pool.map(e => ({ e, k: Math.random() + (prev.includes(e.id) ? 1 : 0)
                                          - (e.minYear && !held[e.id] ? 0.6 : 0) - (e.firstIn === y && !held[e.id] ? 5 : 0) }))
                         .sort((a, b) => a.k - b.k).map(x => x.e);
    // At most one hazard a season: the calendar is mostly the town having fun.
    const picks = [];
    for (const e of shuffled) {
      if (picks.length >= bands.length) break;
      if (e.hazard && picks.some(p => p.hazard)) continue;
      picks.push(e);
    }
    picks.sort(() => Math.random() - 0.5);
    lastYear[idx] = picks.map(e => e.id);
    schedule = picks.map((e, i) => {
      // BANDS are days of a 14-day season: scaled to this world's length
      // (World Settings), each kept inside the season.
      const S = Seasons.SEASON_DAYS, k = S / Seasons.BASE_SEASON_DAYS;
      const a = Math.min(S - 1, Math.floor(bands[i][0] * k)), b = Math.max(a, Math.min(S - 1, Math.floor(bands[i][1] * k)));
      const day = startDay + a + Math.floor(Math.random() * (b - a + 1));
      const v   = variant(e);
      const at  = (day + v.start / 24) * dayLen();
      return { id: e.id, at, end: at + v.hours * DayNight.secondsPerGameHour(), phase: 'pending', v };
    }).filter(s => s.at > now());   // a schedule drawn mid-season skips what is already past
    forSeason = seasonKey();

    // Only what the town could take part in today; one it grows into by the
    // day still happens, with its own card the day before.
    const listed = schedule.filter(sc => relevant(byId(sc.id)));
    if (listed.length && typeof NotificationStack !== 'undefined') {
      const lines = listed.map(s => `${byId(s.id).icon} ${byId(s.id).name}: day ${Math.floor(s.at / dayLen()) - startDay + 1}`).join(' · ');
      const ui = UI();
      if (ui) {
        const chips = listed.map(s => { const ev = byId(s.id);
          return `<span class="sui-day" style="color:${ui.colourOf(ev)}">${ui.icon(ev.id, 14)}<span style="color:#d6e4ee">${ev.name}</span><i>D${Math.floor(s.at / dayLen()) - startDay + 1}</i></span>`; }).join('');
        const sk = ui.seasonKey(idx);
        // The first calendar of the second year says what has changed.
        const news = y >= 2 && !newsShown ? '<div class="sui-sub"><b>Year two:</b> the town is busier now, with four events a season and some new ones.</div>' : '';
        if (y >= 2) newsShown = true;
        card({ icon: '📅', title: `This ${Seasons.name().toLowerCase()} in town`, message: '',
               kind: 'season', accent: ui.SEASON_COL[idx], iconHtml: ui.badge(sk, ui.SEASON_COL[idx], 34),
               kicker: `Town calendar · Year ${y}`, extra: `<div class="sui-days">${chips}</div>${news}<div class="sui-sub">Click the clock for the full calendar.</div>`,
               color: ui.SEASON_COL[idx], border: '#304050', tag: 'season-calendar' });
        MessageLog.add(`📅 This ${Seasons.name().toLowerCase()} in town: ${lines}`, Seasons.color());
      } else {
        card({ icon: '📅', title: `This ${Seasons.name().toLowerCase()} in town`, message: lines,
                                 color: Seasons.color(), border: '#304050', tag: 'season-calendar' });
      }
    }
  }

  // ── Pledge accounting ────────────────────────────────────────────
  function pledgeTargets(ev) {
    const out = [];
    const types = CUSTOMER();
    if (ev.pledge.sel.types) for (const ty of ev.pledge.sel.types()) if (!types.includes(ty)) types.push(ty);
    for (const t of types) for (const e of EntityRegistry.getByType(t)) {
      if (e._clientOwned) continue;
      if (((e.def && e.def.powerInput) || 0) <= 0) continue;
      if (matches(ev.pledge.sel, e)) out.push(e);
    }
    return out;
  }
  const feeOf = e => (e.dailyFee ?? e.def.income ?? 0);
  // Whether the town has anything this event is about. A spring fair in a
  // town with no shops is not an event, it is a notification.
  function relevant(ev) {
    return pledgeTargets(ev).length >= MIN_TARGETS;
  }

  function begin(s) {
    const ev = byId(s.id);
    const targets = pledgeTargets(ev);
    s.phase = 'live';
    const v = s.v || baseVariant(ev);
    if (targets.length < MIN_TARGETS) {
      // Nothing to pledge yet: the event still happens, demand and all.
      live = { id: s.id, start: s.at, end: s.end, targets: null, lit: 0, total: 0, fees: 0, v };
    } else {
      live = { id: s.id, start: s.at, end: s.end, targets: new Set(targets), lit: 0, total: 0, fees: 0, v };
    }
    arm(ev, v);
    // A dry spell that opens under a shower would skip its heat wave and
    // leave the rain falling: clear the rain first.
    if (ev.noRain && typeof WeatherEventSystem !== 'undefined') {
      const wx = WeatherEventSystem.getActiveEvent();
      if (wx && WET.has(wx.type)) WeatherEventSystem._forceEnd();
    }
    // A hazard brings its weather even if other weather is about: a Spring
    // Flood that opened under a Dead Calm used to keep the calm, no rain at
    // all, while the flood water rose regardless. Clear what is there unless
    // it is already the same kind (rain for a flood).
    if (ev.weather && typeof WeatherEventSystem !== 'undefined') {
      const wx = WeatherEventSystem.getActiveEvent();
      if (wx && wx.type !== ev.weather && !(WET.has(ev.weather) && WET.has(wx.type))) WeatherEventSystem._forceEnd();
      // A long one (Heat Dome, Deep Freeze) holds its weather the whole event.
      if (!WeatherEventSystem.getActiveEvent()) WeatherEventSystem.triggerEvent(ev.weather, ev.weatherLabel, ev.long ? Math.max(60, s.end - now()) : undefined);
    }
    // A twist's weather only comes if the sky is quiet and the event brings none.
    const tw = v.twist && twistById(ev.id, v.twist);
    if (tw && tw.weather && !ev.weather && typeof WeatherEventSystem !== 'undefined' && !WeatherEventSystem.getActiveEvent()) {
      WeatherEventSystem.triggerEvent(tw.weather);
    }
    pushLiveCard(ev);
    // Hazards announce themselves through the weather they bring.
    if (!ev.hazard) try { SFX.festival?.(); } catch (_e) {}
  }

  // Set the running event's boosts and surges from its occurrence.
  function arm(ev, v) {
    liveMults = effectsOf(ev, v);
    const hr = DayNight.secondsPerGameHour();
    const ss = surgesOf(ev, v);
    liveSurges = ss.length ? ss.map(x => {
      const at = x.clock != null ? ((x.clock - v.start + 24) % 24) : x.at;
      return { from: live.start + at * hr, to: live.start + (at + x.hours) * hr, sel: x.sel, mult: x.mult, msg: x.msg, told: now() > live.start + at * hr };
    }).filter(x => x.from < live.end) : null;
  }
  const passOf = () => live && live.v && live.v.gold ? GOLD_PASS : PLEDGE_PASS;

  function pushLiveCard(ev) {
    if (typeof NotificationStack === 'undefined') return;
    NotificationStack.dismissTag?.('season-event-ahead');
    card({
      icon: ev.icon, title: UI() ? ev.name : `${ev.name} is on`,
      message: UI() ? [blurbOf(ev, live.v), notesText(ev, live.v)].filter(Boolean).join(' ') : liveMessage(ev),
      color: ev.hazard ? '#ff9060' : '#ffd070', border: ev.hazard ? '#703018' : '#6a5010',
      tag: 'season-event-live', glow: true,
      ...look(ev, liveLook(ev)),
    });
  }
  // The live card's kicker and pledge meter.
  function liveLook(ev) {
    const ui = UI();
    if (!ui || !live) return {};
    const gold = !!(live.v && live.v.gold);
    const kicker = `${ev.hazard ? 'Hazard' : 'Now on'}${gold ? ' · Gold pledge' : ''} · ${hrsLeft(live.end)}h left`;
    if (!live.targets) return { kicker, extra: '' };
    const share = live.total > 0 ? live.lit / live.total : 1;
    const pct = Math.round(100 * share);
    const ok = share >= passOf();
    return { kicker, extra: ui.meter(share, ev.hazard ? 'hazard' : 'live', `<span style="color:${ok ? '#5fdc8a' : '#f0c040'}">${pct}%</span> lit`) +
      `<div class="sui-sub">Pledge: keep <b>${ev.pledge.what}</b> (${live.targets.size}) lit, ${(passOf() * 100).toFixed(gold ? 1 : 0)}% of the time.</div>` };
  }
  function liveMessage(ev) {
    const left = Math.max(0, (live ? live.end : 0) - now());
    const hrs  = Math.ceil(left / DayNight.secondsPerGameHour());
    const bl = blurbOf(ev, live && live.v);
    if (!live || !live.targets) return `${bl} ${hrs}h to go.`;
    const pct = live.total > 0 ? Math.round(100 * live.lit / live.total) : 100;
    return `${bl} Pledge: keep ${ev.pledge.what} lit (${live.targets.size}) · ${pct}% so far · ${hrs}h to go.`;
  }

  function finish() {
    const ev = byId(live.id);
    const s  = schedule.find(x => x.id === live.id);
    if (s) s.phase = 'done';
    NotificationStack.dismissTag?.('season-event-live');
    const v = live.v || baseVariant(ev);
    const tw = v.twist && twistById(ev.id, v.twist);
    held[ev.id] = (held[ev.id] || 0) + 1;
    if (live.targets && live.total > 0) {
      const share = live.lit / live.total;
      const pass = passOf();
      history[ev.id] = share >= pass ? 'kept' : 'missed';
      // The mayor's approval rides on some of them (Election Night).
      // A guarantee broken (missed again after last year) costs a little too.
      const appr = (ev.approval ? (share >= pass ? ev.approval.kept : ev.approval.missed) : 0)
                 + (v.carry === 'guarantee' && share < pass ? -2 : 0);
      if (appr && typeof GovernmentSystem !== 'undefined' && GovernmentSystem.adjustApproval) GovernmentSystem.adjustApproval(appr);
      const apprTxt = appr ? ` Mayor approval ${appr > 0 ? '+' : ''}${appr}.` : '';
      if (share >= pass) {
        const mult = (ev.bonus || 1) * (1 + (v.grow || 0)) * ((tw && tw.bonus) || 1) * (v.gold ? GOLD_BONUS : 1);
        let bonus = Math.max(BONUS_FLOOR, Math.round(live.fees * BONUS_SHARE * mult));
        if (typeof Difficulty !== 'undefined' && Difficulty.incomeMult) bonus = Math.round(bonus * Difficulty.incomeMult());
        Economy.setBalance(Economy.balance + bonus);
        card({ icon: ev.icon, title: UI() ? ev.name : `${ev.name}: pledge kept`,
          message: `${cap(ev.pledge.what)} stayed lit. The town sends ${formatMoney(bonus)} by way of thanks.${v.gold ? ' Gold pledge: double.' : ''}${apprTxt}`,
          color: '#40d090', border: '#1f6b4a', tag: 'season-event-result',
          ...look(ev, UI() ? { kicker: v.gold ? 'Gold pledge kept' : 'Pledge kept', extra: UI().meter(1, 'kept', `${Math.round(share * 100)}%`) + `<div class="sui-pay">+${formatMoney(bonus)}</div>` } : {}) });
        MessageLog.add(`${ev.name}: pledge kept, ${formatMoney(bonus)} bonus`, '#40d090');
        try { SFX.cash?.(); } catch (_e) {}
      } else {
        card({ icon: ev.icon, title: UI() ? ev.name : `${ev.name}: pledge missed`,
          message: `Only ${(share * 100).toFixed(v.gold ? 1 : 0)}% of the time with ${ev.pledge.what} lit (${(pass * 100).toFixed(v.gold ? 1 : 0)}% needed). No bonus this time.${apprTxt}`,
          color: '#c08060', border: '#603020', tag: 'season-event-result',
          ...look(ev, UI() ? { kicker: 'Pledge missed', extra: UI().meter(share, 'missed', `${Math.round(share * 100)}%`) } : {}) });
        MessageLog.add(`${ev.name}: pledge missed (${Math.round(share * 100)}% lit)`, '#c08060');
      }
    } else {
      MessageLog.add(`${ev.name} is over`, '#7a8a99');
    }
    live = null; liveMults = null; liveSurges = null;
  }

  // ── Tick ─────────────────────────────────────────────────────────
  let _cardAcc = 0;
  function tick(dt) {
    if (!on() || typeof DayNight === 'undefined') return;
    if (typeof ScenarioSystem !== 'undefined' && ScenarioSystem.active && ScenarioSystem.active()) return;
    if (!live && seasonKey() !== forSeason) drawSchedule();

    const t = now();
    for (const s of schedule) {
      if (s.phase === 'pending' && t >= s.at - dayLen() / 2) {
        if (!relevant(byId(s.id))) { s.phase = 'done'; continue; }
        s.phase = 'warned';
        const ev = byId(s.id);
        const v = s.v || baseVariant(ev);
        const hh = String(Math.floor(v.start)).padStart(2, '0');
        const ui = UI();
        const when = Math.floor(s.at / dayLen()) > Math.floor(t / dayLen()) ? 'Tomorrow' : 'Today';
        const notes = notesOf(ev, v);
        const bl = blurbOf(ev, v);
        card({ icon: ev.icon, title: ui ? ev.name : `${ev.name} at ${hh}:00`,
          message: ui ? `${bl}${ev.weather ? ' Expect rough weather.' : ''}`
                      : `${bl}${ev.weather ? ' Expect rough weather.' : ''} ${notesText(ev, v)} Keep ${ev.pledge.what} lit for the whole ${v.hours} hours for a bonus.`,
          color: '#c0d0e0', border: '#304050', tag: 'season-event-ahead',
          ...look(ev, ui ? { kicker: `${when} · ${hh}:00 · ${v.hours}h${v.gold ? ' · Gold' : ''}`,
            extra: ui.meter(0, 'ahead', 'unlit') + notes.map(n => `<div class="sui-sub">${n}</div>`).join('') +
                   `<div class="sui-sub">Pledge: keep <b>${ev.pledge.what}</b> lit the whole ${v.hours} hours for a bonus.</div>` } : {}) });
      }
      if ((s.phase === 'pending' || s.phase === 'warned') && !live && t >= s.at && t < s.end) begin(s);
      // Slept straight past it (a long fast-forward or a trip away): it just didn't happen.
      if ((s.phase === 'pending' || s.phase === 'warned') && t >= s.end) s.phase = 'done';
    }

    if (live) {
      if (live.targets && dt > 0) {
        // Demolished since the event began: no longer the town's to light.
        const reg = EntityRegistry.all();
        let lit = 0, n = 0, fees = 0;
        for (const e of live.targets) {
          if (reg.has(e)) { n++; if (e.powered) { lit++; fees += feeOf(e); } }
        }
        const frac = n ? lit / n : 1;
        live.lit += frac * dt; live.total += dt; live.fees += fees * dt;
      }
      if (liveSurges) for (const x of liveSurges) {
        if (!x.told && t >= x.from && t < x.to) {
          x.told = true;
          const ev = byId(live.id);
          if (x.msg) {
            card({ icon: ev.icon, title: ev.name, message: x.msg, color: '#ffd070', border: '#6a5010', tag: 'season-event-surge',
                   ...look(ev, UI() ? { kicker: 'Demand spike' } : {}) });
            MessageLog.add(`${ev.icon} ${x.msg}`, '#ffd070');
          }
        }
      }
      _cardAcc += dt;
      if (_cardAcc >= 2) { _cardAcc = 0;
        const ev = byId(live.id);
        NotificationStack.updateTag?.('season-event-live', UI() ? liveLook(ev) : { message: liveMessage(ev) }); }
      if (t >= live.end) finish();
    }
  }

  // ── Demand (read per consumer by power_network.js) ───────────────
  function demandMult(e) {
    if (!liveMults) return 1;
    let m = 1;
    for (const fx of liveMults) if (matches(fx.sel, e)) m *= fx.mult;
    if (liveSurges) { const t = now(); for (const x of liveSurges) if (t >= x.from && t < x.to && matches(x.sel, e)) m *= x.mult; }
    return m;
  }
  // A surge running now (the visuals use it: kettle steam at half-time).
  function surgeOn() {
    if (!liveSurges) return false;
    const t = now();
    return liveSurges.some(x => t >= x.from && t < x.to);
  }
  // Solar output under the Solar Eclipse: 1 at either end, nothing for the
  // middle sixth (totality), eased between.
  function solarMult() {
    if (!live || !byId(live.id).solar) return 1;
    const u = (now() - live.start) / Math.max(1, live.end - live.start);
    const d = Math.max(0, Math.min(1, (Math.abs(u - 0.5) - 0.08) / 0.42));
    return d * d * (3 - 2 * d);
  }

  // ── Save ─────────────────────────────────────────────────────────
  function serialise() {
    return {
      schedule: schedule.map(s => ({ ...s })), forSeason, lastYear, held, history, newsShown,
      live: live ? { id: live.id, start: live.start, end: live.end, lit: live.lit, total: live.total, fees: live.fees, pledged: !!live.targets, v: live.v } : null,
    };
  }
  function loadState(d) {
    schedule = []; forSeason = -1; live = null; liveMults = null; liveSurges = null; lastYear = {};
    held = {}; history = {}; newsShown = false;
    if (!d) return;
    held = d.held || {}; history = d.history || {}; newsShown = !!d.newsShown;
    // A save from before the town kept count: what was drawn last time round
    // has been once, near enough.
    if (!d.held && d.lastYear) for (const k in d.lastYear) for (const id of d.lastYear[k] || []) held[id] = 1;
    schedule  = Array.isArray(d.schedule) ? d.schedule.filter(s => byId(s.id)) : [];
    forSeason = typeof d.forSeason === 'number' ? d.forSeason : -1;
    lastYear  = d.lastYear || {};
    if (d.live && byId(d.live.id)) {
      const ev = byId(d.live.id);
      // Entity references don't survive a save: re-find who is pledged.
      const targets = d.live.pledged ? new Set(pledgeTargets(ev)) : null;
      const v = d.live.v || baseVariant(ev);
      live = { id: d.live.id, start: d.live.start ?? (d.live.end - v.hours * DayNight.secondsPerGameHour()), end: d.live.end,
               targets, lit: d.live.lit || 0, total: d.live.total || 0, fees: d.live.fees || 0, v };
      arm(ev, v);
    }
  }

  // Dev: start one now (or the next on the calendar) to watch it run.
  function devStart(id) {
    if (live) finish();
    const ev = id ? byId(id) : byId((schedule.find(s => s.phase !== 'done') || {}).id);
    if (!ev) return null;
    const v = variant(ev);
    v.start = DayNight.hour();
    const s = { id: ev.id, at: now(), end: now() + v.hours * DayNight.secondsPerGameHour(), phase: 'pending', v };
    schedule.push(s);
    begin(s);
    return ev.id;
  }

  // Dev: stop whatever is running, settling its pledge as if it had run out.
  function devEnd() { if (live) finish(); }

  // For the visuals (seasonal_event_fx.js): what is on, who it involves
  // and who is pledged. Read every frame, so it hands out live references.
  const _fx = { id: null, ev: null, start: 0, end: 0, targets: null, twist: null, surge: false };
  function fx() {
    if (!live) return null;
    _fx.id = live.id; _fx.ev = byId(live.id); _fx.start = live.start; _fx.end = live.end; _fx.targets = live.targets;
    _fx.twist = (live.v && live.v.twist) || null; _fx.surge = surgeOn();
    return _fx;
  }
  // Seconds until an event on this season's calendar starts: null if it is
  // not coming (not drawn this year, already on, or over).
  function startsIn(id) {
    const s = schedule.find(x => x.id === id && (x.phase === 'pending' || x.phase === 'warned'));
    return s ? s.at - now() : null;
  }
  function involves(e) {
    if (!liveMults) return false;
    for (const f of liveMults) if (f.mult > 1 && matches(f.sel, e)) return true;
    return false;
  }

  return {
    tick, demandMult, solarMult, serialise, loadState, devStart, devEnd, fx, involves, matches, startsIn,
    EVENTS, year, blurbOf,
    // Types outside houses, shops and industry this event involves (the visuals look for them too).
    extraTypes: (ev) => { const out = new Set();
      for (const f of ev.effects) if (f.sel.types) for (const ty of f.sel.types()) out.add(ty);
      if (ev.pledge.sel.types) for (const ty of ev.pledge.sel.types()) out.add(ty);
      return [...out]; },
    // A live event that keeps the rain away (Dry Spell): EventSystem's rain timers wait it out.
    holdsOffRain: () => !!(live && byId(live.id).noRain),
    // `relevant`: whether the town has enough of what the event is about to take part (see relevant()).
    getSchedule: () => schedule.map(s => { const ev = byId(s.id);
      const tw = s.v && s.v.twist && twistById(ev.id, s.v.twist);
      return { ...s, name: ev.name, icon: ev.icon, blurb: blurbOf(ev, s.v), hazard: !!ev.hazard, what: ev.pledge ? ev.pledge.what : '', relevant: relevant(ev),
               twist: tw ? tw.name : null, gold: !!(s.v && s.v.gold) }; }),
    getLive: () => live ? { id: live.id, name: byId(live.id).name, end: live.end, blurb: blurbOf(byId(live.id), live.v), pass: passOf(), twist: live.v && live.v.twist ? (twistById(live.id, live.v.twist) || {}).name : null, gold: !!(live.v && live.v.gold),
                             share: live.total > 0 ? live.lit / live.total : 1, pledged: live.targets ? live.targets.size : 0 } : null,
  };
})();
