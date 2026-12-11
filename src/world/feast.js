/** The long table, laid with a rich feast: cakes, burgers, doughnuts and more. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../core/utils.js';

export function feast(group, x0, y, z0) {
  const parts = new Map(); // colour -> geometries, merged into one mesh each
  const add = (color, geo, x, h, z, ry = 0) => {
    if (!parts.has(color)) parts.set(color, []);
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.rotateY(ry).translate(x0 + x, y + h, z0 + z);
    parts.get(color).push(g);
  };
  const r = mulberry32(8);
  const cyl = (rt, rb, h, seg = 20) => new THREE.CylinderGeometry(rt, rb, h, seg);
  const ball = (rad, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(rad, 14, 10).scale(sx, sy, sz);
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const plate = (x, z, rad) => add(0x8f86a8, cyl(rad, rad * 0.8, 0.018), x, 0.01, z);

  // a three-tier birthday cake with candles, in the middle
  plate(0, 0, 0.3);
  [[0.24, 0.02, 0.13], [0.18, 0.15, 0.12], [0.12, 0.27, 0.11]].forEach(([rad, base, h], tier) => {
    add(tier % 2 ? 0xfff0f4 : 0xf28ab2, cyl(rad, rad, h), 0, base + h / 2, 0);
    add(0x5a2a14, cyl(rad + 0.006, rad + 0.006, 0.022), 0, base + h - 0.004, 0);
    for (let i = 0; i < 10 - tier * 2; i++) {
      const a = (i / (10 - tier * 2)) * Math.PI * 2;
      add(0xd0101c, ball(0.022), Math.cos(a) * rad * 0.85, base + h + 0.015, Math.sin(a) * rad * 0.85);
    }
  });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    add(0x58b8ff, cyl(0.008, 0.008, 0.09, 6), Math.cos(a) * 0.05, 0.425, Math.sin(a) * 0.05);
    add(0xffd040, ball(0.014, 1, 1.7, 1), Math.cos(a) * 0.05, 0.49, Math.sin(a) * 0.05);
  }

  // burgers: bun, patty, cheese, lettuce, tomato, bun with sesame
  const burger = (x, z) => {
    plate(x, z, 0.14);
    add(0xd99a45, cyl(0.085, 0.078, 0.032), x, 0.035, z);
    add(0x4a2412, cyl(0.092, 0.092, 0.028), x, 0.065, z);
    add(0xffc21c, box(0.15, 0.008, 0.15), x, 0.083, z, r() * 1.5);
    add(0x5cb83a, cyl(0.1, 0.095, 0.012, 9), x, 0.093, z);
    add(0xd8301c, cyl(0.08, 0.08, 0.012), x, 0.105, z);
    add(0xd99a45, new THREE.SphereGeometry(0.09, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.75, 1), x, 0.11, z);
    for (let i = 0; i < 9; i++) {
      const a = r() * 6.3;
      const d = r() * 0.05;
      add(0xfdf0c0, ball(0.006), x + Math.cos(a) * d, 0.175 - d * 0.35, z + Math.sin(a) * d);
    }
  };

  // doughnuts with icing and sprinkles
  const doughnut = (x, h, z, icing) => {
    add(0xc8843a, new THREE.TorusGeometry(0.052, 0.027, 10, 22).rotateX(Math.PI / 2), x, h, z);
    add(icing, new THREE.TorusGeometry(0.052, 0.024, 10, 22).rotateX(Math.PI / 2).scale(1, 0.65, 1), x, h + 0.014, z);
    for (let i = 0; i < 12; i++) {
      const a = r() * 6.3;
      add([0xffffff, 0xffe030, 0x40c0ff, 0x70e060][i % 4], box(0.016, 0.004, 0.004), x + Math.cos(a) * 0.052, h + 0.032, z + Math.sin(a) * 0.052, r() * 3);
    }
  };

  const cupcake = (x, z, icing) => {
    add(0x8a4ac8, cyl(0.045, 0.033, 0.055, 12), x, 0.03, z);
    add(icing, ball(0.048, 1, 0.7, 1), x, 0.07, z);
    add(icing, ball(0.028, 1, 0.9, 1), x, 0.105, z);
    add(0xd0101c, ball(0.015), x, 0.135, z);
  };

  burger(-2.45, -0.28);
  burger(-2.2, 0.27);
  burger(1.45, -0.3);
  burger(2.55, 0.26);

  for (const [px, pz] of [[-1.55, 0], [1.95, 0.05]]) {
    plate(px, pz, 0.24);
    const icings = [0xff6fae, 0x5a2a14, 0xfff0f4, 0x6fd0e0, 0xff9a30];
    for (let i = 0; i < 5; i++) doughnut(px + Math.cos((i / 5) * 6.28) * 0.13, 0.05, pz + Math.sin((i / 5) * 6.28) * 0.13, icings[i]);
    doughnut(px, 0.1, pz, icings[0]);
  }

  [0xff6fae, 0xfff0f4, 0x6fd0e0, 0x5a2a14, 0xffd040].forEach((c, i) => cupcake(-0.75 + i * 0.05, i % 2 ? 0.3 : -0.3, c));
  [0xff6fae, 0xffd040, 0xfff0f4].forEach((c, i) => cupcake(2.85, -0.25 + i * 0.22, c));

  // a pizza
  add(0xd99a45, cyl(0.24, 0.24, 0.02, 28), 0.8, 0.02, 0.2);
  add(0xffc840, cyl(0.215, 0.215, 0.008, 28), 0.8, 0.034, 0.2);
  for (let i = 0; i < 11; i++) {
    const a = r() * 6.3;
    const d = Math.sqrt(r()) * 0.18;
    add(0xb81c14, cyl(0.03, 0.03, 0.008, 10), 0.8 + Math.cos(a) * d, 0.042, 0.2 + Math.sin(a) * d);
  }

  // a roast on its platter
  plate(-1.05, -0.02, 0.27);
  add(0xa85a1c, ball(0.13, 1.5, 0.8, 1), -1.05, 0.11, -0.02);
  for (const s of [-1, 1]) {
    add(0xb8661e, ball(0.055, 1.5, 0.9, 0.9), -0.89, 0.09, s * 0.095 - 0.02);
    add(0xf4ead0, cyl(0.012, 0.012, 0.08, 8).rotateZ(1.2), -0.8, 0.12, s * 0.11 - 0.02);
  }

  // fries and a fruit bowl
  add(0xd0101c, box(0.12, 0.1, 0.07), 0.55, 0.06, -0.27);
  for (let i = 0; i < 22; i++) add(0xffd24a, box(0.012, 0.1 + r() * 0.05, 0.012), 0.5 + r() * 0.1, 0.13, -0.29 + r() * 0.045, r() * 3);
  add(0xc89830, cyl(0.19, 0.1, 0.09), -2.9, 0.055, 0);
  for (let i = 0; i < 12; i++) add([0xd8301c, 0xff9a20, 0x7ac030, 0xffd830][i % 4], ball(0.055), -2.9 + (r() - 0.5) * 0.22, 0.12 + (i > 7 ? 0.07 : 0), (r() - 0.5) * 0.22);
  for (let i = 0; i < 16; i++) add(0x6a2a8a, ball(0.027), 1.1 + (r() - 0.5) * 0.14, 0.03 + (i > 10 ? 0.04 : 0), -0.2 + (r() - 0.5) * 0.12);

  // full glasses at each end
  for (const [gx, gz, c] of [[-1.9, -0.35, 0x9a1030], [-0.45, 0.38, 0xff9a20], [0.4, -0.38, 0x9a1030], [1.7, 0.38, 0xff9a20], [2.3, -0.36, 0x9a1030]]) {
    add(0xcfd8e8, cyl(0.03, 0.035, 0.006), gx, 0.004, gz);
    add(0xcfd8e8, cyl(0.006, 0.006, 0.07, 6), gx, 0.04, gz);
    add(c, cyl(0.036, 0.02, 0.07, 12), gx, 0.11, gz);
  }

  for (const [color, list] of parts) {
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.75, emissive: color, emissiveIntensity: 0.025 });
    group.add(new THREE.Mesh(mergeGeometries(list), mat));
  }
}
