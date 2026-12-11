/**
 * Things you can work with your hands: fires that burn down, a kitchen tap,
 * drums with lids, her gramophone, and the vermin and dust of a shut house.
 */
import * as THREE from 'three';
import { M, additiveMaterial } from './materials.js';
import { decals } from './textures.js';
import { toTexture } from './outdoors.js';
import { rand, damp } from '../core/utils.js';

export function furnishSetpieces(m) {
  fireplaces(m);
  tap(m);
  drums(m);
  gramophone(m);
  dustyBasement(m);
  crawlies(m, 'foyer', -3.6, 3.6, 3.4, 10, 34);
  crawlies(m, 'hall', -1.7, 1.7, -16, -2, 14);
  crawlies(m, 'basement', 6, 14, -24, -15, 26);
}

function mesh(group, geo, mat, x = 0, y = 0, z = 0, rx = 0, rz = 0) {
  const o = new THREE.Mesh(geo, mat);
  o.position.set(x, y, z);
  o.rotation.set(rx, 0, rz);
  group.add(o);
  return o;
}

/* ---------- fires ---------- */
function flameTexture() {
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 192 });
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 150, 4, 64, 120, 90);
  grad.addColorStop(0, 'rgba(255,250,200,1)');
  grad.addColorStop(0.35, 'rgba(255,170,40,0.95)');
  grad.addColorStop(0.7, 'rgba(220,60,8,0.6)');
  grad.addColorStop(1, 'rgba(120,10,0,0)');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(64, 4);
  g.bezierCurveTo(78, 60, 118, 96, 112, 140);
  g.bezierCurveTo(108, 196, 20, 196, 16, 140);
  g.bezierCurveTo(10, 100, 46, 82, 64, 4);
  g.fill();
  return toTexture(c);
}

/** room, x, z of the grate, seconds of wood already on it */
const FIRES = [
  ['living', -11.55, -5, 600],
  ['dining', 18.55, 6, 540],
  ['master', -1.55, -7, 480],
  ['lounge', -7, -21.55, 520],
];

function fireplaces(m) {
  const tex = flameTexture();
  m.fires = [];
  for (const [room, x, z, fuel] of FIRES) {
    const y = m.rooms[room].y0;
    const alongZ = room !== 'lounge';
    const group = new THREE.Group();
    group.position.set(x, y, z);
    m.rooms[room].group.add(group);
    const logs = [];
    for (const [off, h, yaw] of [[-0.08, 0.13, 0.35], [0.1, 0.15, -0.4], [0, 0.23, 0.08]]) {
      const log = mesh(group, new THREE.CylinderGeometry(0.055, 0.065, 0.8, 8), M.wood(), 0, h, 0);
      log.rotation.set(Math.PI / 2, 0, 0);
      if (!alongZ) log.rotation.set(0, 0, Math.PI / 2);
      log.rotation.y = yaw;
      if (alongZ) log.position.x = off;
      else log.position.z = off;
      logs.push(log);
    }
    const flames = [];
    for (let i = 0; i < 9; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85 }));
      const u = rand(-0.34, 0.34);
      s.position.set(alongZ ? rand(-0.05, 0.12) : u, 0.2, alongZ ? u : rand(-0.05, 0.12));
      s.center.set(0.5, 0.08);
      group.add(s);
      flames.push({ s, phase: rand(9), w: rand(0.16, 0.3), h: rand(0.32, 0.62) });
    }
    const glow = mesh(group, new THREE.PlaneGeometry(1.3, 0.8), additiveMaterial(decals.glow(), 0xff5a10, 0.8), 0, 0.05, 0, -Math.PI / 2);
    if (alongZ) glow.rotation.z = Math.PI / 2;
    const light = m.lights.add({ x: x + (room === 'dining' ? -0.5 : alongZ ? 0.5 : 0), y: y + 0.55, z: z + (alongZ ? 0 : 0.5), color: 0xff7a24, intensity: 8, distance: 8, kind: 'candle', room });
    const fire = { room, fuel, pos: new THREE.Vector3(x, y + 0.4, z) };
    m.fires.push(fire);
    m.interact({
      id: `fire_${room}`,
      room,
      // just in front of the hearth: inside it, the brickwork hides the point
      pos: new THREE.Vector3(x + (alongZ ? (room === 'dining' ? -0.36 : 0.36) : 0), y + 0.8, z + (alongZ ? 0 : 0.36)),
      radius: 0.4,
      prompt: () => (fire.fuel > 0 ? 'Feed the fire (needs wood)' : 'Light the fire (needs wood)'),
      use: () => m.hooks.use('fire', fire),
    });
    let level = fuel > 0 ? 1 : 0;
    m.updaters.push((dt) => {
      fire.fuel = Math.max(0, fire.fuel - dt);
      // a fire short of wood burns low and sputters before it dies
      const want = fire.fuel > 60 ? 1 : fire.fuel > 0 ? 0.28 + (fire.fuel / 60) * 0.5 : 0;
      level = damp(level, want, 2, dt);
      light.intensity = 1 + level * 11;
      light.on = level > 0.02;
      glow.material.opacity = level * 0.8 + 0.06;
      if (!m.rooms[room].group.visible) return;
      const t = performance.now() / 1000;
      for (const f of flames) {
        const k = level * (0.75 + 0.25 * Math.sin(t * 13 + f.phase) + 0.15 * Math.sin(t * 29 + f.phase * 3));
        f.s.visible = level > 0.02;
        f.s.scale.set(f.w * (0.7 + k * 0.5), f.h * k * (level > 0.6 ? 1.25 : 1), 1);
        f.s.material.rotation = Math.sin(t * 7 + f.phase) * 0.12;
      }
    });
    // a few sticks already stacked beside each hearth
    m.pickup('wood', room, alongZ ? x + (room === 'dining' ? -0.55 : 0.55) : x + 1.45, y, alongZ ? z + 1.45 : z + 0.7);
  }
}

/* ---------- the kitchen tap ---------- */
function streaks() {
  const c = Object.assign(document.createElement('canvas'), { width: 32, height: 128 });
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(170,200,230,0.45)';
  g.fillRect(0, 0, 32, 128);
  for (let i = 0; i < 60; i++) {
    g.fillStyle = `rgba(235,245,255,${rand(0.3, 0.9)})`;
    g.fillRect(rand(32), rand(128), rand(1, 3), rand(8, 30));
  }
  const t = toTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function tap(m) {
  const group = new THREE.Group();
  group.position.set(4.2, 0.95, -9.55);
  m.rooms.kitchen.group.add(group);
  const brass = M.brass();
  mesh(group, new THREE.CylinderGeometry(0.035, 0.045, 0.04, 14), brass, 0, 0.01, -0.22);
  const neck = new THREE.CatmullRomCurve3([[0, 0, -0.22], [0, 0.22, -0.22], [0, 0.32, -0.15], [0, 0.31, -0.04], [0, 0.23, 0.01]].map((p) => new THREE.Vector3(...p)));
  mesh(group, new THREE.TubeGeometry(neck, 24, 0.022, 10), brass);
  mesh(group, new THREE.CylinderGeometry(0.028, 0.028, 0.04, 12), brass, 0, 0.215, 0.012);
  const knob = new THREE.Group();
  knob.position.set(0.12, 0.07, -0.22);
  group.add(knob);
  mesh(knob, new THREE.CylinderGeometry(0.018, 0.022, 0.07, 10), brass);
  mesh(knob, new THREE.BoxGeometry(0.1, 0.014, 0.014), brass, 0, 0.045, 0);
  mesh(knob, new THREE.BoxGeometry(0.014, 0.014, 0.1), brass, 0, 0.045, 0);

  const map = streaks();
  const water = new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.75, depthWrite: false });
  const stream = mesh(group, new THREE.CylinderGeometry(0.012, 0.019, 0.2, 10, 1, true), water, 0, 0.098, 0.012);
  const ring = mesh(group, new THREE.RingGeometry(0.02, 0.045, 20), new THREE.MeshBasicMaterial({ color: 0xcfe4ff, transparent: true, opacity: 0.5, depthWrite: false }), 0, 0.006, 0.012, -Math.PI / 2);
  const pool = mesh(group, new THREE.PlaneGeometry(0.56, 0.32), new THREE.MeshStandardMaterial({ color: 0x33485c, roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.7 }), 0, 0.003, 0, -Math.PI / 2);
  stream.visible = ring.visible = pool.visible = false;

  const state = { on: false, time: 0, pos: new THREE.Vector3(4.2, 0, -8.7), source: new THREE.Vector3(4.2, 1.1, -9.55) };
  m.tap = state;
  m.interact({ id: 'tap', room: 'kitchen', pos: new THREE.Vector3(4.28, 1.18, -9.62), radius: 0.26, prompt: () => (state.on ? 'Turn the tap off' : 'Turn the tap on (the noise draws her)'), use: () => m.hooks.use('tap', state) });
  m.updaters.push((dt) => {
    stream.visible = ring.visible = pool.visible = state.on;
    knob.rotation.y = damp(knob.rotation.y, state.on ? 2.4 : 0, 8, dt);
    if (!state.on) return;
    state.time += dt;
    map.offset.y += dt * 4.5;
    ring.scale.setScalar(1 + ((state.time * 3) % 1) * 1.4);
    ring.material.opacity = 0.6 * (1 - ((state.time * 3) % 1));
    stream.scale.x = stream.scale.z = 1 + Math.sin(state.time * 31) * 0.1;
  });
}

/* ---------- drums with lids ---------- */
const DRUMS = [
  ['foyer', 6.45, 2.5, 'IN THE DRUM BY THE STAIRS'],
  ['kitchen', 9.5, -0.6, 'IN THE DARK BARREL'],
  ['kitchen', 2.7, -0.65, 'IN THE BARREL BY THE DOOR'],
  ['basement', 5.6, -13.6, 'IN THE FIRST DRUM BELOW'],
  ['basement', 6.3, -13.55, 'IN THE SECOND DRUM BELOW'],
  ['basement', 5.55, -14.35, 'IN THE LAST DRUM BELOW'],
];

function drums(m) {
  m.drums ||= {};
  DRUMS.forEach(([room, x, z, clue], i) => drum(m, `drum${i}`, room, x, z, clue));
}

/** A lid and a hiding spot on top of a barrel at x, z. */
export function drum(m, id, room, x, z, clue) {
  m.drums ||= {};
  const y = m.rooms[room].y0;
  const group = m.rooms[room].group;
  // the dark inside, and the iron rim around it
  mesh(group, new THREE.CircleGeometry(0.262, 24), new THREE.MeshBasicMaterial({ color: 0x050302 }), x, y + 0.903, z, -Math.PI / 2);
  mesh(group, new THREE.TorusGeometry(0.285, 0.022, 8, 28), M.metal(), x, y + 0.915, z, Math.PI / 2);
  const lid = new THREE.Group();
  lid.position.set(x, y + 0.93, z);
  group.add(lid);
  mesh(lid, new THREE.CylinderGeometry(0.29, 0.29, 0.045, 24), M.oldWood());
  mesh(lid, new THREE.BoxGeometry(0.52, 0.02, 0.07), M.metal(), 0, 0.03, 0);
  mesh(lid, new THREE.TorusGeometry(0.05, 0.012, 6, 14, Math.PI), M.brass(), 0, 0.04, 0);
  m.spot(id, { room, x, y: y + 0.96, z, radius: 0.36, label: 'Open the drum', clue });
  const lidState = { open: false, k: 0 };
  lidState.openLid = () => (lidState.open = true);
  m.drums[id] = lidState;
  // slides off towards the middle of the room and leans there
  const side = x > (m.rooms[room].x0 + m.rooms[room].x1) / 2 ? -1 : 1;
  m.updaters.push((dt) => {
    if (!lidState.open || lidState.k > 0.999) return;
    lidState.k = Math.min(1, lidState.k + dt * 1.8);
    const k = lidState.k;
    lid.position.set(x + side * 0.43 * k, y + 0.93 + Math.sin(k * Math.PI) * 0.22 - Math.max(0, k - 0.5) * 0.9, z);
    lid.rotation.z = -side * 1.25 * k;
  });
}

/* ---------- her gramophone ---------- */
function gramophone(m) {
  const y = m.rooms.music.y0;
  const group = new THREE.Group();
  group.position.set(13.2, y + 0.885, -11.4);
  m.rooms.music.group.add(group);
  const disc = new THREE.Group();
  group.add(disc);
  mesh(disc, new THREE.CylinderGeometry(0.185, 0.185, 0.014, 32), M.black());
  for (const r of [0.09, 0.125, 0.16]) mesh(disc, new THREE.TorusGeometry(r, 0.0022, 4, 40), M.metal(), 0, 0.008, 0, Math.PI / 2);
  mesh(disc, new THREE.CylinderGeometry(0.055, 0.055, 0.006, 20), M.red(), 0, 0.01, 0);
  // an off-centre mark so the turning can be seen
  mesh(disc, new THREE.BoxGeometry(0.035, 0.004, 0.012), M.bone(), 0.032, 0.015, 0);
  const arm = new THREE.Group();
  arm.position.set(0.19, 0.04, -0.14);
  group.add(arm);
  mesh(arm, new THREE.BoxGeometry(0.014, 0.014, 0.2), M.brass(), 0, 0, 0.09);
  mesh(arm, new THREE.CylinderGeometry(0.022, 0.016, 0.025, 10), M.brass(), 0, -0.012, 0.19);
  const state = { on: false, pos: new THREE.Vector3(13.2, y + 1.1, -11.4), speed: 0 };
  m.gramophone = state;
  m.interact({ id: 'gramo', room: 'music', pos: new THREE.Vector3(13.2, y + 0.95, -11.2), radius: 0.34, prompt: () => (state.on ? 'Lift the needle' : 'Play the gramophone'), use: () => m.hooks.use('gramophone', state) });
  m.updaters.push((dt) => {
    state.speed = damp(state.speed, state.on ? 4.2 : 0, 2.5, dt);
    disc.rotation.y -= state.speed * dt;
    arm.rotation.y = damp(arm.rotation.y, state.on ? -0.62 : 0.25, 4, dt);
  });
}

/* ---------- a basement nobody has opened for years ---------- */
function dustyBasement(m) {
  const r = m.rooms.basement;
  const count = 900;
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) pos.set([rand(r.x0 + 0.3, r.x1 - 0.3), r.y0 + rand(0.05, 3.3), rand(r.z0 + 0.3, r.z1 - 0.3)], i * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const motes = new THREE.Points(geo, new THREE.PointsMaterial({ map: decals.glow(), color: 0xc9b79a, size: 0.045, transparent: true, opacity: 0.5, depthWrite: false }));
  r.group.add(motes);
  const clouds = [];
  for (let i = 0; i < 16; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: decals.glow(), color: 0x9a8668, transparent: true, depthWrite: false, opacity: 0.07 }));
    s.position.set(rand(r.x0 + 1, r.x1 - 1), r.y0 + rand(0.1, 0.7), rand(r.z0 + 1, r.z1 - 1));
    s.scale.set(rand(2, 3.4), rand(0.8, 1.4), 1);
    r.group.add(s);
    clouds.push(s);
  }
  m.updaters.push((dt) => {
    if (!r.group.visible) return;
    const t = performance.now() / 1000;
    motes.position.set(Math.sin(t * 0.21) * 0.18, Math.sin(t * 0.33) * 0.09, Math.cos(t * 0.17) * 0.18);
    clouds.forEach((c, i) => (c.position.x += Math.sin(t * 0.3 + i) * dt * 0.08));
  });
}

/* ---------- things that scuttle ---------- */
function bugGeometry() {
  const parts = [new THREE.SphereGeometry(0.022, 8, 6).scale(0.75, 0.5, 1.35), new THREE.SphereGeometry(0.011, 6, 5).translate(0, 0, 0.037)];
  for (const s of [-1, 1]) {
    for (let i = -1; i <= 1; i++) parts.push(new THREE.BoxGeometry(0.036, 0.003, 0.003).translate(s * 0.028, -0.005, 0).rotateY(s * i * 0.55).translate(0, 0, i * 0.017));
    parts.push(new THREE.BoxGeometry(0.003, 0.003, 0.035).rotateY(s * 0.5).translate(s * 0.012, 0, 0.056));
  }
  const pos = [];
  const normal = [];
  for (const p of parts) {
    const flat = p.index ? p.toNonIndexed() : p;
    pos.push(...flat.attributes.position.array);
    normal.push(...flat.attributes.normal.array);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  return g;
}

let bug = null;
function crawlies(m, room, x0, x1, z0, z1, count) {
  bug ||= bugGeometry();
  const y = m.rooms[room].y0 + 0.025;
  const mat = new THREE.MeshStandardMaterial({ color: 0x24120a, roughness: 0.25, metalness: 0.45, emissive: 0x120602 });
  const swarm = new THREE.InstancedMesh(bug, mat, count);
  swarm.frustumCulled = false;
  m.rooms[room].group.add(swarm);
  const list = Array.from({ length: count }, () => ({ x: rand(x0, x1), z: rand(z0, z1), a: rand(6.3), v: 0, wait: rand(2), size: rand(0.8, 1.9) }));
  const o = new THREE.Object3D();
  m.updaters.push((dt, player) => {
    if (!m.rooms[room].group.visible) return;
    list.forEach((b, i) => {
      const dx = b.x - player.x;
      const dz = b.z - player.z;
      const near = dx * dx + dz * dz < 1.7 && Math.abs(player.y - y) < 1;
      if (near) {
        // they stream away from your feet
        b.a = Math.atan2(dx, dz) + rand(-0.5, 0.5);
        b.v = rand(1.3, 2.2);
        b.wait = 0.5;
      } else if ((b.wait -= dt) <= 0) {
        b.wait = rand(0.2, 1.6);
        b.v = Math.random() < 0.65 ? rand(0.15, 0.7) : 0;
        b.a += rand(-1.8, 1.8);
      }
      b.x += Math.sin(b.a) * b.v * dt;
      b.z += Math.cos(b.a) * b.v * dt;
      if (b.x < x0 || b.x > x1 || b.z < z0 || b.z > z1) {
        b.x = Math.min(x1, Math.max(x0, b.x));
        b.z = Math.min(z1, Math.max(z0, b.z));
        b.a += Math.PI;
      }
      o.position.set(b.x, y, b.z);
      o.rotation.set(0, b.a + Math.sin(b.x * 40 + b.z * 40) * 0.12, 0);
      o.scale.setScalar(b.size);
      o.updateMatrix();
      swarm.setMatrixAt(i, o.matrix);
    });
    swarm.instanceMatrix.needsUpdate = true;
  });
}
