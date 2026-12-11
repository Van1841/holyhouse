/** Ray from the centre of the screen against the small spheres that mark usable things. */
import * as THREE from 'three';
import { CONFIG } from '../config.js';

const to = new THREE.Vector3();
const near = new THREE.Vector3();
const ray = new THREE.Raycaster();
const sphere = new THREE.Sphere();

export class Interaction {
  constructor(game) {
    this.game = game;
    this.target = null;
  }

  find() {
    const g = this.game;
    const eye = g.player.eye;
    const fwd = g.player.forward;
    const fat = g.input.touch ? 1.7 : 1.2;
    let best = null;
    let bestScore = Infinity;
    ray.set(eye, fwd);
    for (const it of g.world.interactables) {
      if (!it.enabled || !it.rooms.some((r) => g.world.visible.has(r))) continue;
      const dist = to.subVectors(it.pos, eye).length();
      // never something behind your back, even from inside its sphere
      if (dist > CONFIG.player.interactDistance + it.radius || to.dot(fwd) < 0) continue;
      sphere.set(it.pos, it.radius * fat);
      if (!ray.ray.intersectsSphere(sphere)) continue;
      const score = ray.ray.distanceToPoint(it.pos) * 2 + dist * 0.3;
      if (score >= bestScore) continue;
      near.copy(eye).lerp(it.pos, Math.max(0, 1 - 0.3 / Math.max(dist, 0.3)));
      if (!g.world.col.lineOfSight(eye, near, !!it.door)) continue;
      best = it;
      bestScore = score;
    }
    return best;
  }

  update() {
    const g = this.game;
    this.target = g.player.locked ? null : this.find();
    const p = this.target?.prompt;
    g.hud.prompt(p ? (typeof p === 'function' ? p() : p) : null);
    if (g.input.take('interact') && this.target) this.target.use();
  }
}
