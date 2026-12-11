/**
 * Her other way of moving: bent over backwards on hands and feet, belly to the
 * ceiling, head hanging upside down, scuttling at you. A real jointed body, so
 * every limb lifts and plants on its own. Built in metres, facing +Z.
 */
import * as THREE from 'three';
import { sprites } from '../core/assets.js';
import { mulberry32 } from '../core/utils.js';

const UP = new THREE.Vector3(0, 1, 0);
const V = () => new THREE.Vector3();

function canvasTexture(w, h, paint) {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Grey dead skin crawling with black veins, or her torn red dress. */
export function cloth(base, seed, veins, blots) {
  const r = mulberry32(seed);
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(${blots},${0.04 + r() * 0.12})`;
      g.beginPath();
      g.arc(r() * w, r() * h, 2 + r() * 14, 0, 7);
      g.fill();
    }
    g.strokeStyle = veins;
    for (let i = 0; i < 34; i++) {
      let x = r() * w;
      let y = r() * h;
      let a = r() * 6.3;
      g.lineWidth = 0.6 + r() * 1.4;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 7; k++) {
        a += (r() - 0.5) * 1.6;
        x += Math.cos(a) * 11;
        y += Math.sin(a) * 11;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  });
}

/** Her own face, cut out of the jump scare picture with soft edges. */
export function faceTexture(url = sprites.faces.find((u) => u.includes('_red')), crop = [0.31, 0.12, 0.4, 0.52]) {
  const t = canvasTexture(256, 320, (g, w, h) => {
    g.fillStyle = '#8d908c';
    g.fillRect(0, 0, w, h);
  });
  if (url) {
    const img = new Image();
    img.onload = () => {
      const g = t.image.getContext('2d');
      const { width: w, height: h } = t.image;
      g.clearRect(0, 0, w, h);
      g.drawImage(img, img.width * crop[0], img.height * crop[1], img.width * crop[2], img.height * crop[3], 0, 0, w, h);
      g.globalCompositeOperation = 'destination-in';
      g.translate(w / 2, h / 2);
      g.scale(w / 2, h / 2);
      const fade = g.createRadialGradient(0, 0, 0.72, 0, 0, 1);
      fade.addColorStop(0, '#000');
      fade.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = fade;
      g.fillRect(-1, -1, 2, 2);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'source-over';
      t.needsUpdate = true;
    };
    img.src = url;
  }
  return t;
}

let shared = null;
function materials() {
  if (shared) return shared;
  const lit = (map, color, glow) => new THREE.MeshLambertMaterial({ map, color, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow });
  const face = faceTexture();
  shared = {
    skin: lit(cloth('#a9ada6', 3, 'rgba(35,30,45,0.75)', '60,20,30'), 0x6c6c70, 0.1),
    dress: lit(cloth('#7a0c0c', 11, 'rgba(25,0,0,0.8)', '15,0,0'), 0x9a8888, 0.08),
    face: new THREE.MeshLambertMaterial({ map: face, color: 0x8c8c8c, emissive: 0xffffff, emissiveMap: face, emissiveIntensity: 0.3, transparent: true, alphaTest: 0.05 }),
    hair: new THREE.MeshLambertMaterial({ color: 0x07050a, side: THREE.DoubleSide }),
    nail: new THREE.MeshLambertMaterial({ color: 0x140608 }),
    eye: new THREE.MeshBasicMaterial({ color: 0xfff2ec }),
  };
  return shared;
}

/** A bone: a tapered cylinder stretched between two points each frame. */
export function bone(parent, r0, r1, mat) {
  const geo = new THREE.CylinderGeometry(r1, r0, 1, 9, 3);
  const m = new THREE.Mesh(geo, mat);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(r1 * 1.15, 9, 7), mat);
  parent.add(m, knob);
  const d = V();
  return (a, b) => {
    d.subVectors(b, a);
    const len = d.length() || 1e-4;
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(UP, d.divideScalar(len));
    m.scale.set(1, len, 1);
    knob.position.copy(b);
  };
}

/** Two-bone reach: where the elbow or knee sits so the end lands on `end`. */
function joint(root, end, a, b, bend, out) {
  const d = V().subVectors(end, root);
  const len = Math.min(d.length(), a + b - 0.001);
  d.normalize();
  const along = (a * a - b * b + len * len) / (2 * len);
  const high = Math.sqrt(Math.max(0, a * a - along * along));
  const side = V().copy(bend).addScaledVector(d, -bend.dot(d)).normalize();
  return out.copy(root).addScaledVector(d, along).addScaledVector(side, high);
}

export class Crawler {
  constructor() {
    const M = materials();
    this.group = new THREE.Group();
    this.t = Math.random() * 20;
    this.phase = 0;
    this.talk = 0;
    this.twist = 0;
    this.twistIn = 2;

    // spine: chest, arched belly, hips
    this.spine = new THREE.Group();
    this.group.add(this.spine);
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.6, 0.26), new THREE.Vector3(0, 0.88, 0.1), new THREE.Vector3(0, 0.92, -0.14), new THREE.Vector3(0, 0.72, -0.36)]);
    const torso = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.125, 14), M.dress);
    torso.scale.x = 1.15;
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), M.skin);
    chest.position.set(0, 0.6, 0.28);
    chest.scale.set(1.25, 0.85, 0.95);
    const hips = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), M.dress);
    hips.position.set(0, 0.72, -0.37);
    hips.scale.set(1.2, 0.95, 1);
    this.spine.add(torso, chest, hips);
    // ribs pushing up through the skin
    for (let i = 0; i < 5; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.135 - i * 0.004, 0.009, 5, 20, Math.PI), M.dress);
      const at = curve.getPoint(0.12 + i * 0.085);
      rib.position.copy(at);
      rib.scale.x = 1.15;
      rib.rotation.x = -0.6 + i * 0.24;
      this.spine.add(rib);
    }
    // torn skirt hanging off her
    this.rags = [];
    const r = mulberry32(5);
    for (let i = 0; i < 16; i++) {
      const len = 0.22 + r() * 0.42;
      const geo = new THREE.PlaneGeometry(0.07 + r() * 0.07, len, 1, 4).translate(0, -len / 2, 0);
      const p = geo.attributes.position;
      for (let k = 0; k < p.count; k++) p.setX(k, p.getX(k) * (1 + p.getY(k) / len * 0.75));
      const rag = new THREE.Mesh(geo, M.dress);
      rag.material = M.dress;
      rag.position.set((i % 2 ? 1 : -1) * (0.08 + r() * 0.09), 0.76 + r() * 0.08, -0.12 - r() * 0.3);
      rag.rotation.y = r() * 3;
      this.spine.add(rag);
      this.rags.push(rag);
    }
    M.dress.side = THREE.DoubleSide;

    // the neck folds back and the head hangs, upside down
    this.neck = bone(this.group, 0.07, 0.055, M.skin);
    this.head = new THREE.Group();
    this.group.add(this.head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.135, 20, 16), M.skin);
    skull.scale.set(0.9, 1.15, 0.9);
    const faceGeo = new THREE.PlaneGeometry(0.27, 0.34, 16, 16);
    const p = faceGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / 0.135;
      const y = p.getY(i) / 0.17;
      p.setZ(i, 0.075 * (1 - x * x) + 0.035 * (1 - y * y));
    }
    faceGeo.computeVertexNormals();
    const face = new THREE.Mesh(faceGeo, M.face);
    face.position.z = 0.075;
    this.head.add(skull, face);
    this.eyes = [-1, 1].map((s) => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), M.eye);
      e.position.set(s * 0.042, 0.031, 0.185);
      this.head.add(e);
      return e;
    });
    this.jaw = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), new THREE.MeshBasicMaterial({ color: 0x120000 }));
    this.jaw.position.set(0, -0.082, 0.162);
    this.head.add(this.jaw);

    // long wet hair that always falls towards the floor
    this.hair = new THREE.Group();
    this.group.add(this.hair);
    const h = mulberry32(21);
    for (let i = 0; i < 90; i++) {
      const len = 0.28 + h() * 0.36;
      const geo = new THREE.PlaneGeometry(0.006 + h() * 0.012, len, 1, 6).translate(0, -len / 2, 0);
      const pos = geo.attributes.position;
      const wave = h() * 6;
      for (let k = 0; k < pos.count; k++) pos.setX(k, pos.getX(k) + Math.sin(pos.getY(k) * 17 + wave) * 0.022 * (-pos.getY(k) / len));
      const strand = new THREE.Mesh(geo, M.hair);
      const a = h() * Math.PI * 2;
      const rad = 0.07 + h() * 0.06;
      // keep the face clear
      const z = Math.sin(a) * rad;
      strand.position.set(Math.cos(a) * rad * 1.1, -0.03 + h() * 0.1, z > 0.03 ? -z : z);
      strand.rotation.y = h() * 3;
      this.hair.add(strand);
    }

    this.limbs = [
      // arms from the shoulders, legs from the hips: root, rest spot, lengths, bend, gait offset
      this.limb([-0.19, 0.64, 0.24], [-0.46, 0.02, 0.4], 0.4, 0.44, [-1, 0.35, -0.5], 0, true, M),
      this.limb([0.19, 0.64, 0.24], [0.46, 0.02, 0.4], 0.4, 0.44, [1, 0.35, -0.5], Math.PI, true, M),
      this.limb([-0.13, 0.7, -0.36], [-0.34, 0.03, -0.62], 0.52, 0.52, [-0.7, 0.6, 1], Math.PI, false, M),
      this.limb([0.13, 0.7, -0.36], [0.34, 0.03, -0.62], 0.52, 0.52, [0.7, 0.6, 1], 0, false, M),
    ];
    this.update(0, 0);
  }

  limb(root, rest, a, b, bend, offset, hand, M) {
    const L = {
      root: new THREE.Vector3(...root),
      rest: new THREE.Vector3(...rest),
      bend: new THREE.Vector3(...bend),
      a,
      b,
      offset,
      hand,
      mid: V(),
      end: V(),
      upper: bone(this.group, hand ? 0.062 : 0.085, hand ? 0.038 : 0.05, hand ? M.skin : M.skin),
      lower: bone(this.group, hand ? 0.042 : 0.056, hand ? 0.024 : 0.03, M.skin),
    };
    const tip = new THREE.Group();
    this.group.add(tip);
    const out = Math.sign(rest[0]);
    const count = hand ? 5 : 4;
    for (let i = 0; i < count; i++) {
      const thumb = hand && i === 0;
      const spread = thumb ? -out * 1.15 : (i - (hand ? 2.5 : 1.5)) * 0.34 * out;
      const dir = new THREE.Vector3(Math.sin(spread), 0, Math.cos(spread));
      const k = hand ? 1 : 0.55;
      const base = dir.clone().multiplyScalar(0.035).setY(0.012);
      const knuckle = dir.clone().multiplyScalar(0.1 * k).setY(0.045 * k);
      const point = dir.clone().multiplyScalar(0.165 * k).setY(0);
      bone(tip, 0.014, 0.01, M.skin)(base, knuckle);
      bone(tip, 0.011, 0.006, M.skin)(knuckle, point);
      bone(tip, 0.006, 0.001, M.nail)(point, point.clone().addScaledVector(dir, 0.035).setY(-0.004));
    }
    tip.rotation.y = out * (hand ? 0.35 : 0.1) + (hand ? 0 : 0);
    L.tip = tip;
    return L;
  }

  speak(seconds) {
    this.talk = Math.max(this.talk, seconds);
  }

  /** `speed` is how fast she is covering ground, in m/s. */
  update(dt, speed) {
    this.t += dt;
    this.talk -= dt;
    const t = this.t;
    const go = Math.min(1, speed / 0.8);
    this.phase += dt * (speed > 0.05 ? 5 + speed * 3.2 : 0);
    const ph = this.phase;

    // the body jolts with every plant of a hand
    const jolt = Math.abs(Math.sin(ph)) * 0.055 * go;
    const breathe = Math.sin(t * 2.3) * 0.012;
    this.spine.position.set(Math.sin(ph) * 0.035 * go, jolt + breathe, 0);
    this.spine.rotation.z = Math.sin(ph) * 0.12 * go;
    this.spine.updateMatrix();

    for (const L of this.limbs) {
      const root = V().copy(L.root).applyMatrix4(this.spine.matrix);
      // quick swing forward, then planted while the body passes over
      const c = (((ph + L.offset) / (Math.PI * 2)) % 1 + 1) % 1;
      const swing = c < 0.34 ? c / 0.34 : 0;
      const z = c < 0.34 ? -0.2 + 0.4 * (swing * swing * (3 - 2 * swing)) : 0.2 - 0.4 * ((c - 0.34) / 0.66);
      L.end.copy(L.rest);
      L.end.z += z * go;
      L.end.y += Math.sin(swing * Math.PI) * 0.2 * go;
      L.end.x += Math.sign(L.rest.x) * Math.sin(swing * Math.PI) * 0.09 * go;
      // standing still, fingers still creep
      if (!go && L.hand) L.end.y += Math.max(0, Math.sin(t * 1.7 + L.offset)) ** 8 * 0.08;
      joint(root, L.end, L.a, L.b, L.bend, L.mid);
      L.upper(root, L.mid);
      L.lower(L.mid, L.end);
      L.tip.position.copy(L.end);
    }

    // the head hangs, swings, and now and then twists with a snap
    this.twistIn -= dt;
    if (this.twistIn <= 0) {
      this.twistIn = 1.2 + Math.random() * 2.6;
      this.twist = Math.random() < 0.55 ? (Math.random() - 0.5) * 2.4 : 0;
    }
    this.roll = (this.roll ?? 0) + (this.twist - (this.roll ?? 0)) * Math.min(1, dt * 16);
    const head = this.head.position;
    head.set(Math.sin(ph * 0.5) * 0.06 * go + Math.sin(t * 0.9) * 0.015, 0.43 + jolt * 0.6 + breathe, 0.52);
    this.head.rotation.set(-0.32 + Math.sin(t * 1.4) * 0.05, Math.sin(t * 0.7) * 0.12, Math.PI + this.roll);
    this.neck(V().set(0, 0.58, 0.3).applyMatrix4(this.spine.matrix), V().set(head.x, head.y + 0.06, head.z - 0.07));
    this.hair.position.copy(head);
    this.hair.rotation.z = Math.sin(ph) * 0.1 * go + this.roll * 0.15;
    this.hair.children.forEach((s, i) => (s.rotation.x = Math.sin(t * 3 + i) * 0.05 + go * 0.12 + Math.sin(ph + i) * 0.07 * go));
    this.rags.forEach((s, i) => (s.rotation.x = Math.sin(t * 2.4 + i) * 0.12 + Math.sin(ph + i) * 0.3 * go));

    // mouth working
    const open = this.talk > 0 ? Math.abs(Math.sin(t * 11)) : 0.35 + go * 0.5 + Math.sin(t * 19) * 0.15 * go;
    this.jaw.scale.set(1.15, 0.25 + open * 0.9, 0.5);
    const flare = 0.7 + Math.max(0, Math.sin(t * 5)) * 0.6;
    for (const e of this.eyes) e.scale.setScalar(flare);
  }
}
