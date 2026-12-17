/* ═══════════════════════════════════════════════════════════════════
   AMENITY REQUEST SYSTEM
   Street lamp / security camera amenity request lifecycle.
   (EV Charging Stations are zone-requested — see ZoneRequestSystem.)
   ═══════════════════════════════════════════════════════════════════ */

const AmenityRequestSystem = (() => {
  // Active requests: { entity, timer, penaltyActive, fulfilled, expired }
  const requests = [];
  const REQUESTABLE = [T.LAMP, T.CAMERA];

  let lastRequestFiredAt = 0;  // elapsed seconds since last amenity request fired
  let nextGap = 0;              // how long after it the next may fire (rolled each time)
  let lastType = null;          // what the last request asked for
  let lastRun = 0;              // how many asks in a row were lastType
  const MAX_RUN = 2;
  let elapsedTime = 0;          // total elapsed game time
  let totalFulfilled = 0;       // total amenity requests fulfilled

  function isAnyRequestableUnlocked() {
    return REQUESTABLE.some(t => Progression.isUnlocked(t));
  }

  // Is there already an amenity of `type` beside building e?
  function hasNearby(type, e) {
    for (const nb of EntityRegistry.getByType(type)) {
      if (distFootprintToEntity(nb.col, nb.row, nb.width || 1, nb.height || 1, e) <= FULFIL_RADIUS) return true;
    }
    return false;
  }

  // Is there a tile beside building e (within FULFIL_RADIUS of its
  // footprint) a lamp or camera could be built on? A building boxed in on
  // every side by other buildings, wire, water or the map edge never asks:
  // the player could not answer it (Pierce, 2026-12-07). It asks later once
  // a tile beside it frees up (settle() re-queues it).
  function hasFreeSpot(e) {
    const w = e.width || 1, h = e.height || 1, R = FULFIL_RADIUS;
    for (let r = e.row - R; r < e.row + h + R; r++)
      for (let c = e.col - R; c < e.col + w + R; c++) {
        if (c >= e.col && c < e.col + w && r >= e.row && r < e.row + h) continue;
        if (GridManager.canPlaceFootprint(c, r, 1, 1)) return true;
      }
    return false;
  }

  // What building e asks for: only something it doesn't already have beside
  // it, and leaning away from whatever the last request was, so the asks
  // don't all come out the same (Pierce, 2026-12-06). null when it has
  // everything that is unlocked.
  function pickRequestType(entity) {
    if (!hasFreeSpot(entity)) return null;
    const isComInd = entity && (entity.type === T.COMMERCIAL || entity.isIndustrial || entity.type === T.INDUSTRIAL);
    const available = REQUESTABLE.filter(t => Progression.isUnlocked(t) && !hasNearby(t, entity));
    if (!available.length) return null;
    // Commercial/industrial buildings lean towards cameras, houses are even.
    // It was 6x / 2x: two asks in three were cameras, often ten or more in a
    // row, so the city seemed to want nothing else (Pierce, 2026-12-17).
    const cameraWeight = isComInd ? 2 : 1;
    // Never more than MAX_RUN asks for the same thing in a row while this
    // building could ask for something else.
    if (available.length > 1 && lastRun >= MAX_RUN) {
      const other = available.filter(t => t !== lastType);
      if (other.length) available.splice(0, available.length, ...other);
    }
    let total = 0;
    const w = available.map(t => {
      let x = t === T.CAMERA ? cameraWeight : 1;
      if (t === lastType && available.length > 1) x /= 3;
      total += x; return x;
    });
    let r = Math.random() * total;
    for (let i = 0; i < available.length; i++) { if ((r -= w[i]) < 0) return available[i]; }
    return available[available.length - 1];
  }

  // Wording for the notification cards, keyed by what was actually asked for.
  function amenityLabel(type) {
    return type === T.CAMERA ? 'security camera' : 'street lamp';
  }
  const TOTAL_TTL      = 480;  // seconds before expiry (8 min)
  const PENALTY_AFTER  = 300;  // seconds before satisfaction drain starts (5 min)
  const DRAIN_RATE     = 0.15; // satisfaction/s during penalty phase
  const FULFIL_BOOST   = 15;   // satisfaction on fulfillment
  const EXPIRY_HIT     = 5;    // one-time satisfaction penalty on expiry
  // Tiles from the requesting property's footprint, counted square (a
  // diagonal neighbour is 1 away too): 1 = the ring of tiles touching it.
  const FULFIL_RADIUS  = 1;
  const MAX_ACTIVE     = 1;    // max 1 active amenity request at a time
  // Time between any two requests: random each time, GAP_MIN..GAP_MIN+GAP_RAND.
  // It used to grow a minute for every customer building past 5 with no cap,
  // so a big city went hours without one (Pierce, 2026-12-06).
  const GAP_MIN  = 360;        // 6 min
  const GAP_RAND = 540;        // + 0..9 min
  // A building asks once, then again after REASK_MIN..+REASK_RAND, for what
  // it still lacks, until it has both a lamp and a camera beside it.
  const REASK_MIN  = 2400;     // 40 min
  const REASK_RAND = 4800;     // + 0..80 min
  const rollGap = () => GAP_MIN + Math.random() * GAP_RAND;
  // A request closed (answered, expired, or already covered): ask again later,
  // or never if there is nothing left it could ask for.
  function settle(e) {
    e._amenityType = undefined;
    if (!REQUESTABLE.some(t => Progression.isUnlocked(t) && !hasNearby(t, e))
        && REQUESTABLE.every(t => Progression.isUnlocked(t))) { e._amenityDone = true; return; }
    e._amenityDone = false;
    e._amenityRequested = false;
    e._amenityDelay = REASK_MIN + Math.random() * REASK_RAND;
  }

  // Min distance from any tile of a w×h footprint at (col,row) to any tile of
  // entity e. Multi-tile amenities count as near a house when any part of
  // them is, not just their top-left anchor tile.
  function distFootprintToEntity(col, row, w, h, e) {
    let minD = Infinity;
    for (let dr = 0; dr < h; dr++)
      for (let dc = 0; dc < w; dc++)
        minD = Math.min(minD, distToEntity(col + dc, row + dr, e));
    return minD;
  }

  function distToEntity(col, row, e) {
    // Min distance from (col,row) to any tile of entity footprint, in whole
    // tiles counted square (Chebyshev), so the area is the band of tiles
    // around the footprint the request marker draws.
    const ew = e.width  || 1, eh = e.height || 1;
    let minD = Infinity;
    for (let dr = 0; dr < eh; dr++)
      for (let dc = 0; dc < ew; dc++)
        minD = Math.min(minD, Math.max(Math.abs(col - (e.col+dc)), Math.abs(row - (e.row+dr))));
    return minD;
  }

  // A card's click: centre the camera on building e. Requests rebuilt after
  // a reload need one too, or their escalation card does nothing when clicked.
  function jumpTo(e) {
    return () => {
      // The building is in the player's own city: from a contract
      // site, go home first (a no-op when already there).
      if (typeof ContractSystem !== 'undefined') ContractSystem.returnHome();
      const wx = (e.col + (e.width  || 1) * 0.5) * TILE;
      const wy = (e.row + (e.height || 1) * 0.5) * TILE;
      Camera.recentreOn(wx, wy);
      SFX.click();
    };
  }

  // Fire building e's request now. False when a lamp / camera beside it
  // already covers it (settled quietly, no card).
  function _fire(e) {
    // Only something it doesn't already have beside it (pickRequestType).
    const reqType = pickRequestType(e);
    if (!reqType) { settle(e); return false; }
    e._amenityRequested = true;
    e._amenityType = reqType;
    lastRun = reqType === lastType ? lastRun + 1 : 1;
    lastType = reqType;
    {
      requests.push({
        entity: e,
        amenityType: reqType,
        timer: 0,
        penaltyActive: false,
        fulfilled: false,
        expired: false,
      });
      const name      = e.businessName || e.def?.label || 'A resident';
      const amenLabel = amenityLabel(reqType);
      const _jumpToEntity = jumpTo(e);
      try { SFX.amenityRequest?.(); } catch (_e) {}
      const _newReq = requests[requests.length - 1];
      _newReq.jumpToEntity = _jumpToEntity;
      _newReq.notifId = NotificationStack.push({
        icon: reqType === T.CAMERA ? '📷' : '💡',
        title: name,
        message: `Wants a ${amenLabel} nearby; click to jump there`,
        color: '#f0c040',
        border: '#604010',
        onClick: _jumpToEntity,
        glow: true,
      });
    }
    return true;
  }

  return {
    // Called after a customer entity is placed — schedule their amenity request
    scheduleRequest(entity) {
      if (entity._amenityRequested) return;
      if (!isAnyRequestableUnlocked()) {
        entity._amenityRequested = undefined;
        return;
      }
      entity._amenityRequested = false;
      entity._amenityDelay = 1480 + Math.random() * 1480;  // ~25–49 min before first request (46% slower)
      // NOTE: _amenityType is deliberately NOT set here. It's chosen when the
      // request actually fires (see tick()) so that it reflects whatever
      // amenity types are unlocked AT THAT TIME, not whatever was unlocked
      // when this building was first placed. Otherwise buildings placed
      // before a later amenity unlock (e.g. camera) get permanently locked
      // into requesting only the earlier-unlocked type.
    },

    tick(dt) {
      // Pause guard: when the game is paused dt is 0, so don't advance
      // delays, drain satisfaction, expire requests, or fire new ones.
      if (dt <= 0) return;
      elapsedTime += dt;
      // Age scheduled requests — also retry scheduling for properties placed before lamp unlocked
      // (was a full ROWS×COLS grid scan every tick — swapped to EntityRegistry
      // so cost scales with # of customer buildings, not map size)
      const lampUnlocked = isAnyRequestableUnlocked();
      if (!nextGap) nextGap = rollGap();
      const ready = [];   // buildings whose wait is up, asking this tick
      for (const custType of CUSTOMER_TYPES) {
        for (const e of EntityRegistry.getByType(custType)) {
          if (e._amenityDone) {
            // Saved under the old ask-once rule: once, see whether it still
            // lacks something, and if so let it ask again in a while.
            if (e._amenityRecheck && lampUnlocked) { e._amenityRecheck = false; settle(e); }
            if (e._amenityDone) continue;
          }

          if (e._amenityRequested === undefined && lampUnlocked) {
            e._amenityRequested = false;
            e._amenityDelay = 1480 + Math.random() * 1480;
            // _amenityType intentionally left unset — chosen at fire time below
          }

          // Re-queue if request fired but was lost on reload
          if (e._amenityRequested === true && !e._amenityDone) {
            // Stale saves may still have a per-property EV charger ask —
            // those moved to ZoneRequestSystem; drop them so they don't
            // resurrect as amenity pins.
            if (e._amenityType === T.EVCHARGER) {
              e._amenityDone = true;
              continue;
            }
            const alreadyQueued = requests.some(r => r.entity === e);
            if (!alreadyQueued) {
              const reqType = e._amenityType || T.LAMP;
              requests.push({
                entity: e,
                amenityType: reqType,
                timer: 0,
                penaltyActive: false,
                fulfilled: false,
                expired: false,
                jumpToEntity: jumpTo(e),
              });
            }
          }

          if (e._amenityRequested !== false) continue;

          e._amenityDelay -= dt;
          if (e._amenityDelay <= 0) ready.push(e);
        }
      }

      // Who asks next. This used to fire for the first ready building the
      // loop above met, and it walks houses before shops and industry: in
      // any town with a few houses one was always ready, so commercial and
      // industrial buildings never got to ask (Pierce, 2026-12-06). Now a
      // ready building is picked at random from all of them. One whose ask
      // is already covered by a lamp / camera beside it is settled quietly
      // and the next one is tried, instead of using up the gap with no card.
      const activeCount = requests.filter(r => !r.fulfilled && !r.expired).length;
      if (ready.length && activeCount < MAX_ACTIVE && elapsedTime - lastRequestFiredAt >= nextGap) {
        while (ready.length) {
          const e = ready.splice(Math.floor(Math.random() * ready.length), 1)[0];
          if (_fire(e)) { lastRequestFiredAt = elapsedTime; nextGap = rollGap(); break; }
        }
      }
      // Tick active requests
      for (let i = requests.length - 1; i >= 0; i--) {
        const req = requests[i];
        if (req.fulfilled || req.expired) { requests.splice(i, 1); continue; }

        // Check if entity was removed
        const still = GridManager.getEntity(req.entity.col, req.entity.row);
        if (!still || still !== req.entity) { requests.splice(i, 1); continue; }

        req.timer += dt;

        // Penalty phase. The polite card is replaced rather than added to:
        // two cards for one request reads as two problems, and the first one
        // has stopped being true — the ask is no longer "would be nice", it
        // is actively costing satisfaction. Dismissing an id the player
        // already closed is a no-op, so an escalation still gets a card even
        // if they waved the first one away, which is the point of escalating.
        if (req.timer >= PENALTY_AFTER && !req.penaltyActive) {
          req.penaltyActive = true;
          const _name = req.entity.businessName || req.entity.def?.label || 'A resident';
          const _ign  = amenityLabel(req.amenityType);
          if (req.notifId) NotificationStack.dismiss(req.notifId);
          req.notifId = NotificationStack.push({
            icon: '⚠',
            title: `${_name} is still waiting`,
            message: `No ${_ign} yet: satisfaction is dropping. Click to jump there`,
            color: '#ff8040',
            border: '#804020',
            onClick: req.jumpToEntity || jumpTo(req.entity),
            glow: true,
          });
        }
        if (req.penaltyActive) {
          req.entity.satisfaction = Math.max(0, req.entity.satisfaction - DRAIN_RATE * dt);
          req.entity._reqDrain = { what: `a ${amenityLabel(req.amenityType)}`, left: 3 };  // read by SatisfactionSystem's cause list
        }

        // Expiry
        if (req.timer >= TOTAL_TTL) {
          req.expired = true;
          req.entity.satisfaction = Math.max(0, req.entity.satisfaction - EXPIRY_HIT);
          settle(req.entity);          // it still wants one: asks again later
          if (req.notifId) NotificationStack.dismiss(req.notifId);
          requests.splice(i, 1);
        }
      }
    },

    // Called when any amenity is placed — check if it fulfils a nearby request
    onAmenityPlaced(type, col, row, w = 1, h = 1) {
      if (!REQUESTABLE.includes(type)) return;
      for (let i = requests.length - 1; i >= 0; i--) {
        const req = requests[i];
        if (req.fulfilled || req.expired) continue;
        if (req.amenityType !== type) continue;
        if (distFootprintToEntity(col, row, w, h, req.entity) <= FULFIL_RADIUS) {
          req.fulfilled = true;
          settle(req.entity);          // later it may ask for what it still lacks
          // Which amenity answered it, so only this property thanks that one
          // (CitizenChatter's "the {name} we asked for" lines). Not saved: the
          // news it feeds lasts a game day or so.
          req.entity._amenityGot = { type, col, row };
          totalFulfilled++;
          req.entity.satisfaction = Math.min(100, req.entity.satisfaction + FULFIL_BOOST);
          if (req.notifId) NotificationStack.dismiss(req.notifId);
          requests.splice(i, 1);
        }
      }
    },

    // For placement gate: is there an active amenity request of this type
    // whose fulfillment radius covers the given tile? Mirrors
    // ZoneRequestSystem.hasActiveRequestAt (see zone_requests.js) — same
    // idea, but distance-based (FULFIL_RADIUS from the requesting entity)
    // rather than zone-rect-based.
    hasActiveRequestAt(type, col, row, w = 1, h = 1) {
      for (const req of requests) {
        if (req.fulfilled || req.expired) continue;
        if (req.amenityType !== type) continue;
        if (distFootprintToEntity(col, row, w, h, req.entity) <= FULFIL_RADIUS) return true;
      }
      return false;
    },

    // Returns active requests for canvas rendering
    getActive() { return requests; },
    // How far (tiles, from the footprint) a placed amenity still counts.
    FULFIL_RADIUS,
    getTotalFulfilled() { return totalFulfilled; },
    setTotalFulfilled(n) { totalFulfilled = n; },

    // Persist/restore
    serialize(entity) {
      return {
        _amenityRequested: entity._amenityRequested,
        _amenityDelay:     entity._amenityDelay,
        _amenityDone:      entity._amenityDone,
        _amenityType:      entity._amenityType,
      };
    },
    restore(entity, data) {
      if (data._amenityRequested !== undefined) entity._amenityRequested = data._amenityRequested;
      if (data._amenityDelay     !== undefined) entity._amenityDelay     = data._amenityDelay;
      if (data._amenityDone      !== undefined) entity._amenityDone      = data._amenityDone;
      if (entity._amenityDone) entity._amenityRecheck = true;   // see tick()
      if (data._amenityType      !== undefined) entity._amenityType      = data._amenityType;
      // Legacy per-property EV flags from older saves are ignored — chargers
      // are zone-requested now (ZoneRequestSystem).
    },
  };
})();

// Amenities the player can only build because a customer or a zone asked for
// one (see the "only when requested" gates in InputManager.tryPlace). Once
// built they belong to whoever asked: removing one would pocket the refund
// and keep the satisfaction it earned, and moving one would carry it out of
// range of the request it answered. Every removal and relocation path checks
// here. Job sites are exempt for the same reason they're exempt from the
// placement gate — that work is the contract's, not a resident's.
const REQUESTED_AMENITY_TYPES = new Set([T.LAMP, T.CAMERA, T.CELLTOWER, T.FIBERHUB, T.EVCHARGER]);

function requestedAmenityLocked(e) {
  if (!e || !REQUESTED_AMENITY_TYPES.has(e.type)) return false;
  if (typeof ContractSystem !== 'undefined' && ContractSystem.isAway()) return false;
  return true;
}

function requestedAmenityLockedToast(e, verb = 'removed') {
  const label = e.def?.label || EntityDefs[e.type]?.label || 'This amenity';
  showToast(`⚠ ${label} was requested by your customers; it can't be ${verb}`, '#ff6040', '#140800', '#602010');
}

// Multi-wire repair selection
