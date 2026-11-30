// A small seeded random number generator (mulberry32) plus helpers. The same seed grows the
// same valley, which is what makes the screenshot scenes repeatable.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A tiny helper wrapper: ranges, picks, shuffles, all driven by one mulberry32 stream. */
export class Rng {
  constructor(seed) {
    this.next = createRandom(seed);
  }
  /** Float in [0, 1). */
  f() { return this.next(); }
  /** Float in [lo, hi). */
  range(lo, hi) { return lo + this.next() * (hi - lo); }
  /** Integer in [lo, hi] inclusive. */
  int(lo, hi) { return lo + Math.floor(this.next() * (hi - lo + 1)); }
  /** True with probability p. */
  chance(p) { return this.next() < p; }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(this.next() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
}

/** Deterministic 2D value noise: a coarse random grid, bilinearly interpolated, a few octaves. */
export function makeNoise(rng, size = 18) {
  const grids = [];
  for (let octave = 0; octave < 3; octave += 1) {
    const n = size * (octave + 1);
    const grid = new Float32Array(n * n);
    for (let i = 0; i < grid.length; i += 1) grid[i] = rng.f();
    grids.push({ n, grid });
  }
  function sample(grid, n, x, y) {
    const xi = Math.floor(x); const yi = Math.floor(y);
    const xf = x - xi; const yf = y - yi;
    const sx = xf * xf * (3 - 2 * xf); const sy = yf * yf * (3 - 2 * yf);
    const x0 = ((xi % n) + n) % n; const y0 = ((yi % n) + n) % n;
    const x1 = (x0 + 1) % n; const y1 = (y0 + 1) % n;
    const a = grid[y0 * n + x0]; const b = grid[y0 * n + x1];
    const c = grid[y1 * n + x0]; const d = grid[y1 * n + x1];
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }
  return function noise(x, y) {
    let value = 0; let amp = 0.55; let total = 0;
    for (let octave = 0; octave < 3; octave += 1) {
      const { n, grid } = grids[octave];
      const scale = n / 72;
      value += sample(grid, n, x * scale, y * scale) * amp;
      total += amp; amp *= 0.5;
    }
    return value / total;
  };
}
