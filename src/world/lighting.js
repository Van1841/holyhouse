/**
 * The house has many lamps and candles but only a few real GPU lights.
 * A fixed pool is handed to whichever sources matter most each frame
 * (constant light count = no shader recompiles).
 */
import * as THREE from 'three';
import { quality } from '../core/settings.js';
import { damp } from '../core/utils.js';

export class LightPool {
  constructor(scene) {
    this.emitters = [];
    this.lights = [];
    this.power = 1; // 0..1 mains electricity
    this.time = 0;
    this.dim = 1; // scripted scares can pull everything down
    for (let i = 0; i < quality().lights; i++) {
      const l = new THREE.PointLight(0xffaa55, 0, 8, 1.6);
      scene.add(l);
      this.lights.push({ light: l, emitter: null });
    }
  }

  /** kind: 'electric' (dies in outages) | 'candle' | 'moon' */
  add({ x, y, z, color = 0xffa04a, intensity = 4, distance = 8, kind = 'candle', room }) {
    const e = { pos: new THREE.Vector3(x, y, z), color: new THREE.Color(color), intensity, distance, kind, room, on: true, level: 1, seed: Math.random() * 100 };
    this.emitters.push(e);
    return e;
  }

  remove(e) {
    const i = this.emitters.indexOf(e);
    if (i >= 0) this.emitters.splice(i, 1);
  }

  levelOf(e) {
    if (!e.on) return 0;
    const t = this.time + e.seed;
    if (e.kind === 'candle') return (0.84 + 0.1 * Math.sin(t * 11) + 0.08 * Math.sin(t * 23.7)) * this.dim;
    if (e.kind === 'electric') return this.power * this.dim * (Math.sin(t * 2.1) > 0.995 ? 0.4 : 1);
    return 1;
  }

  update(dt, focus, visibleRooms) {
    this.time += dt;
    const wanted = this.emitters
      .filter((e) => visibleRooms.has(e.room) && this.levelOf(e) > 0.01)
      .map((e) => [e, e.pos.distanceToSquared(focus) / (e.intensity * 0.3 + 1)])
      .sort((a, b) => a[1] - b[1])
      .slice(0, this.lights.length)
      .map((p) => p[0]);

    for (const slot of this.lights) {
      if (slot.emitter && !wanted.includes(slot.emitter)) {
        // fade out before the slot is reused
        slot.light.intensity = damp(slot.light.intensity, 0, 20, dt);
        if (slot.light.intensity < 0.08) slot.emitter = null;
      }
    }
    for (const e of wanted) {
      if (this.lights.some((s) => s.emitter === e)) continue;
      const free = this.lights.find((s) => !s.emitter);
      if (!free) break;
      free.emitter = e;
      free.light.intensity = 0;
      free.light.position.copy(e.pos);
      free.light.color.copy(e.color);
      free.light.distance = e.distance;
    }
    for (const slot of this.lights) {
      const e = slot.emitter;
      if (!e || !wanted.includes(e)) continue;
      slot.light.position.copy(e.pos);
      slot.light.color.copy(e.color);
      slot.light.intensity = damp(slot.light.intensity, e.intensity * this.levelOf(e), 18, dt);
    }
  }
}
