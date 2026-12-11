/** Hinged doors with colliders. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { M } from './materials.js';
import { damp } from '../core/utils.js';

export class Door {
  /**
   * axis 'x': doorway in a wall running along X; axis 'z': along Z.
   * swing: +1 / -1 picks which side it opens towards.
   */
  constructor({ id, x, y, z, w = 1.5, h = 2.6, axis = 'x', swing = 1, rooms, collision, audio, material = M.wood() }) {
    Object.assign(this, { id, w, h, axis, swing, rooms, audio, locked: false, open: false, angle: 0, speed: 3.4 });
    this.center = new THREE.Vector3(x, y + 1.2, z);
    this.baseY = y;
    this.group = new THREE.Group();
    this.base = axis === 'x' ? 0 : -Math.PI / 2;
    this.group.position.set(axis === 'x' ? x - w / 2 : x, y, axis === 'x' ? z : z - w / 2);
    this.group.rotation.y = this.base;

    // one mesh for the woodwork, one for the knobs: two draw calls per door
    const parts = [new THREE.BoxGeometry(w - 0.04, h - 0.03, 0.09).translate(w / 2, h / 2, 0)];
    for (const px of [0.28, 0.72]) {
      for (const py of [0.28, 0.72]) parts.push(new THREE.BoxGeometry(w * 0.34, h * 0.36, 0.13).translate(w * px, h * py, 0));
    }
    const leaf = new THREE.Mesh(mergeGeometries(parts), material);
    leaf.castShadow = leaf.receiveShadow = true;
    const knobs = mergeGeometries([-1, 1].map((side) => new THREE.SphereGeometry(0.055, 10, 8).translate(w - 0.17, 1.05, side * 0.11)));
    this.group.add(leaf, new THREE.Mesh(knobs, M.brass()));
    const t = 0.1;
    this.box =
      axis === 'x'
        ? collision.addBox(x - w / 2, x + w / 2, z - t, z + t, y, y + h)
        : collision.addBox(x - t, x + t, z - w / 2, z + w / 2, y, y + h);
    this.box.door = true;
  }

  set(open, { silent = false, fast = false } = {}) {
    if (open === this.open) return;
    this.open = open;
    this.speed = fast ? 22 : 3.4;
    this.box.on = !open;
    if (!silent) this.audio.play(fast && !open ? 'door_slam' : 'creak', { pos: this.center, volume: fast ? 1 : 0.55, rate: 0.9 + Math.random() * 0.3 });
  }

  toggle() {
    this.set(!this.open);
  }

  update(dt) {
    const target = this.open ? this.swing * 1.75 : 0;
    if (Math.abs(target - this.angle) < 0.001) return;
    this.angle = damp(this.angle, target, this.speed, dt);
    this.group.rotation.y = this.base + this.angle;
  }
}
