// A tiny seeded RNG (mulberry32) so staged screenshots and the autopilot are
// reproducible: the same seed always deals the same weather and market.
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

/** Pick one of `items` with weights, drawing from `rand`. */
export function weightedPick(rand, items) {
  let total = 0;
  for (const [, w] of items) total += w;
  let roll = rand() * total;
  for (const [value, w] of items) {
    roll -= w;
    if (roll <= 0) return value;
  }
  return items[items.length - 1][0];
}
