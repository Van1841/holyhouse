/** The key: an ornate old gold one, big enough to spot across a room. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { decals } from './textures.js';

let geo = null;
let mat = null;

function geometry() {
  if (geo) return geo;
  const torus = (r, t, x, y) => new THREE.TorusGeometry(r, t, 10, 28).translate(x, y, 0);
  const ball = (r, x, y, sx = 1, sy = 1) => new THREE.SphereGeometry(r, 12, 10).scale(sx, sy, 1).translate(x, y, 0);
  const rod = (r, len, x, y, rz = 0) => new THREE.CylinderGeometry(r, r, len, 12).rotateZ(rz).translate(x, y, 0);
  const box = (w, h, x, y) => new THREE.BoxGeometry(w, h, 0.016).translate(x, y, 0);
  // stands upright: crown at the top, teeth at the bottom
  geo = mergeGeometries([
    torus(0.042, 0.012, 0, 0.152),
    torus(0.034, 0.011, -0.05, 0.103),
    torus(0.034, 0.011, 0.05, 0.103),
    ball(0.026, 0, 0.108),
    ball(0.013, 0, 0.207, 1, 1.4),
    ball(0.011, -0.09, 0.103),
    ball(0.011, 0.09, 0.103),
    rod(0.026, 0.014, 0, 0.064),
    ball(0.022, 0, 0.044, 1, 0.8),
    rod(0.021, 0.01, 0, 0.026),
    rod(0.013, 0.22, 0, -0.07),
    rod(0.019, 0.012, 0, -0.1),
    ball(0.017, 0, -0.185),
    box(0.058, 0.024, 0.038, -0.128),
    box(0.04, 0.016, 0.029, -0.153),
    box(0.062, 0.022, 0.04, -0.173),
  ]);
  return geo;
}

/** A floating, turning key with its own halo. `update(t)` animates it. */
export function goldKey() {
  mat ||= new THREE.MeshStandardMaterial({ color: 0xffc94a, metalness: 0.75, roughness: 0.28, emissive: 0x8a5a08, emissiveIntensity: 0.75 });
  const group = new THREE.Group();
  const key = new THREE.Mesh(geometry(), mat);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: decals.glow(), color: 0xffb428, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.scale.set(0.62, 0.62, 1);
  group.add(halo, key);
  const update = (t) => {
    key.rotation.set(0, t * 1.8, 0.5);
    key.position.y = Math.sin(t * 2.2) * 0.025;
    halo.material.opacity = 0.36 + Math.sin(t * 3.4) * 0.14;
  };
  update(0);
  return { group, update };
}
