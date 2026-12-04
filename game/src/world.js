// The chart: Harbor station, nine planets in three rings, ice comets,
// one drifting derelict, and a hidden cache the derelict can reveal.
// Rings sit further from Harbor and pay more data, so going further pays.
import { mulberry32, pick, range } from './rng.js';

export const WORLD_WIDTH = 960;
export const WORLD_HEIGHT = 640;

const PLANET_DEFS = [
  { name: 'Vell', color: '#c98f4e', note: 'dune seas under a thin sky' },
  { name: 'Kethra', color: '#7fb7d9', note: 'a world of shallow teal oceans' },
  { name: 'Ossun', color: '#d97b6c', note: 'rust deserts and old riverbeds' },
  { name: 'Mirell', color: '#8fc97a', note: 'fungal forests glowing at dusk' },
  { name: 'Thess', color: '#b48fd9', note: 'violet storms that never end' },
  { name: 'Brine', color: '#5fb7a8', note: 'salt flats cracked like glass' },
  { name: 'Calyx', color: '#e0c06a', note: 'golden plains, no wind at all' },
  { name: 'Nocturne', color: '#6c7fd9', note: 'a night side that never thaws' },
  { name: 'Aurel', color: '#e08a5a', note: 'ember volcanoes under black sand' },
];

const FLAVORS = [
  'strange tides, no moon in sight',
  'mineral veins worth a fortune',
  'ruins older than any chart',
  'a signal buried in the static',
  'life, or something close to it',
];

// Distance from Harbor in three rings; value grows with the ring.
function ringFor(index) {
  if (index < 3) return 1;
  if (index < 6) return 2;
  return 3;
}

export function createWorld(seed) {
  const rand = mulberry32(seed);
  const harbor = { x: 130, y: 320, radius: 26 };
  const planets = PLANET_DEFS.map((def, i) => {
    const ring = ringFor(i);
    const angle = range(rand, 0, Math.PI * 2);
    const dist = ring === 1 ? range(rand, 190, 300)
      : ring === 2 ? range(rand, 360, 520)
      : range(rand, 560, 700);
    const x = Math.min(WORLD_WIDTH - 60, Math.max(210, harbor.x + Math.cos(angle) * dist));
    const y = Math.min(WORLD_HEIGHT - 60, Math.max(60, harbor.y + Math.sin(angle) * dist * 0.62));
    return {
      id: `planet-${i}`,
      kind: 'planet',
      name: def.name,
      color: def.color,
      note: def.note,
      flavor: pick(rand, FLAVORS),
      x, y,
      radius: range(rand, 22, 34),
      ring,
      value: 40 + ring * 45 + Math.floor(rand() * 30),
      scanned: false,
      consumed: false,
      signal: false,
    };
  });
  // Keep planets from overlapping each other or Harbor.
  for (let pass = 0; pass < 24; pass += 1) {
    let moved = false;
    for (const p of planets) {
      for (const q of planets) {
        if (p === q) continue;
        const dx = p.x - q.x;
        const dy = p.y - q.y;
        const d = Math.hypot(dx, dy);
        const min = p.radius + q.radius + 46;
        if (d < min && d > 0.01) {
          p.x += (dx / d) * (min - d) * 0.5;
          p.y += (dy / d) * (min - d) * 0.5;
          moved = true;
        }
      }
      const dh = Math.hypot(p.x - harbor.x, p.y - harbor.y);
      if (dh < 120) {
        p.x += ((p.x - harbor.x) / dh) * (120 - dh);
        p.y += ((p.y - harbor.y) / dh) * (120 - dh);
        moved = true;
      }
      p.x = Math.min(WORLD_WIDTH - 50, Math.max(200, p.x));
      p.y = Math.min(WORLD_HEIGHT - 50, Math.max(50, p.y));
    }
    if (!moved) break;
  }
  const comets = [0, 1, 2].map((i) => ({
    id: `comet-${i}`,
    kind: 'comet',
    name: `Ice vent ${['Alpha', 'Beta', 'Gamma'][i]}`,
    x: range(rand, 420, 900),
    y: range(rand, 80, 560),
    radius: 12,
    vx: range(rand, -4, 4),
    vy: range(rand, -3, 3),
  }));
  const derelict = {
    id: 'derelict',
    kind: 'derelict',
    name: 'Derelict “Marrow”',
    x: range(rand, 620, 860),
    y: range(rand, 90, 550),
    radius: 16,
    value: 150,
    scanned: false,
    consumed: false,
  };
  const cache = {
    id: 'cache',
    kind: 'cache',
    name: 'The Pale Cache',
    color: '#e8e4d2',
    note: 'a vault world the Marrow was guarding',
    flavor: 'a vault of pre-collapse star maps',
    x: range(rand, 700, 900),
    y: range(rand, 90, 550),
    radius: 20,
    ring: 4,
    value: 400,
    scanned: false,
    consumed: false,
    signal: false,
    hidden: true,
  };
  const stars = [];
  for (let i = 0; i < 190; i += 1) {
    stars.push({
      x: rand() * WORLD_WIDTH,
      y: rand() * WORLD_HEIGHT,
      r: range(rand, 0.5, 1.8),
      twinkle: range(rand, 0, Math.PI * 2),
    });
  }
  const nebulae = [
    { x: 720, y: 130, r: 210, color: 'rgba(90, 60, 140, 0.20)' },
    { x: 300, y: 520, r: 180, color: 'rgba(30, 90, 110, 0.20)' },
    { x: 860, y: 470, r: 160, color: 'rgba(140, 70, 60, 0.16)' },
  ];
  return {
    seed,
    harbor,
    planets,
    comets,
    derelict,
    cache,
    stars,
    nebulae,
    // The solar storm starts off-chart west and sweeps east.
    stormX: -90,
    stormSpeed: 5.5,
  };
}

// The farthest unscanned planet — where the alien signal appears.
export function farthestUnscanned(world) {
  let best = null;
  for (const p of world.planets) {
    if (p.scanned || p.consumed) continue;
    if (!best || p.ring > best.ring) best = p;
  }
  return best;
}
