/**
 * Her house seen from outside: brick wings, two turrets, a porch with the door
 * hanging open, lamplit windows, and lanterns and fireflies along the path.
 * The front of the wall stands at z = -2, facing the gate.
 */
import * as THREE from 'three';
import { Builder } from './builder.js';
import { M } from './materials.js';
import { decals } from './textures.js';
import { toTexture } from './outdoors.js';
import { mulberry32 } from '../core/utils.js';

const paint = (w, h, fn) => {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  fn(c.getContext('2d'), w, h);
  return toTexture(c);
};

/** A lit pane: lamplight, glazing bars, curtains, and sometimes someone standing there. */
function pane(inner, outer, figure) {
  return paint(128, 192, (g, w, h) => {
    const light = g.createRadialGradient(w / 2, h * 0.6, 6, w / 2, h * 0.55, h * 0.7);
    light.addColorStop(0, inner);
    light.addColorStop(1, outer);
    g.fillStyle = light;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(30,4,6,0.75)';
    for (const [x, dir] of [[0, 1], [w, -1]]) {
      g.beginPath();
      g.moveTo(x, 0);
      g.quadraticCurveTo(x + dir * 44, h * 0.3, x + dir * 14, h * 0.62);
      g.lineTo(x + dir * 26, h);
      g.lineTo(x, h);
      g.fill();
    }
    if (figure) {
      // her, watching you leave
      g.fillStyle = '#0a0204';
      g.beginPath();
      g.ellipse(w / 2, h * 0.42, 15, 20, 0, 0, 7);
      g.fill();
      g.beginPath();
      g.moveTo(w / 2 - 19, h * 0.38);
      g.quadraticCurveTo(w / 2 - 46, h * 0.8, w / 2 - 34, h);
      g.lineTo(w / 2 + 34, h);
      g.quadraticCurveTo(w / 2 + 46, h * 0.8, w / 2 + 19, h * 0.38);
      g.fill();
      g.fillStyle = '#ff3020';
      for (const x of [-6, 6]) g.fillRect(w / 2 + x - 2, h * 0.41, 4, 3);
    }
    g.strokeStyle = '#120a08';
    g.lineWidth = 7;
    g.strokeRect(0, 0, w, h);
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(w / 2, 0);
    g.lineTo(w / 2, h);
    for (const y of [h * 0.28, h * 0.64]) {
      g.moveTo(0, y);
      g.lineTo(w, y);
    }
    g.stroke();
  });
}

export function buildFacade(group) {
  const r = mulberry32(5);
  const b = new Builder();
  const brick = M.brick();
  const stone = M.stone();
  const wood = M.wood();
  const slate = new THREE.MeshLambertMaterial({ color: 0x1d1a2c, emissive: 0x07060c, flatShading: true });
  const mesh = (geo, mat, x, y, z, ry = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    group.add(m);
    return m;
  };
  const glow = (x, y, z, color, size, opacity) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: decals.glow(), color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.position.set(x, y, z);
    s.scale.setScalar(size);
    group.add(s);
    return s;
  };

  // the body of the house, with stone courses and a footing
  b.box(brick, 18, 8.4, 1, 0, 4.2, -2.5);
  b.box(stone, 18.3, 0.6, 1.2, 0, 0.3, -2.5);
  for (const y of [4.1, 8.4]) b.box(stone, 18.3, 0.24, 1.18, 0, y, -2.5);
  for (const x of [-3.4, 3.4]) b.box(stone, 0.45, 8.4, 1.12, x, 4.2, -2.5);

  // steep gables, each with a stone finial
  for (const [x, w, h] of [[-6.2, 5.2, 3.2], [0, 6.8, 4.6], [6.2, 5.2, 3.2]]) {
    const roof = mesh(new THREE.ConeGeometry(w * 0.72, h, 4), slate, x, 8.5 + h / 2, -2.7, Math.PI / 4);
    roof.scale.z = 0.35;
    b.sphere(stone, 0.16, x, 8.6 + h, -2.2);
  }
  for (const x of [-4.2, 4.2]) {
    b.box(brick, 0.7, 2.6, 0.7, x, 10.2, -2.9);
    b.box(stone, 0.9, 0.18, 0.9, x, 11.55, -2.9);
  }

  // a round turret at each corner
  for (const s of [-1, 1]) {
    mesh(new THREE.CylinderGeometry(1.35, 1.5, 10.4, 12), brick, s * 9.2, 5.2, -2.7);
    for (const y of [4.1, 8.4, 10.4]) mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.24, 12), stone, s * 9.2, y, -2.7);
    mesh(new THREE.ConeGeometry(1.85, 4.2, 12), slate, s * 9.2, 12.6, -2.7);
    b.sphere(stone, 0.15, s * 9.2, 14.8, -2.7);
  }

  // windows: amber below, a few dark, and one red one with her in it
  const amber = new THREE.MeshBasicMaterial({ map: pane('#ffd27a', '#8a3a10'), fog: false });
  const red = new THREE.MeshBasicMaterial({ map: pane('#ff5040', '#3a0408', true), fog: false });
  const dark = new THREE.MeshBasicMaterial({ map: pane('#26304e', '#080a16') });
  const window = (x, y, z, w, h, mat, halo) => {
    mesh(new THREE.PlaneGeometry(w, h), mat, x, y, z);
    b.box(stone, w + 0.34, 0.16, 0.26, x, y - h / 2 - 0.06, z);
    b.box(stone, w + 0.28, 0.2, 0.18, x, y + h / 2 + 0.08, z);
    for (const s of [-1, 1]) b.box(stone, 0.12, h, 0.12, x + s * (w / 2 + 0.05), y, z);
    if (halo) glow(x, y, z + 0.25, halo, h * 1.9, 0.28);
  };
  for (const [x, y, mat, halo] of [
    [-7, 2.3, amber, 0xff9030], [-5, 2.3, dark], [5, 2.3, amber, 0xff9030], [7, 2.3, dark],
    [-7, 6.2, dark], [-5, 6.2, amber, 0xff9030], [-1.8, 6.4, dark], [1.8, 6.4, red, 0xff1808], [5, 6.2, dark], [7, 6.2, amber, 0xff9030],
  ]) window(x, y, -1.97, 1.15, 1.9, mat, halo);
  for (const s of [-1, 1]) {
    window(s * 9.2, 6.3, -1.2, 0.7, 1.5, s < 0 ? amber : dark, s < 0 ? 0xff9030 : 0);
    window(s * 9.2, 2.4, -1.15, 0.7, 1.5, dark);
  }
  // the round window under the great gable
  mesh(new THREE.CircleGeometry(0.8, 24), new THREE.MeshBasicMaterial({ color: 0x7a2a9a, fog: false }), 0, 9.5, -1.98);
  mesh(new THREE.TorusGeometry(0.82, 0.11, 8, 28), stone, 0, 9.5, -1.96);
  for (const a of [0, 1, 2, 3]) {
    const bar = mesh(new THREE.BoxGeometry(1.6, 0.07, 0.06), wood, 0, 9.5, -1.94);
    bar.rotation.z = (a * Math.PI) / 4;
  }
  glow(0, 9.5, -1.7, 0x9a40d0, 3, 0.35);

  // the front door, left hanging open: lamplight dying away inside
  const hall = paint(128, 256, (g, w, h) => {
    const light = g.createRadialGradient(w / 2, h * 0.8, 4, w / 2, h * 0.7, h * 0.75);
    light.addColorStop(0, '#a85a22');
    light.addColorStop(0.5, '#401d0c');
    light.addColorStop(1, '#070302');
    g.fillStyle = light;
    g.fillRect(0, 0, w, h);
  });
  mesh(new THREE.PlaneGeometry(2.1, 3.1), new THREE.MeshBasicMaterial({ map: hall, fog: false }), 0, 1.55, -1.98);
  for (const x of [-1.15, 1.15]) b.box(wood, 0.2, 3.3, 0.3, x, 1.65, -1.9);
  b.box(wood, 2.5, 0.22, 0.3, 0, 3.26, -1.9);
  const leaf = new THREE.Group();
  leaf.position.set(1.05, 0, -1.9);
  leaf.rotation.y = 1.9;
  group.add(leaf);
  const lb = new Builder();
  lb.box(wood, 2.05, 3.08, 0.09, -1.02, 1.54, 0);
  for (const y of [0.8, 2.2]) for (const x of [-1.5, -0.55]) lb.box(wood, 0.7, 1.05, 0.15, x, y, 0);
  lb.sphere(M.brass(), 0.07, -1.85, 1.3, 0.1);
  lb.finish(leaf);

  // porch: two columns carrying a little roof, steps, and a lantern at each side
  for (const s of [-1, 1]) {
    mesh(new THREE.CylinderGeometry(0.13, 0.17, 3.4, 12), stone, s * 1.75, 1.7, -1.35);
    b.box(stone, 0.5, 0.18, 0.5, s * 1.75, 3.5, -1.35);
    b.box(M.metal(), 0.24, 0.05, 0.24, s * 1.45, 2.42, -1.75);
    mesh(new THREE.BoxGeometry(0.16, 0.3, 0.16), new THREE.MeshBasicMaterial({ color: 0xffc060, fog: false }), s * 1.45, 2.22, -1.75);
    glow(s * 1.45, 2.22, -1.55, 0xffa040, 1.3, 0.7);
  }
  b.box(wood, 4.3, 0.18, 1.1, 0, 3.68, -1.55);
  const hood = mesh(new THREE.ConeGeometry(2.9, 1, 4), slate, 0, 4.25, -1.65, Math.PI / 4);
  hood.scale.z = 0.35;
  b.box(stone, 3.6, 0.12, 1.1, 0, 0.06, -1.45);
  b.box(stone, 2.8, 0.1, 0.7, 0, 0.17, -1.65);

  // ivy crawling up from the footing
  const leafMat = new THREE.MeshLambertMaterial({ color: 0x2a4a26, emissive: 0x061006, side: THREE.DoubleSide });
  const ivy = new THREE.InstancedMesh(new THREE.CircleGeometry(0.12, 5), leafMat, 420);
  const o = new THREE.Object3D();
  const roots = [-8, -6, -3.4, 3.4, 6, 8];
  for (let i = 0; i < 420; i++) {
    const up = r() * r();
    o.position.set(roots[i % roots.length] + (r() - 0.5) * (1.7 - up), 0.5 + up * 6.5, -1.9 + r() * 0.08);
    o.rotation.set(0, 0, r() * 6.3);
    o.scale.setScalar(0.5 + r() * 0.9);
    o.updateMatrix();
    ivy.setMatrixAt(i, o.matrix);
  }
  group.add(ivy);

  // iron lanterns down the path
  for (const z of [3.4, 7.2]) {
    for (const s of [-1, 1]) {
      b.box(M.metal(), 0.08, 1.7, 0.08, s * 2, 0.85, z);
      mesh(new THREE.BoxGeometry(0.2, 0.26, 0.2), new THREE.MeshBasicMaterial({ color: 0xffb455 }), s * 2, 1.83, z);
      mesh(new THREE.ConeGeometry(0.2, 0.16, 4), slate, s * 2, 2.04, z, Math.PI / 4);
      glow(s * 2, 1.83, z, 0xff9a30, 1.5, 0.55);
    }
  }
  b.finish(group);

  const lamp = new THREE.PointLight(0xff9a40, 9, 11, 1.8);
  lamp.position.set(0, 2.6, -0.7);
  group.add(lamp);

  const count = 90;
  const home = Array.from({ length: count }, () => [(r() - 0.5) * 11, 0.3 + r() * 2.4, r() * 18 - 1, r() * 6.3]);
  const flies = new THREE.BufferGeometry();
  flies.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  const points = new THREE.Points(flies, new THREE.PointsMaterial({ map: decals.glow(), color: 0xd8ff7a, size: 0.14, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  points.frustumCulled = false;
  group.add(points);

  /** Per frame: the fireflies wander. */
  return (t) => {
    const p = flies.attributes.position;
    home.forEach(([x, y, z, a], i) => p.setXYZ(i, x + Math.sin(t * 0.6 + a) * 0.5, y + Math.sin(t * 1.1 + a * 2) * 0.25, z + Math.cos(t * 0.5 + a) * 0.5));
    p.needsUpdate = true;
  };
}
