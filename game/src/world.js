// world.js — the canyon course: terrain height, target rings, runway, scenery.
// Units are metres. The course runs along +z; x is lateral, y is altitude.

export const COURSE = {
  ringCount: 12,
  firstRingZ: 420,
  ringSpacing: 430,
  runwayZ: 420 + 12 * 430 + 260, // touchdown zone start, after the last ring
  runwayLength: 900,
  ceiling: 260,
};

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// Smooth value noise over the ground plane, deterministic for every pilot.
export function noise2(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi + zi * 57), b = hash(xi + 1 + zi * 57);
  const c = hash(xi + (zi + 1) * 57), d = hash(xi + 1 + (zi + 1) * 57);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// The canyon centre meanders; the walls rise steeply away from it.
export function canyonCentre(z) {
  return Math.sin(z * 0.0016) * 90 + Math.sin(z * 0.00053 + 1.7) * 60;
}

export function terrainHeight(x, z) {
  const d = Math.abs(x - canyonCentre(z));
  const floor = 6 + noise2(x * 0.01, z * 0.01) * 7;
  const wall = Math.pow(Math.max(0, d - 85) / 130, 1.7) * 150;
  const ridge = noise2(x * 0.004 + 9, z * 0.004) * 46 * Math.min(1, d / 220);
  let h = floor + wall + ridge;
  // Flatten a mesa for the home runway at the end of the course.
  const rz = COURSE.runwayZ - 980;
  if (z > rz) {
    const t = Math.min(1, (z - rz) / 460);
    const flat = 14;
    const nearStrip = Math.abs(x - canyonCentre(z)) < 190;
    if (nearStrip) h = h * (1 - t) + flat * t;
  }
  return h;
}

// Twelve rings threading the canyon: later rings are smaller, lower, tighter.
export function buildRings() {
  const rings = [];
  for (let i = 0; i < COURSE.ringCount; i++) {
    const z = COURSE.firstRingZ + i * COURSE.ringSpacing;
    const sway = Math.sin(i * 1.35) * (46 + i * 3);
    rings.push({
      index: i,
      z,
      x: canyonCentre(z) + sway,
      y: 74 + Math.sin(i * 0.9 + 0.6) * 34 - i * 1.2,
      radius: 30 - i * 0.9,
      state: 'pending', // pending | hit | missed
      pulse: Math.random() * Math.PI * 2,
    });
  }
  return rings;
}

export const RUNWAY = {
  get x() { return canyonCentre(COURSE.runwayZ); },
  zStart: COURSE.runwayZ - 180,
  zEnd: COURSE.runwayZ + COURSE.runwayLength,
  halfWidth: 26,
  elevation: 14,
};

// Scenery anchors scattered once: pines on the banks, rocks, clouds, birds.
export function buildScenery() {
  const trees = [], rocks = [], clouds = [], birds = [];
  for (let i = 0; i < 420; i++) {
    const z = hash(i * 3 + 1) * (COURSE.runwayZ + 700);
    const side = hash(i * 3 + 2) < 0.5 ? -1 : 1;
    const x = canyonCentre(z) + side * (70 + hash(i * 3 + 3) * 260);
    trees.push({ x, z, s: 0.7 + hash(i * 7) * 0.9 });
  }
  for (let i = 0; i < 130; i++) {
    const z = hash(i * 11 + 5) * (COURSE.runwayZ + 500);
    const x = canyonCentre(z) + (hash(i * 11 + 6) - 0.5) * 340;
    rocks.push({ x, z, s: 0.5 + hash(i * 13) * 1.4 });
  }
  for (let i = 0; i < 46; i++) {
    clouds.push({
      x: (hash(i * 17 + 1) - 0.5) * 1500,
      y: 215 + hash(i * 17 + 2) * 120,
      z: hash(i * 17 + 3) * (COURSE.runwayZ + 900),
      s: 34 + hash(i * 17 + 4) * 58,
    });
  }
  for (let i = 0; i < 9; i++) {
    birds.push({ x: (hash(i * 19) - 0.5) * 300, y: 110 + hash(i * 19 + 1) * 60,
                 z: 600 + i * 620, phase: hash(i * 19 + 2) * 6.28 });
  }
  return { trees, rocks, clouds, birds };
}

// A river ribbon follows the canyon floor so the valley reads at a glance.
export function riverCentre(z) {
  return canyonCentre(z) + Math.sin(z * 0.004 + 2.2) * 34;
}
