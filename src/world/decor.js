/** Animated set dressing: chandeliers, candles, skulls, paintings, dripping blood, dust. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { M, decalMaterial } from './materials.js';
import { tex, decals, portrait, EYES_AT } from './textures.js';
import { quality, tierName } from '../core/settings.js';
import { modelOverrides } from '../core/assets.js';
import { rand, randRange, clamp, damp } from '../core/utils.js';

/* ---------- flames ---------- */
let flameMats = null;
export function flameMaterials() {
  if (!flameMats) {
    const make = (map, color, opacity) => new THREE.SpriteMaterial({ map, color, opacity, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    flameMats = {
      candle: make(decals.flame(), 0xffffff, 1),
      candleGlow: make(decals.glow(), 0xff8a30, 0.28),
      electric: make(decals.flame(), 0xfff0d0, 1),
      electricGlow: make(decals.glow(), 0xffb060, 0.3),
    };
  }
  return flameMats;
}

export function flameSprite(kind = 'candle', size = 1) {
  const mats = flameMaterials();
  const g = new THREE.Group();
  const f = new THREE.Sprite(mats[kind]);
  f.scale.set(0.055 * size, 0.12 * size, 1);
  f.position.y = 0.05 * size;
  const glow = new THREE.Sprite(mats[kind + 'Glow']);
  glow.scale.set(0.36 * size, 0.36 * size, 1);
  glow.position.y = 0.05 * size;
  g.add(f, glow);
  g.userData.flame = f;
  return g;
}

/* ---------- skulls ---------- */
let skullGeo = null;
let skullMat = null;

function tinted(geo, hex, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0) {
  geo.scale(sx, sy, sz);
  if (rx) geo.rotateX(rx);
  geo.translate(x, y, z);
  const c = new THREE.Color(hex);
  const arr = new Float32Array(geo.attributes.position.count * 3);
  for (let i = 0; i < arr.length; i += 3) {
    arr[i] = c.r;
    arr[i + 1] = c.g;
    arr[i + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

export function skullGeometry() {
  if (skullGeo) return skullGeo;
  const bone = 0xcbbf9f;
  const hole = 0x070403;
  const parts = [
    tinted(new THREE.SphereGeometry(0.11, 14, 11), bone, 0, 0.14, -0.012, 0.98, 0.96, 1.12),
    tinted(new THREE.BoxGeometry(0.13, 0.062, 0.09), bone, 0, 0.068, 0.052),
    tinted(new THREE.BoxGeometry(0.098, 0.032, 0.082), 0xb3a584, 0, 0.016, 0.048),
    tinted(new THREE.SphereGeometry(0.033, 8, 6), hole, -0.043, 0.118, 0.094, 1, 0.9, 0.65),
    tinted(new THREE.SphereGeometry(0.033, 8, 6), hole, 0.043, 0.118, 0.094, 1, 0.9, 0.65),
    tinted(new THREE.ConeGeometry(0.016, 0.03, 3), hole, 0, 0.078, 0.1),
    tinted(new THREE.BoxGeometry(0.088, 0.014, 0.01), hole, 0, 0.038, 0.093),
  ];
  for (let i = -3; i <= 3; i++) parts.push(tinted(new THREE.BoxGeometry(0.009, 0.02, 0.008), 0xd9cfae, i * 0.0125, 0.04, 0.095));
  skullGeo = mergeGeometries(parts);
  return skullGeo;
}

export function skullMaterial() {
  skullMat ||= tierName() === 'low' ? new THREE.MeshLambertMaterial({ vertexColors: true }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 });
  return skullMat;
}

export function skullMesh(scale = 1) {
  const override = modelOverrides.get('skull');
  if (override) {
    const m = override.clone(true);
    m.scale.setScalar(scale);
    return m;
  }
  const m = new THREE.Mesh(skullGeometry(), skullMaterial());
  m.scale.setScalar(scale);
  m.castShadow = true;
  return m;
}

/** One draw call for all the loose skulls in a room. list: [x, y, z, ry, scale, tilt] */
export function skullField(group, list) {
  if (!list.length) return;
  const inst = new THREE.InstancedMesh(skullGeometry(), skullMaterial(), list.length);
  const o = new THREE.Object3D();
  list.forEach(([x, y, z, ry = 0, s = 1, tilt = 0], i) => {
    o.position.set(x, y, z);
    o.rotation.set(0, ry, tilt, 'YXZ');
    o.scale.setScalar(s);
    o.updateMatrix();
    inst.setMatrixAt(i, o.matrix);
  });
  inst.castShadow = true;
  group.add(inst);
}

/* ---------- chandelier (jhoomar) ---------- */
let crystalMat = null;
export class Chandelier {
  constructor({ group, x, ceilingY, z, drop = 1.2, size = 1, lights, room, intensity = 14, distance = 13, floorY = 0 }) {
    crystalMat ||= new THREE.MeshStandardMaterial({ color: 0xd8e6ff, metalness: 0.85, roughness: 0.12, emissive: 0x2a2418 });
    this.x = x;
    this.z = z;
    this.floorY = floorY;
    this.size = size;
    this.state = 'hang';
    this.vy = 0;
    this.t = rand(10);
    this.shakeAmount = 0;
    this.pivot = new THREE.Group();
    this.pivot.position.set(x, ceilingY, z);
    group.add(this.pivot);

    this.body = new THREE.Group();
    this.body.position.y = -drop;
    this.pivot.add(this.body);
    this.chain = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, drop, 6), M.brass());
    this.chain.position.y = -drop / 2;
    this.pivot.add(this.chain);

    const parts = [];
    const part = (geo, px, py, pz, rx = 0, ry = 0, rz = 0) => {
      geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(px, py, pz));
      parts.push(geo);
    };
    const R = 0.58 * size;
    part(new THREE.SphereGeometry(0.11 * size, 12, 8), 0, 0, 0);
    part(new THREE.CylinderGeometry(0.03 * size, 0.03 * size, 0.6 * size, 8), 0, 0.24 * size, 0);
    part(new THREE.TorusGeometry(R, 0.018 * size, 6, 36), 0, 0, 0, Math.PI / 2);
    part(new THREE.TorusGeometry(R * 0.55, 0.014 * size, 6, 28), 0, 0.34 * size, 0, Math.PI / 2);
    this.flames = [];
    const arms = 8;
    for (let i = 0; i < arms; i++) {
      const a = (i / arms) * Math.PI * 2;
      const cx = Math.cos(a) * R;
      const cz = Math.sin(a) * R;
      part(new THREE.CylinderGeometry(0.012 * size, 0.012 * size, R, 5), cx / 2, -0.03 * size, cz / 2, 0, -a, Math.PI / 2);
      part(new THREE.CylinderGeometry(0.05 * size, 0.025 * size, 0.04 * size, 8), cx, 0.02 * size, cz);
      part(new THREE.CylinderGeometry(0.018 * size, 0.018 * size, 0.14 * size, 6), cx, 0.11 * size, cz);
      const f = flameSprite('electric', size);
      f.position.set(cx, 0.18 * size, cz);
      this.body.add(f);
      this.flames.push(f);
    }
    const frame = new THREE.Mesh(mergeGeometries(parts), M.brass());
    this.body.add(frame);

    // strands of crystals
    const spots = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const n = 2 + (i % 3);
      for (let k = 1; k <= n; k++) spots.push([Math.cos(a) * R, -k * 0.085 * size, Math.sin(a) * R, k === n ? 1.7 : 0.8]);
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      for (let k = 1; k <= 3; k++) spots.push([Math.cos(a) * R * 0.55 * (1 - k * 0.12), 0.34 * size - k * 0.11 * size, Math.sin(a) * R * 0.55 * (1 - k * 0.12), 1]);
    }
    spots.push([0, -0.2 * size, 0, 3.2]);
    this.crystalData = spots.map(([px, py, pz, s]) => ({ p: new THREE.Vector3(px, py, pz), v: new THREE.Vector3(), s, rot: rand(6) }));
    this.crystals = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.024 * size), crystalMat, spots.length);
    this.crystals.frustumCulled = false;
    this.writeCrystals();
    this.body.add(this.crystals);

    this.emitter = lights.add({ x, y: ceilingY - drop - 0.15, z, color: 0xffb468, intensity, distance, kind: 'electric', room });
  }

  writeCrystals() {
    const o = new THREE.Object3D();
    this.crystalData.forEach((c, i) => {
      o.position.copy(c.p);
      o.rotation.set(0, c.rot, 0);
      o.scale.set(c.s * 0.75, c.s * 1.35, c.s * 0.75);
      o.updateMatrix();
      this.crystals.setMatrixAt(i, o.matrix);
    });
    this.crystals.instanceMatrix.needsUpdate = true;
  }

  rattle(strength = 1) {
    this.shakeAmount = strength;
  }

  drop(onCrash) {
    if (this.state !== 'hang') return;
    this.state = 'falling';
    this.onCrash = onCrash;
  }

  update(dt, powered) {
    this.t += dt;
    for (const f of this.flames) f.visible = powered && this.emitter.on;
    if (this.state === 'hang') {
      this.shakeAmount = damp(this.shakeAmount, 0, 0.7, dt);
      this.pivot.rotation.z = Math.sin(this.t * 0.8) * 0.014 + Math.sin(this.t * 17) * 0.07 * this.shakeAmount;
      this.pivot.rotation.x = Math.sin(this.t * 0.6) * 0.01 + Math.cos(this.t * 13) * 0.05 * this.shakeAmount;
      return;
    }
    if (this.state === 'falling') {
      this.vy += 12 * dt;
      this.body.position.y -= this.vy * dt;
      this.chain.visible = false;
      this.body.rotation.z += dt * 0.5;
      const bottom = this.pivot.position.y + this.body.position.y - 0.28 * this.size;
      if (bottom <= this.floorY) {
        this.body.position.y += this.floorY - bottom;
        this.state = 'smashed';
        this.smashT = 0;
        this.emitter.on = false;
        for (const c of this.crystalData) {
          const a = rand(6.3);
          const s = rand(0.4, 3);
          c.v.set(Math.cos(a) * s, rand(0.5, 2.6), Math.sin(a) * s);
        }
        this.onCrash?.();
      }
      return;
    }
    if (this.smashT < 1.6) {
      this.smashT += dt;
      const floor = -0.27 * this.size;
      for (const c of this.crystalData) {
        c.v.y -= 9 * dt;
        c.p.addScaledVector(c.v, dt);
        if (c.p.y < floor) {
          c.p.y = floor;
          c.v.set(c.v.x * 0.55, Math.abs(c.v.y) > 0.6 ? -c.v.y * 0.3 : 0, c.v.z * 0.55);
        }
        c.rot += c.v.x * dt * 5;
      }
      this.writeCrystals();
    }
  }
}

/* ---------- candle stick ---------- */
export function candle(builder, group, lights, { x, y, z, room, height = 0.22, light = true, holder = true, intensity = 2.6, distance = 6 }) {
  if (holder) {
    builder.cyl(M.brass(), 0.07, 0.085, 0.025, x, y + 0.012, z);
    builder.cyl(M.brass(), 0.016, 0.022, 0.08, x, y + 0.06, z, { seg: 6 });
    y += 0.1;
  }
  builder.cyl(M.wax(), 0.026, 0.032, height, x, y + height / 2, z, { seg: 8 });
  const f = flameSprite('candle', 1);
  f.position.set(x, y + height, z);
  f.userData.seed = rand(10);
  group.add(f);
  if (light) lights.add({ x, y: y + height + 0.18, z, color: 0xff8c32, intensity, distance, kind: 'candle', room });
  return f;
}

/* ---------- paintings whose eyes follow you ---------- */
export class Painting {
  constructor({ group, x, y, z, ry, index = 0, w = 0.8 }) {
    const h = w * 1.25;
    this.index = index;
    this.w = w;
    this.h = h;
    this.group = new THREE.Group();
    this.group.position.set(x, y, z);
    this.group.rotation.y = ry;
    group.add(this.group);
    const t = 0.07;
    const frameParts = [
      new THREE.BoxGeometry(w + t * 2, t, 0.06).translate(0, h / 2 + t / 2, 0),
      new THREE.BoxGeometry(w + t * 2, t, 0.06).translate(0, -h / 2 - t / 2, 0),
      new THREE.BoxGeometry(t, h, 0.06).translate(-w / 2 - t / 2, 0, 0),
      new THREE.BoxGeometry(t, h, 0.06).translate(w / 2 + t / 2, 0, 0),
    ];
    this.group.add(new THREE.Mesh(mergeGeometries(frameParts), M.brass()));
    this.canvas = new THREE.Mesh(new THREE.PlaneGeometry(w, h), decalMaterial(portrait(index), { roughness: 0.9 }));
    this.canvas.position.z = 0.012;
    this.group.add(this.canvas);
    // iris, pupil and a wet glint; the whites are painted on the canvas
    this.pupils = EYES_AT.map(([u, v]) => {
      const p = new THREE.Group();
      const iris = new THREE.Mesh(new THREE.CircleGeometry(w * 0.021, 14), new THREE.MeshBasicMaterial({ color: 0x4a2a10 }));
      const black = new THREE.Mesh(new THREE.CircleGeometry(w * 0.011, 12), new THREE.MeshBasicMaterial({ color: 0x050201 }));
      black.position.z = 0.001;
      const glint = new THREE.Mesh(new THREE.CircleGeometry(w * 0.004, 8), new THREE.MeshBasicMaterial({ color: 0xcfc6b0 }));
      glint.position.set(w * 0.007, w * 0.007, 0.002);
      p.add(iris, black, glint);
      p.userData.base = new THREE.Vector3((u - 0.5) * w, (0.5 - v) * h, 0.016);
      p.userData.iris = iris;
      p.position.copy(p.userData.base);
      this.group.add(p);
      return p;
    });
    // lids that close over them now and then
    this.lids = this.pupils.map((p) => {
      const lid = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.095, w * 0.058), new THREE.MeshBasicMaterial({ color: 0x4d3a2b }));
      lid.position.copy(p.userData.base).z += 0.006;
      lid.visible = false;
      this.group.add(lid);
      return lid;
    });
    this.local = new THREE.Vector3();
    this.look = new THREE.Vector2();
    this.glance = new THREE.Vector2();
    this.glanceIn = rand(1, 5);
    this.blinkIn = rand(2, 8);
    this.bloody = false;
    this.falling = 0;
  }

  /** The eyes open red and weep. */
  bleed(on = true) {
    this.bloody = on;
    this.canvas.material = decalMaterial(portrait(this.index, on), { roughness: 0.9 });
    for (const p of this.pupils) {
      p.userData.iris.material.color.set(on ? 0xffc020 : 0x4a2a10);
      p.scale.setScalar(on ? 0.8 : 1);
    }
  }

  defaultMap() {
    return portrait(this.index);
  }

  /** Quietly replace who is in the frame. */
  swap(i) {
    this.canvas.material = decalMaterial(portrait(i), { roughness: 0.9 });
    for (const p of this.pupils) p.userData.iris.material.color.set(0xd8d8d8);
  }

  fall(floorY) {
    if (this.falling) return false;
    this.falling = 1;
    this.vy = 0;
    this.floorY = floorY + this.h / 2 + 0.05;
    return true;
  }

  update(dt, eye) {
    if (this.falling === 1) {
      this.vy += 11 * dt;
      this.group.position.y -= this.vy * dt;
      this.group.rotation.z += dt * 0.9;
      if (this.group.position.y <= this.floorY) {
        this.group.position.y = this.floorY;
        this.falling = 2;
        this.onLand?.();
      }
    }
    this.blinkIn -= dt;
    if (this.blinkIn < -0.13) this.blinkIn = rand(2.5, 9);
    for (const lid of this.lids) lid.visible = this.blinkIn < 0;
    this.local.copy(eye);
    this.group.worldToLocal(this.local);
    let tx = 0;
    let ty = 0;
    if (this.local.z > 0 && this.local.lengthSq() < 90) {
      tx = clamp(this.local.x / (this.local.z * 0.8 + 0.4), -1, 1);
      ty = clamp(this.local.y / (this.local.z * 0.8 + 0.4), -1, 1);
    }
    // every so often they flick somewhere else, as if at someone behind you
    this.glanceIn -= dt;
    if (this.glanceIn < 0) {
      if (this.glance.lengthSq() > 0) {
        this.glance.set(0, 0);
        this.glanceIn = rand(2, 6);
      } else {
        this.glance.set(rand(0.7, 1) * (Math.random() < 0.5 ? -1 : 1), rand(-0.6, 0.6));
        this.glanceIn = rand(0.4, 1.1);
      }
    }
    if (this.glance.lengthSq() > 0) {
      tx = this.glance.x;
      ty = this.glance.y;
    }
    this.look.x = damp(this.look.x, tx, 14, dt);
    this.look.y = damp(this.look.y, ty, 14, dt);
    for (const p of this.pupils) p.position.set(p.userData.base.x + this.look.x * this.w * 0.025, p.userData.base.y + this.look.y * this.w * 0.012, p.userData.base.z);
  }
}

/* ---------- blood dripping from the ceiling ---------- */
export class Drips {
  constructor(group, audio, points) {
    this.audio = audio;
    const geo = new THREE.SphereGeometry(0.018, 6, 5);
    const mat = new THREE.MeshStandardMaterial({ color: 0x8a0200, roughness: 0.15, emissive: 0x240000 });
    const per = Math.max(1, Math.round(3 * quality().particles));
    this.drops = [];
    for (const p of points) {
      for (let i = 0; i < per; i++) this.drops.push({ ...p, x: p.x + rand(-0.12, 0.12), z: p.z + rand(-0.12, 0.12), wait: rand(0.2, 4), y: p.top, v: 0 });
      const stain = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), decalMaterial(decals.ceilingStain()));
      stain.rotation.x = Math.PI / 2;
      stain.position.set(p.x, p.top - 0.004, p.z);
      const puddle = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.85), decalMaterial(decals.puddle(), { roughness: 0.08 }));
      puddle.rotation.x = -Math.PI / 2;
      puddle.rotation.z = rand(6);
      puddle.position.set(p.x, p.floor + 0.012, p.z);
      group.add(stain, puddle);
    }
    this.mesh = new THREE.InstancedMesh(geo, mat, this.drops.length);
    this.mesh.frustumCulled = false;
    group.add(this.mesh);
    this.o = new THREE.Object3D();
    this.update(0, new THREE.Vector3(999, 0, 0));
  }

  update(dt, listener) {
    this.drops.forEach((d, i) => {
      let stretch = 1;
      let scale = 1;
      if (d.wait > 0) {
        d.wait -= dt;
        d.y = d.top - 0.025;
        scale = clamp(1 - d.wait, 0.2, 1);
      } else {
        d.v += 9.8 * dt;
        d.y -= d.v * dt;
        stretch = 1 + d.v * 0.4;
        if (d.y <= d.floor + 0.02) {
          if (Math.hypot(listener.x - d.x, listener.z - d.z) < 5 && Math.abs(listener.y - d.floor) < 3) {
            this.audio.play('drip', { pos: { x: d.x, y: d.floor, z: d.z }, volume: 0.5, rate: rand(0.7, 1.3) });
          }
          d.y = d.top - 0.025;
          d.v = 0;
          d.wait = randRange([1.5, 5]);
        }
      }
      this.o.position.set(d.x, d.y, d.z);
      this.o.scale.set(scale, scale * stretch, scale);
      this.o.updateMatrix();
      this.mesh.setMatrixAt(i, this.o.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/* ---------- dust motes around the player ---------- */
export class Dust {
  constructor(scene) {
    const n = Math.round(360 * quality().particles);
    const pos = new Float32Array(n * 3);
    this.vel = [];
    for (let i = 0; i < n; i++) {
      pos.set([rand(-4, 4), rand(0, 3), rand(-4, 4)], i * 3);
      this.vel.push([rand(-0.05, 0.05), rand(-0.045, 0.02), rand(-0.05, 0.05)]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ map: decals.glow(), color: 0xbfae8e, size: 0.022, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  update(dt, p) {
    const a = this.points.geometry.attributes.position;
    const wrap = (v, c, r) => ((((v - c + r) % (2 * r)) + 2 * r) % (2 * r)) - r + c;
    for (let i = 0; i < a.count; i++) {
      const v = this.vel[i];
      a.setXYZ(i, wrap(a.getX(i) + v[0] * dt, p.x, 4), wrap(a.getY(i) + v[1] * dt, p.y + 1.5, 1.6), wrap(a.getZ(i) + v[2] * dt, p.z, 4));
    }
    a.needsUpdate = true;
  }
}

/** Loose pages that stir and skate along the floor. */
export class Papers {
  constructor(group, list) {
    const mat = new THREE.MeshStandardMaterial({ map: tex.plaster(), color: 0xded4bc, side: THREE.DoubleSide, roughness: 1 });
    this.sheets = list.map(([x, y, z]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.28), mat);
      m.position.set(x, y + 0.015, z);
      m.rotation.set(-Math.PI / 2, 0, rand(6));
      group.add(m);
      return { m, home: m.position.clone(), v: 0, t: rand(20) };
    });
  }

  update(dt, p) {
    for (const s of this.sheets) {
      s.t += dt;
      const near = s.home.distanceToSquared(p) < 3;
      s.v = damp(s.v, near || Math.sin(s.t * 0.23) > 0.96 ? 1 : 0, 2.5, dt);
      s.m.position.y = s.home.y + Math.abs(Math.sin(s.t * 2.2)) * 0.22 * s.v;
      s.m.position.x = s.home.x + Math.sin(s.t * 0.7) * 0.2 * s.v;
      s.m.rotation.x = -Math.PI / 2 + Math.sin(s.t * 3) * 0.6 * s.v;
      s.m.rotation.z += dt * s.v * 1.4;
    }
  }
}
