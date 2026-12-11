/**
 * Hand-rolled collision: vertical walls as AABBs (with a height range),
 * walkable floors as rectangles or ramps. Circle-vs-box with wall sliding.
 */
export class Collision {
  constructor() {
    this.boxes = [];
    this.floors = [];
  }

  addBox(x0, x1, z0, z1, y0, y1, opaque = true) {
    const b = { x0, x1, z0, z1, y0, y1, opaque, on: true };
    this.boxes.push(b);
    return b;
  }

  addFloor(x0, x1, z0, z1, y) {
    this.floors.push({ x0, x1, z0, z1, y });
  }

  /** Height goes from ya (at za) to yb (at zb). */
  addRamp(x0, x1, za, ya, zb, yb) {
    this.floors.push({ x0, x1, z0: Math.min(za, zb), z1: Math.max(za, zb), ramp: { za, ya, zb, yb } });
  }

  floorY(f, z) {
    if (!f.ramp) return f.y;
    const { za, ya, zb, yb } = f.ramp;
    const t = Math.min(1, Math.max(0, (z - za) / (zb - za)));
    return ya + (yb - ya) * t;
  }

  /** The floor under (x,z) closest to the current height, within a step. */
  ground(x, z, y, step = 0.55) {
    let best = null;
    for (const f of this.floors) {
      if (x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1) continue;
      const fy = this.floorY(f, z);
      if (Math.abs(fy - y) <= step && (best === null || fy > best)) best = fy;
    }
    return best;
  }

  /** Pushes the circle at pos out of every overlapping box. */
  resolve(pos, radius, height = 1.7) {
    for (let pass = 0; pass < 3; pass++) {
      let moved = false;
      for (const b of this.boxes) {
        if (!b.on || pos.y + height < b.y0 || pos.y + 0.3 > b.y1) continue;
        const cx = Math.max(b.x0, Math.min(pos.x, b.x1));
        const cz = Math.max(b.z0, Math.min(pos.z, b.z1));
        const dx = pos.x - cx;
        const dz = pos.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= radius * radius) continue;
        moved = true;
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2);
          pos.x = cx + (dx / d) * radius;
          pos.z = cz + (dz / d) * radius;
        } else {
          // centre is inside the box: leave by the nearest side
          const sides = [pos.x - b.x0, b.x1 - pos.x, pos.z - b.z0, b.z1 - pos.z];
          const i = sides.indexOf(Math.min(...sides));
          if (i === 0) pos.x = b.x0 - radius;
          else if (i === 1) pos.x = b.x1 + radius;
          else if (i === 2) pos.z = b.z0 - radius;
          else pos.z = b.z1 + radius;
        }
      }
      if (!moved) break;
    }
  }

  /** How far a ray travels before hitting any wall, furniture or the floor. */
  rayDistance(o, d, max = 20, floorY = null) {
    let best = max;
    if (floorY !== null && d.y < -0.01) best = Math.min(best, (floorY - o.y) / d.y);
    for (const b of this.boxes) {
      if (!b.on) continue;
      let t0 = 0;
      let t1 = best;
      for (const [p, v, lo, hi] of [
        [o.x, d.x, b.x0, b.x1],
        [o.y, d.y, b.y0, b.y1],
        [o.z, d.z, b.z0, b.z1],
      ]) {
        if (Math.abs(v) < 1e-9) {
          if (p < lo || p > hi) t0 = Infinity;
          continue;
        }
        let n = (lo - p) / v;
        let f = (hi - p) / v;
        if (n > f) [n, f] = [f, n];
        if (n > t0) t0 = n;
        if (f < t1) t1 = f;
      }
      if (t0 <= t1 && t0 > 0) best = t0;
    }
    return best;
  }

  /** Is the straight line a->b free of opaque boxes? (points carry eye height) */
  lineOfSight(a, b, skipDoors = false) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    for (const box of this.boxes) {
      if (!box.on || !box.opaque || (skipDoors && box.door)) continue;
      let t0 = 0.001;
      let t1 = 0.999;
      let hit = true;
      for (const [o, d, lo, hi] of [
        [a.x, dx, box.x0, box.x1],
        [a.y, dy, box.y0, box.y1],
        [a.z, dz, box.z0, box.z1],
      ]) {
        if (Math.abs(d) < 1e-9) {
          if (o < lo || o > hi) {
            hit = false;
            break;
          }
          continue;
        }
        let n = (lo - o) / d;
        let f = (hi - o) / d;
        if (n > f) [n, f] = [f, n];
        if (n > t0) t0 = n;
        if (f < t1) t1 = f;
        if (t0 > t1) {
          hit = false;
          break;
        }
      }
      if (hit) return false;
    }
    return true;
  }
}
