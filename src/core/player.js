/** First person controller: look, move, bob, breathe, shake. */
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { settings } from './settings.js';
import { clamp, damp } from './utils.js';

const C = CONFIG.player;

export class Player {
  constructor(camera, collision, audio) {
    this.camera = camera;
    this.collision = collision;
    this.audio = audio;
    this.pos = new THREE.Vector3(0, 0, 10);
    this.vel = new THREE.Vector2();
    this.yaw = 0;
    this.pitch = 0;
    this.bob = 0;
    this.bobAmount = 0;
    this.breath = C.breathSeconds;
    this.holding = false;
    this.winded = false;
    this.noise = 0; // radius the ghost can hear
    this.locked = false;
    this.shake = 0;
    this.stepSurface = 'step_wood';
    this.forward = new THREE.Vector3(0, 0, -1);
    this.eye = new THREE.Vector3();
  }

  teleport(x, y, z, yaw = this.yaw) {
    this.pos.set(x, y, z);
    this.yaw = yaw;
    this.pitch = 0;
    this.vel.set(0, 0);
    this.apply(0);
  }

  addShake(amount) {
    this.shake = Math.min(1.6, this.shake + amount);
  }

  update(dt, input) {
    // breath: hold too long and you do not get it back
    const wants = input.holdingBreath && (!this.winded || this.holding);
    if (wants) {
      this.holding = true;
      this.breath -= dt;
      if (this.breath <= -C.suffocate) this.suffocated = true;
    } else {
      if (this.holding) {
        this.audio.play('breath', { volume: this.breath <= 1 ? 1 : 0.4, rate: this.breath <= 1 ? 1.25 : 1 });
        if (this.breath <= 0.5) this.winded = true;
      }
      this.holding = false;
      this.breath = Math.min(C.breathSeconds, Math.max(0, this.breath) + C.breathRecover * dt * (this.winded ? 1.4 : 1));
      if (this.breath > C.breathSeconds * 0.45) this.winded = false;
    }

    if (this.locked) {
      input.consumeLook();
      this.noise = 0;
      this.apply(dt);
      return;
    }
    const look = input.consumeLook();
    const sens = (input.touch ? C.touchSensitivity : C.mouseSensitivity) * settings.sensitivity;
    this.yaw -= look.x * sens;
    this.pitch = clamp(this.pitch - look.y * sens, -1.45, 1.45);

    const m = input.move();
    const running = input.running && m.y > 0.2 && !this.holding;
    const speed = running ? C.runSpeed : C.walkSpeed * (this.holding ? 0.55 : 1);
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const tx = (m.x * cos - m.y * sin) * speed;
    const tz = (-m.x * sin - m.y * cos) * speed;
    this.vel.x = damp(this.vel.x, tx, C.accel, dt);
    this.vel.y = damp(this.vel.y, tz, C.accel, dt);

    // sub-step so we never tunnel through thin walls
    const startX = this.pos.x;
    const startZ = this.pos.z;
    const steps = Math.max(1, Math.ceil((this.vel.length() * dt) / 0.12));
    for (let i = 0; i < steps; i++) {
      const px = this.pos.x;
      const pz = this.pos.z;
      this.pos.x += (this.vel.x * dt) / steps;
      this.pos.z += (this.vel.y * dt) / steps;
      this.collision.resolve(this.pos, C.radius);
      let g = this.collision.ground(this.pos.x, this.pos.z, this.pos.y);
      if (g === null) {
        // no floor there: slide along whichever axis still has one
        if ((g = this.collision.ground(this.pos.x, pz, this.pos.y)) !== null) this.pos.z = pz;
        else if ((g = this.collision.ground(px, this.pos.z, this.pos.y)) !== null) this.pos.x = px;
        else {
          this.pos.x = px;
          this.pos.z = pz;
          g = this.pos.y;
        }
      }
      this.pos.y = g;
    }

    const moved = Math.hypot(this.pos.x - startX, this.pos.z - startZ);
    const actualSpeed = dt > 0 ? moved / dt : 0;
    this.bobAmount = damp(this.bobAmount, clamp(actualSpeed / C.walkSpeed, 0, 1.5), 8, dt);
    const prev = Math.floor(this.bob / Math.PI);
    this.bob += moved * 2.35;
    if (Math.floor(this.bob / Math.PI) !== prev && actualSpeed > 0.4) {
      this.audio.play(this.stepSurface, { volume: running ? 0.55 : 0.28, rate: 0.9 + Math.random() * 0.2 });
      if (Math.random() < 0.035) this.audio.play('creak', { volume: 0.16, rate: 1 + Math.random() * 0.4 });
    }
    this.noise = actualSpeed < 0.3 ? (this.holding ? 0 : 1.6) : running ? CONFIG.ghost.hearRun : this.holding ? 1.2 : CONFIG.ghost.hearWalk;
    this.apply(dt);
  }

  apply(dt) {
    this.shake = Math.max(0, this.shake - dt * 1.7);
    const s = this.shake * this.shake * 0.075;
    const bobY = Math.sin(this.bob * 2) * 0.032 * this.bobAmount;
    const bobX = Math.sin(this.bob) * 0.026 * this.bobAmount;
    this.camera.position.set(
      this.pos.x + Math.cos(this.yaw) * bobX + (Math.random() - 0.5) * s,
      this.pos.y + C.eyeHeight + bobY + (Math.random() - 0.5) * s,
      this.pos.z - Math.sin(this.yaw) * bobX + (Math.random() - 0.5) * s,
    );
    this.camera.rotation.set(
      this.pitch + (Math.random() - 0.5) * s * 0.6,
      this.yaw + (Math.random() - 0.5) * s * 0.6,
      Math.sin(this.bob) * 0.004 * this.bobAmount + (Math.random() - 0.5) * s,
      'YXZ',
    );
    this.camera.updateMatrixWorld();
    this.camera.getWorldDirection(this.forward);
    this.eye.copy(this.camera.position);
  }
}
