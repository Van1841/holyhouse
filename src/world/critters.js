/** Things that live here: rats at the rotting food, spiders on their threads. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { M, decalMaterial } from './materials.js';
import { decals } from './textures.js';
import { rand } from '../core/utils.js';

let ratGeo = null;
let eyeGeo = null;
let ratMat = null;
let eyeMat = null;

/** A rat about 30 cm long, nose towards +Z. */
function ratGeometry() {
  if (ratGeo) return;
  const part = (geo, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0) => {
    geo.scale(sx, sy, sz);
    if (rx) geo.rotateX(rx);
    geo.translate(x, y, z);
    return geo;
  };
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.045, -0.09), new THREE.Vector3(0.025, 0.015, -0.18), new THREE.Vector3(-0.03, 0.012, -0.28), new THREE.Vector3(0.01, 0.012, -0.36)]);
  const parts = [
    part(new THREE.SphereGeometry(0.062, 12, 9), 0, 0.062, -0.02, 0.95, 0.9, 1.7),
    part(new THREE.SphereGeometry(0.042, 10, 8), 0, 0.068, 0.095, 0.95, 0.9, 1.2),
    part(new THREE.ConeGeometry(0.024, 0.06, 8), 0, 0.058, 0.158, 1, 1, 1, Math.PI / 2),
    new THREE.TubeGeometry(curve, 14, 0.007, 5),
  ];
  for (const s of [-1, 1]) {
    parts.push(part(new THREE.SphereGeometry(0.018, 8, 6), s * 0.032, 0.11, 0.08, 1, 1, 0.35));
    for (const z of [-0.07, 0.07]) parts.push(part(new THREE.CylinderGeometry(0.008, 0.006, 0.035, 5), s * 0.045, 0.017, z));
  }
  ratGeo = mergeGeometries(parts);
  eyeGeo = mergeGeometries([-1, 1].map((s) => new THREE.SphereGeometry(0.0065, 6, 5).translate(s * 0.026, 0.082, 0.126)));
  ratMat = new THREE.MeshStandardMaterial({ color: 0x2a221e, roughness: 0.95 });
  eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2a18 });
}

export function ratMesh(scale = 1) {
  ratGeometry();
  const g = new THREE.Group();
  g.add(new THREE.Mesh(ratGeo, ratMat), new THREE.Mesh(eyeGeo, eyeMat));
  g.scale.setScalar(scale);
  return g;
}

/** Rats gnawing in a ring around (x, y, z). They scatter when you come close. */
export function rats(m, roomId, x, y, z, count = 3, radius = 0.28) {
  const group = m.rooms[roomId].group;
  const list = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rand(0.8);
    const r = ratMesh(rand(0.85, 1.25));
    const home = new THREE.Vector3(x + Math.cos(a) * radius, y, z + Math.sin(a) * radius);
    r.position.copy(home);
    r.rotation.y = Math.atan2(x - home.x, z - home.z);
    group.add(r);
    list.push({ r, home, face: r.rotation.y, run: 0, gone: 0, t: rand(9), dir: new THREE.Vector3() });
  }
  let chitter = rand(2, 6);
  m.updaters.push((dt, player) => {
    if (!group.visible) return;
    const dist = Math.hypot(player.x - x, player.z - z);
    const near = Math.abs(player.y - y) < 2.2 && dist < 2.4;
    chitter -= dt;
    if (chitter <= 0) {
      chitter = rand(3, 8);
      if (list[0].r.visible && dist < 8) m.audio.play('rat', { pos: { x, y, z }, volume: 0.6, rate: rand(0.9, 1.3) });
    }
    for (const q of list) {
      q.t += dt;
      if (q.run > 0) {
        q.run -= dt;
        q.r.position.addScaledVector(q.dir, dt * 2.6);
        q.r.position.y = q.home.y + Math.abs(Math.sin(q.t * 30)) * 0.025;
        if (q.run <= 0) {
          q.r.visible = false;
          q.gone = rand(20, 40);
        }
      } else if (q.gone > 0) {
        q.gone -= dt;
        if (q.gone <= 0 && near) q.gone = 5;
        else if (q.gone <= 0) {
          q.r.visible = true;
          q.r.position.copy(q.home);
          q.r.rotation.y = q.face;
        }
      } else if (near) {
        q.dir.set(q.home.x - player.x, 0, q.home.z - player.z).normalize();
        q.r.rotation.y = Math.atan2(q.dir.x, q.dir.z);
        q.run = rand(0.5, 0.9);
        m.audio.play('rat', { pos: q.home, volume: 1, rate: rand(1, 1.4) });
      } else {
        // gnaw, pause, gnaw
        const busy = Math.sin(q.t * 0.9) > -0.4 ? 1 : 0;
        q.r.rotation.x = Math.max(0, Math.sin(q.t * 17)) * 0.16 * busy;
        q.r.position.y = q.home.y + Math.max(0, Math.sin(q.t * 8.5)) * 0.006 * busy;
      }
    }
  });
}

/** A plate heaped with food that went wrong long ago, and the flies. */
export function rottenFood(m, roomId, x, y, z, { flies = true, size = 1 } = {}) {
  const room = m.rooms[roomId];
  const b = room.b;
  b.cyl(M.porcelain(), 0.17 * size, 0.12 * size, 0.022, x, y + 0.011, z, { seg: 18 });
  const mats = [M.mould(), M.rot(), M.bone(), M.rot()];
  for (let i = 0; i < 7; i++) {
    const a = rand(6.3);
    const d = rand(0.1) * size;
    b.sphere(mats[i % 4], rand(0.025, 0.06) * size, x + Math.cos(a) * d, y + rand(0.025, 0.055), z + Math.sin(a) * d, rand(0.8, 1.5), rand(0.5, 0.9), rand(0.8, 1.4), 8);
  }
  b.plane(decalMaterial(decals.splat(1)), 0.6 * size, 0.6 * size, x, y + 0.004, z, -Math.PI / 2, rand(6));
  if (!flies) return;
  const n = 14;
  const pos = new Float32Array(n * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x0b0b08, size: 0.016 }));
  pts.frustumCulled = false;
  room.group.add(pts);
  const seeds = Array.from({ length: n }, () => [rand(2, 6), rand(2, 6), rand(0.08, 0.3), rand(6.3)]);
  let t = rand(9);
  let buzz = null; // one buzz per heap, only heard close by
  m.updaters.push((dt, player) => {
    const near = room.group.visible && Math.hypot(player.x - x, player.z - z) < 4 && Math.abs(player.y - y) < 2.5;
    if (near && !buzz) buzz = m.audio.play('flies', { pos: { x, y: y + 0.3, z }, volume: 0.7, loop: true, ref: 0.6, rolloff: 2.2 });
    else if (!near && buzz) {
      buzz.stop(0.5);
      buzz = null;
    }
    if (!room.group.visible) return;
    t += dt;
    seeds.forEach(([a, c, r, p], i) => pos.set([x + Math.sin(t * a + p) * r, y + 0.14 + Math.sin(t * (a + c) * 0.7) * 0.09, z + Math.cos(t * c + p) * r], i * 3));
    geo.attributes.position.needsUpdate = true;
  });
}

/** A fat spider that lets itself down on a thread and climbs back. */
export function spider(m, roomId, x, z, drop = 1.1) {
  const room = m.rooms[roomId];
  const top = room.y0 + room.h - 0.02;
  const body = [new THREE.SphereGeometry(0.045, 10, 8).scale(1, 0.9, 1.2).translate(0, 0, -0.02), new THREE.SphereGeometry(0.025, 8, 6).translate(0, 0, 0.045)];
  for (let i = 0; i < 8; i++) {
    const s = i < 4 ? -1 : 1;
    const k = (i % 4) - 1.5;
    body.push(new THREE.CylinderGeometry(0.004, 0.004, 0.09, 4).rotateZ(s * 1.0).translate(s * 0.055, 0.015, k * 0.028));
    body.push(new THREE.CylinderGeometry(0.004, 0.003, 0.09, 4).rotateZ(-s * 0.45).translate(s * 0.108, -0.002, k * 0.04));
  }
  const bug = new THREE.Mesh(mergeGeometries(body), M.black());
  const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 1, 3).translate(0, -0.5, 0), new THREE.MeshBasicMaterial({ color: 0x9a9aa4, transparent: true, opacity: 0.45 }));
  thread.position.set(x, top, z);
  bug.position.set(x, top - drop, z);
  room.group.add(thread, bug);
  let t = rand(20);
  m.updaters.push((dt) => {
    if (!room.group.visible) return;
    t += dt;
    const len = drop * (0.55 + 0.45 * Math.sin(t * 0.35));
    thread.scale.y = len;
    bug.position.y = top - len;
    bug.rotation.y += Math.sin(t * 3) * dt;
  });
}

/** Cobwebs stretched across the ceiling corners of a room. */
export function cornerWebs(room, size = 1.5) {
  const mat = decalMaterial(decals.web(), { opacity: 0.55, side: THREE.DoubleSide });
  const y = room.y0 + room.h - size * 0.42;
  const inset = 0.12 + size * 0.3;
  for (const [x, sx] of [[room.x0, 1], [room.x1, -1]]) {
    for (const [z, sz] of [[room.z0, 1], [room.z1, -1]]) {
      room.b.plane(mat, size, size, x + sx * inset, y, z + sz * inset, 0, Math.atan2(sx, sz), rand(-0.3, 0.3));
    }
  }
}
