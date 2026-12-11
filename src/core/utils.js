export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
/** Frame-rate independent smoothing. */
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
export const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const randRange = ([a, b]) => rand(a, b);
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const chance = (p) => Math.random() < p;
export const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
/** Smallest signed difference between two angles. */
export const angleDelta = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/** Seeded random, so procedural textures look the same every run. */
export function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Tiny timer list driven by the game clock (pauses with the game). */
export class Timers {
  constructor() {
    this.list = [];
  }
  after(seconds, fn) {
    const t = { left: seconds, fn };
    this.list.push(t);
    return t;
  }
  /** Calls fn(progress 0..1) each frame for `seconds`. */
  tween(seconds, fn, done) {
    const t = { left: seconds, total: seconds, each: fn, fn: done };
    this.list.push(t);
    return t;
  }
  update(dt) {
    for (let i = 0; i < this.list.length; i++) {
      const t = this.list[i];
      t.left -= dt;
      if (t.each) t.each(clamp(1 - t.left / t.total, 0, 1), dt);
      if (t.left <= 0) {
        this.list.splice(i--, 1);
        t.fn?.();
      }
    }
  }
  clear() {
    this.list.length = 0;
  }
}
