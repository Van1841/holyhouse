/**
 * Things in the house that move on their own: a toy train and a tin car that
 * start up when you walk into the nursery, and rocking chairs nobody is sitting in.
 */
import * as THREE from 'three';
import { M } from './materials.js';
import { damp, rand } from '../core/utils.js';

const paint = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.25, emissive: color, emissiveIntensity: 0.12, ...extra });

function add(group, geo, mat, x = 0, y = 0, z = 0, rx = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, 0, rz);
  group.add(m);
  return m;
}

const wheel = (g, mat, r, x, z) => add(g, new THREE.CylinderGeometry(r, r, 0.03, 14), mat, x, r, z, 0, Math.PI / 2);

/** Built along +Z. */
function engine(c) {
  const g = new THREE.Group();
  add(g, new THREE.BoxGeometry(0.16, 0.05, 0.34), c.black, 0, 0.085, 0);
  add(g, new THREE.CylinderGeometry(0.07, 0.07, 0.2, 16), c.red, 0, 0.18, 0.05, Math.PI / 2);
  add(g, new THREE.BoxGeometry(0.17, 0.16, 0.12), c.red, 0, 0.19, -0.11);
  add(g, new THREE.BoxGeometry(0.2, 0.025, 0.16), c.black, 0, 0.285, -0.11);
  add(g, new THREE.CylinderGeometry(0.035, 0.022, 0.09, 12), c.black, 0, 0.29, 0.11);
  add(g, new THREE.SphereGeometry(0.022, 10, 8), c.lamp, 0, 0.19, 0.16);
  add(g, new THREE.ConeGeometry(0.085, 0.09, 4), c.gold, 0, 0.07, 0.2, Math.PI / 2);
  for (const x of [-0.085, 0.085]) for (const z of [-0.11, 0.01, 0.11]) wheel(g, c.gold, 0.045, x, z);
  return g;
}

function wagon(c, color) {
  const g = new THREE.Group();
  add(g, new THREE.BoxGeometry(0.15, 0.04, 0.24), c.black, 0, 0.08, 0);
  add(g, new THREE.BoxGeometry(0.15, 0.09, 0.22), color, 0, 0.145, 0);
  add(g, new THREE.BoxGeometry(0.11, 0.03, 0.18), c.black, 0, 0.195, 0);
  for (const x of [-0.082, 0.082]) for (const z of [-0.075, 0.075]) wheel(g, c.gold, 0.038, x, z);
  return g;
}

function tinCar(c) {
  const g = new THREE.Group();
  add(g, new THREE.BoxGeometry(0.2, 0.07, 0.4), c.blue, 0, 0.1, 0);
  add(g, new THREE.BoxGeometry(0.18, 0.09, 0.18), c.blue, 0, 0.18, -0.03);
  add(g, new THREE.BoxGeometry(0.185, 0.05, 0.14), c.black, 0, 0.185, -0.03);
  for (const x of [-0.06, 0.06]) add(g, new THREE.SphereGeometry(0.022, 10, 8), c.lamp, x, 0.11, 0.2);
  for (const x of [-0.11, 0.11]) for (const z of [-0.13, 0.13]) wheel(g, c.black, 0.055, x, z);
  return g;
}

function trainSet(m) {
  const room = m.rooms.kids;
  const c = {
    red: paint(0xb01414), black: paint(0x151515), gold: paint(0xc8962a, { metalness: 0.7 }), blue: paint(0x14509a),
    green: paint(0x1e7a38), yellow: paint(0xc89a14), lamp: new THREE.MeshBasicMaterial({ color: 0xfff0b0 }),
  };
  const cx = -6.8;
  const cz = -5.6;
  const R = 1.35;
  const y = room.y0 + 0.02;
  const track = new THREE.Group();
  for (const r of [R - 0.065, R + 0.065]) add(track, new THREE.TorusGeometry(r, 0.012, 6, 90), c.gold, cx, y + 0.012, cz, Math.PI / 2);
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const s = add(track, new THREE.BoxGeometry(0.22, 0.014, 0.05), M.oldWood(), cx + Math.cos(a) * R, y, cz + Math.sin(a) * R);
    s.rotation.y = -a;
  }
  room.group.add(track);
  const cars = [engine(c), wagon(c, c.green), wagon(c, c.yellow), wagon(c, c.blue)];
  const car = tinCar(c);
  room.group.add(...cars, car);
  const puffMat = new THREE.MeshBasicMaterial({ color: 0xd8d8e0, transparent: true, opacity: 0.3, depthWrite: false });
  const puffs = Array.from({ length: 7 }, (_, i) => {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), puffMat);
    p.userData.t = i / 7;
    room.group.add(p);
    return p;
  });

  let speed = 0;
  let a = 0;
  let b = 2;
  let chug = 0;
  let inside = false;
  m.updaters.push((dt, player) => {
    const here = m.current === 'kids';
    if (here && !inside) m.audio.play('whistle', { pos: { x: cx, y: y + 0.3, z: cz }, volume: 0.9, delay: 0.4, ref: 3 });
    inside = here;
    speed = damp(speed, here ? 1 : 0, here ? 1.2 : 3, dt);
    if (!room.group.visible) return;
    a += (dt * speed * 0.95) / R;
    cars.forEach((w, i) => {
      const at = a - (i * 0.31) / R;
      w.position.set(cx + Math.cos(at) * R, y, cz + Math.sin(at) * R);
      w.rotation.y = -at; // along the tangent
    });
    // the tin car runs its own wobbling ring the other way round
    b -= (dt * speed * 1.3) / 2.1;
    car.position.set(cx + Math.cos(b) * 2.1, room.y0, cz + Math.sin(b) * 1.7);
    car.rotation.y = Math.atan2(Math.sin(b) * 2.1, -Math.cos(b) * 1.7);
    const head = cars[0].position;
    for (const p of puffs) {
      p.userData.t = (p.userData.t + dt * 0.7) % 1;
      const k = p.userData.t;
      p.visible = speed > 0.3;
      p.position.set(head.x + Math.sin(k * 9) * 0.03, y + 0.34 + k * 0.45, head.z + Math.cos(k * 7) * 0.03);
      p.scale.setScalar(0.4 + k * 1.8);
    }
    chug -= dt;
    if (here && chug <= 0) {
      chug = 0.6;
      m.audio.play('chug', { pos: head, volume: 0.9, ref: 2 });
    }
  });
}

/** A rocking chair that has not stopped. Faces local +Z. */
function rockingChair(m, roomId, x, z, ry) {
  const room = m.rooms[roomId];
  const wood = M.wood();
  const root = new THREE.Group();
  root.position.set(x, room.y0, z);
  root.rotation.y = ry;
  const g = new THREE.Group();
  root.add(g);
  room.group.add(root);
  for (const s of [-1, 1]) {
    // the curved runner is an arc of a big circle
    const runner = add(g, new THREE.TorusGeometry(0.9, 0.028, 8, 30, 1.05), wood, s * 0.26, 0.93, 0);
    runner.rotation.set(0, Math.PI / 2, -Math.PI / 2 - 0.525);
    for (const zz of [-0.18, 0.2]) add(g, new THREE.CylinderGeometry(0.025, 0.025, 0.4, 8), wood, s * 0.26, 0.26, zz);
    add(g, new THREE.CylinderGeometry(0.025, 0.03, 0.8, 8), wood, s * 0.24, 0.88, -0.24, -0.18);
    add(g, new THREE.BoxGeometry(0.07, 0.035, 0.46), wood, s * 0.29, 0.7, -0.01);
    add(g, new THREE.CylinderGeometry(0.018, 0.018, 0.24, 8), wood, s * 0.29, 0.58, 0.18);
    add(g, new THREE.SphereGeometry(0.04, 10, 8), M.brass(), s * 0.245, 1.3, -0.31);
  }
  add(g, new THREE.BoxGeometry(0.56, 0.05, 0.5), wood, 0, 0.45, 0);
  add(g, new THREE.BoxGeometry(0.46, 0.07, 0.42), M.velvet(), 0, 0.5, 0);
  for (const xx of [-0.12, 0, 0.12]) add(g, new THREE.BoxGeometry(0.06, 0.58, 0.025), wood, xx, 0.89, -0.27, -0.18);
  add(g, new THREE.BoxGeometry(0.52, 0.11, 0.04), wood, 0, 1.2, -0.32, -0.18);
  m.solid(x - 0.35, x + 0.35, z - 0.35, z + 0.35, room.y0, room.y0 + 1);

  let t = rand(9);
  let force = 0.5;
  let last = 0;
  m.updaters.push((dt, player) => {
    if (!room.group.visible) return;
    const near = Math.abs(player.y - room.y0) < 2 && Math.hypot(player.x - x, player.z - z) < 7;
    // it rocks harder when you come in, and stops dead if you get too close
    const close = Math.hypot(player.x - x, player.z - z) < 1.4;
    force = damp(force, close ? 0 : near ? 1 : 0.4, close ? 9 : 0.8, dt);
    t += dt * 2.5;
    const angle = Math.sin(t) * 0.17 * force;
    g.rotation.x = angle;
    const dir = Math.sign(Math.cos(t));
    if (dir !== last && force > 0.6 && near) m.audio.play('rocker', { pos: { x, y: room.y0 + 0.3, z }, volume: 0.8, rate: dir > 0 ? 1 : 0.86, ref: 2 });
    last = dir;
  });
}

export function furnishToys(m) {
  trainSet(m);
  rockingChair(m, 'kids', -9.3, -2.3, 2.4);
  rockingChair(m, 'lounge', -10.2, -16.8, 2.2);
  rockingChair(m, 'hers', -14, -19.8, -0.7);
  rockingChair(m, 'living', -5.4, -3, -1.9);
}
