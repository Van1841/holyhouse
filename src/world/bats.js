/**
 * Flying foxes: a furry body, tall ears, and wings of thin veined membrane
 * stretched over long finger bones, hinged in two places so they beat properly.
 * About 1 m across at scale 1, flying towards +Z.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let parts = null;

/** One wing drawn flat: shoulder at the left edge, tip at the right. */
function membraneTexture() {
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 256 });
  const g = c.getContext('2d');
  const wrist = [236, 46];
  const tips = [[508, 74], [430, 176], [322, 214], [214, 196]];
  // the skin between the fingers, scalloped along the trailing edge
  g.beginPath();
  g.moveTo(0, 74);
  g.quadraticCurveTo(120, 20, wrist[0], wrist[1]);
  g.quadraticCurveTo(390, 24, tips[0][0], tips[0][1]);
  let from = tips[0];
  for (const to of [...tips.slice(1), [96, 214], [0, 172]]) {
    g.quadraticCurveTo((from[0] + to[0]) / 2 - 8, (from[1] + to[1]) / 2 - 46, to[0], to[1]);
    from = to;
  }
  g.closePath();
  const skin = g.createLinearGradient(0, 40, 0, 220);
  skin.addColorStop(0, '#2c1f1e');
  skin.addColorStop(0.6, '#181011');
  skin.addColorStop(1, '#0c0809');
  g.fillStyle = skin;
  g.fill();
  g.save();
  g.clip();
  g.strokeStyle = 'rgba(130,70,62,0.38)';
  g.lineWidth = 1.2;
  for (let i = 0; i < 70; i++) {
    let x = Math.random() * 480;
    let y = 40 + Math.random() * 60;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 6; k++) {
      x += (Math.random() - 0.4) * 22;
      y += 6 + Math.random() * 16;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  g.restore();
  // arm and fingers
  g.lineCap = 'round';
  g.strokeStyle = '#4a3430';
  g.lineWidth = 13;
  g.beginPath();
  g.moveTo(4, 80);
  g.quadraticCurveTo(110, 52, wrist[0], wrist[1]);
  g.stroke();
  for (const [x, y] of tips) {
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(...wrist);
    g.quadraticCurveTo((wrist[0] + x) / 2 + 20, (wrist[1] + y) / 2 - 22, x, y);
    g.stroke();
  }
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(...wrist);
  g.lineTo(wrist[0] + 18, 8);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function build() {
  if (parts) return parts;
  const map = membraneTexture();
  const wingMat = new THREE.MeshLambertMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.35, side: THREE.DoubleSide, alphaTest: 0.5 });
  const fur = new THREE.MeshLambertMaterial({ color: 0x2a1a12, emissive: 0x0a0504 });
  const dark = new THREE.MeshLambertMaterial({ color: 0x120b0a, emissive: 0x050303 });
  const eye = new THREE.MeshBasicMaterial({ color: 0xff5028 });

  const half = (u0, u1) => {
    const geo = new THREE.PlaneGeometry((u1 - u0) * 0.5, 0.26, 6, 4);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, u0 + uv.getX(i) * (u1 - u0));
    // a little cup in the membrane
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, -Math.sin(((p.getY(i) / 0.26) + 0.5) * Math.PI) * 0.025);
    geo.rotateX(-Math.PI / 2);
    geo.translate(((u1 - u0) * 0.5) / 2, 0, 0.02);
    return geo;
  };
  const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 10, 8).scale(sx, sy, sz).translate(x, y, z);
  const body = mergeGeometries([ball(0.06, 0, 0, -0.01, 0.9, 0.85, 1.7), ball(0.042, 0, 0.02, 0.1), ball(0.02, 0, 0.006, 0.14, 1, 0.8, 1.3)]);
  const ears = mergeGeometries([-1, 1].map((s) => new THREE.ConeGeometry(0.019, 0.065, 7).rotateZ(-s * 0.35).translate(s * 0.032, 0.075, 0.09)));
  const feet = mergeGeometries([-1, 1].map((s) => new THREE.CylinderGeometry(0.006, 0.003, 0.07, 5).rotateX(1.3).translate(s * 0.025, -0.03, -0.12)));
  const eyes = mergeGeometries([-1, 1].map((s) => ball(0.0065, s * 0.019, 0.03, 0.135)));
  parts = { wingMat, fur, dark, eye, inner: half(0, 0.47), outer: half(0.47, 1), body, ears, feet, eyes };
  return parts;
}

export function createBat() {
  const P = build();
  const group = new THREE.Group();
  group.add(new THREE.Mesh(P.body, P.fur), new THREE.Mesh(P.ears, P.dark), new THREE.Mesh(P.feet, P.dark), new THREE.Mesh(P.eyes, P.eye));
  const wings = [1, -1].map((side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.04, 0.012, 0);
    shoulder.scale.x = side;
    const inner = new THREE.Mesh(P.inner, P.wingMat);
    const elbow = new THREE.Group();
    elbow.position.x = 0.235;
    elbow.add(new THREE.Mesh(P.outer, P.wingMat));
    shoulder.add(inner, elbow);
    group.add(shoulder);
    return { shoulder, elbow, side };
  });
  /** `t` is the beat phase in radians. */
  const flap = (t) => {
    const beat = Math.sin(t);
    for (const w of wings) {
      w.shoulder.rotation.z = beat * 0.75 * w.side;
      // the tip lags behind and folds on the way up
      w.elbow.rotation.z = Math.sin(t - 0.9) * 0.6;
      w.elbow.scale.x = 1 - Math.max(0, Math.cos(t)) * 0.22;
    }
    group.children[0].position.y = -beat * 0.012;
  };
  flap(0);
  return { group, flap };
}
