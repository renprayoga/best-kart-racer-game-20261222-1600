// Coconut Coast circuit geometry: one closed Catmull-Rom loop sampled into
// an arc-length table, so every kart can ask "where am I on the lap, how far
// from the racing line, and which way does the road bend next?" in O(1)-ish
// time from its last known sample index.

export const WORLD = { w: 1280, h: 800 };
export const ROAD_HALF = 58;          // half the asphalt width, px
export const SAMPLES = 720;           // centerline samples per lap

// Control points of the island loop (clockwise). The start/finish straight
// runs along the south shore so the grid, grandstand and checkered line sit
// in the most readable part of the frame.
const CONTROL = [
  [300, 648], [520, 668], [760, 664], [980, 636],   // south straight (grid)
  [1112, 566], [1136, 452], [1064, 362],            // east hairpin climb
  [918, 318], [852, 226], [902, 138],               // north-east kink
  [760, 92], [560, 108], [452, 168],                // north sweep
  [330, 150], [212, 196], [168, 306],               // west descent
  [226, 420], [178, 528], [222, 612],               // lagoon esses
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Build the sampled centerline with tangents, normals and cumulative length.
export function buildTrack() {
  const pts = [];
  const n = CONTROL.length;
  const per = Math.floor(SAMPLES / n);
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < per; j++) pts.push(catmull(p0, p1, p2, p3, j / per));
  }
  const m = pts.length;
  const samples = new Array(m);
  let length = 0;
  for (let i = 0; i < m; i++) {
    const a = pts[i], b = pts[(i + 1) % m];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const seg = Math.hypot(dx, dy) || 1;
    samples[i] = {
      x: a[0], y: a[1],
      tx: dx / seg, ty: dy / seg,       // tangent (direction of travel)
      nx: -dy / seg, ny: dx / seg,      // left normal
      s: length, seg,
      angle: Math.atan2(dy, dx),
    };
    length += seg;
  }
  // Curvature estimate per sample (signed turn rate), smoothed, for AI
  // braking points and for placing curbs on the outside of real corners.
  for (let i = 0; i < m; i++) {
    const a = samples[(i - 6 + m) % m].angle, b = samples[(i + 6) % m].angle;
    let d = b - a;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    samples[i].curve = d;
  }
  return { samples, length, count: m };
}

export const TRACK = buildTrack();

// The start line sits at this fraction of the lap; grid slots stack behind it.
export const START_FRACTION = 0.055;
export const startIndex = Math.floor(TRACK.count * START_FRACTION);

export function sampleAt(index) {
  const m = TRACK.count;
  return TRACK.samples[((index % m) + m) % m];
}

// Point at a lap fraction plus a lateral offset from the centerline.
export function pointAt(fraction, lateral = 0) {
  const idx = ((fraction % 1) + 1) % 1 * TRACK.count;
  const i0 = Math.floor(idx) % TRACK.count;
  const i1 = (i0 + 1) % TRACK.count;
  const f = idx - Math.floor(idx);
  const a = TRACK.samples[i0], b = TRACK.samples[i1];
  return {
    x: a.x + (b.x - a.x) * f + (a.nx + (b.nx - a.nx) * f) * lateral,
    y: a.y + (b.y - a.y) * f + (a.ny + (b.ny - a.ny) * f) * lateral,
    angle: a.angle, index: i0,
  };
}

// Nearest centerline sample to (x, y), searching a window around `hint`
// first (karts move a few samples per frame) and falling back to a coarse
// full scan only when the window result looks lost.
export function nearestSample(x, y, hint = -1) {
  const m = TRACK.count;
  let best = -1, bestD = Infinity;
  const probe = (i) => {
    const s = TRACK.samples[((i % m) + m) % m];
    const dx = x - s.x, dy = y - s.y, d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = ((i % m) + m) % m; }
  };
  if (hint >= 0) {
    for (let k = -40; k <= 40; k++) probe(hint + k);
    if (bestD < 160 * 160) return finish(x, y, best, bestD);
  }
  for (let i = 0; i < m; i += 6) probe(i);
  const coarse = best;
  for (let k = -8; k <= 8; k++) probe(coarse + k);
  return finish(x, y, best, bestD);
}

function finish(x, y, index, distSq) {
  const s = TRACK.samples[index];
  const lateral = (x - s.x) * s.nx + (y - s.y) * s.ny;
  return { index, lateral, dist: Math.sqrt(distSq), sample: s };
}

// Signed smallest difference between two sample indices, in samples.
export function indexDelta(from, to) {
  const m = TRACK.count;
  let d = ((to - from) % m + m) % m;
  if (d > m / 2) d -= m;
  return d;
}

// Item-box rows: three rows of four boxes across the road, respawning.
export const ITEM_ROWS = [0.22, 0.52, 0.82];
export function itemBoxPositions() {
  const out = [];
  for (const frac of ITEM_ROWS) {
    for (const lat of [-36, -12, 12, 36]) {
      const p = pointAt(frac, lat);
      out.push({ x: p.x, y: p.y, angle: p.angle, taken: 0 });
    }
  }
  return out;
}

// Deterministic scenery anchors (palms, umbrellas, rocks) kept off the road.
export function scenerySpots(seed = 7) {
  let s = seed >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const palms = [], umbrellas = [], rocks = [], flowers = [];
  let guard = 0;
  while (palms.length < 46 && guard++ < 4000) {
    const x = 60 + rnd() * (WORLD.w - 120), y = 56 + rnd() * (WORLD.h - 112);
    const near = nearestSample(x, y);
    if (near.dist < ROAD_HALF + 34) continue;
    // Keep the infield lagoon clear of palms.
    const lagoon = Math.hypot((x - 640) / 210, (y - 392) / 118);
    if (lagoon < 1.05) continue;
    palms.push({ x, y, r: 17 + rnd() * 13, lean: rnd() * Math.PI * 2, phase: rnd() * 6.28 });
  }
  guard = 0;
  while (umbrellas.length < 9 && guard++ < 2000) {
    const x = 70 + rnd() * (WORLD.w - 140), y = 66 + rnd() * (WORLD.h - 132);
    if (nearestSample(x, y).dist < ROAD_HALF + 26) continue;
    if (Math.hypot((x - 640) / 230, (y - 392) / 132) < 1.1) continue;
    umbrellas.push({ x, y, hue: Math.floor(rnd() * 5), r: 15 + rnd() * 6 });
  }
  guard = 0;
  while (rocks.length < 16 && guard++ < 2000) {
    const x = 50 + rnd() * (WORLD.w - 100), y = 46 + rnd() * (WORLD.h - 92);
    if (nearestSample(x, y).dist < ROAD_HALF + 18) continue;
    rocks.push({ x, y, r: 6 + rnd() * 10, rot: rnd() * 6.28 });
  }
  guard = 0;
  while (flowers.length < 90 && guard++ < 3000) {
    const x = 56 + rnd() * (WORLD.w - 112), y = 52 + rnd() * (WORLD.h - 104);
    if (nearestSample(x, y).dist < ROAD_HALF + 12) continue;
    flowers.push({ x, y, c: Math.floor(rnd() * 4) });
  }
  return { palms, umbrellas, rocks, flowers };
}
