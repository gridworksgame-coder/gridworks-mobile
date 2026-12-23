/* ════════════════════════════════════════════════════
   FLORA ART (2026-12-22)
   The wild plants' pictures and which look each is in: the Blender trees and
   bushes with their season variants, spring blossom, and the state (in leaf,
   turned, bare, in flower) a plant on a tile is in. Moved out of
   render_world_civic.js, which draws them, because the painted ground draws
   some too (a zone's gardens and set pieces) and the ground is also painted
   in background threads (ground_painter_worker.js), which load this file and
   not that one.
   ════════════════════════════════════════════════════ */
// ─── Deterministic per-tile hash (stable across frames, no flicker) ───
function _vegHash(a, b) {
  let h = (a * 374761393 + b * 668265263) >>> 0;
  h = (h ^ (h >>> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967295;
}

// Wild trees and bushes, built and rendered in Blender by
// scripts/render_trees.py with the buildings' camera, sun and finish (30 deg
// tilt, ground true, 1 m = 20 world px, sun upper left): broadleaf a-d, fir
// a-c, willow a-c, bush a-f, every season rendered from the same model.
// Each plant is two images: the plant itself (swayed round its foot) and
// its ground layer (soil mound and roots, and its cast shadow, baked and
// darkened like the buildings'; a thinner one for bare winter crowns).
// TREE_ART_LAYOUT gives each image's rect [x0, x1, v0, v1] in metres from
// the plant's foot (v up the screen): pasted from the script's output
// ("blender stuff"/tree_layout.json); re-paste it after a re-render.
// (img/bush_var_* in img/ itself are the old renders, still used by the
// zone ground's GroundPlants.)
const TREE_ART_LAYOUT = {
  bush_var_a: [-0.665, 0.648, -0.499, 0.856],
  bush_var_a_autumn: [-0.665, 0.648, -0.499, 0.856],
  bush_var_a_ground: [-0.873, 0.981, -1.04, 1.043],
  bush_var_a_ground_winter: [-0.873, 0.981, -1.04, 1.043],
  bush_var_a_winter: [-0.644, 0.648, -0.457, 0.856],
  bush_var_b: [-0.726, 0.732, -0.354, 0.937],
  bush_var_b_autumn: [-0.726, 0.732, -0.354, 0.937],
  bush_var_b_ground: [-0.934, 1.024, -1.083, 1.146],
  bush_var_b_ground_winter: [-0.934, 1.024, -1.083, 1.146],
  bush_var_b_winter: [-0.726, 0.732, -0.333, 0.896],
  bush_var_c: [-0.682, 0.651, -0.59, 0.764],
  bush_var_c_autumn: [-0.682, 0.651, -0.59, 0.764],
  bush_var_c_ground: [-0.891, 0.984, -1.049, 0.951],
  bush_var_c_ground_winter: [-0.891, 0.984, -1.049, 0.951],
  bush_var_c_winter: [-0.62, 0.651, -0.59, 0.743],
  bush_var_d: [-0.72, 0.613, -0.57, 0.846],
  bush_var_d_autumn: [-0.72, 0.613, -0.57, 0.846],
  bush_var_d_ground: [-0.929, 1.03, -1.049, 1.055],
  bush_var_d_ground_winter: [-0.929, 1.03, -1.049, 1.055],
  bush_var_d_winter: [-0.679, 0.509, -0.57, 0.846],
  bush_var_e: [-0.603, 0.627, -0.492, 0.904],
  bush_var_e_autumn: [-0.603, 0.627, -0.492, 0.904],
  bush_var_e_ground: [-0.811, 1.043, -1.033, 1.112],
  bush_var_e_ground_winter: [-0.811, 1.043, -1.033, 1.112],
  bush_var_e_winter: [-0.561, 0.627, -0.492, 0.904],
  bush_var_f: [-0.669, 0.644, -0.478, 0.917],
  bush_var_f_autumn: [-0.669, 0.644, -0.478, 0.917],
  bush_var_f_ground: [-0.877, 0.977, -1.02, 1.105],
  bush_var_f_ground_winter: [-0.877, 0.977, -1.02, 1.105],
  bush_var_f_winter: [-0.669, 0.644, -0.478, 0.855],
  fir_var_a: [-1.226, 1.107, -1.067, 2.808],
  fir_var_a_ground: [-1.434, 2.191, -2.505, 2.995],
  fir_var_a_winter: [-1.226, 1.107, -1.067, 2.808],
  fir_var_b: [-1.029, 1.033, -0.908, 3.071],
  fir_var_b_ground: [-1.238, 2.283, -2.741, 3.259],
  fir_var_b_winter: [-1.029, 1.033, -0.908, 3.071],
  fir_var_c: [-1.363, 1.262, -0.902, 2.66],
  fir_var_c_ground: [-1.571, 2.054, -2.423, 2.868],
  fir_var_c_winter: [-1.363, 1.262, -0.902, 2.66],
  tree_var_a: [-1.502, 1.664, -0.182, 3.089],
  tree_var_a_autumn_amber: [-1.502, 1.664, -0.182, 3.089],
  tree_var_a_autumn_crimson: [-1.502, 1.664, -0.182, 3.089],
  tree_var_a_autumn_gold: [-1.502, 1.664, -0.182, 3.089],
  tree_var_a_ground: [-1.711, 2.852, -2.723, 3.277],
  tree_var_a_ground_winter: [-1.711, 2.852, -2.723, 3.277],
  tree_var_a_winter: [-1.336, 1.644, -0.182, 2.881],
  tree_var_b: [-1.26, 1.198, -0.153, 3.242],
  tree_var_b_autumn_amber: [-1.26, 1.198, -0.153, 3.242],
  tree_var_b_autumn_crimson: [-1.26, 1.198, -0.153, 3.242],
  tree_var_b_autumn_gold: [-1.26, 1.198, -0.153, 3.242],
  tree_var_b_ground: [-1.469, 2.677, -2.924, 3.43],
  tree_var_b_ground_winter: [-1.469, 2.677, -2.924, 3.43],
  tree_var_b_winter: [-1.094, 1.073, -0.153, 3.18],
  tree_var_c: [-1.713, 1.641, -0.171, 3.1],
  tree_var_c_autumn_amber: [-1.713, 1.641, -0.171, 3.1],
  tree_var_c_autumn_crimson: [-1.713, 1.641, -0.171, 3.1],
  tree_var_c_autumn_gold: [-1.713, 1.641, -0.171, 3.1],
  tree_var_c_ground: [-1.922, 2.849, -2.796, 3.308],
  tree_var_c_ground_winter: [-1.922, 2.849, -2.796, 3.308],
  tree_var_c_winter: [-1.547, 1.495, -0.171, 3.037],
  tree_var_d: [-1.572, 1.553, -0.248, 3.106],
  tree_var_d_autumn_amber: [-1.572, 1.553, -0.248, 3.106],
  tree_var_d_autumn_crimson: [-1.572, 1.553, -0.248, 3.106],
  tree_var_d_autumn_gold: [-1.572, 1.553, -0.248, 3.106],
  tree_var_d_ground: [-1.781, 2.865, -2.998, 3.293],
  tree_var_d_ground_winter: [-1.781, 2.865, -2.998, 3.293],
  tree_var_d_winter: [-1.406, 1.386, -0.165, 2.814],
  willow_var_a: [-1.843, 1.845, -1.519, 3.294],
  willow_var_a_autumn: [-1.843, 1.845, -1.519, 3.294],
  willow_var_a_ground: [-2.051, 2.97, -3.227, 3.481],
  willow_var_a_ground_winter: [-2.051, 2.97, -3.227, 3.481],
  willow_var_a_winter: [-1.78, 1.762, -1.519, 3.189],
  willow_var_b: [-2.036, 2.006, -1.683, 3.276],
  willow_var_b_autumn: [-2.036, 2.006, -1.683, 3.276],
  willow_var_b_ground: [-2.244, 2.985, -3.245, 3.463],
  willow_var_b_ground_winter: [-2.244, 2.985, -3.245, 3.463],
  willow_var_b_winter: [-1.994, 1.902, -1.641, 3.234],
  willow_var_c: [-1.708, 1.688, -1.449, 3.239],
  willow_var_c_autumn: [-1.708, 1.688, -1.449, 3.239],
  willow_var_c_ground: [-1.917, 2.875, -3.22, 3.447],
  willow_var_c_ground_winter: [-1.917, 2.875, -3.22, 3.447],
  willow_var_c_winter: [-1.646, 1.625, -1.365, 3.176]
};
const _FLORA_DIR = 'img/flora/';
const _floraImg = (name) => { const img = new Image(); img.loaded = false; img.key = name; img.onload = () => { img.loaded = true; }; img.src = _FLORA_DIR + name + '.png'; return img; };
// Draws a flora image with its foot at (fx, fy), M px to the metre. False
// when it isn't there yet.
// All of them off one sheet (SpriteSheet): a tree is two pictures, its shadow
// and its crown, and hundreds of trees made hundreds of changes of picture.
function _floraDraw(img, fx, fy, M) {
  const r = img && img.loaded && TREE_ART_LAYOUT[img.key];
  if (!r) return false;
  const w = (r[1] - r[0]) * M, h = (r[3] - r[2]) * M;
  const lv = ctxIsCpu(ctx) ? null : SpriteSheet.levels(img);
  if (lv) {
    let s = lv[0];
    if (lv.length > 1) s = lv[Math.min(lv.length - 1, ArtMips.level(w * SpriteSheet.scale(ctx) / s.w))];
    ctx.drawImage(s.cv, s.x, s.y, s.w, s.h, fx + r[0] * M, fy - r[3] * M, w, h);
  } else ctx.drawImage(img, fx + r[0] * M, fy - r[3] * M, w, h);
  return true;
}
const _FLORA_M = 20 * (TILE / 40);   // px a metre at scale 1, as the buildings
// The models are drawn smaller than modelled (a uniform scale: a smaller tree,
// same camera and shadow), so a wood stays about as open as it was.
const _FLORA_TREE_K = 0.75, _FLORA_BUSH_K = 0.9;
const _treePhotoSprites  = ['a', 'b', 'c', 'd'].map(k => _floraImg(`tree_var_${k}`));
const _firPhotoSprites   = ['a', 'b', 'c'].map(k => _floraImg(`fir_var_${k}`));
const _treeAutumnSprites = ['a', 'b', 'c', 'd'].map(k => ['gold', 'amber', 'crimson'].map(c => _floraImg(`tree_var_${k}_autumn_${c}`)));
const _treeWinterSprites = ['a', 'b', 'c', 'd'].map(k => _floraImg(`tree_var_${k}_winter`));
const _firWinterSprites  = ['a', 'b', 'c'].map(k => _floraImg(`fir_var_${k}_winter`));
const _willowPhotoSprites  = ['a', 'b', 'c'].map(k => _floraImg(`willow_var_${k}`));
const _willowAutumnSprites = ['a', 'b', 'c'].map(k => _floraImg(`willow_var_${k}_autumn`));
const _willowWinterSprites = ['a', 'b', 'c'].map(k => _floraImg(`willow_var_${k}_winter`));
// ground layers by tree kind (0 broadleaf, 1 fir, 2 willow): [in leaf, bare]
const _treeGroundSprites = [
  ['a', 'b', 'c', 'd'].map(k => [_floraImg(`tree_var_${k}_ground`), _floraImg(`tree_var_${k}_ground_winter`)]),
  ['a', 'b', 'c'].map(k => { const g = _floraImg(`fir_var_${k}_ground`); return [g, g]; }),
  ['a', 'b', 'c'].map(k => [_floraImg(`willow_var_${k}_ground`), _floraImg(`willow_var_${k}_ground_winter`)]),
];
const _seasonImg = (src) => { const img = new Image(); img.loaded = false; img.onload = () => { img.loaded = true; }; img.src = src; return img; };

// Which tree grows on a tile, from the land (TerrainSystem): 2 a willow on
// the banks of rivers and lakes, 1 a fir up on high, dry and rocky ground,
// 0 a broadleaf tree in the valleys and lowlands. Per tree and stable for
// a world; with no terrain (away at a contract site) the old even mix of
// firs and broadleaf. Kept on the tree until the terrain changes.
const _smoothTK = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
function _treeKind(e) {
  const tv = typeof TerrainSystem !== 'undefined' && TerrainSystem.active() ? TerrainSystem.version() : -1;
  if (e._treeKindVer === tv) return e._treeKind;
  const col = e.col, row = e.row, h1 = _vegHash(col, row);
  let kind;
  if (tv < 0) kind = h1 < 0.32 ? 1 : 0;
  else {
    const h = TerrainSystem.elevAt(col, row);
    if (TerrainSystem.waterDist(col, row) <= 2.5 && h < 0.42 && _vegHash(col + 13, row + 29) < 0.6) kind = 2;
    else {
      const [lush, , rock] = TerrainSystem.biome(col, row);
      const pFir = Math.max(0.04, Math.min(0.92, 0.1 + 0.8 * _smoothTK(0.3, 0.58, h) + 0.4 * rock - 0.15 * lush));
      kind = h1 < pFir ? 1 : 0;
    }
  }
  e._treeKind = kind; e._treeKindVer = tv;
  return kind;
}
const _bushAutumnSprites = ['a', 'b', 'c', 'd', 'e', 'f'].map(k => _floraImg(`bush_var_${k}_autumn`));
const _bushWinterSprites = ['a', 'b', 'c', 'd', 'e', 'f'].map(k => _floraImg(`bush_var_${k}_winter`));
// Flat colours for the zoomed-out silhouettes, to match.
const _AUTUMN_FLAT  = ['#c99a2c', '#c8681e', '#a8281c'];
const _BARE_FLAT    = '#6e5e54';
const _BLOSSOM_FLAT = ['#d88aac', '#e6dce2'];

// Spring blossom: there are no blossom renders, so each one is made the
// first time it is wanted from the tree's own summer sprite — petals painted
// only where the canopy already is (source-atop), keeping clear of the trunk
// at the foot of the image. Two colourways per tree: pink and white.
const _BLOSSOM_PETALS = [['#ec6fa4', '#f390ba', '#f8b4d0', '#e05a94'], ['#ffffff', '#f6eef2', '#fbe6ee', '#e8dce4']];
const _blossomSprites = {};
function _blossomSprite(vi, tint) {
  const key = vi + ':' + tint;
  if (_blossomSprites[key]) return _blossomSprites[key];
  const base = _treePhotoSprites[vi];
  if (!base || !base.loaded) return null;
  const w = base.naturalWidth, h = base.naturalHeight;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.drawImage(base, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  let seed = 7919 + vi * 131 + tint * 17;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const cols = _BLOSSOM_PETALS[tint], r0 = h * 0.008;
  const rc = TREE_ART_LAYOUT[base.key], yMax = rc ? h * Math.min(1, (rc[3] - 1.0) / (rc[3] - rc[2])) : h * 0.62;
  for (let i = 0; i < 900; i++) {
    const x = rnd() * w, y = rnd() * yMax;                   // the canopy, not the trunk below it
    g.globalAlpha = 0.65 + rnd() * 0.35;
    g.fillStyle = cols[Math.floor(rnd() * cols.length)];
    g.beginPath(); g.arc(x, y, r0 * (0.6 + rnd() * 0.9), 0, Math.PI * 2); g.fill();
  }
  c.loaded = true; c.key = base.key;
  c._rev = 0;                            // (it stays as it is: ground_painter_worker.js)
  return (_blossomSprites[key] = c);
}

// The state a plant on tile (col,row) is in: 0 green, 1 autumn, 2 bare (or,
// for a conifer, snowed on), 3 in blossom, plus which autumn (0-2) or
// blossom (0 pink, 1 white) colourway it takes. `fol`: the season to go by
// (Seasons.foliage() if left out; what is painted into the ground passes
// Seasons.groundFoliage(), the steps the ground is kept at).
function _seasonState(col, row, isConifer, fol) {
  const turnAt = _vegHash(col + 5, row + 77);          // when in the change this plant goes
  if (isConifer) {
    const snow = typeof FrostSystem !== 'undefined' ? FrostSystem.coverage : 0;
    return { state: snow > 0.14 + turnAt * 0.22 ? 2 : 0, tint: 0 };
  }
  if (fol === undefined) fol = typeof Seasons !== 'undefined' ? Seasons.foliage() : null;
  if (!fol) return { state: 0, tint: 0 };
  const state = fol.bare > turnAt ? 2 : fol.turned > turnAt ? 1 : 0;
  if (state === 0 && fol.blossom > 0) {
    // About half the broadleaf trees flower, each on its own cue.
    const bh = _vegHash(col + 23, row + 51);
    if (bh < 0.55 && fol.blossom > bh / 0.55) return { state: 3, tint: _vegHash(col + 61, row + 13) < 0.6 ? 0 : 1 };
  }
  return { state, tint: Math.floor(_vegHash(col + 9, row + 3) * 3) % 3 };
}
