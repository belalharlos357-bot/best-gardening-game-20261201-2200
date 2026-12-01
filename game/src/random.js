// Seeded RNG (mulberry32) so the simulation, the bot test and the staged
// screenshot scenes all replay identically from a seed.

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return {
    next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range(lo, hi) {
      return lo + this.next() * (hi - lo);
    },
    int(lo, hi) {
      return lo + Math.floor(this.next() * (hi - lo + 1));
    },
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
    chance(p) {
      return this.next() < p;
    },
    // Weighted pick from parallel arrays of values and weights.
    weighted(values, weights) {
      let total = 0;
      for (const w of weights) total += w;
      let r = this.next() * total;
      for (let i = 0; i < values.length; i++) {
        r -= weights[i];
        if (r <= 0) return values[i];
      }
      return values[values.length - 1];
    },
  };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function dist(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}
