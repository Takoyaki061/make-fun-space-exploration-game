// Seeded random numbers (mulberry32) so one seed always charts the same sky.
// The game re-rolls the seed each launch; screenshots pin a seed instead.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick one entry of an array with the seeded stream.
export function pick(rand, entries) {
  return entries[Math.floor(rand() * entries.length)];
}

// A number in [min, max) from the seeded stream.
export function range(rand, min, max) {
  return min + rand() * (max - min);
}
