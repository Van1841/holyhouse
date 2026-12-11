/**
 * Batches static geometry per material so a whole room costs only a few draw calls.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();

/** Tile textures in world space so differently sized boxes line up. */
function worldUV(geo, size) {
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  const uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i));
    const ay = Math.abs(n.getY(i));
    const az = Math.abs(n.getZ(i));
    if (ay >= ax && ay >= az) uv.setXY(i, p.getX(i) / size, p.getZ(i) / size);
    else if (ax >= az) uv.setXY(i, p.getZ(i) / size, p.getY(i) / size);
    else uv.setXY(i, p.getX(i) / size, p.getY(i) / size);
  }
}

export class Builder {
  constructor() {
    this.buckets = new Map();
  }

  /** Place a geometry (consumed) at x,y,z with optional rotation and scale. */
  add(geo, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ'));
    _m.compose(_v.set(x, y, z), _q, _s.set(sx, sy, sz));
    geo.applyMatrix4(_m);
    if (!geo.index) geo.setIndex([...Array(geo.attributes.position.count).keys()]);
    if (material.userData.uv) worldUV(geo, material.userData.uv);
    let list = this.buckets.get(material);
    if (!list) this.buckets.set(material, (list = []));
    list.push(geo);
  }

  box(material, w, h, d, x, y, z, ry = 0, rx = 0, rz = 0) {
    this.add(new THREE.BoxGeometry(w, h, d), material, x, y, z, rx, ry, rz);
  }

  cyl(material, rTop, rBottom, h, x, y, z, { seg = 10, rx = 0, ry = 0, rz = 0 } = {}) {
    this.add(new THREE.CylinderGeometry(rTop, rBottom, h, seg), material, x, y, z, rx, ry, rz);
  }

  sphere(material, r, x, y, z, sx = 1, sy = 1, sz = 1, seg = 10) {
    this.add(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 2)), material, x, y, z, 0, 0, 0, sx, sy, sz);
  }

  plane(material, w, h, x, y, z, rx = 0, ry = 0, rz = 0) {
    this.add(new THREE.PlaneGeometry(w, h), material, x, y, z, rx, ry, rz);
  }

  finish(group, { cast = true, receive = true } = {}) {
    for (const [material, list] of this.buckets) {
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, material);
      const flat = material.transparent;
      mesh.castShadow = cast && !flat;
      mesh.receiveShadow = receive;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
    this.buckets.clear();
  }
}
