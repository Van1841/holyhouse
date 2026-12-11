/**
 * Outside at last: a dead forest under a swollen moon, a dirt path, and an iron
 * gate at the far end. Real branching trees, built once per run, well away from
 * the house.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { decals } from './textures.js';
import { SKY_GLSL, toTexture } from './outdoors.js';
import { createBat } from './bats.js';
import { buildFacade } from './facade.js';
import { mulberry32 } from '../core/utils.js';

export const FOREST = { x: 300, start: 1.5, gate: 10 };
const UP = new THREE.Vector3(0, 1, 0);

const canvas = (w, h, paint) => {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  paint(c.getContext('2d'), w, h);
  return c;
};

function barkTexture() {
  const r = mulberry32(7);
  const t = toTexture(canvas(256, 512, (g, w, h) => {
    g.fillStyle = '#4a3c30';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const x = r() * w;
      const y = r() * h;
      g.strokeStyle = r() < 0.6 ? 'rgba(12,8,6,0.75)' : 'rgba(135,115,95,0.35)';
      g.lineWidth = 1 + r() * 3;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 9, y + 14 + r() * 60);
      g.stroke();
    }
  }), { repeat: true });
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

function groundTexture() {
  const r = mulberry32(41);
  return toTexture(canvas(1024, 2048, (g, w, h) => {
    g.fillStyle = '#1b2014';
    g.fillRect(0, 0, w, h);
    const blobs = (n, colors, x0, x1, rx, ry) => {
      for (let i = 0; i < n; i++) {
        g.fillStyle = colors[(r() * colors.length) | 0];
        g.beginPath();
        g.ellipse(x0 + r() * (x1 - x0), r() * h, rx * (0.4 + r()), ry * (0.4 + r()), r() * 3.2, 0, 7);
        g.fill();
      }
    };
    blobs(2600, ['#232b18', '#151a0f', '#2b2d1c', '#121408'], 0, w, 22, 14);
    // the trodden path down the middle: 2.6 m of the 24 m strip
    const px = w / 2;
    for (let y = 0; y <= h; y += 14) {
      const wide = 60 + Math.sin(y * 0.011) * 14 + r() * 12;
      const mid = px + Math.sin(y * 0.006) * 16;
      g.fillStyle = '#3b2e22';
      g.beginPath();
      g.ellipse(mid, y, wide, 22, 0, 0, 7);
      g.fill();
    }
    blobs(1500, ['#4a3a2a', '#2c2118', '#55463a', '#241a12'], px - 75, px + 75, 6, 4);
    blobs(2200, ['#4a2f14', '#5a3a16', '#33220f', '#6a4518', '#2a1c0c'], 0, w, 8, 5);
    // grass blades
    for (let i = 0; i < 7000; i++) {
      const x = r() * w;
      if (Math.abs(x - px) < 70) continue;
      const y = r() * h;
      g.strokeStyle = r() < 0.5 ? '#39472a' : '#28321c';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 8, y - 6 - r() * 12);
      g.stroke();
    }
  }));
}

/** A bare tree: tapering limbs that fork again and again. About 7 m tall. */
function treeGeometry(seed) {
  const r = mulberry32(seed);
  const list = [];
  const limb = (from, dir, len, radius, depth) => {
    // each limb kinks once along the way
    const mid = from.clone().addScaledVector(dir, len * 0.5).add(new THREE.Vector3((r() - 0.5) * len * 0.16, 0, (r() - 0.5) * len * 0.16));
    const end = from.clone().addScaledVector(dir, len).add(new THREE.Vector3((r() - 0.5) * len * 0.2, 0, (r() - 0.5) * len * 0.2));
    for (const [a, b, r0, r1] of [[from, mid, radius, radius * 0.84], [mid, end, radius * 0.84, radius * 0.66]]) {
      const d = b.clone().sub(a);
      const l = d.length();
      const geo = new THREE.CylinderGeometry(r1, r0, l, depth < 2 ? 9 : depth < 4 ? 6 : 4, 1, true);
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * l * 0.5);
      geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
      geo.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      list.push(geo);
    }
    if (depth >= 5 || radius < 0.012) return;
    const kids = depth === 0 ? 4 : 2 + (r() < 0.4 ? 1 : 0);
    for (let i = 0; i < kids; i++) {
      const a = (i / kids) * Math.PI * 2 + r() * 2;
      const tilt = 0.55 + r() * 0.7;
      const next = dir.clone().multiplyScalar(Math.cos(tilt)).add(new THREE.Vector3(Math.cos(a), 0.18, Math.sin(a)).multiplyScalar(Math.sin(tilt))).normalize();
      const at = i === 0 ? end : from.clone().lerp(end, 0.55 + r() * 0.45);
      limb(at, next, len * (0.6 + r() * 0.2), radius * 0.52, depth + 1);
    }
  };
  limb(new THREE.Vector3(0, -0.1, 0), new THREE.Vector3((r() - 0.5) * 0.15, 1, (r() - 0.5) * 0.15).normalize(), 2.6 + r(), 0.24 + r() * 0.09, 0);
  // roots clawing out
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + r();
    const geo = new THREE.CylinderGeometry(0.02, 0.12, 0.9, 5, 1, true).rotateZ(-1.35).translate(0.45, 0.08, 0).rotateY(a);
    list.push(geo);
  }
  const merged = mergeGeometries(list);
  list.forEach((x) => x.dispose());
  return merged;
}

function pineGeometry() {
  const list = [new THREE.CylinderGeometry(0.09, 0.16, 2.4, 6).translate(0, 1.2, 0)];
  const r = mulberry32(3);
  for (let i = 0; i < 8; i++) {
    const cone = new THREE.ConeGeometry(1.5 - i * 0.16, 1.2, 11, 2, true);
    const p = cone.attributes.position;
    for (let k = 0; k < p.count; k++) {
      if (p.getY(k) < 0) p.setXYZ(k, p.getX(k) * (0.7 + r() * 0.6), p.getY(k) - r() * 0.35, p.getZ(k) * (0.7 + r() * 0.6));
    }
    list.push(cone.translate(0, 1.7 + i * 0.62, 0));
  }
  return mergeGeometries(list);
}

function grassTexture() {
  const r = mulberry32(12);
  return toTexture(canvas(256, 192, (g, w, h) => {
    for (let i = 0; i < 90; i++) {
      const x = 30 + r() * (w - 60);
      g.strokeStyle = ['#55663a', '#38462a', '#6a6a44', '#27311d'][(r() * 4) | 0];
      g.lineWidth = 1.5 + r() * 3;
      g.beginPath();
      g.moveTo(x, h);
      g.quadraticCurveTo(x + (r() - 0.5) * 40, h - 70, x + (r() - 0.5) * 110, h - 60 - r() * 120);
      g.stroke();
    }
  }));
}

function sky() {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uFlash: { value: 0 } },
    vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: SKY_GLSL + /* glsl */ `
      uniform float uTime, uFlash; varying vec3 vD;
      void main() {
        vec3 d = normalize(vD);
        // the moon hangs over the gate (+Z)
        vec2 p = vec2(atan(d.x, d.z), d.y / max(length(d.xz), 0.25));
        vec3 col = stormSky(p, vec2(0.12, 0.34), uTime, uFlash) * 1.35;
        float star = step(0.9965, hsh(floor(vec2(p.x * 130.0, p.y * 130.0)))) * smoothstep(0.15, 0.5, p.y);
        col += star * (0.35 + 0.3 * sin(uTime * 2.0 + p.x * 90.0));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(75, 32, 20), mat);
  m.renderOrder = -1;
  m.frustumCulled = false;
  return m;
}

function ironGate(group) {
  const iron = new THREE.MeshStandardMaterial({ color: 0x1a181c, metalness: 0.7, roughness: 0.45, emissive: 0x060608 });
  const stone = new THREE.MeshLambertMaterial({ color: 0x3a3840 });
  const Z = FOREST.gate;
  const leaves = [-1, 1].map((s) => {
    const parts = [];
    for (let i = 0; i < 9; i++) {
      const x = -s * (0.12 + i * 0.19);
      const h = 2.55 + Math.sin((i / 8) * Math.PI * 0.5) * 0.7;
      const top = s > 0 ? h : 2.55 + Math.sin(((8 - i) / 8) * Math.PI * 0.5) * 0.7;
      parts.push(new THREE.CylinderGeometry(0.022, 0.022, top, 8).translate(x, top / 2 + 0.1, 0));
      parts.push(new THREE.ConeGeometry(0.05, 0.18, 6).translate(x, top + 0.18, 0));
    }
    for (const y of [0.3, 1.3, 2.35]) parts.push(new THREE.BoxGeometry(1.72, 0.07, 0.07).translate(-s * 0.88, y, 0));
    parts.push(new THREE.TorusGeometry(0.28, 0.025, 6, 24).translate(-s * 0.9, 1.82, 0));
    const hinge = new THREE.Group();
    hinge.position.set(s * 1.82, 0, Z);
    hinge.add(new THREE.Mesh(mergeGeometries(parts), iron));
    group.add(hinge);
    return { hinge, s };
  });
  for (const s of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 3.6, 0.7), stone);
    pillar.position.set(s * 2.2, 1.8, Z);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), stone);
    cap.position.set(s * 2.2, 3.85, Z);
    const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: decals.glow(), color: 0xffa040, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 }));
    lamp.position.set(s * 2.2, 2.9, Z - 0.45);
    lamp.scale.setScalar(1.2);
    group.add(pillar, cap, lamp);
  }
  // the fence running off into the woods
  const bars = [];
  for (let x = 2.7; x < 13; x += 0.24) for (const s of [-1, 1]) bars.push(new THREE.CylinderGeometry(0.018, 0.018, 2.1, 6).translate(s * x, 1.05, Z), new THREE.ConeGeometry(0.04, 0.14, 5).translate(s * x, 2.16, Z));
  for (const y of [0.4, 1.75]) for (const s of [-1, 1]) bars.push(new THREE.BoxGeometry(10.4, 0.06, 0.06).translate(s * 7.8, y, Z));
  group.add(new THREE.Mesh(mergeGeometries(bars), iron));
  return leaves;
}

export function buildForest(world) {
  const group = new THREE.Group();
  group.position.x = FOREST.x;
  world.root.add(group);
  const X = FOREST.x;
  world.rooms.forest = { id: 'forest', group, adj: [], label: 'The Forest', x0: X - 13, x1: X + 13, z0: 0, z1: 70, y0: 0, h: 30 };
  const r = mulberry32(99);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(26, 80), new THREE.MeshLambertMaterial({ map: groundTexture(), color: 0xcfd4e0 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, 32);
  ground.receiveShadow = true;
  group.add(ground);
  const beyond = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshLambertMaterial({ color: 0x0b0d08 }));
  beyond.rotation.x = -Math.PI / 2;
  beyond.position.set(0, -0.03, 32);
  group.add(beyond);

  const instances = (geo, mat, places) => {
    const mesh = new THREE.InstancedMesh(geo, mat, places.length);
    const o = new THREE.Object3D();
    places.forEach(([x, y, z, ry, s, rz = 0], i) => {
      o.position.set(x, y, z);
      o.rotation.set(0, ry, rz);
      o.scale.setScalar(s);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  };

  const bark = barkTexture();
  const wood = new THREE.MeshLambertMaterial({ map: bark, color: 0xb9b4c0, emissive: 0x0a0a10 });
  const kinds = [[], [], [], [], []];
  for (let i = 0; i < 100; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (2.7 + r() * r() * 12);
    const z = r() * 70 - 1;
    if (Math.abs(z - FOREST.gate) < 1.2) continue;
    // keep the view of the house open
    if (z < 8 && Math.abs(x) < 7) continue;
    kinds[i % 5].push([x, 0, z, r() * 6.3, 0.7 + r() * 0.6, (r() - 0.5) * 0.12]);
    if (Math.abs(x) < 6) world.col.addBox(X + x - 0.25, X + x + 0.25, z - 0.25, z + 0.25, 0, 3, false);
  }
  kinds.forEach((places, i) => instances(treeGeometry(200 + i * 13), wood, places));
  const pines = [];
  for (let i = 0; i < 150; i++) pines.push([(i % 2 ? 1 : -1) * (10 + r() * 14), 0, r() * 90 - 8, r() * 6, 0.9 + r() * 1.1]);
  for (let i = 0; i < 40; i++) pines.push([r() * 50 - 25, 0, FOREST.gate + 8 + r() * 16, r() * 6, 0.8 + r()]);
  instances(pineGeometry(), new THREE.MeshLambertMaterial({ color: 0x0c140f, side: THREE.DoubleSide }), pines);

  const blade = new THREE.PlaneGeometry(0.7, 0.45).translate(0, 0.2, 0);
  const tuft = mergeGeometries([blade, blade.clone().rotateY(Math.PI / 2)]);
  const grass = new THREE.MeshLambertMaterial({ map: grassTexture(), alphaTest: 0.35, side: THREE.DoubleSide, color: 0xc8d0e0 });
  instances(tuft, grass, Array.from({ length: 520 }, () => [(r() < 0.5 ? -1 : 1) * (1.4 + r() * r() * 9), 0, r() * 68, r() * 6, 0.5 + r() * 0.9]));

  const rock = new THREE.DodecahedronGeometry(0.28, 0).scale(1, 0.55, 0.85);
  instances(rock, new THREE.MeshLambertMaterial({ color: 0x35333c, flatShading: true }), Array.from({ length: 70 }, () => [(r() < 0.5 ? -1 : 1) * (1.3 + r() * 6), 0.05, r() * 66, r() * 6, 0.3 + r() * 1.1]));

  const cross = mergeGeometries([new THREE.BoxGeometry(0.12, 1.1, 0.08).translate(0, 0.5, 0), new THREE.BoxGeometry(0.55, 0.11, 0.08).translate(0, 0.75, 0)]);
  const stone = mergeGeometries([new THREE.BoxGeometry(0.55, 0.65, 0.14).translate(0, 0.32, 0), new THREE.CylinderGeometry(0.275, 0.275, 0.14, 20, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).translate(0, 0.645, 0)]);
  const grave = new THREE.MeshLambertMaterial({ color: 0x55525e });
  const graves = (n) => Array.from({ length: n }, () => [(r() < 0.5 ? -1 : 1) * (2.1 + r() * 3.5), 0, 8 + r() * 48, (r() - 0.5) * 0.9, 0.8 + r() * 0.4, (r() - 0.5) * 0.3]);
  instances(cross, grave, graves(10));
  instances(stone, grave, graves(14));

  const flicker = buildFacade(group);
  const leaves = ironGate(group);
  const dome = sky();
  group.add(dome);

  const mistMat = new THREE.SpriteMaterial({ map: decals.glow(), color: 0x8890a8, transparent: true, opacity: 0.1, depthWrite: false });
  const mist = Array.from({ length: 34 }, () => {
    const s = new THREE.Sprite(mistMat);
    s.position.set((r() - 0.5) * 18, 0.3 + r() * 0.5, r() * 66);
    s.scale.set(4 + r() * 4, 1 + r(), 1);
    s.userData.v = (r() - 0.5) * 0.4;
    group.add(s);
    return s;
  });

  const flock = Array.from({ length: 9 }, () => {
    const bat = createBat();
    bat.group.scale.setScalar(0.8 + r() * 0.7);
    group.add(bat.group);
    return { ...bat, a: r() * 6.3, rad: 3 + r() * 8, h: 4 + r() * 4, z: 10 + r() * 50, s: (r() < 0.5 ? -1 : 1) * (0.35 + r() * 0.5), p: r() * 6 };
  });

  // walls of the walkable strip
  world.col.addBox(X - 7, X - 6, -3, 70, 0, 4, false);
  world.col.addBox(X + 6, X + 7, -3, 70, 0, 4, false);
  world.col.addBox(X - 7, X + 7, -2, -1.2, 0, 4, false);
  world.col.addFloor(X - 7, X + 7, -2, FOREST.gate + 6, 0);
  world.col.addBox(X - 7, X + 7, FOREST.gate + 5.6, FOREST.gate + 6.6, 0, 4, false);
  const barrier = world.col.addBox(X - 6, X + 6, FOREST.gate - 0.15, FOREST.gate + 0.15, 0, 3, false);

  const moon = new THREE.DirectionalLight(0xaebfff, 1.5);
  moon.position.set(4, 10, 8);
  group.add(moon);

  let t = 0;
  let open = 0;
  let opening = false;
  world.updaters.push((dt, player) => {
    if (!group.visible) return;
    t += dt;
    flicker(t);
    dome.position.set(player.x - X, 2, player.z);
    dome.material.uniforms.uTime.value = t;
    dome.material.uniforms.uFlash.value = world.weather.flash;
    for (const s of mist) {
      s.position.x += s.userData.v * dt;
      if (Math.abs(s.position.x) > 9) s.userData.v *= -1;
    }
    for (const b of flock) {
      b.a += dt * b.s;
      b.group.position.set(Math.cos(b.a) * b.rad, b.h + Math.sin(t * 1.3 + b.p) * 0.6, b.z + Math.sin(b.a) * b.rad * 0.6);
      b.group.rotation.y = Math.atan2(-Math.sin(b.a) * Math.sign(b.s), Math.cos(b.a) * 0.6 * Math.sign(b.s));
      b.flap(t * 11 + b.p);
    }
    if (opening && open < 1) {
      open = Math.min(1, open + dt * 0.55);
      for (const l of leaves) l.hinge.rotation.y = l.s * open * 1.7;
    }
  });

  return {
    start: new THREE.Vector3(X, 0, FOREST.start),
    gate: new THREE.Vector3(X, 1.3, FOREST.gate),
    open() {
      opening = true;
      barrier.on = false;
    },
  };
}
