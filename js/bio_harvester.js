/* ═══════════════════════════════════════════════════════════════════
   BIOFUEL HARVESTER
   An eight-wheel articulated forestry harvester that drives out to the
   trees, fells them with its knuckle boom and saw head, and sends the
   biofuel straight to your Biofuel Generators. Unlocks after 300 biofuel
   chopped by hand (BiofuelSystem.HARVESTER_UNLOCK).

   Like a truck it lives in world space and is never stamped onto the grid
   (input_manager.js places it the trucks' way, save.js keeps it the same
   way): _wx/_wy is the top-left of its 1 x 3 tile box, the body centre is
   (_wx + TILE/2, _wy + 1.5 TILE), _angle is its heading (0 = up). Driving
   borrows the truck physics (truck.js _moveTruck: thrust, braking, rolling
   resistance, lateral grip, speed-scaled steering) and its box collision.

   Left alone it works a patch round its home (where it was put down, or
   where you last parked it): picks the nearest tree within WORK_RADIUS,
   drives up to it, swings the boom out, grabs, saws, and the tree topples.
   Double-click it to take the wheel ({pan} to drive): stop beside a tree
   and it fells it; drive through bushes and saplings and it mulches them.
   It waits while every generator's tank is full.

   Art: Blender, scripts/render_bio_harvester.py, straight down like the
   trucks' (rear frame, front frame, two boom sections and the head, each
   turned live); the turning light, shadows, lamps, beacon, saw, chips,
   exhaust and the falling trees are drawn here. Sound: a diesel (the
   trucks' engine voice), the chainsaw, the boom's hydraulics, and the
   crack and thud of a tree coming down.
   ═══════════════════════════════════════════════════════════════════ */
// Sprite rects [x0, x1, y0, y1] in metres from scripts/render_bio_harvester.py
// ("blender stuff"/hv_layout.json; re-paste after a re-render). Rear and front
// frames hinge at their origin, the booms pivot at theirs, the head is centred.
const BIOHARV_ART = {"hv_front": {"rect": [-1.7, 1.7, -0.3, 3.6]}, "hv_rear": {"rect": [-1.7, 1.7, -3.6, 0.8]}, "hv_boom1": {"rect": [-0.85, 0.85, -0.8, 3.6]}, "hv_boom2": {"rect": [-0.65, 0.65, -0.9, 3.3]}, "hv_head": {"rect": [-1.05, 1.05, -0.7, 1.55]}, "hv_wheel_0": {"rect": [-0.66, 0.66, -1.0, 1.0]}, "hv_wheel_1": {"rect": [-0.66, 0.66, -1.0, 1.0]}, "hv_wheel_2": {"rect": [-0.66, 0.66, -1.0, 1.0]}, "hv_wheel_3": {"rect": [-0.66, 0.66, -1.0, 1.0]}, "hv_wheel_4": {"rect": [-0.66, 0.66, -1.0, 1.0]}, "hv_wheel_5": {"rect": [-0.66, 0.66, -1.0, 1.0]}};
// Logs, splinters and stumps a felled tree leaves, modelled in Blender
// (scripts/render_logs.py; re-paste "blender stuff"/log_layout.json here
// after a re-render): ind_log_<v>_<pitch>.png from above, axis along x,
// tipped up 0..90 deg; ind_splinter_<v>.png; ind_stump_<v>.png with the
// trees' 30 deg camera, foot at the origin. Rects in metres.
const LOG_ART = {"log_a_0": {"rect": [-1.0, 1.0, -0.71, 0.71]}, "log_a_15": {"rect": [-1.0, 1.0, -0.71, 0.71]}, "log_a_30": {"rect": [-1.0, 1.0, -0.71, 0.71]}, "log_a_45": {"rect": [-1.0, 1.0, -0.71, 0.71]}, "log_a_60": {"rect": [-1.0, 1.0, -0.71, 0.71]}, "log_a_75": {"rect": [-1.0, 1.0, -0.71, 0.71]}, "log_a_90": {"rect": [-1.0, 1.0, -0.71, 0.71]}, "log_b_0": {"rect": [-0.875, 0.875, -0.67, 0.67]}, "log_b_15": {"rect": [-0.875, 0.875, -0.67, 0.67]}, "log_b_30": {"rect": [-0.875, 0.875, -0.67, 0.67]}, "log_b_45": {"rect": [-0.875, 0.875, -0.67, 0.67]}, "log_b_60": {"rect": [-0.875, 0.875, -0.67, 0.67]}, "log_b_75": {"rect": [-0.875, 0.875, -0.67, 0.67]}, "log_b_90": {"rect": [-0.875, 0.875, -0.67, 0.67]}, "log_c_0": {"rect": [-0.95, 0.95, -0.68, 0.68]}, "log_c_15": {"rect": [-0.95, 0.95, -0.68, 0.68]}, "log_c_30": {"rect": [-0.95, 0.95, -0.68, 0.68]}, "log_c_45": {"rect": [-0.95, 0.95, -0.68, 0.68]}, "log_c_60": {"rect": [-0.95, 0.95, -0.68, 0.68]}, "log_c_75": {"rect": [-0.95, 0.95, -0.68, 0.68]}, "log_c_90": {"rect": [-0.95, 0.95, -0.68, 0.68]}, "splinter_a": {"rect": [-0.56, 0.56, -0.385, 0.385]}, "splinter_b": {"rect": [-0.5, 0.5, -0.395, 0.395]}, "stump_a": {"rect": [-1.0, 1.145, -1.179, 1.214]}, "stump_c": {"rect": [-1.0, 1.145, -1.179, 1.214]}};
const LOG_DIMS = { a: [1.2, 0.26], b: [0.95, 0.22], c: [1.1, 0.23] };   // length, radius (m) as modelled

const BioHarvester = (() => {
  const M = 20;                         // world px per metre (a tile is 2 m)
  // ── Geometry (metres, vehicle frame, nose +y) ──
  const PIVOT_Y   = 2.75;               // crane slew ring on the front frame
  const BOOM1_L   = 3.0, BOOM2_L = 2.8; // true lengths of the sections
  const REACH_MIN = 1.8, REACH_MAX = 5.4;
  const REST_REACH = 3.0;               // head parked out in front, low
  // ── Driving (px/s, px/s², as truck.js) ──
  // A heavy articulated forestry machine, not a truck (2026-12-13, Pierce:
  // "make sure its movement is as natural as possible", "it moves a bit
  // suddenly at times"): about 7 m/s flat out, 4.5 m/s working, building
  // up speed over a couple of seconds and stopping without a jolt.
  const MAX_FWD = 140, MAX_REV = 70, AUTO_FWD = 90;
  const ENGINE = 120, BRAKE = 300, ROLL = 0.5, DRAG = 0.002, GRIP = 7;
  const OVERSPEED_DECEL = 90;           // px/s² it sheds speed above its limit (no snap down)
  const MIN_TURN = 4;
  const ART_MAX = 0.55;                 // rad either way the frames fold at full lock
  const ART_RATE = 0.75;                // rad/s the steering rams fold the frames
  const WHEELBASE = 4.4 * 20;           // px between the two axle sets (front 2.2 m + rear 2.2 m from the hinge)
  const PEDAL_RATE = 3.0;               // /s throttle and brake build up and ease off
  // _drive's brake argument: 1 brakes and then reverses (the pedal, as a
  // truck's); HOLD brakes to a stop and stays there, never rolling back
  // (2026-12-13, Pierce: "why does it back up when cutting", "should just
  // be still": the brake pedal, eased off over a third of a second, kept
  // pushing for a moment after it stopped, and below walking pace that
  // pedal reverses).
  const HOLD = 2;
  // ── Work ──
  const WORK_RADIUS = 18;               // tiles round home it looks for trees
  const SLEW_RATE = 1.6, REACH_RATE = 2.6;   // rad/s, m/s
  const GRAB_S = 0.45, SAW_TREE = 2.2, SAW_BUSH = 1.0;
  const SKIP_S = 40;                    // a tree it couldn't reach is left this long
  // Things it drives straight through (as a truck does), and the trees and
  // bushes it mulches on the way.
  const PASS = new Set([T.WIRE, T.POLE, T.LAMP, T.ROAD, T.TRUCK, T.POWERTOWER, T.PIPE, T.UNDERGNDPIPE, T.CONVEYOR, T.PROTECTOR, T.TREE, T.BUSH, T.BIOHARVESTER]);

  let _driven = null;
  let _lastClick = null, _lastClickAt = 0;
  const _fx = [];                        // falling trees
  const _keys = new Set();
  // This version has no rebindable keys (keybinds.js): driving is WASD or
  // the arrows, and the on-screen pads send those. Both the key and its
  // code are kept, since synthetic key events may carry either.
  const _kk = e => [e.code, e.key && e.key.length === 1 ? 'k:' + e.key.toLowerCase() : 'k:' + e.key];
  document.addEventListener('keydown', e => { for (const k of _kk(e)) if (k && k !== 'k:undefined') _keys.add(k); });
  window.addEventListener('keyup', e => { for (const k of _kk(e)) _keys.delete(k); }, true);
  const _DRIVE_KEYS = { panUp: ['KeyW', 'ArrowUp', 'k:w', 'k:ArrowUp'], panDown: ['KeyS', 'ArrowDown', 'k:s', 'k:ArrowDown'],
                        panLeft: ['KeyA', 'ArrowLeft', 'k:a', 'k:ArrowLeft'], panRight: ['KeyD', 'ArrowRight', 'k:d', 'k:ArrowRight'] };
  const _held = a => typeof Keybinds !== 'undefined' ? Keybinds.held(_keys, a) : _DRIVE_KEYS[a].some(k => _keys.has(k));
  const _fmt = s => typeof Keybinds !== 'undefined' ? Keybinds.fmt(s) : s.replace(/\{pan\}/g, window.GW_MOBILE ? 'the pads' : 'WASD');
  window.addEventListener('blur', () => _keys.clear());

  const all = () => (T.BIOHARVESTER ? EntityRegistry.getByType(T.BIOHARVESTER) : new Set());
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const centre = e => [e._wx + TILE / 2, e._wy + TILE * 1.5];
  const isVeg = t => t && (t.type === T.TREE || t.type === T.BUSH);

  function init(e) {
    if (e._wx === undefined) e._wx = e.col * TILE;
    if (e._wy === undefined) e._wy = e.row * TILE;
    if (e._angle === undefined) e._angle = 0;
    e._vx = e._vx || 0; e._vy = e._vy || 0;
    if (e._art === undefined) e._art = 0;
    if (e._slew === undefined) e._slew = 0;
    if (e._reach === undefined) e._reach = REST_REACH;
    if (e._headRot === undefined) e._headRot = 0;
    if (!e._hvHome) { const [cx, cy] = centre(e); e._hvHome = { x: cx, y: cy }; }
    if (!e._skip) e._skip = new Map();
    if (!e._hvState) e._hvState = 'seek';
    if (!e._job) e._job = null;
  }

  // Front frame heading (the rear folds the other way about the hinge).
  const frontAng = e => e._angle + e._art / 2;
  const rearAng  = e => e._angle - e._art / 2;
  // World position of a point in a frame turned by `a` about the body centre.
  function toWorld(e, a, lx, ly) {
    const [cx, cy] = centre(e), x = lx * M, y = -ly * M;
    return [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)];
  }
  const pivot = e => toWorld(e, frontAng(e), 0, PIVOT_Y);
  // Where the head is now: from the pivot along the boom's azimuth.
  function headPos(e) {
    const [px, py] = pivot(e), az = frontAng(e) + e._slew;
    return [px + Math.sin(az) * e._reach * M, py - Math.cos(az) * e._reach * M];
  }

  // ── Collision (truck.js _solidsAt / _resolveCollision, a fixed AABB) ──
  function _solids(e, wx, wy) {
    const tw = TILE, th = TILE * 3, out = [];
    const c0 = Math.floor(wx / TILE), c1 = Math.floor((wx + tw) / TILE), r0 = Math.floor(wy / TILE), r1 = Math.floor((wy + th) / TILE);
    for (const o of EntityRegistry.getInTileRect(c0, r0, c1, r1)) {
      if (o === e) continue;
      if (o._bridge) {
        if (typeof WaterBuild !== 'undefined')
          for (let rr = r0; rr <= r1; rr++) for (let cc = c0; cc <= c1; cc++)
            if (WaterBuild.railAt(o, cc, rr)) out.push({ col: cc, row: rr, width: 1, height: 1 });
        continue;
      }
      if (PASS.has(o.type)) continue;
      out.push(o);
    }
    // Water is solid to it (it can't swim); a bridge over it is not.
    for (let rr = r0; rr <= r1; rr++) for (let cc = c0; cc <= c1; cc++)
      if (_wet(cc, rr)) out.push({ col: cc, row: rr, width: 1, height: 1 });
    return out;
  }
  // Open water with no bridge or road built over it.
  function _wet(c, r) {
    if (typeof WaterSystem === 'undefined' || !WaterSystem.isWater(c, r)) return false;
    const o = GridManager.inBounds(c, r) ? GridManager.getEntity(c, r) : null;
    return !(o && (o._bridge || o.type === T.ROAD));
  }
  // ── Route planning ──
  // A breadth-first search over the tile grid round its work area, from
  // where it stands. A tile is drivable when it and the eight round it are
  // free of water (unbridged) and of anything solid (buildings, rocks...):
  // that one-tile margin is room for the machine's width. Trees, bushes,
  // roads, cables and pipes are fine (it drives over or mulches them). For
  // its first few steps it may squeeze past things (it may be parked hard by
  // a building). plan.reach(c, r): it can get the boom to that tile;
  // plan.route(c, r): waypoints (world px) to a spot it can fell it from.
  function _plan(e, R = WORK_RADIUS + 6) {
    const [cx, cy] = centre(e), H = e._hvHome;
    const hc = Math.floor(H.x / TILE), hr = Math.floor(H.y / TILE);
    const sc = Math.floor(cx / TILE), sr = Math.floor(cy / TILE);
    const c0 = Math.min(hc, sc) - R, r0 = Math.min(hr, sr) - R;
    const W = Math.max(hc, sc) + R - c0 + 1, Hh = Math.max(hr, sr) + R - r0 + 1;
    const base = new Uint8Array(W * Hh);        // 1 free, 0 blocked
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const c = c0 + x, r = r0 + y;
      if (!GridManager.inBounds(c, r) || _wet(c, r)) continue;
      const o = GridManager.getEntity(c, r);
      if (!o || PASS.has(o.type) || o._bridge) base[y * W + x] = 1;
    }
    const drive = (x, y) => {
      if (x < 1 || y < 1 || x >= W - 1 || y >= Hh - 1) return false;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!base[(y + dy) * W + x + dx]) return false;
      return true;
    };
    const dist = new Int32Array(W * Hh).fill(-1), par = new Int32Array(W * Hh).fill(-1);
    const q = [];
    const sx = sc - c0, sy = sr - r0;
    if (sx >= 0 && sy >= 0 && sx < W && sy < Hh) { dist[sy * W + sx] = 0; q.push(sy * W + sx); }
    for (let i = 0; i < q.length; i++) {
      const k = q[i], x = k % W, y = (k / W) | 0, d = dist[k];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nx = x + dx, ny = y + dy, nk = ny * W + nx;
        if (nx < 0 || ny < 0 || nx >= W || ny >= Hh || dist[nk] >= 0) continue;
        const free = d < 3 ? base[nk] : drive(nx, ny);
        if (!free) continue;
        if (dx && dy && !(base[y * W + nx] && base[ny * W + x])) continue;   // no cutting corners
        dist[nk] = d + 1; par[nk] = k; q.push(nk);
      }
    }
    const REACH_T = 3;                          // tiles from the body centre the boom covers
    const reach = (c, r) => {
      const x0 = c - c0, y0 = r - r0;
      for (let dy = -REACH_T; dy <= REACH_T; dy++) for (let dx = -REACH_T; dx <= REACH_T; dx++) {
        if (dx * dx + dy * dy > REACH_T * REACH_T) continue;
        const x = x0 + dx, y = y0 + dy;
        if (x >= 0 && y >= 0 && x < W && y < Hh && dist[y * W + x] >= 0) return true;
      }
      return false;
    };
    // Line of sight over drivable (reached) tiles, for smoothing the route.
    const clear = (ax, ay, bx, by) => {
      const n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2);
      for (let i = 1; i < n; i++) {
        const x = Math.round(ax + (bx - ax) * i / n), y = Math.round(ay + (by - ay) * i / n);
        if (dist[y * W + x] < 0) return false;
      }
      return true;
    };
    // the reached tile nearest by route from which the boom gets the tree,
    // preferring a couple of tiles off it (the crane sits ahead of centre)
    const goalOf = (c, r) => {
      let goal = -1, gd = Infinity;
      const x0 = c - c0, y0 = r - r0;
      for (let dy = -REACH_T; dy <= REACH_T; dy++) for (let dx = -REACH_T; dx <= REACH_T; dx++) {
        const d2 = dx * dx + dy * dy; if (d2 > REACH_T * REACH_T) continue;
        const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= W || y >= Hh) continue;
        const k = y * W + x; if (dist[k] < 0) continue;
        const score = dist[k] + (d2 < 4 ? 3 : 0);
        if (score < gd) { gd = score; goal = k; }
      }
      return [goal, gd];
    };
    // plan.approach(c, r): how many tiles of driving to a spot it can fell
    // that tree from (-1: none)
    const approach = (c, r) => { const [g, d] = goalOf(c, r); return g < 0 ? -1 : d; };
    const route = (c, r) => {
      const [goal] = goalOf(c, r);
      if (goal < 0) return null;
      const cells = [];
      for (let k = goal; k >= 0; k = par[k]) cells.push(k);
      cells.reverse();
      const pts = [];
      let a = 0;
      while (a < cells.length - 1) {
        let b = cells.length - 1;
        const ax = cells[a] % W, ay = (cells[a] / W) | 0;
        while (b > a + 1 && !clear(ax, ay, cells[b] % W, (cells[b] / W) | 0)) b--;
        pts.push([(c0 + cells[b] % W + 0.5) * TILE, (r0 + ((cells[b] / W) | 0) + 0.5) * TILE]);
        a = b;
      }
      return pts;
    };
    return { reach, route, approach };
  }

  function _collide(e) {
    const tw = TILE, th = TILE * 3;
    for (const o of _solids(e, e._wx, e._wy)) {
      const ox = o.col * TILE, oy = o.row * TILE, ow = (o.width || 1) * TILE, oh = (o.height || 1) * TILE;
      const ax = (e._wx + tw) - ox, bx = (ox + ow) - e._wx, ay = (e._wy + th) - oy, by = (oy + oh) - e._wy;
      if (ax <= 0 || bx <= 0 || ay <= 0 || by <= 0) continue;
      // Pushed back out, and the speed into it taken away: it stops against
      // the wall rather than bouncing back off it (which looked sudden).
      if (Math.min(ax, bx) < Math.min(ay, by)) { e._wx += ax < bx ? -ax : bx; e._vx *= 0.1; }
      else { e._wy += ay < by ? -ay : by; e._vy *= 0.1; }
      e._bumped = true;
    }
  }
  // Trees and bushes under the body are mulched: biofuel, chips, no fuss.
  // Where a tree's trunk stands (its drawn foot, jittered within its tile
  // as render_world_civic.js plants it).
  function _footOf(t) {
    const vh = typeof _vegHash === 'function' ? _vegHash : _hash;
    return [t.col * TILE + TILE / 2 + (vh(t.col + 17, t.row + 3) - 0.5) * TILE * 0.44,
            t.row * TILE + TILE / 2 + (vh(t.col + 5, t.row + 19) - 0.5) * TILE * 0.28];
  }
  // Is world point (x, y) under the machine? Each frame is a box in its own
  // turned frame (metres from the body centre, +y forward): tracks out to
  // 1.7 m either side, the front frame from the hinge to the bumper, the
  // rear to the counterweight, plus a trunk's width of margin.
  const BODY_HW = 1.95, BODY_FRONT = 4.0, BODY_REAR = 4.0, BODY_HINGE = 0.4;
  function _under(e, x, y) {
    const [cx, cy] = centre(e), dx = x - cx, dy = y - cy;
    for (const [a, y0, y1] of [[frontAng(e), -BODY_HINGE, BODY_FRONT], [rearAng(e), -BODY_REAR, BODY_HINGE]]) {
      const lx = (dx * Math.cos(a) + dy * Math.sin(a)) / M, ly = -(-dx * Math.sin(a) + dy * Math.cos(a)) / M;
      if (Math.abs(lx) <= BODY_HW && ly >= y0 && ly <= y1) return true;
    }
    return false;
  }
  // Does a tree's drawn shape overlap the machine? Its trunk, and the core of
  // its crown: in this 3/4 view a tree's crown is drawn up to ~3 m north of
  // its trunk (and a bush's a little above), so a tree just south of the
  // machine had its crown drawn over it and it looked parked in the tree
  // (2026-12-12, Pierce: "still", with a screenshot). Unit k is the tree's
  // own drawing scale (its sprite is ~3.1 k tall, as _newFall measures).
  function _vegUnder(e, v) {
    const [fx, fy] = _footOf(v);
    if (_under(e, fx, fy)) return true;
    const vh = typeof _vegHash === 'function' ? _vegHash : _hash;
    const k = (typeof _FLORA_M !== 'undefined' ? _FLORA_M : 20) * (typeof _FLORA_TREE_K !== 'undefined' ? _FLORA_TREE_K : 0.75) * (0.82 + vh(v.row, v.col + 91) * 0.4);
    const pts = v.type === T.BUSH ? [[0, -0.4]] : [[0, -0.9], [0, -1.8], [0, -2.6], [-0.8, -1.8], [0.8, -1.8]];
    for (const [dx, dy] of pts) if (_under(e, fx + dx * k, fy + dy * k)) return true;
    return false;
  }
  // Trees and bushes under it go down (2026-12-12, Pierce: "it looks like
  // its standing on the trees", "shouldnt be"). It used to clear only its
  // 1x3 tile box, narrower than its tracks and blind to the frames' turn,
  // so trees stood on under its edges. Now anything whose trunk is under
  // the real outline (_under) breaks apart.
  function _mulch(e) {
    const [cx, cy] = centre(e), R = Math.ceil(4.6 * M / TILE);
    const cc = Math.floor(cx / TILE), cr = Math.floor(cy / TILE);
    for (let r = cr - R; r <= cr + R; r++) for (let c = cc - R; c <= cc + R; c++) {
      if (!GridManager.inBounds(c, r)) continue;
      const v = GridManager.getEntity(c, r);
      if (!isVeg(v) || v.col !== c || v.row !== r || (e._job && e._job.tree === v)) continue;
      if (!_vegUnder(e, v)) continue;
      const amt = v.type === T.BUSH ? BiofuelSystem.rollYield(1, 3) : BiofuelSystem.rollYield(2, 5);
      _credit(e, amt);
      if (typeof Particles !== 'undefined') Particles.spawn((c + 0.5) * TILE, (r + 0.5) * TILE, v.type === T.BUSH ? '#5ac030' : '#c89448', 6);
      const loud = _loudOk();
      _fx.push(_newFall(v, e._vx || (c + 0.5) * TILE - centre(e)[0], e._vy || (r + 0.5) * TILE - centre(e)[1], e, !loud));
      GridManager.removeEntity(c, r);
      if (!loud) _sfx('mulch', e);
    }
  }
  // Any vehicle that drives into a tree or bush knocks it down with the same
  // break-apart as a felled tree (2026-12-12, Pierce: "when any vehicle hits
  // a tree it should perform that animation not just disappear"). vx, vy:
  // which way the vehicle was going, so the pieces fly ahead of it. Removes
  // the tree from the grid and registry. A truck ploughing a wood would set
  // off a crash per tree a few frames apart: the sound plays at most every
  // quarter second, and past MAX_FX bursts on screen the rest just go.
  const MAX_FX = 40;
  let _lastLoud = 0;
  function _loudOk() {
    const now = performance.now();
    if (now - _lastLoud < 400) return false;
    _lastLoud = now; return true;
  }
  // quiet: no crash sound (a hand chop plays its own).
  function knockDown(t, vx, vy, quiet) {
    if (!t || (t.type !== T.TREE && t.type !== T.BUSH)) return false;
    if (_fx.length < MAX_FX) {
      // a stand-in "vehicle" at the tree, for the sound's distance and pan
      const at = { _wx: t.col * TILE, _wy: t.row * TILE - TILE };
      _fx.push(_newFall(t, vx || 0.01, vy || 0, at, quiet || !_loudOk()));
    }
    GridManager.removeEntityFootprint(t);
    EntityRegistry.remove(t);
    return true;
  }
  function _credit(e, amt) {
    if (BiofuelSystem.addFuel(amt)) {
      e._hvTotal = (e._hvTotal || 0) + amt;
      e._hvFelled = (e._hvFelled || 0) + 1;
      if (_driven === e && typeof showToast === 'function') showToast(`🌲 +${amt} biofuel`, '#c0e040', '#101804', '#405010', 'biofuel-collect');
    }
  }

  // ── Movement: one step of truck-style physics with throttle/brake/steer ──
  function _drive(e, dt, throttle, brakeRev, steer) {
    const fx = Math.sin(e._angle), fy = -Math.cos(e._angle), rx = -fy, ry = fx;
    let fwd = e._vx * fx + e._vy * fy, lat = e._vx * rx + e._vy * ry;
    // The pedals: what the driver (you, or the auto-driver) asks for builds
    // up and eases off over a third of a second instead of switching, so
    // nothing it does starts or stops in a single frame.
    const ease = (cur, want) => cur + Math.max(-PEDAL_RATE * dt, Math.min(PEDAL_RATE * dt, want - cur));
    const hold = brakeRev === HOLD;
    e._pT = ease(e._pT || 0, throttle ? 1 : 0);
    e._pB = ease(e._pB || 0, brakeRev && !hold ? 1 : 0);
    const thr = e._pT, brk = e._pB;
    // A lower limit (the auto-driver slows for turns and trees) is reached
    // by slowing down to it, never by snapping to it.
    const top = e._autoTop || MAX_FWD;
    let acc = 0;
    if (thr > 0) {
      const climb = typeof TerrainSystem !== 'undefined' && TerrainSystem.climbFactor ? TerrainSystem.climbFactor(e._wx + TILE / 2, e._wy + TILE * 1.5, fx, fy) : 1;
      acc += ENGINE * thr * climb * Math.max(0, 1 - Math.max(0, fwd) / top);
    }
    if (brk > 0) {
      if (fwd > 6) acc -= BRAKE * brk * (0.35 + 0.65 * Math.min(1, fwd / 60));   // eases off as it stops: no lurch at the end
      else acc -= ENGINE * 0.6 * brk * Math.max(0, 1 - Math.max(0, -fwd) / MAX_REV);
    }
    fwd += acc * dt;
    // Holding still: brake whichever way it is rolling, easing off as it
    // stops, and never past zero.
    if (hold && fwd !== 0) {
      const dv = BRAKE * (0.35 + 0.65 * Math.min(1, Math.abs(fwd) / 60)) * dt;
      fwd = Math.abs(fwd) <= dv ? 0 : fwd - Math.sign(fwd) * dv;
    }
    if (fwd > top) fwd = Math.max(top, fwd - OVERSPEED_DECEL * dt);
    fwd *= Math.exp(-ROLL * dt);
    fwd -= Math.sign(fwd) * DRAG * fwd * fwd * dt;
    fwd = Math.max(-MAX_REV, Math.min(MAX_FWD, fwd));
    if (thr < 0.05 && brk < 0.05 && Math.abs(fwd) < 2) fwd = 0;
    lat *= Math.exp(-GRIP * dt);
    // Steering: the rams fold the frames at their own pace toward the lock
    // asked for, and it turns because it is folded (an articulated
    // machine's turn: heading rate = speed x sin(fold) / wheelbase), so the
    // body's bend and the path it carves always agree. Standing still it
    // can fold, but only turns once it rolls.
    const artT = Math.max(-1, Math.min(1, steer || 0)) * ART_MAX;
    e._art += Math.max(-ART_RATE * dt, Math.min(ART_RATE * dt, artT - e._art));
    if (Math.abs(fwd) > MIN_TURN * 0.5) e._angle += fwd * Math.sin(e._art) / WHEELBASE * dt;
    e._throttle = thr > 0.05 ? thr * (1 - 0.6 * Math.max(0, Math.min(1, fwd / top))) : brk > 0.05 && fwd <= 6 ? 0.6 * brk : 0;
    e._braking = (brk > 0.05 && fwd > 6) || (hold && Math.abs(fwd) > 6);
    e._fwd = fwd;
    const fx2 = Math.sin(e._angle), fy2 = -Math.cos(e._angle);
    e._vx = fwd * fx2 + lat * -fy2; e._vy = fwd * fy2 + lat * fx2;
    e._bumped = false;
    e._wx = Math.max(0, Math.min((COLS - 1) * TILE, e._wx + e._vx * dt));
    e._wy = Math.max(0, Math.min((ROWS - 3) * TILE, e._wy + e._vy * dt));
    _collide(e);
    _mulch(e);
    e._odo = (e._odo || 0) + Math.abs(fwd) * dt;
    e._odoS = (e._odoS || 0) + fwd * dt;           // signed: the tread rolls back when it reverses
    e.col = Math.max(0, Math.min(COLS - 1, Math.floor(e._wx / TILE)));
    e.row = Math.max(0, Math.min(ROWS - 1, Math.floor(e._wy / TILE)));
  }

  // ── Finding work ──
  function _anyRoom() {
    for (const g of EntityRegistry.getByType(T.BIOFUELGEN)) if ((g._biofuel || 0) < BiofuelSystem.FULL_TANK - 0.5) return true;
    return false;
  }
  function _findTree(e) {
    const [cx, cy] = centre(e), H = e._hvHome, R = WORK_RADIUS * TILE, now = performance.now() / 1000;
    const hc = Math.floor(H.x / TILE), hr = Math.floor(H.y / TILE);
    let best = null, bd = Infinity;
    const plan = e._plan = _plan(e);
    for (let r = hr - WORK_RADIUS; r <= hr + WORK_RADIUS; r++) for (let c = hc - WORK_RADIUS; c <= hc + WORK_RADIUS; c++) {
      if (!GridManager.inBounds(c, r)) continue;
      const t = GridManager.getEntity(c, r);
      if (!isVeg(t) || t.col !== c || t.row !== r) continue;
      const tx = (c + 0.5) * TILE, ty = (r + 0.5) * TILE;
      if ((tx - H.x) ** 2 + (ty - H.y) ** 2 > R * R) continue;
      const sk = e._skip.get(t); if (sk && sk > now) continue;
      // How far it really has to drive (round water and buildings), not
      // the straight line; a tree behind it costs the turn round; bushes
      // come after trees; and a tree in a dense stand is a little cheaper,
      // since from there the arm clears its neighbours too. (2026-12-13,
      // Pierce: "make sure the auto mode logic is implemented as best as
      // possible".)
      const ap = plan.approach(c, r);
      if (ap < 0) continue;                       // across water (or walled off)
      const turn = Math.abs(wrap(Math.atan2(tx - cx, -(ty - cy)) - e._angle));
      let s = ap + (t.type === T.BUSH ? 5 : 0) + (turn > 1.9 ? 4 : turn > 1.0 ? 1.5 : 0);
      let nb = 0;
      for (let y = r - 2; y <= r + 2 && nb < 5; y++) for (let x = c - 2; x <= c + 2 && nb < 5; x++) {
        if ((x !== c || y !== r) && GridManager.inBounds(x, y) && isVeg(GridManager.getEntity(x, y))) nb++;
      }
      s -= nb * 0.4;
      if (s < bd) { bd = s; best = t; }
    }
    return best;
  }
  // Moving on (2026-12-13, Pierce: "it should know where to drive next to
  // cut more trees"). Its patch has nothing left it can reach (felled, or
  // the rest across water): look further afield, up to MOVE_RADIUS tiles by
  // route, for the nearest good stand (route length, less a little for a
  // dense one, bushes last), and make that its new home. null: nothing it
  // can get to within reach of a drive.
  const MOVE_RADIUS = 60;
  function _newPatch(e) {
    const plan = e._plan = _plan(e, MOVE_RADIUS);
    const [cx, cy] = centre(e), sc = Math.floor(cx / TILE), sr = Math.floor(cy / TILE);
    const now = performance.now() / 1000;
    let best = null, bd = Infinity;
    for (let r = sr - MOVE_RADIUS; r <= sr + MOVE_RADIUS; r++) for (let c = sc - MOVE_RADIUS; c <= sc + MOVE_RADIUS; c++) {
      if (!GridManager.inBounds(c, r)) continue;
      const t = GridManager.getEntity(c, r);
      if (!isVeg(t) || t.col !== c || t.row !== r) continue;
      const sk = e._skip.get(t); if (sk && sk > now) continue;
      const ap = plan.approach(c, r);
      if (ap < 0) continue;
      let nb = 0;
      for (let y = r - 3; y <= r + 3 && nb < 12; y++) for (let x = c - 3; x <= c + 3 && nb < 12; x++) {
        if ((x !== c || y !== r) && GridManager.inBounds(x, y) && isVeg(GridManager.getEntity(x, y))) nb++;
      }
      const s = ap + (t.type === T.BUSH ? 6 : 0) - nb * 0.6;
      if (s < bd) { bd = s; best = t; }
    }
    return best;
  }
  // A tree the arm can get to from where it stands now (in its work area,
  // not one it gave up on), the one needing the least swing first, trees
  // before bushes. null: nothing in reach.
  function _inReachNow(e) {
    const [px, py] = pivot(e), H = e._hvHome, R = (REACH_MAX - 0.25) * M, now = performance.now() / 1000;
    const AR = (WORK_RADIUS + 1) * TILE;
    let best = null, bs = Infinity;
    const c0 = Math.floor((px - R) / TILE), c1 = Math.floor((px + R) / TILE), r0 = Math.floor((py - R) / TILE), r1 = Math.floor((py + R) / TILE);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      if (!GridManager.inBounds(c, r)) continue;
      const t = GridManager.getEntity(c, r);
      if (!isVeg(t) || t.col !== c || t.row !== r) continue;
      const tx = (c + 0.5) * TILE, ty = (r + 0.5) * TILE, d = Math.hypot(tx - px, ty - py);
      if (d > R || d < REACH_MIN * M) continue;
      if ((tx - H.x) ** 2 + (ty - H.y) ** 2 > AR * AR) continue;
      const sk = e._skip.get(t); if (sk && sk > now) continue;
      const swing = Math.abs(wrap(Math.atan2(tx - px, -(ty - py)) - frontAng(e) - e._slew));
      const s = swing + (t.type === T.BUSH ? 1.5 : 0);
      if (s < bs) { bs = s; best = t; }
    }
    return best;
  }
  // Pure pursuit along a polyline P (world px): the point Ld further along
  // the path from the point on it nearest (cx, cy), the path length left
  // from there, and how far off the path it is. e._ri remembers which
  // segment it has got to, so it never looks back along the route.
  function _pursuit(e, P, cx, cy, Ld) {
    let best = Infinity, bi = e._ri || 0, bt = 0;
    for (let i = e._ri || 0; i < Math.min(P.length - 1, (e._ri || 0) + 3); i++) {
      const ax = P[i][0], ay = P[i][1], vx = P[i + 1][0] - ax, vy = P[i + 1][1] - ay, L2 = vx * vx + vy * vy || 1;
      const t = Math.max(0, Math.min(1, ((cx - ax) * vx + (cy - ay) * vy) / L2));
      const d = Math.hypot(ax + vx * t - cx, ay + vy * t - cy);
      if (d < best) { best = d; bi = i; bt = t; }
    }
    e._ri = bi;
    let rem = 0;
    for (let k = bi; k < P.length - 1; k++) { const sl = Math.hypot(P[k + 1][0] - P[k][0], P[k + 1][1] - P[k][1]); rem += k === bi ? sl * (1 - bt) : sl; }
    let i = bi, t = bt, left = Ld, x = P[P.length - 1][0], y = P[P.length - 1][1];
    while (i < P.length - 1) {
      const ax = P[i][0], ay = P[i][1], bx = P[i + 1][0], by = P[i + 1][1], sl = Math.hypot(bx - ax, by - ay) || 1;
      const avail = sl * (1 - t);
      if (left <= avail) { const tt = t + left / sl; x = ax + (bx - ax) * tt; y = ay + (by - ay) * tt; break; }
      left -= avail; i++; t = 0;
    }
    return { x, y, rem, off: best };
  }
  function inRange(e) {
    init(e);
    const H = e._hvHome, R = WORK_RADIUS;
    const hc = Math.floor(H.x / TILE), hr = Math.floor(H.y / TILE);
    let n = 0;
    for (let r = hr - R; r <= hr + R; r++) for (let c = hc - R; c <= hc + R; c++) {
      if (!GridManager.inBounds(c, r) || (c - hc) ** 2 + (r - hr) ** 2 > R * R) continue;
      const t = GridManager.getEntity(c, r);
      if (isVeg(t) && t.col === c && t.row === r) n++;
    }
    return n;
  }
  const treeLive = t => isVeg(t) && GridManager.getEntity(t.col, t.row) === t;
  function _pivotDist(e, t) { const [px, py] = pivot(e); return Math.hypot((t.col + 0.5) * TILE - px, (t.row + 0.5) * TILE - py) / M; }

  // ── The felling job: reach, grab, saw, topple, recover ──
  function _startFell(e, t) {
    e._job = { tree: t, phase: 'reach', t: 0 };
    e._hvState = 'fell';
  }
  function _tickFell(e, dt) {
    const j = e._job;
    if (!treeLive(j.tree)) { e._job = null; e._hvState = 'seek'; return; }
    const t = j.tree, [px, py] = pivot(e);
    const tx = (t.col + 0.5) * TILE, ty = (t.row + 0.5) * TILE;
    const az = Math.atan2(tx - px, -(ty - py));
    const wantSlew = wrap(az - frontAng(e));
    const wantReach = Math.max(REACH_MIN, Math.min(REACH_MAX, Math.hypot(tx - px, ty - py) / M));
    _moveBoom(e, dt, wantSlew, wantReach, az);
    j.t += dt;
    if (j.phase === 'reach') {
      if (Math.abs(wrap(e._slew - wantSlew)) < 0.04 && Math.abs(e._reach - wantReach) < 0.08) { j.phase = 'grab'; j.t = 0; _sfx('clamp', e); }
      else if (j.t > 6 || Math.hypot(tx - px, ty - py) / M > REACH_MAX + 0.6) { _abandon(e, t); }
    } else if (j.phase === 'grab') {
      e._grip = Math.min(1, j.t / GRAB_S);
      if (j.t >= GRAB_S) { j.phase = 'saw'; j.t = 0; }
    } else if (j.phase === 'saw') {
      const dur = t.type === T.BUSH ? SAW_BUSH : SAW_TREE;
      e._sawing = true;
      t._chopProgress = Math.min(1, j.t / dur);
      if (Math.random() < dt * 30 && typeof Particles !== 'undefined') {
        const [hx, hy] = headPos(e);
        Particles.spawn(hx + (Math.random() - 0.5) * 8, hy + (Math.random() - 0.5) * 8, Math.random() < 0.5 ? '#e8c890' : '#c89448', 1);
      }
      if (j.t >= dur) {
        e._sawing = false;
        const isBush = t.type === T.BUSH;
        const amt = isBush ? BiofuelSystem.rollYield(1, 5) : BiofuelSystem.rollYield(4, 8);
        // It bursts into wood, thrown away from the machine.
        _fx.push(_newFall(t, tx - px, ty - py, e));
        GridManager.removeEntity(t.col, t.row);
        _credit(e, amt);          // (_newFall plays the crash: no separate crack on top)
        j.phase = 'recover'; j.t = 0; e._grip = 0;
      }
    } else if (j.phase === 'recover') {
      if (j.t > 0.5) { e._job = null; e._hvState = 'seek'; }
    }
  }
  function _abandon(e, t) {
    e._skip.set(t, performance.now() / 1000 + SKIP_S);
    e._job = null; e._sawing = false; e._grip = 0; e._hvState = 'seek';
    if (t) t._chopProgress = 0;
  }
  // Ease the boom toward a slew, reach and head turn; note how hard the
  // hydraulics are working for the sound.
  function _moveBoom(e, dt, slew, reach, headAz) {
    const ds = wrap(slew - e._slew), dr = reach - e._reach;
    const ms = SLEW_RATE * dt, mr = REACH_RATE * dt;
    e._slew = wrap(e._slew + Math.max(-ms, Math.min(ms, ds)));
    e._reach += Math.max(-mr, Math.min(mr, dr));
    const hw = (headAz !== undefined ? headAz : frontAng(e) + e._slew) - (frontAng(e) + e._slew);
    e._headRot += (wrap(hw) - e._headRot) * Math.min(1, dt * 4);
    e._hyd = Math.min(1, (Math.abs(ds) > 0.01 ? 0.6 : 0) + (Math.abs(dr) > 0.02 ? 0.5 : 0));
  }

  // ── Auto mode ──
  function _tickAuto(e, dt) {
    if (e._lightningDamaged) { e._hvState = 'off'; _drive(e, dt, 0, 0, 0); return; }
    if (e._hvState === 'fell' && e._job) { _drive(e, dt, 0, HOLD, 0); _tickFell(e, dt); return; }
    // Automatic mode off (its panel's switch): it finishes the tree it was
    // cutting (above), then stands where it is, arm in, until you drive it
    // or switch it back on.
    if (!e._hvAuto) {
      e._hvState = 'manual'; e._target = null; e._path = null; e._backT = 0; e._rev = false;
      _moveBoom(e, dt, 0, REST_REACH); e._sawing = false;
      _drive(e, dt, 0, HOLD, 0);
      return;
    }
    _moveBoom(e, dt, 0, REST_REACH);
    e._sawing = false;
    if (!BiofuelSystem.hasAnyPlaced()) { e._hvState = 'nogen'; e._target = null; _drive(e, dt, 0, HOLD, 0); return; }
    if (!_anyRoom()) { e._hvState = 'full'; _drive(e, dt, 0, HOLD, 0); return; }
    // Backing off (stuck, or out of a dead end): steering unwound, slowly.
    if (e._backT > 0) { e._backT -= dt; e._autoTop = AUTO_FWD * 0.5; _drive(e, dt, 0, 1, e._backSteer || 0); return; }
    const [cx, cy] = centre(e);
    // 1. Work from where it stands, as an operator does: anything the arm
    //    can get to now is cut before it moves on (rolling to a stop first
    //    if it was driving), so it goes drive, stop, clear the reach, drive.
    const near = _inReachNow(e);
    if (near) {
      e._hvState = 'drive'; e._moving = false;
      if (Math.abs(e._fwd || 0) < 18) { _startFell(e, near); return; }
      _drive(e, dt, 0, HOLD, 0);
      return;
    }
    // 2. Nothing in reach: pick where to go (_findTree: cheapest by route),
    //    and the path there: from here, along the planned waypoints, to the
    //    tree.
    if (!treeLive(e._target)) {
      e._target = null;
      if (e._hvState === 'clear' && (e._rescan = (e._rescan || 0) - dt) > 0) { _drive(e, dt, 0, HOLD, 0); return; }
      e._rescan = 3;
      e._target = _findTree(e); e._moving = false;
      e._prog = null; e._replans = 0; e._rev = false;
      if (!e._target) {
        // Nothing left here it can reach: move on to the nearest good stand
        // it can drive to, and work round there.
        const nt = _newPatch(e);
        if (!nt) { e._hvState = 'clear'; e._path = null; _drive(e, dt, 0, HOLD, 0); return; }
        e._hvHome = { x: (nt.col + 0.5) * TILE, y: (nt.row + 0.5) * TILE };
        e._target = nt; e._moving = true;
        if (typeof NotificationStack !== 'undefined' && _driven !== e) NotificationStack.push({
          icon: '🌲', title: 'Harvester moving on', message: 'Its patch is cleared: it is driving to fresh trees nearby. Click to jump there',
          color: '#c0e040', border: '#405010', tag: 'hv-move',
          onClick: () => Camera.recentreOn(e._wx + TILE / 2, e._wy + TILE * 1.5),
        });
      }
      if (!_setPath(e)) { _abandon(e, e._target); e._target = null; _drive(e, dt, 0, HOLD, 0); return; }
    }
    e._hvState = e._moving ? 'move' : 'drive';
    const t = e._target, tx = (t.col + 0.5) * TILE, ty = (t.row + 0.5) * TILE;
    // 3. Steer by pure pursuit: aim at a point a little way along the path
    //    (further the faster it goes) and fold the frames to the arc that
    //    meets it (curvature 2 sin(a) / distance; an articulated machine's
    //    curvature is sin(fold) / wheelbase), so it carves smooth curves
    //    instead of aiming at corners.
    const sp = Math.abs(e._fwd || 0);
    const look = _pursuit(e, e._path, cx, cy, TILE * 1.6 + sp * 0.5);
    const lx = look.x - cx, ly = look.y - cy, dL = Math.max(TILE * 0.8, Math.hypot(lx, ly));
    const alpha = wrap(Math.atan2(lx, -ly) - e._angle);
    const sinMax = Math.sin(ART_MAX);
    let steer = Math.asin(Math.max(-sinMax, Math.min(sinMax, 2 * Math.sin(alpha) / dL * WHEELBASE))) / ART_MAX;
    // 4. Turning round: the path is behind it and close, so reverse on the
    //    opposite lock until it faces the way (a three-point turn); far
    //    off, a forward loop does it.
    if (!e._rev && Math.abs(alpha) > 1.75 && look.rem < 7 * TILE) e._rev = true;
    else if (e._rev && Math.abs(alpha) < 0.9) e._rev = false;
    let throttle = 1, brake = 0;
    if (e._rev) {
      throttle = 0; brake = 1;   // the pedal: stop, then back up
      steer = -Math.sign(alpha);
      e._autoTop = AUTO_FWD * 0.5;
    } else {
      // 5. Speed: slower round tight curves, and easing down as the tree
      //    comes into reach so it arrives at a crawl (v = sqrt(2 a d)).
      const gap = Math.max(0, _pivotDist(e, t) - (REACH_MAX - 0.6)) * M;
      const stopV = Math.sqrt(2 * 70 * gap) + 12;
      const turnV = AUTO_FWD * (1 - 0.55 * Math.min(1, Math.abs(steer)));
      e._autoTop = Math.max(14, Math.min(AUTO_FWD, stopV, turnV));
      if ((e._fwd || 0) > e._autoTop + 25) { throttle = 0; brake = 1; }
    }
    _drive(e, dt, throttle, brake, steer);
    // 6. Stuck: the path left isn't getting shorter. Back off with the
    //    steering unwound, plan again from there; on the third time, leave
    //    that tree for a while.
    const left = look.rem + Math.max(0, _pivotDist(e, t) - REACH_MAX) * M;
    if (!e._prog) e._prog = { t: 0, d: left, strikes: 0 };
    e._prog.t += dt;
    if (e._prog.t > 2) {
      if (e._prog.d - left < 0.6 * M && !e._rev) e._prog.strikes++;
      else if (e._prog.d - left >= 0.6 * M) e._prog.strikes = 0;
      e._prog.t = 0; e._prog.d = left;
      if (e._prog.strikes >= 2) {
        e._backT = 1.4; e._backSteer = -Math.sign(e._art || (Math.random() - 0.5)) * 0.6; e._prog = null; e._rev = false;
        if ((e._replans = (e._replans || 0) + 1) >= 3) { _abandon(e, t); e._target = null; e._path = null; }
        else { e._plan = _plan(e, e._moving ? MOVE_RADIUS : undefined); if (!_setPath(e)) { _abandon(e, t); e._target = null; } }
      }
    }
  }
  // The path to the target: from where it stands, along the planned
  // waypoints, to the tree. False when there's no way there.
  function _setPath(e) {
    const t = e._target, [cx, cy] = centre(e);
    const rt = e._plan.route(t.col, t.row);
    if (!rt) return false;
    e._path = [[cx, cy], ...rt, [(t.col + 0.5) * TILE, (t.row + 0.5) * TILE]];
    e._ri = 0;
    return true;
  }
  // ── Player driving ──
  function _tickDriven(e, dt) {
    let throttle = 0, brake = 0, steer = 0;
    if (_held('panUp')) throttle = 1;
    if (_held('panDown')) brake = 1;
    if (_held('panLeft')) steer -= 1;
    if (_held('panRight')) steer += 1;
    e._autoTop = MAX_FWD;
    if (e._job) {
      // Moving off drops the job; standing still lets it finish.
      if (throttle || brake) { _abandon(e, e._job.tree); }
      else { _drive(e, dt, 0, HOLD, 0); _tickFell(e, dt); if (!e._job) e._hvState = 'driven'; return; }
    }
    _drive(e, dt, throttle, brake, steer);
    // The arm follows the cursor, or the right stick on a controller; a
    // left click (A) cuts the tree it is on (cutAimed).
    const aim = _aim(e);
    e._aimTree = aim.tree;
    _moveBoom(e, dt, aim.slew, aim.reach, aim.az);
    e._sawing = false;
    e._hvState = 'driven';
  }
  // Where you're pointing the arm (2026-12-12, Pierce: "simply by moving the
  // cursor", "on controller right analog stick", "left clicking to cut the
  // tree", "a on controller"). Mouse: at the cursor, as far as the arm goes.
  // Controller: the right stick's direction on screen, its tilt how far out
  // (it stays where you left it when you let go). The tree it's on is the
  // one nearest the head within about a tile, inside the arm's reach.
  function _aim(e) {
    const [px, py] = pivot(e);
    let az, d;
    const pad = typeof GamepadInput !== 'undefined' && GamepadInput.active;
    if (pad) {
      const rs = GamepadInput.rightStick || [0, 0], mag = Math.min(1, Math.hypot(rs[0], rs[1]));
      if (mag > 0.2) { e._padAz = Math.atan2(rs[0], -rs[1]); e._padReach = REACH_MIN + (REACH_MAX - REACH_MIN) * mag; }
      if (e._padAz === undefined) { e._padAz = frontAng(e); e._padReach = REST_REACH; }
      az = e._padAz; d = e._padReach;
    } else if (typeof InputManager !== 'undefined' && typeof Camera !== 'undefined') {
      const w = Camera.screenToWorld(InputManager.lastMouseSX, InputManager.lastMouseSY);
      az = Math.atan2(w.x - px, -(w.y - py)); d = Math.hypot(w.x - px, w.y - py) / M;
    } else { az = frontAng(e); d = REST_REACH; }
    const reach = Math.max(REACH_MIN, Math.min(REACH_MAX, d));
    const hx = px + Math.sin(az) * reach * M, hy = py - Math.cos(az) * reach * M;
    let tree = null, bd = TILE * 1.1;
    const c0 = Math.floor(hx / TILE) - 2, r0 = Math.floor(hy / TILE) - 2;
    for (let r = r0; r <= r0 + 4; r++) for (let c = c0; c <= c0 + 4; c++) {
      if (!GridManager.inBounds(c, r)) continue;
      const t = GridManager.getEntity(c, r);
      if (!isVeg(t) || t.col !== c || t.row !== r) continue;
      const tx = (c + 0.5) * TILE, ty = (r + 0.5) * TILE, dp = Math.hypot(tx - px, ty - py);
      if (dp > (REACH_MAX + 0.4) * M || dp < REACH_MIN * M * 0.8) continue;
      const dh = Math.hypot(tx - hx, ty - hy);
      if (dh < bd) { bd = dh; tree = t; }
    }
    return { az, slew: wrap(az - frontAng(e)), reach, tree };
  }
  // A left click (A on a controller) while driving: cut the tree the arm is on.
  // sx, sy (screen px, optional): where it was clicked or tapped. On a
  // phone there is no cursor to point the arm with, so a tap cuts the tree
  // in reach nearest where it landed.
  function cutAimed(sx, sy) {
    const e = _driven; if (!e) return false;
    if (e._job) return true;                       // already at one
    let t = e._aimTree;
    if (sx !== undefined && typeof Camera !== 'undefined') {
      const w = Camera.screenToWorld(sx, sy), [px, py] = pivot(e);
      let bd = (TILE * 1.4) ** 2; t = null;
      for (let r = Math.floor(w.y / TILE) - 2; r <= Math.floor(w.y / TILE) + 2; r++) for (let c = Math.floor(w.x / TILE) - 2; c <= Math.floor(w.x / TILE) + 2; c++) {
        if (!GridManager.inBounds(c, r)) continue;
        const v = GridManager.getEntity(c, r);
        if (!isVeg(v) || v.col !== c || v.row !== r) continue;
        const [fx, fy] = _footOf(v), pd = Math.hypot(fx - px, fy - py) / M;
        if (pd < REACH_MIN || pd > REACH_MAX) continue;
        const d = (fx - w.x) ** 2 + (fy - w.y) ** 2;
        if (d < bd) { bd = d; t = v; }
      }
    }
    if (!t || !treeLive(t)) return false;
    _startFell(e, t);
    return true;
  }
  // The tree a click would cut: four corner marks round its foot, drawn over
  // everything so a canopy can't hide them.
  function renderAim(ctx, t) {
    const e = _driven; if (!e || e._job || !e._aimTree || !treeLive(e._aimTree)) return;
    const [x, y] = _footOf(e._aimTree);
    const s = TILE * (0.42 + 0.04 * Math.sin(t * 6)), k = s * 0.45;
    ctx.save();
    ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (const [col, w] of [['rgba(0,0,0,0.45)', 3.5], ['rgba(255,214,90,0.95)', 2]]) {
      ctx.strokeStyle = col; ctx.lineWidth = w;
      ctx.beginPath();
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const cx = x + sx * s, cy = y + sy * s * 0.6;
        ctx.moveTo(cx - sx * k, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy - sy * k * 0.6);
      }
      ctx.stroke();
    }
    ctx.restore();
  }


  // Camera follow while driving (truck.js _followCam, simplified).
  const _fol = { x: 0, y: 0, on: false };
  function _follow(e, dt) {
    const [cx, cy] = centre(e);
    if (!_fol.on) { _fol.on = true; _fol.x = Camera.x + window.innerWidth / Camera.zoom / 2; _fol.y = Camera.y + window.innerHeight / Camera.zoom / 2; }
    const a = 1 - Math.exp(-6 * dt);
    _fol.x += (cx + (e._vx || 0) * 0.5 - _fol.x) * a; _fol.y += (cy + (e._vy || 0) * 0.5 - _fol.y) * a;
    Camera.panTo(_fol.x, _fol.y, dt, 1e4);
  }

  // ── Sound ──────────────────────────────────────────────────────────
  // The engine is the trucks' diesel voice (TruckAudio._makeVoice), pitched
  // down a touch for a bigger, slower engine. The saw is a two-stroke-ish
  // buzz (detuned saws through a bandpass, noise for the chain) that bogs
  // down while it is in the wood; the hydraulics a filtered whine that comes
  // up while the boom moves. One-shots: the clamp, the crack as the stem
  // goes, the thud when the tree lands, the mulcher's crunch.
  let _au = null, _auFor = null, _auSilent = 0;
  function _auBuild(ctx) {
    const dest = SFX.bedsBus();
    const out = ctx.createGain(); out.gain.value = 0;
    let tail = out, pan = null;
    if (ctx.createStereoPanner) { pan = ctx.createStereoPanner(); out.connect(pan); tail = pan; }
    tail.connect(dest);
    const eng = typeof TruckAudio !== 'undefined' && TruckAudio._makeVoice ? TruckAudio._makeVoice(ctx, out) : null;
    // Saw: a chainsaw's two-stroke. Detuned saw + square driven through a
    // tanh shaper (the raspy, clipped buzz), pulsed at the firing rate by an
    // LFO, through a nasal band. The cut itself is noise in two bands: a
    // bright rasp chattering at the chain-tooth rate (chips flying) and a
    // low chew (the bar in the wood).
    const sawG = ctx.createGain(); sawG.gain.value = 0;
    const s1 = ctx.createOscillator(), s2 = ctx.createOscillator();
    s1.type = 'sawtooth'; s2.type = 'square'; s1.frequency.value = 160; s2.frequency.value = 323;
    const s2g = ctx.createGain(); s2g.gain.value = 0.35;
    const shp = ctx.createWaveShaper(), curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; curve[i] = Math.tanh(x * 4) * 0.8; }
    shp.curve = curve;
    const pre = ctx.createGain(); pre.gain.value = 0.6;
    s1.connect(pre); s2.connect(s2g); s2g.connect(pre); pre.connect(shp);
    const am = ctx.createGain(); am.gain.value = 0.6;          // firing pulse
    const fire = ctx.createOscillator(); fire.type = 'square'; fire.frequency.value = 80;
    const fireD = ctx.createGain(); fireD.gain.value = 0.4; fire.connect(fireD); fireD.connect(am.gain);
    const sawF = ctx.createBiquadFilter(); sawF.type = 'peaking'; sawF.frequency.value = 1400; sawF.Q.value = 1.4; sawF.gain.value = 9;
    const sawLo = ctx.createBiquadFilter(); sawLo.type = 'lowpass'; sawLo.frequency.value = 5200;
    shp.connect(am); am.connect(sawF); sawF.connect(sawLo); sawLo.connect(sawG); sawG.connect(out);
    const nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const ns = ctx.createBufferSource(); ns.buffer = nb; ns.loop = true;
    const chainF = ctx.createBiquadFilter(); chainF.type = 'bandpass'; chainF.frequency.value = 3200; chainF.Q.value = 1.2;
    const rasp = ctx.createGain(); rasp.gain.value = 0.55;       // tooth chatter
    const tooth = ctx.createOscillator(); tooth.type = 'sawtooth'; tooth.frequency.value = 55;
    const toothD = ctx.createGain(); toothD.gain.value = 0.45; tooth.connect(toothD); toothD.connect(rasp.gain);
    const chainG = ctx.createGain(); chainG.gain.value = 0;
    ns.connect(chainF); chainF.connect(rasp); rasp.connect(chainG); chainG.connect(out);
    const chewF = ctx.createBiquadFilter(); chewF.type = 'bandpass'; chewF.frequency.value = 420; chewF.Q.value = 0.8;
    const chewG = ctx.createGain(); chewG.gain.value = 0;
    ns.connect(chewF); chewF.connect(chewG); chewG.connect(out);
    // hydraulics
    const hy = ctx.createOscillator(); hy.type = 'triangle'; hy.frequency.value = 330;
    const hyF = ctx.createBiquadFilter(); hyF.type = 'bandpass'; hyF.frequency.value = 700; hyF.Q.value = 4;
    const hyN = ctx.createGain(); hyN.gain.value = 0.25;
    const hyG = ctx.createGain(); hyG.gain.value = 0;
    hy.connect(hyF); ns.connect(hyN); hyN.connect(hyF); hyF.connect(hyG); hyG.connect(out);
    s1.start(); s2.start(); fire.start(); tooth.start(); ns.start(); hy.start();
    return { out, pan, eng, sawG, s1, s2, fire, tooth, sawF, chainG, chewG, hyG, hy, nb, stop() {
      try { s1.stop(); s2.stop(); fire.stop(); tooth.stop(); ns.stop(); hy.stop(); } catch (_e) {}
      if (eng) eng.stop();
      try { out.disconnect(); if (pan) pan.disconnect(); } catch (_e) {}
    } };
  }
  // reach: tiles from the middle of the view at which it fades out.
  function _hear(e, reach = 26) {
    const viewW = window.innerWidth / Camera.zoom;
    const vx = Camera.x + viewW / 2, vy = Camera.y + window.innerHeight / 2 / Camera.zoom;
    const [cx, cy] = centre(e);
    const d = Math.hypot(cx - vx, cy - vy) / TILE;
    const vh = window.innerHeight / Camera.zoom;
    const onScreen = cx > Camera.x - TILE && cx < Camera.x + viewW + TILE && cy > Camera.y - TILE && cy < Camera.y + vh + TILE;
    const ZMIN = 0.25 * Math.pow(1.12, 2), ZMAX = 3.0;
    const zoomT = Math.max(0, Math.min(1, (Camera.zoom - ZMIN) / (ZMAX - ZMIN)));
    const master = SFX.getVolume ? SFX.getVolume() : 1;
    return { d, onScreen, vol: Math.max(0, (1 - d / reach)) * (0.05 + zoomT * 0.2) * master, panX: Math.max(-0.7, Math.min(0.7, (cx - vx) / (viewW / 2) * 0.7)) };
  }
  function audioTick() {
    if (typeof SFX === 'undefined' || !SFX.context) return;
    const paused = DevMode.timeScale === 0;
    let best = null, bh = null;
    if (!paused) for (const e of all()) {
      if (e._wx === undefined) continue;
      const h = _hear(e);
      if (h.d < 26 && (!bh || h.d < bh.d)) { best = e; bh = h; }
    }
    const ctx = (best || _au) ? SFX.context() : null;
    if (!ctx) return;
    const now = ctx.currentTime;
    if (!best) {
      _au.out.gain.setTargetAtTime(0, now, 0.15); _auFor = null;
      if (!_auSilent) _auSilent = performance.now();
      if (performance.now() - _auSilent > 3000) { _au.stop(); _au = null; _auSilent = 0; }
      return;
    }
    _auSilent = 0;
    if (!_au) _au = _auBuild(ctx);
    _auFor = best;
    const e = best, speed = Math.abs(e._fwd || 0);
    const working = e._sawing || (e._hyd || 0) > 0;
    const thr = Math.max(e._throttle || 0, e._sawing ? 0.7 : 0, (e._hyd || 0) * 0.5);
    const running = e._hvState !== 'off';
    if (_au.eng) _au.eng.set(now, { hz: 22 + 40 * Math.max(thr * 0.6, Math.min(1, speed / MAX_FWD)), throttle: thr, running, roadT: Math.min(1, speed / 260) * 0.6, vol: 1, panX: 0 });
    _au.out.gain.setTargetAtTime(bh.vol * 1.1, now, 0.12);
    if (_au.pan) _au.pan.pan.setTargetAtTime(bh.panX, now, 0.15);
    // The saw: revs up as the head grips, bogs and surges in the cut (the
    // bar biting, easing, biting again), screams free as the stem goes, then
    // winds down to nothing.
    const ph = e._job ? e._job.phase : null, jt = e._job ? e._job.t : 0;
    const inCut = ph === 'saw';
    let rev = 0, sawV = 0;                      // rev 0..1, loudness
    if (ph === 'grab') { rev = 0.55 + 0.45 * Math.min(1, jt / GRAB_S); sawV = 0.2 + 0.1 * rev; }
    else if (inCut) {
      _au.bite = (_au.bite || 0) * 0.9 + (Math.random() - 0.5) * 0.25;     // jittery load
      const surge = 0.5 + 0.5 * Math.sin(now * 6.5) * Math.sin(now * 2.3 + 1);
      rev = 0.42 + 0.18 * surge + _au.bite * 0.3; sawV = 0.34;
    } else if (ph === 'recover') { rev = Math.max(0, 1 - jt * 1.4); sawV = 0.3 * Math.max(0, 1 - jt * 1.8); }
    const hz = 70 + 120 * rev;                  // ~4,000 to 11,000 rpm
    _au.s1.frequency.setTargetAtTime(hz, now, 0.04);
    _au.s2.frequency.setTargetAtTime(hz * 2.012, now, 0.04);
    _au.fire.frequency.setTargetAtTime(hz * 0.5, now, 0.04);
    _au.tooth.frequency.setTargetAtTime(28 + 50 * rev, now, 0.05);
    _au.sawF.frequency.setTargetAtTime(inCut ? 1000 + 500 * rev : 1500 + 700 * rev, now, 0.08);
    _au.sawG.gain.setTargetAtTime(sawV, now, sawV ? 0.03 : 0.15);
    _au.chainG.gain.setTargetAtTime(inCut ? 0.16 * (0.6 + 0.6 * (rev - 0.4)) : 0, now, 0.04);
    _au.chewG.gain.setTargetAtTime(inCut ? 0.22 : 0, now, 0.06);
    _au.hyG.gain.setTargetAtTime((e._hyd || 0) * 0.22 * (working ? 1 : 0), now, 0.08);
    _au.hy.frequency.setTargetAtTime(280 + 90 * (e._hyd || 0), now, 0.2);
  }
  // One-shots, only for the harvester the camera can hear.
  // ── Wood sounds, modelled (2026-12-12, Pierce: "change the sound of a
  // tree being destroyed", "more realistic"). Built once per kind into a few
  // buffers, sample by sample, the way breaking wood makes its sound:
  // short impulses (fibres tearing, pieces hitting) ring a bank of damped
  // resonators tuned like a trunk's modes, which is what makes a crack
  // sound like wood and not static; plus low body thumps, a granular leaf
  // rustle and a faint outdoor echo. Each play takes a variant at a
  // slightly different speed, so no two crashes sound alike.
  const _woodBuf = {};
  function _woodSound(ctx, kind) {
    const L = _woodBuf[kind] || (_woodBuf[kind] = []);
    if (L.length < 3) L.push(kind === 'crash' ? _mkCrash(ctx, L.length + 1) : _mkKnock(ctx, L.length + 1));
    return L[Math.floor(Math.random() * L.length)];
  }
  function _woodRand(seed) { let s = (seed * 7919) % 233280; return () => (s = (s * 9301 + 49297) % 233280) / 233280; }
  // ring x through a two-pole resonator at f Hz, bandwidth bw, adding into out
  function _ring(out, x, f, bw, gain, sr) {
    const r = Math.exp(-Math.PI * bw / sr), c = 2 * r * Math.cos(2 * Math.PI * f / sr), r2 = r * r, k = gain * (1 - r);
    let y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) { const y = x[i] + c * y1 - r2 * y2; y2 = y1; y1 = y; out[i] += y * k; }
  }
  function _woodFinish(ctx, out, sr, echo) {
    if (echo) { const d = Math.floor(sr * 0.075); for (let i = out.length - 1; i >= d; i--) out[i] += out[i - d] * echo; }
    let pk = 0; for (let i = 0; i < out.length; i++) pk = Math.max(pk, Math.abs(out[i]));
    const g = 0.95 / (pk || 1);
    const b = ctx.createBuffer(1, out.length, sr), d = b.getChannelData(0);
    for (let i = 0; i < out.length; i++) d[i] = Math.tanh(out[i] * g * 1.2) / Math.tanh(1.2);
    return b;
  }
  function _mkCrash(ctx, seed) {
    const sr = ctx.sampleRate, N = Math.ceil(sr * 2.4), R = _woodRand(seed);
    const exc = new Float32Array(N), dry = new Float32Array(N), low = new Float32Array(N), leaf = new Float32Array(N);
    const imp = (t, amp, len) => {
      const i0 = Math.floor(t * sr), n = Math.max(2, Math.floor(len * sr));
      for (let k = 0; k < n && i0 + k < N; k++) { const v = (R() * 2 - 1) * amp * Math.exp(-6 * k / n); exc[i0 + k] += v; dry[i0 + k] += v; }
    };
    const thump = (t, amp, f) => {
      const i0 = Math.floor(t * sr);
      for (let k = 0; k < sr * 0.4 && i0 + k < N; k++) { const tt = k / sr; low[i0 + k] += Math.sin(2 * Math.PI * f * tt * (1 - tt * 0.9)) * amp * Math.exp(-tt * 12) * Math.min(1, tt * 500); }
    };
    // 1. the fibres going: a crackle that quickens toward the break
    const tB = 0.3 + R() * 0.1;
    for (let t = 0.02; t < tB;) { const p = t / tB; t += (0.035 - 0.031 * p) * (0.4 + R() * 1.2); imp(t, Math.pow(R(), 2.2) * (0.12 + 0.55 * p * p), 0.0006 + R() * 0.0018); }
    // 2. the break: a big split and a few after-snaps, the trunk's thump
    imp(tB, 1.0, 0.005); imp(tB + 0.007, 0.75, 0.007); imp(tB + 0.022 + R() * 0.015, 0.55, 0.004);
    for (let k = 0; k < 30; k++) imp(tB + R() * 0.15, Math.pow(R(), 1.6) * 0.55, 0.0005 + R() * 0.002);
    thump(tB + 0.004, 1.0, 52 + R() * 14);
    // 3. pieces coming down: branches and twigs clattering, thinning out;
    //    logs and big limbs land with heavier thumps
    for (let t = tB + 0.1; t < 1.9;) { const p = (t - tB) / (1.9 - tB); t += 0.005 + R() * (0.008 + p * 0.07); imp(t, Math.pow(R(), 3) * 0.45 * (1 - p * 0.85), 0.0005 + R() * 0.003); }
    thump(tB + 0.32 + R() * 0.12, 0.55, 68 + R() * 20);
    thump(tB + 0.55 + R() * 0.2, 0.4, 80 + R() * 25);
    thump(tB + 0.8 + R() * 0.3, 0.25, 95 + R() * 25);
    // 4. the crown: leaves and twigs brushing, in sparse grains (mostly
    //    silence between) and mid-band, not a steady hiss: a steady high
    //    hiss is what made the first version sound like a bus door
    let grain = 0, gT = 0, lp = 0, lp2 = 0;
    for (let i = Math.floor(tB * sr); i < N; i++) {
      const t = i / sr - tB;
      if (--gT <= 0) { gT = Math.floor(sr * (0.006 + R() * 0.02)); grain = R() < 0.3 ? Math.pow(R(), 2) : 0; }
      const env = Math.min(1, t / 0.12) * Math.exp(-Math.max(0, t - 0.12) * 4);
      const n = R() * 2 - 1; lp += (n - lp) * 0.3; lp2 += (lp - lp2) * 0.05;   // band ~ 400 Hz .. 2.5 kHz
      leaf[i] = (lp - lp2) * env * grain;
    }
    // the wood's modes: what makes a crack sound like a trunk breaking
    const out = new Float32Array(N), sc = 0.85 + R() * 0.3;
    for (const [f, q, g] of [[290, 9, 0.8], [540, 11, 0.9], [910, 13, 1.0], [1380, 14, 1.0], [2150, 16, 0.85], [3300, 18, 0.6], [4700, 20, 0.35]]) _ring(out, exc, f * sc, f * sc / q, g * 9, sr);
    // the raw tearing heard directly, softened (a one-pole low-pass ~4 kHz)
    let s1 = 0; for (let i = 0; i < N; i++) { s1 += (dry[i] - s1) * 0.42; out[i] += s1 * 0.5 + low[i] * 0.4 + leaf[i] * 0.12; }
    return _woodFinish(ctx, out, sr, 0.16);
  }
  function _mkKnock(ctx, seed) {
    const sr = ctx.sampleRate, N = Math.ceil(sr * 0.4), R = _woodRand(seed + 40);
    const exc = new Float32Array(N), out = new Float32Array(N);
    for (let k = 0; k < sr * 0.004; k++) exc[k] = (R() * 2 - 1) * Math.exp(-k / (sr * 0.001));
    for (let k = 0; k < 6; k++) { const i0 = Math.floor(sr * (0.004 + R() * 0.04)); for (let j = 0; j < sr * 0.001 && i0 + j < N; j++) exc[i0 + j] += (R() * 2 - 1) * 0.25; }
    const sc = 0.8 + R() * 0.4;
    for (const [f, q, g] of [[150, 6, 1.0], [340, 8, 0.8], [640, 9, 0.55], [1100, 10, 0.35], [1800, 12, 0.2]]) _ring(out, exc, f * sc, f * sc / q, g * 6, sr);
    for (let k = 0; k < N; k++) { const t = k / sr; out[k] += Math.sin(2 * Math.PI * 75 * t * (1 - t)) * Math.exp(-t * 18) * Math.min(1, t * 600) * 0.8 + exc[k] * 0.15; }
    return _woodFinish(ctx, out, sr, 0.1);
  }
  function _sfx(kind, e) {
    if (typeof SFX === 'undefined' || !SFX.context) return;
    // Trees and bushes going down carry 40% less far than the machine, and
    // not at all from off screen (Pierce, 2026-12-13: "it shouldn't be
    // audible if its happening off screen").
    const veg = kind === 'crash' || kind === 'bushcut' || kind === 'knock' || kind === 'crack' || kind === 'mulch';
    const reach = veg ? 16 : 26;
    const h = _hear(e, reach); if (h.d > reach || h.vol <= 0.001 || (veg && !h.onScreen)) return;
    const ctx = SFX.context(); if (!ctx) return;
    const now = ctx.currentTime, dest = SFX.bedsBus();
    const g = ctx.createGain(); g.connect(dest);
    let pn = null; if (ctx.createStereoPanner) { pn = ctx.createStereoPanner(); pn.pan.value = h.panX; g.disconnect(); g.connect(pn); pn.connect(dest); }
    const noise = (dur, type, f, q) => {
      const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const s = ctx.createBufferSource(); s.buffer = b;
      const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q || 0.7;
      s.connect(fl); fl.connect(g); s.start(now); return s;
    };
    const v = Math.min(1, h.vol * 4);
    if (kind === 'crack') {          // the stem letting go: a sharp split, then creaking
      g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(0.9 * v, now + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
      noise(0.5, 'bandpass', 1800, 1.2);
      const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(140, now + 0.1); o.frequency.exponentialRampToValueAtTime(60, now + 0.9);
      og.gain.setValueAtTime(0.0001, now + 0.1); og.gain.exponentialRampToValueAtTime(0.25 * v, now + 0.25); og.gain.exponentialRampToValueAtTime(0.0001, now + 1.0);
      const of = ctx.createBiquadFilter(); of.type = 'lowpass'; of.frequency.value = 500;
      o.connect(of); of.connect(og); og.connect(pn || dest); o.start(now + 0.1); o.stop(now + 1.05);
    } else if (kind === 'thud') {    // the trunk hitting the ground
      g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(1.2 * v, now + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
      noise(0.7, 'lowpass', 220, 0.8);
      noise(0.35, 'bandpass', 900, 0.6);
    } else if (kind === 'clamp') {   // the head's arms closing on the stem
      g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(0.35 * v, now + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      noise(0.2, 'bandpass', 2600, 3);
    } else if (kind === 'knock' || kind === 'crash') {
      g.gain.value = v;
      // A burst of filtered noise with its own envelope, at time `at`.
      const burst = (at, dur, type, f0, q, peak, f1) => {
        const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate), d = b.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        const s = ctx.createBufferSource(); s.buffer = b;
        const fl = ctx.createBiquadFilter(); fl.type = type; fl.Q.value = q;
        fl.frequency.setValueAtTime(f0, now + at); if (f1) fl.frequency.exponentialRampToValueAtTime(f1, now + at + dur);
        const eg = ctx.createGain();
        eg.gain.setValueAtTime(0.0001, now + at); eg.gain.exponentialRampToValueAtTime(peak, now + at + Math.min(0.01, dur * 0.2));
        eg.gain.exponentialRampToValueAtTime(0.0001, now + at + dur);
        s.connect(fl); fl.connect(eg); eg.connect(g); s.start(now + at);
      };
      const snaps = (n, from, span, peak) => { for (let k = 0; k < n; k++) burst(from + Math.random() * span, 0.03 + Math.random() * 0.05, 'bandpass', 1400 + Math.random() * 2800, 2.5, peak * (0.5 + Math.random() * 0.5)); };
      if (kind === 'knock' || kind === 'crash') {
        const src = ctx.createBufferSource(); src.buffer = _woodSound(ctx, kind);
        src.playbackRate.value = 0.9 + Math.random() * 0.2;
        // crash halved (2026-12-12, Pierce: "make it half volume"), then
        // softer while many come down in a row (2026-12-23, SFX.repeatFade)
        const fade = SFX.repeatFade ? SFX.repeatFade('woodcrash') : 1;
        g.gain.value = v * (kind === 'crash' ? 0.45 : 0.7) * fade;
        src.connect(g); src.start(now);
      } else if (kind === 'knock') {
        // A log landing: a hollow wooden knock.
        const o = ctx.createOscillator(); o.type = 'triangle';
        o.frequency.setValueAtTime(190 + Math.random() * 80, now); o.frequency.exponentialRampToValueAtTime(90, now + 0.12);
        const og = ctx.createGain(); og.gain.setValueAtTime(0.0001, now); og.gain.exponentialRampToValueAtTime(0.5, now + 0.004); og.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
        o.connect(og); og.connect(g); o.start(now); o.stop(now + 0.18);
        burst(0, 0.08, 'bandpass', 700, 1.5, 0.5);
      } else {
        // The tree going: a deep thump, the wood splintering apart, then
        // leaves and twigs settling.
        const o = ctx.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(70, now); o.frequency.exponentialRampToValueAtTime(30, now + 0.5);
        const og = ctx.createGain(); og.gain.setValueAtTime(0.0001, now); og.gain.exponentialRampToValueAtTime(1.0, now + 0.01); og.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
        o.connect(og); og.connect(g); o.start(now); o.stop(now + 0.65);
        burst(0, 0.5, 'lowpass', 260, 0.7, 1.0);
        burst(0, 0.25, 'bandpass', 900, 0.6, 0.6);
        snaps(12, 0.0, 0.45, 0.7);
        burst(0.05, 1.4, 'highpass', 3000, 0.5, 0.22);  // leaves
        burst(0.25, 0.4, 'lowpass', 180, 0.7, 0.45);    // the little second bounce
      }
    } else if (kind === 'mulch' || kind === 'bushcut') {
      g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(0.5 * v, now + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
      noise(0.35, 'bandpass', 1200, 0.8);
      if (typeof SFX.bush === 'function' && kind === 'bushcut') SFX.bush();
    }
  }

  // ── Per-frame tick ──
  function frameTick(dt) {
    const ts = DevMode.timeScale != null ? DevMode.timeScale : 1;
    const sdt = Math.min(0.1, Math.max(0, dt * ts));
    if (_driven && (!all().has(_driven) || (typeof TruckSystem !== 'undefined' && TruckSystem.getDriven()))) { _driven = null; _fol.on = false; }
    if (sdt > 0) for (const e of all()) {
      init(e);
      const steps = Math.ceil(sdt / 0.033);
      for (let i = 0; i < steps; i++) {
        if (e === _driven) _tickDriven(e, sdt / steps);
        else _tickAuto(e, sdt / steps);
      }
    }
    if (_driven) _follow(_driven, dt);
    // Felled trees: topple, land, settle, turn to logs, fade.
    const fdt = Math.min(0.05, Math.max(0, dt * ts));
    for (let i = _fx.length - 1; i >= 0; i--) if (_tickFall(_fx[i], fdt)) _fx.splice(i, 1);
  }

  // ── Drawing ─────────────────────────────────────────────────────────
  const _sil = {};
  // soft: the same silhouette blurred (once, cached), for the contact shadow
  // and the far edge of the cast one.
  function _silhouette(k, soft = false) {
    const id = soft ? k + '~' : k;
    if (_sil[id]) return _sil[id];
    const im = IndArt.get('ind_' + k); if (!im) return null;
    const c = document.createElement('canvas'); c.width = Math.max(1, im.width >> 1); c.height = Math.max(1, im.height >> 1);
    const g = c.getContext('2d');
    if (soft) { const s = _silhouette(k); if (!s) return null; g.filter = 'blur(3px)'; g.drawImage(s, 0, 0); return (_sil[id] = c); }
    g.drawImage(im, 0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
    return (_sil[id] = c);
  }
  // A part in its own frame: origin at its hinge/pivot, +y forward, scaled
  // along y by sy (a raised boom section is shorter seen from above).
  // Lit renders (2026-12-13, Pierce: "still looks a little flat"): each
  // frame, boom and head is also rendered under a lower sun from LIT_N
  // bearings round it (ind_<k>_l<i>.png, render_bio_harvester.py; bearing
  // i * 360 / LIT_N in the part's frame, 0 = from its right, counter-
  // clockwise). The game's light comes from the top left of the screen, so
  // as a part turns, the two renders either side of the light's bearing on it
  // are drawn, the second blended over the first: the sunny side and the
  // shade inside the model stay toward the sun. Until they load, the plain
  // overhead sprite and the gradient (_shade) stand in.
  const LIT_N = 8;
  // The two lit renders of k either side of the light's bearing on a part
  // turned by a, and how far toward the second; null until both are in.
  function _litPair(k, a) {
    const ca = Math.cos(a), sa = Math.sin(a);
    const lx = -0.6 * ca - 0.8 * sa, ly = 0.6 * sa - 0.8 * ca;      // toward the light, in the part's screen frame
    let f = Math.atan2(-ly, lx) / (Math.PI * 2) * LIT_N;            // bearing in the part's own (y-up) frame, in steps
    f = ((f % LIT_N) + LIT_N) % LIT_N;
    const i0 = Math.floor(f) % LIT_N, i1 = (i0 + 1) % LIT_N;
    const A = IndArt.get(`ind_${k}_l${i0}`), B = IndArt.get(`ind_${k}_l${i1}`);
    return A && B ? [A, B, f - Math.floor(f)] : null;
  }
  function _litPart(ctx, k, a, sy = 1) {
    const P = _litPair(k, a);
    if (!P) { _part(ctx, k, sy); _shade(ctx, a, k, sy); return; }
    const [A, B, w] = P;
    const [x0, x1, y0, y1] = BIOHARV_ART[k].rect;
    const X = x0 * M, Y = -y1 * M * sy, W = (x1 - x0) * M, H = (y1 - y0) * M * sy;
    const a0 = ctx.globalAlpha;
    ctx.drawImage(A, X, Y, W, H);
    if (w > 0.01) { ctx.globalAlpha = a0 * w; ctx.drawImage(B, X, Y, W, H); ctx.globalAlpha = a0; }
  }
  function _part(ctx, k, sy = 1) {
    const im = IndArt.get('ind_' + k); if (!im) return false;
    const [x0, x1, y0, y1] = BIOHARV_ART[k].rect;
    ctx.drawImage(im, x0 * M, -y1 * M * sy, (x1 - x0) * M, (y1 - y0) * M * sy);
    return true;
  }
  // grow: drawn that much larger round its centre (a contact shadow spreads).
  function _partShadow(ctx, k, len, lx, ly, a, sy = 1, soft = false, grow = 1) {
    const sil = _silhouette(k, soft); if (!sil) return;
    const [x0, x1, y0, y1] = BIOHARV_ART[k].rect;
    const w = (x1 - x0) * M, h = (y1 - y0) * M * sy, gx = w * (grow - 1) / 2, gy = h * (grow - 1) / 2;
    ctx.globalAlpha = a;
    ctx.drawImage(sil, x0 * M - lx * len - gx, -y1 * M * sy - ly * len - gy, w + 2 * gx, h + 2 * gy);
    ctx.globalAlpha = 1;
  }
  const artReady = () => typeof IndArt !== 'undefined' && !(typeof _imageFillsOff !== 'undefined' && _imageFillsOff)
    && ['hv_rear', 'hv_front', 'hv_boom1', 'hv_boom2', 'hv_head', 'hv_wheel_0'].every(k => IndArt.get('ind_' + k));
  // The eight tyres (2026-12-13, Pierce: "the tire things should be moving
  // as it moves"): drawn apart from the frames, each frame's four at its
  // bogies (metres in the frame, as render_bio_harvester.py places them),
  // stepping through WHEEL_PHASES renders of the tread, each a sixth of a
  // lug on, by the distance driven. One lug is 2 pi r / 14 = 0.28 m, under
  // half of which passes in a frame even at full speed, so the tread never
  // seems to run backwards.
  const WHEEL_PHASES = 6, LUG_PX = 2 * Math.PI * 0.62 / 14 * 20;
  const WHEELS = {
    hv_rear:  [[-1, -1.58], [-1, -0.22], [-1, -3.13], [-1, -1.77], [1, -1.58], [1, -0.22], [1, -3.13], [1, -1.77]],
    hv_front: [[-1, 0.27], [-1, 1.63], [-1, 1.67], [-1, 3.03], [1, 0.27], [1, 1.63], [1, 1.67], [1, 3.03]],
  };
  // The tread seen from above is a cylinder rolling away fore and aft, but
  // even lit low it read flat (Pierce, 2026-12-13: "the wheels still look
  // flat"). Each tyre image gets a curve shading baked over it once (cached):
  // dark where the tread turns away at the front and back, a soft sheen
  // across the crown. The tyre fills 14.5-85.5% of the image's height.
  const _round = new WeakMap();
  function _rounded(im) {
    let c = _round.get(im); if (c) return c;
    c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
    const g = c.getContext('2d'); g.drawImage(im, 0, 0);
    const t0 = 0.145, t1 = 0.855, at = (u) => t0 + (t1 - t0) * u;
    const gr = g.createLinearGradient(0, 0, 0, c.height);
    gr.addColorStop(0, 'rgba(0,0,0,0.7)'); gr.addColorStop(at(0), 'rgba(0,0,0,0.7)');
    gr.addColorStop(at(0.12), 'rgba(0,0,0,0.38)'); gr.addColorStop(at(0.3), 'rgba(0,0,0,0.08)');
    gr.addColorStop(at(0.44), 'rgba(255,255,255,0.1)'); gr.addColorStop(at(0.56), 'rgba(255,255,255,0.1)');
    gr.addColorStop(at(0.7), 'rgba(0,0,0,0.08)'); gr.addColorStop(at(0.88), 'rgba(0,0,0,0.38)');
    gr.addColorStop(at(1), 'rgba(0,0,0,0.7)'); gr.addColorStop(1, 'rgba(0,0,0,0.7)');
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
    _round.set(im, c); return c;
  }
  // a: the frame's turn, for the tyres' lit renders (as _litPart).
  function _wheels(ctx, e, k, a = 0) {
    const f = (((e._odoS || 0) / LUG_PX) % 1 + 1) % 1;
    const key = 'hv_wheel_' + (Math.floor(f * WHEEL_PHASES) % WHEEL_PHASES);
    const P = _litPair(key, a);
    const im0 = P ? P[0] : IndArt.get('ind_' + key) || IndArt.get('ind_hv_wheel_0'); if (!im0) return;
    const im = _rounded(im0), im1 = P ? _rounded(P[1]) : null;
    const [x0, x1, y0, y1] = BIOHARV_ART[key].rect;
    const a0 = ctx.globalAlpha;
    for (const [x, y] of WHEELS[k]) {
      const X = (x + x0) * M, Y = (-y - y1) * M, W = (x1 - x0) * M, H = (y1 - y0) * M;
      ctx.drawImage(im, X, Y, W, H);
      if (P && P[2] > 0.01) { ctx.globalAlpha = a0 * P[2]; ctx.drawImage(im1, X, Y, W, H); ctx.globalAlpha = a0; }
    }
  }

  // Boom pieces' plan lengths for a reach: the main boom takes the first
  // share, the stick the rest (both sections lie on one azimuth from above).
  function _split(reach) {
    const b1 = Math.max(1.4, Math.min(BOOM1_L * 0.98, reach * 0.55));
    return [b1, Math.max(0.6, Math.min(BOOM2_L, reach - b1))];
  }

  function render(ctx, e, t) {
    init(e);
    const [cx, cy] = centre(e);
    const dark = typeof DayNight !== 'undefined' ? DayNight.darkness() : 0;
    const driven = _driven === e;
    const art = artReady();
    const ra = rearAng(e), fa = frontAng(e);
    if (!art) { _renderPainted(ctx, e, t, cx, cy); return; }
    // Darker than it was, and grounded with a soft contact shadow under each
    // frame (2026-12-13, Pierce: "give it a shadow for contrast to the
    // ground"): the yellow machine had floated over the grass.
    const shA = 0.62 * (1 - Math.min(1, dark * 1.2));
    // Shadows first, each frame turned under the light from the top left.
    const shadowFor = (a) => { const ca = Math.cos(a), sa = Math.sin(a); return [-0.6 * ca - 0.8 * sa, 0.6 * sa - 0.8 * ca]; };
    const [b1, b2] = _split(e._reach);
    const az = fa + e._slew;
    const [px, py] = pivot(e);
    const kx = px + Math.sin(az) * b1 * M, ky = py - Math.cos(az) * b1 * M;
    const hx = px + Math.sin(az) * (b1 + b2) * M, hy = py - Math.cos(az) * (b1 + b2) * M;
    if (shA > 0.01) {
      ctx.save();
      for (const [k, a, ox, oy, len, sy] of [['hv_rear', ra, cx, cy, 26, 1], ['hv_front', fa, cx, cy, 26, 1], ['hv_boom1', az, px, py, 55, b1 / BOOM1_L], ['hv_boom2', az, kx, ky, 50, b2 / BOOM2_L], ['hv_head', az + e._headRot, hx, hy, 36, 1]]) {
        const [lx, ly] = shadowFor(a);
        ctx.save(); ctx.translate(ox, oy); ctx.rotate(a);
        _partShadow(ctx, k, len * 1.15, lx, ly, shA * 0.45, sy, true);     // soft far edge
        _partShadow(ctx, k, len, lx, ly, shA * 0.55, sy);
        _partShadow(ctx, k, len * 0.6, lx, ly, shA * 0.5, sy);
        if (WHEELS[k]) {
          _partShadow(ctx, k, 4, lx, ly, shA * 0.9, sy, true, 1.06);      // contact shadow under the frame
          for (const [wx, wy] of WHEELS[k]) {                              // the tyres' own shadows
            ctx.save(); ctx.translate(wx * M, -wy * M);
            _partShadow(ctx, 'hv_wheel_0', 9, lx, ly, shA * 0.6);
            _partShadow(ctx, 'hv_wheel_0', 2, lx, ly, shA * 0.8, 1, true, 1.12);
            ctx.restore();
          }
        }
        ctx.restore();
      }
      ctx.restore();
    }
    // Frames.
    for (const [k, a] of [['hv_rear', ra], ['hv_front', fa]]) {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(a); _wheels(ctx, e, k, a); _litPart(ctx, k, a);
      ctx.restore();
    }
    // Lamps: headlights and roof light bar after dark or while driven, red tail lamps, brake lamps.
    _lamps(ctx, e, t, cx, cy, ra, fa, dark, driven);
    // Exhaust off the stack (rear frame), heavier while it pulls or saws.
    _exhaust(ctx, e, t, ra);
    // Boom: main boom, stick, head (saw head turns to face the stem).
    ctx.save(); ctx.translate(px, py); ctx.rotate(az); _litPart(ctx, 'hv_boom1', az, b1 / BOOM1_L); ctx.restore();
    ctx.save(); ctx.translate(kx, ky); ctx.rotate(az); _litPart(ctx, 'hv_boom2', az, b2 / BOOM2_L); ctx.restore();
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(az + e._headRot);
    _litPart(ctx, 'hv_head', az + e._headRot);
    _saw(ctx, e, t);
    ctx.restore();
    _treesOverArm(ctx, e, t, az, px, py, kx, ky, hx, hy, b1, b2);
    // Beacon on the cab roof: turns while it works or drives.
    const [bx, by] = toWorld(e, fa, -0.55, 1.3 - 0.55);
    const busy = e._hvState === 'fell' || e._hvState === 'drive' || driven;
    const pulse = busy ? 0.5 + 0.5 * Math.sin(t * 8) : 0.15;
    ctx.fillStyle = `rgba(255,150,20,${0.55 + 0.45 * pulse})`;
    ctx.beginPath(); ctx.arc(bx, by, 2.2, 0, Math.PI * 2); ctx.fill();
    if (busy && Camera.zoom > 0.6) {
      ctx.globalAlpha = 0.25 * pulse; ctx.beginPath(); ctx.arc(bx, by, 8, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    }
  }
  // The arm goes in under the trees, not over them (2026-12-13, Pierce:
  // "have the arm appear as going under the tree not over it"). The machine
  // is drawn with the row its rear reaches, so the crowns of trees further
  // north were already down and the arm lay over them. After it, those
  // trees are drawn again, clipped to the arm's outline (boom, stick,
  // head), so their crowns cover the arm and nothing else. The tree it is
  // cutting covers the boom and stick but not the head, which is seen
  // gripping its trunk.
  function _treesOverArm(ctx, e, t, az, px, py, kx, ky, hx, hy, b1, b2) {
    if (typeof renderTree !== 'function') return;
    const sr = sortRow(e), job = e._job && e._job.tree;
    const R = (b1 + b2 + 2.5) * M;
    const c0 = Math.floor((px - R) / TILE), c1 = Math.floor((px + R) / TILE);
    const r0 = Math.floor((py - R) / TILE), r1 = Math.min(sr, Math.floor((py + R + 3.5 * M) / TILE));
    const list = [];
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      if (!GridManager.inBounds(c, r)) continue;
      const v = GridManager.getEntity(c, r);
      if (!isVeg(v) || v.col !== c || v.row !== r) continue;
      list.push(v);
    }
    if (!list.length) return;
    const parts = [['hv_boom1', px, py, az, b1 / BOOM1_L], ['hv_boom2', kx, ky, az, b2 / BOOM2_L], ['hv_head', hx, hy, az + e._headRot, 1]];
    const draw = (vs, ps) => {
      if (!vs.length) return;
      ctx.save();
      ctx.beginPath();
      for (const [k, ox, oy, a, sy] of ps) {
        const [x0, x1, y0, y1] = BIOHARV_ART[k].rect;
        ctx.save(); ctx.translate(ox, oy); ctx.rotate(a);
        ctx.rect(x0 * M * 0.8, -y1 * M * sy, (x1 - x0) * M * 0.8, (y1 - y0) * M * sy);
        ctx.restore();
      }
      ctx.clip();
      for (const v of vs) {
        try { if (v.type === T.BUSH) { if (typeof renderBush === 'function') renderBush(v, v.col * TILE, v.row * TILE, t); } else renderTree(v, v.col * TILE, v.row * TILE, t); } catch (_e) {}
      }
      ctx.restore();
    };
    draw(list.filter(v => v !== job), parts);
    draw(list.filter(v => v === job), parts.slice(0, 2));
  }
  // The game's turning light over a part: bright toward the top-left of the
  // screen, dark away from it, whichever way the part faces.
  function _shade(ctx, a, k, sy = 1) {
    const [x0, x1, y0, y1] = BIOHARV_ART[k].rect;
    const ca = Math.cos(a), sa = Math.sin(a), lx = -0.6 * ca - 0.8 * sa, ly = 0.6 * sa - 0.8 * ca;
    const w = (x1 - x0) * M, h = (y1 - y0) * M * sy, ox = x0 * M, oy = -y1 * M * sy;
    const cxp = ox + w / 2, cyp = oy + h / 2;
    const g = ctx.createLinearGradient(cxp + lx * w / 2, cyp + ly * h / 2, cxp - lx * w / 2, cyp - ly * h / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.14)'); g.addColorStop(0.45, 'rgba(255,255,255,0)');
    g.addColorStop(0.55, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.22)');
    // Soft-light over the middle of the part's box (not the margins, so the
    // ground round it is barely touched), kept faint.
    ctx.fillStyle = g; ctx.globalAlpha = 0.6;
    ctx.save(); ctx.beginPath(); ctx.rect(ox + w * 0.12, oy + h * 0.08, w * 0.76, h * 0.84); ctx.clip();
    ctx.globalCompositeOperation = 'soft-light'; ctx.fillRect(ox, oy, w, h);
    ctx.restore(); ctx.globalAlpha = 1;
  }
  function _lamps(ctx, e, t, cx, cy, ra, fa, dark, driven) {
    const on = dark > 0.25 || driven;
    const lit = (a, lx, ly, r, col) => { const [x, y] = toWorld(e, a, lx, ly); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); return [x, y]; };
    if (on) {
      // Light pools ahead of the machine and round the head.
      const [hx0, hy0] = toWorld(e, fa, 0, 5.5);
      const g = ctx.createRadialGradient(hx0, hy0, 2, hx0, hy0, 70);
      g.addColorStop(0, `rgba(255,240,200,${0.18 * Math.max(dark, 0.4)})`); g.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(hx0, hy0, 70, 0, Math.PI * 2); ctx.fill();
      for (const sx of [-0.55, 0.55]) lit(fa, sx, 3.1, 1.6, 'rgba(255,248,220,0.95)');
      for (let k = 0; k < 4; k++) lit(fa, -0.5 + k * 0.33, 1.3 + 0.86, 1.1, 'rgba(255,250,230,0.9)');
    }
    const brake = e._braking;
    for (const sx of [-0.75, 0.75]) lit(ra, sx, -3.1, brake ? 1.8 : 1.2, brake ? 'rgba(255,40,30,0.95)' : on ? 'rgba(220,30,20,0.85)' : 'rgba(120,20,15,0.8)');
  }
  function _exhaust(ctx, e, t, ra) {
    if (e._hvState === 'off' || Camera.zoom < 0.4) return;
    const [sx, sy] = toWorld(e, ra, 0.62, -1.55);
    const load = Math.max(e._throttle || 0, e._sawing ? 0.8 : 0, (e._hyd || 0) * 0.6);
    for (let i = 0; i < 4; i++) {
      const age = (t * (0.8 + load) + i / 4) % 1;
      ctx.fillStyle = `rgba(${load > 0.6 ? '70,70,70' : '190,190,185'},${(0.12 + 0.3 * load) * (1 - age)})`;
      ctx.beginPath(); ctx.arc(sx + age * 10 + Math.sin(t * 3 + i) * 2, sy - age * 14, 2 + age * 6, 0, Math.PI * 2); ctx.fill();
    }
  }
  // The chain-saw bar: drawn live so it can swing out through the cut and
  // blur while it runs; chips spray off it.
  function _saw(ctx, e, t) {
    const j = e._job, cutting = e._sawing && j && j.phase === 'saw';
    const grip = e._grip || 0;
    // Grab arms closing on the stem.
    if (grip > 0) {
      ctx.strokeStyle = 'rgba(40,40,40,0.9)'; ctx.lineWidth = 2.2;
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(s * 0.4 * M, 0.4 * M);
        ctx.quadraticCurveTo(s * (0.7 - 0.35 * grip) * M, 0.9 * M, s * (0.45 - 0.35 * grip) * M, 1.2 * M);
        ctx.stroke();
      }
    }
    if (!cutting) return;
    const sw = Math.sin(Math.min(1, j.t / (j.tree.type === T.BUSH ? SAW_BUSH : SAW_TREE)) * Math.PI / 2) * 1.1;
    ctx.save(); ctx.translate(0, 0.15 * M); ctx.rotate(-sw);
    ctx.fillStyle = 'rgba(200,205,210,0.95)'; ctx.fillRect(-0.06 * M, 0, 0.12 * M, 1.0 * M);
    ctx.strokeStyle = `rgba(30,30,30,${0.6 + 0.4 * Math.sin(t * 60)})`; ctx.lineWidth = 1;
    ctx.setLineDash([2, 2]); ctx.lineDashOffset = -t * 80;
    ctx.strokeRect(-0.07 * M, 0, 0.14 * M, 1.0 * M); ctx.setLineDash([]);
    for (let i = 0; i < 6; i++) {
      const a = (t * 7 + i / 6) % 1;
      ctx.fillStyle = `rgba(232,200,140,${1 - a})`;
      ctx.fillRect(0.1 * M + a * 14, (0.3 + 0.6 * ((i * 37) % 10) / 10) * M + a * 6, 1.6, 1.2);
    }
    ctx.restore();
  }
  // A tree going over: drawn as the real tree, tipped about its foot and
  // squashed toward the ground, then fading as the head strips it.
  // ── Felled trees: the tree breaks into pieces ───────────────────────
  // (2026-12-12, Pierce: "like in factorio the tree falls into small pieces
  // when destroyed".) The cut tree shatters: its own picture is cut into a
  // jittered grid of jagged shards (trunk and canopy) which drop to the
  // ground from the height they were at, scattering a little and spinning,
  // land as debris and fade. Its ground shadow fades where it was. A puff of
  // dust and sawdust, leaves fluttering down, and a few logs and splinters
  // thrown out of the trunk, which lie by the stump a while longer.
  const GRAV = 1100, LOG_HOLD = 5, LOG_FADE = 1.5, SHARD_HOLD = 1.4, SHARD_FADE = 1.0;
  const SUN_SX = 0.75, SUN_SY = 0.75;          // shadow offset per px of height (as the tree ground sprites)
  const SH_COLS = 4, SH_ROWS = 5;
  function _hash(a, b) { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }
  const _rnd = (a, b) => a + Math.random() * (b - a);
  // The ground layer (cast shadow) a standing tree draws: same pick as
  // renderTree (species, variant, bare in winter).
  function _groundSprite(e) {
    if (typeof _treeGroundSprites === 'undefined' || typeof _floraDraw !== 'function' || typeof _treeKind !== 'function') return null;
    try {
      const kind = _treeKind(e), h3 = _vegHash(e.col + 41, e.row + 7);
      const vi = Math.floor(h3 * 4113) % (kind === 1 || kind === 2 ? 3 : 4);
      const pair = _treeGroundSprites[kind][vi];
      const bare = typeof _seasonState === 'function' && _seasonState(e.col, e.row, kind === 1).state === 2;
      const g = bare && pair[1] && pair[1].loaded ? pair[1] : pair[0];
      return g && g.loaded ? g : null;
    } catch (_e) { return null; }
  }
  function _newFall(t, vx, vy, by, quiet) {
    const vh = typeof _vegHash === 'function' ? _vegHash : _hash;
    // a bush stands off its tile's centre by its own hash (renderBush)
    const jx = t.type === T.BUSH ? (vh(t.col + 29, t.row + 11) - 0.5) * TILE * 0.4 : (vh(t.col + 17, t.row + 3) - 0.5) * TILE * 0.44;
    const jy = t.type === T.BUSH ? (vh(t.col + 7, t.row + 37) - 0.5) * TILE * 0.3 : (vh(t.col + 5, t.row + 19) - 0.5) * TILE * 0.28;
    const scale = 0.82 + vh(t.row, t.col + 91) * 0.4;
    const m = (typeof _FLORA_M !== 'undefined' ? _FLORA_M : 20) * (typeof _FLORA_TREE_K !== 'undefined' ? _FLORA_TREE_K : 0.75) * scale;
    const bush = t.type === T.BUSH;
    const conifer = !bush && typeof _treeKind === 'function' && _treeKind(t) === 1;
    const f = {
      col: t.col, row: t.row, type: t.type, ent: t, by, age: 0, m, bush, conifer,
      fx: t.col * TILE + TILE / 2 + jx, fy: t.row * TILE + TILE / 2 + jy,
      pieces: [], shards: [], leaves: [], seed: t.col * 7.31 + t.row * 3.17, knocks: 0,
      gnd: bush ? null : _groundSprite(t),
    };
    const al = Math.hypot(vx, vy) || 1, ax = vx / al, ay = vy / al;
    if (!bush) {
      // Shards: a grid over the sprite's box (x -1.6..1.7 m, up -0.1..3.2 m
      // from the foot), inner corners jittered so the pieces are jagged.
      const x0 = -1.6 * m, x1 = 1.7 * m, y0 = 0.1 * m, y1 = -3.2 * m;     // screen y: up is negative
      const P = [];
      for (let i = 0; i <= SH_COLS; i++) {
        P.push([]);
        for (let j = 0; j <= SH_ROWS; j++) {
          const inner = i > 0 && i < SH_COLS && j > 0 && j < SH_ROWS;
          const cw = (x1 - x0) / SH_COLS, chh = (y1 - y0) / SH_ROWS;
          P[i].push([x0 + i * cw + (inner ? _rnd(-0.32, 0.32) * cw : 0), y0 + j * chh + (inner ? _rnd(-0.32, 0.32) * chh : 0)]);
        }
      }
      for (let i = 0; i < SH_COLS; i++) for (let j = 0; j < SH_ROWS; j++) {
        // split each cell into two triangles half the time: smaller, sharper bits
        const q = [P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1]];
        const polys = Math.random() < 0.5 ? [q] : (Math.random() < 0.5 ? [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] : [[q[0], q[1], q[3]], [q[1], q[2], q[3]]]);
        for (const poly of polys) {
          const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
          const out = cx / (1.7 * m);                         // which side of the trunk
          f.shards.push({
            poly, cx, cy, z0: -cy, z: -cy, ox: 0, oy: 0,
            vx: out * _rnd(30, 80) + ax * _rnd(10, 40) + _rnd(-15, 15),
            vy: _rnd(-25, 25) + ay * _rnd(10, 40),
            vz: _rnd(0, 90) * (j < 2 ? 0.3 : 1), ang: 0, w: _rnd(-4, 4), rest: false, tRest: 0,
          });
        }
      }
      // Leaves and needles fluttering down out of the crown.
      for (let k = 0; k < 18; k++) f.leaves.push({
        x: f.fx + _rnd(-1.4, 1.5) * m, y: f.fy + _rnd(-0.3, 0.3) * m, z: _rnd(1.4, 3.0) * m,
        vx: _rnd(-40, 40), vy: _rnd(-15, 15), vz: _rnd(20, 90), ph: Math.random() * 6.3, spin: _rnd(-8, 8), a: Math.random() * 6.3,
        c: conifer ? (Math.random() < 0.5 ? '#2a4a1c' : '#3a5c26') : ['#4f8a2a', '#6a9a38', '#3e7222', '#8aa840'][k % 4], rest: false,
      });
    }
    // Logs (the trunk, bucked) and splinters.
    const H = 3 * m;
    const add = (log, k) => {
      const spread = _rnd(-1.2, 1.2), sp = log ? _rnd(30, 80) : _rnd(60, 160);
      const dx = ax * Math.cos(spread) - ay * Math.sin(spread), dy = ax * Math.sin(spread) + ay * Math.cos(spread);
      f.pieces.push({
        log, x: f.fx + _rnd(-0.2, 0.2) * m, y: f.fy + _rnd(-0.15, 0.15) * m,
        z: log ? H * (0.1 + k * 0.16) : H * _rnd(0.15, 0.6),
        vx: dx * sp, vy: dy * sp, vz: log ? _rnd(80, 180) : _rnd(140, 300),
        yaw: Math.random() * Math.PI * 2, pitch: Math.PI / 2 + _rnd(-0.2, 0.2),
        wy: _rnd(-3, 3), wp: (Math.random() < 0.5 ? -1 : 1) * _rnd(3, 7),
        v: log ? (conifer ? 'c' : k === 1 ? 'b' : 'a') : (k % 2 ? 'b' : 'a'),
        len: log ? m * LOG_DIMS[conifer ? 'c' : k === 1 ? 'b' : 'a'][0] : m * _rnd(0.25, 0.5),
        r: log ? m * LOG_DIMS[conifer ? 'c' : k === 1 ? 'b' : 'a'][1] : m * _rnd(0.05, 0.08),
        seed: Math.random() * 100, rest: false,
      });
    };
    if (bush) {
      // A bush has its own break-up (2026-12-13, Pierce: "make one for
      // bushes to"): its drawn clump (renderBush: a mass ~9 px x its scale
      // across, centred 7 px x scale above its foot) splits into a 3 x 3 of
      // jagged clumps that tumble out low and settle, a burst of leaves
      // (petals too, from a flowering one) and a few thin twigs.
      const sc = 0.85 + vh(t.row + 53, t.col) * 0.3, R = 9 * sc;
      const x0 = -1.45 * R, x1 = 1.45 * R, y0 = 0.35 * R, y1 = -2.1 * R, NC = 3, NR = 3;
      const P = [];
      for (let i = 0; i <= NC; i++) {
        P.push([]);
        for (let j = 0; j <= NR; j++) {
          const inner = i > 0 && i < NC && j > 0 && j < NR, cw = (x1 - x0) / NC, chh = (y1 - y0) / NR;
          P[i].push([x0 + i * cw + (inner ? _rnd(-0.3, 0.3) * cw : 0), y0 + j * chh + (inner ? _rnd(-0.3, 0.3) * chh : 0)]);
        }
      }
      for (let i = 0; i < NC; i++) for (let j = 0; j < NR; j++) {
        const q = [P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1]];
        const cx = q.reduce((a, p) => a + p[0], 0) / 4, cy = q.reduce((a, p) => a + p[1], 0) / 4;
        const out = cx / x1;
        f.shards.push({
          poly: q, cx, cy, z0: -cy, z: -cy, ox: 0, oy: 0,
          vx: out * _rnd(25, 60) + ax * _rnd(5, 25) + _rnd(-10, 10),
          vy: _rnd(-18, 18) + ay * _rnd(5, 25),
          vz: _rnd(15, 70), ang: 0, w: _rnd(-5, 5), rest: false, tRest: 0,
        });
      }
      const flowering = vh(t.col + 17, t.row) < 0.22;
      const greens = ['#2f6a18', '#3f7f22', '#5a9a30', '#245a11', '#4a8a26'];
      for (let k = 0; k < 26; k++) f.leaves.push({
        x: f.fx + _rnd(-1.3, 1.3) * R, y: f.fy + _rnd(-0.3, 0.3) * R, z: _rnd(0.4, 2.0) * R,
        vx: _rnd(-55, 55), vy: _rnd(-20, 20), vz: _rnd(30, 110), ph: Math.random() * 6.3, spin: _rnd(-10, 10), a: Math.random() * 6.3,
        c: flowering && k % 3 === 0 ? (k % 2 ? '#f4a6c4' : '#fff2f6') : greens[k % greens.length], rest: false, small: true,
      });
      for (let k = 0; k < 6; k++) {
        add(false, k);
        const p = f.pieces[f.pieces.length - 1];
        p.len = m * _rnd(0.14, 0.3); p.r = m * _rnd(0.025, 0.04); p.z = R * _rnd(0.5, 1.5);
        p.vz = _rnd(90, 200); p.twig = true;
      }
    } else { for (let k = 0; k < 3; k++) add(true, k); for (let k = 0; k < 7; k++) add(false, k); }
    if (!quiet) _sfx(bush ? 'bushcut' : 'crash', by);
    if (typeof Particles !== 'undefined') {
      if (bush) Particles.spawn(f.fx, f.fy - 0.4 * m, '#4f8a2a', 6);
      Particles.spawn(f.fx, f.fy - 0.3 * m, '#e8c890', bush ? 3 : 8);
    }
    return f;
  }
  // Advance one felled tree; true when it is gone.
  function _tickFall(f, dt) {
    f.age += dt;
    let moving = false;
    for (const s of f.shards) {
      if (s.rest) continue;
      moving = true;
      s.vz -= GRAV * dt; s.z += s.vz * dt; s.ox += s.vx * dt; s.oy += s.vy * dt; s.ang += s.w * dt;
      if (s.z <= 0) {
        s.z = 0;
        if (s.vz < -220) { s.vz = -s.vz * 0.18; s.vx *= 0.4; s.vy *= 0.4; s.w *= 0.4; }
        else { s.rest = true; s.tRest = f.age; }
      }
    }
    for (const l of f.leaves) {
      if (l.rest) continue;
      moving = true;
      l.vz = Math.max(-38, l.vz - 500 * dt);                 // light: falls at a drift
      l.vx *= Math.exp(-1.5 * dt);
      l.x += (l.vx + Math.sin(l.ph + f.age * 5) * 28) * dt; l.y += l.vy * dt; l.z += l.vz * dt; l.a += l.spin * dt;
      if (l.z <= 0) { l.z = 0; l.rest = true; }
    }
    for (const p of f.pieces) {
      if (p.rest) continue;
      moving = true;
      p.vz -= GRAV * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.yaw += p.wy * dt; p.pitch += p.wp * dt;
      if (p.z <= p.r * 0.5) {
        p.z = p.r * 0.5;
        if (p.vz < -90) {
          if (p.log && f.knocks < 5 && p.vz < -160) { f.knocks++; _sfx('knock', f.by); }
          p.vz = -p.vz * 0.28; p.vx *= 0.55; p.vy *= 0.55; p.wp *= 0.4; p.wy *= 0.5;
        } else {
          p.vz = 0; p.vx *= Math.exp(-8 * dt); p.vy *= Math.exp(-8 * dt); p.wy *= Math.exp(-6 * dt);
          const flat = Math.round(p.pitch / Math.PI) * Math.PI;
          p.pitch += (flat - p.pitch) * Math.min(1, dt * 10); p.wp = 0;
          if (Math.hypot(p.vx, p.vy) < 4 && Math.abs(flat - p.pitch) < 0.02) { p.rest = true; p.pitch = flat; }
        }
      }
    }
    if (moving) f.settle = f.age;
    const end = f.bush ? 1.5 : LOG_HOLD + LOG_FADE;
    return f.settle !== undefined ? f.age - f.settle > end : f.age > 8;
  }

  function _drawStump(ctx, f, a) {
    const m = f.m, x = f.fx, y = f.fy, rx = 0.3 * m, ry = 0.17 * m, h = 0.22 * m;
    ctx.globalAlpha = a * 0.35; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(x + 0.12 * m, y + 0.05 * m, rx * 1.3, ry * 1.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = a;
    const sg = ctx.createLinearGradient(x - rx, 0, x + rx, 0);
    sg.addColorStop(0, '#5a3c1e'); sg.addColorStop(0.5, '#3e2812'); sg.addColorStop(1, '#24160a');
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI); ctx.lineTo(x - rx, y - h); ctx.ellipse(x, y - h, rx, ry, 0, Math.PI, 0, true); ctx.closePath(); ctx.fill();
    _endGrain(ctx, x, y - h, rx * 0.92, ry * 0.9, 0, f.seed);
    ctx.fillStyle = 'rgba(232,206,150,0.7)';
    for (let k = 0; k < 8; k++) {
      const q = _hash(f.seed, k) * Math.PI * 2, d = rx * (1.1 + _hash(k, f.seed) * 0.8);
      ctx.beginPath(); ctx.arc(x + Math.cos(q) * d, y + Math.sin(q) * d * 0.6, 1.2 + _hash(k, 3) , 0, Math.PI * 2); ctx.fill();
    }
  }
  // A bush's twig: a thin bent stick with a side shoot and a leaf or two,
  // not a log (2026-12-13, Pierce: "bushes shouldnt have big logs doesnt
  // make sense bro").
  function _drawTwig(ctx, p, x0, y0, x1, y1, a) {
    const mx = (x0 + x1) / 2 + (_hash(p.seed, 1) - 0.5) * p.len * 0.25, my = (y0 + y1) / 2 + (_hash(p.seed, 2) - 0.5) * p.len * 0.25;
    ctx.globalAlpha = a; ctx.lineCap = 'round';
    ctx.strokeStyle = '#5a3a1c'; ctx.lineWidth = Math.max(0.8, p.r * 1.4);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke();
    const sx = x0 + (x1 - x0) * 0.55, sy = y0 + (y1 - y0) * 0.55, q = Math.atan2(y1 - y0, x1 - x0) + (_hash(p.seed, 3) < 0.5 ? 0.7 : -0.7);
    const ex = sx + Math.cos(q) * p.len * 0.35, ey = sy + Math.sin(q) * p.len * 0.35;
    ctx.lineWidth = Math.max(0.6, p.r); ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.fillStyle = _hash(p.seed, 4) < 0.5 ? '#3f7f22' : '#5a9a30';
    ctx.beginPath(); ctx.ellipse(ex, ey, 1.6, 0.9, q, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x1, y1, 1.4, 0.8, q - 0.7, 0, Math.PI * 2); ctx.fill();
    ctx.lineCap = 'butt';
  }
  // Cut wood: pale sapwood, a warmer heartwood, growth rings, a check crack.
  function _endGrain(ctx, x, y, rx, ry, ang, seed) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
    g.addColorStop(0, '#b8844a'); g.addColorStop(0.45, '#d4a868'); g.addColorStop(0.85, '#e6c48a'); g.addColorStop(1, '#a87a44');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, ang, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 1.1; ctx.stroke();
    ctx.strokeStyle = 'rgba(140,92,46,0.55)'; ctx.lineWidth = 0.6;
    for (const k of [0.72, 0.5, 0.28]) { ctx.beginPath(); ctx.ellipse(x, y, rx * k, ry * k, ang, 0, Math.PI * 2); ctx.stroke(); }
    if (rx > 3) {
      const q = _hash(seed, 2) * Math.PI * 2;
      ctx.strokeStyle = 'rgba(70,40,16,0.7)'; ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(q) * rx * 0.85 * Math.cos(ang) - Math.sin(q) * ry * 0.85 * Math.sin(ang), y + Math.cos(q) * rx * 0.85 * Math.sin(ang) + Math.sin(q) * ry * 0.85 * Math.cos(ang));
      ctx.stroke();
    }
  }
  // A log (cylinder) between two screen points, radius r: bark shaded across
  // with furrows and a lit edge, end grain at the cut ends. End-on (short) it
  // is mostly end grain.
  function _drawLog(ctx, X0, Y0, X1, Y1, r, a, splinter, seed) {
    const L = Math.hypot(X1 - X0, Y1 - Y0), ux = L ? (X1 - X0) / L : 1, uy = L ? (Y1 - Y0) / L : 0;
    let nx = -uy, ny = ux; if (ny > 0) { nx = -nx; ny = -ny; }
    ctx.globalAlpha = a;
    if (splinter) {
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#7a5530'; ctx.lineWidth = Math.max(1.4, r * 2.2);
      ctx.beginPath(); ctx.moveTo(X0, Y0); ctx.lineTo(X1, Y1); ctx.stroke();
      ctx.strokeStyle = '#e2c08a'; ctx.lineWidth = Math.max(0.8, r * 1.1);
      ctx.beginPath(); ctx.moveTo(X0 + nx * r * 0.4, Y0 + ny * r * 0.4); ctx.lineTo(X1 + nx * r * 0.4, Y1 + ny * r * 0.4); ctx.stroke();
      ctx.lineCap = 'butt';
      return;
    }
    const g = ctx.createLinearGradient(X0 + nx * r, Y0 + ny * r, X0 - nx * r, Y0 - ny * r);
    g.addColorStop(0, '#9a7248'); g.addColorStop(0.18, '#7c5632'); g.addColorStop(0.55, '#5a3a1e'); g.addColorStop(1, '#24160a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(X0 + nx * r, Y0 + ny * r); ctx.lineTo(X1 + nx * r, Y1 + ny * r);
    ctx.lineTo(X1 - nx * r, Y1 - ny * r); ctx.lineTo(X0 - nx * r, Y0 - ny * r); ctx.closePath(); ctx.fill();
    if (L > r * 1.5) {
      // bark: broken furrows along the log, a few knots
      ctx.strokeStyle = 'rgba(28,16,6,0.6)'; ctx.lineWidth = 0.8;
      for (let k = 0; k < 6; k++) {
        const off = (_hash(seed, k) * 1.6 - 0.8) * r, s0 = _hash(k, seed) * 0.6, s1 = s0 + 0.2 + _hash(seed + 1, k) * 0.35;
        ctx.beginPath();
        ctx.moveTo(X0 + ux * L * s0 + nx * off, Y0 + uy * L * s0 + ny * off);
        ctx.lineTo(X0 + ux * L * Math.min(1, s1) + nx * off, Y0 + uy * L * Math.min(1, s1) + ny * off);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(30,18,8,0.7)';
      const kn = 0.3 + _hash(seed, 9) * 0.4;
      ctx.beginPath(); ctx.ellipse(X0 + ux * L * kn - nx * r * 0.2, Y0 + uy * L * kn - ny * r * 0.2, r * 0.22, r * 0.14, Math.atan2(uy, ux), 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(200,170,120,0.35)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(X0 + nx * r * 0.8, Y0 + ny * r * 0.8); ctx.lineTo(X1 + nx * r * 0.8, Y1 + ny * r * 0.8); ctx.stroke();
    }
    const ang = Math.atan2(ny, nx), thin = Math.max(0.42, Math.min(1, 1 - L / (r * 6)));
    // only the end facing the camera (lower on screen) shows its grain fully
    const near = Y1 > Y0 ? [X1, Y1] : [X0, Y0], far = Y1 > Y0 ? [X0, Y0] : [X1, Y1];
    ctx.fillStyle = '#3a2410';
    ctx.beginPath(); ctx.ellipse(far[0], far[1], r, r * thin, ang, 0, Math.PI * 2); ctx.fill();
    _endGrain(ctx, near[0], near[1], r, r * thin, ang, seed);
  }
  // The modelled pieces (LOG_ART). False while a sprite is still loading,
  // so the painted stand-in draws instead.
  function _artSprite(k) { return typeof IndArt !== 'undefined' && LOG_ART[k] ? IndArt.get('ind_' + k) : null; }
  function _stumpSprite(ctx, f, a) {
    const k = 'stump_' + (f.conifer ? 'c' : 'a'), im = _artSprite(k); if (!im) return false;
    const [x0, x1, v0, v1] = LOG_ART[k].rect, m = f.m;
    ctx.globalAlpha = a;
    ctx.drawImage(im, f.fx + x0 * m, f.fy - v1 * m, (x1 - x0) * m, (v1 - v0) * m);
    return true;
  }
  function _logSprite(ctx, f, p, X, Y, a) {
    let k, ang;
    if (p.log) {
      // tip: how far the axis stands up (0 lying, 90 end-on), to the nearest
      // rendered 15 deg; the sprite's raised end (+x) turned to the end that
      // is up
      const sp = Math.sin(p.pitch), cp = Math.cos(p.pitch);
      const tip = Math.round(Math.asin(Math.min(1, Math.abs(sp))) * 180 / Math.PI / 15) * 15;
      k = `log_${p.v}_${tip}`; ang = p.yaw + (sp * cp < 0 ? Math.PI : 0);
    } else { k = 'splinter_' + p.v; ang = p.yaw; }
    const im = _artSprite(k); if (!im) return false;
    const [x0, x1, y0, y1] = LOG_ART[k].rect, m = f.m;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(X, Y); ctx.rotate(ang);
    ctx.drawImage(im, x0 * m, -y1 * m, (x1 - x0) * m, (y1 - y0) * m);
    ctx.restore();
    return true;
  }
  function renderFalling(ctx, t) { for (const f of _fx) renderFall(ctx, f, t); }
  // Where a burst goes in the row-major pass (2026-12-12, Pierce: "the
  // collapsed tree goes over the truck", "should be under it", "same any
  // vehicle"): the northmost row any of its pieces reaches on the ground,
  // less one for the logs' girth. The main loop draws it with that row,
  // before the row's vehicles, cars and people, so anything that drives
  // over it (its lowest corner is at least that far south) draws on top.
  function fallSortRow(f) {
    let y = f.fy;
    for (const p of f.pieces) if (p.y < y) y = p.y;
    for (const s of f.shards) if (f.fy + s.oy < y) y = f.fy + s.oy;
    for (const l of f.leaves) if (l.y < y) y = l.y;
    return Math.floor(y / TILE) - 1;
  }
  function renderFall(ctx, f, t) {
      ctx.save();
      const since = f.settle !== undefined ? f.age - f.settle : 0;
      const hold = f.bush ? 0.6 : LOG_HOLD, fade = f.bush ? 0.9 : LOG_FADE;
      const woodA = Math.max(0, Math.min(1, 1 - (since - hold) / fade));
      // its shadow on the ground, fading where the tree stood
      if (f.gnd && f.age < 0.5) {
        ctx.globalAlpha = 1 - f.age / 0.5;
        _floraDraw(f.gnd, f.fx, f.fy, f.m);
      }
      if (!f.bush && !_stumpSprite(ctx, f, woodA)) _drawStump(ctx, f, woodA);
      // dust and sawdust billowing out and thinning
      if (!f.bush && f.age < 1.2) {
        const u = f.age / 1.2;
        for (let k = 0; k < 5; k++) {
          const q = _hash(f.seed, k + 20) * Math.PI * 2, d = f.m * (0.4 + u * 1.6) * (0.6 + _hash(k, f.seed + 4) * 0.6);
          const x = f.fx + Math.cos(q) * d, y = f.fy - f.m * (0.4 + u * 0.6) + Math.sin(q) * d * 0.5, r = f.m * (0.5 + u * 1.3);
          const g = ctx.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, 'rgba(206,186,146,0.32)'); g.addColorStop(1, 'rgba(206,186,146,0)');
          ctx.globalAlpha = (1 - u) * (1 - u); ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        }
      }
      // shards: shadows on the ground, then the pieces, the ones nearer the
      // camera (lower landing spot) last
      if (f.shards.length) {
        const S = f.shards.slice().sort((a, b) => (a.oy + a.cy * 0.05) - (b.oy + b.cy * 0.05));
        for (const s of S) {
          const sa = s.rest ? Math.max(0, 1 - (f.age - s.tRest - (f.bush ? 0.5 : SHARD_HOLD)) / (f.bush ? 0.6 : SHARD_FADE)) : 1;
          if (sa <= 0) continue;
          const gx = f.fx + s.cx + s.ox + s.z * SUN_SX * 0.4, gy = f.fy + s.oy + s.z * SUN_SY * 0.4;
          ctx.globalAlpha = sa * 0.22 / (1 + s.z / (2 * f.m)); ctx.fillStyle = '#000';
          const shr = f.bush ? 0.45 : 1;
          ctx.beginPath(); ctx.ellipse(gx, gy, f.m * 0.35 * shr, f.m * 0.18 * shr, 0, 0, Math.PI * 2); ctx.fill();
        }
        f.ent._chopProgress = 0; f.ent._felling = true;
        for (const s of S) {
          const sa = s.rest ? Math.max(0, 1 - (f.age - s.tRest - (f.bush ? 0.5 : SHARD_HOLD)) / (f.bush ? 0.6 : SHARD_FADE)) : 1;
          if (sa <= 0) continue;
          const ccx = f.fx + s.cx, ccy = f.fy + s.cy;
          ctx.save();
          ctx.globalAlpha = sa;
          ctx.translate(ccx + s.ox, ccy + s.oy - s.z + s.z0); ctx.rotate(s.ang); ctx.translate(-ccx, -ccy);
          ctx.beginPath();
          s.poly.forEach(([px, py], i) => (i ? ctx.lineTo(f.fx + px, f.fy + py) : ctx.moveTo(f.fx + px, f.fy + py)));
          ctx.closePath(); ctx.clip();
          try {
            if (f.bush) { if (typeof renderBush === 'function') renderBush(f.ent, f.col * TILE, f.row * TILE, 0); }
            else if (typeof renderTree === 'function') renderTree(f.ent, f.col * TILE, f.row * TILE, 0);
          } catch (_e) {}
          ctx.restore();
        }
      }
      // logs and splinters: shadows, then the wood
      const P = f.pieces.slice().sort((p, q) => (p.y + p.z * 0.2) - (q.y + q.z * 0.2));
      for (const p of P) {
        const hx = Math.cos(p.yaw) * Math.cos(p.pitch) * p.len / 2, hy = Math.sin(p.yaw) * Math.cos(p.pitch) * p.len / 2;
        const sx = p.x + p.z * SUN_SX * 0.5, sy = p.y + p.z * SUN_SY * 0.5;
        ctx.globalAlpha = woodA * 0.32 / (1 + p.z / (2 * f.m)); ctx.strokeStyle = '#000'; ctx.lineCap = 'round';
        ctx.lineWidth = p.twig ? Math.max(0.8, p.r * 1.2) : Math.max(1.5, p.r * 2.2);
        ctx.beginPath(); ctx.moveTo(sx - hx, sy - hy); ctx.lineTo(sx + hx + 0.01, sy + hy); ctx.stroke();
        ctx.lineCap = 'butt';
      }
      for (const p of P) {
        const c = Math.cos(p.pitch), s = Math.sin(p.pitch);
        const hx = Math.cos(p.yaw) * c * p.len / 2, hy = Math.sin(p.yaw) * c * p.len / 2, hz = s * p.len / 2;
        const X = p.x, Y = p.y - p.z - p.r * 0.5;
        if (p.twig) { _drawTwig(ctx, p, X - hx, Y - hy + hz, X + hx, Y + hy - hz, woodA); continue; }
        if (!_logSprite(ctx, f, p, X, Y, woodA)) _drawLog(ctx, X - hx, Y - hy + hz, X + hx, Y + hy - hz, p.r, woodA, !p.log, p.seed);
      }
      // leaves drifting down, fluttering (their width flips as they turn)
      for (const l of f.leaves) {
        const la = l.rest ? Math.max(0, woodA * Math.min(1, 1 - (since - 1.5) / 1)) : 1;
        if (la <= 0) continue;
        ctx.globalAlpha = la;
        ctx.fillStyle = l.c;
        const lw = l.small ? 0.75 : 1;
        ctx.beginPath(); ctx.ellipse(l.x, l.y - l.z, 2.2 * lw, (1.1 + Math.abs(Math.sin(l.a * 2)) * 0.9) * lw, l.a, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
  }
  // Fallback while the sprites load: a plain painted machine.
  function _renderPainted(ctx, e, t, cx, cy) {
    for (const [a, y0, y1, col] of [[rearAng(e), -3.2, 0.2, '#d8a020'], [frontAng(e), -0.2, 3.2, '#e8b030']]) {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
      ctx.fillStyle = '#1a1a1a'; ctx.fillRect(-1.3 * M, -y1 * M, 2.6 * M, (y1 - y0) * M);
      ctx.fillStyle = col; ctx.fillRect(-0.8 * M, -y1 * M + 4, 1.6 * M, (y1 - y0) * M - 8);
      ctx.restore();
    }
    const [px, py] = pivot(e), az = frontAng(e) + e._slew;
    ctx.strokeStyle = '#a02010'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.sin(az) * e._reach * M, py - Math.cos(az) * e._reach * M); ctx.stroke(); ctx.lineCap = 'butt';
  }

  // The placement ghost: the machine as it will be put down, with its work
  // area round it.
  function renderGhost(ctx, col, row, rot) {
    const e = { col, row, _wx: col * TILE, _wy: row * TILE, _angle: (rot % 4) * Math.PI / 2, _art: 0, _slew: 0, _reach: REST_REACH, _headRot: 0, _hvHome: { x: col * TILE + TILE / 2, y: row * TILE + TILE * 1.5 }, _skip: new Map(), _hvState: 'idle' };
    const [cx, cy] = centre(e);
    ctx.save();
    ctx.fillStyle = 'rgba(192,224,64,0.06)'; ctx.strokeStyle = 'rgba(210,240,90,0.75)'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.arc(cx, cy, WORK_RADIUS * TILE, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
    render(ctx, e, 0);
  }

  // ── Clicks, driving, parking ──
  function hitTest(wx, wy) {
    for (const e of all()) {
      init(e);
      const [cx, cy] = centre(e);
      const a = -e._angle, dx = wx - cx, dy = wy - cy;
      const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
      if (Math.abs(lx) < 1.6 * M && Math.abs(ly) < 3.8 * M) return e;
    }
    return null;
  }
  function handleClick(e) {
    const now = performance.now();
    if (_lastClick === e && now - _lastClickAt < 400) {
      _lastClick = null;
      if (_driven === e) park(); else drive(e);
      return true;
    }
    _lastClick = e; _lastClickAt = now;
    return false;
  }
  function drive(e) {
    init(e);
    if (typeof TruckSystem !== 'undefined' && TruckSystem.getDriven()) TruckSystem.stopDriving();
    if (e._job) _abandon(e, e._job.tree);
    _driven = e; _fol.on = false;
    showToast(window.GW_MOBILE ? '🌲 Driving the Biofuel Harvester: the pads to drive · tap a tree in reach to cut it · double-tap it to park' : _fmt('🌲 Driving the Biofuel Harvester: {pan} to drive · point the arm with the mouse (right stick) · click (A) to cut · double-click or Esc to park'), '#c0e040', '#101804', '#405010');
  }
  function park() {
    const e = _driven; if (!e) return;
    _driven = null; _fol.on = false;
    const [cx, cy] = centre(e);
    e._hvHome = { x: cx, y: cy }; e._target = null; e._hvState = 'seek'; e._skip.clear();
    if (e._hvAuto) showToast('🌲 Harvester parked: it works the trees round here now', '#a0c030', '#101804', '#304010');
    else showToast(`🌲 Harvester parked. Turn on automatic mode in its panel to have it work the trees here (+$${AUTO_UPKEEP}/s)`, '#a0c030', '#101804', '#304010');
  }
  function sortRow(e) { init(e); return Math.floor((e._wy + TILE * 3) / TILE); }
  // Automatic mode (2026-12-12, Pierce: "add a button to its panel to enable
  // or disable automatic mode"; 2026-12-13: "it should have $3/s upkeep",
  // "extra 2 when using auto mode"). Off by default. Its upkeep is the def's
  // ($3/s) always, plus AUTO_UPKEEP ($2/s) while automatic mode is on and
  // you aren't driving, both scaled by difficulty like every def's upkeep.
  // economy.js bills upkeep(e).
  const AUTO_UPKEEP = 2;
  function isAuto(e) { return !!(e && e._hvAuto); }
  function setAuto(e, on) {
    if (!e) return;
    init(e);
    e._hvAuto = !!on;
    if (on) { e._target = null; e._hvState = 'seek'; e._skip.clear(); e._rescan = 0; }
  }
  function upkeep(e) {
    const d = e.def || EntityDefs[T.BIOHARVESTER];
    if (!isAuto(e) || _driven === e) return d.upkeep || 0;
    const mult = d._baseUpkeep ? d.upkeep / d._baseUpkeep : 1;
    return Math.round(((d.upkeep || 0) + AUTO_UPKEEP * mult) * 100) / 100;
  }

  return {
    frameTick, audioTick, render, renderFalling, MOVE_RADIUS, isAuto, setAuto, upkeep, AUTO_UPKEEP, renderAim, cutAimed, renderFall, fallSortRow, falls: () => _fx, knockDown, renderGhost, hitTest, handleClick, drive, park, sortRow, inRange,
    getDriven: () => _driven, isDriven: e => _driven === e,
    stopDriving() { if (_driven) park(); },
    targetLive: e => !!(e && e._job && treeLive(e._job.tree)),
    WORK_RADIUS, init,
  };
})();
