/** Furniture made of simple shapes. Everything is placed around (x, floorY, z) facing +Z, then rotated by ry. */
import { M } from './materials.js';
import { shell, doors } from './openables.js';
import { rand } from '../core/utils.js';
import { candle } from './decor.js';

export class Prop {
  constructor(mansion, roomId, x, z, ry = 0, yOff = 0) {
    this.m = mansion;
    this.roomId = roomId;
    this.room = mansion.rooms[roomId];
    this.b = this.room.b;
    this.x = x;
    this.z = z;
    this.y = this.room.y0 + yOff;
    this.ry = ry;
    this.cos = Math.cos(ry);
    this.sin = Math.sin(ry);
  }

  at(lx, ly, lz) {
    return [this.x + lx * this.cos + lz * this.sin, this.y + ly, this.z - lx * this.sin + lz * this.cos];
  }

  box(mat, w, h, d, lx, ly, lz, ry = 0, rx = 0, rz = 0) {
    this.b.box(mat, w, h, d, ...this.at(lx, ly, lz), this.ry + ry, rx, rz);
    return this;
  }

  cyl(mat, rt, rb, h, lx, ly, lz, opts = {}) {
    this.b.cyl(mat, rt, rb, h, ...this.at(lx, ly, lz), { ...opts, ry: this.ry + (opts.ry || 0) });
    return this;
  }

  sphere(mat, r, lx, ly, lz, sx, sy, sz) {
    this.b.sphere(mat, r, ...this.at(lx, ly, lz), sx, sy, sz);
    return this;
  }

  /** Collider for the footprint w x d (rotations in 90 degree steps). */
  solid(w, d, h = 1, lx = 0, lz = 0) {
    const [x, , z] = this.at(lx, 0, lz);
    const turned = Math.abs(this.sin) > 0.7;
    const hw = (turned ? d : w) / 2;
    const hd = (turned ? w : d) / 2;
    this.m.solid(x - hw, x + hw, z - hd, z + hd, this.y, this.y + h, h > 1.7);
    return this;
  }
}

/** A turned, tapered leg with gilt rings. */
function leg(p, x, z, h, r = 0.04, mat = M.wood()) {
  p.cyl(mat, r * 0.75, r * 0.4, h * 0.62, x, h * 0.31, z, { seg: 10 });
  p.sphere(mat, r * 1.5, x, h * 0.68, z, 1, 1.3, 1);
  p.cyl(mat, r, r * 0.75, h * 0.32, x, h * 0.84, z, { seg: 10 });
  p.cyl(M.brass(), r * 1.05, r * 1.05, 0.018, x, h * 0.58, z, { seg: 10 });
  p.sphere(M.brass(), r * 0.8, x, 0.025, z, 1, 0.8, 1);
}

export function table(p, w = 1.4, d = 0.9, h = 0.76, mat = M.wood()) {
  p.box(mat, w, 0.06, d, 0, h - 0.03, 0);
  p.box(mat, w - 0.14, 0.09, d - 0.14, 0, h - 0.1, 0);
  // gilt edge and a carved drop on every side
  for (const s of [-1, 1]) {
    p.box(M.brass(), w + 0.015, 0.016, 0.016, 0, h - 0.052, s * (d / 2));
    p.box(M.brass(), 0.016, 0.016, d + 0.015, s * (w / 2), h - 0.052, 0);
    p.sphere(M.brass(), 0.035, 0, h - 0.13, s * (d / 2 - 0.07), 2.4, 0.8, 0.3);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) leg(p, sx * (w / 2 - 0.09), sz * (d / 2 - 0.09), h - 0.06, 0.038, mat);
  p.solid(w, d, h);
}

export function chair(p, tipped = false) {
  const mat = M.wood();
  if (tipped) {
    p.box(M.velvet(), 0.44, 0.46, 0.07, 0, 0.24, 0, 0, 0.1);
    p.box(mat, 0.46, 0.05, 0.6, 0, 0.03, -0.34);
    p.box(mat, 0.05, 0.4, 0.05, -0.2, 0.22, 0.25, 0, 1.2);
    p.box(mat, 0.05, 0.4, 0.05, 0.2, 0.22, 0.25, 0, 1.2);
    p.sphere(M.brass(), 0.07, 0, 0.5, 0.03, 1.4, 1, 0.5);
    return;
  }
  p.box(mat, 0.5, 0.06, 0.48, 0, 0.45, 0);
  p.box(M.velvet(), 0.43, 0.06, 0.41, 0, 0.5, 0.01);
  for (const sx of [-1, 1]) {
    leg(p, sx * 0.2, 0.19, 0.44, 0.028);
    p.box(mat, 0.055, 1.14, 0.055, sx * 0.21, 0.57, -0.21);
    p.sphere(M.brass(), 0.038, sx * 0.21, 1.17, -0.21, 1, 1.4, 1);
  }
  // high padded back with a carved crest
  p.box(M.velvet(), 0.34, 0.46, 0.05, 0, 0.82, -0.205);
  p.box(mat, 0.42, 0.07, 0.05, 0, 1.09, -0.21);
  p.box(M.brass(), 0.36, 0.014, 0.056, 0, 1.055, -0.21);
  p.sphere(M.brass(), 0.06, 0, 1.15, -0.21, 1.5, 1, 0.4);
  p.solid(0.46, 0.44, 0.9);
}

export function sofa(p, w = 2.3, cloth = M.velvet()) {
  p.box(M.wood(), w, 0.14, 0.9, 0, 0.19, 0);
  p.box(M.brass(), w + 0.02, 0.025, 0.02, 0, 0.245, 0.45);
  p.box(cloth, w - 0.3, 0.2, 0.78, 0, 0.36, 0.04);
  for (let i = -1; i <= 1; i++) p.box(cloth, (w - 0.34) / 3, 0.12, 0.7, (i * (w - 0.32)) / 3, 0.5, 0.07, rand(-0.02, 0.02));
  p.box(cloth, w - 0.3, 0.62, 0.22, 0, 0.74, -0.33, 0, -0.1);
  // deep buttoning
  for (let i = 0; i < 12; i++) {
    const x = -(w - 0.6) / 2 + (i % 6) * ((w - 0.6) / 5) + (i > 5 ? (w - 0.6) / 12 : 0);
    p.sphere(M.brass(), 0.017, Math.min(x, (w - 0.5) / 2), i > 5 ? 0.9 : 0.72, i > 5 ? -0.232 : -0.215);
  }
  // a camel-back crest in gilded wood
  p.sphere(cloth, 0.2, 0, 1.03, -0.36, (w * 0.8) / 0.4, 0.75, 0.55);
  p.sphere(M.brass(), 0.06, 0, 1.19, -0.36, 1.8, 1, 0.5);
  for (const s of [-1, 1]) {
    p.box(cloth, 0.2, 0.34, 0.88, s * (w / 2 - 0.1), 0.54, 0);
    p.cyl(cloth, 0.12, 0.12, 0.9, s * (w / 2 - 0.1), 0.72, 0, { seg: 12, rx: Math.PI / 2 });
    p.sphere(M.brass(), 0.07, s * (w / 2 - 0.1), 0.72, 0.46, 1, 1, 0.4);
    for (const t of [-1, 1]) leg(p, s * (w / 2 - 0.1), t * 0.36, 0.13, 0.04);
  }
  p.solid(w, 0.9, 0.9);
}

export function bookshelf(p, w = 2, h = 2.7, d = 0.38) {
  const mat = M.wood();
  p.box(mat, w, h, 0.04, 0, h / 2, -d / 2 + 0.02);
  for (const s of [-1, 1]) p.box(mat, 0.07, h, d, s * (w / 2 - 0.035), h / 2, 0);
  const levels = 5;
  for (let i = 0; i <= levels; i++) p.box(mat, w - 0.1, 0.045, d, 0, 0.1 + i * ((h - 0.14) / levels), 0);
  for (let i = 0; i < levels; i++) {
    const y = 0.1 + i * ((h - 0.14) / levels);
    const bh = (h - 0.14) / levels - 0.08;
    // a few shelves have gaps where things were taken
    const bw = i === 2 ? (w - 0.16) * 0.64 : w - 0.16;
    p.box(M.books(), bw, bh, d - 0.12, i === 2 ? -(w - 0.16 - bw) / 2 : 0, y + bh / 2 + 0.025, -0.02);
  }
  p.box(mat, w + 0.08, 0.1, d + 0.06, 0, h + 0.03, 0);
  p.box(M.brass(), w + 0.09, 0.018, d + 0.07, 0, h - 0.02, 0);
  p.sphere(M.brass(), 0.11, 0, h + 0.12, d / 2 - 0.02, 2.4, 0.8, 0.3);
  for (const side of [-1, 1]) p.sphere(M.brass(), 0.05, side * (w / 2), h + 0.14, d / 2 - 0.02, 1, 1.5, 1);
  p.solid(w, d, h);
}

export function bed(p, w = 1.1, len = 2) {
  const mat = M.wood();
  for (const s of [-1, 1]) {
    p.box(mat, 0.07, 0.5, len, s * (w / 2), 0.36, 0);
    for (const t of [-1, 1]) {
      p.box(mat, 0.09, t < 0 ? 1.2 : 0.8, 0.09, s * (w / 2), t < 0 ? 0.6 : 0.4, t * (len / 2));
      p.sphere(M.brass(), 0.062, s * (w / 2), t < 0 ? 1.25 : 0.85, t * (len / 2), 1, 1.3, 1);
    }
  }
  p.box(mat, w, 0.5, 0.05, 0, 0.85, -len / 2);
  p.box(mat, w, 0.3, 0.05, 0, 0.55, len / 2);
  p.box(M.sheet(), w - 0.04, 0.2, len - 0.06, 0, 0.5, 0);
  p.box(M.fabricDark(), w + 0.06, 0.06, len * 0.62, 0, 0.63, len * 0.17);
  p.box(M.fabricDark(), 0.04, 0.3, len * 0.62, w / 2 + 0.04, 0.48, len * 0.17);
  p.box(M.sheet(), w * 0.7, 0.12, 0.34, 0, 0.66, -len / 2 + 0.28, 0.08);
  p.solid(w, len, 0.75);
}

export function fireplace(p) {
  const brick = M.brick();
  p.box(brick, 0.45, 1.25, 0.55, -0.9, 0.625, 0.27);
  p.box(brick, 0.45, 1.25, 0.55, 0.9, 0.625, 0.27);
  p.box(brick, 2.25, 0.4, 0.55, 0, 1.45, 0.27);
  p.box(brick, 1.5, 2.2, 0.4, 0, 2.7, 0.2);
  p.box(M.black(), 1.4, 1.25, 0.04, 0, 0.62, 0.03);
  p.box(M.wood(), 2.55, 0.1, 0.72, 0, 1.69, 0.33);
  p.box(M.stone(), 2.3, 0.07, 0.95, 0, 0.035, 0.45);
  for (const [x, a] of [[-0.2, 0.3], [0.15, -0.45], [0, 0.05]]) p.cyl(M.wood(), 0.07, 0.07, 0.85, x, 0.15, 0.3, { seg: 8, rz: Math.PI / 2, ry: a });
  for (let i = -3; i <= 3; i++) p.cyl(M.metal(), 0.012, 0.012, 0.26, i * 0.16, 0.2, 0.55, { seg: 5 });
  p.solid(2.3, 0.62, 1.8, 0, 0.3);
}

export function clock(p) {
  const mat = M.wood();
  p.box(mat, 0.62, 0.42, 0.36, 0, 0.21, 0);
  p.box(mat, 0.46, 1.25, 0.28, 0, 1.04, 0);
  p.box(M.black(), 0.24, 0.92, 0.02, 0, 1.04, 0.142);
  p.box(mat, 0.62, 0.62, 0.36, 0, 1.97, 0);
  p.box(mat, 0.72, 0.08, 0.42, 0, 2.32, 0);
  p.box(M.brass(), 0.73, 0.02, 0.43, 0, 2.27, 0);
  for (const side of [-1, 1]) p.sphere(M.brass(), 0.05, side * 0.3, 2.42, 0.14, 1, 1.6, 1);
  p.cyl(M.bone(), 0.21, 0.21, 0.02, 0, 1.97, 0.19, { seg: 24, rx: Math.PI / 2 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    p.box(M.black(), 0.012, 0.035, 0.006, Math.sin(a) * 0.17, 1.97 + Math.cos(a) * 0.17, 0.202, 0, 0, -a);
  }
  // stopped at 3:07
  p.box(M.black(), 0.018, 0.11, 0.008, 0.052, 1.97, 0.208, 0, 0, -Math.PI / 2);
  p.box(M.black(), 0.012, 0.16, 0.008, 0.05, 1.912, 0.21, 0, 0, -2.45);
  p.solid(0.65, 0.4, 2.4);
}

export function crate(p, s = 0.6) {
  p.box(M.oldWood(), s, s, s, 0, s / 2, 0);
  for (const a of [-1, 1]) {
    p.box(M.wood(), s + 0.03, 0.06, s + 0.03, 0, s / 2 + a * (s / 2 - 0.06), 0);
  }
  p.box(M.wood(), 0.06, s * 1.28, 0.02, 0, s / 2, s / 2 + 0.012, 0, 0, 0.78);
  p.solid(s, s, s);
}

export function barrel(p) {
  p.cyl(M.oldWood(), 0.3, 0.3, 0.9, 0, 0.45, 0, { seg: 14 });
  for (const y of [0.12, 0.45, 0.78]) p.cyl(M.metal(), 0.312, 0.312, 0.05, 0, y, 0, { seg: 14 });
  p.solid(0.62, 0.62, 0.9);
}

export function boards(p, n = 5) {
  for (let i = 0; i < n; i++) p.box(M.oldWood(), rand(0.5, 1.2), 0.035, 0.12, rand(-0.5, 0.5), 0.02 + i * 0.008, rand(-0.4, 0.4), rand(6));
}

/** A great bed with four carved posts and a torn canopy. Head towards local -Z. */
export function fourPoster(p, w = 2.2, len = 2.6) {
  const wood = M.wood();
  const cloth = M.velvet();
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      p.cyl(wood, 0.055, 0.07, 2.7, sx * (w / 2), 1.35, sz * (len / 2), { seg: 10 });
      p.sphere(M.brass(), 0.08, sx * (w / 2), 2.76, sz * (len / 2));
    }
    p.box(wood, 0.09, 0.4, len, sx * (w / 2), 0.4, 0);
    p.box(wood, 0.08, 0.1, len, sx * (w / 2), 2.62, 0);
    p.box(cloth, 0.04, 0.34, len, sx * (w / 2 + 0.02), 2.42, 0);
    // tied-back drapes, hanging in shreds
    for (let i = 0; i < 4; i++) p.box(cloth, 0.09, 2.1 - rand(0.7), 0.05, sx * (w / 2 - 0.02), 1.55, -len / 2 + 0.1 + i * 0.085);
  }
  for (const sz of [-1, 1]) {
    p.box(wood, w, 0.1, 0.08, 0, 2.62, sz * (len / 2));
    p.box(cloth, w, 0.34, 0.04, 0, 2.42, sz * (len / 2 + 0.02));
  }
  p.box(cloth, w, 0.02, len, 0, 2.66, 0);
  p.box(wood, w, 1.1, 0.07, 0, 0.9, -len / 2);
  p.box(wood, w, 0.45, 0.07, 0, 0.45, len / 2);
  p.box(M.sheet(), w - 0.1, 0.24, len - 0.1, 0, 0.58, 0);
  p.box(cloth, w + 0.02, 0.08, len * 0.64, 0, 0.73, len * 0.16);
  for (const sx of [-1, 1]) {
    p.box(cloth, 0.05, 0.42, len * 0.64, sx * (w / 2 + 0.01), 0.52, len * 0.16);
    p.box(M.sheet(), w * 0.34, 0.16, 0.46, sx * w * 0.22, 0.78, -len / 2 + 0.38, sx * 0.1);
  }
  // somebody is still lying under the covers
  p.sphere(cloth, 0.22, -w * 0.2, 0.7, 0.05, 1, 0.55, 3.2);
  p.sphere(cloth, 0.17, -w * 0.2, 0.74, -0.7, 1, 0.8, 1);
  p.solid(w + 0.1, len + 0.1, 0.9);
}

export function wardrobe(p, w = 1.8) {
  const wood = M.wood();
  shell(p, wood, w, 2.7, 0.68);
  p.box(wood, w + 0.14, 0.12, 0.76, 0, 2.76, 0);
  p.box(wood, w + 0.06, 0.12, 0.72, 0, 0.06, 0);
  // what is hanging in there
  p.cyl(M.brass(), 0.014, 0.014, w - 0.1, 0, 2.3, -0.05, { seg: 8, rz: Math.PI / 2 });
  for (let i = 0; i < 6; i++) {
    const x = -w / 2 + 0.22 + (i * (w - 0.44)) / 5;
    p.box(i % 3 ? M.velvet() : M.fabricDark(), 0.12, 1.25 + (i % 2) * 0.3, 0.38, x, 1.6 - (i % 2) * 0.15, -0.06);
  }
  p.box(M.oldWood(), w - 0.08, 0.04, 0.6, 0, 0.42, 0);
  const door = doors(p, 0.36, [-1, 1].map((s) => ({ x0: s < 0 ? -w / 2 + 0.04 : 0, x1: s < 0 ? 0 : w / 2 - 0.04, y: 1.38, h: 2.52, hinge: s, mat: M.oldWood() })));
  p.solid(w, 0.7, 2.8);
  return door;
}

export function vanity(p) {
  const wood = M.wood();
  p.box(wood, 1.4, 0.05, 0.55, 0, 0.76, 0);
  for (const s of [-1, 1]) {
    p.box(wood, 0.38, 0.5, 0.5, s * 0.48, 0.5, 0);
    for (const x of [-1, 1]) p.cyl(wood, 0.025, 0.018, 0.25, s * 0.48 + x * 0.15, 0.125, 0.18, { seg: 6 });
    p.sphere(M.brass(), 0.02, s * 0.48, 0.55, 0.27);
  }
  // a tall mirror gone black with age
  p.cyl(M.black(), 0.42, 0.42, 0.02, 0, 1.42, -0.24, { seg: 28, rx: Math.PI / 2 });
  p.cyl(M.brass(), 0.47, 0.47, 0.012, 0, 1.42, -0.252, { seg: 28, rx: Math.PI / 2 });
  p.cyl(M.porcelain(), 0.04, 0.055, 0.16, -0.5, 0.86, 0, { seg: 10 });
  p.cyl(M.red(), 0.03, 0.03, 0.1, 0.42, 0.84, 0.1, { seg: 8 });
  p.box(M.bone(), 0.18, 0.02, 0.05, 0.12, 0.8, 0.12, 0.5);
  p.solid(1.4, 0.55, 0.8);
}

/** A claw-foot bath, filled with something dark. */
export function bathtub(p, shell = M.porcelain(), s = 1) {
  const w = 1.9 * s;
  const d = 0.95 * s;
  p.box(shell, w - 0.2, 0.1, d - 0.2, 0, 0.2, 0);
  for (const z of [-1, 1]) {
    p.box(shell, w - 0.1, 0.5, 0.08, 0, 0.44, z * (d / 2 - 0.08));
    p.cyl(shell, 0.055, 0.055, w - 0.08, 0, 0.7, z * (d / 2 - 0.07), { seg: 10, rz: Math.PI / 2 });
  }
  for (const x of [-1, 1]) {
    p.box(shell, 0.08, 0.5, d - 0.16, x * (w / 2 - 0.08), 0.44, 0);
    p.cyl(shell, 0.055, 0.055, d - 0.1, x * (w / 2 - 0.07), 0.7, 0, { seg: 10, rx: Math.PI / 2 });
    for (const z of [-1, 1]) p.sphere(M.brass(), 0.075, x * (w / 2 - 0.22), 0.09, z * (d / 2 - 0.2), 1, 1.2, 1);
  }
  p.box(M.bloodWater(), w - 0.18, 0.012, d - 0.18, 0, 0.6, 0);
  // brass taps, and a hand that should not be there
  p.cyl(M.brass(), 0.02, 0.02, 0.32, -w / 2 + 0.06, 0.86, 0, { seg: 6 });
  p.box(M.brass(), 0.2, 0.03, 0.03, -w / 2 + 0.14, 1.0, 0);
  for (let i = 0; i < 4; i++) p.cyl(M.skin(), 0.012, 0.015, 0.13, w * 0.18 + i * 0.035, 0.7, d / 2 - 0.07, { seg: 5, rx: 0.9 });
  p.solid(w, d, 0.75);
}

export function toilet(p) {
  const white = M.porcelain();
  p.cyl(white, 0.2, 0.14, 0.4, 0, 0.2, 0.08, { seg: 16 });
  p.cyl(white, 0.22, 0.22, 0.05, 0, 0.43, 0.08, { seg: 16 });
  p.cyl(M.black(), 0.15, 0.15, 0.052, 0, 0.432, 0.08, { seg: 16 });
  p.box(white, 0.46, 0.4, 0.18, 0, 0.74, -0.2);
  p.solid(0.46, 0.6, 0.9);
}

export function basin(p) {
  const white = M.porcelain();
  p.cyl(white, 0.07, 0.13, 0.78, 0, 0.39, 0, { seg: 12 });
  p.cyl(white, 0.3, 0.2, 0.14, 0, 0.84, 0.04, { seg: 18 });
  p.cyl(M.bloodWater(), 0.25, 0.25, 0.01, 0, 0.912, 0.04, { seg: 18 });
  p.cyl(M.brass(), 0.015, 0.015, 0.18, 0, 1, -0.2, { seg: 6 });
  p.box(M.brass(), 0.03, 0.03, 0.14, 0, 1.09, -0.14);
  p.box(M.brass(), 0.68, 1.06, 0.03, 0, 1.72, -0.34);
  p.box(M.black(), 0.58, 0.96, 0.035, 0, 1.72, -0.335);
  p.solid(0.6, 0.55, 0.95);
}

export function candelabra(m, room, x, y, z, intensity = 3) {
  const b = m.rooms[room].b;
  b.cyl(M.brass(), 0.09, 0.12, 0.03, x, y + 0.015, z);
  b.cyl(M.brass(), 0.016, 0.024, 0.34, x, y + 0.18, z, { seg: 8 });
  b.box(M.brass(), 0.46, 0.022, 0.022, x, y + 0.33, z);
  for (const dx of [-0.22, 0, 0.22]) candle(b, m.rooms[room].group, m.lights, { x: x + dx, y: y + (dx ? 0.34 : 0.36), z, room, holder: false, height: 0.16, light: dx === 0, intensity });
}
